from app.services.connectors.base_connector import BaseConnector
import httpx
from bs4 import BeautifulSoup
from loguru import logger

class RssConnector(BaseConnector):
    def __init__(self, feed_url: str):
        self.feed_url = feed_url

    def connect(self) -> None:
        pass

    def disconnect(self) -> None:
        pass

    def read(self) -> list[dict]:
        results = []
        try:
            with httpx.Client(timeout=10.0, follow_redirects=True) as client:
                resp = client.get(self.feed_url)
                if resp.status_code == 200:
                    soup = BeautifulSoup(resp.text, "xml")
                    # Support both RSS and Atom formats
                    items = soup.find_all("item") or soup.find_all("entry")
                    for item in items:
                        title_tag = item.find("title")
                        link_tag = item.find("link")
                        
                        # Atom uses href attribute, RSS uses text
                        link = ""
                        if link_tag:
                            link = link_tag.get("href") or link_tag.get_text()
                        
                        desc_tag = item.find("description") or item.find("summary") or item.find("content")
                        content = desc_tag.get_text() if desc_tag else ""
                        
                        # Strip HTML tags if content contains HTML
                        if content:
                            content = BeautifulSoup(content, "lxml").get_text()

                        title = title_tag.get_text() if title_tag else "Untitled Feed Item"
                        if link:
                            results.append({
                                "url": link.strip(),
                                "title": title.strip(),
                                "content": content.strip(),
                                "metadata": {
                                    "source_type": "rss_feed",
                                    "feed_url": self.feed_url
                                }
                            })
        except Exception as e:
            logger.error(f"Error parsing RSS feed {self.feed_url}: {e}")
        return results
