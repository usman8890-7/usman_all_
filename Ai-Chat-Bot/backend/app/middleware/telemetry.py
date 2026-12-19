import uuid
import time
import json
import logging
from contextvars import ContextVar
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from loguru import logger

# Context variable for holding correlation ID across asynchronous tasks
correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="")

# Configure loguru for structured JSON logging in production
def configure_json_logging():
    logger.remove()
    # Console JSON output format
    def serialize(record):
        subset = {
            "timestamp": record["time"].strftime("%Y-%m-%dT%H:%M:%SZ"),
            "level": record["level"].name,
            "message": record["message"],
            "module": record["name"],
            "function": record["function"],
            "line": record["line"],
            "correlation_id": record["extra"].get("correlation_id", correlation_id_ctx.get())
        }
        return json.dumps(subset) + "\n"

    logger.add(lambda msg: print(serialize(msg.record), end=""), level="INFO")

class TelemetryMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        # Extract or generate correlation ID
        correlation_id = request.headers.get("X-Correlation-ID") or request.headers.get("X-Request-ID") or str(uuid.uuid4())
        token = correlation_id_ctx.set(correlation_id)
        
        start_time = time.time()
        
        # Attach correlation ID to loguru extra context
        with logger.contextualize(correlation_id=correlation_id):
            logger.info(f"Telemetry Log: Inbound {request.method} {request.url.path}")
            
            try:
                response = await call_next(request)
                duration = time.time() - start_time
                response.headers["X-Correlation-ID"] = correlation_id
                
                logger.info(
                    f"Telemetry Log: Outbound {request.method} {request.url.path} "
                    f"- Status: {response.status_code} - Duration: {duration:.4f}s"
                )
                return response
            except Exception as e:
                duration = time.time() - start_time
                logger.error(
                    f"Telemetry Log: Failed {request.method} {request.url.path} "
                    f"- Exception: {str(e)} - Duration: {duration:.4f}s"
                )
                raise e
            finally:
                correlation_id_ctx.reset(token)
