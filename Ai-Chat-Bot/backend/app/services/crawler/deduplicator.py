import hashlib

class Deduplicator:
    @staticmethod
    def compute_checksum(content: str) -> str:
        """
        Generates a SHA-256 hash of the cleaned text content.
        Useful for comparing document duplicates or change detection.
        """
        if not content:
            return ""
        # Normalize whitespace to avoid different hashes for identical content with different formatting
        normalized = "".join(content.split())
        return hashlib.sha256(normalized.encode("utf-8")).hexdigest()

    @staticmethod
    def is_duplicate(checksum_a: str, checksum_b: str) -> bool:
        return checksum_a == checksum_b
