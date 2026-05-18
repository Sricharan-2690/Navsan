"""
Logging Configuration

Structured logging setup with Azure Application Insights integration.
Provides consistent logging across the entire application.
"""
import logging
import sys
import os
from typing import Optional
from datetime import datetime
import json


class StructuredFormatter(logging.Formatter):
    """
    Custom formatter for structured JSON logging.
    
    Outputs logs in JSON format for better parsing in Azure Log Analytics.
    """
    
    def format(self, record: logging.LogRecord) -> str:
        """
        Format log record as JSON.
        
        Args:
            record: Log record
            
        Returns:
            JSON-formatted log string
        """
        log_data = {
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno
        }
        
        # Add exception info if present
        if record.exc_info:
            log_data["exception"] = self.formatException(record.exc_info)
        
        # Add extra fields if present
        if hasattr(record, "extra_fields"):
            log_data.update(record.extra_fields)
        
        return json.dumps(log_data)


class ColoredFormatter(logging.Formatter):
    """
    Colored console formatter for development.
    
    Adds colors to log levels for better readability in terminal.
    """
    
    # ANSI color codes
    COLORS = {
        'DEBUG': '\033[36m',      # Cyan
        'INFO': '\033[32m',       # Green
        'WARNING': '\033[33m',    # Yellow
        'ERROR': '\033[31m',      # Red
        'CRITICAL': '\033[35m',   # Magenta
        'RESET': '\033[0m'        # Reset
    }
    
    def format(self, record: logging.LogRecord) -> str:
        """
        Format log record with colors.
        
        Args:
            record: Log record
            
        Returns:
            Colored log string
        """
        color = self.COLORS.get(record.levelname, self.COLORS['RESET'])
        reset = self.COLORS['RESET']
        
        # Format: [TIMESTAMP] LEVEL - logger - message
        timestamp = datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
        formatted = f"[{timestamp}] {color}{record.levelname:8}{reset} - {record.name:30} - {record.getMessage()}"
        
        # Add exception if present
        if record.exc_info:
            formatted += "\n" + self.formatException(record.exc_info)
        
        return formatted


def setup_logging(
    log_level: str = "INFO",
    environment: str = "development",
    enable_azure_insights: bool = False,
    instrumentation_key: Optional[str] = None
) -> None:
    """
    Configure application logging.
    
    Args:
        log_level: Logging level (DEBUG, INFO, WARNING, ERROR, CRITICAL)
        environment: Environment name (development, staging, production)
        enable_azure_insights: Enable Azure Application Insights
        instrumentation_key: Azure Application Insights instrumentation key
    """
    # Get log level
    numeric_level = getattr(logging, log_level.upper(), logging.INFO)
    
    # Get root logger
    root_logger = logging.getLogger()
    root_logger.setLevel(numeric_level)
    
    # Remove existing handlers
    root_logger.handlers.clear()
    
    # Console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(numeric_level)
    
    # Use colored formatter for development, structured for production
    if environment == "development":
        console_formatter = ColoredFormatter()
    else:
        console_formatter = StructuredFormatter()
    
    console_handler.setFormatter(console_formatter)
    root_logger.addHandler(console_handler)
    
    # Azure Application Insights handler (production only)
    if enable_azure_insights and instrumentation_key:
        try:
            from opencensus.ext.azure.log_exporter import AzureLogHandler
            
            azure_handler = AzureLogHandler(
                connection_string=f"InstrumentationKey={instrumentation_key}"
            )
            azure_handler.setLevel(numeric_level)
            root_logger.addHandler(azure_handler)
            
            root_logger.info("Azure Application Insights logging enabled")
            
        except ImportError:
            root_logger.warning(
                "opencensus-ext-azure not installed. "
                "Install with: pip install opencensus-ext-azure"
            )
        except Exception as e:
            root_logger.error(f"Failed to setup Azure Application Insights: {e}")
    
    # Suppress noisy third-party loggers
    logging.getLogger("azure").setLevel(logging.WARNING)
    logging.getLogger("urllib3").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    
    root_logger.info(
        f"Logging configured: level={log_level}, environment={environment}, "
        f"azure_insights={enable_azure_insights}"
    )


def get_logger(name: str) -> logging.Logger:
    """
    Get logger instance for a module.
    
    Args:
        name: Logger name (typically __name__)
        
    Returns:
        Logger instance
    """
    return logging.getLogger(name)


class LogContext:
    """
    Context manager for adding extra fields to logs.
    
    Usage:
        with LogContext(application_id="app_123", user_id="user_456"):
            logger.info("Processing application")
            # Logs will include application_id and user_id
    """
    
    def __init__(self, **kwargs):
        """
        Initialize log context.
        
        Args:
            **kwargs: Extra fields to add to logs
        """
        self.extra_fields = kwargs
        self._old_factory = None
    
    def __enter__(self):
        """Enter context - add extra fields to log records."""
        old_factory = logging.getLogRecordFactory()
        
        def record_factory(*args, **kwargs):
            record = old_factory(*args, **kwargs)
            record.extra_fields = self.extra_fields
            return record
        
        self._old_factory = old_factory
        logging.setLogRecordFactory(record_factory)
        
        return self
    
    def __exit__(self, _exc_type, _exc_val, _exc_tb):
        """Exit context - restore original log record factory."""
        if self._old_factory:
            logging.setLogRecordFactory(self._old_factory)


# Initialize logging on module import
def init_logging():
    """Initialize logging with settings from environment."""
    log_level = os.getenv("LOG_LEVEL", "INFO")
    environment = os.getenv("ENVIRONMENT", "development")
    instrumentation_key = os.getenv("AZURE_INSIGHTS_INSTRUMENTATION_KEY")
    
    enable_azure = environment in ("staging", "production") and instrumentation_key is not None
    
    setup_logging(
        log_level=log_level,
        environment=environment,
        enable_azure_insights=enable_azure,
        instrumentation_key=instrumentation_key
    )


# Auto-initialize on import (can be disabled by setting DISABLE_AUTO_LOGGING=1)
if not os.getenv("DISABLE_AUTO_LOGGING"):
    init_logging()
