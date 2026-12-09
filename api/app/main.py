"""FitCheck API (D22): FastAPI serving the three trained models.

Run locally:  .venv/Scripts/uvicorn app.main:app --reload
Docs:         http://127.0.0.1:8000/docs
"""
from __future__ import annotations

import logging
import threading
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from fitcheck.matcher import FitCheck
from fitcheck.skills import get_matcher

from . import config, quiz
from .cv_reader import UnsupportedFile, read_cv
from .jobs import JobIndex, JobStore, build_jobs, fetch_arbeitnow
from .schemas import CVInput, JobRequest, MatchRequest, MovesRequest, PlanRequest, WhatIfRequest

log = logging.getLogger("fitcheck")
STALE_AFTER = timedelta(hours=12)


class State:
    fc: FitCheck
    jobs: JobIndex | None = None
    refreshing = False
    lock = threading.Lock()


S = State()


def refresh_jobs(pages: int = 5) -> int:
    """Fetch, parse and store live posts; swap them in when done."""
    with S.lock:
        if S.refreshing:
            return -1
        S.refreshing = True
    try:
        df = build_jobs(fetch_arbeitnow(pages), S.fc)
        JobStore().save(df)
        S.jobs = JobIndex.from_frame(df, S.fc)
        log.info("refreshed %d jobs", len(df))
        return len(df)
    finally:
        S.refreshing = False


def _is_stale(updated_at: str) -> bool:
    try:
        return datetime.now(timezone.utc) - datetime.fromisoformat(updated_at) > STALE_AFTER
    except ValueError:
        return True


MODEL_FILES = ["career_map.joblib", "job_classifier.joblib", "fit_model.joblib", "fit_tfidf.joblib"]


def ensure_models() -> None:
    """In production the models are not in git: fetch any missing file from storage."""
    for name in MODEL_FILES:
        path = config.MODELS_DIR / name
        if not path.exists():
            log.info("downloading model %s", name)
            JobStore("supabase").download_file(f"models/{name}", path)


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_models()
    S.fc = FitCheck.load(config.MODELS_DIR)
    get_matcher()
    try:
        df = JobStore().load()
    except Exception as e:          # storage down: start anyway, refresh below
        log.warning("could not load jobs: %s", e)
        df = None
    if df is not None and len(df):
        S.jobs = JobIndex.from_frame(df, S.fc)
    if df is None or _is_stale(df.attrs.get("updated_at", "")):
        threading.Thread(target=_safe_refresh, daemon=True).start()
    yield


def _safe_refresh():
    try:
        refresh_jobs()
    except Exception as e:
        log.warning("job refresh failed: %s", e)


app = FastAPI(title="FitCheck API", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.ALLOWED_ORIGINS, allow_methods=["*"], allow_headers=["*"])
app.add_middleware(GZipMiddleware, minimum_size=1000)


# ------------------------------------------------------------------ helpers
def _cv(cv: CVInput):
    # Skills added by hand are treated like the what-if does: listed on the CV,
    # so they also count in the wording overlap, not only in the skill set.
    parsed = S.fc.parse_cv(cv.text, removed_skills=set(cv.removed_skills))
    return S.fc.with_changes(parsed, add_skills=cv.added_skills) if cv.added_skills else parsed


def _quiz(cv: CVInput) -> dict[str, float]:
    items = set(S.fc.career_map.quiz_items)
    return {k: float(v) for k, v in cv.quiz.items() if k in items}


def _jobs() -> JobIndex:
    if S.jobs is None:
        raise HTTPException(503, "Live jobs are still loading. Try again in a minute.")
    return S.jobs


def _job(job_id: str):
    job = _jobs().profiles.get(job_id)
    if job is None:
        raise HTTPException(404, "Job not found (the list may have been refreshed).")
    return job


def _skill_list(skills) -> list[dict]:
    m = get_matcher()
    return [{"name": s, "category": m.category(s), "soft": m.is_soft(s)} for s in sorted(skills)]


def _family_id(name: str) -> int:
    return {v: k for k, v in S.fc.career_map.family_names.items()}.get(name, -1)


# ---------------------------------------------------------------- endpoints
@app.get("/api/health")
def health():
    return {"status": "ok", "jobs": 0 if S.jobs is None else len(S.jobs.df),
            "jobs_updated_at": None if S.jobs is None else S.jobs.updated_at, "refreshing": S.refreshing}


