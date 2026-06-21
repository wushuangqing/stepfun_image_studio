/**
 * Prompt 词库 — 内置高质量提示词示例 + 收藏功能
 * 按场景分类，用户可一键填充或收藏
 */
import { addFavorite, removeFavorite, isFavorite, getFavorites } from './favorites.js';

const LIBRARY = {
  '人像摄影': [
    '一位年轻女性在樱花树下回眸，逆光，发丝光晕，35mm胶片色调，浅景深',
    '老人面部特写，皱纹纹理清晰，硬侧光，黑白摄影，纪实风格',
    '街头少年，卫衣兜帽，雨天霓虹灯倒影，电影色调，抓拍感',
  ],
  '风景大片': [
    '冰岛黑沙滩，巨浪拍打玄武岩柱，阴天，长曝光，史诗级风景',
    '桂林山水晨雾，竹筏渔翁，水墨画意境，淡雅色调',
    '星空银河拱桥，沙漠前景，30秒长曝光，高ISO噪点',
  ],
  '产品图': [
    '无线耳机悬浮展示，纯白背景，柔和三点布光，金属反射，电商主图',
    '手工皮具特写，缝线细节，暖色侧光，木纹桌面，匠人质感',
    '护肤品瓶身，水珠飞溅瞬间，高速摄影，蓝色液体，冰块',
  ],
  '动漫二次元': [
    '魔法少女，星光法阵，粉色长发飘动，夜空背景，新海诚光影',
    '机甲战士对峙，废墟城市，蓝色vs红色涂装，烟尘弥漫，仰视构图',
    '猫耳女仆，咖啡馆内景，暖色灯光，日系赛璐璐画风，微笑',
  ],
  '节日海报': [
    '春节红包烟花，红金配色，大字「新春快乐」居中，祥云纹样',
    '中秋满月玉兔，深蓝夜空，桂花枝条，金色月光洒落',
    '万圣节南瓜灯，橙黑配色，蝙蝠飞舞，雾气弥漫，诡异氛围',
  ],
  '创意艺术': [
    '达利风格超现实，融化的时钟挂在枯树枝上，荒漠黄昏，长影子',
    '赛博朋克街道，霓虹中文招牌，雨中行人撑伞，紫色粉色调',
    '微缩模型风格，盆栽里的小世界，移轴摄影，浅景深，可爱',
  ],
};

export function initPromptLibrary() {
  const textarea = document.getElementById('t2i-prompt');
  if (!textarea) return;

  const wrap = textarea.closest('.sidebar-section');
  if (!wrap) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn--ghost btn--sm';
  btn.style.cssText = 'align-self:flex-start;margin-top:2px';
  btn.innerHTML = '📚 Prompt 词库';
  btn.addEventListener('click', () => openLibraryModal());
  wrap.appendChild(btn);
}

/** 填充 prompt 到当前可见的 textarea */
function fillPromptToTextarea(prompt) {
  // 优先文生图 textarea，其次编辑 textarea
  const t2i = document.getElementById('t2i-prompt');
  const ed = document.getElementById('ed-prompt');
  // 选当前可见的那个
  const ta = (t2i && t2i.offsetParent !== null) ? t2i : (ed || t2i);
  if (!ta) return;
  ta.value = prompt;
  ta.focus();
  // 触发 input 事件
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  // 触发 change 事件（部分框架监听 change）
  ta.dispatchEvent(new Event('change', { bubbles: true }));
}

function openLibraryModal() {
  const old = document.getElementById('libraryOverlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay active';
  overlay.id = 'libraryOverlay';

  const modal = document.createElement('div');
  modal.className = 'modal modal--gallery';

  // Header
  const header = document.createElement('div');
  header.className = 'modal-header';
  header.innerHTML = '<h3><span class="modal-icon">📚</span> Prompt 词库</h3>';
  modal.appendChild(header);

  // Body
  const body = document.createElement('div');
  body.className = 'modal-body';
  body.style.cssText = 'max-height:60vh;overflow-y:auto';

  // 收藏区
  const favs = getFavorites();
  if (favs.length > 0) {
    body.appendChild(buildSection('⭐ 收藏', favs.map(f => f.prompt), overlay, true));
  }

  // 内置分类
  for (const [category, prompts] of Object.entries(LIBRARY)) {
    body.appendChild(buildSection(category, prompts, overlay, false));
  }

  modal.appendChild(body);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn--ghost';
  closeBtn.textContent = '关闭';
  closeBtn.addEventListener('click', () => overlay.remove());
  footer.appendChild(closeBtn);
  modal.appendChild(footer);

  overlay.appendChild(modal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function buildSection(category, prompts, overlay, isFavSection) {
  const section = document.createElement('div');
  section.style.cssText = 'margin-bottom:16px';

  const title = document.createElement('div');
  title.style.cssText = 'font-size:12px;font-weight:600;color:var(--text-2);margin-bottom:8px;text-transform:uppercase;letter-spacing:.5px';
  title.textContent = category;
  section.appendChild(title);

  for (const prompt of prompts) {
    const item = document.createElement('div');
    item.className = 'template-btn';
    item.style.cssText = 'margin-bottom:4px;display:flex;align-items:flex-start;gap:8px;cursor:pointer';

    const textSpan = document.createElement('span');
    textSpan.className = 'template-btn-prompt';
    textSpan.style.cssText = '-webkit-line-clamp:3;display:block;flex:1';
    textSpan.textContent = prompt;
    item.appendChild(textSpan);

    // 点击整行填充 prompt（textSpan + item 都响应）
    const handleFill = () => {
      fillPromptToTextarea(prompt);
      overlay.remove();
    };
    textSpan.addEventListener('click', handleFill);
    item.addEventListener('click', (e) => {
      // 如果点的是收藏按钮，不填充
      if (e.target.closest('.btn')) return;
      handleFill();
    });

    // 收藏按钮
    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'btn btn--ghost btn--sm';
    favBtn.style.cssText = 'padding:2px 6px;font-size:14px;flex-shrink:0;opacity:0.6';
    const updateFavBtn = () => {
      const fav = isFavorite(prompt);
      favBtn.textContent = fav ? '♥' : '♡';
      favBtn.style.color = fav ? 'var(--accent)' : '';
      favBtn.title = fav ? '取消收藏' : '收藏';
    };
    updateFavBtn();
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isFavorite(prompt)) {
        const favs = getFavorites();
        const match = favs.find(f => f.prompt === prompt);
        if (match) removeFavorite(match.id);
      } else {
        addFavorite(prompt);
      }
      updateFavBtn();
      if (isFavSection) {
        overlay.remove();
        openLibraryModal();
      }
    });
    item.appendChild(favBtn);

    section.appendChild(item);
  }

  return section;
}
