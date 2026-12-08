# FitCheck API for a Hugging Face Docker Space (also runs anywhere Docker runs).
FROM python:3.11-slim

# git: the shared fitcheck package is installed from its GitHub repo.
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*

# Spaces run the container as user 1000.
RUN useradd -m -u 1000 user
WORKDIR /home/user/app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=user app ./app
COPY --chown=user scripts ./scripts
USER user

# Models are downloaded from the private Supabase bucket on first start.
ENV FITCHECK_MODELS_DIR=/home/user/app/models \
    FITCHECK_DATA_DIR=/home/user/app/data \
    JOBS_BACKEND=supabase \
    PYTHONUNBUFFERED=1
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
