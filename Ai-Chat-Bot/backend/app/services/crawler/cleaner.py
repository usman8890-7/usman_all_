from bs4 import BeautifulSoup
import re

class ContentCleaner:
    @staticmethod
    def clean(html_content: str) -> str:
        """
        Strips navigation, headers, footers, scripts, and returns clean text content.
        """
        if not html_content:
            return ""

        # Using lxml parser for high performance and resilience to broken HTML
        soup = BeautifulSoup(html_content, "lxml")

        # 1. Remove unwanted tags (Preserving header, footer, nav, button, aside as requested)
        unwanted_tags = [
            "script", "style", "iframe", "noscript", "svg", "form", "select", "option", "textarea"
        ]
        for tag in soup(unwanted_tags):
            tag.decompose()

        # 2. Remove tags with class/id matching unwanted patterns (cookie banners, ads, popups)
        unwanted_patterns = re.compile(
            r"cookie|banner|consent|ad-|advert|modal|popup|widget",
            re.IGNORECASE
        )
        for element in soup.find_all(attrs={"class": unwanted_patterns}):
            # Don't decompose if it contains main page content (heuristics check)
            if not element.name in ["main", "article", "section"]:
                element.decompose()
        for element in soup.find_all(attrs={"id": unwanted_patterns}):
            if not element.name in ["main", "article", "section"]:
                element.decompose()

        # 3. Extract text lines
        text = soup.get_text(separator="\n")

        # 4. Clean whitespaces
        cleaned_lines = []
        for line in text.splitlines():
            line = line.strip()
            # Remove duplicate spaces inside lines
            line = re.sub(r"\s+", " ", line)
            if line:
                cleaned_lines.append(line)

        return "\n".join(cleaned_lines)
