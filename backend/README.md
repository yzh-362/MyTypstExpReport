# Python Backend for Typst Experiment Report System

This is the Python backend using FastAPI + SQLite for the Typst Experiment Report System.

## Features

- FastAPI-based REST API
- SQLite database for local storage
- JWT authentication
- AI integration (SiliconFlow / Google Gemini)
- Typst compilation service

## Setup (Recommended: Using uv)

uv is a fast Python package installer and project manager.

### Prerequisites

Install uv first: https://github.com/astral-sh/uv

Or install via pip:
```bash
pip install uv
```

### Quick Start (Windows)

Just run the convenience script:
```bash
cd backend
start-uv.bat
```

### Manual Setup with uv

1. **Go to backend directory**:
```bash
cd backend
```

2. **Sync dependencies** (this creates virtual env and installs all packages):
```bash
uv sync
```

3. **Configure environment variables**:
```bash
# Copy example config
copy .env.example .env

# Edit .env and add your API keys
```

4. **Run the server**:
```bash
uv run python main.py
```

The server will start at `http://localhost:8000`

---

## Alternative Setup: Using pip

If you prefer traditional pip:

1. **Create virtual environment**:
```bash
cd backend
python -m venv venv
```

2. **Activate virtual environment**:
```bash
# Windows
venv\Scripts\activate

# Linux/Mac
source venv/bin/activate
```

3. **Install dependencies**:
```bash
pip install -r requirements.txt
```

4. **Configure environment variables**:
```bash
cp .env.example .env
# Edit .env and add your API keys
```

5. **Run the server**:
```bash
python main.py
```

---

## API Documentation

Once the server is running, you can access:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login with student info
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Reports
- `GET /api/reports` - List all reports
- `POST /api/reports` - Create new report
- `GET /api/reports/{id}` - Get report by ID
- `PUT /api/reports/{id}` - Update report
- `DELETE /api/reports/{id}` - Delete report

### AI
- `POST /api/chat` - Chat with AI assistant
- `POST /api/generate-cell` - Generate cell content with AI

### Compile
- `POST /api/compile` - Compile Typst code to PDF

### Health
- `GET /api/health` - Health check

## Database

The SQLite database file (`reports.db`) will be created automatically in the backend directory when you first run the server.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `SILICONFLOW_API_KEY` | SiliconFlow API key | - |
| `SILICONFLOW_MODEL` | SiliconFlow model | deepseek-ai/DeepSeek-V3 |
| `GEMINI_API_KEY` | Google Gemini API key | - |
| `SECRET_KEY` | JWT secret key | change-this-in-production |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token expiration | 1440 |
| `DATABASE_URL` | SQLite database URL | sqlite:///./reports.db |
| `HOST` | Server host | 0.0.0.0 |
| `PORT` | Server port | 8000 |
