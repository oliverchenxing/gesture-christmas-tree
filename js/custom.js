/**
 * 定制层：主题、祝福语、署名 —— 全部走 URL 参数 + 制作面板，不改源码。
 * 例：?title=给小星的圣诞树&sub=愿你新的一年闪闪发光&from=Oliver&theme=burgundy
 */
import { CONFIG } from './config.js';

export const THEMES = {
    noel: {
        label: '金绿', name: 'Noël 金绿',
        bg: 0x06120d, fog: 0x06120d,
        gold: 0xe9c979, green: 0x173a28, red: 0x9e2b3a, dust: 0xffe9b0,
        css: { bg1: '#0b2016', bg2: '#040d08', accent: '#e9c979', text: '#f6ecd4' },
    },
    burgundy: {
        label: '酒红', name: 'Bordeaux 酒红',
        bg: 0x14070b, fog: 0x14070b,
        gold: 0xecc987, green: 0x2a1218, red: 0xb03045, dust: 0xffdf9e,
        css: { bg1: '#260d14', bg2: '#0d0407', accent: '#ecc987', text: '#f9ecdc' },
    },
    glacier: {
        label: '冰蓝', name: 'Glacier 冰蓝',
        bg: 0x08111d, fog: 0x08111d,
        gold: 0xd9e6f5, green: 0x16324a, red: 0x7fb2d9, dust: 0xeaf4ff,
        css: { bg1: '#0e2036', bg2: '#050b14', accent: '#cfe2f7', text: '#eef5fd' },
    },
    rose: {
        label: '玫瑰金', name: 'Rosé 玫瑰金',
        bg: 0x170c11, fog: 0x170c11,
        gold: 0xf0bfae, green: 0x33202a, red: 0xc96f7d, dust: 0xffd9c9,
        css: { bg1: '#2a141d', bg2: '#0f060a', accent: '#f0bfae', text: '#fbeee8' },
    },
};

const params = new URLSearchParams(location.search);

function pickTheme() {
    const t = params.get('theme');
    return t && Object.prototype.hasOwnProperty.call(THEMES, t) ? t : 'noel';
}

export const CUSTOM = {
    title: (params.get('title') || 'Merry Christmas').slice(0, 40),
    sub: (params.get('sub') || '').slice(0, 60),
    from: (params.get('from') || '').slice(0, 24),
    theme: pickTheme(),
};

export function getTheme() { return THEMES[CUSTOM.theme]; }

/** 在建树之前调用：把主题色写进 CONFIG，并给页面换上 CSS 变量。 */
export function applyCustomToConfig() {
    const t = getTheme();
    CONFIG.colors.bg = t.bg;
    CONFIG.colors.fog = t.fog;
    CONFIG.colors.champagneGold = t.gold;
    CONFIG.colors.deepGreen = t.green;
    CONFIG.colors.accentRed = t.red;
    CONFIG.colors.dust = t.dust;

    const root = document.documentElement.style;
    root.setProperty('--bg-1', t.css.bg1);
    root.setProperty('--bg-2', t.css.bg2);
    root.setProperty('--accent', t.css.accent);
    root.setProperty('--ink', t.css.text);
    document.body.dataset.theme = CUSTOM.theme;
}

/** 标题区文案。 */
export function applyCustomText() {
    const h1 = document.getElementById('tree-title');
    const sub = document.getElementById('tree-sub');
    const from = document.getElementById('tree-from');
    if (h1) h1.textContent = CUSTOM.title;
    if (sub) { sub.textContent = CUSTOM.sub; sub.hidden = !CUSTOM.sub; }
    if (from) { from.textContent = CUSTOM.from ? `— ${CUSTOM.from}` : ''; from.hidden = !CUSTOM.from; }
    document.title = `${CUSTOM.title} · 粒子圣诞树`;
}

/** 生成可分享的定制链接（只带文字与主题；照片是本地文件，带不进链接）。 */
export function buildShareLink({ title, sub, from, theme }) {
    const u = new URL(location.href);
    u.search = '';
    const q = new URLSearchParams();
    if (title && title !== 'Merry Christmas') q.set('title', title);
    if (sub) q.set('sub', sub);
    if (from) q.set('from', from);
    if (theme && theme !== 'noel') q.set('theme', theme);
    const qs = q.toString();
    return qs ? `${u.toString()}?${qs}` : u.toString();
}
