import httpx
import json
from typing import List, Dict, Any, Generator, AsyncGenerator
from loguru import logger


class BaseLLMProvider:
    def generate(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    async def generate_stream(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> AsyncGenerator[str, None]:
        raise NotImplementedError


class OllamaLLMProvider(BaseLLMProvider):
    def __init__(self, base_url: str = "http://localhost:11434"):
        self.base_url = base_url

    def _resolve_model(self, model: str) -> str:
        if not model:
            return "qwen2.5-coder:1.5b"
        model_lower = model.lower()
        # Fallback llama3.1 and 3b models to 1.5b for CPU speed/performance
        if "llama" in model_lower or "3b" in model_lower:
            return "qwen2.5-coder:1.5b"
        # Map non-local/cloud names to default local model
        if any(name in model_lower for name in ["gpt", "claude", "gemini", "opus", "sonnet", "flash"]):
            return "qwen2.5-coder:1.5b"
        return model

    def generate(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> Dict[str, Any]:
        model = self._resolve_model(settings.get("model", "qwen2.5-coder:1.5b"))
        payload = {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": settings.get("temperature", 0.7),
                "top_p": settings.get("top_p", 0.9),
                "top_k": settings.get("top_k", 40),
                "num_predict": settings.get("max_tokens", 1024),
                "num_ctx": settings.get("context_window", 4096)
            }
        }
        try:
            with httpx.Client(timeout=httpx.Timeout(300.0, read=None)) as client:
                resp = client.post(f"{self.base_url}/api/chat", json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    # Calculate/mock tokens
                    prompt_tokens = data.get("prompt_eval_count", 0) or len(json.dumps(messages)) // 4
                    completion_tokens = data.get("eval_count", 0) or len(data.get("message", {}).get("content", "")) // 4
                    return {
                        "content": data["message"]["content"],
                        "prompt_tokens": prompt_tokens,
                        "completion_tokens": completion_tokens,
                        "total_tokens": prompt_tokens + completion_tokens
                    }
        except Exception as e:
            logger.error(f"Ollama generate failed: {e}")

        # Fallback response
        return {
            "content": f"[Local Fallback Response] Ollama was unreachable, but I received your message. Settings used: {settings}",
            "prompt_tokens": 10,
            "completion_tokens": 20,
            "total_tokens": 30
        }

    async def generate_stream(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> AsyncGenerator[str, None]:
        model = self._resolve_model(settings.get("model", "qwen2.5-coder:1.5b"))
        payload = {
            "model": model,
            "messages": messages,
            "stream": True,
            "options": {
                "temperature": settings.get("temperature", 0.7),
                "top_p": settings.get("top_p", 0.9),
                "top_k": settings.get("top_k", 40),
                "num_predict": settings.get("max_tokens", 1024),
                "num_ctx": settings.get("context_window", 4096)
            }
        }
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(300.0, read=None)) as client:
                async with client.stream("POST", f"{self.base_url}/api/chat", json=payload) as response:
                    if response.status_code == 200:
                        async for line in response.aiter_lines():
                            if not line.strip():
                                continue
                            data = json.loads(line)
                            # Yield token
                            token = data.get("message", {}).get("content", "")
                            if token:
                                yield token
                            if data.get("done", False):
                                break
                    else:
                        yield f"Error: Ollama stream returned HTTP {response.status_code}"
        except Exception as e:
            err_name = type(e).__name__
            err_msg = str(e)
            if any(name in err_name for name in ["Cancelled", "ClosedResource", "ConnectionClosed"]):
                logger.info(f"Ollama stream cancelled or closed gracefully: {err_name}")
            else:
                logger.error(f"Ollama stream failed ({err_name}): {err_msg}")
                yield f"Error: Ollama connection lost. Details: {err_msg}"


class OpenAIArchitectureOnlyProvider(BaseLLMProvider):
    """Placeholder architecture class for OpenAI"""
    def generate(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "content": "OpenAI Provider: Not configured/licensed for local workspace.",
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "total_tokens": 0
        }

    async def generate_stream(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> AsyncGenerator[str, None]:
        yield "OpenAI Provider: Stream not active."


class AnthropicArchitectureOnlyProvider(BaseLLMProvider):
    """Placeholder architecture class for Anthropic"""
    def generate(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "content": "Anthropic Provider: Not configured/licensed for local workspace.",
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "total_tokens": 0
        }

    async def generate_stream(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> AsyncGenerator[str, None]:
        yield "Anthropic Provider: Stream not active."


class GeminiArchitectureOnlyProvider(BaseLLMProvider):
    """Placeholder architecture class for Google Gemini"""
    def generate(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "content": "Google Gemini Provider: Not configured/licensed for local workspace.",
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "total_tokens": 0
        }

    async def generate_stream(self, messages: List[Dict[str, str]], settings: Dict[str, Any]) -> AsyncGenerator[str, None]:
        yield "Gemini Provider: Stream not active."


def get_llm_provider(provider_name: str = "ollama") -> BaseLLMProvider:
    if provider_name == "openai":
        return OpenAIArchitectureOnlyProvider()
    elif provider_name == "anthropic":
        return AnthropicArchitectureOnlyProvider()
    elif provider_name == "gemini":
        return GeminiArchitectureOnlyProvider()
    return OllamaLLMProvider()
