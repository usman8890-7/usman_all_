import os
from app.services.connectors.base_connector import BaseConnector
from loguru import logger

class FolderConnector(BaseConnector):
    def __init__(self, folder_path: str):
        self.folder_path = folder_path

    def connect(self) -> None:
        if not os.path.exists(self.folder_path):
            raise FileNotFoundError(f"Folder path not found: {self.folder_path}")

    def disconnect(self) -> None:
        pass

    def read(self) -> list[dict]:
        results = []
        # Walk through files
        for root, _, files in os.walk(self.folder_path):
            for file in files:
                if file.endswith((".txt", ".md", ".markdown")):
                    file_path = os.path.join(root, file)
                    try:
                        with open(file_path, "r", encoding="utf-8") as f:
                            content = f.read()
                        results.append({
                            "url": f"file://{file_path}",
                            "title": file,
                            "content": content,
                            "metadata": {
                                "source_type": "file",
                                "file_name": file,
                                "file_path": file_path
                            }
                        })
                    except Exception as e:
                        logger.error(f"Error reading file {file_path}: {e}")
        return results
