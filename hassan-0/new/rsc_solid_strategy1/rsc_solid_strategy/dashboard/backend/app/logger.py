# app/logger.py
import sys
import logging
from loguru import logger
import os

LOG_FORMAT = "{time:YYYY-MM-DD HH:mm:ss.SSS} | {level: <8} | {name}:{function}:{line} - {message}"

def setup_logging() -> None:
    """Configure loguru to intercept standard logging and output structured logs."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure:
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass

    # Remove default handlers for root logger
    logging.root.handlers = []
    
    # Check if JSON logging is requested
    json_mode = os.getenv("LOG_JSON", "1") == "1"
    
    logger.remove()  # Remove standard loguru handler
    
    # 1. Stdout Handler
    if json_mode:
        logger.add(sys.stdout, serialize=True, level="INFO")
    else:
        logger.add(sys.stdout, format=LOG_FORMAT, colorize=True, level="INFO")
        
    # 2. File rotation logging
    log_dir = "logs"
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "app.log")
    
    if json_mode:
        logger.add(log_file, rotation="10 MB", retention="7 days", serialize=True, level="INFO")
    else:
        logger.add(log_file, rotation="10 MB", retention="7 days", format=LOG_FORMAT, level="INFO")

    # Intercept standard logging messages
    class InterceptHandler(logging.Handler):
        def emit(self, record):
            try:
                level = logger.level(record.levelname).name
            except ValueError:
                level = record.levelno

            frame, depth = logging.currentframe(), 2
            while frame and frame.f_code.co_filename == logging.__file__:
                frame = frame.f_back
                depth += 1

            logger.opt(depth=depth, exception=record.exc_info).log(level, record.getMessage())

    # Set InterceptHandler on root logger
    logging.basicConfig(handlers=[InterceptHandler()], level=0, force=True)
    
    # Redirect common server logs to loguru
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access", "fastapi", "sqlalchemy"):
        _logger = logging.getLogger(name)
        _logger.handlers = [InterceptHandler()]
        _logger.propagate = False

    logger.info("Structured logging via loguru initialized successfully")
