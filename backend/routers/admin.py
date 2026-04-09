"""
Admin router for managing reports and grading.
"""
import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel

from database import get_db
from models import Report, User, Course, Experiment
from auth_utils import get_current_user, hash_password
from schemas import ReportResponse, CourseResponse, ExperimentResponse

router = APIRouter(prefix="/api/admin", tags=["admin"])


class GradeRequest(BaseModel):
    score: float  # 0-100
    feedback: Optional[str] = None


class ReportWithGrade(ReportResponse):
    score: Optional[float] = None
    feedback: Optional[str] = None
    graded_by: Optional[str] = None
    graded_at: Optional[datetime] = None
    grader_name: Optional[str] = None


class ReportsListResponse(BaseModel):
    total: int
    reports: List[ReportWithGrade]


@router.get("/reports", response_model=ReportsListResponse)
async def get_all_reports(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    graded: Optional[bool] = None,
    experiment_id: Optional[str] = None,
    course_id: Optional[str] = None,
    college: Optional[str] = None,
    major: Optional[str] = None,
    experiment_date_from: Optional[str] = None,
    experiment_date_to: Optional[str] = None,
    is_submitted: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get all reports with optional filtering.
    Requires admin or teacher role.
    """
    # Check if user has permission
    if current_user.role not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="权限不足")
    
    # Use joinedload to eagerly load author and grader relationships
    query = db.query(Report).options(
        joinedload(Report.author),
        joinedload(Report.grader),
        joinedload(Report.experiment)
    )

    # Apply search filter
    if search:
        query = query.filter(Report.title.contains(search))

    # Apply graded filter
    if graded is not None:
        if graded:
            query = query.filter(Report.score.isnot(None))
        else:
            query = query.filter(Report.score.is_(None))
    
    # Apply experiment filter
    if experiment_id:
        query = query.filter(Report.experiment_id == experiment_id)
    
    # Apply course filter (need to join with experiment)
    if course_id:
        query = query.join(Experiment).filter(Experiment.course_id == course_id)
    
    # Apply college filter (through author)
    if college:
        query = query.join(User, Report.author_id == User.id).filter(User.college == college)
    
    # Apply major filter (through author)
    if major:
        query = query.join(User, Report.author_id == User.id).filter(User.major == major)
    
    # Apply experiment date range filter
    if experiment_date_from:
        query = query.filter(Report.experiment_date >= experiment_date_from)
    if experiment_date_to:
        query = query.filter(Report.experiment_date <= experiment_date_to)
    
    # Apply submission status filter
    if is_submitted is not None:
        if is_submitted:
            query = query.filter(Report.is_submitted == 1)
        else:
            query = query.filter(Report.is_submitted == 0)

    # Get total count
    total = query.count()

    # Get paginated results
    reports = query.order_by(Report.created_at.desc()).offset(skip).limit(limit).all()
    
    # Format response
    result = []
    for report in reports:
        # Parse cells from JSON string to list
        try:
            cells = json.loads(report.cells) if report.cells else []
        except (json.JSONDecodeError, TypeError):
            cells = []

        report_dict = {
            "id": report.id,
            "title": report.title,
            "author_id": report.author_id,
            "author_name": report.author.display_name if report.author else None,
            "author_student_id": report.author.student_id if report.author else None,
            "author_college": report.author.college if report.author else None,
            "author_major": report.author.major if report.author else None,
            "experiment_id": report.experiment_id,
            "experiment_name": report.experiment.name if report.experiment else None,
            "course_name": report.experiment.course.name if report.experiment and report.experiment.course else None,
            "experiment_date": report.experiment_date,
            "experiment_location": report.experiment_location,
            "cells": cells,
            "created_at": report.created_at,
            "updated_at": report.updated_at,
            "score": report.score,
            "feedback": report.feedback,
            "graded_by": report.graded_by,
            "graded_at": report.graded_at,
            "grader_name": report.grader.display_name if report.grader else None,
            "is_submitted": bool(report.is_submitted),
            "submitted_at": report.submitted_at
        }
        result.append(report_dict)

    return {"total": total, "reports": result}


@router.get("/reports/{report_id}", response_model=ReportWithGrade)
async def get_report_detail(
    report_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get detailed information about a specific report.
    Requires admin or teacher role.
    """
    if current_user.role not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="权限不足")
    
    report = db.query(Report).options(
        joinedload(Report.author),
        joinedload(Report.grader)
    ).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="报告不存在")

    # Parse cells from JSON string to list
    try:
        cells = json.loads(report.cells) if report.cells else []
    except (json.JSONDecodeError, TypeError):
        cells = []

    return {
        "id": report.id,
        "title": report.title,
        "author_id": report.author_id,
        "author_name": report.author.display_name if report.author else None,
        "author_student_id": report.author.student_id if report.author else None,
        "author_college": report.author.college if report.author else None,
        "author_major": report.author.major if report.author else None,
        "experiment_id": report.experiment_id,
        "experiment_name": report.experiment.name if report.experiment else None,
        "course_name": report.experiment.course.name if report.experiment and report.experiment.course else None,
        "experiment_date": report.experiment_date,
        "experiment_location": report.experiment_location,
        "cells": cells,
        "created_at": report.created_at,
        "updated_at": report.updated_at,
        "score": report.score,
        "feedback": report.feedback,
        "graded_by": report.graded_by,
        "graded_at": report.graded_at,
        "grader_name": report.grader.display_name if report.grader else None,
        "is_submitted": bool(report.is_submitted),
        "submitted_at": report.submitted_at
    }


