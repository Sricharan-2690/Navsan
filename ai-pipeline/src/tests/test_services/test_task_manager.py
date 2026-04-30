"""
Tests for Task Manager

Tests async task management, status tracking, and cleanup.
"""
import pytest
import asyncio
from datetime import datetime, timedelta

from src.services.task_manager import TaskManager, TaskStatus


@pytest.fixture
def task_manager():
    """Create a fresh task manager for each test."""
    return TaskManager()


@pytest.mark.asyncio
async def test_create_task(task_manager):
    """Test task creation."""
    processing_uuid = "test-uuid-123"
    task_type = "screen"
    payload = {"application_id": "app-123", "resume_text": "test"}
    
    task_id = task_manager.create_task(processing_uuid, task_type, payload)
    
    assert task_id is not None
    task = task_manager.get_task(task_id)
    assert task is not None
    assert task["processing_uuid"] == processing_uuid
    assert task["task_type"] == task_type
    assert task["status"] == TaskStatus.PENDING
    assert task["payload"] == payload


@pytest.mark.asyncio
async def test_get_task_by_uuid(task_manager):
    """Test retrieving task by processing UUID."""
    processing_uuid = "test-uuid-456"
    task_id = task_manager.create_task(processing_uuid, "analyze", {})
    
    task = task_manager.get_task_by_uuid(processing_uuid)
    
    assert task is not None
    assert task["task_id"] == task_id
    assert task["processing_uuid"] == processing_uuid


@pytest.mark.asyncio
async def test_update_task_status(task_manager):
    """Test task status updates."""
    task_id = task_manager.create_task("uuid-789", "screen", {})
    
    # Update to processing
    task_manager.update_task_status(task_id, TaskStatus.PROCESSING)
    task = task_manager.get_task(task_id)
    assert task["status"] == TaskStatus.PROCESSING
    assert task["started_at"] is not None
    
    # Update to completed
    result = {"gate_decision": "proceed"}
    task_manager.update_task_status(task_id, TaskStatus.COMPLETED, result=result)
    task = task_manager.get_task(task_id)
    assert task["status"] == TaskStatus.COMPLETED
    assert task["completed_at"] is not None
    assert task["result"] == result


@pytest.mark.asyncio
async def test_update_task_with_error(task_manager):
    """Test task error handling."""
    task_id = task_manager.create_task("uuid-error", "analyze", {})
    
    error_msg = "Processing failed"
    task_manager.update_task_status(task_id, TaskStatus.FAILED, error=error_msg)
    
    task = task_manager.get_task(task_id)
    assert task["status"] == TaskStatus.FAILED
    assert task["error"] == error_msg


@pytest.mark.asyncio
async def test_cleanup_old_tasks(task_manager):
    """Test cleanup of old tasks."""
    # Create an old task
    task_id = task_manager.create_task("old-uuid", "screen", {})
    task = task_manager.get_task(task_id)
    
    # Manually set created_at to 25 hours ago
    task["created_at"] = datetime.utcnow() - timedelta(hours=25)
    
    # Run cleanup
    await task_manager._cleanup_old_tasks()
    
    # Task should be removed
    assert task_manager.get_task(task_id) is None


@pytest.mark.asyncio
async def test_task_manager_lifecycle(task_manager):
    """Test task manager start and stop."""
    await task_manager.start()
    assert task_manager._cleanup_task is not None
    
    await task_manager.stop()
    assert task_manager._cleanup_task.cancelled() or task_manager._cleanup_task.done()


@pytest.mark.asyncio
async def test_multiple_tasks(task_manager):
    """Test managing multiple tasks."""
    task_ids = []
    for i in range(5):
        task_id = task_manager.create_task(f"uuid-{i}", "screen", {"index": i})
        task_ids.append(task_id)
    
    assert len(task_manager.tasks) == 5
    
    for i, task_id in enumerate(task_ids):
        task = task_manager.get_task(task_id)
        assert task["payload"]["index"] == i