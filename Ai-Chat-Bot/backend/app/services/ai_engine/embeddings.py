import httpx
from typing import List
from abc import ABC, abstractmethod
from loguru import logger
from app.core.config import settings


class BaseEmbeddingProvider(ABC):
    @abstractmethod
    def embed_query(self, text: str) -> List[float]:
        pass

    @abstractmethod
    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        pass


class OllamaEmbeddingProvider(BaseEmbeddingProvider):
    def __init__(self, model_name: str = "nomic-embed-text", base_url: str = "http://localhost:11434"):
        self.model_name = model_name
        self.base_url = base_url

    def embed_query(self, text: str) -> List[float]:
        return self._call_ollama(text)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        # Batching or sequential queries
        return [self._call_ollama(t) for t in texts]

    def _call_ollama(self, text: str) -> List[float]:
        try:
            # Try new Ollama /api/embed endpoint first
            with httpx.Client(timeout=httpx.Timeout(120.0, read=None)) as client:
                resp = client.post(
                    f"{self.base_url}/api/embed",
                    json={"model": self.model_name, "input": text}
                )
                if resp.status_code == 200:
                    data = resp.json()
                    # Response could be {"embeddings": [[...]]} or {"embedding": [...]}
                    if "embeddings" in data and len(data["embeddings"]) > 0:
                        return data["embeddings"][0]
                    elif "embedding" in data:
                        return data["embedding"]

                # Fallback to legacy /api/embeddings endpoint
                resp = client.post(
                    f"{self.base_url}/api/embeddings",
                    json={"model": self.model_name, "prompt": text}
                )
                if resp.status_code == 200:
                    return resp.json()["embedding"]
        except Exception as e:
            logger.warning(f"Ollama embedding call failed: {e}. Falling back to random/dummy vector.")

        # Return a dummy vector of the expected dimension if Ollama is unreachable/fails
        dim = 384
        if "nomic" in self.model_name.lower():
            dim = 768
        elif "llama" in self.model_name.lower():
            dim = 4096
        return [0.1] * dim


class SentenceTransformerEmbeddingProvider(BaseEmbeddingProvider):
    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        self.model_name = model_name
        self.model = None
        try:
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer(model_name)
        except ImportError:
            logger.warning("sentence-transformers package not installed. Embedding will fall back to Ollama or dummy.")

    def embed_query(self, text: str) -> List[float]:
        if self.model:
            return self.model.encode(text).tolist()
        # Fallback to Ollama
        return OllamaEmbeddingProvider().embed_query(text)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if self.model:
            return self.model.encode(texts).tolist()
        # Fallback to Ollama
        return OllamaEmbeddingProvider().embed_documents(texts)


def get_embedding_provider(provider_type: str = "ollama", model_name: str = "nomic-embed-text") -> BaseEmbeddingProvider:
    if provider_type == "sentence_transformers":
        return SentenceTransformerEmbeddingProvider(model_name)
    return OllamaEmbeddingProvider(model_name)