@app.post("/api/cv/parse")
async def parse_cv(file: UploadFile | None = File(None), text: str | None = Form(None)):
    """Read an uploaded CV (PDF/DOCX/TXT) or pasted text. Nothing is stored."""
    if file is not None:
        data = await file.read(config.MAX_UPLOAD_BYTES + 1)
        if len(data) > config.MAX_UPLOAD_BYTES:
            raise HTTPException(413, "File is larger than 5 MB.")
        try:
            text = read_cv(file.filename or "", data)
        except UnsupportedFile as e:
            raise HTTPException(415, str(e))
        except Exception:
            raise HTTPException(422, "Could not read this file. Try another format or paste the text.")
    if not text or len(text.strip()) < 20:
        raise HTTPException(422, "No readable text found. If the PDF is a scanned image, paste the text instead.")
    text = text[: config.MAX_CV_CHARS]
    cv = S.fc.parse_cv(text)
    evidence = get_matcher().extract(cv.text, with_evidence=True)
    skills = _skill_list(cv.skills)
    for s in skills:
        s["evidence"] = evidence.get(s["name"])
    return {"text": text, "skills": skills, "exp_years": cv.exp_years, "edu_level": cv.edu_level,
            "seniority": cv.seniority, "words": len(cv.text.split())}


@app.get("/api/skills")
def all_skills():
    """Every skill the extractor knows, for the "add a skill" autocomplete."""
    m = get_matcher()
    return [{"name": n, "category": m.category(n)} for n in sorted(m.vocab.skills)]


@app.get("/api/quiz")
def get_quiz():
    return {"scale": quiz.SCALE,
            "items": [{"id": f, "name": quiz.readable(f), "kind": quiz.kind(f), "question": quiz.question(f)}
                      for f in S.fc.career_map.quiz_items]}


@app.get("/api/map")
def career_map():
    cm = S.fc.career_map
    occ = cm.occupations
    fams = occ.groupby("cluster").agg(size=("code", "size"), x=("x", "median"), y=("y", "median"))
    return {
        # r["size"], not r.size: a row's .size attribute is its number of columns
        "families": [{"id": int(c), "name": cm.family_names.get(c, f"Family {c}"), "size": int(r["size"]),
                      "x": float(r["x"]), "y": float(r["y"])} for c, r in fams.iterrows()],
        "occupations": [{"code": r.code, "title": r.title, "family_id": int(r.cluster),
                         "kmeans_id": int(r.kmeans_cluster),
                         "prob": round(float(r.cluster_prob), 3), "x": round(float(r.x), 3),
                         "y": round(float(r.y), 3), "job_zone": None if pd.isna(r.job_zone) else int(r.job_zone)}
                        for r in occ.itertuples()],
    }


@app.post("/api/profile")
def profile(cv_in: CVInput):
    """Career-map placement from CV skills + quiz answers (GMM)."""
    cv = _cv(cv_in)
    r = S.fc.place(cv, _quiz(cv_in))
    cm = S.fc.career_map
    near = r["nearest_occupations"].head(8)
    cv_only, _ = cm.profile_from_skills(cv.skills)
    prefill = {f: int(np.clip(round(float(cv_only[cm.features.index(f)])), 1, 5)) for f in cm.quiz_items}
    return {
        "skills": _skill_list(cv.skills), "exp_years": cv.exp_years, "edu_level": cv.edu_level,
        "seniority": cv.seniority,
        "families": [{"id": _family_id(n), "name": n, "prob": round(float(p), 4)}
                     for n, p in r["family_probs"].items() if p >= 0.005],
        "xy": [float(r["xy"][0]), float(r["xy"][1])],
        "nearest_occupations": [{"code": o.code, "title": o.title, "similarity": float(o.similarity),
                                 "family": cm.family_names.get(o.cluster), "x": float(o.x), "y": float(o.y)}
                                for o in near.itertuples()],
        "quiz_prefill": prefill,
        "top_ratings": [{"name": quiz.readable(f), "kind": quiz.kind(f), "level": round(float(v), 2)}
                        for f, v in r["profile"].sort_values(ascending=False).head(8).items()],
    }


@app.post("/api/matches")
def matches(req: MatchRequest):
    """Live posts ranked by P(Good Fit) (SVM + GMM features -> logistic regression)."""
    filters = req.filters.model_dump()
    if filters["max_seniority"] == -1:        # -1 = "my level": one step above the CV's level
        filters["max_seniority"] = _cv(req.cv).seniority + 1
    jobs = _jobs().filter(**filters)
    # Family counts for the filter list: every other filter applied, family left open.
    families = Counter(j.meta.get("family", "") for j in _jobs().filter(**{**filters, "family": ""}))
    facets = {"families": [{"name": n, "count": c} for n, c in families.most_common() if n]}
    if not jobs:
        return {"count": 0, "results": [], "facets": facets, "jobs_updated_at": _jobs().updated_at}
    scored = S.fc.score(_cv(req.cv), jobs).head(req.limit)
    results = []
    for r in scored.itertuples():
        results.append({
            "job_id": r.job_id, "title": r.title, **r.meta, "probability": round(float(r.probability), 4),
            "label": r.label, "skill_coverage": round(float(r.skill_coverage), 3),
            "matched_skills": r.matched_skills, "missing_skills": r.missing_skills[:12],
        })
    return {"count": len(jobs), "results": results, "facets": facets, "jobs_updated_at": _jobs().updated_at,
            "threshold": S.fc.fit_model["threshold"]}


