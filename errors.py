"""
统一异常类 + Flask 错误处理器。
所有路由抛这些异常即可返回结构化 JSON 响应。
"""
import logging
from typing import Any

from flask import jsonify

log = logging.getLogger(__name__)


class AppError(Exception):
    """应用级异常基类。子类指定 status_code 和错误码。"""
    status_code: int = 500
    code: str = "internal_error"

    def __init__(self, message: str, *, status_code: int | None = None, code: str | None = None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if code is not None:
            self.code = code


class ValidationError(AppError):
    status_code = 400
    code = "validation_error"


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"


class UpstreamAPIError(AppError):
    """StepFun 等上游 API 失败"""
    status_code = 502
    code = "upstream_error"

    def __init__(self, message: str, *, upstream_status: int | None = None, **kwargs):
        super().__init__(message, **kwargs)
        self.upstream_status = upstream_status


class PayloadTooLargeError(AppError):
    status_code = 413
    code = "payload_too_large"


def to_error_response(err: AppError) -> tuple[Any, int]:
    body = {"error": err.message, "code": err.code}
    if isinstance(err, UpstreamAPIError) and err.upstream_status:
        body["upstream_status"] = err.upstream_status
    return jsonify(body), err.status_code


def register_error_handlers(app):
    """注册到 Flask app"""

    @app.errorhandler(AppError)
    def _handle_app_error(e: AppError):
        return to_error_response(e)

    @app.errorhandler(404)
    def _handle_404(e):
        # 静态文件请求返回 Flask 默认行为，API 请求返回 JSON
        from flask import request
        if request.path.startswith('/api/'):
            return jsonify({"error": "资源不存在", "code": "not_found"}), 404
        return e

    @app.errorhandler(405)
    def _handle_405(e):
        return jsonify({"error": "方法不允许", "code": "method_not_allowed"}), 405

    @app.errorhandler(413)
    def _handle_413(e):
        return jsonify({"error": "上传文件过大", "code": "payload_too_large"}), 413

    @app.errorhandler(Exception)
    def _handle_unexpected(e: Exception):
        log.exception("未捕获异常: %s", e)
        return jsonify({"error": "服务器内部错误，请稍后重试", "code": "internal_error"}), 500