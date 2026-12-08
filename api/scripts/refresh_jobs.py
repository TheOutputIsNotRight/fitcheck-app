"""Fetch live Arbeitnow posts, parse them with the models and store them.

Usage:  .venv/Scripts/python scripts/refresh_jobs.py [pages]
Uses JOBS_BACKEND (local by default, "supabase" in production).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import time

from fitcheck.matcher import FitCheck

from app import config
from app.jobs import JobStore, build_jobs, fetch_arbeitnow

if __name__ == "__main__":
    pages = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    t = time.time()
    fc = FitCheck.load(config.MODELS_DIR)
    raw = fetch_arbeitnow(pages)
    df = build_jobs(raw, fc)
    JobStore().save(df)
    print(f"fetched {len(raw)} posts, kept {len(df)} English posts -> {config.JOBS_BACKEND} "
          f"({time.time() - t:.0f}s)")
    print(df["family"].value_counts().head(10).to_string())
