# FitCheck app

Web app around the FitCheck models (see the `fitcheck-ml` repo for the models themselves).

- `api/`: FastAPI backend. It imports the `fitcheck` package from `fitcheck-ml`, so the app
  parses CVs and computes features with exactly the code used in training.
- `web/`: Next.js front end, live at https://fitcheck-vert-ten.vercel.app.

## API (local)

```bash
cd api
uv sync
.venv/Scripts/python scripts/refresh_jobs.py 5     # fetch live Arbeitnow posts into api/data/
.venv/Scripts/uvicorn app.main:app --reload        # http://127.0.0.1:8000/docs
.venv/Scripts/python -m pytest -q
```

## Website (local)

```bash
cd web
npm install
node scripts/export-reports.mjs   # copy model metrics from ../../fitcheck-ml/reports
npm run dev                       # http://localhost:3000 (uses the live API unless NEXT_PUBLIC_API_URL is set)
```

## Deployment

- API: one Oracle Cloud Always Free VM (Ampere A1, Ubuntu 24.04) running `deploy/docker-compose.yml`:
  the API container (`api/Dockerfile`) behind Caddy, which serves HTTPS with an automatic
  Let's Encrypt certificate at `https://<ip with dashes>.sslip.io`. Secrets live only on the
  server in `~/fitcheck.env`; the domain in `~/deploy.env`. To update after a push:

  ```
  cd ~/fitcheck-app && git pull && cd deploy && sudo docker compose --env-file ~/deploy.env up -d --build
  ```

  Models are downloaded from a private Supabase Storage bucket on first start
  (`api/scripts/upload_models.py` uploads them) and kept in a Docker volume.
- Live jobs: stored as one Parquet file in the same bucket; refreshed when older than 12 h, daily at 04:15 UTC by a cron job on the VM, or via
  `POST /api/admin/refresh-jobs` with the `X-Admin-Token` header.
- Web: Vercel project `fitcheck`, deployed from `web/` with `npx vercel deploy --prod`.
  The site's origin must be listed in the API's `ALLOWED_ORIGINS`.

Environment variables: `FITCHECK_MODELS_DIR`, `JOBS_BACKEND` (`local` or `supabase`),
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, `ADMIN_TOKEN`.

Privacy: CVs are read in memory for each request and never stored or logged.
Live jobs come from the [Arbeitnow job board API](https://www.arbeitnow.com/).
