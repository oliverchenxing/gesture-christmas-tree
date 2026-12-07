/**
 * 仪式模式：把真实纸树开花的流程搬进网页——
 * 拆包装 → 拼纸板 → 插底座 → 浇水 → 等一夜 → 自己装饰 → 祝福浮现。
 * 跳过或走完都会回到自由模式（树 + 制作台）。
 */
import { STATE } from './config.js';
import { mainGroup } from './scene.js';
import { setBloom, setStarVisible, setLightsVisible } from './tree.js';
import { CUSTOM } from './custom.js';

const STEPS = [
    { key: 'unpack', label: '拆包装', desc: '一棵还没醒过来的纸树，先拆开它。', action: '拆 开' },
    { key: 'assemble', label: '拼纸板', desc: '两片纸板十字交叉，拼成一棵树的骨架。', action: '拼 好 了' },
    { key: 'base', label: '插底座', desc: '把树稳稳插进底座里，别让它倒。', action: '放 进 底 座' },
    { key: 'water', label: '浇水', desc: '把这瓶「雪花水」慢慢浇在枝头上。', action: '浇 水' },
    { key: 'wait', label: '等一夜', desc: '剩下的交给时间。结晶会自己爬满枝头。', action: null },
    { key: 'decorate', label: '装饰', desc: '趁花开满，给它挂上照片、星星和灯。', action: '装 饰 好 了' },
    { key: 'bless', label: '开花', desc: '', action: null },
];

let step = 0;
let els = {};
let waitTimer = null;

export function isRitualMode() {
    const q = new URLSearchParams(location.search);
    return q.get('demo') !== '1' && q.get('free') !== '1';
}

export function initRitual() {
    if (!isRitualMode()) { setBloom(1); return; }
    els = {
        root: document.getElementById('ritual'),
        label: document.getElementById('ritual-label'),
        desc: document.getElementById('ritual-desc'),
        action: document.getElementById('ritual-action'),
        dots: document.getElementById('ritual-dots'),
        pkg: document.getElementById('package'),
        rain: document.getElementById('rain'),
        bless: document.getElementById('blessing'),
        hour: document.getElementById('ritual-hour'),
        deco: document.getElementById('ritual-deco'),
    };
    if (!els.root) { setBloom(1); return; }

    document.body.classList.add('ritual-active');
    els.root.hidden = false;
    els.pkg.hidden = false;

    // 初始状态：一棵还没拼起来的树——压扁、没星星、没开花
    mainGroup.scale.set(0.03, 1, 0.03);
    mainGroup.position.y = 1.6;
    setStarVisible(false);
    setBloom(0);

    STEPS.forEach((s, i) => {
        const d = document.createElement('span');
        d.className = 'dot' + (i === 0 ? ' on' : '');
        els.dots.appendChild(d);
    });

    els.action.addEventListener('click', onAction);
    document.getElementById('ritual-skip').addEventListener('click', finish);
    document.getElementById('deco-photo').addEventListener('click', () => document.getElementById('file-input').click());
    document.getElementById('deco-star').addEventListener('click', (e) => { toggle(e, setStarVisible); });
    document.getElementById('deco-lights').addEventListener('click', (e) => { toggle(e, setLightsVisible); });
    document.getElementById('bless-save').addEventListener('click', () => document.getElementById('save-btn').click());
    document.getElementById('bless-free').addEventListener('click', () => { els.bless.hidden = true; });

    showStep(0);
}

function toggle(e, fn) {
    const on = e.currentTarget.classList.toggle('on');
    fn(on);
}

function showStep(i) {
    step = i;
    const s = STEPS[i];
    els.label.textContent = `第 ${i + 1} 步 · ${s.label}`;
    els.desc.textContent = s.desc;
    els.action.hidden = !s.action;
    if (s.action) els.action.textContent = s.action;
    els.hour.hidden = s.key !== 'wait';
    els.deco.hidden = s.key !== 'decorate';
    [...els.dots.children].forEach((d, j) => d.classList.toggle('on', j <= i));
}

function onAction() {
    const key = STEPS[step].key;
    if (key === 'unpack') {
        els.pkg.classList.add('torn');
        setTimeout(() => { els.pkg.hidden = true; }, 650);
        showStep(1);
    } else if (key === 'assemble') {
        animateGroup({ sx: 1, sz: 1 }, 1300);
        showStep(2);
    } else if (key === 'base') {
        animateGroup({ y: 0 }, 900, true);
        showStep(3);
    } else if (key === 'water') {
        rain();
        showStep(4);
        startWait();
    } else if (key === 'decorate') {
        bless();
    }
}

/** 简单的补间：把 mainGroup 的缩放/高度推到目标值。 */
function animateGroup({ sx = null, sz = null, y = null }, ms, bounce = false) {
    const from = { x: mainGroup.scale.x, z: mainGroup.scale.z, y: mainGroup.position.y };
    const t0 = performance.now();
    (function tick(now) {
        const t = Math.min((now - t0) / ms, 1);
        const e = bounce ? easeOutBack(t) : easeOut(t);
        if (sx !== null) mainGroup.scale.x = from.x + (sx - from.x) * e;
        if (sz !== null) mainGroup.scale.z = from.z + (sz - from.z) * e;
        if (y !== null) mainGroup.position.y = from.y + (y - from.y) * e;
        if (t < 1) requestAnimationFrame(tick);
    })(t0);
}
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function rain() {
    els.rain.hidden = false;
    els.rain.innerHTML = '';
    for (let i = 0; i < 42; i++) {
        const d = document.createElement('span');
        d.style.left = `${18 + Math.random() * 64}%`;
        d.style.animationDelay = `${Math.random() * 0.9}s`;
        d.style.animationDuration = `${0.7 + Math.random() * 0.6}s`;
        els.rain.appendChild(d);
    }
    setTimeout(() => { els.rain.hidden = true; }, 2400);
}

function startWait() {
    const total = 12000;
    const t0 = performance.now();
    clearInterval(waitTimer);
    waitTimer = setInterval(() => {
        const t = Math.min((performance.now() - t0) / total, 1);
        setBloom(1 - Math.pow(1 - t, 2));
        els.hour.textContent = `第 ${Math.round(t * 24)} 小时 · 结晶中`;
        if (t >= 1) {
            clearInterval(waitTimer);
            els.hour.textContent = '第二天早晨 · 开花了';
            setTimeout(() => showStep(5), 700);
        }
    }, 100);
}

function bless() {
    showStep(6);
    setStarVisible(true);
    const ob = document.getElementById('onboarding');
    if (ob) ob.hidden = true;
    // 特效：先炸成星云，再落回成树，祝福在落回时浮现
    STATE.mode = 'SCATTER';
    setTimeout(() => { STATE.mode = 'TREE'; }, 1500);
    setTimeout(() => {
        document.body.classList.remove('ritual-active');
        document.body.classList.add('revealed');
        els.root.hidden = true;
        const b = els.bless;
        b.querySelector('.bless-title').textContent = CUSTOM.title;
        b.querySelector('.bless-sub').textContent = CUSTOM.sub;
        b.querySelector('.bless-from').textContent = CUSTOM.from ? `— ${CUSTOM.from}` : '';
        b.hidden = false;
    }, 1700);
}

function finish() {
    clearInterval(waitTimer);
    setBloom(1);
    setStarVisible(true);
    mainGroup.scale.set(1, 1, 1);
    mainGroup.position.y = 0;
    els.pkg.hidden = true;
    els.root.hidden = true;
    const ob = document.getElementById('onboarding');
    if (ob) ob.hidden = true;
    document.body.classList.remove('ritual-active');
}
