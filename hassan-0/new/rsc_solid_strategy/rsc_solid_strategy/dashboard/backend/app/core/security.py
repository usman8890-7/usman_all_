"""
Cryptographic module for transparently encrypting/decrypting exchange API credentials.
Uses AES-128 (Fernet) secure encryption.
"""
from __future__ import annotations

import base64
import hashlib
import logging
from cryptography.fernet import Fernet, InvalidToken
from app.config import settings

logger = logging.getLogger(__name__)

# Derive a cryptographically secure 32-byte base64-encoded key from settings.SECRET_KEY
try:
    _key_material = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    CIPHER_KEY = base64.urlsafe_b64encode(_key_material)
    cipher = Fernet(CIPHER_KEY)
except Exception as e:
    logger.critical("Failed to initialize security cipher: %s", e)
    cipher = None


def encrypt_api_credential(plain_text: str) -> str:
    """Encrypt a sensitive string credential."""
    if not plain_text or not plain_text.strip():
        return ""
    if cipher is None:
        raise RuntimeError("Cryptographic cipher not initialized.")
    encrypted_bytes = cipher.encrypt(plain_text.strip().encode("utf-8"))
    return encrypted_bytes.decode("utf-8")


def decrypt_api_credential(encrypted_text: str, *, log_failure: bool = True) -> str:
    """Decrypt an encrypted credential string back to plaintext."""
    if not encrypted_text or not encrypted_text.strip():
        return ""
    if cipher is None:
        raise RuntimeError("Cryptographic cipher not initialized.")
    token = encrypted_text.strip()
    try:
        decrypted_bytes = cipher.decrypt(token.encode("utf-8"))
        return decrypted_bytes.decode("utf-8")
    except InvalidToken:
        if token.startswith("gAAAA"):
            if log_failure:
                logger.warning("Stored API credential cannot be decrypted with the current SECRET_KEY.")
            return ""
        return token
    except Exception as e:
        if log_failure:
            logger.warning("Decryption failed (key mismatch or corrupt data): %s", e)
        return ""
