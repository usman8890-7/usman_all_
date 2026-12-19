import urllib.robotparser
from urllib.parse import urlparse
import httpx
from loguru import logger

class RobotsHandler:
    def __init__(self, override_allowed: bool = False):
        self.override_allowed = override_allowed
        self.parsers = {}

    def _get_parser(self, root_url: str) -> urllib.robotparser.RobotFileParser:
        parsed_url = urlparse(root_url)
        base_url = f"{parsed_url.scheme}://{parsed_url.netloc}"
        if base_url in self.parsers:
            return self.parsers[base_url]

        rp = urllib.robotparser.RobotFileParser()
        robots_url = f"{base_url}/robots.txt"
        try:
            resp = httpx.get(robots_url, timeout=5.0, follow_redirects=True)
            if resp.status_code == 200:
                rp.parse(resp.text.splitlines())
            else:
                rp.parse([])  # Allow all if robots.txt doesn't exist
        except Exception as e:
            logger.warning(f"Failed to fetch robots.txt from {robots_url}: {e}")
            rp.parse([])  # Allow all on connection error

        self.parsers[base_url] = rp
        return rp

    def is_allowed(self, url: str, user_agent: str = "*") -> bool:
        if self.override_allowed:
            return True
        try:
            rp = self._get_parser_for_url(url)
            return rp.can_fetch(user_agent, url)
        except Exception as e:
            logger.error(f"Error checking robots.txt rules for {url}: {e}")
            return True

    def _get_parser_for_url(self, url: str) -> urllib.robotparser.RobotFileParser:
        parsed_url = urlparse(url)
        base_url = f"{parsed_url.scheme}://{parsed_url.netloc}"
        return self._get_parser(base_url)
