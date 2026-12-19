"""
Modular document parsers.
Each parser implements extract(file_path) -> List[PageContent].
"""
import re
import csv
import json
import io
from dataclasses import dataclass, field
from typing import List, Optional
from pathlib import Path
from loguru import logger


@dataclass
class PageContent:
    """Represents one logical page of extracted content."""
    page_number: int
    content: str
    word_count: int = 0


def _clean_text(text: str) -> str:
    """Remove excess whitespace, broken lines, and artefacts."""
    text = re.sub(r'\r\n', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r'[ \t]{2,}', ' ', text)
    text = text.strip()
    return text


class BaseParser:
    """Abstract base for all parsers."""
    supported_extensions: List[str] = []

    def extract(self, file_path: str) -> List[PageContent]:
        raise NotImplementedError


class PDFParser(BaseParser):
    supported_extensions = ["pdf"]

    def extract(self, file_path: str) -> List[PageContent]:
        from PyPDF2 import PdfReader
        pages = []
        try:
            reader = PdfReader(file_path)
            for i, page in enumerate(reader.pages):
                raw = page.extract_text() or ""
                text = _clean_text(raw)
                pages.append(PageContent(
                    page_number=i + 1,
                    content=text,
                    word_count=len(text.split())
                ))
        except Exception as e:
            logger.error(f"PDF parsing failed for {file_path}: {e}")
            raise
        return pages


class DOCXParser(BaseParser):
    supported_extensions = ["docx"]

    def extract(self, file_path: str) -> List[PageContent]:
        from docx import Document as DocxDocument
        pages = []
        try:
            doc = DocxDocument(file_path)
            full_text = []
            for para in doc.paragraphs:
                full_text.append(para.text)
            text = _clean_text("\n".join(full_text))
            # DOCX doesn't have native pages; treat as single page
            pages.append(PageContent(
                page_number=1,
                content=text,
                word_count=len(text.split())
            ))
        except Exception as e:
            logger.error(f"DOCX parsing failed for {file_path}: {e}")
            raise
        return pages


class TXTParser(BaseParser):
    supported_extensions = ["txt", "doc"]

    def extract(self, file_path: str) -> List[PageContent]:
        try:
            text = Path(file_path).read_text(encoding="utf-8", errors="replace")
            text = _clean_text(text)
            return [PageContent(page_number=1, content=text, word_count=len(text.split()))]
        except Exception as e:
            logger.error(f"TXT parsing failed for {file_path}: {e}")
            raise


class MarkdownParser(BaseParser):
    supported_extensions = ["md"]

    def extract(self, file_path: str) -> List[PageContent]:
        import markdown as md_lib
        try:
            raw = Path(file_path).read_text(encoding="utf-8", errors="replace")
            # Strip markdown to plain text for indexing
            from bs4 import BeautifulSoup
            html = md_lib.markdown(raw)
            text = BeautifulSoup(html, "html.parser").get_text()
            text = _clean_text(text)
            return [PageContent(page_number=1, content=text, word_count=len(text.split()))]
        except Exception as e:
            logger.error(f"Markdown parsing failed for {file_path}: {e}")
            raise


class CSVParser(BaseParser):
    supported_extensions = ["csv"]

    def extract(self, file_path: str) -> List[PageContent]:
        try:
            text_parts = []
            with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                reader = csv.reader(f)
                for row in reader:
                    text_parts.append(" | ".join(row))
            text = _clean_text("\n".join(text_parts))
            return [PageContent(page_number=1, content=text, word_count=len(text.split()))]
        except Exception as e:
            logger.error(f"CSV parsing failed for {file_path}: {e}")
            raise


class ExcelParser(BaseParser):
    supported_extensions = ["xlsx", "xls"]

    def extract(self, file_path: str) -> List[PageContent]:
        from openpyxl import load_workbook
        pages = []
        try:
            wb = load_workbook(file_path, read_only=True, data_only=True)
            for idx, sheet in enumerate(wb.sheetnames):
                ws = wb[sheet]
                rows = []
                for row in ws.iter_rows(values_only=True):
                    vals = [str(c) if c is not None else "" for c in row]
                    rows.append(" | ".join(vals))
                text = _clean_text("\n".join(rows))
                pages.append(PageContent(
                    page_number=idx + 1,
                    content=text,
                    word_count=len(text.split())
                ))
            wb.close()
        except Exception as e:
            logger.error(f"Excel parsing failed for {file_path}: {e}")
            raise
        return pages


class PowerPointParser(BaseParser):
    supported_extensions = ["pptx"]

    def extract(self, file_path: str) -> List[PageContent]:
        from pptx import Presentation
        pages = []
        try:
            prs = Presentation(file_path)
            for idx, slide in enumerate(prs.slides):
                text_parts = []
                for shape in slide.shapes:
                    if hasattr(shape, "text"):
                        text_parts.append(shape.text)
                text = _clean_text("\n".join(text_parts))
                pages.append(PageContent(
                    page_number=idx + 1,
                    content=text,
                    word_count=len(text.split())
                ))
        except Exception as e:
            logger.error(f"PPTX parsing failed for {file_path}: {e}")
            raise
        return pages


class HTMLParser(BaseParser):
    supported_extensions = ["html", "htm"]

    def extract(self, file_path: str) -> List[PageContent]:
        from bs4 import BeautifulSoup
        try:
            raw = Path(file_path).read_text(encoding="utf-8", errors="replace")
            soup = BeautifulSoup(raw, "html.parser")
            # Remove script/style tags
            for tag in soup(["script", "style", "nav", "footer", "header"]):
                tag.decompose()
            text = _clean_text(soup.get_text(separator="\n"))
            return [PageContent(page_number=1, content=text, word_count=len(text.split()))]
        except Exception as e:
            logger.error(f"HTML parsing failed for {file_path}: {e}")
            raise


class JSONParser(BaseParser):
    supported_extensions = ["json"]

    def extract(self, file_path: str) -> List[PageContent]:
        try:
            raw = Path(file_path).read_text(encoding="utf-8", errors="replace")
            data = json.loads(raw)
            text = json.dumps(data, indent=2, ensure_ascii=False)
            text = _clean_text(text)
            return [PageContent(page_number=1, content=text, word_count=len(text.split()))]
        except Exception as e:
            logger.error(f"JSON parsing failed for {file_path}: {e}")
            raise


class XMLParser(BaseParser):
    supported_extensions = ["xml"]

    def extract(self, file_path: str) -> List[PageContent]:
        from bs4 import BeautifulSoup
        try:
            raw = Path(file_path).read_text(encoding="utf-8", errors="replace")
            soup = BeautifulSoup(raw, "html.parser")
            text = _clean_text(soup.get_text(separator="\n"))
            return [PageContent(page_number=1, content=text, word_count=len(text.split()))]
        except Exception as e:
            logger.error(f"XML parsing failed for {file_path}: {e}")
            raise


# ---- Parser Registry ----
_PARSERS = {
    "pdf": PDFParser(),
    "docx": DOCXParser(),
    "doc": TXTParser(),
    "txt": TXTParser(),
    "md": MarkdownParser(),
    "csv": CSVParser(),
    "xlsx": ExcelParser(),
    "xls": ExcelParser(),
    "pptx": PowerPointParser(),
    "html": HTMLParser(),
    "htm": HTMLParser(),
    "json": JSONParser(),
    "xml": XMLParser(),
}


def get_parser(file_type: str) -> BaseParser:
    """Return the appropriate parser for a file extension."""
    parser = _PARSERS.get(file_type.lower())
    if not parser:
        raise ValueError(f"Unsupported file type: {file_type}")
    return parser
