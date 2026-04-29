"""
Azure Blob Storage Utilities

Handles file upload/download operations with Azure Blob Storage.
Used for storing resumes, audio files, transcripts, and reports.
"""
import logging
from typing import Optional, BinaryIO
from datetime import datetime, timedelta
import os

logger = logging.getLogger(__name__)


class BlobStorageClient:
    """
    Azure Blob Storage client wrapper.
    
    Provides methods for uploading, downloading, and managing files
    in Azure Blob Storage containers.
    """
    
    def __init__(self, connection_string: Optional[str] = None):
        """
        Initialize Blob Storage client.
        
        Args:
            connection_string: Azure Storage connection string
                              (defaults to AZURE_STORAGE_CONNECTION_STRING env var)
        """
        self.connection_string = connection_string or os.getenv("AZURE_STORAGE_CONNECTION_STRING")
        self._blob_service_client = None
        
        if not self.connection_string:
            logger.warning("Azure Storage connection string not provided")
        else:
            logger.info("Blob Storage client initialized")
    
    def _get_blob_service_client(self):
        """
        Lazy load Azure Blob Service Client.
        
        Returns:
            BlobServiceClient instance
        """
        if self._blob_service_client is None:
            try:
                from azure.storage.blob import BlobServiceClient
                self._blob_service_client = BlobServiceClient.from_connection_string(
                    self.connection_string
                )
                logger.info("Azure Blob Service Client created")
            except ImportError:
                logger.error("azure-storage-blob not installed. Install with: pip install azure-storage-blob")
                raise
            except Exception as e:
                logger.error(f"Failed to create Blob Service Client: {e}")
                raise
        
        return self._blob_service_client
    
    async def upload_file(
        self,
        container_name: str,
        blob_name: str,
        data: bytes,
        content_type: Optional[str] = None,
        metadata: Optional[dict] = None
    ) -> str:
        """
        Upload file to Azure Blob Storage.
        
        Args:
            container_name: Container name (e.g., "resumes", "audio-files")
            blob_name: Blob name (file path in container)
            data: File data as bytes
            content_type: MIME type (e.g., "application/pdf", "audio/wav")
            metadata: Optional metadata dict
            
        Returns:
            Blob URL
        """
        try:
            blob_service_client = self._get_blob_service_client()
            blob_client = blob_service_client.get_blob_client(
                container=container_name,
                blob=blob_name
            )
            
            # Upload with optional content type and metadata
            blob_client.upload_blob(
                data,
                overwrite=True,
                content_settings={
                    "content_type": content_type
                } if content_type else None,
                metadata=metadata
            )
            
            blob_url = blob_client.url
            logger.info(f"Uploaded blob: {container_name}/{blob_name}")
            
            return blob_url
            
        except Exception as e:
            logger.error(f"Failed to upload blob {container_name}/{blob_name}: {e}")
            raise
    
    async def download_file(
        self,
        container_name: str,
        blob_name: str
    ) -> bytes:
        """
        Download file from Azure Blob Storage.
        
        Args:
            container_name: Container name
            blob_name: Blob name
            
        Returns:
            File data as bytes
        """
        try:
            blob_service_client = self._get_blob_service_client()
            blob_client = blob_service_client.get_blob_client(
                container=container_name,
                blob=blob_name
            )
            
            download_stream = blob_client.download_blob()
            data = download_stream.readall()
            
            logger.info(f"Downloaded blob: {container_name}/{blob_name} ({len(data)} bytes)")
            
            return data
            
        except Exception as e:
            logger.error(f"Failed to download blob {container_name}/{blob_name}: {e}")
            raise
    
    async def delete_file(
        self,
        container_name: str,
        blob_name: str
    ) -> bool:
        """
        Delete file from Azure Blob Storage.
        
        Args:
            container_name: Container name
            blob_name: Blob name
            
        Returns:
            True if deleted successfully
        """
        try:
            blob_service_client = self._get_blob_service_client()
            blob_client = blob_service_client.get_blob_client(
                container=container_name,
                blob=blob_name
            )
            
            blob_client.delete_blob()
            logger.info(f"Deleted blob: {container_name}/{blob_name}")
            
            return True
            
        except Exception as e:
            logger.error(f"Failed to delete blob {container_name}/{blob_name}: {e}")
            return False
    
    async def get_blob_url(
        self,
        container_name: str,
        blob_name: str,
        expiry_hours: int = 24
    ) -> str:
        """
        Get signed URL for blob with expiration.
        
        Args:
            container_name: Container name
            blob_name: Blob name
            expiry_hours: URL expiration in hours
            
        Returns:
            Signed blob URL
        """
        try:
            from azure.storage.blob import generate_blob_sas, BlobSasPermissions
            
            blob_service_client = self._get_blob_service_client()
            
            # Generate SAS token
            sas_token = generate_blob_sas(
                account_name=blob_service_client.account_name,
                container_name=container_name,
                blob_name=blob_name,
                account_key=blob_service_client.credential.account_key,
                permission=BlobSasPermissions(read=True),
                expiry=datetime.utcnow() + timedelta(hours=expiry_hours)
            )
            
            blob_url = f"https://{blob_service_client.account_name}.blob.core.windows.net/{container_name}/{blob_name}?{sas_token}"
            
            logger.info(f"Generated signed URL for {container_name}/{blob_name} (expires in {expiry_hours}h)")
            
            return blob_url
            
        except Exception as e:
            logger.error(f"Failed to generate signed URL for {container_name}/{blob_name}: {e}")
            raise
    
    async def list_blobs(
        self,
        container_name: str,
        prefix: Optional[str] = None
    ) -> list:
        """
        List blobs in container.
        
        Args:
            container_name: Container name
            prefix: Optional prefix filter
            
        Returns:
            List of blob names
        """
        try:
            blob_service_client = self._get_blob_service_client()
            container_client = blob_service_client.get_container_client(container_name)
            
            blobs = []
            for blob in container_client.list_blobs(name_starts_with=prefix):
                blobs.append(blob.name)
            
            logger.info(f"Listed {len(blobs)} blobs in {container_name}" + (f" with prefix '{prefix}'" if prefix else ""))
            
            return blobs
            
        except Exception as e:
            logger.error(f"Failed to list blobs in {container_name}: {e}")
            raise
    
    async def blob_exists(
        self,
        container_name: str,
        blob_name: str
    ) -> bool:
        """
        Check if blob exists.
        
        Args:
            container_name: Container name
            blob_name: Blob name
            
        Returns:
            True if blob exists
        """
        try:
            blob_service_client = self._get_blob_service_client()
            blob_client = blob_service_client.get_blob_client(
                container=container_name,
                blob=blob_name
            )
            
            return blob_client.exists()
            
        except Exception as e:
            logger.error(f"Failed to check blob existence {container_name}/{blob_name}: {e}")
            return False


# Global blob storage client instance
_blob_storage_client: Optional[BlobStorageClient] = None


def get_blob_storage_client() -> BlobStorageClient:
    """
    Get global blob storage client instance.
    
    Returns:
        BlobStorageClient instance
    """
    global _blob_storage_client
    
    if _blob_storage_client is None:
        _blob_storage_client = BlobStorageClient()
    
    return _blob_storage_client


# Container name constants
CONTAINER_RESUMES = "resumes"
CONTAINER_AUDIO = "audio-files"
CONTAINER_TRANSCRIPTS = "transcripts"
CONTAINER_REPORTS = "reports"
