import os
import secrets
from dotenv import load_dotenv

load_dotenv()


def generate_secure_key():
    """Generate a secure random key for development use only"""
    return secrets.token_urlsafe(32)


def is_production_environment():
    """Check if running in production environment"""
    env = os.getenv("ENVIRONMENT", "development").lower()
    return env in ("production", "prod", "staging")


class Settings:
    # Environment
    environment: str = os.getenv("ENVIRONMENT", "development")
    
    # AI API Configuration
    siliconflow_api_key: str = os.getenv("SILICONFLOW_API_KEY", "")
    siliconflow_model: str = os.getenv("SILICONFLOW_MODEL", "deepseek-ai/DeepSeek-V3")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    
    # Server Configuration
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8000"))
    
    # Security - Secret key handling
    _secret_key_from_env: str = os.getenv("SECRET_KEY", "")
    secret_key: str = _secret_key_from_env if _secret_key_from_env else generate_secure_key()
    algorithm: str = os.getenv("ALGORITHM", "HS256")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
    
    # Database
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./reports.db")

    # CORS Configuration
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

    # Dev Mode TOTP Configuration
    dev_totp_secret: str = os.getenv("DEV_TOTP_SECRET", "")
    dev_totp_enabled: bool = os.getenv("DEV_TOTP_ENABLED", "false").lower() == "true"


_settings = Settings()


def validate_settings():
    """Validate settings, especially for production environment"""
    settings = get_settings()
    
    # Production environment checks
    if is_production_environment():
        errors = []
        
        # Check SECRET_KEY is explicitly set
        if not os.getenv("SECRET_KEY"):
            errors.append(
                "生产环境错误: 必须设置 SECRET_KEY 环境变量。"
                "请使用强随机密钥，例如: openssl rand -hex 32"
            )
        
        # Check SECRET_KEY is strong enough
        secret_key = settings.secret_key
        if len(secret_key) < 32:
            errors.append(
                f"生产环境错误: SECRET_KEY 太短 ({len(secret_key)} 字符)。"
                "密钥长度应至少为 32 个字符。"
            )
        
        # Check for weak default keys
        weak_keys = [
            "your-secret-key-change-this-in-production",
            "secret",
            "secret-key",
            "123456",
            "password",
            "admin"
        ]
        if secret_key.lower() in weak_keys:
            errors.append(
                "生产环境错误: SECRET_KEY 使用了弱密钥。"
                "请设置一个强随机密钥。"
            )
        
        if errors:
            raise RuntimeError("\n".join(errors))
    
    return settings


def get_settings() -> Settings:
    return _settings
