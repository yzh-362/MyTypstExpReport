from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, FileResponse
import asyncio
import os
from pathlib import Path

from schemas import CompileRequest
from services.compile_queue_service import compile_queue_service, QueueFullError
from services.compile_service import compile_service
from auth_utils import get_current_active_user
from models import User, Report
from database import get_db
from sqlalchemy.orm import Session

router = APIRouter(prefix="/api", tags=["compile"])


@router.post("/compile")
async def compile_typst(
    request: CompileRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Compile Typst code to PDF with queue management.

    Supports two modes:
    1. Legacy mode: send typst_code directly
    2. New mode: send body_content and metadata, server will assemble full code

    Features:
    - Queue-based compilation to prevent server overload
    - Rate limiting: minimum 2 seconds between compilations per user
    - Max 3 concurrent compilations across all users
    - Request deduplication for identical content
    - Per-user queue limit: max 5 pending requests
    - For submitted reports, returns cached PDF directly
    """
    try:
        # Check if report is submitted and has cached PDF
        if request.report_id:
            report = db.query(Report).filter(Report.id == request.report_id).first()
            if report and report.is_submitted and report.compiled_pdf_path:
                # Check if PDF file exists
                pdf_path = Path(report.compiled_pdf_path)
                if pdf_path.exists():
                    # Return cached PDF
                    return FileResponse(
                        path=str(pdf_path),
                        media_type="application/pdf",
                        filename="report.pdf",
                        headers={
                            "Content-Disposition": "inline; filename=report.pdf",
                            "X-Cached": "true",
                            "X-Submitted": "true"
                        }
                    )

        # Build full typst code from body_content and metadata if provided
        if request.body_content is not None:
            full_code = compile_service.assemble_full_code(
                body_content=request.body_content,
                metadata=request.metadata or {}
            )
        elif request.typst_code is not None:
            full_code = request.typst_code
        else:
            raise HTTPException(status_code=400, detail="Either typst_code or body_content must be provided")

        # Submit compilation request to queue
        task = await compile_queue_service.submit_compile_request(
            user_id=str(current_user.id),
            typst_code=full_code,
            config_toml=request.config_toml
        )

        # Wait for completion (with timeout)
        try:
            await asyncio.wait_for(
                task.completion_event.wait(),
                timeout=60.0  # Max 60 seconds for compilation
            )
        except asyncio.TimeoutError:
            # Cancel the task to stop the compilation process
            task.cancel()
            # Wait a bit for the task to clean up
            try:
                await asyncio.wait_for(
                    task.completion_event.wait(),
                    timeout=5.0
                )
            except asyncio.TimeoutError:
                pass  # Task cleanup timed out, but we already tried to cancel
            raise HTTPException(
                status_code=504,
                detail="Compilation timed out after 60 seconds"
            )

        # Check result
        if task.status.value == "completed" and task.result:
            return Response(
                content=task.result,
                media_type="application/pdf",
                headers={
                    "Content-Disposition": "inline; filename=report.pdf",
                    "X-Compile-Task-ID": task.task_id,
                    "X-Compile-Queue-Time": str(task.started_at - task.created_at if task.started_at else 0)
                }
            )
        elif task.status.value == "failed":
            error_detail = task.error or "未知错误"
            raise HTTPException(
                status_code=500,
                detail=f"Compilation failed: {error_detail}"
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Compilation ended with unknown status: {task.status.value}"
            )

    except QueueFullError as e:
        raise HTTPException(
            status_code=429,
            detail="编译队列已满，请稍后再试"
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Compilation request failed: {str(e)}"
        )


@router.get("/compile/status")
async def get_compile_status(
    task_id: str,
    current_user: User = Depends(get_current_active_user)
):
    """Get the status of a compilation task."""
    task = await compile_queue_service.get_task_status(task_id)

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Security check: users can only see their own tasks
    if task.user_id != str(current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to view this task")

    return {
        "task_id": task.task_id,
        "status": task.status.value,
        "created_at": task.created_at,
        "started_at": task.started_at,
        "completed_at": task.completed_at,
        "error": task.error
    }


@router.get("/compile/stats")
async def get_compile_stats(
    current_user: User = Depends(get_current_active_user)
):
    """Get compilation queue statistics (admin only in production)."""
    # In production, this should be restricted to admin users
    # For now, allow all authenticated users to see stats
    return compile_queue_service.get_queue_stats()


# Dev mode endpoints with TOTP authentication
from dev_auth import verify_dev_token

@router.post("/dev/compile")
async def dev_compile_typst(
    request: CompileRequest,
    is_dev: bool = Depends(verify_dev_token)
):
    """
    Dev mode: Compile Typst code to PDF with TOTP authentication.

    This endpoint allows testing compilation without normal user authentication.
    Requires DEV_TOTP_ENABLED=true and DEV_TOTP_SECRET to be set.

    Header format: Authorization: Dev <6-digit-totp-token>

    Supports two modes:
    1. Legacy mode: send typst_code directly
    2. New mode: send body_content and metadata, server will assemble full code
    """
    try:
        # Build full typst code from body_content and metadata if provided
        if request.body_content is not None:
            full_code = compile_service.assemble_full_code(
                body_content=request.body_content,
                metadata=request.metadata or {}
            )
        elif request.typst_code is not None:
            full_code = request.typst_code
        else:
            raise HTTPException(status_code=400, detail="Either typst_code or body_content must be provided")

        # Submit compilation request to queue with a special dev user ID
        task = await compile_queue_service.submit_compile_request(
            user_id="dev_user",
            typst_code=full_code,
            config_toml=request.config_toml
        )

        # Wait for completion (with timeout)
        try:
            await asyncio.wait_for(
                task.completion_event.wait(),
                timeout=60.0
            )
        except asyncio.TimeoutError:
            task.cancel()
            try:
                await asyncio.wait_for(
                    task.completion_event.wait(),
                    timeout=5.0
                )
            except asyncio.TimeoutError:
                pass
            raise HTTPException(
                status_code=504,
                detail="Compilation timed out after 60 seconds"
            )

        # Check result
        if task.status.value == "completed" and task.result:
            return Response(
                content=task.result,
                media_type="application/pdf",
                headers={
                    "Content-Disposition": "inline; filename=report.pdf",
                    "X-Compile-Task-ID": task.task_id,
                }
            )
        elif task.status.value == "failed":
            error_detail = task.error or "未知错误"
            import traceback
            print(f"Dev compile failed: {error_detail}")
            print(f"Traceback: {traceback.format_exc()}")
            raise HTTPException(
                status_code=500,
                detail=f"Compilation failed: {error_detail}"
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Compilation ended with unknown status: {task.status.value}"
            )

    except QueueFullError as e:
        raise HTTPException(
            status_code=429,
            detail="编译队列已满，请稍后再试"
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Compilation request failed: {str(e)}"
        )


@router.get("/dev/totp-status")
async def dev_totp_status():
    """
    Check if dev TOTP mode is enabled and get current token (if enabled).

    This is a helper endpoint for development to check the current TOTP token.
    """
    from config import get_settings
    from dev_auth import generate_dev_token

    settings = get_settings()

    if not settings.dev_totp_enabled:
        return {
            "enabled": False,
            "message": "Dev TOTP mode is not enabled. Set DEV_TOTP_ENABLED=true to enable."
        }

    if not settings.dev_totp_secret:
        return {
            "enabled": True,
            "configured": False,
            "message": "Dev TOTP secret is not configured. Set DEV_TOTP_SECRET to a base32 string."
        }

    token = generate_dev_token()
    return {
        "enabled": True,
        "configured": True,
        "current_token": token,
        "valid_for_seconds": 30 - (int(__import__('time').time()) % 30),
        "header_format": f"Authorization: Dev {token}"
    }
