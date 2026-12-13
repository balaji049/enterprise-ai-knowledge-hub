import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.services.indexing import IndexingService, InvalidDocument

router = APIRouter()
service = IndexingService()


@router.post("/documents/index")
def index_document(
    document_id: str = Form(...),
    document_name: str = Form(...),
    department: str = Form(...),
    file: UploadFile = File(...),
):
    metadata = {
        "document_id": document_id.strip(),
        "document_name": document_name.strip(),
        "department": department.strip(),
    }
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".pdf", ".docx"} or not all(metadata.values()):
        raise HTTPException(422, "Expected a PDF or DOCX and complete metadata")
    with TemporaryDirectory() as work:
        path = Path(work) / ("source" + suffix)
        with path.open("wb") as output:
            shutil.copyfileobj(file.file, output)
        try:
            return service.index_document(metadata, path)
        except InvalidDocument as exc:
            raise HTTPException(422, "No readable text in this document") from exc
        except Exception as exc:
            raise HTTPException(502, "Unable to index this document") from exc


@router.delete("/documents/{document_id}")
def remove_document(document_id: str, department: str):
    try:
        service.vectorstore.delete_document(document_id, department)
    except Exception as exc:
        raise HTTPException(502, "Unable to remove document passages") from exc
    return {"success": True}
