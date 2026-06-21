/**
 * 图片编辑功能（直接编辑，优化由内联模块单独处理）
 */
import { createEl, getVal, sanitizeFilename, showError, showSuccess } from '../core/util.js';
import { state } from '../core/state.js';
import { openGalleryModal } from './gallery.js';
import { initInlineEnhance, getLatestPrompt } from './inline-enhance.js';
import { enqueueTask } from './task-queue.js';

let generating = false;

const STYLE_MAP = {
  none: '',
  enhance: '画质增强，提升分辨率和细节，修复模糊',
  beauty: '人像美颜，磨皮美白，优化肤质，保留自然质感，不过度修图',
  avatar_biz: '转为商务职业形象照，深色西装，纯白背景，studio 光线，专业自信',
  avatar_art: '转为文艺清新风格，自然光，柔和色调，日系暖色，温柔气质',
  avatar_cyber: '转为赛博朋克风格，霓虹紫蓝光，未来感，机械配饰，暗色背景',
  avatar_guofeng: '转为国风古装风格，汉服，古典发簪，工笔画风格，淡雅色调',
  colorize: '为黑白/老照片上色，还原真实色彩',
  restore: '老照片修复，去除划痕、折痕、噪点，修复褪色和破损区域，提升清晰度',
  vintage: '复古胶片色调，怀旧颗粒感，暖黄色调，褪色效果，Kodak Portra 400 风格',
  bg_replace: '替换背景',
  remove: '去除背景，保留主体',
  blur_bg: '背景虚化，突出主体',
};

export function initEdit() {
  document.getElementById('btn-edit')?.addEventListener('click', onGenerate);
  document.getElementById('btn-ed-gallery')?.addEventListener('click', onGalleryPick);
  initUploadZone();

  // 初始化内联优化（可选，不阻塞编辑）
  initInlineEnhance('ed-prompt', 'ed', null);

  // 风格 chip 点击时，将风格描述填入 textarea（作为快捷预设）
  initStyleChipFill();

  // 清晰度滑块标签实时更新
  const slider = document.getElementById('ed-quality');
  const label = document.getElementById('ed-quality-label');
  if (slider && label) {
    const update = () => { label.textContent = slider.value; };
    slider.addEventListener('input', update);
    update();
  }
}

/** 编辑：优先使用 AI 优化结果，没有则用 textarea 原文 */
function onGenerate() {
  if (generating) return;
  const btn = document.getElementById('btn-edit');
  if (!btn) return;

  // 自动采用优化后的提示词（如有）
  const enhanced = getLatestPrompt('ed');
  const edTextarea = document.getElementById('ed-prompt');
  if (enhanced && edTextarea && edTextarea.value.trim() !== enhanced) {
    edTextarea.value = enhanced;
  }

  const prompt = getVal('ed-prompt').trim();
  if (!prompt) { showError('请输入编辑描述或选择编辑风格'); return; }
  if (!state.edit.uploadedImagePath) { showError('请先选择一张图片'); return; }

  // 按钮进入加载态
  generating = true;
  btn.disabled = true;
  btn.classList.add('btn--loading');
  const textSpan = btn.querySelector('.btn-text');
  const origText = textSpan ? textSpan.textContent : '';
  if (textSpan) textSpan.textContent = ' 编辑中...';

  enqueueTask({
    endpoint: '/api/edit',
    prompt,
    previewPrefix: 'ed',
    payload: {
      prompt,
      model: 'step-image-edit-2',
      image_path: state.edit.uploadedImagePath,
      steps: getSliderSteps('ed-quality') || 8,
      cfg_scale: parseFloat(getVal('ed-cfg')) || 1.0,
      seed: getVal('ed-seed') ? parseInt(getVal('ed-seed')) : undefined,
      negative_prompt: getVal('ed-neg'),
      text_mode: getVal('ed-textmode') === 'true',
    },
  });

  // 防连点：3 秒后恢复按钮（任务进度由任务队列管理）
  setTimeout(() => {
    generating = false;
    btn.disabled = false;
    btn.classList.remove('btn--loading');
    if (textSpan) textSpan.textContent = origText;
  }, 3000);
}

function onGalleryPick() {
  openGalleryModal((url) => {
    // 优先使用 base64（blob URL 无法发送到后端）
    const base64 = state.gallery.selectedBase64;
    if (base64) {
      state.edit.uploadedImagePath = `data:image/png;base64,${base64}`;
    } else {
      state.edit.uploadedImagePath = url;
    }
    const zone = document.getElementById('upload-zone');
    const textEl = document.getElementById('upload-text');
    zone.classList.add('has-file');
    textEl.replaceChildren(
      createEl('span', { class: 'file-name' }, '✓ 已选择历史图片')
    );
    // 显示预览
    const old = zone.querySelector('.upload-preview');
    if (old) old.remove();
    zone.appendChild(createEl('img', { class: 'upload-preview', src: url, alt: '预览' }));
    showSuccess('已选择历史图片');
  });
}

function initUploadZone() {
  const zone = document.getElementById('upload-zone');
  const input = document.getElementById('ed-file');
  const textEl = document.getElementById('upload-text');
  if (!zone || !input || !textEl) return;

  function showPreview(src) {
    // 移除旧预览
    const old = zone.querySelector('.upload-preview');
    if (old) old.remove();
    // 创建新预览
    const img = createEl('img', { class: 'upload-preview', src, alt: '预览' });
    zone.appendChild(img);
  }

  function setUI(file, dataUrl) {
    if (file) {
      zone.classList.add('has-file');
      textEl.replaceChildren(
        createEl('span', { class: 'file-name' }, `✓ ${sanitizeFilename(file.name)}`),
        ` (${(file.size / 1024).toFixed(1)} KB)`
      );
      if (dataUrl) showPreview(dataUrl);
    } else {
      zone.classList.remove('has-file');
      textEl.textContent = '点击或拖拽图片到此处';
      const old = zone.querySelector('.upload-preview');
      if (old) old.remove();
    }
  }

  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      state.edit.uploadedImagePath = ev.target.result;
      setUI(file, ev.target.result);
    };
    reader.readAsDataURL(file);
  });

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.style.borderColor = 'var(--accent)';
  });
  zone.addEventListener('dragleave', () => {
    zone.style.borderColor = '';
  });
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.style.borderColor = '';
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      try {
        input.files = e.dataTransfer.files;
      } catch { /* ignore */ }
      input.dispatchEvent(new Event('change'));
    }
  });
}

function getSliderSteps(sliderId) {
  const slider = document.getElementById(sliderId);
  return slider ? parseInt(slider.value) : 8;
}

/** 风格 chip 点击 → 将风格描述填入 textarea（快捷预设） */
function initStyleChipFill() {
  const container = document.getElementById('ed-style-chips');
  if (!container) return;
  const textarea = document.getElementById('ed-prompt');

  container.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const style = chip.dataset.style;
    const desc = STYLE_MAP[style] || '';
    if (desc && textarea) {
      textarea.value = desc;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus();
    }
  });
}

