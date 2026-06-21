"""
配置中心 — 本地开源版，API Key 由前端用户输入，后端不存储。
"""
import os
from dataclasses import dataclass, field
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    """应用配置（只读）"""

    # ─── StepFun API ───
    # base URL（StepFun step_plan 部署），前端传入 API Key
    BASE_URL: str = os.environ.get("STEP_API_BASE_URL", "https://api.stepfun.com/step_plan/v1").rstrip("/")

    # ─── 路径 ───
    OUTPUT_DIR: Path = Path(__file__).parent / "images"

    # ─── 上传限制 ───
    MAX_UPLOAD_MB: int = 16

    # ─── Flask ───
    FLASK_DEBUG: bool = os.environ.get("FLASK_DEBUG", "false").lower() in ("1", "true", "yes")
    FLASK_HOST: str = os.environ.get("FLASK_HOST", "0.0.0.0")
    FLASK_PORT: int = int(os.environ.get("FLASK_PORT", "5000"))

    # ─── 模型默认值 ───
    DEFAULT_MODEL: str = "step-image-edit-2"

    # ─── API 超时（秒） ───
    GENERATE_TIMEOUT: int = 120
    DOWNLOAD_TIMEOUT: int = 60

    def __post_init__(self):
        self.OUTPUT_DIR.mkdir(exist_ok=True)


settings = Settings()