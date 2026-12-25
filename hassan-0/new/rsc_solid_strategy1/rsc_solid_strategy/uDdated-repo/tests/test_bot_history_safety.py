from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def test_bot_history_api_marks_active_rows_as_not_removable():
    source = (ROOT / "dashboard" / "backend" / "app" / "api" / "v1" / "bots.py").read_text()

    assert '"is_current_bot": True' in source
    assert '"can_remove_from_history": block_reason is None' in source
    assert "Stop this bot before hiding it from history" in source
    assert "status_code=409" in source


def test_bot_history_ui_blocks_remove_for_active_or_running_rows():
    source = (
        ROOT
        / "dashboard"
        / "frontend"
        / "components"
        / "dashboard"
        / "BotDeploymentFactory.tsx"
    ).read_text(encoding="utf-8")

    assert "item.active || item.is_running || item.can_remove_from_history === false" in source
    assert "handleRemoveFromHistory(item)" in source
    assert "Stop first" in source
    assert "Switch dashboard to" in source
