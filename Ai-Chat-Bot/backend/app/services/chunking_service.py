"""
Document chunking engine.
Supports 5 strategies: fixed_length, sentence, paragraph, heading, sliding_window.
"""
import re
from typing import List, Optional
from dataclasses import dataclass
from loguru import logger


@dataclass
class Chunk:
    """A single text chunk with metadata."""
    index: int
    content: str
    page_number: Optional[int] = None
    section: Optional[str] = None
    heading: Optional[str] = None
    word_count: int = 0
    char_count: int = 0


class ChunkingEngine:
    def __init__(self, chunk_size: int = 500, overlap: int = 50):
        self.chunk_size = chunk_size  # in words for word-based, chars for char-based
        self.overlap = overlap

    def chunk(self, text: str, *, strategy: str = "paragraph", page_number: Optional[int] = None) -> List[Chunk]:
        strategies = {
            "fixed_length": self._fixed_length,
            "sentence": self._sentence,
            "paragraph": self._paragraph,
            "heading": self._heading,
            "sliding_window": self._sliding_window,
        }
        fn = strategies.get(strategy, self._paragraph)
        chunks = fn(text, page_number=page_number)
        # Assign indices and compute metrics
        for i, c in enumerate(chunks):
            c.index = i
            c.word_count = len(c.content.split())
            c.char_count = len(c.content)
        return chunks

    def _fixed_length(self, text: str, *, page_number: Optional[int] = None) -> List[Chunk]:
        """Split text into fixed-length word chunks."""
        words = text.split()
        chunks = []
        for i in range(0, len(words), self.chunk_size):
            chunk_words = words[i:i + self.chunk_size]
            chunks.append(Chunk(
                index=0,
                content=" ".join(chunk_words),
                page_number=page_number
            ))
        return chunks

    def _sentence(self, text: str, *, page_number: Optional[int] = None) -> List[Chunk]:
        """Split on sentence boundaries, grouping into chunks up to chunk_size words."""
        sentences = re.split(r'(?<=[.!?])\s+', text)
        chunks = []
        current = []
        current_word_count = 0
        for sent in sentences:
            wc = len(sent.split())
            if current_word_count + wc > self.chunk_size and current:
                chunks.append(Chunk(index=0, content=" ".join(current), page_number=page_number))
                # overlap: keep last sentence
                current = [current[-1]] if self.overlap > 0 and current else []
                current_word_count = len(current[0].split()) if current else 0
            current.append(sent)
            current_word_count += wc
        if current:
            chunks.append(Chunk(index=0, content=" ".join(current), page_number=page_number))
        return chunks

    def _paragraph(self, text: str, *, page_number: Optional[int] = None) -> List[Chunk]:
        """Split on paragraph boundaries (double newline)."""
        paragraphs = re.split(r'\n{2,}', text)
        chunks = []
        current = []
        current_word_count = 0
        for para in paragraphs:
            para = para.strip()
            if not para:
                continue
            wc = len(para.split())
            if current_word_count + wc > self.chunk_size and current:
                chunks.append(Chunk(index=0, content="\n\n".join(current), page_number=page_number))
                current = []
                current_word_count = 0
            current.append(para)
            current_word_count += wc
        if current:
            chunks.append(Chunk(index=0, content="\n\n".join(current), page_number=page_number))
        return chunks

    def _heading(self, text: str, *, page_number: Optional[int] = None) -> List[Chunk]:
        """Split on Markdown-style headings (# lines)."""
        lines = text.split("\n")
        chunks = []
        current_heading = None
        current_lines = []
        for line in lines:
            if re.match(r'^#{1,6}\s+', line):
                if current_lines:
                    content = "\n".join(current_lines).strip()
                    if content:
                        chunks.append(Chunk(
                            index=0,
                            content=content,
                            page_number=page_number,
                            heading=current_heading
                        ))
                current_heading = line.strip()
                current_lines = [line]
            else:
                current_lines.append(line)
        if current_lines:
            content = "\n".join(current_lines).strip()
            if content:
                chunks.append(Chunk(
                    index=0,
                    content=content,
                    page_number=page_number,
                    heading=current_heading
                ))
        return chunks

    def _sliding_window(self, text: str, *, page_number: Optional[int] = None) -> List[Chunk]:
        """Sliding window with configurable overlap."""
        words = text.split()
        step = max(1, self.chunk_size - self.overlap)
        chunks = []
        for i in range(0, len(words), step):
            chunk_words = words[i:i + self.chunk_size]
            if not chunk_words:
                break
            chunks.append(Chunk(index=0, content=" ".join(chunk_words), page_number=page_number))
            if i + self.chunk_size >= len(words):
                break
        return chunks


chunking_engine = ChunkingEngine()
