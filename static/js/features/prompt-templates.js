/**
 * 提示词模板：10 大类目 + 每类目多个模板 + 示例图预览
 * 用户点击类目 chip 切换当前类目，输入 prompt 自动匹配最佳类目
 */
import { apiGet } from '../api.js';
import { createEl, showError, showSuccess, debounce } from '../core/util.js';
import { detectCategory, setManualCategory, clearManualOverride } from './category-detector.js';

let categoriesData = null;   // 缓存：避免重复请求
let templateImages = null;   // 缓存：模板示例图 manifest
let activeCategory = 'photo';
let activeTextareaId = null;
let activeButton = null;
let containerEl = null;

/** 获取当前激活的类目（供 text2img.js 调用传给后端）*/
export function getActiveCategory() {
  return activeCategory;
}

/**
 * 初始化：在指定 textarea 旁边渲染模板选择器
 */
export async function initPromptTemplates(textareaId, container) {
  if (!container || !textareaId) return;
  activeTextareaId = textareaId;
  containerEl = container;

  // 并行加载类目数据 + 示例图 manifest
  if (!categoriesData || !templateImages) {
    try {
      const [cats, images] = await Promise.all([
        categoriesData ? Promise.resolve(categoriesData) : apiGet('/api/prompt-categories'),
        templateImages ? Promise.resolve(templateImages) : fetch('/static/templates/manifest.json').then(r => r.ok ? r.json() : {}),
      ]);
      categoriesData = cats;
      templateImages = images;
    } catch (e) {
      showError('加载提示词模板失败: ' + e.message);
      return;
    }
  }

  activeCategory = 'photo';
  render(container);

  // 监听 textarea 输入，自动检测类目
  const ta = document.getElementById(textareaId);
  if (ta) {
    const debouncedDetect = debounce(() => {
      const text = ta.value.trim();
      if (!text) return;
      const detected = detectCategory(text);
      if (detected !== activeCategory) {
        activeCategory = detected;
        renderChipsOnly();
      }
    }, 600);

    ta.addEventListener('input', () => {
      clearManualOverride();
      debouncedDetect();
    });
  }
}

/** 只重渲染 chip 栏 + 模板按钮 */
function renderChipsOnly() {
  const chipsWrap = document.querySelector('.template-categories');
  if (!chipsWrap || !categoriesData) return;

  chipsWrap.innerHTML = '';
  for (const cat of categoriesData.categories) {
    const isActive = cat.id === activeCategory;
    const chip = createEl('button', {
      type: 'button',
      class: 'chip' + (isActive ? ' active' : ''),
      'aria-pressed': isActive ? 'true' : 'false',
      title: cat.description,
    }, cat.name);
    chip.addEventListener('click', () => {
      activeCategory = cat.id;
      setManualCategory(cat.id);
      render(containerEl);
    });
    chipsWrap.appendChild(chip);
  }

  const tplWrap = document.querySelector('.template-buttons');
  if (tplWrap) {
    tplWrap.replaceChildren(...buildTemplateCards());
  }
}

function render(container) {
  container.replaceChildren(
    createEl('div', { class: 'prompt-templates' }, [
      renderCategoryChips(),
      renderTemplateButtons(),
    ])
  );
}

function renderCategoryChips() {
  const wrap = createEl('div', { class: 'style-chips template-categories', role: 'tablist', 'aria-label': '提示词类目' });
  for (const cat of categoriesData.categories) {
    const isActive = cat.id === activeCategory;
    const chip = createEl('button', {
      type: 'button',
      class: 'chip' + (isActive ? ' active' : ''),
      'aria-pressed': isActive ? 'true' : 'false',
      title: cat.description,
    }, cat.name);
    chip.addEventListener('click', () => {
      activeCategory = cat.id;
      setManualCategory(cat.id);
      render(containerEl);
    });
    wrap.appendChild(chip);
  }
  return wrap;
}

function renderTemplateButtons() {
  return createEl('div', { class: 'template-buttons' }, buildTemplateCards());
}

function buildTemplateCards() {
  const templates = categoriesData.templates[activeCategory] || [];
  const imageMap = {};
  // 从 manifest 中获取当前类目的图片映射
  if (templateImages && templateImages[activeCategory]) {
    for (const item of templateImages[activeCategory]) {
      // 模板名匹配：manifest 中的 name 与 templates 中的 name 对应
      imageMap[item.name] = item.image;
    }
  }

  return templates.map(tpl => {
    const imgSrc = imageMap[tpl.name] || '';
    const btn = createEl('button', {
      type: 'button',
      class: 'template-card',
      title: tpl.prompt,
    });

    if (imgSrc) {
      btn.appendChild(createEl('div', { class: 'template-card-img' }, [
        createEl('img', { src: imgSrc, alt: tpl.name, loading: 'lazy' }),
      ]));
    }

    btn.appendChild(createEl('div', { class: 'template-card-info' }, [
      createEl('span', { class: 'template-card-name' }, tpl.name),
    ]));

    btn.addEventListener('click', () => fillPrompt(tpl.prompt, btn));
    return btn;
  });
}

function fillPrompt(text, btn) {
  if (!activeTextareaId) return;
  const ta = document.getElementById(activeTextareaId);
  if (!ta) return;
  ta.value = text;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  if (activeButton) activeButton.classList.remove('clicked');
  btn.classList.add('clicked');
  activeButton = btn;
  const nameEl = btn.querySelector('.template-card-name');
  showSuccess('已填充：' + (nameEl ? nameEl.textContent : '模板'));
}
