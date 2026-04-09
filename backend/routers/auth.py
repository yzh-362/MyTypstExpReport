from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import timedelta
import json
from typing import Optional
from pydantic import BaseModel

from database import get_db
from models import User
from schemas import LoginRequest, Token, UserResponse, CredentialsLoginRequest
from auth_utils import (
    verify_password, 
    hash_password, 
    create_access_token,
    generate_user_credentials,
    get_current_active_user
)
from config import get_settings


class UpdateProfileRequest(BaseModel):
    college: Optional[str] = None
    major: Optional[str] = None

settings = get_settings()
router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=Token)
async def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    """Login or register with student info"""
    email, password = generate_user_credentials(login_data.name, login_data.student_id)
    
    # Try to find existing user
    user = db.query(User).filter(User.email == email).first()
    
    if user:
        # Verify password
        if not verify_password(password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="学号与姓名不匹配，请检查是否输入正确。"
            )
        # Update college and major if provided and user doesn't have them
        if login_data.college and not user.college:
            user.college = login_data.college
        if login_data.major and not user.major:
            user.major = login_data.major
        if (login_data.college and not user.college) or (login_data.major and not user.major):
            db.commit()
            db.refresh(user)
    else:
        # Create new user
        hashed_password = hash_password(password)
        user = User(
            email=email,
            display_name=login_data.name,
            student_id=login_data.student_id,
            college=login_data.college,
            major=login_data.major,
            hashed_password=hashed_password,
            role="user"
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    
    # Create access token
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": user.id},
        expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}


@router.put("/profile", response_model=UserResponse)
async def update_profile(
    profile_data: UpdateProfileRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Update user profile (college and major)"""
    if profile_data.college is not None:
        current_user.college = profile_data.college
    if profile_data.major is not None:
        current_user.major = profile_data.major
    
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_active_user)):
    """Get current user info"""
    return current_user


@router.post("/logout")
async def logout():
    """Logout - in JWT this is client-side, but we can add token blacklisting here if needed"""
    return {"message": "Successfully logged out"}


@router.post("/login/credentials", response_model=Token)
async def login_with_credentials(login_data: CredentialsLoginRequest, db: Session = Depends(get_db)):
    """Login with email and password (for teachers/admins)"""
    # Find user by email
    user = db.query(User).filter(User.email == login_data.email).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="邮箱或密码错误"
        )
    
    # Verify password
    if not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="邮箱或密码错误"
        )
    
    # Check if user has permission (not a student)
    if user.role == "user":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="学生请使用学生登录入口"
        )
    
    # Create access token
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": user.id},
        expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}
