import numpy as np
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from loguru import logger

from app.models.models import Document, DocumentChunk
from app.services.ai_engine.vectorstore import vector_store
from app.services.ai_engine.embeddings import get_embedding_provider


class RetrieverService:
    def __init__(self):
        self.embedding_provider = get_embedding_provider()

    def retrieve(
        self,
        db: Session,
        query: str,
        organization_id: str,
        workspace_id: Optional[str] = None,
        *,
        search_type: str = "hybrid",  # semantic, keyword, hybrid
        top_k: int = 5,
        similarity_threshold: float = 0.4,
        use_mmr: bool = False,
        lambda_param: float = 0.5,
        metadata_filters: Optional[Dict[str, Any]] = None
    ) -> List[Dict[str, Any]]:
        """
        Main entry point for retrieving document chunks using Semantic, Keyword, or Hybrid search.
        """
        logger.info(f"Retrieving chunks for query: '{query}' [Type: {search_type}, Org: {organization_id}]")

        semantic_results = []
        keyword_results = []

        # 1. Semantic Search
        if search_type in ["semantic", "hybrid"]:
            semantic_results = vector_store.similarity_search(
                organization_id=organization_id,
                query=query,
                embedding_provider=self.embedding_provider,
                top_k=top_k * 2,  # retrieve more to allow filtering and hybrid merger
                similarity_threshold=similarity_threshold,
                workspace_id=workspace_id
            )

        # 2. Keyword Search
        if search_type in ["keyword", "hybrid"]:
            keyword_results = self._keyword_search(
                db=db,
                query=query,
                organization_id=organization_id,
                workspace_id=workspace_id,
                top_k=top_k * 2
            )

        # 3. Combine / Rerank (Hybrid Merge)
        combined_results = []
        if search_type == "hybrid":
            combined_results = self._hybrid_merge(semantic_results, keyword_results, top_k=top_k * 2)
        elif search_type == "semantic":
            combined_results = semantic_results
        else:
            combined_results = keyword_results

        # 4. Apply Metadata Filters
        if metadata_filters:
            combined_results = self._apply_filters(combined_results, metadata_filters)

        # 5. Apply MMR (Maximal Marginal Relevance) if selected
        if use_mmr and len(combined_results) > 1:
            combined_results = self._apply_mmr(
                query=query,
                candidates=combined_results,
                top_k=top_k,
                lambda_param=lambda_param
            )
        else:
            combined_results = combined_results[:top_k]

        return combined_results

    def _keyword_search(
        self,
        db: Session,
        query: str,
        organization_id: str,
        workspace_id: Optional[str] = None,
        top_k: int = 10
    ) -> List[Dict[str, Any]]:
        """
        Database-backed keyword search using SQL ILIKE queries on chunk content.
        """
        try:
            org_uuid = UUID(organization_id)
            query_stmt = db.query(DocumentChunk).join(Document).filter(
                Document.organization_id == org_uuid
            )

            if workspace_id:
                query_stmt = query_stmt.filter(Document.workspace_id == UUID(workspace_id))

            # Match words using ILIKE
            words = [w for w in query.split() if len(w) > 2]
            if words:
                filters = [DocumentChunk.content.ilike(f"%{w}%") for w in words]
                from sqlalchemy import or_
                query_stmt = query_stmt.filter(or_(*filters))
            else:
                query_stmt = query_stmt.filter(DocumentChunk.content.ilike(f"%{query}%"))

            chunks = query_stmt.limit(top_k).all()
            
            results = []
            for chunk in chunks:
                results.append({
                    "score": 0.5,  # Mock score for keyword match
                    "chunk_id": str(chunk.id),
                    "document_id": str(chunk.document_id),
                    "article_id": None,
                    "content": chunk.content,
                    "page_number": chunk.page_number,
                    "section": chunk.section,
                    "heading": chunk.heading,
                    "workspace_id": str(chunk.document.workspace_id) if chunk.document.workspace_id else None
                })
            return results
        except Exception as e:
            logger.error(f"Keyword search failed: {e}")
            return []

    def _hybrid_merge(
        self,
        semantic: List[Dict[str, Any]],
        keyword: List[Dict[str, Any]],
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Merges semantic and keyword results using a simplified reciprocal rank fusion or score-based combination.
        """
        merged = {}
        
        # Add semantic
        for rank, item in enumerate(semantic):
            cid = item["chunk_id"]
            merged[cid] = {
                "item": item,
                "semantic_rank": rank,
                "keyword_rank": 999
            }

        # Add keyword
        for rank, item in enumerate(keyword):
            cid = item["chunk_id"]
            if cid in merged:
                merged[cid]["keyword_rank"] = rank
            else:
                merged[cid] = {
                    "item": item,
                    "semantic_rank": 999,
                    "keyword_rank": rank
                }

        # Calculate combined score: 1 / (rank + 60)
        scored_items = []
        for cid, info in merged.items():
            rrf_score = (1.0 / (info["semantic_rank"] + 60)) + (1.0 / (info["keyword_rank"] + 60))
            # Adjust overall confidence score
            info["item"]["score"] = max(info["item"].get("score", 0.0), float(rrf_score * 30))
            scored_items.append((rrf_score, info["item"]))

        # Sort by RRF score descending
        scored_items.sort(key=lambda x: x[0], reverse=True)
        return [item for _, item in scored_items[:top_k]]

    def _apply_filters(self, candidates: List[Dict[str, Any]], filters: Dict[str, Any]) -> List[Dict[str, Any]]:
        filtered = []
        for item in candidates:
            match = True
            for k, v in filters.items():
                if item.get(k) != v:
                    match = False
                    break
            if match:
                filtered.append(item)
        return filtered

    def _apply_mmr(
        self,
        query: str,
        candidates: List[Dict[str, Any]],
        top_k: int = 5,
        lambda_param: float = 0.5
    ) -> List[Dict[str, Any]]:
        """
        Maximal Marginal Relevance algorithm to select diverse documents.
        """
        try:
            # 1. Embed query and candidates
            q_emb = np.array(self.embedding_provider.embed_query(query))
            texts = [c["content"] for c in candidates]
            c_embs = [np.array(e) for e in self.embedding_provider.embed_documents(texts)]
            
            selected_indices = []
            remaining_indices = list(range(len(candidates)))
            
            # Select first document based on query similarity
            first_idx = int(np.argmax([np.dot(q_emb, c) / (np.linalg.norm(q_emb) * np.linalg.norm(c) + 1e-9) for c in c_embs]))
            selected_indices.append(first_idx)
            remaining_indices.remove(first_idx)
            
            while len(selected_indices) < min(top_k, len(candidates)):
                best_mmr = -1.0
                best_idx = -1
                
                for idx in remaining_indices:
                    # Similarity to query
                    sim_q = np.dot(q_emb, c_embs[idx]) / (np.linalg.norm(q_emb) * np.linalg.norm(c_embs[idx]) + 1e-9)
                    
                    # Max similarity to already selected documents
                    max_sim_selected = max([
                        np.dot(c_embs[idx], c_embs[sel]) / (np.linalg.norm(c_embs[idx]) * np.linalg.norm(c_embs[sel]) + 1e-9)
                        for sel in selected_indices
                    ])
                    
                    mmr_score = lambda_param * sim_q - (1.0 - lambda_param) * max_sim_selected
                    if mmr_score > best_mmr:
                        best_mmr = mmr_score
                        best_idx = idx
                        
                if best_idx == -1:
                    break
                    
                selected_indices.append(best_idx)
                remaining_indices.remove(best_idx)
                
            return [candidates[i] for i in selected_indices]
        except Exception as e:
            logger.error(f"MMR filtering failed: {e}. Returning candidate list.")
            return candidates[:top_k]


retriever_service = RetrieverService()
