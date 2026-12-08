"""Upload the trained models from fitcheck-ml/models to the private Supabase bucket.

Run after retraining:  .venv/Scripts/python scripts/upload_models.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import config  # noqa: E402
from app.jobs import JobStore  # noqa: E402
from app.main import MODEL_FILES  # noqa: E402

if __name__ == "__main__":
    store = JobStore("supabase")
    for name in MODEL_FILES:
        path = config.MODELS_DIR / name
        store.upload_file(path, f"models/{name}")
        print(f"uploaded {name} ({path.stat().st_size / 2**20:.1f} MB)")
