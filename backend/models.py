from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Float, Integer
from sqlalchemy.orm import relationship
from database import Base, MaterialsBase, ExperimentDataBase
from datetime import datetime
import uuid


def generate_uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, index=True, nullable=False)
    display_name = Column(String, nullable=False)
    student_id = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)  # For initial login/auth
    role = Column(String, default="user")  # user, teacher, admin
    
    # Additional student info
    college = Column(String, nullable=True)  # 学院
    major = Column(String, nullable=True)    # 专业
    
    # Dedicated password for students (separate from auth password)
    # Students use student_id to login, but have a separate password for verification
    student_password = Column(String, nullable=True)  # Hashed password set by admin
    
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationship
    reports = relationship("Report", back_populates="author", foreign_keys="Report.author_id", cascade="all, delete-orphan")


class Course(Base):
    """课程信息"""
    __tablename__ = "courses"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, nullable=False)           # 课程名称
    code = Column(String, unique=True, nullable=True)  # 课程代码
    description = Column(Text, nullable=True)       # 课程描述
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationship
    experiments = relationship("Experiment", back_populates="course", cascade="all, delete-orphan")


class Experiment(Base):
    """实验项目信息"""
    __tablename__ = "experiments"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, nullable=False)           # 实验名称
    description = Column(Text, nullable=True)       # 实验描述
    location = Column(String, nullable=True)        # 实验地点
    course_id = Column(String, ForeignKey("courses.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationship
    course = relationship("Course", back_populates="experiments")
    reports = relationship("Report", back_populates="experiment")


class Report(Base):
    __tablename__ = "reports"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, default="未命名实验报告")
    
    # Author information
    author_id = Column(String, ForeignKey("users.id"), nullable=False)
    
    # Experiment information
    experiment_id = Column(String, ForeignKey("experiments.id"), nullable=True)
    
    # Report metadata (for quick access without parsing cells)
    experiment_date = Column(String, nullable=True)  # 实验日期 (ISO format string)
    experiment_location = Column(String, nullable=True)  # 实验地点
    
    # Store the cells data (experiment content)
    cells = Column(Text, default="[]")  # JSON stringified array
    
    # Compilation status
    compiled_pdf_path = Column(String, nullable=True)  # Path to compiled PDF
    last_compiled_at = Column(DateTime, nullable=True)
    
    # Submission status
    is_submitted = Column(Integer, default=0)  # 0 = draft, 1 = submitted
    submitted_at = Column(DateTime, nullable=True)
    
    # Grading fields
    score = Column(Float, nullable=True)
    feedback = Column(Text, nullable=True)
    graded_by = Column(String, ForeignKey("users.id"), nullable=True)
    graded_at = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    author = relationship("User", back_populates="reports", foreign_keys=[author_id])
    experiment = relationship("Experiment", back_populates="reports")
    grader = relationship("User", foreign_keys=[graded_by])


class ExperimentDataRecord(ExperimentDataBase):
    """实验数据记录 - 用于研究原始数据积累（独立数据库）

    存储实验相关的原始数据，支持多种数据格式，便于后续研究分析。
    数据与主业务逻辑分离，存储在独立的 experiment_data 数据库中。

    注意：此表存储在独立的数据库中（reports_experiment_data.db）
    """
    __tablename__ = "experiment_data_records"

    id = Column(String, primary_key=True, default=generate_uuid)

    # Data identification
    data_key = Column(String, nullable=False, index=True)      # 数据标识键
    category = Column(String, nullable=True, index=True)       # 数据分类（如：physics, chemistry, biology）
    subcategory = Column(String, nullable=True)                # 子分类

    # Flexible data storage
    string_value = Column(Text, nullable=True)                 # 字符串数据
    numeric_value = Column(Float, nullable=True)               # 数值数据
    integer_value = Column(Integer, nullable=True)             # 整型数据
    json_data = Column(Text, nullable=True)                    # JSON格式复杂数据
    binary_data = Column(Text, nullable=True)                  # Base64编码的二进制数据
    data_type = Column(String, default="string")               # 数据类型标识

    # Metadata for research
    experiment_name = Column(String, nullable=True)            # 实验名称
    experiment_date = Column(String, nullable=True)            # 实验日期
    equipment_id = Column(String, nullable=True)               # 设备ID
    sample_id = Column(String, nullable=True)                  # 样品ID
    operator = Column(String, nullable=True)                   # 操作员

    # Data quality and status
    data_quality = Column(String, default="raw")               # 数据质量：raw, processed, verified
    is_valid = Column(Integer, default=1)                      # 数据是否有效
    notes = Column(Text, nullable=True)                        # 备注说明

    # Source tracking
    source_type = Column(String, nullable=True)                # 数据来源类型
    source_id = Column(String, nullable=True)                  # 来源ID
    raw_filename = Column(String, nullable=True)               # 原始文件名

    # Timestamps
    recorded_at = Column(DateTime, default=datetime.utcnow)    # 数据记录时间
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ExperimentDataBatch(ExperimentDataBase):
    """实验数据批次 - 用于批量数据管理（独立数据库）

    支持批量导入和管理实验数据，便于大规模数据积累。
    """
    __tablename__ = "experiment_data_batches"

    id = Column(String, primary_key=True, default=generate_uuid)

    batch_name = Column(String, nullable=False)                # 批次名称
    batch_description = Column(Text, nullable=True)            # 批次描述
    experiment_type = Column(String, nullable=True)            # 实验类型

    # Batch statistics
    total_records = Column(Integer, default=0)                 # 记录总数
    valid_records = Column(Integer, default=0)                 # 有效记录数

    # Status
    status = Column(String, default="pending")                 # 状态：pending, processing, completed, error
    processing_notes = Column(Text, nullable=True)             # 处理备注

    # Source info
    imported_by = Column(String, nullable=True)                # 导入者
    import_method = Column(String, nullable=True)              # 导入方式

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Grading fields (使用字符串ID，不使用外键，因为此表在独立数据库)
    score = Column(Float, nullable=True)
    feedback = Column(Text, nullable=True)
    graded_by = Column(String, nullable=True)  # 评分者ID（字符串，无外键约束）
    graded_at = Column(DateTime, nullable=True)
    
    # Submission status
    is_submitted = Column(Integer, default=0)  # 0 = draft, 1 = submitted
    submitted_at = Column(DateTime, nullable=True)
    
    # Note: No foreign key relationships to main database tables
    # This model is in a separate database, so we use string IDs only


class TypstTemplate(Base):
    """Store validated Typst templates/experiments to prevent duplicates"""
    __tablename__ = "typst_templates"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    content_hash = Column(String, unique=True, index=True, nullable=False)
    source_code = Column(Text, nullable=False)
    similarity_score = Column(Float, default=0.0)
    author_id = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    author = relationship("User")


class CourseMaterial(MaterialsBase):
    """课程资料存储 - 用于AI对接（独立数据库）
    
    可以存储任意键值对数据（字符串或数值），用于保存课程相关的
    各种资料，方便后续AI进行数据分析和处理。
    
    注意：此表存储在独立的数据库中（reports_materials.db）
    """
    __tablename__ = "course_materials"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    course_id = Column(String, nullable=True)  # 关联课程ID（可选，不建立外键）
    experiment_id = Column(String, nullable=True)  # 关联实验ID（可选，不建立外键）
    
    # Key-value storage for flexible data
    key = Column(String, nullable=False, index=True)  # 数据键名
    string_value = Column(Text, nullable=True)        # 字符串值
    numeric_value = Column(Float, nullable=True)      # 数值
    data_type = Column(String, default="string")      # 数据类型: string, numeric, json
    
    # Metadata
    description = Column(Text, nullable=True)         # 数据描述
    created_by = Column(String, nullable=True)        # 创建者ID（不建立外键）
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