@router.post("/reports/{report_id}/grade")
async def grade_report(
    report_id: str,
    grade_data: GradeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Grade a report (assign score and feedback).
    Requires admin or teacher role.
    """
    if current_user.role not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="权限不足")
    
    # Validate score
    if grade_data.score < 0 or grade_data.score > 100:
        raise HTTPException(status_code=400, detail="分数必须在 0-100 之间")
    
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="报告不存在")
    
    # Update grading information
    report.score = grade_data.score
    report.feedback = grade_data.feedback
    report.graded_by = current_user.id
    report.graded_at = datetime.utcnow()
    
    db.commit()
    db.refresh(report)
    
    return {
        "message": "评分成功",
        "report_id": report.id,
        "score": report.score,
        "feedback": report.feedback,
        "graded_by": current_user.display_name,
        "graded_at": report.graded_at
    }


@router.delete("/reports/{report_id}")
async def delete_report(
    report_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Delete a report.
    Requires admin role.
    """
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="报告不存在")
    
    db.delete(report)
    db.commit()
    
    return {"message": "报告已删除"}


@router.get("/stats")
async def get_statistics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get statistics about reports.
    Requires admin or teacher role.
    """
    if current_user.role not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="权限不足")
    
    total_reports = db.query(Report).count()
    graded_reports = db.query(Report).filter(Report.score.isnot(None)).count()
    ungraded_reports = total_reports - graded_reports
    
    # Calculate average score
    avg_score_result = db.query(Report.score).filter(Report.score.isnot(None)).all()
    avg_score = sum([r[0] for r in avg_score_result]) / len(avg_score_result) if avg_score_result else 0
    
    return {
        "total_reports": total_reports,
        "graded_reports": graded_reports,
        "ungraded_reports": ungraded_reports,
        "average_score": round(avg_score, 2)
    }


# Course Management
class CreateCourseRequest(BaseModel):
    code: str
    name: str
    description: Optional[str] = None


class CreateExperimentRequest(BaseModel):
    course_id: str
    name: str
    description: Optional[str] = None
    location: Optional[str] = None


@router.get("/courses", response_model=List[CourseResponse])
async def list_all_courses(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all courses (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    courses = db.query(Course).all()
    return courses


@router.post("/courses", response_model=CourseResponse)
async def create_course(
    course_data: CreateCourseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new course (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    # Check if course code already exists
    existing = db.query(Course).filter(Course.code == course_data.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="课程代码已存在")
    
    course = Course(
        code=course_data.code,
        name=course_data.name,
        description=course_data.description
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@router.put("/courses/{course_id}", response_model=CourseResponse)
async def update_course(
    course_id: str,
    course_data: CreateCourseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a course (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="课程不存在")
    
    # Check if new code conflicts with other courses
    if course_data.code != course.code:
        existing = db.query(Course).filter(Course.code == course_data.code).first()
        if existing:
            raise HTTPException(status_code=400, detail="课程代码已存在")
    
    course.code = course_data.code
    course.name = course_data.name
    course.description = course_data.description

    db.commit()
    db.refresh(course)
    return course


@router.delete("/courses/{course_id}")
async def delete_course(
    course_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a course (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="课程不存在")
    
    db.delete(course)
    db.commit()
    return {"message": "课程已删除"}


# Experiment Management
@router.get("/experiments", response_model=List[ExperimentResponse])
async def list_all_experiments_admin(
    course_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all experiments with optional course filter (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    query = db.query(Experiment)
    if course_id:
        query = query.filter(Experiment.course_id == course_id)
    
    experiments = query.all()
    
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


@router.post("/experiments", response_model=ExperimentResponse)
async def create_experiment(
    exp_data: CreateExperimentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new experiment (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    # Verify course exists
    course = db.query(Course).filter(Course.id == exp_data.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="课程不存在")
    
    experiment = Experiment(
        course_id=exp_data.course_id,
        name=exp_data.name,
        description=exp_data.description,
        location=exp_data.location
    )
    db.add(experiment)
    db.commit()
    db.refresh(experiment)
    
    return ExperimentResponse(
        id=experiment.id,
        name=experiment.name,
        description=experiment.description,
        location=experiment.location,
        course_id=experiment.course_id,
        course_name=course.name,
        created_at=experiment.created_at
    )


@router.put("/experiments/{experiment_id}", response_model=ExperimentResponse)
async def update_experiment(
    experiment_id: str,
    exp_data: CreateExperimentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update an experiment (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    experiment = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not experiment:
        raise HTTPException(status_code=404, detail="实验项目不存在")
    
    # Verify course exists if changed
    if exp_data.course_id != experiment.course_id:
        course = db.query(Course).filter(Course.id == exp_data.course_id).first()
        if not course:
            raise HTTPException(status_code=404, detail="课程不存在")
    
    experiment.course_id = exp_data.course_id
    experiment.name = exp_data.name
    experiment.description = exp_data.description
    experiment.location = exp_data.location

    db.commit()
    db.refresh(experiment)
    
    course = db.query(Course).filter(Course.id == experiment.course_id).first()
    return ExperimentResponse(
        id=experiment.id,
        name=experiment.name,
        description=experiment.description,
        location=experiment.location,
        course_id=experiment.course_id,
        course_name=course.name if course else None,
        created_at=experiment.created_at
    )


@router.delete("/experiments/{experiment_id}")
async def delete_experiment(
    experiment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete an experiment (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    experiment = db.query(Experiment).filter(Experiment.id == experiment_id).first()
    if not experiment:
        raise HTTPException(status_code=404, detail="实验项目不存在")
    
    db.delete(experiment)
    db.commit()
    return {"message": "实验项目已删除"}


# Student Password Management
class UpdateStudentPasswordRequest(BaseModel):
    student_password: str  # The dedicated password for student


class StudentListItem(BaseModel):
    id: str
    display_name: str
    student_id: str
    email: str
    college: Optional[str] = None
    major: Optional[str] = None
    has_password: bool = False  # Whether student has set a dedicated password
    created_at: datetime


class StudentListResponse(BaseModel):
    total: int
    students: List[StudentListItem]


@router.get("/students", response_model=StudentListResponse)
async def list_students(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    college: Optional[str] = None,
    major: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all students with optional filtering (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    query = db.query(User).filter(User.role == "user")
    
    # Apply search filter
    if search:
        query = query.filter(
            (User.display_name.contains(search)) |
            (User.student_id.contains(search)) |
            (User.email.contains(search))
        )
    
    # Apply college filter
    if college:
        query = query.filter(User.college == college)
    
    # Apply major filter
    if major:
        query = query.filter(User.major == major)
    
    total = query.count()
    students = query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()
    
    result = []
    for student in students:
        result.append(StudentListItem(
            id=student.id,
            display_name=student.display_name,
            student_id=student.student_id,
            email=student.email,
            college=student.college,
            major=student.major,
            has_password=student.student_password is not None,
            created_at=student.created_at
        ))

    return {"total": total, "students": result}


@router.put("/students/{student_id}/password")
async def update_student_password(
    student_id: str,
    password_data: UpdateStudentPasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a student's dedicated password (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")

    student = db.query(User).filter(User.id == student_id, User.role == "user").first()
    if not student:
        raise HTTPException(status_code=404, detail="学生不存在")

    # Hash the password before storing
    hashed_pwd = hash_password(password_data.student_password)
    student.student_password = hashed_pwd
    db.commit()
    db.refresh(student)

    return {
        "message": "学生密码已更新",
        "student_id": student.id,
        "student_name": student.display_name,
        "has_password": True
    }


@router.get("/students/{student_id}", response_model=StudentListItem)
async def get_student_detail(
    student_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get detailed information about a specific student (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    
    student = db.query(User).filter(User.id == student_id, User.role == "user").first()
    if not student:
        raise HTTPException(status_code=404, detail="学生不存在")
    
    return StudentListItem(
        id=student.id,
        display_name=student.display_name,
        student_id=student.student_id,
        email=student.email,
        college=student.college,
        major=student.major,
        has_password=student.student_password is not None,
        created_at=student.created_at
    )
