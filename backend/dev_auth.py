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


def _get_hotp_token(secret: bytes, intervals_no: int) -> str:
    """Generate HOTP token."""
    msg = struct.pack(">Q", intervals_no)
    h = hmac.new(secret, msg, hashlib.sha1).digest()
    o = h[19] & 15
    token = (struct.unpack(">I", h[o:o+4])[0] & 0x7fffffff) % 1000000
    return f"{token:06d}"


def _get_totp_token(secret: str) -> str:
    """Generate current TOTP token."""
    secret_bytes = _base32_decode(secret)
    intervals_no = int(time.time()) // 30
    return _get_hotp_token(secret_bytes, intervals_no)


def verify_totp(token: str, secret: str, window: int = 1) -> bool:
    """
    Verify TOTP token with time window tolerance.

    Args:
        token: The TOTP token to verify
        secret: The base32-encoded secret key
        window: Number of time steps to check before/after current time (default 1)

    Returns:
        True if token is valid, False otherwise
    """
    if not secret:
        return False

    try:
        secret_bytes = _base32_decode(secret)
        intervals_no = int(time.time()) // 30

        # Check current and adjacent time windows
        for i in range(-window, window + 1):
            expected = _get_hotp_token(secret_bytes, intervals_no + i)
            if hmac.compare_digest(token, expected):
                return True

        return False
    except Exception:
        return False


def generate_dev_token() -> Optional[str]:
    """
    Generate a current dev TOTP token for testing.

    Returns:
        Current TOTP token if dev mode is enabled, None otherwise
    """
    if not settings.dev_totp_enabled or not settings.dev_totp_secret:
        return None
    return _get_totp_token(settings.dev_totp_secret)


async def verify_dev_token(
    authorization: Optional[str] = Header(None)
) -> bool:
    """
    FastAPI dependency to verify dev TOTP token from Authorization header.

    Usage:
        @router.post("/dev-compile")
        async def dev_compile(
            request: CompileRequest,
            is_dev: bool = Depends(verify_dev_token)
        ):
            if not is_dev:
                raise HTTPException(status_code=403, detail="Invalid dev token")
            # ... proceed with compilation

    Args:
        authorization: Authorization header value (expected format: "Dev <token>")

    Returns:
        True if dev token is valid

    Raises:
        HTTPException: If dev mode is not enabled or token is invalid
    """
    if not settings.dev_totp_enabled:
        raise HTTPException(
            status_code=403,
            detail="Dev mode is not enabled"
        )

    if not settings.dev_totp_secret:
        raise HTTPException(
            status_code=500,
            detail="Dev TOTP secret not configured"
        )

    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Missing Authorization header"
        )

    # Expected format: "Dev <token>" or "Bearer dev:<token>"
    parts = authorization.split()
    if len(parts) != 2:
        raise HTTPException(
            status_code=401,
            detail="Invalid Authorization header format"
        )

    scheme, token = parts

    # Support both "Dev <token>" and "Bearer dev:<token>" formats
    if scheme.lower() == "dev":
        pass
    elif scheme.lower() == "bearer" and token.startswith("dev:"):
        token = token[4:]
    else:
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization scheme"
        )

    if verify_totp(token, settings.dev_totp_secret):
        return True

    raise HTTPException(
        status_code=403,
        detail="Invalid or expired dev token"
    )


# For testing/generating tokens
if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python dev_auth.py <secret> [token]")
        print("  - Generate token: python dev_auth.py YOUR_SECRET")
        print("  - Verify token:   python dev_auth.py YOUR_SECRET TOKEN")
        sys.exit(1)

    secret = sys.argv[1]

    if len(sys.argv) == 2:
        # Generate token
        token = _get_totp_token(secret)
        print(f"Current TOTP token: {token}")
        print(f"Valid for: {30 - (int(time.time()) % 30)} seconds")
    else:
        # Verify token
        token = sys.argv[2]
        if verify_totp(token, secret):
            print("Token is valid")
        else:
            print("Token is invalid")
