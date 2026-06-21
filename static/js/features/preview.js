/**
 * 预览区管理：共用一个 preview-area，根据当前 tab 前缀切换
 * 图片悬浮显示操作栏（下载/复制提示词/全屏/详情/编辑）
 */
import { createEl, showSuccess, showError, revokeTrackedUrl, base64ToBlobUrl } from '../core/util.js';
import { state as appState } from '../core/state.js';
import { deleteRecord } from '../core/db.js';
import { getApiKey } from '../api.js';

let activePrefix = 't2i';
let currentRecord = null; // 当前预览的记录（用于复制提示词等）
let currentUrl = '';       // 预览区自己拥有的 blob URL（独立于记录的 _blobUrl）

/** 初始化预览区空状态引导 */
export function initPreview() {
  const placeholder = document.getElementById('preview-placeholder');
  if (!placeholder) return;

  if (!getApiKey()) {
    placeholder.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>
      <p style="font-size:13px;opacity:.6;margin-bottom:8px">请先设置 API Key</p>
      <p style="font-size:11px;opacity:.3">点击右上角 ⚙️ 设置按钮开始</p>
    `;
  } else {
    placeholder.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
      <p id="preview-placeholder-text" style="opacity:.35">输入描述后点击生成</p>
    `;
  }
}

export function setActivePrefix(prefix) {
  activePrefix = prefix;
  const text = document.getElementById('preview-placeholder-text');
  if (text) {
    text.textContent = prefix === 't2i' ? '输入描述后点击生成' : '上传图片后描述修改需求';
  }
  const loadingText = document.getElementById('preview-loading-text');
  if (loadingText) {
    loadingText.textContent = prefix === 't2i' ? 'AI 正在绘制中...' : 'AI 正在编辑中...';
  }
}

export function getActivePrefix() {
  return activePrefix;
}

/**
 * 显示预览图
 * 预览区从 base64 创建独立的 blob URL，生命周期由预览区自己管理。
 * 不依赖记录的 _blobUrl，不受 loadHistory 刷新影响。
 */
export function showPreview(prefix, url, record) {
  if (prefix !== activePrefix) return;

  const area = document.getElementById('preview-area');
  if (!area) return;

  // 撤销上一张预览图的 blob URL
  revokeTrackedUrl(currentUrl);

  currentRecord = record || null;

  // 从 base64 创建预览区独立的 blob URL
  if (record?.image_base64) {
    currentUrl = base64ToBlobUrl(record.image_base64);
  } else {
    // 无 base64 时（如 task-queue 刚生成），直接用传入的 url
    currentUrl = url;
  }

  // 找到或创建 img 元素
  let img = area.querySelector('img.preview-img');
  if (!img) {
    img = createEl('img', { class: 'preview-img', alt: '生成结果' });
    area.insertBefore(img, area.firstChild);
  }
  img.src = currentUrl;
  img.style.cursor = 'zoom-in';
  img.onclick = () => openFullscreen(currentUrl);
  area.classList.add('has-image');

  // 每次显示新图片时重建操作栏，确保回调引用最新的 currentUrl / currentRecord
  const oldBar = area.querySelector('.preview-actions');
  if (oldBar) oldBar.remove();
  area.appendChild(buildActions());
}

function buildActions() {
  const bar = createEl('div', { class: 'preview-actions' });

  bar.appendChild(createActionButton('download',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    '下载图片',
    () => downloadImage(currentUrl)
  ));

  bar.appendChild(createActionButton('copy',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    '填充提示词',
    () => copyPrompt()
  ));

  bar.appendChild(createActionButton('detail',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    '查看详情',
    () => { if (currentRecord) window.dispatchEvent(new CustomEvent('show-detail', { detail: { ...currentRecord, _previewUrl: currentUrl } })); }
  ));

  bar.appendChild(createActionButton('edit',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>',
    '用这张图编辑',
    () => sendToEdit()
  ));

  bar.appendChild(createActionButton('fullscreen',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    '全屏查看',
    () => openFullscreen(currentUrl)
  ));

  bar.appendChild(createActionButton('delete',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
    '删除此图',
    () => deleteCurrentRecord()
  ));

  return bar;
}

