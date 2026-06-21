/**
 * 后台任务队列：图片生成/编辑不阻塞 UI，完成后绿色弹窗通知。
 *
 * 使用方式：
 *   enqueueTask({ endpoint, payload, prompt, previewPrefix })
 */
import { apiPost, isAbort } from '../api.js';
import { createEl, dismissAllToasts, showSuccess, showError, createTrackedBlobUrl, revokeTrackedUrl } from '../core/util.js';
import { showPreview } from './preview.js';
import { refreshActiveHistory } from './history.js';
import { saveRecord } from '../core/db.js';

const TASK_TIMEOUT = 60_000; // 1 分钟超时

let taskId = 0;
const tasks = new Map(); // id -> { id, status, prompt, url, error, el, abortController, opts }
let panelEl = null;

export function enqueueTask(opts) {
  const id = ++taskId;
  const abortController = new AbortController();
  const task = {
    id,
    status: 'pending',
    prompt: opts.prompt,
    url: null,
    error: null,
    el: null,
    previewPrefix: opts.previewPrefix,
    abortController,
    opts,        // 保存原始参数，用于重试
  };
  tasks.set(id, task);

  dismissAllToasts();
  renderTaskPanel();
  renderTaskItem(task);
  runTask(task);

  return id;
}

function cancelTask(id) {
  const task = tasks.get(id);
  if (!task || task.status === 'done' || task.status === 'error') return;
  task.abortController.abort();
  task.status = 'cancelled';
  task.error = '已取消';
  updateTaskItem(task);
}

function retryTask(id) {
  const task = tasks.get(id);
  if (!task) return;
  // 重置状态
  task.status = 'pending';
  task.error = null;
  task.url = null;
  task.abortController = new AbortController();
  updateTaskItem(task);
  runTask(task);
}

async function runTask(task) {
  const opts = task.opts;
  task.status = 'running';
  updateTaskItem(task);

  // 超时计时器
  const timeoutId = setTimeout(() => {
    if (task.status === 'running') {
      task.abortController.abort();
      task.status = 'error';
      task.error = '生成超时（1分钟），请重试';
      updateTaskItem(task);
      showError(`任务 #${task.id} 超时`, 8000);
    }
  }, TASK_TIMEOUT);

  try {
    const data = await apiPost(opts.endpoint, opts.payload, { signal: task.abortController.signal });
    clearTimeout(timeoutId);

    if (task.status !== 'running') return; // 已被取消或超时

    task.status = 'done';
    // 后端返回 base64，转为 blob URL 用于展示
    if (data.image_base64) {
      const bytes = atob(data.image_base64);
      const arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob = new Blob([arr], { type: 'image/png' });
      task.url = createTrackedBlobUrl(blob);
      task.imageBase64 = data.image_base64;
    } else {
      task.url = data.url;
    }
    updateTaskItem(task);

    // 先生成记录 ID，确保预览区的记录有 id（删除需要）
    const recordId = Date.now().toString() + '-' + Math.random().toString(36).slice(2, 6);
    const record = {
      id: recordId,
      mode: opts.payload.image_path || opts.payload.image_base64 ? 'edit' : 'text2img',
      category: opts.payload.category || null,
      prompt: opts.prompt,
      image_base64: task.imageBase64 || null,
      image_url: task.url,
      params: {
        model: opts.payload.model,
        size: opts.payload.size,
        steps: opts.payload.steps,
        cfg_scale: opts.payload.cfg_scale,
        seed: opts.payload.seed,
        text_mode: opts.payload.text_mode,
      },
      created_at: new Date().toISOString(),
    };

    showPreview(opts.previewPrefix, task.url, record);
    showSuccess(`任务 #${task.id} 完成！图片已生成`, 5000);

    // 保存到 IndexedDB
    saveRecord(record).catch(e => {
      console.warn('保存历史失败:', e);
      showError('图片已生成但保存到历史失败');
    });

    refreshActiveHistory();
  } catch (e) {
    clearTimeout(timeoutId);
    if (isAbort(e)) return;

    task.status = 'error';
    task.error = buildErrorMessage(e);
    updateTaskItem(task);

    // 详细错误日志（保留在控制台，toast 消失后仍可查看）
    console.error(`[任务 #${task.id}] 生成失败`, {
      prompt: opts.prompt,
      endpoint: opts.endpoint,
      error: task.error,
      status: e.status,
      upstreamStatus: e.upstreamStatus,
      code: e.code,
      raw: e,
    });
    showError(`任务 #${task.id} 失败：${task.error}`, 8000);
  }
}

function getPanel() {
  if (panelEl) return panelEl;
  panelEl = createEl('div', { class: 'task-panel', id: 'taskPanel' });
  document.body.appendChild(panelEl);
  return panelEl;
}

