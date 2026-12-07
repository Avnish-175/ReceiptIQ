from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    service: str
    database: str


class MessageResponse(BaseModel):
    message: str
