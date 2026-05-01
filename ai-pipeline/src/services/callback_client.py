"""
Callback Client for AI Pipeline

Handles HTTP callbacks to the API service when processing is complete.
Implements the BullMQ bridge pattern callback mechanism.
"""
import asyncio
import logging
from typing import Dict, Any, Optional
import httpx
import json
from datetime import datetime

from ..config.settings import settings

logger = logging.getLogger(__name__)


class PermanentCallbackError(Exception):
    """
    Exception for permanent callback errors that should not be retried.
    
    Examples:
    - 400 Bad Request (malformed payload)
    - 401 Unauthorized (wrong secret)
    - 404 Not Found (wrong endpoint)
    - 409 Conflict (duplicate key)
    - 500 with duplicate key constraint violation
    """
    pass


class CallbackClient:
    """
    HTTP client for sending callbacks to the API service.
    
    Sends processing results back to /api/v1/internal/callback
    with shared secret authentication.
    """
    
    def __init__(self):
        self.callback_url = settings.callback_url
        self.shared_secret = settings.callback_shared_secret
        self.timeout = 30.0
        self.max_retries = 3
        self.retry_delay = 2.0
    
    async def send_callback(
        self, 
        processing_uuid: str, 
        task_type: str, 
        result: Dict[str, Any],
        callback_url: Optional[str] = None
    ):
        """
        Send successful processing result to callback endpoint.
        
        Args:
            processing_uuid: Unique processing identifier
            task_type: Type of processing ("screen" or "analyze")
            result: Processing result data (Stage 2 format)
            callback_url: Override callback URL (uses request-provided URL if available)
        """
        # Use request-provided callback URL with fallback to settings
        target_url = callback_url or self.callback_url
        
        if not target_url:
            raise ValueError("No callback URL available (neither in request nor settings)")
        
        # Send the raw Stage 2 result directly (no envelope wrapping)
        # The result already contains stage, processing_uuid, etc.
        payload = result
        
        await self._send_with_retry(payload, target_url)
    
    async def send_error_callback(
        self,
        processing_uuid: str,
        task_type: str,
        error: str,
        callback_url: Optional[str] = None,
        application_id: Optional[str] = None,
        job_id: Optional[str] = None,
        tenant_db_name: Optional[str] = None,
    ):
        """
        Send error result to callback endpoint.
        
        Args:
            processing_uuid: Unique processing identifier
            task_type: Type of processing ("screen" or "analyze")
            error: Error message
            callback_url: Override callback URL (uses request-provided URL if available)
        """
        # Use request-provided callback URL with fallback to settings
        target_url = callback_url or self.callback_url
        
        if not target_url:
            raise ValueError("No callback URL available (neither in request nor settings)")
        
        # Use the right stage marker so the API callback handler routes correctly.
        # screen → stage 1 (no PII mapping needed), analyze → stage 2.
        stage = 1 if task_type == "screen" else 2
        payload = {
            "stage": stage,
            "processing_uuid": processing_uuid,
            "application_id": application_id,
            "job_id": job_id,
            "tenant_db_name": tenant_db_name,
            "pipeline_status": "FAILED",
            "gate_decision": "SKIP_LLM",
            "error": error,
            "completed_at": datetime.utcnow().isoformat(),
            "timing": {"total_time_ms": 0},
            "final_report_json": None
        }
        
        await self._send_with_retry(payload, target_url)
    
    async def _send_with_retry(self, payload: Dict[str, Any], callback_url: str):
        """Send callback with retry logic."""
        last_error = None
        processing_uuid = payload.get('processing_uuid', 'unknown')
        
        logger.info(f"Sending callback for {processing_uuid} to {callback_url}")
        
        for attempt in range(self.max_retries):
            try:
                await self._send_callback_request(payload, callback_url)
                logger.info(f"Callback sent successfully for {processing_uuid} (attempt {attempt + 1})")
                return
                
            except Exception as e:
                last_error = e
                logger.warning(f"Callback attempt {attempt + 1} failed for {processing_uuid}: {e}")
                
                if attempt < self.max_retries - 1:
                    await asyncio.sleep(self.retry_delay * (attempt + 1))
        
        # All retries failed
        logger.error(f"All callback attempts failed for {processing_uuid}: {last_error}")
        raise Exception(f"Callback failed after {self.max_retries} attempts: {last_error}")
    
    async def _send_callback_request(self, payload: Dict[str, Any], callback_url: str):
        """Send the actual HTTP callback request."""
        headers = {
            "Content-Type": "application/json",
            "x-internal-secret": self.shared_secret,  # Correct header format
            "X-Processing-UUID": payload["processing_uuid"]
        }
        
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                callback_url,
                json=payload,
                headers=headers
            )
            
            # Check response status
            if response.status_code not in [200, 201, 202]:
                error_text = ""
                try:
                    error_text = response.text
                except:
                    pass
                
                raise Exception(
                    f"Callback failed with status {response.status_code}: {error_text}"
                )
            
            logger.debug(f"Callback response: {response.status_code}")


class CallbackHealthChecker:
    """Health checker for callback endpoint availability."""
    
    def __init__(self):
        self.callback_client = CallbackClient()
    
    async def check_callback_health(self) -> Dict[str, Any]:
        """
        Check if callback endpoint is reachable.
        
        Returns:
            Health status information
        """
        try:
            # Send a health check ping
            headers = {
                "Authorization": f"Bearer {self.callback_client.shared_secret}",
                "X-Health-Check": "true"
            }
            
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(
                    self.callback_client.callback_url.replace("/callback", "/health"),
                    headers=headers
                )
                
                return {
                    "status": "healthy" if response.status_code == 200 else "unhealthy",
                    "callback_url": self.callback_client.callback_url,
                    "response_code": response.status_code,
                    "response_time_ms": response.elapsed.total_seconds() * 1000
                }
                
        except Exception as e:
            return {
                "status": "unhealthy",
                "callback_url": self.callback_client.callback_url,
                "error": str(e)
            }