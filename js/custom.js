/**
 * 定制层：主题、祝福语、署名 —— 全部走 URL 参数 + 制作面板，不改源码。
 * 例：?title=给小星的圣诞树&sub=愿你新的一年闪闪发光&from=Oliver&theme=burgundy
 */
import { CONFIG } from './config.js';

export const THEMES = {
    frost: {
        label: '霜白', name: 'Frost 霜白',
        bg: 0x11181d, fog: 0x11181d,
        gold: 0xdfe9ea, green: 0x1d2f28, red: 0xc9a6ac, dust: 0xe8f0ee,
        css: { bg1: '#1b262e', bg2: '#0c1114', accent: '#dfe9ea', text: '#eef3f1' },
    },
    blush: {
        label: '淡粉晶', name: 'Blush 淡粉晶',
        bg: 0x181216, fog: 0x181216,
        gold: 0xe9cfd6, green: 0x27312a, red: 0xd9a7b0, dust: 0xf3e3e6,
        css: { bg1: '#2a1c22', bg2: '#100a0d', accent: '#e9cfd6', text: '#f6ecef' },
    },
    pine: {
        label: '深松', name: 'Pine 深松',
        bg: 0x0f1712, fog: 0x0f1712,
        gold: 0xd3dcc4, green: 0x1c2f22, red: 0xa9b494, dust: 0xe6eddc,
        css: { bg1: '#1d2b20', bg2: '#090f0b', accent: '#d3dcc4', text: '#eef2e6' },
    },
};

const params = new URLSearchParams(location.search);

function pickTheme() {
    const t = params.get('theme');
    return t && Object.prototype.hasOwnProperty.call(THEMES, t) ? t : 'frost';
}

export const CUSTOM = {
    title: (params.get('title') || '纸树开花').slice(0, 40),
    sub: (params.get('sub') || '浇一点水，等一夜，雪花就来了').slice(0, 60),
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
    if (title && title !== '纸树开花') q.set('title', title);
    if (sub) q.set('sub', sub);
    if (from) q.set('from', from);
    if (theme && theme !== 'frost') q.set('theme', theme);
    const qs = q.toString();
    return qs ? `${u.toString()}?${qs}` : u.toString();
}
