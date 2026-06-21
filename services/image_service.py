"""
图像生成服务：text2img / edit 两个核心 API 业务逻辑。
开源本地版：返回 base64 图片数据，不做文件持久化。
"""
import base64
from contextlib import contextmanager

from config import settings
from errors import UpstreamAPIError, ValidationError
from services.stepfun_client import download_url, get_client
from utils import validators


@contextmanager
def _api_call(operation: str):
    """统一处理上游 API 调用的异常转换。

    Args:
        operation: 操作描述（如 "文生图"、"图片编辑"），拼入错误消息。
    """
    try:
        yield
    except Exception as e:
        msg, upstream_status = _extract_error_detail(e)
        raise UpstreamAPIError(
            f"StepFun {operation}失败: {msg}",
            upstream_status=upstream_status,
        ) from e

# 模型白名单
T2I_MODELS = {"step-image-edit-2"}
EDIT_MODELS = {"step-image-edit-2"}

# step_plan 部署支持的尺寸
USER_FACING_SIZES = {"1024x1024", "768x1360", "896x1184", "1360x768", "1184x896"}
T2I_SIZES = USER_FACING_SIZES
EDIT_SIZES = USER_FACING_SIZES

# step-image-edit-2 的 size 语义是 "height x width"
SIZE_TO_API_SIZE = {
    "1024x1024": "1024x1024",
    "768x1360":  "1360x768",
    "896x1184":  "1184x896",
    "1360x768":  "768x1360",
    "1184x896":  "896x1184",
}


def _convert_size(user_size: str) -> str:
    return SIZE_TO_API_SIZE.get(user_size, user_size)


def _require_prompt(data: dict) -> str:
    prompt = (data.get("prompt") or "").strip()
    if not prompt:
        raise ValidationError("prompt 不能为空")
    if len(prompt) > 512:
        raise ValidationError("prompt 过长（step-image-edit-2 上限 512 字符）")
    return prompt


def generate_text2img(data: dict, api_key: str, base_url: str = "") -> dict:
    """文生图，返回 {image_base64, seed}"""
    prompt = _require_prompt(data)
    model = validators.validate_model(data.get("model"), T2I_MODELS, settings.DEFAULT_MODEL)
    user_size = validators.validate_size(data.get("size"), T2I_SIZES, "1024x1024")
    api_size = _convert_size(user_size)
    cfg_scale = validators.validate_cfg_scale(data.get("cfg_scale"), default=1.0)
    steps = validators.validate_steps(data.get("steps"), default=8, max_val=50)
    seed = validators.validate_seed(data.get("seed"))
    negative_prompt = (data.get("negative_prompt") or "").strip() or None
    text_mode = bool(data.get("text_mode"))

    extra = {"cfg_scale": cfg_scale, "steps": steps}
    if seed is not None:
        extra["seed"] = seed
    if negative_prompt:
        extra["negative_prompt"] = negative_prompt
    if text_mode:
        extra["text_mode"] = True

    with _api_call("文生图"):
        result = get_client(api_key, base_url).images.generate(
            model=model,
            prompt=prompt,
            response_format="b64_json",
            size=api_size,
            n=1,
            extra_body=extra,
        )

    img = result.data[0]
    return {
        "image_base64": img.b64_json,
        "seed": getattr(img, "seed", None),
    }


def generate_edit(data: dict, api_key: str, base_url: str = "") -> dict:
    """图片编辑，返回 {image_base64, seed}"""
    prompt = _require_prompt(data)
    image_base64 = data.get("image_base64") or ""
    image_path = (data.get("image_path") or "").strip()

    if not image_base64 and not image_path:
        raise ValidationError("请提供 image_base64 或 image_path")

    model = validators.validate_model(data.get("model"), EDIT_MODELS, settings.DEFAULT_MODEL)
    cfg_scale = validators.validate_cfg_scale(data.get("cfg_scale"), default=1.0)
    steps = validators.validate_steps(data.get("steps"), default=8, max_val=50)
    seed = validators.validate_seed(data.get("seed"))
    negative_prompt = (data.get("negative_prompt") or "").strip() or None
    text_mode = bool(data.get("text_mode"))

    extra = {"cfg_scale": cfg_scale, "steps": steps}
    if seed is not None:
        extra["seed"] = seed
    if negative_prompt:
        extra["negative_prompt"] = negative_prompt
    if text_mode:
        extra["text_mode"] = True

    # 准备图片文件
    import io
    if image_base64:
        img_bytes = base64.b64decode(image_base64)
    elif image_path:
        if image_path.startswith("http://") or image_path.startswith("https://"):
            img_bytes = download_url(image_path)
        elif image_path.startswith("data:"):
            _, b64data = image_path.split(",", 1)
            img_bytes = base64.b64decode(b64data)
        else:
            raise ValidationError("image_path 仅支持 http/https URL 或 data URI")

    from services.file_service import guess_mime
    mime = guess_mime(img_bytes)
    ext = {"image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp"}.get(mime, "png")
    image_file = io.BytesIO(img_bytes)
    image_file.name = f"input.{ext}"

    try:
        with _api_call("图片编辑"):
            result = get_client(api_key, base_url).images.edit(
                model=model,
                image=image_file,
                prompt=prompt,
                response_format="b64_json",
                extra_body=extra,
            )
    finally:
        image_file.close()

    img = result.data[0]
    return {
        "image_base64": img.b64_json,
        "seed": getattr(img, "seed", None),
    }


def _extract_error_detail(e: Exception) -> tuple[str, int | None]:
    """从 OpenAI SDK / httpx 异常中提取详细错误信息和上游 HTTP 状态码。

    Returns:
        (message, upstream_status) — upstream_status 可能为 None
    """
    response = getattr(e, 'response', None)
    upstream_status = None
    if response is not None:
        upstream_status = getattr(response, 'status_code', None)
        try:
            body = response.json()
            err_obj = body.get('error', {})
            if isinstance(err_obj, dict):
                msg = err_obj.get('message', '')
                code = err_obj.get('code', '')
                if msg:
                    detail = f"{msg} (code: {code})" if code else msg
                    return detail, upstream_status
            elif isinstance(err_obj, str) and err_obj:
                return err_obj, upstream_status
        except Exception:
            pass
        text = getattr(response, 'text', '')
        if text:
            return text[:200], upstream_status
    if hasattr(e, 'response') and hasattr(e.response, 'text'):
        return e.response.text[:200], upstream_status
    return str(e)[:200], upstream_status
