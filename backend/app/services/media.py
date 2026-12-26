import secrets
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from ..core.config import settings

MAX_IMAGE_BYTES = 12 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 50_000_000


def save_image(upload: UploadFile) -> str:
    """Re-encodes every picture to WebP, which also strips location data and hidden content."""
    data = upload.file.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Pictures can be up to 12 MB.")
    upload.file.seek(0)
    try:
        with Image.open(upload.file, formats=["JPEG", "PNG", "WEBP"]) as source:
            image = ImageOps.exif_transpose(source)
            image.thumbnail((1800, 1800))
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
            name = f"{secrets.token_hex(12)}.webp"
            settings.upload_path.mkdir(parents=True, exist_ok=True)
            image.save(settings.upload_path / name, "WEBP", quality=84, method=4)
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(415, "Upload a JPG, PNG or WebP picture.") from None
    return f"/uploads/{name}"


def save_video(upload: UploadFile) -> str:
    head = upload.file.read(16)
    if head[4:8] == b"ftyp":
        suffix = ".mp4"
    elif head.startswith(b"\x1a\x45\xdf\xa3"):
        suffix = ".webm"
    else:
        raise HTTPException(415, "Upload an MP4 or WebM video.")
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    path: Path = settings.upload_path / f"{secrets.token_hex(12)}{suffix}"
    limit, written = settings.max_video_mb * 1024 * 1024, len(head)
    try:
        with path.open("wb") as target:
            target.write(head)
            while chunk := upload.file.read(1024 * 1024):
                written += len(chunk)
                if written > limit:
                    raise HTTPException(413, f"Videos can be up to {settings.max_video_mb} MB.")
                target.write(chunk)
    except BaseException:
        path.unlink(missing_ok=True)
        raise
    return f"/uploads/{path.name}"
