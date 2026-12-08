# FitCheck app

Web app around the FitCheck models (see the `fitcheck-ml` repo for the models themselves).

- `api/`: FastAPI backend. It imports the `fitcheck` package from `fitcheck-ml`, so the app
  parses CVs and computes features with exactly the code used in training.
- `web/`: Next.js front end (coming next).

## API (local)

```bash
cd api
uv sync
.venv/Scripts/python scripts/refresh_jobs.py 5     # fetch live Arbeitnow posts into api/data/
.venv/Scripts/uvicorn app.main:app --reload        # http://127.0.0.1:8000/docs
.venv/Scripts/python -m pytest -q
```

## Deployment

- API: a Hugging Face Docker Space (`api/Dockerfile`), deployed with
  `api/.venv/Scripts/python api/scripts/deploy_space.py <allowed origins>`. Models are downloaded
  from a private Supabase Storage bucket on first start (`api/scripts/upload_models.py` uploads them).
- Live jobs: stored as one Parquet file in the same bucket; refreshed when older than 12 h, or via
  `POST /api/admin/refresh-jobs` with the `X-Admin-Token` header.
- Web: Vercel.

Environment variables: `FITCHECK_MODELS_DIR`, `JOBS_BACKEND` (`local` or `supabase`),
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, `ADMIN_TOKEN`.

Privacy: CVs are read in memory for each request and never stored or logged.
Live jobs come from the [Arbeitnow job board API](https://www.arbeitnow.com/).
