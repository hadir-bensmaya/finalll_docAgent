from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_editor_health():
    r = client.get("/api/editor/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "operational"
    assert "RAGRetrieverAgent" in body["agents"]


def test_rag_index_correct_and_chat():
    sample = (
        "# Rapport EcoCampus\n\n"
        "On a vu que le projet avance pas trop mal.\n"
        "Responsable technique : TODO."
    )
    idx_resp = client.post(
        "/api/editor/index",
        json={"document_id": "doc_test_p2", "title": "Rapport", "text": sample},
    )
    assert idx_resp.status_code == 200
    assert idx_resp.json()["chunks_count"] >= 1

    corr_resp = client.post(
        "/api/editor/correct",
        json={
            "document_id": "doc_test_p2",
            "title": "Rapport",
            "text": sample,
            "instruction": "Corrige les fautes et rends le ton plus formel",
        },
    )
    assert corr_resp.status_code == 200
    corr_data = corr_resp.json()
    assert corr_data["rag_chunks_used"] >= 1
    for edit in corr_data["suggested_edits"]:
        assert edit["original_text"] in sample

    chat_resp = client.post(
        "/api/editor/chat",
        json={
            "document_id": "doc_test_p2",
            "title": "Rapport",
            "text": sample,
            "message": "Quel est le statut du responsable technique ?",
        },
    )
    assert chat_resp.status_code == 200
    chat_data = chat_resp.json()
    assert len(chat_data["reply"]) > 5
    assert len(chat_data["rag_sources"]) >= 1


def test_export_all_formats():
    sample = "# Titre Export\n\nContenu validé avec accents : é è à €."
    for fmt, expected_ct in [
        ("md", "text/markdown"),
        ("json", "application/json"),
        ("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        ("pdf", "application/pdf"),
    ]:
        r = client.post(
            "/api/editor/export",
            json={"title": "Mon Rapport", "text": sample, "format": fmt},
        )
        assert r.status_code == 200
        assert expected_ct in r.headers["content-type"]
        assert len(r.content) > 20
