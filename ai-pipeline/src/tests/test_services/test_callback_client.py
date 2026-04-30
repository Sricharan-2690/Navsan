"""
Tests for Callback Client

Tests HTTP callback functionality with mocking.
"""
import pytest
import httpx
from unittest.mock import AsyncMock, patch, MagicMock

from src.services.callback_client import CallbackClient, CallbackHealthChecker


@pytest.fixture
def callback_client():
    """Create callback client with test configuration."""
    client = CallbackClient()
    client.callback_url = "http://test-api:3000/api/v1/internal/callback"
    client.shared_secret = "test-secret-key"
    client.max_retries = 2
    client.retry_delay = 0.1
    return client


@pytest.mark.asyncio
async def test_send_callback_success(callback_client):
    """Test successful callback sending."""
    processing_uuid = "test-uuid-123"
    task_type = "screen"
    result = {"gate_decision": "proceed", "match_score": 0.75}
    
    with patch('httpx.AsyncClient') as mock_client:
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.text = "OK"
        
        mock_post = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.post = mock_post
        
        await callback_client.send_callback(processing_uuid, task_type, result)
        
        # Verify POST was called
        assert mock_post.called
        call_args = mock_post.call_args
        assert call_args[0][0] == callback_client.callback_url
        assert call_args[1]["json"]["processing_uuid"] == processing_uuid
        assert call_args[1]["json"]["status"] == "completed"


@pytest.mark.asyncio
async def test_send_error_callback(callback_client):
    """Test error callback sending."""
    processing_uuid = "test-uuid-error"
    task_type = "analyze"
    error = "Processing failed"
    
    with patch('httpx.AsyncClient') as mock_client:
        mock_response = MagicMock()
        mock_response.status_code = 200
        
        mock_post = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.post = mock_post
        
        await callback_client.send_error_callback(processing_uuid, task_type, error)
        
        call_args = mock_post.call_args
        assert call_args[1]["json"]["status"] == "failed"
        assert call_args[1]["json"]["error"] == error


@pytest.mark.asyncio
async def test_callback_retry_on_failure(callback_client):
    """Test callback retry logic."""
    processing_uuid = "test-uuid-retry"
    
    with patch('httpx.AsyncClient') as mock_client:
        # First call fails, second succeeds
        mock_response_fail = MagicMock()
        mock_response_fail.status_code = 500
        mock_response_fail.text = "Server Error"
        
        mock_response_success = MagicMock()
        mock_response_success.status_code = 200
        
        mock_post = AsyncMock(side_effect=[mock_response_fail, mock_response_success])
        mock_client.return_value.__aenter__.return_value.post = mock_post
        
        await callback_client.send_callback(processing_uuid, "screen", {})
        
        # Should have been called twice (1 failure + 1 retry)
        assert mock_post.call_count == 2


@pytest.mark.asyncio
async def test_callback_max_retries_exceeded(callback_client):
    """Test callback failure after max retries."""
    processing_uuid = "test-uuid-fail"
    
    with patch('httpx.AsyncClient') as mock_client:
        mock_response = MagicMock()
        mock_response.status_code = 500
        mock_response.text = "Server Error"
        
        mock_post = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.post = mock_post
        
        with pytest.raises(Exception) as exc_info:
            await callback_client.send_callback(processing_uuid, "screen", {})
        
        assert "failed after" in str(exc_info.value).lower()
        assert mock_post.call_count == callback_client.max_retries


@pytest.mark.asyncio
async def test_callback_authentication_header(callback_client):
    """Test that authentication header is included."""
    with patch('httpx.AsyncClient') as mock_client:
        mock_response = MagicMock()
        mock_response.status_code = 200
        
        mock_post = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.post = mock_post
        
        await callback_client.send_callback("uuid", "screen", {})
        
        call_args = mock_post.call_args
        headers = call_args[1]["headers"]
        assert "Authorization" in headers
        assert headers["Authorization"] == f"Bearer {callback_client.shared_secret}"


@pytest.mark.asyncio
async def test_health_checker():
    """Test callback health checker."""
    health_checker = CallbackHealthChecker()
    
    with patch('httpx.AsyncClient') as mock_client:
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.elapsed.total_seconds.return_value = 0.05
        
        mock_get = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.get = mock_get
        
        result = await health_checker.check_callback_health()
        
        assert result["status"] == "healthy"
        assert "response_time_ms" in result


@pytest.mark.asyncio
async def test_health_checker_unhealthy():
    """Test health checker with unhealthy endpoint."""
    health_checker = CallbackHealthChecker()
    
    with patch('httpx.AsyncClient') as mock_client:
        mock_get = AsyncMock(side_effect=httpx.ConnectError("Connection failed"))
        mock_client.return_value.__aenter__.return_value.get = mock_get
        
        result = await health_checker.check_callback_health()
        
        assert result["status"] == "unhealthy"
        assert "error" in result