function renderTaskPanel() {
  const panel = getPanel();
  while (tasks.size > 10) {
    const oldest = tasks.keys().next().value;
    const t = tasks.get(oldest);
    if (t && t.status === 'running') t.abortController.abort();
    if (t && t.el && t.el.parentNode) t.el.parentNode.removeChild(t.el);
    if (t) revokeTrackedUrl(t.url);
    tasks.delete(oldest);
  }
  updatePanelVisibility();
}

function updatePanelVisibility() {
  const panel = getPanel();
  panel.classList.toggle('has-tasks', tasks.size > 0);
}

function renderTaskItem(task) {
  const panel = getPanel();

  const cancelBtn = createEl('button', {
    class: 'task-item-cancel',
    title: '取消任务',
  }, '✕');
  cancelBtn.addEventListener('click', () => cancelTask(task.id));

  const retryBtn = createEl('button', {
    class: 'task-item-retry',
    title: '重试',
  }, '↻');
  retryBtn.addEventListener('click', () => retryTask(task.id));
  retryBtn.style.display = 'none';

  const item = createEl('div', { class: 'task-item', id: `task-${task.id}`, dataset: { status: task.status } }, [
    createEl('div', { class: 'task-item-header' }, [
      createEl('span', { class: 'task-item-id' }, `#${task.id}`),
      createEl('span', { class: 'task-item-status' }, getStatusText(task.status)),
      createEl('div', { class: 'task-item-actions' }, [retryBtn, cancelBtn]),
    ]),
    createEl('div', { class: 'task-item-prompt' }, task.prompt.slice(0, 60)),
    createEl('div', { class: 'task-item-bar-wrap' }, [
      createEl('div', { class: 'task-item-bar' }),
    ]),
  ]);

  task.el = item;
  task._retryBtn = retryBtn;
  task._cancelBtn = cancelBtn;
  panel.appendChild(item);
}

function updateTaskItem(task) {
  if (!task.el) return;
  const el = task.el;
  el.dataset.status = task.status;

  const statusEl = el.querySelector('.task-item-status');
  if (statusEl) statusEl.textContent = getStatusText(task.status);

  // 错误时显示错误原因
  let errEl = el.querySelector('.task-item-error');
  if (task.status === 'error' && task.error) {
    if (!errEl) {
      errEl = createEl('div', { class: 'task-item-error' });
      el.appendChild(errEl);
    }
    errEl.textContent = task.error;
    errEl.style.display = '';
  } else if (errEl) {
    errEl.style.display = 'none';
  }

  // 按钮显隐
  const isTerminal = task.status === 'done' || task.status === 'error' || task.status === 'cancelled';
  if (task._cancelBtn) task._cancelBtn.style.display = isTerminal ? 'none' : '';
  if (task._retryBtn) task._retryBtn.style.display = task.status === 'error' ? '' : 'none';

  const bar = el.querySelector('.task-item-bar');
  if (bar) {
    bar.style.width = task.status === 'done' ? '100%' : task.status === 'error' ? '100%' : '60%';
  }

  updatePanelVisibility();
  scheduleAutoHide(task);
}

function scheduleAutoHide(task) {
  if (task.status === 'done') {
    setTimeout(() => fadeAndRemove(task), 5000);
  } else if (task.status === 'error' || task.status === 'cancelled') {
    // 错误/取消的任务 3 秒后自动清除（给用户短暂看到错误信息）
    setTimeout(() => fadeAndRemove(task), 3000);
  }
}

function fadeAndRemove(task) {
  if (!task.el || !task.el.parentNode) {
    // 已被移除，只清理数据
    revokeTrackedUrl(task.url);
    tasks.delete(task.id);
    updatePanelVisibility();
    return;
  }
  task.el.classList.add('fading');
  setTimeout(() => {
    if (task.el && task.el.parentNode) {
      task.el.parentNode.removeChild(task.el);
      task.el = null;
    }
    revokeTrackedUrl(task.url);
    task.url = null;
    tasks.delete(task.id);
    updatePanelVisibility();
  }, 600);
}

/** 根据错误码生成用户友好的错误信息 */
function buildErrorMessage(e) {
  const msg = e.message || '请求失败';
  const status = e.upstreamStatus || e.status;

  // 上游 API 错误码映射
  const tips = {
    400: '请求参数有误',
    401: 'API Key 无效，请检查设置',
    402: '账户余额不足',
    404: '请求路径不正确',
    429: '请求过于频繁，请稍后重试',
    451: '请求内容未通过审核',
    500: '服务器内部错误，请稍后重试',
    503: '服务器繁忙，请稍后重试',
  };

  if (status && tips[status]) {
    return `[${status}] ${tips[status]}：${msg}`;
  }
  return msg;
}

function getStatusText(status) {
  return {
    pending: '排队中',
    running: '生成中…',
    done: '✅ 完成',
    error: '❌ 失败',
    cancelled: '⏹ 已取消',
  }[status] || status;
}

export function initTaskQueue() {
  getPanel();
}
