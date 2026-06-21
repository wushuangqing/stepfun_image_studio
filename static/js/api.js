/**
 * API 调用层：统一 fetch 包装，自动注入 X-API-Key Header
 */

/** 解析 fetch 响应为 JSON；非 2xx 抛 ApiError */
async function parseResponse(res) {
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) throw new ApiError(`服务器错误 (HTTP ${res.status})`, res.status, 'parse_error');
      throw new ApiError('响应格式错误', res.status, 'parse_error');
    }
  }
  if (!res.ok) {
    const err = new ApiError(data?.error || `HTTP ${res.status}`, res.status, data?.code || 'http_error');
    if (data?.upstream_status) err.upstreamStatus = data.upstream_status;
    throw err;
  }
  return data;
}

export class ApiError extends Error {
  constructor(message, status = 500, code = 'unknown') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isAbort(err) {
  return err?.name === 'AbortError';
}

/** 获取用户设置的 API Key */
export function getApiKey() {
  return localStorage.getItem('stepfun_api_key') || '';
}

/** 获取用户设置的 BASE_URL */
export function getBaseUrl() {
  return localStorage.getItem('stepfun_base_url') || 'https://api.stepfun.com/step_plan/v1';
}

/** 构建包含 API Key + Base URL 的请求头 */
function authHeaders(extra = {}) {
  const key = getApiKey();
  if (key) extra['X-API-Key'] = key;
  const baseUrl = getBaseUrl();
  if (baseUrl) extra['X-Base-URL'] = baseUrl;
  return extra;
}

/**
 * GET 请求
 */
export async function apiGet(url, signal) {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'same-origin',
    headers: authHeaders(),
    signal,
  });
  return parseResponse(res);
}

/**
 * POST 请求
 */
export async function apiPost(url, body, opts = {}) {
  const { isFormData = false, signal } = opts;
  const fetchOpts = {
    method: 'POST',
    credentials: 'same-origin',
    signal,
    headers: authHeaders(isFormData ? {} : { 'Content-Type': 'application/json' }),
  };
  if (isFormData) {
    fetchOpts.body = body;
  } else {
    fetchOpts.body = JSON.stringify(body);
  }
  const res = await fetch(url, fetchOpts);
  return parseResponse(res);
}
