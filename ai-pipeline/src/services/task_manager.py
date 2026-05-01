"""
Async Task Management for AI Pipeline

Handles background processing and callback management for the BullMQ bridge pattern.
Tasks are processed asynchronously and results are posted back to the API service.
"""
import asyncio
import logging
import uuid
from typing import Dict, Any, Optional
from datetime import datetime, timedelta
import json

logger = logging.getLogger(__name__)


class TaskStatus:
    """Task status constants."""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class TaskManager:
    """
    Manages async task processing and callback handling.
    
    Implements the BullMQ bridge pattern where:
    1. HTTP requests return 202 Accepted immediately
    2. Processing happens in background
    3. Results are posted back via callback
    """
    
    def __init__(self):
        self.tasks: Dict[str, Dict[str, Any]] = {}
        self.cleanup_interval = 3600  # 1 hour
        self._cleanup_task: Optional[asyncio.Task] = None
    
    async def start(self):
        """Start the task manager and cleanup task."""
        logger.info("Starting TaskManager")
        self._cleanup_task = asyncio.create_task(self._cleanup_loop())
    
    async def stop(self):
        """Stop the task manager and cleanup task."""
        logger.info("Stopping TaskManager")
        if self._cleanup_task:
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass
    
    def create_task(self, processing_uuid: str, task_type: str, payload: Dict[str, Any]) -> str:
        """
        Create a new async task.
        
        Args:
            processing_uuid: Unique identifier for the processing request
            task_type: Type of task ("screen" or "analyze")
            payload: Task payload data
            
        Returns:
            Task ID for tracking
        """
        task_id = str(uuid.uuid4())
        
        self.tasks[task_id] = {
            "task_id": task_id,
            "processing_uuid": processing_uuid,
            "task_type": task_type,
            "status": TaskStatus.PENDING,
            "payload": payload,
            "created_at": datetime.utcnow(),
            "started_at": None,
            "completed_at": None,
            "result": None,
            "error": None
        }
        
        logger.info(f"Created task {task_id} for processing_uuid {processing_uuid}")
        return task_id
    
    def get_task(self, task_id: str) -> Optional[Dict[str, Any]]:
        """Get task by ID."""
        return self.tasks.get(task_id)
    
    def get_task_by_uuid(self, processing_uuid: str) -> Optional[Dict[str, Any]]:
        """Get task by processing UUID."""
        for task in self.tasks.values():
            if task["processing_uuid"] == processing_uuid:
                return task
        return None
    
    def update_task_status(self, task_id: str, status: str, result: Optional[Dict[str, Any]] = None, error: Optional[str] = None):
        """Update task status and result."""
        if task_id not in self.tasks:
            logger.warning(f"Task {task_id} not found for status update")
            return
        
        task = self.tasks[task_id]
        task["status"] = status
        
        if status == TaskStatus.PROCESSING and task["started_at"] is None:
            task["started_at"] = datetime.utcnow()
        elif status in [TaskStatus.COMPLETED, TaskStatus.FAILED]:
            task["completed_at"] = datetime.utcnow()
            
        if result is not None:
            task["result"] = result
        if error is not None:
            task["error"] = error
            
        logger.info(f"Task {task_id} status updated to {status}")
    
    async def process_task(self, task_id: str):
        """
        Process a task asynchronously.
        
        This method should be called in the background to process the task
        and trigger the callback when complete.
        """
        task = self.get_task(task_id)
        if not task:
            logger.error(f"Task {task_id} not found for processing")
            return
        
        # Imports up here so the except block can still build a callback client
        # even if the try fails early (e.g. settings/processor import errors).
        from ..services.processor import process_screening, process_analysis
        from ..services.callback_client import CallbackClient

        # The bridge worker sends callback_url (snake_case). Older code paths may
        # still send callbackUrl, so accept both.
        task_callback_url = task["payload"].get("callback_url") or task["payload"].get("callbackUrl")

        try:
            self.update_task_status(task_id, TaskStatus.PROCESSING)

            # Process based on task type
            if task["task_type"] == "screen":
                result = await process_screening(task["payload"])
            elif task["task_type"] == "analyze":
                result = await process_analysis(task["payload"])
            else:
                raise ValueError(f"Unknown task type: {task['task_type']}")

            self.update_task_status(task_id, TaskStatus.COMPLETED, result=result)

            callback_client = CallbackClient()
            await callback_client.send_callback(
                processing_uuid=task["processing_uuid"],
                task_type=task["task_type"],
                result=result,
                callback_url=task_callback_url
            )

            logger.info(f"Task {task_id} completed successfully")

        except Exception as e:
            error_msg = str(e)
            logger.error(f"Task {task_id} failed: {error_msg}")
            self.update_task_status(task_id, TaskStatus.FAILED, error=error_msg)

            # Send error callback
            try:
                callback_client = CallbackClient()

                await callback_client.send_error_callback(
                    processing_uuid=task["processing_uuid"],
                    task_type=task["task_type"],
                    error=error_msg,
                    callback_url=task_callback_url,
                    application_id=task["payload"].get("application_id"),
                    job_id=task["payload"].get("job_id"),
                    tenant_db_name=task["payload"].get("tenant_db_name"),
                )
            except Exception as callback_error:
                logger.error(f"Failed to send error callback for task {task_id}: {callback_error}")
    
    async def _cleanup_loop(self):
        """Cleanup completed tasks periodically."""
        while True:
            try:
                await asyncio.sleep(self.cleanup_interval)
                await self._cleanup_old_tasks()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error in cleanup loop: {e}")
    
    async def _cleanup_old_tasks(self):
        """Remove tasks older than 24 hours."""
        cutoff_time = datetime.utcnow() - timedelta(hours=24)
        tasks_to_remove = []
        
        for task_id, task in self.tasks.items():
            if task["created_at"] < cutoff_time:
                tasks_to_remove.append(task_id)
        
        for task_id in tasks_to_remove:
            del self.tasks[task_id]
            logger.debug(f"Cleaned up old task {task_id}")
        
        if tasks_to_remove:
            logger.info(f"Cleaned up {len(tasks_to_remove)} old tasks")


# Global task manager instance
task_manager = TaskManager()