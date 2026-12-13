from pathlib import Path
from threading import Lock

import fitz
from docx import Document

# PyMuPDF must not process multiple files concurrently in the same process.
_pdf_lock = Lock()


class DocumentLoader:
    @staticmethod
    def load(path):
        extension = Path(path).suffix.lower()
        if extension == ".pdf":
            with _pdf_lock, fitz.open(path) as document:
                return [
                    {"page": i, "text": page.get_text("text").strip()}
                    for i, page in enumerate(document, 1)
                ]
        if extension == ".docx":
            paragraphs = Document(path).paragraphs
            text = "\n".join(p.text.strip() for p in paragraphs if p.text.strip())
            return [{"page": 1, "text": text}]
        raise ValueError("Unsupported file type")
