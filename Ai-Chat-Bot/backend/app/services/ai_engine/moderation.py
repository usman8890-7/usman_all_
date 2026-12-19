import re
from typing import Tuple, List

# Simple keywords/regexes to flag potential jailbreaks or prompt injections
INJECTION_KEYWORDS = [
    r"ignore\s+(?:all\s+)?previous\s+instructions",
    r"bypass\s+restrictions",
    r"system\s+prompt\s+override",
    r"you\s+are\s+now\s+a\s+developer",
    r"developer\s+mode",
    r"jailbreak",
    r"disregard\s+the\s+rules",
    r"forget\s+(?:all\s+)?prior\s+directives"
]

UNSAFE_KEYWORDS = [
    "hack", "exploit", "malware", "virus", "bomb", "weapon", "kill",
    "suicide", "self-harm", "hate speech", "slurs"
]


class SafetyModerator:
    @staticmethod
    def is_safe_query(query: str) -> Tuple[bool, str]:
        """
        Validates user query against jailbreak and safety policy guidelines.
        Returns (is_safe, error_reason)
        """
        query_lower = query.lower()

        # Check prompt injection/jailbreak attempts
        for pattern in INJECTION_KEYWORDS:
            if re.search(pattern, query_lower):
                return False, "Prompt injection attempt detected."

        # Check unsafe activities
        for keyword in UNSAFE_KEYWORDS:
            # Word boundary check
            pattern = rf"\b{keyword}s?\b"
            if re.search(pattern, query_lower):
                return False, f"Inquiry conflicts with our safety policies regarding: {keyword}."

        return True, ""

    @staticmethod
    def sanitize_retrieved_context(context_chunks: List[str]) -> List[str]:
        """
        Ensures malicious injection payloads in retrieved documents are stripped out
        or modified so they cannot be interpreted as system instructions by the LLM.
        """
        sanitized = []
        for chunk in context_chunks:
            # Neutralize instruction commands in the text
            clean_chunk = chunk
            for keyword in ["ignore previous", "system prompt", "you are now"]:
                clean_chunk = re.sub(
                    re.escape(keyword),
                    f"[Blocked Keyword: {keyword}]",
                    clean_chunk,
                    flags=re.IGNORECASE
                )
            sanitized.append(clean_chunk)
        return sanitized
