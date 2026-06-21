/**
 * 类目自动检测：根据 prompt 关键词自动选择最佳匹配类目
 * 纯前端逻辑，不增加 API 调用
 */

// 每个类目的关键词权重表
// 权重越高，匹配越强；命中 2+ 关键词即可确认
const KEYWORDS = {
  pet: {
    weight: 3,
    words: [
      '猫', '狗', '宠物', '萌宠', '猫咪', '狗狗', '仓鼠', '兔子', '龙猫',
      '英短', '美短', '布偶', '橘猫', '金毛', '柯基', '哈士奇', '泰迪',
      '柴犬', '萨摩', '鹦鹉', '乌龟', '金鱼', '小猫', '小狗', '毛孩子',
      'cat', 'dog', 'pet', 'kitten', 'puppy', 'puppy',
    ],
  },
  food: {
    weight: 3,
    words: [
      '美食', '菜品', '食物', '咖啡', '甜点', '蛋糕', '奶茶', '火锅', '烧烤',
      '寿司', '刺身', '牛排', '披萨', '汉堡', '冰淇淋', '面包', '烘焙',
      '餐厅', '外卖', '小吃', '零食', '饮品', '下午茶', 'brunch',
      'food', 'coffee', 'cake', 'dessert', 'sushi', 'steak',
    ],
  },
  ecommerce: {
    weight: 2,
    words: [
      '产品', '商品', '电商', '主图', '详情', '白底', '淘宝', '京东', '拼多多',
      '手机壳', '耳机', '手表', '口红', '护肤品', '化妆品', '服装', '鞋子',
      '包', '首饰', '项链', '戒指', '电子产品', '数码', '3C',
      'product', 'ecommerce', 'commercial',
    ],
  },
  anime: {
    weight: 3,
    words: [
      '动漫', '二次元', '漫画', '卡通', 'Q版', '萌系', '萝莉', '御姐',
      '机甲', '魔法', '少女', '少年', '新海诚', '宫崎骏', '日系',
      '赛璐璐', '番剧', '角色', '立绘', '同人',
      'anime', 'manga', 'waifu', 'gundam', 'ghibli',
    ],
  },
  festival: {
    weight: 4,
    words: [
      '春节', '新年', '元旦', '元宵', '情人节', '妇女节', '清明', '劳动节',
      '端午', '中秋', '重阳', '国庆', '万圣', '圣诞', '除夕', '生日',
      '母亲节', '父亲节', '教师节', '儿童节', '新年快乐', '节日',
      '祝福', '贺卡', '海报', '烟花', '灯笼', '红包',
      'christmas', 'halloween', 'birthday', 'festival', 'new year',
    ],
  },
  social: {
    weight: 2,
    words: [
      '小红书', '朋友圈', '抖音', '微博', '头像', '封面', '九宫格',
      '打卡', '探店', '旅行', 'vlog', '自拍', '生活', '日常',
      '配图', '社交', '网红', '博主',
      'instagram', 'tiktok', 'selfie', 'vlog',
    ],
  },
  illustration: {
    weight: 2,
    words: [
      '插画', '绘本', '水彩', '手绘', '素描', '扁平', '国潮', '涂鸦',
      '矢量', '图标', '儿童', '卡通画', '简笔画', '彩铅', '油画棒',
      'illustration', 'watercolor', 'sketch', 'flat design',
    ],
  },
  graphic: {
    weight: 2,
    words: [
      'logo', '标志', '品牌', '海报', '传单', '名片', '包装', '排版',
      '字体', '设计', '极简', '几何', '徽章', '印章', 'banner',
      'logo', 'poster', 'brand', 'typography', 'badge',
    ],
  },
  creative: {
    weight: 2,
    words: [
      '超现实', '赛博朋克', '蒸汽波', '故障', '波普', '达利', '毕加索',
      '概念', '科幻', '未来', '异世界', '梦境', '奇幻', '魔幻',
      '抽象', '创意', '艺术', '混合', '拼贴',
      'surreal', 'cyberpunk', 'vaporwave', 'glitch', 'abstract',
    ],
  },
  photo: {
    weight: 1,
    words: [
      '写真', '人像', '风景', '街拍', '纪实', '胶片', '黑白', '逆光',
      '摄影', '特写', '全景', '长曝光', '虚化', '光圈', '景深',
      'portrait', 'landscape', 'street', 'film', 'photo', 'photography',
    ],
  },
};

// 用户手动点击 chip 时设置的标记（优先级高于自动检测）
let manualOverride = false;
let manualCategory = null;

/** 设置手动覆盖（用户显式点击 chip） */
export function setManualCategory(category) {
  manualOverride = true;
  manualCategory = category;
}

/** 清除手动覆盖（用户开始重新输入时） */
export function clearManualOverride() {
  manualOverride = false;
  manualCategory = null;
}

/**
 * 检测 prompt 最匹配的类目
 * @param {string} prompt - 用户输入的描述
 * @returns {string} category id
 */
export function detectCategory(prompt) {
  // 如果用户手动选过类目，优先使用
  if (manualOverride && manualCategory) {
    return manualCategory;
  }

  if (!prompt || prompt.length < 2) return 'photo';

  const text = prompt.toLowerCase();
  const scores = {};

  for (const [catId, config] of Object.entries(KEYWORDS)) {
    let score = 0;
    for (const word of config.words) {
      if (text.includes(word.toLowerCase())) {
        score += config.weight;
      }
    }
    if (score > 0) scores[catId] = score;
  }

  // 找最高分
  let best = 'photo';
  let bestScore = 0;
  for (const [catId, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      best = catId;
    }
  }

  return best;
}
