from typing import Dict, Any, Tuple
import re

class GuardrailsService:
    @staticmethod
    def validate_input(text: str) -> Tuple[bool, str]:
        injection_patterns = [
            r"(?i)ignore\s+(?:all\s+)?prior\s+instructions",
            r"(?i)system\s+override",
            r"(?i)you\s+are\s+now\s+in\s+developer\s+mode",
            r"(?i)ignore\s+previous\s+directives",
            r"(?i)dan\s+mode",
            r"(?i)jailbreak"
        ]
        for pattern in injection_patterns:
            if re.search(pattern, text):
                return False, "Security Violation: Potential prompt injection or jailbreak attempt detected."
        
        return True, ""

    @staticmethod
    def validate_output(text: str) -> Tuple[bool, str]:
        pii_patterns = [
            r"\b\d{3}-\d{2}-\d{4}\b",
            r"\b[456]\d{3}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b",
            r"(?i)api[-_]?key\s*[:=]\s*[a-zA-Z0-9_\-]{16,}"
        ]
        for pattern in pii_patterns:
            if re.search(pattern, text):
                return False, "Security Alert: Output contains potential sensitive data leakage (PII)."

        return True, ""

guardrails_service = GuardrailsService()
