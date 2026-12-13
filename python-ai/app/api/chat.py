from fastapi import APIRouter, HTTPException

from app.models.request import ChatRequest
from app.services.chat_service import ChatService

router = APIRouter()
chat_service = ChatService()


@router.post("/chat")
def chat(request: ChatRequest):
    try:
        result = chat_service.ask(request.question, request.department)
    except Exception as exc:
        raise HTTPException(502, "Unable to generate an answer") from exc
    return {"success": True, "message": "Answer generated successfully", "data": result}
