/**
 * 界面：加载遮罩、上传按钮、首次引导、保存图片、快捷键、状态条。
 */
import { STATE } from './config.js';
import { handleImageUpload, clearPhotos, photoCount } from './photos.js';
import { saveImage } from './capture.js';
import { isDemoMode } from './demo.js';
import { CUSTOM, THEMES, buildShareLink } from './custom.js';
import { resetView } from './scene.js';

const SEEN_KEY = 'grand-luxury-tree:onboarded';

let statusEl = null;
let debugEl = null;
let onboardingEl = null;

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    onboardingEl = document.getElementById('onboarding');

    document.getElementById('file-input').addEventListener('change', onUpload);
    document.getElementById('folder-input').addEventListener('change', onUpload);
    document.getElementById('save-btn').addEventListener('click', onSave);
    document.getElementById('reset-view-btn').addEventListener('click', () => { resetView(); setStatus('视角回正中…'); });
    document.getElementById('help-btn').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-close').addEventListener('click', () => toggleOnboarding(false));
    initMaker();

    window.addEventListener('keydown', onKeyDown);

    if (!isDemoMode() && !hasSeenOnboarding()) toggleOnboarding(true);
}

/* ---------- 首次引导 ---------- */

function hasSeenOnboarding() {
    // 隐私模式下 localStorage 会直接抛异常，读不到就当没看过，无伤大雅
    try {
        return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

function toggleOnboarding(show) {
    if (!onboardingEl) return;
    onboardingEl.hidden = !show;

    if (show) return;
    try {
        localStorage.setItem(SEEN_KEY, '1');
    } catch {
        // 存不下就算了，下次再弹一遍也不是什么大问题
    }
}

/* ---------- 保存图片 ---------- */

async function onSave(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
        const ok = await saveImage();
        btn.textContent = ok ? 'Saved' : 'Failed';
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        btn.textContent = 'Failed';
    }

    setTimeout(() => {
        btn.textContent = label;
        btn.disabled = false;
    }, 1600);
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    // 在输入框里打字时不触发快捷键
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    // 放过一切组合键：Cmd/Ctrl+S 是「保存网页」，不该把树炸开；
    // Cmd+H 是 macOS 的隐藏窗口，Ctrl+D 是加书签，都不该被我们截胡。
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // 演示模式接管了形态切换，按键掺和进来只会打架
    if (isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'h':
            // 隐藏全部 UI，方便截图 / 录屏当壁纸
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 'd':
            // 手势调试数值默认藏起来，需要调阈值时按 D 打开
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            break;
        case 's':
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            break;
    }
}

/* ---------- 制作台 ---------- */

let replaceNextUpload = true;

function onUpload(e) {
    if (replaceNextUpload && photoCount() > 0) clearPhotos();
    handleImageUpload(e);
    setTimeout(() => setStatus(`已挂上 ${photoCount()} 张照片`), 600);
}

const TEMPLATES = [
    { label: '给恋人', title: '纸树开花', sub: '想和你一起，等一场纸上的雪', from: '' },
    { label: '给朋友', title: '纸树开花', sub: '愿你的冬天，也有一棵树肯为你开花', from: '' },
    { label: '给家人', title: '纸树开花', sub: '小时候的冬天，又回来啦', from: '' },
    { label: '通用', title: '纸树开花', sub: '浇一点水，等一夜，雪花就来了', from: '' },
];

function initMaker() {
    const panel = document.getElementById('maker');
    if (!panel) return;
    const $ = (id) => document.getElementById(id);
    const titleEl = $('mk-title'), subEl = $('mk-sub'), fromEl = $('mk-from');
    titleEl.value = CUSTOM.title === '纸树开花' ? '' : CUSTOM.title;
    titleEl.placeholder = '纸树开花';
    subEl.value = CUSTOM.sub;
    fromEl.value = CUSTOM.from;

    $('maker-toggle').addEventListener('click', () => {
        panel.classList.toggle('open');
        document.body.classList.toggle('maker-open');
    });
    $('mk-close').addEventListener('click', () => {
        panel.classList.remove('open');
        document.body.classList.remove('maker-open');
    });

    // 主题色点
    const sw = $('mk-themes');
    Object.entries(THEMES).forEach(([key, t]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch' + (key === CUSTOM.theme ? ' active' : '');
        b.title = t.name;
        b.innerHTML = `<span style="background:#${t.gold.toString(16).padStart(6, '0')}"></span>${t.label}`;
        b.addEventListener('click', () => applyFromPanel(key));
        sw.appendChild(b);
    });

    // 模板
    const tp = $('mk-templates');
    TEMPLATES.forEach((tpl) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.textContent = tpl.label;
        b.addEventListener('click', () => {
            titleEl.value = tpl.title === '纸树开花' ? '' : tpl.title;
            subEl.value = tpl.sub;
            applyFromPanel(null);
        });
        tp.appendChild(b);
    });

    [titleEl, subEl, fromEl].forEach((el) => el.addEventListener('input', () => applyFromPanel(null, true)));
    $('mk-replace').addEventListener('change', (e) => { replaceNextUpload = e.target.checked; });
    $('mk-clear').addEventListener('click', () => { clearPhotos(); setStatus('照片已清空'); });

    $('mk-apply').addEventListener('click', () => applyFromPanel(null));
    $('mk-copy').addEventListener('click', async () => {
        const link = currentLink();
        try { await navigator.clipboard.writeText(link); setStatus('定制链接已复制'); }
        catch { prompt('复制这条链接：', link); }
    });
    $('mk-record').addEventListener('click', () => {
        const u = new URL(currentLink());
        u.searchParams.set('demo', '1');
        location.href = u.toString();
    });

    function currentLink() {
        return buildShareLink({
            title: titleEl.value.trim() || '纸树开花',
            sub: subEl.value.trim(),
            from: fromEl.value.trim(),
            theme: panel.dataset.theme || CUSTOM.theme,
        });
    }
    panel.dataset.theme = CUSTOM.theme;

    function applyFromPanel(themeKey, liveOnly = false) {
        const theme = themeKey || panel.dataset.theme || CUSTOM.theme;
        panel.dataset.theme = theme;
        sw.querySelectorAll('.swatch').forEach((el, i) => {
            el.classList.toggle('active', Object.keys(THEMES)[i] === theme);
        });
        if (liveOnly) {
            // 打字时只实时改标题区，不跳页
            const h1 = document.getElementById('tree-title');
            const sub = document.getElementById('tree-sub');
            const from = document.getElementById('tree-from');
            if (h1) h1.textContent = titleEl.value.trim() || '纸树开花';
            if (sub) { sub.textContent = subEl.value.trim(); sub.hidden = !subEl.value.trim(); }
            if (from) { from.textContent = fromEl.value.trim() ? `— ${fromEl.value.trim()}` : ''; from.hidden = !fromEl.value.trim(); }
            return;
        }
        // 主题/正式应用：带参数重载，颜色在建树前生效，最稳
        location.href = currentLink();
    }
    panel._currentLink = currentLink;
}

/* ---------- 状态显示 ---------- */

/** 面向用户的一行提示。 */
export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

/** 手势原始数值，只有按过 D 才可见。 */
export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
