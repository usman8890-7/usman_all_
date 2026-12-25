"""Per-profile, per-mode API credential storage (Demo/testnet vs Live isolated)."""
from __future__ import annotations

import json
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import Settings

LANES = ("testnet", "live")  # testnet = Demo Trading API keys


def normalize_profile_id(profile_id: str | None) -> str:
    pid = (profile_id or "default").strip() or "default"
    return pid.replace(" ", "_")[:64]


def lane_for_mode(mode: str) -> str | None:
    m = (mode or "paper").lower()
    if m in ("testnet", "demo"):
        return "testnet"
    if m in ("live", "paper"):
        return "live"
    return None


def _cred_key(profile_id: str, exchange: str, lane: str, field: str) -> str:
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    return f"p_{pid}_{ex}_{lane}_{field}"


def _cred_key_acc(profile_id: str, exchange: str, lane: str, field: str, account_name: str) -> str:
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    acc = account_name.strip().replace(" ", "_")[:64]
    return f"p_{pid}_{ex}_{lane}_{acc}_{field}"


def profile_setting_key(profile_id: str, name: str) -> str:
    return f"p_{normalize_profile_id(profile_id)}_{name}"


async def _get_setting(db: AsyncSession, key: str, default: str = "") -> str:
    result = await db.execute(select(Settings).where(Settings.key == key))
    row = result.scalar_one_or_none()
    return row.value if row and row.value else default


async def _set_setting(db: AsyncSession, key: str, value: str) -> None:
    """Atomic upsert — safe against concurrent requests (SQLite 3.24+ & PostgreSQL 9.5+)."""
    from sqlalchemy import text
    await db.execute(
        text(
            "INSERT INTO settings (key, value, updated_at) VALUES (:key, :value, CURRENT_TIMESTAMP) "
            "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP"
        ),
        {"key": key, "value": value},
    )


async def migrate_legacy_credentials(
    db: AsyncSession, profile_id: str, exchange: str,
) -> None:
    """Copy old single-slot keys into testnet lane once (backward compatibility)."""
    ex = exchange.lower()
    pid = normalize_profile_id(profile_id)
    migrated_key = profile_setting_key(pid, f"{ex}_legacy_credentials_migrated")
    if await _get_setting(db, migrated_key, ""):
        return

    testnet_key = _cred_key(pid, ex, "testnet", "api_key")
    existing = await _get_setting(db, testnet_key, "")
    if existing:
        await _set_setting(db, migrated_key, "1")
        return

    legacy_candidates = [
        f"p_{pid}_{ex}_api_key",
        f"{ex}_api_key",
    ]
    legacy_key = ""
    legacy_secret = ""
    legacy_pp = ""
    for k in legacy_candidates:
        legacy_key = await _get_setting(db, k, "")
        if legacy_key:
            legacy_secret = await _get_setting(db, k.replace("_api_key", "_secret"), "")
            legacy_pp = await _get_setting(db, k.replace("_api_key", "_passphrase"), "")
            break

    if not legacy_key:
        await _set_setting(db, migrated_key, "1")
        return

    await _set_setting(db, testnet_key, legacy_key)
    if legacy_secret:
        await _set_setting(db, _cred_key(pid, ex, "testnet", "secret"), legacy_secret)
    if legacy_pp:
        await _set_setting(db, _cred_key(pid, ex, "testnet", "passphrase"), legacy_pp)
    await _set_setting(db, migrated_key, "1")


async def list_accounts(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    lane: str,
) -> list[str]:
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    raw = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_accounts"), "")
    if not raw:
        # Fallback to checking if Default/legacy credentials exist
        has_default = await has_credentials(db, pid, ex, lane, "Default")
        if has_default:
            return ["Default"]
        return []
    try:
        return json.loads(raw)
    except Exception:
        return [r.strip() for r in raw.split(",") if r.strip()]


async def get_credentials(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    mode: str,
    account_name: str | None = None,
) -> tuple[str, str, str]:
    lane = lane_for_mode(mode)
    if not lane:
        return "", "", ""
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    await migrate_legacy_credentials(db, pid, ex)

    if not account_name:
        account_name = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), "Default")
    if not account_name:
        account_name = "Default"

    from app.core.security import decrypt_api_credential
    # Try account-specific key
    api_key_enc = await _get_setting(db, _cred_key_acc(pid, ex, lane, "api_key", account_name), "")
    secret_enc = await _get_setting(db, _cred_key_acc(pid, ex, lane, "secret", account_name), "")
    passphrase_enc = await _get_setting(db, _cred_key_acc(pid, ex, lane, "passphrase", account_name), "")

    # Fallback to old format if no account-specific keys are found and using Default
    if account_name == "Default" and not api_key_enc:
        api_key_enc = await _get_setting(db, _cred_key(pid, ex, lane, "api_key"), "")
        secret_enc = await _get_setting(db, _cred_key(pid, ex, lane, "secret"), "")
        passphrase_enc = await _get_setting(db, _cred_key(pid, ex, lane, "passphrase"), "")

    api_key = decrypt_api_credential(api_key_enc)
    secret = decrypt_api_credential(secret_enc)
    passphrase = decrypt_api_credential(passphrase_enc)
    return api_key, secret, passphrase


