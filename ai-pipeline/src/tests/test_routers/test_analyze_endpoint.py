"""
Tests for Analyze Endpoint

Integration tests for the /analyze endpoint with async processing.
"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
import uuid

from src.main import app


client = TestClient(app)


def test_analyze_endpoint_accepts_request():
    """Test that analyze endpoint accepts requests and returns 202."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Software Engineer with 5 years experience",
        "transcript_text": "I have worked on multiple projects using Python and React",
        "job_description": "Senior Software Engineer position",
        "candidate_id": "cand-456",
        "self_assessment": {
            "Python": "expert",
            "React": "advanced"
        },
        "question_difficulty": {
            "Python": "hard",
            "React": "medium"
        }
    }
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.create_task.return_value = "task-789"
        
        response = client.post("/api/v1/analyze", json=request_data)
        
        assert response.status_code == 202
        data = response.json()
        assert data["processing_uuid"] == request_data["processing_uuid"]
        assert data["status"] == "accepted"
        assert data["estimated_completion_seconds"] > 0


def test_analyze_endpoint_missing_processing_uuid():
    """Test analyze endpoint with missing processing_uuid."""
    request_data = {
        "application_id": "app-123",
        "resume_text": "Test resume",
        "transcript_text": "Test transcript",
        "job_description": "Test JD"
    }
    
    response = client.post("/api/v1/analyze", json=request_data)
    
    assert response.status_code == 422


def test_analyze_endpoint_missing_transcript():
    """Test analyze endpoint with missing transcript."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Test resume",
        "job_description": "Test JD"
        # Missing transcript_text
    }
    
    response = client.post("/api/v1/analyze", json=request_data)
    
    assert response.status_code == 422


def test_analyze_status_endpoint():
    """Test getting analysis status."""
    processing_uuid = str(uuid.uuid4())
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        from datetime import datetime
        mock_task = {
            "processing_uuid": processing_uuid,
            "status": "completed",
            "created_at": datetime.utcnow(),
            "started_at": datetime.utcnow(),
            "completed_at": datetime.utcnow(),
            "error": None
        }
        mock_manager.get_task_by_uuid.return_value = mock_task
        
        response = client.get(f"/api/v1/analyze/status/{processing_uuid}")
        
        assert response.status_code == 200
        data = response.json()
        assert data["processing_uuid"] == processing_uuid
        assert data["status"] == "completed"


def test_analyze_status_not_found():
    """Test status endpoint with non-existent UUID."""
    processing_uuid = str(uuid.uuid4())
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.get_task_by_uuid.return_value = None
        
        response = client.get(f"/api/v1/analyze/status/{processing_uuid}")
        
        assert response.status_code == 404


def test_analyze_endpoint_with_optional_fields():
    """Test analyze endpoint with all optional fields."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Test resume",
        "transcript_text": "Test transcript",
        "job_description": "Test JD",
        "candidate_id": "cand-999",
        "self_assessment": {"skill1": "expert"},
        "question_difficulty": {"skill1": "hard"}
    }
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.create_task.return_value = "task-999"
        
        response = client.post("/api/v1/analyze", json=request_data)
        
        assert response.status_code == 202
        
        # Verify all fields were passed
        call_args = mock_manager.create_task.call_args
        payload = call_args[1]["payload"]
        assert payload["candidate_id"] == "cand-999"
        assert payload["self_assessment"] == {"skill1": "expert"}
        assert payload["question_difficulty"] == {"skill1": "hard"}


def test_analyze_endpoint_task_creation_failure():
    """Test analyze endpoint when task creation fails."""
    request_data = {
        "processing_uuid": str(uuid.uuid4()),
        "application_id": "app-123",
        "resume_text": "Test resume",
        "transcript_text": "Test transcript",
        "job_description": "Test JD"
    }
    
    with patch('src.services.task_manager.task_manager') as mock_manager:
        mock_manager.create_task.side_effect = Exception("Task creation failed")
        
        response = client.post("/api/v1/analyze", json=request_data)
        
        assert response.status_code == 500