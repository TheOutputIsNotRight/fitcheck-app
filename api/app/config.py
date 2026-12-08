"""Settings, read from environment variables (or a local .env file)."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

API_DIR = Path(__file__).resolve().parents[1]
# Local development: secrets live in the project root .env (never committed).
load_dotenv(API_DIR.parents[1] / ".env")
load_dotenv(API_DIR / ".env")

MODELS_DIR = Path(os.getenv("FITCHECK_MODELS_DIR", API_DIR.parents[1] / "fitcheck-ml" / "models"))
DATA_DIR = Path(os.getenv("FITCHECK_DATA_DIR", API_DIR / "data"))

# "supabase" in production, "local" (a Parquet file in DATA_DIR) for development and tests.
JOBS_BACKEND = os.getenv("JOBS_BACKEND", "local")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

ALLOWED_ORIGINS = [o.strip() for o in os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()]

MAX_UPLOAD_BYTES = 5 * 1024 * 1024      # 5 MB CV files
MAX_CV_CHARS = 60_000                   # longer texts are cut (a CV is ~5k chars)
