from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models import User, Course, Experiment
from schemas import CourseResponse, ExperimentResponse
from auth_utils import get_current_active_user

router = APIRouter(prefix="/api/courses", tags=["courses"])


@router.get("", response_model=List[CourseResponse])
async def list_courses(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all available courses"""
    courses = db.query(Course).all()
    return courses


@router.get("/{course_id}/experiments", response_model=List[ExperimentResponse])
async def list_course_experiments(
    course_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all experiments for a course"""
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    experiments = db.query(Experiment).filter(Experiment.course_id == course_id).all()
    
    # Add course_name to each experiment
    result = []
    for exp in experiments:
        result.append(ExperimentResponse(
            id=exp.id,
            name=exp.name,
            description=exp.description,
            location=exp.location,
            course_id=exp.course_id,
            course_name=course.name,
            created_at=exp.created_at
        ))
    
    return result


@router.get("/experiments/all", response_model=List[ExperimentResponse])
async def list_all_experiments(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all experiments across all courses"""
    experiments = db.query(Experiment).all()
    
    result = []
    for exp in experiments:
        course = db.query(Course).filter(Course.id == exp.course_id).first()
        result.append(ExperimentResponse(
            id=exp.id,
            name=exp.name,
            description=exp.description,
            location=exp.location,
            course_id=exp.course_id,
            course_name=course.name if course else None,
            created_at=exp.created_at
        ))
    
    return result
