"""
Tests for AI provider routing configuration/status.
"""

import json
from unittest.mock import patch

import pytest

from services.gemini_service import resolve_ai_prefs


class TestAiPrefs:
    def test_defaults_are_valid(self):
        prefs = resolve_ai_prefs({})
        assert prefs["ai_mode"] in ("local", "cloud", "hybrid")
        assert isinstance(prefs["local_model"], str)
        assert isinstance(prefs["fallback_enabled"], bool)

    def test_invalid_mode_falls_back_to_default(self):
        prefs = resolve_ai_prefs({"ai_mode": "invalid-mode"})
        assert prefs["ai_mode"] in ("local", "cloud", "hybrid")

    def test_explicit_values_are_respected(self):
        prefs = resolve_ai_prefs({
            "ai_mode": "local",
            "local_model": "qwen2.5:7b-instruct",
            "fallback_enabled": False,
        })
        assert prefs["ai_mode"] == "local"
        assert prefs["local_model"] == "qwen2.5:7b-instruct"
        assert prefs["fallback_enabled"] is False


class TestAiStatusEndpoint:
    def test_check_status_returns_provider_fields(self, client):
        resp = client.get('/api/v1/ai/check-status')
        assert resp.status_code == 200
        data = resp.get_json()
        assert "configured" in data
        assert "provider" in data
        assert "localAvailable" in data
        assert "fallbackEnabled" in data


# ---------------------------------------------------------------------------
# Actions de Franck : elles doivent produire les mêmes données que l'app
# ---------------------------------------------------------------------------

@pytest.fixture
def franck(app, tmp_path, monkeypatch):
    import services.gemini_service as gs
    import api.invoices_bp as inv_bp

    monkeypatch.setattr(gs, "DESKTOP_PATH", tmp_path)
    monkeypatch.setattr(inv_bp, "COUNTERS_FILE", tmp_path / ".invoice_counters.json")
    monkeypatch.setattr(gs, "save_project_data_file", _write_project)
    monkeypatch.setattr(gs, "load_project_data", _read_project)
    gs.clear_franck_data()
    for name in ("Atelier Demo", "Atelier Demo Bis", "Boulangerie Test"):
        _write_project(tmp_path / "1. En cours" / name, {
            "clientName": name, "status": "En cours", "phase": "Design", "tasks": [], "invoices": [],
            "profile": {"email": "contact@example.com", "address": "Rue Test 1"},
        })
    gs.set_context({"projects": [], "events": [], "todos": [], "confirmed": True})
    yield gs
    gs.clear_franck_data()


def _write_project(path, data):
    path.mkdir(parents=True, exist_ok=True)
    (path / "p.json").write_text(json.dumps(data))
    return True


def _read_project(path):
    return json.loads((path / "p.json").read_text())


def _project(gs, name):
    return _read_project(gs.DESKTOP_PATH / "1. En cours" / name)


def test_franck_invoice_uses_official_number_and_app_format(franck):
    from api.invoices_bp import allocate_invoice_number
    first = allocate_invoice_number()
    franck.create_invoice_tool("Boulangerie Test", 1200, "Site internet")
    inv = _project(franck, "Boulangerie Test")["invoices"][0]
    assert int(inv["number"][-4:]) == int(first[-4:]) + 1
    assert (inv["type"], inv["status"], inv["amount"]) == ("Invoice", "Draft", 1200)
    assert (inv["items"][0]["desc"], inv["items"][0]["price"]) == ("Site internet", 1200)


def test_franck_never_acts_without_confirmation(franck):
    franck.set_context({"projects": [], "events": [], "todos": [], "confirmed": False})
    for call in (
        lambda: franck.create_invoice_tool("Boulangerie Test", 100),
        lambda: franck.send_reminder_email_tool("Boulangerie Test"),
        lambda: franck.update_project_status_tool("Boulangerie Test", "Archivé"),
        lambda: franck.add_todo_tool("Test"),
    ):
        assert "NON EXECUTEE" in call()
    assert _project(franck, "Boulangerie Test")["invoices"] == []
    assert franck.franck_todos == []


