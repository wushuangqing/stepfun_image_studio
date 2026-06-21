/**
 * 历史记录：从 IndexedDB 加载，支持分页 + 图片详情 + 批量选择删除
 */
import { getRecordsByMode, deleteRecord, deleteRecords } from '../core/db.js';
import { createEl, escapeAttr, showError, showSuccess, createTrackedBlobUrl, revokeTrackedUrl, base64ToBlobUrl } from '../core/util.js';
import { state as appState } from '../core/state.js';
import { showPreview, getActivePrefix } from './preview.js';

const PER_PAGE = 15;

const pageState = {};
let batchMode = false;
const selectedIds = new Set();

function getState(prefix) {
  if (!pageState[prefix]) {
    pageState[prefix] = { page: 0, records: [] };
  }
  return pageState[prefix];
}

export function loadHistory(prefix) {
  // 清理其他模式的缓存记录，释放内存
  for (const key of Object.keys(pageState)) {
    if (key !== prefix) {
      // 撤销旧记录的 blob URL
      for (const r of pageState[key].records) {
        if (r._blobUrl) { revokeTrackedUrl(r._blobUrl); r._blobUrl = null; }
      }
      pageState[key].records = [];
      pageState[key].page = 0;
    }
  }
  const state = getState(prefix);
  state.page = 0;
  exitBatchMode();
  renderPage(prefix);
}

export function refreshActiveHistory() {
  const prefix = getActivePrefix();
  loadHistory(prefix);
}

// ─── 批量管理模式 ───
// 由 data-manager.js 通过 toggle-batch-mode 事件触发

window.addEventListener('toggle-batch-mode', () => {
  if (batchMode) {
    exitBatchMode();
    renderPage(getActivePrefix());
  } else {
    enterBatchMode();
  }
});

// 从预览区操作栏触发的详情弹窗
window.addEventListener('show-detail', (e) => {
  if (e.detail) showDetailModal(e.detail);
});

// 从预览区删除后刷新历史列表
window.addEventListener('refresh-history', () => {
  refreshActiveHistory();
});

function enterBatchMode() {
  batchMode = true;
  selectedIds.clear();
  renderBatchBar();
  renderPage(getActivePrefix());
}

function exitBatchMode() {
  batchMode = false;
  selectedIds.clear();
  removeBatchBar();
}

function toggleSelect(id) {
  if (selectedIds.has(id)) {
    selectedIds.delete(id);
  } else {
    selectedIds.add(id);
  }
  updateBatchBar();
  updateCheckboxes();
}

function selectAll(prefix) {
  const state = getState(prefix);
  const start = state.page * PER_PAGE;
  const pageRecords = state.records.slice(start, start + PER_PAGE);
  const allSelected = pageRecords.every(r => selectedIds.has(r.id));
  if (allSelected) {
    pageRecords.forEach(r => selectedIds.delete(r.id));
  } else {
    pageRecords.forEach(r => selectedIds.add(r.id));
  }
  updateBatchBar();
  updateCheckboxes();
}

function renderBatchBar() {
  removeBatchBar();
  const bar = createEl('div', { class: 'batch-bar', id: 'batchBar' });
  bar.appendChild(createEl('span', { class: 'batch-count', id: 'batchCount' }, '已选 0 项'));

  const selectAllBtn = createEl('button', { class: 'btn btn--ghost btn--sm' }, '全选');
  selectAllBtn.addEventListener('click', () => selectAll(getActivePrefix()));
  bar.appendChild(selectAllBtn);

  const deleteBtn = createEl('button', { class: 'btn btn--sm', style: 'background:var(--danger);color:#fff' }, '🗑 删除选中');
  deleteBtn.addEventListener('click', confirmBatchDelete);
  bar.appendChild(deleteBtn);

  const cancelBtn = createEl('button', { class: 'btn btn--ghost btn--sm' }, '取消');
  cancelBtn.addEventListener('click', () => {
    exitBatchMode();
    renderPage(getActivePrefix());
  });
  bar.appendChild(cancelBtn);

  document.querySelector('.history-panel')?.appendChild(bar);
}

function removeBatchBar() {
  document.getElementById('batchBar')?.remove();
}

