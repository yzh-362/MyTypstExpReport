"""
Router for uploading and serving images.
"""
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from pathlib import Path
import uuid
import shutil

router = APIRouter(prefix="/api/upload", tags=["upload"])

# Upload directory for images
UPLOAD_DIR = Path(__file__).parent.parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)


@router.post("/image")
async def upload_image(file: UploadFile = File(...)):
    """
    Upload an image file.
    Returns the URL path to access the uploaded image.
    """
    # Validate file type
    allowed_types = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed: {allowed_types}")

    # Generate unique filename
    file_ext = file.filename.split('.')[-1] if '.' in file.filename else 'png'
    unique_filename = f"{uuid.uuid4().hex}.{file_ext}"
    file_path = UPLOAD_DIR / unique_filename

    try:
        # Save uploaded file
        with open(file_path, 'wb') as f:
            shutil.copyfileobj(file.file, f)

        return {
            "filename": unique_filename,
            "url": f"/api/upload/images/{unique_filename}",
            "content_type": file.content_type
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save image: {str(e)}")


@router.get("/images/{filename}")
async def get_image(filename: str):
    """
    Serve an uploaded image file.
    """
    file_path = UPLOAD_DIR / filename

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Image not found")

    # Determine content type
    content_type = "image/png"
    if filename.endswith('.jpg') or filename.endswith('.jpeg'):
        content_type = "image/jpeg"
    elif filename.endswith('.gif'):
        content_type = "image/gif"
    elif filename.endswith('.webp'):
        content_type = "image/webp"

    return FileResponse(file_path, media_type=content_type)


@router.delete("/images/{filename}")
async def delete_image(filename: str):
    """
    Delete an uploaded image file.
    """
    file_path = UPLOAD_DIR / filename

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Image not found")

    try:
        file_path.unlink()
        return {"message": "Image deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete image: {str(e)}")
