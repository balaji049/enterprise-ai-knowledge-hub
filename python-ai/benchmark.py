"""Exercise the FastAPI retrieval path on an isolated synthetic corpus."""
import argparse
from contextlib import ExitStack
from hashlib import blake2b
from io import BytesIO
import json
import math
import os
import re
from tempfile import TemporaryDirectory
from time import perf_counter
from unittest.mock import patch

from docx import Document
from dotenv import load_dotenv
from fastapi.testclient import TestClient

# Same subjects in both departments. Searching globally would mix their policies.
CASES = [
    ("leave", "Annual leave requests need approval.", "Who approves annual leave?"),
    ("travel", "Travel reimbursements require receipts.", "Do travel reimbursements need receipts?"),
    ("devices", "Laptop repairs go through the service desk.", "Where should I submit laptop repairs?"),
    ("remote", "Remote work needs a signed agreement.", "Is a signed agreement needed for remote work?"),
    ("parking", "Parking permits expire in March.", "When do parking permits expire?"),
    ("training", "Training budgets cover course fees.", "Does training cover course fees?"),
    ("badges", "Lost badges must be reported to reception.", "Where do I report lost badges?"),
    ("meals", "Meal allowances apply during weekend shifts.", "Do weekend shifts qualify for meal allowances?"),
    ("benefits", "Insurance enrollment closes in June.", "When does insurance enrollment close?"),
    ("onboarding", "Onboarding orientation runs on Mondays.", "When is onboarding orientation?"),
]


def offline_vector(text):
    """Repeatable token-count baseline. No model or network required."""
    values = [0.0] * 512
    for token in re.findall(r"[a-z]+", text.lower()):
        digest = blake2b(token.encode(), digest_size=4).digest()
        values[int.from_bytes(digest, "little") % len(values)] += 1
    return values


def percentile(samples, p):
    return round(sorted(samples)[math.ceil(len(samples) * p) - 1], 2)


def run(live, repeats):
    with ExitStack() as stack:
        load_dotenv()
        db = stack.enter_context(TemporaryDirectory())
        os.environ.update(VECTOR_DB=db, ANONYMIZED_TELEMETRY="False")
        if live and not all(os.getenv(k) for k in ("GEMINI_API_KEY", "GROQ_API_KEY")):
            raise SystemExit("Set both provider keys for --live")
        # The application opens Chroma on import. Never point it at an existing index.
        from app.main import app
        from app.rag.embedding import EmbeddingModel
        from app.services.grok import GrokService

        if not live:
            stack.enter_context(patch.object(EmbeddingModel, "encode", side_effect=offline_vector))
            stack.enter_context(patch.object(EmbeddingModel, "encode_batch",
                                             side_effect=lambda texts: list(map(offline_vector, texts))))
            stack.enter_context(patch.object(GrokService, "generate", return_value=("offline", {})))

        client = stack.enter_context(TestClient(app))
        cases = []
        for dept in ("HR", "IT"):
            for label, text, question in CASES:
                name = f"{dept}-{label}.docx"
                doc = Document()
                doc.add_paragraph(f"{dept} policy. {text}")
                payload = BytesIO()
                doc.save(payload)
                response = client.post("/api/documents/index", data={
                    "document_id": name, "department": dept, "document_name": name
                }, files={"file": (name, payload.getvalue())})
                response.raise_for_status()
                cases.append((dept, question, name))

        times, misses = [], []
        first = top5 = wrong_department = 0
        for dept, question, name in cases * repeats:
            start = perf_counter()
            result = client.post("/api/chat", json={"department": dept, "question": question})
            result.raise_for_status()
            sources = result.json()["data"]["sources"]
            times.append((perf_counter() - start) * 1000)
            ranked = [s["document"] for s in sources]
            first += name in ranked[:1]
            top5 += name in ranked[:5]
            wrong_department += sum(not n.startswith(dept + "-") for n in ranked)
            if name not in ranked[:1]:
                misses.append({"target": name, "returned": ranked})
        return {
            "mode": "live providers" if live else "offline token counts and stub generation",
            "scope": "synthetic DOCX, local Chroma, in-process FastAPI /api/chat",
            "documents": len(cases), "queries": len(times),
            "hit_at_1": first / len(times), "hit_at_5": top5 / len(times),
            "wrong_department_sources": wrong_department,
            "p50_ms": percentile(times, 0.50), "p95_ms": percentile(times, 0.95),
            "top_1_misses": misses,
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Call paid providers with synthetic data")
    parser.add_argument("--repeats", type=int, default=1)
    args = parser.parse_args()
    if args.repeats < 1:
        parser.error("--repeats must be positive")
    report = run(args.live, args.repeats)
    print(json.dumps(report, indent=2))
    if report["wrong_department_sources"] or (not args.live and report["hit_at_1"] < 1):
        raise SystemExit(1)
