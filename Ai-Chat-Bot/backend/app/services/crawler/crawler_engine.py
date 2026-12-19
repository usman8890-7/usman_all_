import asyncio
from urllib.parse import urlparse, urljoin
import httpx
from bs4 import BeautifulSoup
from loguru import logger
import time
import re

from app.services.crawler.robots_handler import RobotsHandler
from app.services.crawler.cleaner import ContentCleaner
from app.services.crawler.extractor import ContentExtractor

class CrawlerEngine:
    def __init__(
        self,
        override_robots: bool = False,
        user_agent: str = "EnterpriseBot/1.0",
        rate_limit_delay: float = 0.2,  # Delay between requests in seconds
        max_concurrency: int = 5
    ):
        self.robots_handler = RobotsHandler(override_allowed=override_robots)
        self.user_agent = user_agent
        self.rate_limit_delay = rate_limit_delay
        self.semaphore = asyncio.Semaphore(max_concurrency)

    async def fetch_sitemap_urls(self, root_url: str) -> list[str]:
        parsed = urlparse(root_url)
        sitemap_url = f"{parsed.scheme}://{parsed.netloc}/sitemap.xml"
        try:
            async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
                resp = await client.get(sitemap_url, headers={"User-Agent": self.user_agent})
                if resp.status_code == 200:
                    urls = re.findall(r"<loc>(.*?)</loc>", resp.text)
                    extracted = [u.strip() for u in urls if u.strip()]
                    logger.info(f"Found {len(extracted)} URLs in sitemap.xml for {root_url}")
                    return extracted
        except Exception as e:
            logger.warning(f"Could not fetch sitemap from {sitemap_url}: {e}")
        return []

    async def crawl(
        self,
        root_url: str,
        depth_limit: int = 3,
        page_limit: int = 100,
        allowed_domains: list[str] = None,
        progress_callback = None  # Callable[[dict], None]
    ) -> dict[str, dict]:
        """
        Runs async recursive crawler.
        Returns map of url -> { "title": str, "content": str, "metadata": dict }
        """
        parsed_root = urlparse(root_url)
        root_domain = parsed_root.netloc

        if not allowed_domains:
            allowed_domains = [root_domain]

        # Queue for URLs to crawl: tuple of (url, current_depth)
        queue = asyncio.Queue()
        await queue.put((root_url, 0))

        # Check for sitemap first
        sitemap_urls = await self.fetch_sitemap_urls(root_url)
        for url in sitemap_urls:
            if self._should_crawl(url, allowed_domains):
                await queue.put((url, 1))

        visited = set()
        crawled_data = {}

        async with httpx.AsyncClient(
            headers={"User-Agent": self.user_agent},
            timeout=15.0,
            follow_redirects=True
        ) as client:
            while not queue.empty() and len(crawled_data) < page_limit:
                url, depth = await queue.get()

                # Canonicalize url by stripping trailing slash
                norm_url = url.rstrip("/")
                if norm_url in visited:
                    queue.task_done()
                    continue
                visited.add(norm_url)

                if depth > depth_limit:
                    queue.task_done()
                    continue

                if not self.robots_handler.is_allowed(url, self.user_agent):
                    logger.info(f"Skipping {url} as prohibited by robots.txt")
                    queue.task_done()
                    continue

                # Rate limiting
                if self.rate_limit_delay > 0:
                    await asyncio.sleep(self.rate_limit_delay)

                try:
                    async with self.semaphore:
                        logger.info(f"Crawling URL: {url} (depth: {depth})")
                        response = await client.get(url)

                    if response.status_code != 200:
                        logger.warning(f"Failed to fetch {url}: HTTP {response.status_code}")
                        queue.task_done()
                        continue

                    content_type = response.headers.get("content-type", "")
                    if "text/html" not in content_type:
                        logger.info(f"Skipping {url} with content-type {content_type}")
                        queue.task_done()
                        continue

                    # Extract metadata
                    html = response.text
                    meta = ContentExtractor.extract(html, url)
                    text = ContentCleaner.clean(html)

                    crawled_data[url] = {
                        "url": url,
                        "title": meta["title"],
                        "content": text,
                        "metadata": meta,
                        "word_count": len(text.split())
                    }

                    # Callback for real-time progress
                    if progress_callback:
                        progress_callback({
                            "url": url,
                            "progress": min(int(len(crawled_data) / page_limit * 100), 99),
                            "count": len(crawled_data)
                        })

                    # If within depth limit, discover and queue child links
                    if depth < depth_limit:
                        for child_url in meta["links"]:
                            if child_url.rstrip("/") not in visited:
                                if self._should_crawl(child_url, allowed_domains):
                                    await queue.put((child_url, depth + 1))

                except Exception as e:
                    logger.error(f"Error crawling {url}: {e}")

                queue.task_done()

        if progress_callback:
            progress_callback({
                "url": "Crawling Completed",
                "progress": 100,
                "count": len(crawled_data)
            })

        return crawled_data

    def _should_crawl(self, url: str, allowed_domains: list[str]) -> bool:
        try:
            parsed = urlparse(url)
            # Only HTTP/HTTPS
            if parsed.scheme not in ["http", "https"]:
                return False
            # Check domain
            domain = parsed.netloc
            # Check if domain or subdomain is whitelisted
            return any(domain == d or domain.endswith("." + d) for d in allowed_domains)
        except Exception:
            return False
