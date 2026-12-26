from pydantic import BaseModel,Field 
class ChatRequest(BaseModel):
    message: str = Field(
        ...,
        min_length=1,
        max_length=3000,
        description="User's message"
    )
class ChatResponse(BaseModel):
    reply: str
    status: str = "success"
