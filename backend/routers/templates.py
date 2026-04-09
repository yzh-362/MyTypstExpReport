from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models import User, TypstTemplate
from schemas import TemplateSubmitRequest, TemplateResponse
from auth_utils import get_current_active_user
from utils.similarity import calculate_hash, is_duplicate

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.post("/submit", response_model=TemplateResponse)
async def submit_template(
    request: TemplateSubmitRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Submit a Typst template/experiment for storage.
    Checks for duplicates with 95% similarity threshold.
    """
    # Get all existing templates
    existing_templates = db.query(TypstTemplate).all()
    existing_data = [(t.content_hash, t.source_code) for t in existing_templates]
    
    # Check for duplicates
    is_dup, similarity, matched_hash = is_duplicate(
        request.source_code, 
        existing_data, 
        threshold=0.95
    )
    
    if is_dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Content is too similar to existing template (similarity: {similarity:.2%}). Submission rejected."
        )
    
    # Calculate hash for new content
    content_hash = calculate_hash(request.source_code)
    
    # Create new template entry
    template = TypstTemplate(
        content_hash=content_hash,
        source_code=request.source_code,
        similarity_score=similarity,
        author_id=current_user.id
    )
    
    db.add(template)
    db.commit()
    db.refresh(template)
    
    return template


@router.get("", response_model=List[TemplateResponse])
async def list_templates(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all submitted templates"""
    templates = db.query(TypstTemplate).all()
    return templates


@router.get("/{template_id}", response_model=TemplateResponse)
async def get_template(
    template_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get a specific template by ID"""
    template = db.query(TypstTemplate).filter(TypstTemplate.id == template_id).first()
    
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    return template


@router.delete("/{template_id}")
async def delete_template(
    template_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Delete a template (only by author or admin)"""
    template = db.query(TypstTemplate).filter(TypstTemplate.id == template_id).first()
    
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    if template.author_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to delete this template")
    
    db.delete(template)
    db.commit()
    
    return {"message": "Template deleted successfully"}
