"""
所有 /api/* 路由。
开源本地版：API Key 和 Base URL 从 Header 读取，后端不存储。
图片生成返回 base64，不做文件持久化。
"""
import logging
import os

from flask import Blueprint, jsonify, request, send_from_directory

from config import settings
from errors import ValidationError
from services import image_service, prompt_service
from services.file_service import list_output_images
from services.stepfun_client import raw_get_direct

log = logging.getLogger(__name__)

api_bp = Blueprint("api", __name__, url_prefix="/api")


def _get_api_key() -> str:
    """从请求 Header 读取 API Key"""
    key = request.headers.get("X-API-Key", "").strip()
    if not key:
        raise ValidationError("请先在页面右上角设置 API Key")
    return key


def _get_base_url() -> str:
    """从请求 Header 读取 Base URL，未提供则使用默认套餐地址"""
    return request.headers.get("X-Base-URL", "").strip() or settings.BASE_URL


# ─── 提示词优化 ───
@api_bp.post("/enhance-prompt")
def enhance_prompt():
    data = request.get_json(silent=True) or {}
    raw = (data.get("prompt") or "").strip()
    mode = (data.get("mode") or "text2img").strip()
    category = (data.get("category") or "").strip() or None
    if not raw:
        raise ValidationError("prompt 不能为空")
    if mode not in ("text2img", "edit"):
        raise ValidationError(f"不支持的 mode: {mode}")
    api_key = _get_api_key()
    base_url = _get_base_url()
    return jsonify(prompt_service.enhance_prompt(raw, mode, category=category, api_key=api_key, base_url=base_url))


@api_bp.get("/prompt-categories")
def prompt_categories():
    """返回所有可用的提示词类目 + 模板"""
    return jsonify({
        "categories": prompt_service.list_categories(),
        "templates": prompt_service.list_templates(),
    })


# ─── 文生图 ───
@api_bp.post("/text2img")
def text2img():
    api_key = _get_api_key()
    base_url = _get_base_url()
    data = request.get_json(silent=True) or {}
    return jsonify(image_service.generate_text2img(data, api_key, base_url))


# ─── 图片编辑 ───
@api_bp.post("/edit")
def edit():
    api_key = _get_api_key()
    base_url = _get_base_url()
    data = request.get_json(silent=True) or {}
    return jsonify(image_service.generate_edit(data, api_key, base_url))


# ─── 账户信息 ───
@api_bp.get("/account")
def account_info():
    """查询 StepFun 账户余额（使用用户 API Key）"""
    api_key = _get_api_key()
    try:
        data = raw_get_direct("https://api.stepfun.com/v1/accounts", api_key)
    except Exception as e:
        from errors import UpstreamAPIError
        raise UpstreamAPIError(f"获取账户信息失败: {e}")
    if not isinstance(data, dict):
        data = {}
    return jsonify({
        "type": data.get("type", "unknown"),
        "balance": _to_num(data.get("balance")),
        "total_cash_balance": _to_num(data.get("total_cash_balance")),
        "total_voucher_balance": _to_num(data.get("total_voucher_balance")),
    })


def _to_num(v):
    if v is None:
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


# ─── 图片列表 & 静态文件 ───
@api_bp.get("/images")
def list_images():
    """列出本地已生成图片（供画廊选择历史图片用）"""
    try:
        limit = int(request.args.get("limit", 30))
    except (TypeError, ValueError):
        limit = 30
    try:
        offset = int(request.args.get("offset", 0))
    except (TypeError, ValueError):
        offset = 0
    prefix = request.args.get("prefix") or None
    return jsonify(list_output_images(prefix=prefix, limit=limit, offset=offset))


@api_bp.get("/images/<path:filename>")
def serve_image(filename):
    """提供已生成图片的静态文件访问"""
    # 显式校验：只保留文件名，防止路径穿越
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name != filename:
        raise ValidationError("无效的文件名")
    return send_from_directory(str(settings.OUTPUT_DIR), safe_name)
