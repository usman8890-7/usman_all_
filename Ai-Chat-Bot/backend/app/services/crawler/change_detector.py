from typing import Dict, Set, Tuple

class ChangeDetector:
    @staticmethod
    def detect_changes(
        old_pages_map: Dict[str, str],  # URL -> Checksum
        new_pages_map: Dict[str, str]   # URL -> Checksum
    ) -> Tuple[Set[str], Set[str], Set[str]]:
        """
        Compares old pages map against new pages map.
        Returns:
            added_urls: Set of URLs that are only in new_pages_map
            updated_urls: Set of URLs that are in both but have different checksums
            deleted_urls: Set of URLs that are only in old_pages_map
        """
        old_urls = set(old_pages_map.keys())
        new_urls = set(new_pages_map.keys())

        added_urls = new_urls - old_urls
        deleted_urls = old_urls - new_urls

        updated_urls = set()
        common_urls = old_urls & new_urls
        for url in common_urls:
            if old_pages_map[url] != new_pages_map[url]:
                updated_urls.add(url)

        return added_urls, updated_urls, deleted_urls