def test_franck_confirmation_words():
    from api.ai_bp import _is_confirmation
    assert all(_is_confirmation(t) for t in ("oui", "Vas-y !", "c’est bon", "ok envoie"))
    assert not any(_is_confirmation(t) for t in ("non", "ok mais attends", "n'envoie pas", "crée une facture"))


def test_franck_asks_when_client_or_invoice_is_ambiguous(franck):
    assert franck._find_project_by_name("Atelier Demo")[0].name == "Atelier Demo"
    assert franck._find_project_by_name("atelier") == (None, None)
    for amount in (100, 200):
        franck.create_invoice_tool("Boulangerie Test", amount)
    data = _project(franck, "Boulangerie Test")
    for inv in data["invoices"]:
        inv["status"] = "Sent"
    _write_project(franck.DESKTOP_PATH / "1. En cours" / "Boulangerie Test", data)
    assert "Plusieurs factures" in franck.update_invoice_status_tool("Boulangerie Test")
    franck.update_invoice_status_tool("Boulangerie Test", data["invoices"][1]["number"], "payée")
    assert [i["status"] for i in _project(franck, "Boulangerie Test")["invoices"]] == ["Sent", "Paid"]


def test_franck_does_not_claim_an_email_was_sent(franck):
    assert "Aucun email envoye" in franck.send_reminder_email_tool("Boulangerie Test")
    franck.create_invoice_tool("Boulangerie Test", 100)
    franck.update_invoice_status_tool("Boulangerie Test", _project(franck, "Boulangerie Test")["invoices"][0]["number"], "Sent")
    with patch("api.email_bp._get_creds", return_value=(None, None)):
        assert "AUCUN EMAIL ENVOYE" in franck.send_reminder_email_tool("Boulangerie Test")
    with patch("api.email_bp._get_creds", return_value=("a", "b")), patch("services.email_service.send_email") as send:
        assert "envoye a contact@example.com" in franck.send_reminder_email_tool("Boulangerie Test")
    assert send.call_args[0][2] == "contact@example.com"


def test_franck_screen_signal_survives_a_first_clear(franck):
    import api.ai_bp as ai_bp
    franck.open_screen_tool("facturation")
    assert ai_bp.franck_actions == ["open:/finances"]
    franck.clear_franck_data()
    franck.add_todo_tool("Acheter des pommes")
    assert ai_bp.franck_actions == []
    assert ai_bp.franck_todos[0]["text"] == "Acheter des pommes"


def test_franck_availability_and_finances(franck):
    franck.set_context({"todos": [], "events": [
        {"date": "2030-01-01", "startTime": "09:00", "duration": 60, "title": "Appel"}],
        "projects": [{"clientName": "A", "invoices": [
            {"number": "F1", "type": "Invoice", "status": "Sent", "amount": 500, "dueDate": "2020-01-01",
             "payments": [{"amount": 200}]},
            {"number": "D1", "type": "Estimate", "status": "Sent", "amount": 9000},
            {"number": "F2", "type": "Invoice", "status": "Draft", "amount": 700}]}]})
    with patch("services.oauth_service.get_first_email", return_value=None):
        assert "Pas libre" in franck.check_availability_tool("2030-01-01", "09:30")
        assert "Libre" in franck.check_availability_tool("2030-01-01", "15:00")
    summary = franck.analyze_finances_tool()
    assert "En attente: 300 CHF" in summary and "EN RETARD" in summary


def test_franck_tools_are_declarable_to_gemini(franck):
    types = pytest.importorskip("google.genai.types")
    for fn in franck.TOOLS_LIST:
        decl = types.FunctionDeclaration.from_callable_with_api_option(callable=fn, api_option="GEMINI_API")
        assert decl.name == fn.__name__ and decl.description
