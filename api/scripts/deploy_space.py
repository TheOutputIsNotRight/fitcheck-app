"""Deploy the API to a Hugging Face Docker Space.

Needs HF_TOKEN (a write token) plus SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and
ADMIN_TOKEN in the project .env. Secrets are set on the Space, never uploaded as files.

Usage:  .venv/Scripts/python scripts/deploy_space.py [allowed_origins]
"""
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from huggingface_hub import HfApi

API_DIR = Path(__file__).resolve().parents[1]
load_dotenv(API_DIR.parents[1] / ".env")
SPACE_NAME = "fitcheck-api"

if __name__ == "__main__":
    api = HfApi(token=os.environ["HF_TOKEN"])
    user = api.whoami()["name"]
    repo_id = f"{user}/{SPACE_NAME}"
    api.create_repo(repo_id, repo_type="space", space_sdk="docker", exist_ok=True, private=False)

    origins = sys.argv[1] if len(sys.argv) > 1 else os.getenv("ALLOWED_ORIGINS", "http://localhost:3000")
    for key, value in {"SUPABASE_URL": os.environ["SUPABASE_URL"],
                       "SUPABASE_SERVICE_ROLE_KEY": os.environ["SUPABASE_SERVICE_ROLE_KEY"],
                       "ADMIN_TOKEN": os.environ["ADMIN_TOKEN"]}.items():
        api.add_space_secret(repo_id, key, value)
    api.add_space_variable(repo_id, "ALLOWED_ORIGINS", origins)

    api.upload_folder(repo_id=repo_id, repo_type="space", folder_path=API_DIR,
                      allow_patterns=["app/**", "scripts/**", "requirements.txt", "Dockerfile", ".dockerignore"],
                      ignore_patterns=["**/__pycache__/**", "*.pyc"],
                      commit_message="Deploy FitCheck API")
    api.upload_file(path_or_fileobj=str(API_DIR / "SPACE_README.md"), path_in_repo="README.md",
                    repo_id=repo_id, repo_type="space", commit_message="Space card")
    sub = repo_id.replace("/", "-").lower()
    print(f"Space: https://huggingface.co/spaces/{repo_id}")
    print(f"API:   https://{sub}.hf.space/api/health")
