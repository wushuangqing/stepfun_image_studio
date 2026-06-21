/**
 * 图库选择弹窗：从 IndexedDB 加载已生成图片，支持分页
 */
import { getAllRecords } from '../core/db.js';
import { closeModal, openModal, bindModalDismiss } from '../core/modal.js';
import { createEl, escapeAttr, escapeHtml, createTrackedBlobUrl, revokeTrackedUrl } from '../core/util.js';
import { state } from '../core/state.js';

const PLACEHOLDER_SVG = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`;

const PER_PAGE = 15;
let galleryPage = 0;
let allRecords = [];

export function initGallery() {
  bindModalDismiss('galleryModal');

  document.getElementById('btn-gallery-cancel')?.addEventListener('click', () => {
    closeGalleryModal();
  });

  document.getElementById('btnGalleryConfirm')?.addEventListener('click', () => {
    if (state.gallery.selected && state.gallery.callback) {
      state.gallery.callback(state.gallery.selected);
      closeGalleryModal();
    }
  });
}

export function openGalleryModal(onSelect) {
  state.gallery.callback = onSelect;
  state.gallery.selected = null;
  galleryPage = 0;
  allRecords = [];
  openModal('galleryModal');
  loadGalleryImages();
}

export function closeGalleryModal() {
  closeModal('galleryModal');
  state.gallery.callback = null;
  state.gallery.selected = null;
  // 清理 blob URLs
  allRecords.forEach(r => { if (r._blobUrl) revokeTrackedUrl(r._blobUrl); });
  allRecords = [];
}

async function loadGalleryImages() {
  const grid = document.getElementById('galleryGrid');
  const pagerEl = document.getElementById('gallery-pager');

  grid.replaceChildren(createEl('div', { class: 'gallery-empty' }, '加载中...'));
  if (pagerEl) pagerEl.innerHTML = '';

  try {
    // 首次加载时获取有 base64 数据的记录（限制 200 条避免内存爆炸）
    if (allRecords.length === 0) {
      const records = await getAllRecords(200);
      allRecords = records
        .filter(r => r.image_base64)
        .map(r => {
          const bytes = atob(r.image_base64);
          const arr = new Uint8Array(bytes.length);
          for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
          r._blobUrl = createTrackedBlobUrl(new Blob([arr], { type: 'image/png' }));
          // 保留 image_base64（编辑流程需要），blob URL 用于展示
          return r;
        });
    }

    const total = allRecords.length;
    const start = galleryPage * PER_PAGE;
    const pageRecords = allRecords.slice(start, start + PER_PAGE);

    if (total === 0) {
      grid.replaceChildren(createEl('div', { class: 'gallery-empty' }, '暂无图片，请先生成'));
      return;
    }

    renderGalleryItems(grid, pageRecords);
    if (pagerEl) renderGalleryPager(pagerEl, total);
  } catch (e) {
    grid.replaceChildren(createEl('div', { class: 'gallery-empty' }, `加载失败: ${escapeHtml(e.message)}`));
  }
}

function renderGalleryItems(grid, records) {
  grid.innerHTML = '';
  for (const rec of records) {
    const item = createEl('div', {
      class: 'gallery-item',
      title: rec.prompt || '',
      dataset: { base64: rec.image_base64 || '', url: rec._blobUrl || '' },
    });

    const imgEl = createEl('img', {
      src: rec._blobUrl,
      alt: escapeAttr(rec.prompt || '图片'),
      loading: 'lazy',
    });
    imgEl.addEventListener('error', () => {
      const ph = item.querySelector('.gallery-placeholder');
      if (ph) ph.style.display = 'flex';
      imgEl.remove();
    });
    item.appendChild(imgEl);

    item.appendChild(
      createEl('div', { class: 'gallery-placeholder', style: 'display:none' }, [
        Object.assign(document.createElement('div'), { innerHTML: PLACEHOLDER_SVG }).firstChild,
        createEl('span', {}, rec.prompt?.slice(0, 20) || '图片'),
      ])
    );

    item.addEventListener('click', () => {
      document.querySelectorAll('#galleryGrid .gallery-item').forEach((i) => i.classList.remove('selected'));
      item.classList.add('selected');
      state.gallery.selected = rec._blobUrl;
      // 同时存储 base64，方便编辑等场景直接使用
      state.gallery.selectedBase64 = rec.image_base64 || null;
    });

    grid.appendChild(item);
  }
}

function renderGalleryPager(container, total) {
  const totalPages = Math.ceil(total / PER_PAGE);
  container.innerHTML = '';
  if (totalPages <= 1) return;

  const prevBtn = createEl('button', {
    class: 'pager-btn',
    disabled: galleryPage <= 0 ? '' : undefined,
  }, '‹');
  prevBtn.addEventListener('click', () => {
    if (galleryPage > 0) { galleryPage--; loadGalleryImages(); }
  });
  container.appendChild(prevBtn);

  const maxVisible = 7;
  let start = Math.max(0, galleryPage - Math.floor(maxVisible / 2));
  let end = Math.min(totalPages, start + maxVisible);
  if (end - start < maxVisible) start = Math.max(0, end - maxVisible);

  for (let i = start; i < end; i++) {
    const btn = createEl('button', {
      class: 'pager-btn' + (i === galleryPage ? ' active' : ''),
    }, String(i + 1));
    btn.addEventListener('click', () => { galleryPage = i; loadGalleryImages(); });
    container.appendChild(btn);
  }

  const nextBtn = createEl('button', {
    class: 'pager-btn',
    disabled: galleryPage >= totalPages - 1 ? '' : undefined,
  }, '›');
  nextBtn.addEventListener('click', () => {
    if (galleryPage < totalPages - 1) { galleryPage++; loadGalleryImages(); }
  });
  container.appendChild(nextBtn);
}
