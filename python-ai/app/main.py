from fastapi import FastAPI

from app.api.chat import router as chat
from app.api.documents import router as documents
from app.api.health import router as health

app = FastAPI(title="Enterprise AI Service", version="1.0.0")
for router in (health, documents, chat):
    app.include_router(router, prefix="/api")
