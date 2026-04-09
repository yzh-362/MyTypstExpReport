"""
Development mode authentication using TOTP.

This module provides a TOTP-based authentication mechanism for development/testing,
allowing users to bypass normal login for specific endpoints like compilation.
"""

import hmac
import hashlib
import base64
import struct
import time
from typing import Optional

from fastapi import HTTPException, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from config import get_settings

settings = get_settings()
security = HTTPBearer(auto_error=False)


def _base32_decode(secret: str) -> bytes:
    """Decode base32 secret, padding if necessary."""
    secret = secret.upper().replace(' ', '')
    # Add padding if needed
    padding = 8 - (len(secret) % 8)
    if padding != 8:
        secret += '=' * padding
    return base64.b32decode(secret)


def _generate_totp(secret: str, timestamp: Optional[int] = None) -> str:
    """Generate TOTP code for given secret and timestamp."""
    if timestamp is None:
        timestamp = int(time.time())
    
    # TOTP uses 30-second time steps
    time_step = 30
    counter = timestamp // time_step
    
    # Decode secret
    key = _base32_decode(secret)
    
    # Pack counter as 8-byte big-endian
    counter_bytes = struct.pack('>Q', counter)
    
    # Generate HMAC-SHA1
    mac = hmac.new(key, counter_bytes, hashlib.sha1).digest()
    
    # Dynamic truncation
    offset = mac[-1] & 0x0f
    code = struct.unpack('>I', mac[offset:offset + 4])[0]
    code = code & 0x7fffffff
    
    # Modulo to get 6-digit code
    return str(code % 1000000).zfill(6)


def generate_dev_token() -> str:
    """Generate current dev TOTP token."""
    if not settings.dev_totp_secret:
        raise ValueError("DEV_TOTP_SECRET not configured")
    return _generate_totp(settings.dev_totp_secret)


def verify_dev_token(authorization: Optional[str] = Header(None)) -> bool:
    """Verify dev TOTP token from Authorization header.
    
    Header format: Authorization: Dev <6-digit-token>
    """
    if not settings.dev_totp_enabled:
        raise HTTPException(
            status_code=403,
            detail="Dev mode is not enabled. Set DEV_TOTP_ENABLED=true to enable."
        )
    
    if not settings.dev_totp_secret:
        raise HTTPException(
            status_code=403,
            detail="DEV_TOTP_SECRET not configured"
        )
    
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Authorization header required"
        )
    
    # Parse header: "Dev <token>"
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != 'dev':
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization format. Use: 'Dev <6-digit-token>'"
        )
    
    provided_token = parts[1]
    expected_token = generate_dev_token()
    
    # Also check previous and next time window for clock drift
    current_time = int(time.time())
    valid_tokens = [
        _generate_totp(settings.dev_totp_secret, current_time - 30),
        expected_token,
        _generate_totp(settings.dev_totp_secret, current_time + 30)
    ]
    
    if provided_token not in valid_tokens:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )
    
    return True
