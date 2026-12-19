from abc import ABC, abstractmethod
from typing import List, Dict, Any

class BaseConnector(ABC):
    @abstractmethod
    def connect(self) -> None:
        pass

    @abstractmethod
    def disconnect(self) -> None:
        pass

    @abstractmethod
    def read(self) -> List[Dict[str, Any]]:
        """
        Reads and extracts documents/pages from the external data source.
        Returns:
            List of documents, where each document has:
            - 'url' or unique path identifier
            - 'title'
            - 'content' (raw text or parsed markdown/body)
            - 'metadata' (dict)
        """
        pass
