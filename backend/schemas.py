from pydantic import BaseModel, Field
from typing import Optional, List, Any
from datetime import datetime


# ============== User Schemas ==============

class UserBase(BaseModel):
    display_name: str
    student_id: str


class UserCreate(UserBase):
    college: Optional[str] = None
    major: Optional[str] = None


class UserResponse(UserBase):
    id: str
    email: str
    role: str
    college: Optional[str] = None
    major: Optional[str] = None
    created_at: datetime
    
    class Config:
        orm_mode = True


# ============== Course Schemas ==============

class CourseBase(BaseModel):
    name: str
    code: Optional[str] = None
    description: Optional[str] = None


class CourseCreate(CourseBase):
    pass


class CourseResponse(CourseBase):
    id: str
    created_at: datetime
    
    class Config:
        orm_mode = True


# ============== Experiment Schemas ==============

class ExperimentBase(BaseModel):
    name: str
    description: Optional[str] = None
    location: Optional[str] = None


class ExperimentCreate(ExperimentBase):
    course_id: str


class ExperimentResponse(ExperimentBase):
    id: str
    course_id: str
    course_name: Optional[str] = None
    created_at: datetime
    
    class Config:
        orm_mode = True


# ============== Report Schemas ==============

class Cell(BaseModel):
    id: str
    type: str  # 'typst', 'plot', 'code-block', 'question', 'table-v2'
    content: Optional[str] = ""
    sectionName: Optional[str] = None
    data: Optional[Any] = None
    indentLevel: Optional[int] = 0
    isLocked: Optional[bool] = False
    
    class Config:
        extra = "ignore"


class ReportBase(BaseModel):
    title: str = "未命名实验报告"


class ReportCreate(ReportBase):
    cells: Optional[List[Cell]] = None
    experiment_id: Optional[str] = None
    experiment_date: Optional[str] = None  # Accept string from frontend
    experiment_location: Optional[str] = None


class ReportUpdate(BaseModel):
    title: Optional[str] = None
    cells: Optional[List[Cell]] = None
    experiment_id: Optional[str] = None
    experiment_date: Optional[datetime] = None
    experiment_location: Optional[str] = None


class ReportResponse(ReportBase):
    id: str
    author_id: str
    author_name: Optional[str] = None
    author_student_id: Optional[str] = None
    author_college: Optional[str] = None
    author_major: Optional[str] = None
    
    experiment_id: Optional[str] = None
    experiment_name: Optional[str] = None
    course_name: Optional[str] = None
    experiment_date: Optional[str] = None  # ISO format string
    experiment_location: Optional[str] = None
    
    cells: List[Cell]
    created_at: datetime
    updated_at: datetime
    
    # Grading fields
    score: Optional[float] = None
    feedback: Optional[str] = None
    graded_by: Optional[str] = None
    graded_at: Optional[datetime] = None
    grader_name: Optional[str] = None
    
    # Submission status
    is_submitted: bool = False
    submitted_at: Optional[datetime] = None
    
    class Config:
        orm_mode = True


class ReportListItem(BaseModel):
    """Simplified report info for list views"""
    id: str
    title: str
    author_id: str
    author_name: Optional[str] = None
    author_student_id: Optional[str] = None
    author_college: Optional[str] = None
    author_major: Optional[str] = None
    
    experiment_id: Optional[str] = None
    experiment_name: Optional[str] = None
    course_name: Optional[str] = None
    experiment_date: Optional[str] = None  # ISO format string
    experiment_location: Optional[str] = None
    
    created_at: datetime
    updated_at: datetime
    score: Optional[float] = None
    is_submitted: bool = False
    
    class Config:
        orm_mode = True


# ============== Auth Schemas ==============

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    user_id: Optional[str] = None


class LoginRequest(BaseModel):
    name: str
    student_id: str
    college: Optional[str] = None
    major: Optional[str] = None


class CredentialsLoginRequest(BaseModel):
    email: str
    password: str


# ============== AI Schemas ==============

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    current_cells: List[Cell]


class ChatResponse(BaseModel):
    reply: str


class GenerateCellRequest(BaseModel):
    content: str
    type: str


