from datetime import datetime, timedelta
from typing import Optional
import hmac
import hashlib
import secrets
import json
import base64
import bcrypt
from sqlalchemy.orm import Session
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from config import get_settings
from database import get_db
from models import User
from schemas import TokenData

settings = get_settings()
security = HTTPBearer()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password using bcrypt"""
    return bcrypt.checkpw(plain_password.encode(), hashed_password.encode())


def hash_password(password: str) -> str:
    """Hash password using bcrypt with salt"""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode(), salt).decode()


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create a simple token (base64 encoded json with expiry)"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    
    to_encode.update({"exp": expire.isoformat()})
    
    # Create signature
    payload = json.dumps(to_encode, sort_keys=True)
    signature = hmac.new(settings.secret_key.encode(), payload.encode(), hashlib.sha256).hexdigest()
    
    token_data = {
        "payload": to_encode,
        "sig": signature
    }
    
    return base64.urlsafe_b64encode(json.dumps(token_data).encode()).decode()


def decode_token(token: str) -> Optional[TokenData]:
    """Decode and verify token"""
    try:
        # Decode token
        token_bytes = base64.urlsafe_b64decode(token.encode())
        token_data = json.loads(token_bytes)
        
        payload = token_data.get("payload", {})
        signature = token_data.get("sig", "")
        
        # Verify signature
        payload_str = json.dumps(payload, sort_keys=True)
        expected_sig = hmac.new(settings.secret_key.encode(), payload_str.encode(), hashlib.sha256).hexdigest()
        
        if not hmac.compare_digest(signature, expected_sig):
            return None
        
        # Check expiration
        exp_str = payload.get("exp")
        if exp_str:
            exp = datetime.fromisoformat(exp_str)
            if datetime.utcnow() > exp:
                return None
        
        user_id = payload.get("sub")
        if user_id is None:
            return None
            
        return TokenData(user_id=user_id)
    except Exception:
        return None


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    token_data = decode_token(credentials.credentials)
    if token_data is None or token_data.user_id is None:
        raise credentials_exception
    
    user = db.query(User).filter(User.id == token_data.user_id).first()
    if user is None:
        raise credentials_exception
    
    return user


async def get_current_active_user(current_user: User = Depends(get_current_user)) -> User:
    return current_user


def generate_user_credentials(name: str, student_id: str) -> tuple[str, str]:
    """Generate email and password from name and student_id"""
    email = f"{student_id}@student.local"
    password = f"pwd-{student_id}-{name}"
    return email, password
