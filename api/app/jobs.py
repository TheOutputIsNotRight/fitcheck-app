"""Live job posts: fetch from Arbeitnow (D18), parse once, store, serve.

Pipeline
1. fetch_arbeitnow(): the free public Arbeitnow API (EU/UK jobs, 300 per page,
   updated hourly). Its terms ask for a link back, which the UI shows.
2. clean_html() + is_english(): the models were trained on English US posts
   (D3), so non-English posts are skipped rather than mis-scored.
3. build_jobs(): parse each post ONCE (skills, years, education, seniority,
   SVM job family) so a visitor's request only computes the pair features.
4. JobStore: one Parquet file, kept in Supabase Storage in production (D24)
   or in a local folder in development.
"""
from __future__ import annotations

import html
import io
import re
import time
from dataclasses import dataclass
from datetime import datetime, timezone

import pandas as pd
import requests

from . import config

ARBEITNOW_URL = "https://www.arbeitnow.com/api/job-board-api"
USER_AGENT = "FitCheck student project (job matching demo)"
BUCKET, OBJECT = "fitcheck", "jobs.parquet"
MAX_DESCRIPTION_CHARS = 12_000

_EN = set("the and to of a in for with you is on are we our your will be as this that or".split())
_DE = set("und der die das wir sie mit für ist ein eine zu auf den von im bei du dich unsere".split())


def fetch_arbeitnow(pages: int = 5, pause: float = 1.0) -> list[dict]:
    out = []
    for page in range(1, pages + 1):
        r = requests.get(ARBEITNOW_URL, params={"page": page}, headers={"User-Agent": USER_AGENT}, timeout=30)
        r.raise_for_status()
        data = r.json().get("data", [])
        out.extend(data)
        if not data or not r.json().get("links", {}).get("next"):
            break
        time.sleep(pause)   # be polite to a free API
    return out


