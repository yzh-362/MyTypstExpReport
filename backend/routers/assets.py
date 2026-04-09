"""
Router for serving static assets like university logos.
"""
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from pathlib import Path
import httpx

router = APIRouter(prefix="/api/assets", tags=["assets"])

# Cache directory for downloaded images
CACHE_DIR = Path(__file__).parent.parent / "cache"
CACHE_DIR.mkdir(exist_ok=True)

# 山西大学校徽 URL (使用一个稳定的来源)
SXU_LOGO_URL = "https://www.sxu.edu.cn/images/logo.png"


@router.get("/logo/sxu")
async def get_sxu_logo():
    """
    Get Shanxi University logo.
    Returns the official logo image, downloading and caching it if necessary.
    """
    cache_path = CACHE_DIR / "sxu_logo.png"
    
    # Return cached file if exists
    if cache_path.exists():
        return FileResponse(cache_path, media_type="image/png")
    
    # Download and cache
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(SXU_LOGO_URL, timeout=30.0)
            if response.status_code == 200:
                cache_path.write_bytes(response.content)
                return FileResponse(cache_path, media_type="image/png")
    except Exception as e:
        print(f"Failed to download logo: {e}")
    
    # Fallback: return a placeholder or redirect
    raise HTTPException(status_code=503, detail="Logo temporarily unavailable")


@router.get("/logo/sxu/redirect")
async def get_sxu_logo_redirect():
    """
    Redirect to the official Shanxi University logo URL.
    This can be used directly in Typst image() function.
    """
    return RedirectResponse(url=SXU_LOGO_URL)