function updateBatchBar() {
  const countEl = document.getElementById('batchCount');
  if (countEl) countEl.textContent = `已选 ${selectedIds.size} 项`;
}

function updateCheckboxes() {
  document.querySelectorAll('#history-grid .history-item').forEach(item => {
    const cb = item.querySelector('.batch-checkbox');
    if (cb) {
      cb.classList.toggle('selected', selectedIds.has(item.dataset.id));
    }
  });
}

async function confirmBatchDelete() {
  if (selectedIds.size === 0) {
    showError('请先选择要删除的记录');
    return;
  }

  const count = selectedIds.size;
  const overlay = createEl('div', { class: 'modal-overlay active' });
  const modal = createEl('div', { class: 'modal modal--settings', style: 'max-width:380px' });

  modal.appendChild(
    createEl('div', { class: 'modal-header' }, [
      createEl('h3', {}, [createEl('span', { class: 'modal-icon' }, '⚠️'), '确认删除']),
    ])
  );
  modal.appendChild(
    createEl('div', { class: 'modal-body' }, [
      createEl('p', { style: 'color:var(--text-2);font-size:13px;line-height:1.6' },
        `确定要删除选中的 ${count} 条记录吗？对应的图片数据将从 IndexedDB 中永久清除。`),
    ])
  );

  const footer = createEl('div', { class: 'modal-footer' });
  const cancelBtn = createEl('button', { class: 'btn btn--ghost' }, '取消');
  cancelBtn.addEventListener('click', () => overlay.remove());
  footer.appendChild(cancelBtn);

  const confirmBtn = createEl('button', { class: 'btn btn--primary', style: 'background:var(--danger)' }, `确认删除 ${count} 条`);
  confirmBtn.addEventListener('click', async () => {
    try {
      const ids = Array.from(selectedIds);
      await deleteRecords(ids);
      overlay.remove();
      showSuccess(`已删除 ${ids.length} 条记录`);
      exitBatchMode();
      refreshActiveHistory();
    } catch (e) {
      showError(`删除失败: ${e.message}`);
    }
  });
  footer.appendChild(confirmBtn);

  modal.appendChild(footer);
  overlay.appendChild(modal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

// ─── 渲染 ───

async function renderPage(prefix) {
  if (prefix !== getActivePrefix()) return;

  const grid = document.getElementById('history-grid');
  const pagerEl = document.getElementById('history-pager');
  const titleEl = document.getElementById('history-title');
  if (!grid) return;

  if (titleEl) {
    titleEl.textContent = prefix === 't2i' ? '生成历史' : '编辑历史';
  }

  const state = getState(prefix);
  const mode = prefix === 't2i' ? 'text2img' : 'edit';

  try {
    // 切换模式或翻页时，如果记录无缓存的 blob URL 则重新加载
    if (state.page === 0 || state.records.length === 0) {
      state.records = await getRecordsByMode(mode, 30);
    }

    const start = state.page * PER_PAGE;
    const pageRecords = state.records.slice(start, start + PER_PAGE);
    const total = state.records.length;

    // 清空 grid（不撤销 blob URL，因为记录的 _blobUrl 还在复用）
    grid.innerHTML = '';

    for (const record of pageRecords) {
      // 复用记录上缓存的 blob URL，没有则从 base64 创建
      if (!record._blobUrl && record.image_base64) {
        record._blobUrl = base64ToBlobUrl(record.image_base64);
      }
      const url = record._blobUrl || record.image_url || '';
      if (!url) continue;

      const name = record.prompt?.slice(0, 30) || '图片';
      const item = createEl('div', {
        class: 'history-item',
        dataset: { id: record.id },
      });

      // 批量选择遮罩
      if (batchMode) {
        const checkOverlay = createEl('div', {
          class: 'batch-checkbox' + (selectedIds.has(record.id) ? ' selected' : ''),
        });
        checkOverlay.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';
        checkOverlay.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleSelect(record.id);
        });
        item.appendChild(checkOverlay);
      }

      item.addEventListener('click', () => {
        if (batchMode) {
          toggleSelect(record.id);
        } else {
          showPreview(prefix, url, record);
        }
      });

      const img = createEl('img', { src: url, alt: escapeAttr(name), loading: 'lazy' });
      item.appendChild(img);

      // 信息区：提示词 + 时间
      const info = createEl('div', { class: 'history-item-info' });
      const promptLine = record.prompt?.replace(/\n/g, ' ').slice(0, 35) || '图片';
      info.appendChild(createEl('div', { class: 'history-item-prompt' }, promptLine));
      info.appendChild(createEl('div', { class: 'meta' }, new Date(record.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })));
      item.appendChild(info);

      grid.appendChild(item);
    }

    if (pagerEl) renderPagination(pagerEl, prefix, total);
  } catch (e) {
    console.error('加载历史失败:', e);
    grid.innerHTML = '';
  }
}

