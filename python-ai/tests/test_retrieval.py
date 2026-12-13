import io
import os
import tempfile
import unittest
from unittest.mock import patch

# Set these before importing the app, which opens its persistent collection on startup.
store = tempfile.TemporaryDirectory()
os.environ.update(VECTOR_DB=store.name, GEMINI_API_KEY="offline", GROQ_API_KEY="offline",
                  ANONYMIZED_TELEMETRY="False")

import fitz
from docx import Document
from fastapi.testclient import TestClient

from app.main import app
from app.rag.embedding import EmbeddingModel
from app.rag.splitter import TextSplitter
from app.services.grok import GrokService


def docx_bytes(text):
    doc = Document()
    doc.add_paragraph(text)
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


class RetrievalTest(unittest.TestCase):
    def setUp(self):
        self.client = self.enterContext(TestClient(app))
        self.embed = self.enterContext(patch.object(
            EmbeddingModel, "encode_batch", side_effect=lambda texts: [[1.0, 0.0] for _ in texts]
        ))
        self.enterContext(patch.object(EmbeddingModel, "encode", return_value=[1.0, 0.0]))
        self.generate = self.enterContext(patch.object(
            GrokService, "generate", return_value=("Test response", {"total_tokens": 9})
        ))

    def upload(self, dept, name, payload):
        return self.client.post(
            "/api/documents/index",
            data={"department": dept, "document_name": name, "document_id": dept + "-id"},
            files={"file": (name, payload)},
        )

    def ask(self, dept, question="What is the policy?"):
        return self.client.post("/api/chat", json={"department": dept, "question": question})

    def test_filter_before_prompt_and_scoped_deletion(self):
        for dept in ("HR", "IT"):
            result = self.upload(dept, dept + ".docx", docx_bytes(dept + " only text"))
            self.assertEqual(result.json(), {"status": "Indexed", "chunks": 1})
        data = self.ask("HR").json()["data"]
        self.assertEqual([s["document"] for s in data["sources"]], ["HR.docx"])
        self.assertEqual(data["metrics"]["totalTokens"], 9)
        prompt = str(self.generate.call_args)
        self.assertIn("HR only text", prompt)
        self.assertNotIn("IT only text", prompt)
        for dept, expected in (("IT", 1), ("HR", 0)):
            response = self.client.delete("/api/documents/HR-id", params={"department": dept})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(self.ask("HR").json()["data"]["sources"]), expected)
        self.assertEqual(self.ask("IT").json()["data"]["sources"][0]["document"], "IT.docx")

    def test_pdf_keeps_real_page_number(self):
        with fitz.open() as pdf:
            pdf.new_page()
            pdf.new_page().insert_text((80, 80), "This policy starts on page two")
            result = self.upload("PDF", "guide.pdf", pdf.tobytes())
        self.assertEqual(result.status_code, 200)
        self.assertEqual(self.ask("PDF").json()["data"]["sources"][0]["page"], 2)

    def test_empty_department_skips_generation(self):
        data = self.ask("EMPTY").json()["data"]
        self.assertEqual(data["sources"], [])
        self.assertEqual(data["metrics"]["retrievedChunks"], 0)
        self.generate.assert_not_called()

    def test_invalid_documents_do_not_consume_embeddings(self):
        for name, payload in [("blank.docx", docx_bytes(" ")), ("bad.pdf", b"bad"),
                              ("legacy.doc", b"unsupported")]:
            with self.subTest(name=name):
                self.assertEqual(self.upload("INVALID", name, payload).status_code, 422)
        self.embed.assert_not_called()

    def test_provider_failure_is_reported_without_details(self):
        self.embed.side_effect = RuntimeError("private-provider-detail")
        reply = self.upload("FAIL", "error.docx", docx_bytes("text"))
        self.assertEqual(reply.status_code, 502)
        self.assertNotIn("private-provider-detail", reply.text)
        self.assertEqual(self.ask("FAIL").json()["data"]["sources"], [])

    def test_question_validation(self):
        for question in (" ", "x" * 4001):
            self.assertEqual(self.ask("IT", question).status_code, 422)
        self.assertEqual(self.ask(" ").status_code, 422)

    def test_overlap_does_not_repeat_a_final_full_page(self):
        split = TextSplitter(6, 2)
        for text, expected in [("abcdef", ["abcdef"]), ("abcdefg", ["abcdef", "efg"])]:
            chunks = split.split([{"page": 1, "text": text}], {})
            self.assertEqual([c["text"] for c in chunks], expected)
        with self.assertRaises(ValueError):
            TextSplitter(6, 6)