class GenerateCellResponse(BaseModel):
    reply: str


# ============== Compile Schemas ==============

class CompileRequest(BaseModel):
    typst_code: Optional[str] = None
    body_content: Optional[str] = None
    metadata: Optional[dict] = None
    config_toml: Optional[str] = None
    report_id: Optional[str] = None  # For checking if report is submitted


# ============== Template Schemas ==============

class TemplateSubmitRequest(BaseModel):
    source_code: str


class TemplateResponse(BaseModel):
    id: str
    content_hash: str
    source_code: str
    similarity_score: float
    author_id: str
    created_at: datetime
    
    class Config:
        orm_mode = True


class HealthResponse(BaseModel):
    status: str


# ============== Grading Schemas ==============

class GradeRequest(BaseModel):
    score: float = Field(..., ge=0, le=100)
    feedback: Optional[str] = None


class GradeResponse(BaseModel):
    report_id: str
    score: float
    feedback: Optional[str] = None
    graded_by: str
    graded_at: datetime
    grader_name: Optional[str] = None


class AdminStats(BaseModel):
    total_reports: int
    total_students: int
    graded_reports: int
    ungraded_reports: int
    average_score: Optional[float] = None


# ============== Password Schemas ==============

class ChangePasswordRequest(BaseModel):
    current_password: Optional[str] = None  # Optional for first time setup
    new_password: str
    confirm_password: str


class ChangePasswordResponse(BaseModel):
    message: str
    success: bool


# ============== Course Material Schemas (for AI integration) ==============

class CourseMaterialBase(BaseModel):
    key: str
    string_value: Optional[str] = None
    numeric_value: Optional[float] = None
    data_type: str = "string"  # string, numeric, json
    description: Optional[str] = None


class CourseMaterialCreate(CourseMaterialBase):
    course_id: Optional[str] = None
    experiment_id: Optional[str] = None


class CourseMaterialResponse(CourseMaterialBase):
    id: str
    course_id: Optional[str] = None
    experiment_id: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True


class CourseMaterialUpdate(BaseModel):
    string_value: Optional[str] = None
    numeric_value: Optional[float] = None
    data_type: Optional[str] = None
    description: Optional[str] = None


# ============== Experiment Data Schemas (for research data accumulation) ==============

class ExperimentDataRecordBase(BaseModel):
    data_key: str
    category: Optional[str] = None
    subcategory: Optional[str] = None
    string_value: Optional[str] = None
    numeric_value: Optional[float] = None
    integer_value: Optional[int] = None
    json_data: Optional[str] = None
    data_type: str = "string"  # string, numeric, integer, json, binary
    experiment_name: Optional[str] = None
    experiment_date: Optional[str] = None
    equipment_id: Optional[str] = None
    sample_id: Optional[str] = None
    operator: Optional[str] = None
    data_quality: str = "raw"  # raw, processed, verified
    notes: Optional[str] = None
    source_type: Optional[str] = None
    source_id: Optional[str] = None
    raw_filename: Optional[str] = None


class ExperimentDataRecordCreate(ExperimentDataRecordBase):
    pass


class ExperimentDataRecordResponse(ExperimentDataRecordBase):
    id: str
    is_valid: int = 1
    recorded_at: datetime
    created_at: datetime
    updated_at: datetime

    class Config:
        orm_mode = True


class ExperimentDataBatchBase(BaseModel):
    batch_name: str
    batch_description: Optional[str] = None
    experiment_type: Optional[str] = None


class ExperimentDataBatchCreate(ExperimentDataBatchBase):
    pass


class ExperimentDataBatchResponse(ExperimentDataBatchBase):
    id: str
    total_records: int = 0
    valid_records: int = 0
    status: str = "pending"  # pending, processing, completed, error
    processing_notes: Optional[str] = None
    imported_by: Optional[str] = None
    import_method: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        orm_mode = True


class ExperimentDataQuery(BaseModel):
    category: Optional[str] = None
    subcategory: Optional[str] = None
    data_key: Optional[str] = None
    experiment_name: Optional[str] = None
    data_quality: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    limit: int = 100
    offset: int = 0
