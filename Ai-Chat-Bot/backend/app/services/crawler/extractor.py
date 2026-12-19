from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
import re

class ContentExtractor:
    @staticmethod
    def extract(html_content: str, current_url: str) -> dict:
        """
        Parses HTML and extracts structured content and metadata.
        """
        if not html_content:
            return {}

        soup = BeautifulSoup(html_content, "lxml")
        
        # 1. Title
        title_tag = soup.find("title")
        title = title_tag.get_text().strip() if title_tag else ""
        if not title:
            h1 = soup.find("h1")
            title = h1.get_text().strip() if h1 else "Untitled Page"

        # 2. Language
        html_tag = soup.find("html")
        language = html_tag.get("lang", "en") if html_tag else "en"

        # 3. Canonical URL
        canonical_tag = soup.find("link", rel="canonical")
        canonical_url = canonical_tag.get("href") if canonical_tag else current_url
        if canonical_url:
            canonical_url = urljoin(current_url, canonical_url)
        else:
            canonical_url = current_url

        # 4. Headings
        headings = []
        for h in soup.find_all(["h1", "h2", "h3", "h4", "h5", "h6"]):
            headings.append({
                "level": h.name,
                "text": h.get_text().strip()
            })

        # 5. Links (Only extract valid http/https links, normalized)
        links = []
        for a in soup.find_all("a", href=True):
            href = a.get("href").strip()
            if not href or href.startswith("#") or href.startswith("javascript:") or href.startswith("mailto:") or href.startswith("tel:"):
                continue
            absolute_url = urljoin(current_url, href)
            # Remove url hash/anchor
            absolute_url = absolute_url.split("#")[0]
            links.append(absolute_url)
        links = list(set(links))  # Deduplicate links

        # 6. Images metadata
        images = []
        for img in soup.find_all("img", src=True):
            src = img.get("src")
            alt = img.get("alt", "").strip()
            absolute_src = urljoin(current_url, src)
            images.append({
                "url": absolute_src,
                "alt": alt
            })

        # 7. Meta attributes (Author, Published Date, Updated Date)
        author = ""
        published_date = None
        updated_date = None

        # Try to find author
        author_meta = (
            soup.find("meta", attrs={"name": "author"}) or
            soup.find("meta", attrs={"property": "article:author"})
        )
        if author_meta:
            author = author_meta.get("content", "").strip()

        # Try to find dates
        pub_meta = (
            soup.find("meta", attrs={"name": "published_time"}) or
            soup.find("meta", attrs={"property": "article:published_time"}) or
            soup.find("meta", attrs={"name": "date"})
        )
        if pub_meta:
            published_date = pub_meta.get("content", "").strip()

        mod_meta = (
            soup.find("meta", attrs={"name": "modified_time"}) or
            soup.find("meta", attrs={"property": "article:modified_time"}) or
            soup.find("meta", attrs={"name": "last-modified"})
        )
        if mod_meta:
            updated_date = mod_meta.get("content", "").strip()

        return {
            "title": title,
            "language": language,
            "canonical_url": canonical_url,
            "headings": headings,
            "links": links,
            "images": images,
            "author": author,
            "published_date": published_date,
            "updated_date": updated_date
        }
