from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health_endpoints():
    r1 = client.get("/api/health")
    assert r1.status_code == 200
    assert r1.json()["status"] == "operational"

    r2 = client.get("/api/analysis/health")
    assert r2.status_code == 200
    assert r2.json()["module"] == "analysis (Personne 1)"


def test_parse_text_and_file():
    resp = client.post(
        "/api/analysis/parse",
        data={"text": "# Mon Titre\n\nCeci est un test complet avec plusieurs mots.", "title": "test.md"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["word_count"] >= 9
    assert "Mon Titre" in data["detected_headings"]


def test_run_analysis_detects_contradictions_and_summary():
    sample_text = (
        "# Rapport Final\n\n"
        "Le lancement officiel du projet est prévu pour juin 2024 avec un budget de 10 000 €.\n"
        "Le service sera entièrement gratuit.\n\n"
        "Finalement, un abonnement payant est obligatoire et le lancement est prévu pour octobre 2026 "
        "avec un budget de 50 000 €. Responsable: TODO."
    )
    resp = client.post(
        "/api/analysis/run",
        json={"title": "Rapport Final", "text": sample_text},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["quality_score"] > 0
    assert body["coherence_score"] < 90
    issue_types = {i["type"] for i in body["issues"]}
    assert "contradiction" in issue_types
    assert "missing_info" in issue_types
    assert len(body["summary"]["structured_markdown"].strip()) > 30
    assert "#" in body["summary"]["structured_markdown"]
    assert len(body["agent_trace"]) == 3
