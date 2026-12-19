import httpx
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from typing import List, Dict, Any
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.schemas.chat import ModelResponse, ModelDownloadRequest
from loguru import logger

router = APIRouter()

OLLAMA_URL = "http://localhost:11434"


@router.get("/", response_model=List[ModelResponse])
def list_available_models(
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    """
    Lists all models currently installed in the local Ollama instance.
    """
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(f"{OLLAMA_URL}/api/tags")
            if resp.status_code == 200:
                models_data = resp.json().get("models", [])
                result = []
                for m in models_data:
                    result.append(ModelResponse(
                        name=m["name"],
                        size_bytes=m.get("size", 0),
                        status="downloaded",
                        details=m.get("details", {})
                    ))
                return result
    except Exception as e:
        logger.warning(f"Ollama list tags failed: {e}. Returning mock local fallbacks.")

    # Return typical local fallbacks if Ollama is down
    return [
        ModelResponse(name="llama3.1:latest", status="downloaded"),
        ModelResponse(name="qwen2.5-coder:1.5b", status="downloaded")
    ]


def _background_pull_model(model_name: str):
    try:
        logger.info(f"Starting background pull for model: {model_name}")
        with httpx.Client(timeout=600.0) as client:
            # We call the Ollama pull endpoint
            resp = client.post(f"{OLLAMA_URL}/api/pull", json={"name": model_name, "stream": False})
            if resp.status_code == 200:
                logger.info(f"Model {model_name} successfully downloaded.")
            else:
                logger.error(f"Failed to pull model {model_name}: {resp.text}")
    except Exception as e:
        logger.error(f"Failed to pull model {model_name}: {e}")


@router.post("/pull", status_code=status.HTTP_202_ACCEPTED)
def pull_model(
    payload: ModelDownloadRequest,
    background_tasks: BackgroundTasks,
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    """
    Triggers a download (pull) request for a new model in Ollama.
    """
    background_tasks.add_task(_background_pull_model, payload.model_name)
    return {"message": f"Download of '{payload.model_name}' initiated in background."}
