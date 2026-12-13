from pydantic import BaseModel, ConfigDict, Field


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    conversationId: str | None = None
    question: str = Field(min_length=1, max_length=4000)
    department: str = Field(min_length=1, max_length=80)