/** 将当前预览图发送到编辑模式 */
function sendToEdit() {
  if (!currentRecord) return;

  // 直接用 base64 构建 data URI
  if (currentRecord.image_base64) {
    appState.edit.uploadedImagePath = `data:image/png;base64,${currentRecord.image_base64}`;
  }

  // 切换到编辑模式
  document.querySelector('.mode-btn[data-mode="edit"]')?.click();
  document.querySelector('.sidebar-tab[data-tab="edit"]')?.click();

  // 更新上传区 UI
  const zone = document.getElementById('upload-zone');
  const textEl = document.getElementById('upload-text');
  if (zone && textEl) {
    zone.classList.add('has-file');
    textEl.replaceChildren(createEl('span', { class: 'file-name' }, '✓ 已选择历史图片'));
    const old = zone.querySelector('.upload-preview');
    if (old) old.remove();
    zone.appendChild(createEl('img', { class: 'upload-preview', src: currentUrl, alt: '预览' }));
  }

  showSuccess('已加载图片到编辑模式');
}

/** 删除当前预览的记录（自定义确认弹窗） */
function deleteCurrentRecord() {
  if (!currentRecord) return;

  const overlay = createEl('div', { class: 'modal-overlay', style: 'display:flex' });
  const modal = createEl('div', { class: 'modal modal--confirm' });

  modal.appendChild(
    createEl('div', { class: 'modal-body' }, [
      createEl('span', { class: 'modal-icon' }, '🗑️'),
      createEl('p', { class: 'modal-msg' }, '确定删除这张图片？删除后无法恢复。'),
    ])
  );

  const footer = createEl('div', { class: 'modal-footer' });
  const cancelBtn = createEl('button', { class: 'btn btn--ghost' }, '取消');
  const confirmBtn = createEl('button', { class: 'btn btn--primary', style: 'background:var(--danger);border-color:var(--danger)' }, '确认删除');

  function cleanup() {
    document.removeEventListener('keydown', onEsc);
    overlay.remove();
  }

  function onEsc(ev) {
    if (ev.key === 'Escape') cleanup();
  }

  cancelBtn.addEventListener('click', cleanup);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) cleanup(); });
  document.addEventListener('keydown', onEsc);

  confirmBtn.addEventListener('click', async () => {
    cleanup();
    try {
      if (currentRecord.id) {
        await deleteRecord(currentRecord.id);
      }
      const area = document.getElementById('preview-area');
      if (area) {
        const img = area.querySelector('.preview-img');
        if (img) img.remove();
        const actions = area.querySelector('.preview-actions');
        if (actions) actions.remove();
        area.classList.remove('has-image');
      }
      revokeTrackedUrl(currentUrl);
      currentRecord = null;
      currentUrl = '';
      showSuccess('已删除');
      window.dispatchEvent(new CustomEvent('refresh-history'));
    } catch (e) {
      showError('删除失败');
      console.error(e);
    }
  });
  footer.appendChild(cancelBtn);
  footer.appendChild(confirmBtn);
  modal.appendChild(footer);

  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

function createActionButton(action, svgHtml, tooltip, onClick) {
  const btn = createEl('button', {
    class: 'preview-action-btn',
    type: 'button',
    dataset: { action },
  });
  btn.innerHTML = svgHtml;
  btn.appendChild(createEl('span', { class: 'tooltip' }, tooltip));
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

async function downloadImage(url) {
  try {
    const resp = await fetch(url);
    const blob = await resp.blob();
    const blobUrl = base64ToBlobUrl(await blobToBase64(blob));
    const a = document.createElement('a');
    a.href = blobUrl;
    const promptPart = currentRecord?.prompt?.replace(/[\n\r\/\\:*?"<>|]/g, '').slice(0, 20).trim() || 'image';
    const ts = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    a.download = `${promptPart}-${ts}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    revokeTrackedUrl(blobUrl);
  } catch (e) {
    console.error('下载失败:', e);
    showError('下载失败');
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function copyPrompt() {
  if (!currentRecord?.prompt) return;
  const textareaId = activePrefix === 't2i' ? 't2i-prompt' : 'ed-prompt';
  const ta = document.getElementById(textareaId);
  if (ta) {
    ta.value = currentRecord.prompt;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus();
    showSuccess('已填充到描述框');
  }
}

function openFullscreen(url) {
  const overlay = createEl('div', {
    class: 'fullscreen-overlay',
    style: 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;cursor:zoom-out;animation:fadeIn .2s',
  });
  const img = createEl('img', {
    src: url,
    style: 'max-width:95vw;max-height:95vh;object-fit:contain;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,.5)',
  });
  overlay.appendChild(img);

  function cleanup() {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  }

  function onKey(e) {
    if (e.key === 'Escape') cleanup();
  }

  overlay.addEventListener('click', (e) => {
    e.stopPropagation();
    cleanup();
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
}
