"""API tests with a small fixed job list (no network)."""
import io

import pytest
from fastapi.testclient import TestClient

from app import config, main
from app.jobs import JobIndex, build_jobs, clean_html, is_english

CV_TEXT = """Computer Science student. B.Sc. in Computer Science, expected 2027.
Software Engineering Intern, Acme (June 2025 - September 2025): Python, FastAPI, PostgreSQL, Docker, Git.
Skills: Python, Java, SQL, JavaScript, React, TypeScript, Linux, pandas, scikit-learn."""

LONG = (" You will work with the team and our customers on the product. We are a growing company"
        " and we offer a friendly place to work with flexible hours and a great team. ") * 3

RAW = [
    {"slug": "backend-dev-1", "title": "Junior Backend Developer", "company_name": "Acme",
     "description": "<p>Build APIs in <b>Python</b> and PostgreSQL with Docker and Kubernetes.</p>" + LONG,
     "remote": True, "url": "https://example.com/1", "tags": ["IT"], "job_types": ["Full Time"],
     "location": "Berlin", "created_at": 1796000000},
    {"slug": "nurse-2", "title": "Registered Nurse", "company_name": "Clinic",
     "description": "<p>Provide patient care, administer medication, monitor vital signs.</p>" + LONG,
     "remote": False, "url": "https://example.com/2", "tags": [], "job_types": [],
     "location": "London", "created_at": 1796000000},
    {"slug": "de-3", "title": "Entwickler", "company_name": "GmbH",
     "description": "<p>Wir suchen dich für unser Team und die Entwicklung mit Python. Du bist ein Teil von uns und wir sind für dich da.</p>" * 3,
     "remote": False, "url": "https://example.com/3", "tags": [], "job_types": [],
     "location": "München", "created_at": 1796000000},
]


@pytest.fixture(scope="module")
def client(tmp_path_factory, monkeypatch_module):
    monkeypatch_module.setattr(config, "DATA_DIR", tmp_path_factory.mktemp("data"))
    # Stop startup from fetching live jobs: pretend a fresh local file exists.
    monkeypatch_module.setattr(main, "_is_stale", lambda _: False)
    with TestClient(main.app) as c:
        df = build_jobs(RAW, main.S.fc)
        main.S.jobs = JobIndex.from_frame(df, main.S.fc)
        yield c


@pytest.fixture(scope="module")
def monkeypatch_module():
    mp = pytest.MonkeyPatch()
    yield mp
    mp.undo()


def cv(**extra):
    return {"text": CV_TEXT, **extra}


def test_html_cleaning_and_language_filter():
    assert clean_html("<p>a &amp; b</p><li>c</li>") == "a & b\n- c"
    assert is_english(RAW[0]["description"] + LONG)
    assert not is_english(clean_html(RAW[2]["description"]))


def test_german_post_is_skipped(client):
    assert len(main.S.jobs.df) == 2


def test_health(client):
    r = client.get("/api/health").json()
    assert r["status"] == "ok" and r["jobs"] == 2


def test_parse_text_and_file(client):
    r = client.post("/api/cv/parse", data={"text": CV_TEXT}).json()
    names = {s["name"] for s in r["skills"]}
    assert {"Python", "Docker"} <= names and r["edu_level"] >= 3
    f = client.post("/api/cv/parse", files={"file": ("cv.txt", io.BytesIO(CV_TEXT.encode()), "text/plain")})
    assert f.status_code == 200
    bad = client.post("/api/cv/parse", files={"file": ("cv.exe", io.BytesIO(b"MZ\x00\x01" * 10), "application/octet-stream")})
    assert bad.status_code == 415


def test_quiz_and_map(client):
    q = client.get("/api/quiz").json()
    assert len(q["items"]) == 12 and all(i["question"].endswith("?") for i in q["items"])
    m = client.get("/api/map").json()
    assert len(m["occupations"]) == 910 and len(m["families"]) == 21
    assert sum(f["size"] for f in m["families"]) == 910


def test_profile_places_cv_in_software(client):
    r = client.post("/api/profile", json=cv()).json()
    assert r["families"][0]["name"] == "Software, IT & Cybersecurity"


def test_matches_rank_backend_job_first(client):
    r = client.post("/api/matches", json={"cv": cv()}).json()
    assert r["count"] == 2
    assert r["results"][0]["title"] == "Junior Backend Developer"
    assert "Kubernetes" in r["results"][0]["missing_skills"]
    assert sum(f["count"] for f in r["facets"]["families"]) == 2


def test_filters(client):
    r = client.post("/api/matches", json={"cv": cv(), "filters": {"remote": True}}).json()
    assert [j["title"] for j in r["results"]] == ["Junior Backend Developer"]


def test_seniority_filter(client):
    r = client.post("/api/matches", json={"cv": cv(), "filters": {"max_seniority": -1}}).json()
    assert all(main.S.jobs.profiles[j["job_id"]].seniority <= 2 for j in r["results"])


def test_explain_what_if_and_plan(client):
    job_id = "arbeitnow:backend-dev-1"
    e = client.post("/api/explain", json={"cv": cv(), "job_id": job_id}).json()
    assert 0 < e["probability"] < 1 and len(e["contributions"]) == 7
    w = client.post("/api/what-if", json={"cv": cv(), "job_id": job_id, "add_skills": ["Kubernetes"]}).json()
    assert w["after"] >= w["before"]
    p = client.post("/api/learning-plan", json={"cv": cv(), "job_ids": [job_id]}).json()
    assert p["skills"][0]["skill"] == "Kubernetes"


def test_career_moves(client):
    r = client.post("/api/career-moves", json={"cv": cv(), "n": 3}).json()
    assert len(r["moves"]) == 3 and all(m["title"] for m in r["moves"])
    one = client.post("/api/career-moves", json={"cv": cv(), "code": "15-2051.00"}).json()["moves"]
    assert [m["code"] for m in one] == ["15-2051.00"]


def test_profile_has_quiz_prefill(client):
    r = client.post("/api/profile", json=cv()).json()
    assert len(r["quiz_prefill"]) == 12 and all(1 <= v <= 5 for v in r["quiz_prefill"].values())


def test_unknown_job_is_404(client):
    assert client.post("/api/explain", json={"cv": cv(), "job_id": "nope"}).status_code == 404


def test_admin_refresh_needs_token(client):
    assert client.post("/api/admin/refresh-jobs").status_code == 403


def test_job_detail_is_plain_json(client):
    r = client.get("/api/jobs/arbeitnow:backend-dev-1")
    assert r.status_code == 200
    d = r.json()
    assert d["title"] == "Junior Backend Developer" and isinstance(d["remote"], bool)
    assert isinstance(d["skills"], list) and "text" not in d
    assert client.get("/api/jobs/arbeitnow:nope").status_code == 404


def test_added_skill_counts_like_what_if(client):
    m = client.post("/api/matches", json={"cv": cv()}).json()["results"][0]
    wi = client.post("/api/what-if", json={"cv": cv(), "job_id": m["job_id"], "add_skills": ["Kubernetes"]}).json()
    added = client.post("/api/matches", json={"cv": cv(added_skills=["Kubernetes"])}).json()["results"]
    after = next(r for r in added if r["job_id"] == m["job_id"])
    assert abs(after["probability"] - wi["after"]) < 1e-3
