"""
Router for serving Typst package files.
This allows the browser-based Typst compiler to load local packages.
"""
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse
from pathlib import Path
import os

router = APIRouter(prefix="/api/packages", tags=["packages"])

# Get the backend directory
BACKEND_DIR = Path(__file__).parent.parent.resolve()
PROJECT_DIR = BACKEND_DIR.parent.resolve()
PUBLIC_DIR = PROJECT_DIR / "public"

# Base directory for local packages
PACKAGES_DIR = PROJECT_DIR / "typst_packages"


@router.get("/local/report-template/latest/{file_path:path}")
async def get_report_template(file_path: str = "report-template.typ"):
    """
    Serve the report template file directly from the public directory.
    """
    # Security: prevent directory traversal
    if ".." in file_path or file_path.startswith("/"):
        raise HTTPException(status_code=400, detail="Invalid file path")
    
    template_path = PUBLIC_DIR / file_path
    
    # Ensure the path is within public directory
    try:
        template_path.relative_to(PUBLIC_DIR)
    except ValueError:
        raise HTTPException(status_code=400, detail="Path outside public directory")
    
    if not template_path.exists():
        raise HTTPException(status_code=404, detail=f"Template file not found: {file_path}")
    
    return FileResponse(template_path, media_type="text/plain")


@router.get("/preview/{name}/{version}/{file_path:path}")
async def get_preview_package(name: str, version: str, file_path: str):
    """
    Serve a file from a @preview package.
    Path format: /api/packages/preview/{name}/{version}/{file_path}
    """
    # Security: prevent directory traversal
    if ".." in file_path or ".." in name or ".." in version:
        raise HTTPException(status_code=400, detail="Invalid path")
    
    package_file = PACKAGES_DIR / "preview" / name / version / file_path
    
    if not package_file.exists():
        raise HTTPException(status_code=404, detail=f"Package file not found: {file_path}")
    
    # Determine content type
    content_type = "text/plain"
    if file_path.endswith('.typ'):
        content_type = "text/plain"
    elif file_path.endswith('.toml'):
        content_type = "text/plain"
    elif file_path.endswith('.png'):
        content_type = "image/png"
    elif file_path.endswith('.jpg') or file_path.endswith('.jpeg'):
        content_type = "image/jpeg"
    elif file_path.endswith('.svg'):
        content_type = "image/svg+xml"
    
    return FileResponse(package_file, media_type=content_type)


@router.get("/local/{name}/{version}/{file_path:path}")
async def get_local_package(name: str, version: str, file_path: str):
    """
    Serve a file from a @local package.
    Path format: /api/packages/local/{name}/{version}/{file_path}
    """
    # Security: prevent directory traversal
    if ".." in file_path or ".." in name or ".." in version:
        raise HTTPException(status_code=400, detail="Invalid path")
    
    package_file = PACKAGES_DIR / "local" / name / version / file_path
    
    if not package_file.exists():
        raise HTTPException(status_code=404, detail=f"Package file not found: {file_path}")
    
    return FileResponse(package_file, media_type="text/plain")


@router.get("/template")
async def get_template_content():
    """
    Get the report template content directly.
    This is a simplified endpoint for the frontend renderer.
    """
    template_path = PUBLIC_DIR / "report-template.typ"
    
    if not template_path.exists():
        raise HTTPException(status_code=404, detail="Template not found")
    
    content = template_path.read_text(encoding='utf-8')
    return PlainTextResponse(content)
