"""
Tests for Screen Endpoint

Integration tests for the /screen endpoint with async processing.
"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, patch, MagicMock
import uuid

from src.main import app


client = TestClient(app)


def test_screen_endpoint_accepts_request():
    """Test that screen endpoint accepts requests and returns 202."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Software Engineer with 5 years experience in Python and React",
        "job_description": "Looking for a Senior Software Engineer with Python experience",
        "candidate_id": "cand-456"
    }
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.create_task.return_value = "task-123"
        
        response = client.post("/api/v1/screen", json=request_data)
        
        assert response.status_code == 202
        data = response.json()
        assert data["processing_uuid"] == request_data["processing_uuid"]
        assert data["status"] == "accepted"
        assert "estimated_completion_seconds" in data


def test_screen_endpoint_missing_processing_uuid():
    """Test screen endpoint with missing processing_uuid."""
    request_data = {
        "application_id": "app-123",
        "resume_text": "Test resume",
        "job_description": "Test JD"
    }
    
    response = client.post("/api/v1/screen", json=request_data)
    
    assert response.status_code == 422  # Validation error


def test_screen_endpoint_missing_required_fields():
    """Test screen endpoint with missing required fields."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123"
        # Missing resume_text and job_description
    }
    
    response = client.post("/api/v1/screen", json=request_data)
    
    assert response.status_code == 422


def test_screen_status_endpoint():
    """Test getting screening status."""
    processing_uuid = str(uuid.uuid4())
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        from datetime import datetime
        mock_task = {
            "processing_uuid": processing_uuid,
            "status": "processing",
            "created_at": datetime.utcnow(),
            "started_at": datetime.utcnow(),
            "completed_at": None,
            "error": None
        }
        mock_manager.get_task_by_uuid.return_value = mock_task
        
        response = client.get(f"/api/v1/screen/status/{processing_uuid}")
        
        assert response.status_code == 200
        data = response.json()
        assert data["processing_uuid"] == processing_uuid
        assert data["status"] == "processing"


def test_screen_status_not_found():
    """Test status endpoint with non-existent UUID."""
    processing_uuid = str(uuid.uuid4())
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.get_task_by_uuid.return_value = None
        
        response = client.get(f"/api/v1/screen/status/{processing_uuid}")
        
        assert response.status_code == 404


def test_screen_endpoint_task_creation_failure():
    """Test screen endpoint when task creation fails."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Test resume",
        "job_description": "Test JD"
    }
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.create_task.side_effect = Exception("Task creation failed")
        
        response = client.post("/api/v1/screen", json=request_data)
        
        assert response.status_code == 500


def test_screen_endpoint_with_optional_fields():
    """Test screen endpoint with all optional fields."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Test resume",
        "job_description": "Test JD",
        "candidate_id": "cand-789"
    }
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.create_task.return_value = "task-456"
        
        response = client.post("/api/v1/screen", json=request_data)
        
        assert response.status_code == 202
        # Verify candidate_id was passed to task creation
        call_args = mock_manager.create_task.call_args
        assert call_args[1]["payload"]["candidate_id"] == "cand-789"