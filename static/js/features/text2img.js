/**
 * 文生图功能（直接生成，优化由内联模块单独处理）
 */
import { getVal, showError } from '../core/util.js';
import { initPromptTemplates, getActiveCategory } from './prompt-templates.js';
import { initInlineEnhance, getLatestPrompt } from './inline-enhance.js';
import { enqueueTask } from './task-queue.js';

let generating = false;

export function initText2Img() {
  document.getElementById('btn-t2i')?.addEventListener('click', onGenerate);

  // 初始化模板类目
  const tplContainer = document.getElementById('t2i-templates');
  if (tplContainer) {
    initPromptTemplates('t2i-prompt', tplContainer);
  }

  // 初始化内联优化（可选，不阻塞生成）
  initInlineEnhance('t2i-prompt', 't2i', getActiveCategory);
}

/** 生成：优先使用 AI 优化结果，没有则用 textarea 原文 */
function onGenerate() {
  if (generating) return;
  const btn = document.getElementById('btn-t2i');
  if (!btn) return;

  // 自动采用优化后的提示词（如有）
  const enhanced = getLatestPrompt('t2i');
  const textarea = document.getElementById('t2i-prompt');
  if (enhanced && textarea && textarea.value.trim() !== enhanced) {
    textarea.value = enhanced;
  }

  const prompt = getVal('t2i-prompt').trim();
  if (!prompt) { showError('请输入画面描述'); return; }

  // 按钮进入加载态
  generating = true;
  btn.disabled = true;
  btn.classList.add('btn--loading');
  const textSpan = btn.querySelector('.btn-text');
  const origText = textSpan ? textSpan.textContent : '';
  if (textSpan) textSpan.textContent = ' 生成中...';

  // 防连点：3 秒后恢复按钮（任务进度由任务队列管理）
  const release = () => {
    setTimeout(() => {
      generating = false;
      btn.disabled = false;
      btn.classList.remove('btn--loading');
      if (textSpan) textSpan.textContent = origText;
    }, 3000);
  };

  const batchCount = parseInt(getVal('t2i-batch')) || 1;
  for (let i = 0; i < batchCount; i++) {
    const baseSeed = getVal('t2i-seed') ? parseInt(getVal('t2i-seed')) : undefined;
    const seed = baseSeed != null ? baseSeed + i : undefined;
    enqueueTask({
      endpoint: '/api/text2img',
      prompt,
      previewPrefix: 't2i',
      payload: {
        prompt,
        model: getVal('t2i-model'),
        size: getVal('t2i-size'),
        steps: parseInt(getVal('t2i-steps')) || 8,
        cfg_scale: parseFloat(getVal('t2i-cfg')) || 1.0,
        seed,
        negative_prompt: getVal('t2i-neg'),
        text_mode: getVal('t2i-textmode') === 'true',
      },
    });
  }
  release();
}

