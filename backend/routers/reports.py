from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import json
from pathlib import Path

from database import get_db
from models import User, Report
from schemas import ReportCreate, ReportUpdate, ReportResponse, Cell
from auth_utils import get_current_active_user
from services.compile_service import compile_service
from pydantic import BaseModel

router = APIRouter(prefix="/api/reports", tags=["reports"])


def parse_cells(cells_str: str) -> List[Cell]:
    """Parse cells JSON string to list of Cell objects"""
    try:
        cells_data = json.loads(cells_str) if cells_str else []
        return [Cell(**cell) for cell in cells_data]
    except (json.JSONDecodeError, TypeError):
        return []


def serialize_cells(cells: List[Cell]) -> str:
    """Serialize list of Cell objects to JSON string"""
    return json.dumps([cell.dict() for cell in cells])


@router.get("", response_model=List[ReportResponse])
async def list_reports(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all reports for current user"""
    reports = db.query(Report).filter(Report.author_id == current_user.id).all()
    
    # Parse cells for each report
    result = []
    for report in reports:
        report_dict = {
            "id": report.id,
            "title": report.title,
            "author_id": report.author_id,
            "cells": parse_cells(report.cells),
            "created_at": report.created_at,
            "updated_at": report.updated_at
        }
        result.append(ReportResponse(**report_dict))
    
    return result


@router.post("", response_model=ReportResponse)
async def create_report(
    report_data: ReportCreate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Create a new report"""
    cells = report_data.cells if report_data.cells else []

    db_report = Report(
        title=report_data.title,
        author_id=current_user.id,
        cells=serialize_cells(cells)
    )

    # Set optional fields if provided
    if report_data.experiment_id is not None:
        db_report.experiment_id = report_data.experiment_id
    if report_data.experiment_date is not None:
        # Store date as string (ISO format from frontend)
        db_report.experiment_date = report_data.experiment_date
    if report_data.experiment_location is not None:
        db_report.experiment_location = report_data.experiment_location

    db.add(db_report)
    db.commit()
    db.refresh(db_report)

    return ReportResponse(
        id=db_report.id,
        title=db_report.title,
        author_id=db_report.author_id,
        cells=cells,
        created_at=db_report.created_at,
        updated_at=db_report.updated_at
    )


@router.get("/{report_id}", response_model=ReportResponse)
async def get_report(
    report_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get a specific report"""
    report = db.query(Report).filter(Report.id == report_id).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    if report.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this report")
    
    return ReportResponse(
        id=report.id,
        title=report.title,
        author_id=report.author_id,
        cells=parse_cells(report.cells),
        created_at=report.created_at,
        updated_at=report.updated_at
    )


@router.put("/{report_id}", response_model=ReportResponse)
async def update_report(
    report_id: str,
    report_data: ReportUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Update a report"""
    report = db.query(Report).filter(Report.id == report_id).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    if report.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update this report")
    
    # Update fields
    if report_data.title is not None:
        report.title = report_data.title
    
    if report_data.cells is not None:
        report.cells = serialize_cells(report_data.cells)
    
    report.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(report)
    
    return ReportResponse(
        id=report.id,
        title=report.title,
        author_id=report.author_id,
        cells=parse_cells(report.cells),
        created_at=report.created_at,
        updated_at=report.updated_at
    )


@router.delete("/{report_id}")
async def delete_report(
    report_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Delete a report"""
    report = db.query(Report).filter(Report.id == report_id).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    if report.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this report")
    
    db.delete(report)
    db.commit()
    
    return {"message": "Report deleted successfully"}


class SubmitReportRequest(BaseModel):
    body_content: str


@router.post("/{report_id}/submit")
async def submit_report(
    report_id: str,
    request: SubmitReportRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Submit a report (mark as finalized) and compile PDF"""
    report = db.query(Report).filter(Report.id == report_id).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    if report.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to submit this report")
    
    if report.is_submitted:
        raise HTTPException(status_code=400, detail="Report already submitted")
    
    # Compile PDF using the same logic as real-time compilation
    try:
        # Build metadata (same as frontend)
        metadata = {
            'college': current_user.college or '化学化工学院',
            'major': current_user.major or '化学',
            'student_id': current_user.student_id or '',
            'name': current_user.display_name or '学生',
            'course': '课程名称',  # Can be enhanced with actual course data
            'location': report.experiment_location or '实验地点',
            'project': report.title or '实验报告',
        }
        
        # Add experiment date if available
        if report.experiment_date and len(report.experiment_date) >= 10:
            try:
                metadata['year'] = report.experiment_date[:4]
                metadata['month'] = report.experiment_date[5:7].lstrip('0') or '1'
                metadata['day'] = report.experiment_date[8:10].lstrip('0') or '1'
            except:
                pass
        
        # Assemble full Typst code using the same function
        full_code = compile_service.assemble_full_code(request.body_content, metadata)
        
        # Compile to PDF
        pdf_bytes = await compile_service.compile(full_code)
        
        # Save PDF to file
        pdf_dir = Path(__file__).parent.parent / "compiled_pdfs"
        pdf_dir.mkdir(exist_ok=True)
        pdf_path = pdf_dir / f"{report_id}.pdf"
        pdf_path.write_bytes(pdf_bytes)
        
        # Update report with PDF path
        report.compiled_pdf_path = str(pdf_path)
        
    except Exception as e:
        print(f"Failed to compile PDF during submission: {e}")
        import traceback
        traceback.print_exc()
        # Continue with submission even if compilation fails
    
    report.is_submitted = True
    report.submitted_at = datetime.utcnow()
    db.commit()
    db.refresh(report)
    
    return {
        "message": "Report submitted successfully",
        "report_id": report.id,
        "is_submitted": True,
        "submitted_at": report.submitted_at,
        "pdf_saved": report.compiled_pdf_path is not None
    }


@router.get("/{report_id}/pdf")
async def get_report_pdf(
    report_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get the compiled PDF for a submitted report"""
    report = db.query(Report).filter(Report.id == report_id).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    # Check permission: author, teacher, or admin can view
    if report.author_id != current_user.id and current_user.role not in ["teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Not authorized to view this report")
    
    # Check if report is submitted and has PDF
    if not report.is_submitted:
        raise HTTPException(status_code=400, detail="Report is not submitted yet")
    
    if not report.compiled_pdf_path:
        raise HTTPException(status_code=404, detail="PDF not found for this report")
    
    pdf_path = Path(report.compiled_pdf_path)
    if not pdf_path.exists():
        raise HTTPException(status_code=404, detail="PDF file not found")
    
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"report_{report_id}.pdf",
        headers={
            "Content-Disposition": f"inline; filename=report_{report_id}.pdf",
            "X-Submitted": "true"
        }
    )
