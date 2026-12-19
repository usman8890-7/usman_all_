from app.services.connectors.base_connector import BaseConnector
import httpx
from loguru import logger

class ApiConnector(BaseConnector):
    def __init__(self, api_url: str, headers: dict = None, data_key: str = None):
        self.api_url = api_url
        self.headers = headers or {}
        self.data_key = data_key

    def connect(self) -> None:
        pass

    def disconnect(self) -> None:
        pass

    def read(self) -> list[dict]:
        results = []
        try:
            with httpx.Client(timeout=15.0, follow_redirects=True) as client:
                resp = client.get(self.api_url, headers=self.headers)
                if resp.status_code == 200:
                    data = resp.json()
                    items = data
                    if self.data_key and isinstance(data, dict):
                        items = data.get(self.data_key, [])

                    if not isinstance(items, list):
                        items = [items]

                    for idx, item in enumerate(items):
                        if isinstance(item, dict):
                            title = item.get("title") or item.get("name") or f"API Document #{idx}"
                            content = item.get("content") or item.get("body") or item.get("description") or str(item)
                            url = item.get("url") or item.get("link") or f"{self.api_url}/{idx}"
                            results.append({
                                "url": url,
                                "title": str(title),
                                "content": str(content),
                                "metadata": {
                                    "source_type": "api",
                                    "api_url": self.api_url
                                }
                            })
        except Exception as e:
            logger.error(f"Error calling API connector for {self.api_url}: {e}")
        return results
