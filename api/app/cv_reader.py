"""Turn an uploaded CV file into plain text. Files are read in memory only (D19)."""
from __future__ import annotations

import io

from docx import Document
from pypdf import PdfReader


class UnsupportedFile(ValueError):
    pass


def read_cv(filename: str, data: bytes) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf") or data[:4] == b"%PDF":
        reader = PdfReader(io.BytesIO(data))
        return "\n".join(page.extract_text() or "" for page in reader.pages)
    if name.endswith(".docx") or data[:2] == b"PK":
        doc = Document(io.BytesIO(data))
        parts = [p.text for p in doc.paragraphs]
        for table in doc.tables:
            for row in table.rows:
                parts.append(" | ".join(cell.text for cell in row.cells))
        return "\n".join(parts)
    if name.endswith((".txt", ".md")) or not name:
        return data.decode("utf-8", errors="replace")
    raise UnsupportedFile("Please upload a PDF, DOCX or TXT file.")
