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

Environment variables: `FITCHECK_MODELS_DIR`, `JOBS_BACKEND` (`local` or `supabase`),
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, `ADMIN_TOKEN`.

Privacy: CVs are read in memory for each request and never stored or logged.
Live jobs come from the [Arbeitnow job board API](https://www.arbeitnow.com/).