@app.get("/api/jobs/{job_id:path}")
def job_detail(job_id: str):
    row = _jobs().df[_jobs().df["job_id"] == job_id]
    if row.empty:
        raise HTTPException(404, "Job not found.")
    return {k: _plain(v) for k, v in row.iloc[0].drop(labels=["text"]).items()}


def _plain(v):
    """NumPy/pandas values -> JSON-safe Python values."""
    if isinstance(v, np.ndarray):
        return [_plain(x) for x in v.tolist()]
    if isinstance(v, np.generic):
        v = v.item()
    if isinstance(v, float) and np.isnan(v):
        return None
    return v


@app.post("/api/explain")
def explain(req: JobRequest):
    """Why this score: each feature's push above/below an average pair."""
    e = S.fc.explain(_cv(req.cv), _job(req.job_id))
    e["threshold"] = S.fc.fit_model["threshold"]
    return e


@app.post("/api/what-if")
def what_if(req: WhatIfRequest):
    return S.fc.what_if(_cv(req.cv), _job(req.job_id), add_skills=req.add_skills,
                        add_years=req.add_years, edu_level=req.edu_level)


@app.post("/api/learning-plan")
def learning_plan(req: PlanRequest):
    """Missing skills ranked by how much they raise the average fit over the chosen jobs."""
    cv = _cv(req.cv)
    if req.job_ids:
        jobs = [_job(j) for j in req.job_ids]
    else:                                   # default: the user's top 20 matches
        all_jobs = _jobs().filter()
        top = S.fc.score(cv, all_jobs).head(20)["job_id"]
        jobs = [_jobs().profiles[j] for j in top]
    plan = S.fc.learning_plan(cv, jobs, top_n=req.top_n)
    from fitcheck.fit_features import missing_skills
    asked_by = {s: [j.title for j in jobs if s in missing_skills(cv.skills, j.skills)][:5] for s in plan["skill"]}
    plan["asked_by"] = plan["skill"].map(asked_by)
    return {"jobs_considered": len(jobs), "skills": plan.to_dict(orient="records")}


@app.post("/api/career-moves")
def career_moves(req: MovesRequest):
    """Nearest occupations on the career map and what each would take."""
    cv = _cv(req.cv)
    cm = S.fc.career_map
    r = S.fc.place(cv, _quiz(req.cv))
    prof = r["profile"].to_numpy()
    occ_sk = cm.occupation_skills
    if req.code:
        occ = cm.occupations[cm.occupations["code"] == req.code]
        if occ.empty:
            raise HTTPException(404, "Unknown occupation code.")
        near = cm.nearest_occupations(prof, n=len(cm.occupations))
        chosen = near[near["code"] == req.code]
    else:
        chosen = r["nearest_occupations"].head(req.n)
    out = []
    for o in chosen.itertuples():
        gaps = cm.skill_gaps(prof, o.code, n=5)
        needed = occ_sk[(occ_sk["code"] == o.code)]
        hot = needed.sort_values("hot", ascending=False)["skill"]
        out.append({
            "code": o.code, "title": o.title, "family": cm.family_names.get(o.cluster),
            "similarity": float(o.similarity), "job_zone": None if pd.isna(o.job_zone) else int(o.job_zone),
            "rating_gaps": [{"name": quiz.readable(f), "kind": quiz.kind(f), "gap": round(float(g.gap), 2),
                             "required": round(float(g.required), 2)} for f, g in gaps.iterrows()],
            "skills_you_have": sorted(set(needed["skill"]) & cv.skills)[:10],
            "skills_to_learn": [s for s in hot if s not in cv.skills][:8],
        })
    return {"moves": out}


@app.post("/api/admin/refresh-jobs")
def admin_refresh(x_admin_token: str = Header("")):
    """Called by a scheduled job; protected by a shared secret."""
    import os
    token = os.getenv("ADMIN_TOKEN", "")
    if not token or x_admin_token != token:
        raise HTTPException(403, "Forbidden")
    threading.Thread(target=_safe_refresh, daemon=True).start()
    return {"started": True}