async def has_credentials(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    lane: str,
    account_name: str | None = None,
) -> bool:
    if lane not in LANES:
        return False
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    await migrate_legacy_credentials(db, pid, ex)

    if not account_name:
        account_name = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), "Default")
    if not account_name:
        account_name = "Default"

    from app.core.security import decrypt_api_credential
    api_key_enc = await _get_setting(db, _cred_key_acc(pid, ex, lane, "api_key", account_name), "")
    secret_enc = await _get_setting(db, _cred_key_acc(pid, ex, lane, "secret", account_name), "")

    if account_name == "Default" and not api_key_enc:
        api_key_enc = await _get_setting(db, _cred_key(pid, ex, lane, "api_key"), "")
        secret_enc = await _get_setting(db, _cred_key(pid, ex, lane, "secret"), "")

    return bool(
        decrypt_api_credential(api_key_enc, log_failure=False)
        and decrypt_api_credential(secret_enc, log_failure=False)
    )


async def save_credentials(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    mode: str,
    api_key: str = "",
    secret: str = "",
    passphrase: str = "",
    account_name: str = "Default",
) -> None:
    """Update only the lane for `mode` and the active account. Empty strings mean keep existing value."""
    lane = lane_for_mode(mode)
    if not lane:
        return
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    acc = account_name.strip() or "Default"

    from app.core.security import encrypt_api_credential
    if api_key.strip():
        raw_key = api_key.strip()
        mask = f"{raw_key[:4]}...{raw_key[-4:]}" if len(raw_key) > 8 else "••••...••••"
        await _set_setting(db, _cred_key_acc(pid, ex, lane, "api_key_mask", acc), mask)
        if acc == "Default":
            await _set_setting(db, _cred_key(pid, ex, lane, "api_key_mask"), mask)
        await _set_setting(db, _cred_key_acc(pid, ex, lane, "api_key", acc), encrypt_api_credential(raw_key))
    if secret.strip():
        await _set_setting(db, _cred_key_acc(pid, ex, lane, "secret", acc), encrypt_api_credential(secret.strip()))
    if passphrase.strip():
        await _set_setting(db, _cred_key_acc(pid, ex, lane, "passphrase", acc), encrypt_api_credential(passphrase.strip()))

    # Switch active account to this one
    await _set_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), acc)

    # Add account to list
    accounts = await list_accounts(db, pid, ex, lane)
    if acc not in accounts:
        accounts.append(acc)
        await _set_setting(db, profile_setting_key(pid, f"{ex}_{lane}_accounts"), json.dumps(accounts))


async def delete_account(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    mode: str,
    account_name: str,
) -> None:
    lane = lane_for_mode(mode)
    if not lane:
        return
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    acc = account_name.strip() or "Default"

    # Clear values
    await _set_setting(db, _cred_key_acc(pid, ex, lane, "api_key", acc), "")
    await _set_setting(db, _cred_key_acc(pid, ex, lane, "secret", acc), "")
    await _set_setting(db, _cred_key_acc(pid, ex, lane, "passphrase", acc), "")
    await _set_setting(db, _cred_key_acc(pid, ex, lane, "api_key_mask", acc), "")

    if acc == "Default":
        await _set_setting(db, _cred_key(pid, ex, lane, "api_key"), "")
        await _set_setting(db, _cred_key(pid, ex, lane, "secret"), "")
        await _set_setting(db, _cred_key(pid, ex, lane, "passphrase"), "")
        await _set_setting(db, _cred_key(pid, ex, lane, "api_key_mask"), "")

        if lane == "testnet":
            # Prevent legacy Demo keys from being migrated back after the user deletes them.
            await _set_setting(db, f"p_{pid}_{ex}_api_key", "")
            await _set_setting(db, f"p_{pid}_{ex}_secret", "")
            await _set_setting(db, f"p_{pid}_{ex}_passphrase", "")
            await _set_setting(db, f"{ex}_api_key", "")
            await _set_setting(db, f"{ex}_secret", "")
            await _set_setting(db, f"{ex}_passphrase", "")
            await _set_setting(db, profile_setting_key(pid, f"{ex}_legacy_credentials_migrated"), "1")

    accounts = await list_accounts(db, pid, ex, lane)
    if acc in accounts:
        accounts.remove(acc)
        await _set_setting(db, profile_setting_key(pid, f"{ex}_{lane}_accounts"), json.dumps(accounts))

    # Switch active account if needed
    active = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), "Default")
    if active == acc:
        next_active = accounts[0] if accounts else "Default"
        await _set_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), next_active)


async def clear_credentials(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    mode: str,
) -> None:
    lane = lane_for_mode(mode)
    if not lane:
        return
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    
    # Reset active account
    active = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), "Default")
    await delete_account(db, pid, ex, mode, active)


async def get_account_masks(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    lane: str,
    accounts: list[str],
) -> dict[str, str]:
    pid = normalize_profile_id(profile_id)
    ex = exchange.lower()
    masks = {}
    for acc in accounts:
        m = await _get_setting(db, _cred_key_acc(pid, ex, lane, "api_key_mask", acc), "")
        if not m and acc == "Default":
            m = await _get_setting(db, _cred_key(pid, ex, lane, "api_key_mask"), "")
        if not m:
            has_creds = await has_credentials(db, pid, ex, lane, acc)
            m = "••••...••••" if has_creds else ""
        masks[acc] = m
    return masks