def clean_html(raw: str) -> str:
    text = html.unescape(raw or "")
    text = re.sub(r"(?i)<\s*(br|/p|/li|/h\d|/div)\s*/?>", "\n", text)
    text = re.sub(r"(?i)<\s*li[^>]*>", "\n- ", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    text = re.sub(r"[ \t ]+", " ", text)
    return re.sub(r"\n\s*\n+", "\n", text).strip()


def is_english(text: str) -> bool:
    words = re.findall(r"[a-zäöüß]+", text.lower()[:3000])
    if len(words) < 30:
        return False
    en = sum(w in _EN for w in words)
    de = sum(w in _DE for w in words)
    return en > 2 * de and en / len(words) > 0.08


def build_jobs(raw: list[dict], fitcheck) -> pd.DataFrame:
    rows = []
    for j in raw:
        desc = clean_html(j.get("description", ""))[:MAX_DESCRIPTION_CHARS]
        if not is_english(desc):
            continue
        title = (j.get("title") or "").strip()
        profile = fitcheck.parse_job(title, desc, job_id=f"arbeitnow:{j['slug']}")
        rows.append({
            "job_id": profile.job_id, "source": "Arbeitnow", "title": title,
            "company": j.get("company_name") or "", "location": j.get("location") or "",
            "remote": bool(j.get("remote")), "url": j.get("url") or "",
            "posted_at": datetime.fromtimestamp(j.get("created_at", 0), tz=timezone.utc).isoformat(),
            "tags": list(j.get("tags") or []), "job_types": list(j.get("job_types") or []),
            "description": desc, "text": profile.text, "skills": sorted(profile.skills),
            "exp_years": profile.exp_years, "edu_level": profile.edu_level,
            "seniority": profile.seniority,
        })
    df = pd.DataFrame(rows).drop_duplicates("job_id")
    if not df.empty:
        df["family"] = fitcheck.job_classifier.predict(df["text"].tolist())
    df.attrs["updated_at"] = datetime.now(timezone.utc).isoformat()
    return df


# ------------------------------------------------------------------- storage
class JobStore:
    """Load/save the jobs table as one Parquet file."""

    def __init__(self, backend: str = config.JOBS_BACKEND):
        self.backend = backend

    # Supabase Storage REST API (service-role key, server side only)
    def _headers(self, extra: dict | None = None) -> dict:
        return {"apikey": config.SUPABASE_KEY, "Authorization": f"Bearer {config.SUPABASE_KEY}", **(extra or {})}

    def _ensure_bucket(self) -> None:
        r = requests.post(f"{config.SUPABASE_URL}/storage/v1/bucket", headers=self._headers(),
                          json={"id": BUCKET, "name": BUCKET, "public": False}, timeout=30)
        if r.status_code not in (200, 201) and "already exists" not in r.text.lower() and r.status_code != 409:
            r.raise_for_status()

    def save(self, df: pd.DataFrame) -> None:
        buf = io.BytesIO()
        df.assign(updated_at=df.attrs.get("updated_at", "")).to_parquet(buf, index=False)
        if self.backend == "supabase":
            self._ensure_bucket()
            r = requests.post(f"{config.SUPABASE_URL}/storage/v1/object/{BUCKET}/{OBJECT}",
                              headers=self._headers({"x-upsert": "true", "Content-Type": "application/octet-stream"}),
                              data=buf.getvalue(), timeout=60)
            r.raise_for_status()
        else:
            config.DATA_DIR.mkdir(parents=True, exist_ok=True)
            (config.DATA_DIR / OBJECT).write_bytes(buf.getvalue())

    # Model files: kept in the same private bucket so the git repos stay small.
    def upload_file(self, local_path, remote_name: str) -> None:
        self._ensure_bucket()
        r = requests.post(f"{config.SUPABASE_URL}/storage/v1/object/{BUCKET}/{remote_name}",
                          headers=self._headers({"x-upsert": "true", "Content-Type": "application/octet-stream"}),
                          data=open(local_path, "rb").read(), timeout=300)
        r.raise_for_status()

    def download_file(self, remote_name: str, local_path) -> None:
        r = requests.get(f"{config.SUPABASE_URL}/storage/v1/object/{BUCKET}/{remote_name}",
                         headers=self._headers(), timeout=300)
        r.raise_for_status()
        local_path.parent.mkdir(parents=True, exist_ok=True)
        local_path.write_bytes(r.content)

    def load(self) -> pd.DataFrame | None:
        if self.backend == "supabase":
            r = requests.get(f"{config.SUPABASE_URL}/storage/v1/object/{BUCKET}/{OBJECT}",
                             headers=self._headers(), timeout=60)
            if r.status_code in (400, 404):
                return None
            r.raise_for_status()
            df = pd.read_parquet(io.BytesIO(r.content))
        else:
            path = config.DATA_DIR / OBJECT
            if not path.exists():
                return None
            df = pd.read_parquet(path)
        df.attrs["updated_at"] = str(df["updated_at"].iloc[0]) if len(df) else ""
        return df.drop(columns="updated_at")


@dataclass
class JobIndex:
    """The jobs in memory, plus their parsed profiles for scoring."""
    df: pd.DataFrame
    profiles: dict

    @classmethod
    def from_frame(cls, df: pd.DataFrame, fitcheck) -> "JobIndex":
        from fitcheck.matcher import JobProfile
        profiles = {
            r.job_id: JobProfile(r.job_id, r.title, r.text, set(r.skills), float(r.exp_years),
                                 int(r.edu_level), int(r.seniority),
                                 {"company": r.company, "location": r.location, "remote": bool(r.remote),
                                  "url": r.url, "posted_at": r.posted_at, "family": r.family, "source": r.source})
            for r in df.itertuples()
        }
        return cls(df.reset_index(drop=True), profiles)

    @property
    def updated_at(self) -> str:
        return self.df.attrs.get("updated_at", "")

    def filter(self, query: str = "", family: str = "", remote: bool | None = None,
               location: str = "", max_seniority: int | None = None) -> list:
        d = self.df
        if query:
            q = query.lower()
            d = d[d["title"].str.lower().str.contains(q, regex=False)
                  | d["company"].str.lower().str.contains(q, regex=False)
                  | d["skills"].apply(lambda s: any(q == x.lower() for x in s))]
        if family:
            d = d[d["family"] == family]
        if remote is not None:
            d = d[d["remote"] == remote]
        if max_seniority is not None:
            d = d[d["seniority"] <= max_seniority]
        if location:
            d = d[d["location"].str.lower().str.contains(location.lower(), regex=False)]
        return [self.profiles[j] for j in d["job_id"]]
