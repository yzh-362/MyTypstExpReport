import asyncio
import sys

# Set event loop policy for Windows to support subprocess
if sys.platform == 'win32':
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path
import os

from config import get_settings, validate_settings
from database import init_db, init_materials_db, init_experiment_data_db
from routers import auth, reports, ai, compile, health, templates, packages, assets, upload, admin, courses, experiment_data

# Validate settings on import (will raise error in production if misconfigured)
settings = validate_settings()

# Create FastAPI app
app = FastAPI(
    title="Typst Experiment Report System",
    description="Backend API for Typst-based experiment report editor",
    version="1.0.0"
)

# Parse CORS origins from settings
cors_origins = [origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()]

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(reports.router)
app.include_router(courses.router)
app.include_router(ai.router)
app.include_router(compile.router)
app.include_router(templates.router)
app.include_router(packages.router)
app.include_router(assets.router)
app.include_router(upload.router)
app.include_router(admin.router)
app.include_router(experiment_data.router)
app.include_router(health.router)

# Static files for public directory
public_dir = Path(__file__).parent.parent / "public"
if public_dir.exists():
    app.mount("/public", StaticFiles(directory=str(public_dir)), name="public")


@app.on_event("startup")
async def startup_event():
    """Initialize database and compilation queue on startup"""
    init_db()
    print("Main database initialized")

    init_materials_db()
    print("Course materials database initialized")

    init_experiment_data_db()
    print("Experiment data database initialized")

    # Start compilation queue service
    from services.compile_queue_service import compile_queue_service
    compile_queue_service.start()
    print("Compilation queue service started")


@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown"""
    from services.compile_queue_service import compile_queue_service
    compile_queue_service.stop()
    print("Compilation queue service stopped")


@app.get("/")
async def root():
    """Root endpoint"""
    return {"message": "Typst Experiment Report System API", "version": "1.0.0"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=True
    )
