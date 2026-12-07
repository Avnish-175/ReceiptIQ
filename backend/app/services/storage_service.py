import hashlib
import logging
import os
import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

ALLOWED_EXTENSIONS = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
}
CHUNK_SIZE = 64 * 1024  # 64 KB


def _detect_file_type_from_bytes(header: bytes) -> tuple[str, str] | None:
    """Validate file signature (magic bytes) and return (file_type, mime_type)."""
    if header.startswith(b"\xff\xd8\xff"):
        return ("image", "image/jpeg")
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return ("image", "image/png")
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return ("image", "image/webp")
    if header.startswith(b"%PDF-"):
        return ("pdf", "application/pdf")
    return None


class StorageService:
    """Secure private file storage for uploaded receipts."""

    @staticmethod
    def get_receipts_root() -> Path:
        root = Path(settings.STORAGE_DIR).resolve() / "receipts"
        root.mkdir(parents=True, exist_ok=True)
        return root

    @classmethod
    async def save_upload(cls, file: UploadFile, user_id: int) -> dict:
        original_name = Path(file.filename or "receipt").name
        ext = Path(original_name).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported file format. Allowed: JPG, JPEG, PNG, WEBP, PDF.",
            )

        expected_mime = ALLOWED_EXTENSIONS[ext]
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        user_dir = cls.get_receipts_root() / str(user_id)
        user_dir.mkdir(parents=True, exist_ok=True)

        stored_filename = f"{uuid.uuid4().hex}{ext}"
        target_path = (user_dir / stored_filename).resolve()
        if not target_path.is_relative_to(user_dir.resolve()):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file path.")

        hasher = hashlib.sha256()
        total_size = 0
        detected: tuple[str, str] | None = None

        try:
            with open(target_path, "wb") as out_file:
                while True:
                    chunk = await file.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    if total_size == 0:
                        detected = _detect_file_type_from_bytes(chunk[:32])
                        if detected is None or detected[1] != expected_mime:
                            raise HTTPException(
                                status_code=status.HTTP_400_BAD_REQUEST,
                                detail="File content does not match the declared file extension.",
                            )
                    total_size += len(chunk)
                    if total_size > max_bytes:
                        raise HTTPException(
                            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
                        )
                    hasher.update(chunk)
                    out_file.write(chunk)
        except Exception:
            if target_path.exists():
                os.remove(target_path)
            raise

        if total_size == 0 or detected is None:
            if target_path.exists():
                os.remove(target_path)
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")

        return {
            "original_filename": original_name[:255],
            "stored_filename": stored_filename,
            "stored_file_path": str(target_path),
            "file_type": detected[0],
            "mime_type": detected[1],
            "file_size": total_size,
            "file_hash": hasher.hexdigest(),
        }

    @classmethod
    def resolve_safe_path(
        cls, stored_file_path: str, user_id: int, require_exists: bool = True
    ) -> Path:
        """Validate that a stored path is inside the user's private receipts directory."""
        user_dir = (cls.get_receipts_root() / str(user_id)).resolve()
        try:
            path = Path(stored_file_path).resolve()
        except OSError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file path.") from exc

        if not path.is_relative_to(user_dir):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access to file path denied.")
        if require_exists and not path.is_file():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt file not found.")
        return path

    @classmethod
    def delete_file(cls, stored_file_path: str, user_id: int) -> None:
        """Safely delete a user's receipt file; idempotent for missing files, raises on OS errors."""
        path = cls.resolve_safe_path(stored_file_path, user_id=user_id, require_exists=False)
        try:
            if path.is_file():
                os.remove(path)
        except FileNotFoundError:
            return
        except OSError as exc:
            logger.exception("Unexpected error deleting receipt file for user_id=%s", user_id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to delete receipt file.",
            ) from exc
