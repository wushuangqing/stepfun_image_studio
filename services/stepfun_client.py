"""
StepFun API 客户端封装。
开源本地版：API Key 和 Base URL 由前端用户通过 Header 传入，后端不存储。
"""
import atexit
import json
import logging
import threading
from collections import OrderedDict

import httpx
from openai import OpenAI

from config import settings
from errors import UpstreamAPIError

log = logging.getLogger(__name__)

# ─── 客户端 LRU 缓存（防止内存泄漏）───

_CLIENT_MAX_SIZE = 32

_lock = threading.Lock()
_clients: OrderedDict[str, OpenAI] = OrderedDict()

# httpx 客户端（连接池复用）
_http: httpx.Client | None = None


def _cache_key(api_key: str, base_url: str) -> str:
    return f"{api_key}|{base_url}"


def _close_client(client: OpenAI):
    """安全关闭 OpenAI 客户端底层的 httpx 连接池"""
    try:
        http_client = getattr(client, '_client', None) or getattr(client, 'http_client', None)
        if http_client and hasattr(http_client, 'close'):
            http_client.close()
    except Exception:
        pass


def _evict_oldest():
    """淘汰最久未使用的客户端（调用者须持有 _lock）"""
    while len(_clients) > _CLIENT_MAX_SIZE:
        _, old_client = _clients.popitem(last=False)
        _close_client(old_client)
        log.debug("LRU 淘汰一个 OpenAI 客户端，当前缓存数: %d", len(_clients))


def get_client(api_key: str, base_url: str = "") -> OpenAI:
    """获取或创建 OpenAI 客户端（按 api_key + base_url 缓存，LRU 淘汰）"""
    if not api_key:
        raise UpstreamAPIError("请先在页面右上角设置 API Key")
    if not base_url:
        base_url = settings.BASE_URL
    key = _cache_key(api_key, base_url)
    if key not in _clients:
        with _lock:
            if key not in _clients:
                _clients[key] = OpenAI(
                    api_key=api_key,
                    base_url=base_url,
                    timeout=settings.GENERATE_TIMEOUT,
                    http_client=httpx.Client(trust_env=False),
                )
                _evict_oldest()
            else:
                _clients.move_to_end(key)
    else:
        with _lock:
            _clients.move_to_end(key)
    return _clients[key]


def _get_http() -> httpx.Client:
    global _http
    if _http is None:
        with _lock:
            if _http is None:
                _http = httpx.Client(
                    timeout=httpx.Timeout(connect=10, read=60, write=10, pool=10),
                    follow_redirects=True,
                    trust_env=False,
                )
    return _http


def _cleanup():
    """进程退出时关闭所有连接池"""
    global _http
    for _, client in _clients.items():
        _close_client(client)
    _clients.clear()
    if _http is not None:
        try:
            _http.close()
        except Exception:
            pass
        _http = None


atexit.register(_cleanup)


def _auth_headers(api_key: str) -> dict:
    return {"Authorization": f"Bearer {api_key}"}


def raw_get(path: str, api_key: str, base_url: str = "", *, timeout: int | None = None) -> dict | list:
    """GET 请求到 StepFun API（基于 base_url 拼接 path）。"""
    if not base_url:
        base_url = settings.BASE_URL
    url = f"{base_url.rstrip('/')}{path}"
    try:
        resp = _get_http().get(
            url,
            headers=_auth_headers(api_key),
            timeout=timeout or 30,
        )
        resp.raise_for_status()
        return resp.json()
    except httpx.HTTPStatusError as e:
        raise UpstreamAPIError(_extract_http_error(e), status_code=502)
    except httpx.RequestError as e:
        raise UpstreamAPIError(f"网络错误: {e}")


def raw_get_direct(url: str, api_key: str, *, timeout: int | None = None) -> dict | list:
    """GET 请求完整 URL（不拼接 BASE_URL）。"""
    try:
        resp = _get_http().get(
            url,
            headers=_auth_headers(api_key),
            timeout=timeout or 30,
        )
        resp.raise_for_status()
        return resp.json()
    except httpx.HTTPStatusError as e:
        raise UpstreamAPIError(_extract_http_error(e), status_code=502)
    except httpx.RequestError as e:
        raise UpstreamAPIError(f"网络错误: {e}")


def download_url(url: str, *, timeout: int | None = None) -> bytes:
    """下载任意 URL 的原始字节。"""
    try:
        resp = _get_http().get(
            url,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=timeout or settings.DOWNLOAD_TIMEOUT,
            follow_redirects=True,
        )
        resp.raise_for_status()
        return resp.content
    except httpx.HTTPStatusError as e:
        raise UpstreamAPIError(f"下载失败 (HTTP {e.response.status_code}): {e.response.reason_phrase}", status_code=502)
    except httpx.RequestError as e:
        raise UpstreamAPIError(f"下载失败: {e}")


def _extract_http_error(e: httpx.HTTPStatusError) -> str:
    """从 HTTPStatusError 提取友好的错误消息"""
    try:
        err_json = e.response.json()
        err_obj = err_json.get('error', {})
        if isinstance(err_obj, dict):
            msg = err_obj.get('message', e.response.text[:200])
        else:
            msg = str(err_obj)[:200]
        return f"HTTP {e.response.status_code}: {msg}"
    except (json.JSONDecodeError, AttributeError, KeyError):
        return f"HTTP {e.response.status_code}: {e.response.text[:200]}"