function renderPagination(container, prefix, total) {
  const totalPages = Math.ceil(total / PER_PAGE);
  const state = getState(prefix);
  container.innerHTML = '';
  if (totalPages <= 1) return;

  const prevBtn = createEl('button', { class: 'pager-btn', disabled: state.page <= 0 ? '' : undefined }, '‹');
  prevBtn.addEventListener('click', () => { if (state.page > 0) { state.page--; renderPage(prefix); } });
  container.appendChild(prevBtn);

  const maxVis = 7;
  let s = Math.max(0, state.page - Math.floor(maxVis / 2));
  let e = Math.min(totalPages, s + maxVis);
  if (e - s < maxVis) s = Math.max(0, e - maxVis);

  for (let i = s; i < e; i++) {
    const btn = createEl('button', { class: 'pager-btn' + (i === state.page ? ' active' : '') }, String(i + 1));
    btn.addEventListener('click', () => { state.page = i; renderPage(prefix); });
    container.appendChild(btn);
  }

  const nextBtn = createEl('button', { class: 'pager-btn', disabled: state.page >= totalPages - 1 ? '' : undefined }, '›');
  nextBtn.addEventListener('click', () => { if (state.page < totalPages - 1) { state.page++; renderPage(prefix); } });
  container.appendChild(nextBtn);
}

// ─── 详情弹窗 ───

