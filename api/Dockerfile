# FitCheck API image (deployed with deploy/docker-compose.yml; runs anywhere Docker runs).
FROM python:3.11-slim

# git: the shared fitcheck package is installed from its GitHub repo.
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*

# Run as an unprivileged user.
RUN useradd -m -u 1000 user
WORKDIR /home/user/app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=user app ./app
COPY --chown=user scripts ./scripts
RUN mkdir -p models data && chown user:user models data
USER user

# Models are downloaded from the private Supabase bucket on first start.
ENV FITCHECK_MODELS_DIR=/home/user/app/models \
    FITCHECK_DATA_DIR=/home/user/app/data \
    JOBS_BACKEND=supabase \
    PYTHONUNBUFFERED=1
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
