"""
文件服务：MIME 推断、已生成图片列表。
"""
import logging
import time
from pathlib import Path

from config import settings

log = logging.getLogger(__name__)

# MIME → 文件后缀 映射
EXT_BY_MIME = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
}


def guess_mime(data: bytes) -> str:
    """根据文件头字节检测 MIME。无法识别时默认 image/png。"""
    if not data:
        return "image/png"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return "image/png"


def mime_to_ext(mime: str) -> str:
    return EXT_BY_MIME.get(mime, "png")


def list_output_images(prefix: str | None = None, limit: int = 0, offset: int = 0) -> dict:
    """列出已生成的图片 URL（按修改时间倒序），支持分页。

    Args:
        prefix: 过滤前缀（如 't2i_' / 'edit_' / 'upload_'）
        limit: 每页数量，0 = 不限
        offset: 跳过数量

    Returns:
        { "items": [...], "total": int }
    """
    files = []
    for ext in ("*.png", "*.jpg", "*.jpeg", "*.webp", "*.gif"):
        files.extend(settings.OUTPUT_DIR.glob(ext))
    files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    if prefix:
        files = [f for f in files if f.name.startswith(prefix)]
    total = len(files)
    if offset > 0:
        files = files[offset:]
    if limit > 0:
        files = files[:limit]
    return {
        "items": [f"/api/images/{f.name}" for f in files],
        "total": total,
    }
