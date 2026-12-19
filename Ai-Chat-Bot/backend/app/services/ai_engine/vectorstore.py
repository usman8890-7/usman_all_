import os
import json
import numpy as np
from typing import List, Dict, Any, Optional
from abc import ABC, abstractmethod
from loguru import logger
from app.core.config import settings
from app.services.ai_engine.embeddings import BaseEmbeddingProvider


class BaseVectorStore(ABC):
    @abstractmethod
    def add_chunks(self, organization_id: str, chunks: List[Dict[str, Any]], embedding_provider: BaseEmbeddingProvider) -> None:
        pass

    @abstractmethod
    def similarity_search(
        self,
        organization_id: str,
        query: str,
        embedding_provider: BaseEmbeddingProvider,
        *,
        top_k: int = 5,
        similarity_threshold: float = 0.4,
        workspace_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        pass

    @abstractmethod
    def delete_document_chunks(self, organization_id: str, document_id: str) -> None:
        pass

    @abstractmethod
    def delete_article_chunks(self, organization_id: str, article_id: str) -> None:
        pass


class LocalFileVectorStore(BaseVectorStore):
    """
    Lightweight, high-performance file-backed vector store using NumPy for Cosine Similarity.
    Ensures strict organization-level data isolation by keeping a separate index file per tenant.
    """
    def _get_index_path(self, organization_id: str) -> str:
        org_dir = os.path.join(settings.UPLOAD_DIR, str(organization_id))
        os.makedirs(org_dir, exist_ok=True)
        return os.path.join(org_dir, "vector_index.json")

    def _load_index(self, organization_id: str) -> List[Dict[str, Any]]:
        path = self._get_index_path(organization_id)
        if not os.path.exists(path):
            return []
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error loading vector index for org {organization_id}: {e}")
            return []

    def _save_index(self, organization_id: str, data: List[Dict[str, Any]]) -> None:
        path = self._get_index_path(organization_id)
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
        except Exception as e:
            logger.error(f"Error saving vector index for org {organization_id}: {e}")

    def add_chunks(self, organization_id: str, chunks: List[Dict[str, Any]], embedding_provider: BaseEmbeddingProvider) -> None:
        if not chunks:
            return

        # Load existing index
        index_data = self._load_index(organization_id)
        
        # Generate embeddings
        texts = [c["content"] for c in chunks]
        embeddings = embedding_provider.embed_documents(texts)

        for chunk, emb in zip(chunks, embeddings):
            record = {
                "chunk_id": str(chunk.get("id")),
                "document_id": str(chunk.get("document_id")) if chunk.get("document_id") else None,
                "article_id": str(chunk.get("article_id")) if chunk.get("article_id") else None,
                "content": chunk.get("content"),
                "page_number": chunk.get("page_number"),
                "section": chunk.get("section"),
                "heading": chunk.get("heading"),
                "workspace_id": str(chunk.get("workspace_id")) if chunk.get("workspace_id") else None,
                "embedding": emb
            }
            # Remove any existing copy of this chunk_id
            index_data = [item for item in index_data if item["chunk_id"] != record["chunk_id"]]
            index_data.append(record)

        self._save_index(organization_id, index_data)
        logger.info(f"Indexed {len(chunks)} chunks for organization {organization_id}")

    def similarity_search(
        self,
        organization_id: str,
        query: str,
        embedding_provider: BaseEmbeddingProvider,
        *,
        top_k: int = 5,
        similarity_threshold: float = 0.4,
        workspace_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        index_data = self._load_index(organization_id)
        if not index_data:
            return []

        # Filter by workspace if provided
        if workspace_id:
            w_id_str = str(workspace_id)
            index_data = [item for item in index_data if item.get("workspace_id") == w_id_str]

        if not index_data:
            return []

        # Embed query
        query_vector = np.array(embedding_provider.embed_query(query))
        
        # Compute cosine similarity
        results = []
        for item in index_data:
            emb = np.array(item["embedding"])
            if query_vector.shape != emb.shape:
                continue
            # Cosine similarity formula: dot(A, B) / (norm(A) * norm(B))
            norm_q = np.linalg.norm(query_vector)
            norm_e = np.linalg.norm(emb)
            if norm_q == 0 or norm_e == 0:
                score = 0.0
            else:
                score = float(np.dot(query_vector, emb) / (norm_q * norm_e))

            if score >= similarity_threshold:
                results.append((score, item))

        # Sort by score descending
        results.sort(key=lambda x: x[0], reverse=True)
        top_results = results[:top_k]

        formatted_results = []
        for score, item in top_results:
            formatted_results.append({
                "score": score,
                "chunk_id": item["chunk_id"],
                "document_id": item["document_id"],
                "article_id": item.get("article_id"),
                "content": item["content"],
                "page_number": item["page_number"],
                "section": item["section"],
                "heading": item["heading"],
                "workspace_id": item.get("workspace_id")
            })

        return formatted_results

    def delete_document_chunks(self, organization_id: str, document_id: str) -> None:
        index_data = self._load_index(organization_id)
        if not index_data:
            return
        doc_id_str = str(document_id)
        filtered_index = [item for item in index_data if item.get("document_id") != doc_id_str]
        
        if len(filtered_index) != len(index_data):
            self._save_index(organization_id, filtered_index)
            logger.info(f"Deleted chunks for document {document_id} from org {organization_id} index")

    def delete_article_chunks(self, organization_id: str, article_id: str) -> None:
        index_data = self._load_index(organization_id)
        if not index_data:
            return
        art_id_str = str(article_id)
        filtered_index = [item for item in index_data if item.get("article_id") != art_id_str]
        
        if len(filtered_index) != len(index_data):
            self._save_index(organization_id, filtered_index)
            logger.info(f"Deleted chunks for article {article_id} from org {organization_id} index")


# Default global instance
vector_store = LocalFileVectorStore()
