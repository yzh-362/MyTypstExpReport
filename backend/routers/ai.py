from fastapi import APIRouter, Depends, HTTPException
from typing import List

from schemas import ChatRequest, ChatResponse, GenerateCellRequest, GenerateCellResponse
from services.ai_service import ai_service
from auth_utils import get_current_active_user
from models import User

router = APIRouter(prefix="/api", tags=["ai"])


@router.post("/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    current_user: User = Depends(get_current_active_user)
):
    """Chat with AI assistant"""
    try:
        reply = await ai_service.chat(request.messages, request.current_cells)
        return ChatResponse(reply=reply)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")


@router.post("/generate-cell", response_model=GenerateCellResponse)
async def generate_cell(
    request: GenerateCellRequest,
    current_user: User = Depends(get_current_active_user)
):
    """Generate or improve cell content with AI"""
    try:
        reply = await ai_service.generate_cell(request.content, request.type)
        return GenerateCellResponse(reply=reply)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Generation failed: {str(e)}")