function showDetailModal(record) {
  const old = document.getElementById('detailOverlay');
  if (old) old.remove();

  // 优先使用预览区传入的有效 URL，回退到记录缓存的 blob URL 或 image_url
  const url = record._previewUrl || record._blobUrl || record.image_url || '';

  const overlay = createEl('div', { class: 'modal-overlay active', id: 'detailOverlay' });
  const modal = createEl('div', { class: 'modal modal--detail' });

  // Header with close button
  const header = createEl('div', { class: 'modal-header' });
  header.appendChild(createEl('h3', {}, [createEl('span', { class: 'modal-icon' }, '📋'), '图片详情']));
  const closeBtn = createEl('button', { class: 'modal-close-btn', type: 'button', 'aria-label': '关闭' });
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  closeBtn.addEventListener('click', () => overlay.remove());
  header.appendChild(closeBtn);
  modal.appendChild(header);

  if (url) {
    modal.appendChild(createEl('div', { class: 'detail-image' }, [
      createEl('img', { src: url, alt: '预览' }),
    ]));
  }

  const body = createEl('div', { class: 'modal-body' });

  body.appendChild(createEl('div', { class: 'detail-section' }, [
    createEl('label', {}, '提示词'),
    createEl('div', { class: 'detail-prompt' }, record.prompt || '—'),
  ]));

  const params = record.params || {};
  const paramRows = [];
  if (params.model) paramRows.push(['模型', params.model]);
  if (params.size) paramRows.push(['尺寸', params.size]);
  if (params.steps) paramRows.push(['步数', String(params.steps)]);
  if (params.cfg_scale) paramRows.push(['CFG', String(params.cfg_scale)]);
  if (params.seed != null) paramRows.push(['种子', String(params.seed)]);
  paramRows.push(['时间', new Date(record.created_at).toLocaleString('zh-CN')]);

  if (paramRows.length) {
    const paramDiv = createEl('div', { class: 'detail-section' }, [
      createEl('label', {}, '参数'),
    ]);
    for (const [k, v] of paramRows) {
      paramDiv.appendChild(createEl('div', { class: 'detail-param-row' }, [
        createEl('span', { class: 'detail-param-key' }, k),
        createEl('span', { class: 'detail-param-val' }, v),
      ]));
    }
    body.appendChild(paramDiv);
  }

  modal.appendChild(body);

  const footer = createEl('div', { class: 'modal-footer' });

  const copyBtn = createEl('button', { class: 'btn btn--ghost btn--sm' }, '📋 填充提示词');
  copyBtn.addEventListener('click', () => {
    const prefix = getActivePrefix();
    const textareaId = prefix === 't2i' ? 't2i-prompt' : 'ed-prompt';
    const ta = document.getElementById(textareaId);
    if (ta) {
      ta.value = record.prompt || '';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
      copyBtn.textContent = '✅ 已填充';
      setTimeout(() => { copyBtn.textContent = '📋 填充提示词'; }, 1500);
    }
  });
  footer.appendChild(copyBtn);

  if (url) {
    const dlBtn = createEl('button', { class: 'btn btn--ghost btn--sm' }, '💾 下载图片');
    dlBtn.addEventListener('click', () => downloadImage(url, record));
    footer.appendChild(dlBtn);
  }

  // 用这张图编辑
  if (url && record.image_base64) {
    const editBtn = createEl('button', { class: 'btn btn--primary btn--sm' }, '✏️ 用这张图编辑');
    editBtn.addEventListener('click', () => {
      // 设置编辑图源
      appState.edit.uploadedImagePath = `data:image/png;base64,${record.image_base64}`;
      // 切换到编辑模式
      const modeBtn = document.querySelector('.mode-btn[data-mode="edit"]');
      if (modeBtn) modeBtn.click();
      const sidebarTab = document.querySelector('.sidebar-tab[data-tab="edit"]');
      if (sidebarTab) sidebarTab.click();
      // 更新上传区 UI
      updateEditUploadZone(url, record.prompt);
      overlay.remove();
      showSuccess('已加载图片到编辑模式');
    });
    footer.appendChild(editBtn);
  }

  // 删除按钮
  const delBtn = createEl('button', { class: 'btn btn--ghost btn--sm', style: 'color:var(--danger)' }, '🗑 删除');
  delBtn.addEventListener('click', async () => {
    try {
      await deleteRecord(record.id);
      overlay.remove();
      showSuccess('已删除');
      refreshActiveHistory();
    } catch (e) {
      showError(`删除失败: ${e.message}`);
    }
  });
  footer.appendChild(delBtn);

  const footerCloseBtn = createEl('button', { class: 'btn btn--ghost btn--sm' }, '关闭');
  footerCloseBtn.addEventListener('click', () => overlay.remove());
  footer.appendChild(footerCloseBtn);

  modal.appendChild(footer);
  overlay.appendChild(modal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.remove();
    }
  });
  document.body.appendChild(overlay);
}

async function downloadImage(url, record) {
  try {
    const resp = await fetch(url);
    const blob = await resp.blob();
    const blobUrl = createTrackedBlobUrl(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    const promptPart = record.prompt?.replace(/[\n\r\/\\:*?"<>|]/g, '').slice(0, 20).trim() || 'image';
    const ts = new Date(record.created_at).toISOString().slice(0, 19).replace(/[T:]/g, '-');
    a.download = `${promptPart}-${ts}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => revokeTrackedUrl(blobUrl), 1000);
  } catch (e) {
    console.error('下载失败:', e);
    showError('下载失败');
  }
}

/** 更新编辑模式的上传区 UI，显示已选择的图片 */
function updateEditUploadZone(url, prompt) {
  const zone = document.getElementById('upload-zone');
  const textEl = document.getElementById('upload-text');
  if (!zone || !textEl) return;

  zone.classList.add('has-file');
  textEl.replaceChildren(
    createEl('span', { class: 'file-name' }, '✓ 已选择历史图片')
  );

  // 移除旧预览
  const old = zone.querySelector('.upload-preview');
  if (old) old.remove();

  // 显示新预览
  zone.appendChild(createEl('img', { class: 'upload-preview', src: url, alt: '预览' }));
}
