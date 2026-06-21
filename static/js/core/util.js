/**
 * 工具函数：转义、DOM 创建、Toast、键盘事件
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

/** 转义 HTML 特殊字符，用于安全插入文本到 innerHTML */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"'`=/]/g, (c) => HTML_ESCAPE_MAP[c]);
}

/** 转义 HTML 属性值（额外转义引号） */
export function escapeAttr(str) {
  return escapeHtml(str);
}

/**
 * 创建 DOM 元素的辅助函数
 * @param {string} tag - 标签名
 * @param {Object} props - 属性/事件
 * @param {(Node|string)[]} children - 子节点
 */
export function createEl(tag, props = {}, children = []) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class' || key === 'className') {
      el.className = value;
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset' && typeof value === 'object') {
      Object.assign(el.dataset, value);
    } else if (key in el && typeof value !== 'string') {
      try {
        el[key] = value;
      } catch {
        el.setAttribute(key, String(value));
      }
    } else if (key === 'value' && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT')) {
      // 表单元素的 value 必须是属性赋值（setAttribute 是默认值，不反映用户编辑）
      el.value = value;
    } else {
      el.setAttribute(key, String(value));
    }
  }
  // 归一化 children：允许字符串、Node、数组
  const list = Array.isArray(children)
    ? children
    : (children === null || children === undefined ? [] : [children]);
  for (const item of list) {
    if (item === null || item === undefined || item === false) continue;
    if (Array.isArray(item)) {
      for (const sub of item) {
        if (sub === null || sub === undefined || sub === false) continue;
        el.appendChild(typeof sub === 'string' ? document.createTextNode(sub) : sub);
      }
    } else {
      el.appendChild(typeof item === 'string' ? document.createTextNode(item) : item);
    }
  }
  return el;
}

/** Toast 通知 */
const toasts = {};

export function showError(msg, duration = 5000) {
  showToast('errorToast', msg, duration);
}
export function showSuccess(msg, duration = 4000) {
  showToast('successToast', msg, duration);
}
/** 清除所有已显示的 Toast（新任务启动时调用） */
export function dismissAllToasts() {
  for (const [id, timer] of Object.entries(toasts)) {
    clearTimeout(timer);
    const el = document.getElementById(id);
    if (el) el.classList.remove('show');
  }
  Object.keys(toasts).forEach(k => delete toasts[k]);
}

function showToast(id, msg, duration) {
  const el = document.getElementById(id);
  if (!el) return;
  if (toasts[id]) clearTimeout(toasts[id]);
  el.textContent = msg;
  el.classList.add('show');
  el.setAttribute('aria-live', 'assertive');
  toasts[id] = setTimeout(() => {
    el.classList.remove('show');
    delete toasts[id];
  }, duration);
}

/** 获取元素的值（安全） */
export function getVal(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

/** 防抖函数 */
export function debounce(fn, ms = 200) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

/** Tab 键焦点陷阱（用于弹窗） */
export function trapFocus(container) {
  const focusable = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (focusable.length === 0) return () => {};
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  function onKey(e) {
    if (e.key !== 'Tab') return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  container.addEventListener('keydown', onKey);
  first.focus();
  return () => container.removeEventListener('keydown', onKey);
}

/** 文件名清理（防目录穿越） */
export function sanitizeFilename(name) {
  if (!name) return 'file';
  return name.replace(/[\\\/]/g, '_').replace(/\.\.+/g, '.').slice(0, 200) || 'file';
}

// ─── Blob URL 管理（防止内存泄漏）───

const trackedUrls = new Set();   // 所有已创建的 blob URL
const elementUrls = new WeakMap(); // element → blobUrl（用于按元素撤销）

/** 创建已追踪的 blob URL */
export function createTrackedBlobUrl(blob) {
  const url = URL.createObjectURL(blob);
  trackedUrls.add(url);
  return url;
}

/** 从 base64 创建 blob URL（已追踪） */
export function base64ToBlobUrl(b64) {
  try {
    const bytes = atob(b64);
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    return createTrackedBlobUrl(new Blob([arr], { type: 'image/png' }));
  } catch { return ''; }
}

/** 获取记录的图片 URL（优先 base64 → blob URL，回退 image_url） */
export function getRecordUrl(record) {
  if (record.image_base64) {
    return base64ToBlobUrl(record.image_base64);
  }
  return record.image_url || '';
}

/** 撤销单个 blob URL */
export function revokeTrackedUrl(url) {
  if (url && url.startsWith('blob:') && trackedUrls.has(url)) {
    URL.revokeObjectURL(url);
    trackedUrls.delete(url);
  }
}

/** 撤销元素关联的 blob URL */
export function revokeBlobUrl(el) {
  const url = elementUrls.get(el);
  if (url) {
    revokeTrackedUrl(url);
    elementUrls.delete(el);
  }
}

/** 将 blob URL 关联到元素（用于按元素撤销） */
export function bindBlobUrlToElement(el, url) {
  if (url && url.startsWith('blob:')) {
    elementUrls.set(el, url);
  }
}

/** 批量撤销容器内所有 img 元素的 blob URL */
export function revokeAllBlobUrls(container) {
  container.querySelectorAll('img').forEach(img => {
    const url = elementUrls.get(img);
    if (url) {
      revokeTrackedUrl(url);
      elementUrls.delete(img);
    }
  });
}

/** 撤销所有已追踪的 blob URL（极端清理用） */
export function revokeAllTrackedUrls() {
  for (const url of trackedUrls) {
    URL.revokeObjectURL(url);
  }
  trackedUrls.clear();
}

