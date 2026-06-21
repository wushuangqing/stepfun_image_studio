/**
 * 内联提示词优化：textarea 下方的 [✦ 智能优化] 按钮
 * 优化结果可采用/重新优化/关闭，不影响生成按钮
 */
import { apiPost } from '../api.js';
import { createEl, showError, showSuccess } from '../core/util.js';

// 每个 mode 独立的加载状态 + 最新优化结果
const loadingState = { t2i: false, ed: false };
const enhancedCache = { t2i: null, ed: null };

/** 初始化内联优化（绑定按钮事件） */
export function initInlineEnhance(textareaId, mode, getCategoryFn) {
  const textarea = document.getElementById(textareaId);
  const section = textarea?.closest('.sidebar-section');
  if (!textarea || !section) return;

  // 创建优化按钮
  const enhanceBtn = createEl('button', {
    class: 'btn btn--ghost btn--inline-enhance',
    type: 'button',
    id: `btn-enhance-${mode}`,
  }, [
    createEl('span', { class: 'enhance-icon' }, '✦'),
    '智能优化',
  ]);

  // 创建结果容器（默认隐藏）
  const resultContainer = createEl('div', {
    class: 'inline-enhance-result',
    id: `enhance-result-${mode}`,
  });

  // 在 textarea 后面插入
  textarea.parentNode.insertBefore(enhanceBtn, textarea.nextSibling);
  textarea.parentNode.insertBefore(resultContainer, enhanceBtn.nextSibling);

  // 绑定事件
  enhanceBtn.addEventListener('click', () => {
    const prompt = textarea.value.trim();
    if (!prompt) { showError('请先输入描述'); return; }
    const category = typeof getCategoryFn === 'function' ? getCategoryFn() : null;
    doEnhance(mode, prompt, category, resultContainer, enhanceBtn, textarea);
  });

  // textarea 内容变化时清除旧的优化结果
  textarea.addEventListener('input', () => {
    enhancedCache[mode] = null;
    resultContainer.classList.remove('active');
    resultContainer.innerHTML = '';
  });
}

/** 执行优化 */
async function doEnhance(mode, prompt, category, container, btn, textarea) {
  if (loadingState[mode]) return;

  loadingState[mode] = true;
  btn.classList.add('loading');
  btn.disabled = true;
  container.innerHTML = '';
  container.classList.add('active');

  // 显示加载状态
  container.appendChild(
    createEl('div', { class: 'inline-enhance-loading' }, [
      createEl('div', { class: 'spinner' }),
      'AI 正在优化...',
    ])
  );

  try {
    const modeApi = mode === 't2i' ? 'text2img' : 'edit';
    const data = await apiPost('/api/enhance-prompt', { prompt, mode: modeApi, category });

    // 缓存优化结果，供生成时自动采用
    enhancedCache[mode] = data.enhanced;
    container.innerHTML = '';

    // 显示优化结果
    container.appendChild(
      createEl('div', { class: 'inline-enhance-content' }, [
        createEl('div', { class: 'inline-enhance-text' }, data.enhanced),
        createEl('div', { class: 'inline-enhance-actions' }, [
          createEl('button', {
            class: 'inline-enhance-action inline-enhance-action--use',
            type: 'button',
          }, '✓ 采用'),
          createEl('button', {
            class: 'inline-enhance-action inline-enhance-action--regen',
            type: 'button',
          }, '↻ 重新优化'),
          createEl('button', {
            class: 'inline-enhance-action inline-enhance-action--dismiss',
            type: 'button',
          }, '✕'),
        ]),
      ])
    );

    // 绑定按钮事件
    const useBtn = container.querySelector('.inline-enhance-action--use');
    const regenBtn = container.querySelector('.inline-enhance-action--regen');
    const dismissBtn = container.querySelector('.inline-enhance-action--dismiss');

    useBtn.addEventListener('click', () => {
      textarea.value = data.enhanced;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      container.classList.remove('active');
      container.innerHTML = '';
      showSuccess('已应用优化后的提示词，可以生成了');
    });

    regenBtn.addEventListener('click', () => {
      doEnhance(mode, prompt, category, container, btn, textarea);
    });

    dismissBtn.addEventListener('click', () => {
      container.classList.remove('active');
      container.innerHTML = '';
    });

    showSuccess('优化完成，点击「采用」应用到输入框');
  } catch (e) {
    container.innerHTML = '';
    container.appendChild(
      createEl('div', { class: 'inline-enhance-loading', style: 'color:var(--danger)' }, [
        '优化失败: ' + e.message,
        createEl('button', {
          class: 'inline-enhance-action inline-enhance-action--regen',
          type: 'button',
          style: 'margin-left:8px',
          onclick: () => doEnhance(mode, prompt, category, container, btn, textarea),
        }, '重试'),
      ])
    );
  } finally {
    loadingState[mode] = false;
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}

/**
 * 获取最新的提示词：优先返回 AI 优化结果，没有则返回 null
 * 调用方可用此值替代 textarea 内容来保存历史
 */
export function getLatestPrompt(mode) {
  return enhancedCache[mode] || null;
}
