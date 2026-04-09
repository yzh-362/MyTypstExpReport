"""
Experiment Data Router - for research data accumulation
存储实验原始数据，独立于主业务数据库
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from datetime import datetime

from database import get_experiment_data_db
from models import ExperimentDataRecord, ExperimentDataBatch
from schemas import (
    ExperimentDataRecordCreate,
    ExperimentDataRecordResponse,
    ExperimentDataBatchCreate,
    ExperimentDataBatchResponse,
    ExperimentDataQuery,
)
from auth_utils import get_current_user
from models import User

router = APIRouter(prefix="/api/experiment-data", tags=["experiment-data"])


# ============== Experiment Data Records ==============

@router.post("/records", response_model=ExperimentDataRecordResponse)
async def create_data_record(
    data: ExperimentDataRecordCreate,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new experiment data record"""
    record = ExperimentDataRecord(
        data_key=data.data_key,
        category=data.category,
        subcategory=data.subcategory,
        string_value=data.string_value,
        numeric_value=data.numeric_value,
        integer_value=data.integer_value,
        json_data=data.json_data,
        data_type=data.data_type,
        experiment_name=data.experiment_name,
        experiment_date=data.experiment_date,
        equipment_id=data.equipment_id,
        sample_id=data.sample_id,
        operator=data.operator or current_user.display_name,
        data_quality=data.data_quality,
        notes=data.notes,
        source_type=data.source_type,
        source_id=data.source_id,
        raw_filename=data.raw_filename,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.post("/records/batch", response_model=List[ExperimentDataRecordResponse])
async def create_data_records_batch(
    records: List[ExperimentDataRecordCreate],
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Create multiple experiment data records in batch"""
    created_records = []
    for data in records:
        record = ExperimentDataRecord(
            data_key=data.data_key,
            category=data.category,
            subcategory=data.subcategory,
            string_value=data.string_value,
            numeric_value=data.numeric_value,
            integer_value=data.integer_value,
            json_data=data.json_data,
            data_type=data.data_type,
            experiment_name=data.experiment_name,
            experiment_date=data.experiment_date,
            equipment_id=data.equipment_id,
            sample_id=data.sample_id,
            operator=data.operator or current_user.display_name,
            data_quality=data.data_quality,
            notes=data.notes,
            source_type=data.source_type,
            source_id=data.source_id,
            raw_filename=data.raw_filename,
        )
        db.add(record)
        created_records.append(record)

    db.commit()
    for record in created_records:
        db.refresh(record)
    return created_records


@router.get("/records", response_model=List[ExperimentDataRecordResponse])
async def list_data_records(
    category: Optional[str] = Query(None),
    subcategory: Optional[str] = Query(None),
    data_key: Optional[str] = Query(None),
    experiment_name: Optional[str] = Query(None),
    data_quality: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    is_valid: Optional[int] = Query(1),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """List experiment data records with filters"""
    query = db.query(ExperimentDataRecord)

    if category:
        query = query.filter(ExperimentDataRecord.category == category)
    if subcategory:
        query = query.filter(ExperimentDataRecord.subcategory == subcategory)
    if data_key:
        query = query.filter(ExperimentDataRecord.data_key.contains(data_key))
    if experiment_name:
        query = query.filter(ExperimentDataRecord.experiment_name.contains(experiment_name))
    if data_quality:
        query = query.filter(ExperimentDataRecord.data_quality == data_quality)
    if date_from:
        query = query.filter(ExperimentDataRecord.experiment_date >= date_from)
    if date_to:
        query = query.filter(ExperimentDataRecord.experiment_date <= date_to)
    if is_valid is not None:
        query = query.filter(ExperimentDataRecord.is_valid == is_valid)

    records = query.order_by(ExperimentDataRecord.created_at.desc()).offset(offset).limit(limit).all()
    return records


@router.get("/records/{record_id}", response_model=ExperimentDataRecordResponse)
async def get_data_record(
    record_id: str,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Get a specific data record"""
    record = db.query(ExperimentDataRecord).filter(ExperimentDataRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Data record not found")
    return record


@router.put("/records/{record_id}", response_model=ExperimentDataRecordResponse)
async def update_data_record(
    record_id: str,
    data: ExperimentDataRecordCreate,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Update a data record"""
    record = db.query(ExperimentDataRecord).filter(ExperimentDataRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Data record not found")

    for field, value in data.dict().items():
        setattr(record, field, value)

    db.commit()
    db.refresh(record)
    return record


@router.delete("/records/{record_id}")
async def delete_data_record(
    record_id: str,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a data record (soft delete by marking invalid)"""
    record = db.query(ExperimentDataRecord).filter(ExperimentDataRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Data record not found")

    record.is_valid = 0
    db.commit()
    return {"message": "Data record marked as invalid"}


@router.get("/records/stats/summary")
async def get_data_stats(
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Get statistics about experiment data"""
    total_records = db.query(ExperimentDataRecord).count()
    valid_records = db.query(ExperimentDataRecord).filter(ExperimentDataRecord.is_valid == 1).count()
    invalid_records = total_records - valid_records

    # Category distribution
    categories = db.query(ExperimentDataRecord.category).distinct().all()
    category_counts = {}
    for cat in categories:
        if cat[0]:
            count = db.query(ExperimentDataRecord).filter(ExperimentDataRecord.category == cat[0]).count()
            category_counts[cat[0]] = count

    # Data quality distribution
    quality_counts = {}
    for quality in ["raw", "processed", "verified"]:
        count = db.query(ExperimentDataRecord).filter(ExperimentDataRecord.data_quality == quality).count()
        if count > 0:
            quality_counts[quality] = count

    return {
        "total_records": total_records,
        "valid_records": valid_records,
        "invalid_records": invalid_records,
        "category_distribution": category_counts,
        "quality_distribution": quality_counts,
    }


# ============== Experiment Data Batches ==============

@router.post("/batches", response_model=ExperimentDataBatchResponse)
async def create_batch(
    data: ExperimentDataBatchCreate,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new data batch"""
    batch = ExperimentDataBatch(
        batch_name=data.batch_name,
        batch_description=data.batch_description,
        experiment_type=data.experiment_type,
        imported_by=current_user.id,
        import_method="api",
        status="pending",
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    return batch


@router.get("/batches", response_model=List[ExperimentDataBatchResponse])
async def list_batches(
    status: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """List data batches"""
    query = db.query(ExperimentDataBatch)
    if status:
        query = query.filter(ExperimentDataBatch.status == status)

    batches = query.order_by(ExperimentDataBatch.created_at.desc()).offset(offset).limit(limit).all()
    return batches


@router.get("/batches/{batch_id}", response_model=ExperimentDataBatchResponse)
async def get_batch(
    batch_id: str,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Get a specific batch"""
    batch = db.query(ExperimentDataBatch).filter(ExperimentDataBatch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    return batch


@router.put("/batches/{batch_id}/status")
async def update_batch_status(
    batch_id: str,
    status: str,
    notes: Optional[str] = None,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Update batch status"""
    batch = db.query(ExperimentDataBatch).filter(ExperimentDataBatch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    batch.status = status
    if notes:
        batch.processing_notes = notes

    db.commit()
    db.refresh(batch)
    return batch


@router.delete("/batches/{batch_id}")
async def delete_batch(
    batch_id: str,
    db: Session = Depends(get_experiment_data_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a batch"""
    batch = db.query(ExperimentDataBatch).filter(ExperimentDataBatch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    db.delete(batch)
    db.commit()
    return {"message": "Batch deleted successfully"}
