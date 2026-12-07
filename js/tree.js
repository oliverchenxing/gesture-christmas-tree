/**
 * 树身：装饰物（方块 / 球 / 拐杖糖）、顶端的星星、悬浮金尘。
 *
 * 装饰物和金尘全部走 InstancedMesh：同一种「几何体 + 材质」的组合只提交一次
 * draw call。合起来 3500 个粒子从 3500 次 draw call 降到 6 次，
 * 这是中低端设备能跑满帧的关键。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture, createGlowTexture } from './utils.js';

let star = null;
let lights = null;
let halo = null;
let crystals = null;

/** 结晶生长进度：null = 按加载时长自动长；0..1 = 外部（仪式模式）控制。 */
let bloomOverride = null;
export function setBloom(p) { bloomOverride = p === null ? null : Math.max(0, Math.min(1, p)); }
export function setStarVisible(v) { if (star) star.visible = v; }
export function setLightsVisible(v) { if (lights) lights.visible = v; }

export function createTree() {
    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.1, 0.5, 0),
        new THREE.Vector3(0.3, 0.4, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.5, 32, 32),
        box: new THREE.BoxGeometry(0.55, 0.55, 0.55),
        cane: new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false),
    };

    const mat = {
        gold: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.champagneGold,
            metalness: 1.0, roughness: 0.1,
            envMapIntensity: 2.0,
            emissive: 0x443300, emissiveIntensity: 0.3,
        }),
        green: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.deepGreen,
            metalness: 0.2, roughness: 0.8,
            emissive: 0x002200, emissiveIntensity: 0.2,
        }),
        red: new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.accentRed,
            metalness: 0.3, roughness: 0.2, clearcoat: 1.0,
            emissive: 0x330000,
        }),
        cane: new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.4 }),
    };

    // 审美改版：原版大方块占四成，画面像积木。现在以小颗圆球为主、
    // 方块只作点缀，尺寸整体收小，靠灯串和辉光撑高级感。
    const kinds = [
        { type: 'BOX',          geo: geo.box,    mat: mat.green, weight: 0.14 },
        { type: 'GOLD_BOX',     geo: geo.box,    mat: mat.gold,  weight: 0.10 },
        { type: 'GOLD_SPHERE',  geo: geo.sphere, mat: mat.gold,  weight: 0.52 },
        { type: 'RED',          geo: geo.sphere, mat: mat.red,   weight: 0.19 },
        { type: 'CANE',         geo: geo.cane,   mat: mat.cane,  weight: 0.05 },
    ];

    // InstancedMesh 的容量必须提前确定，所以先掷骰子决定每种各有几个
    const assignments = rollKinds(kinds, CONFIG.particles.count);

    kinds.forEach((kind, k) => {
        const total = assignments[k];
        if (!total) return;

        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);

        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(0.20 + Math.random() * 0.30);
            holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            particleSystem.push(new Particle(holder, kind.type, false, { mesh: instanced, index: i }));
        }
    });

    star = createStar();
    mainGroup.add(star);

    createLights();
    createTrunkAndHalo();
    createCrystals();
}

/**
 * 结晶：像小时候那棵浇水纸树——小白点先冒头，一夜之间爬满枝头。
 * 点位贴在锥体外表面（枝梢处），加载后约 14 秒慢慢「长」出来。
 */
function createCrystals() {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    // 纸树开花的颜色不是均匀撒的，是枝头涂了哪段色、那一片就开哪色：
    // 按「高度段 × 角度扇区」分簇随机，白霜打底，其余是旧玩具那几色——
    // 鹅黄、桃粉、天蓝、青绿，饱和都压低半格，不抢。
    const palette = [0xffffff, 0xf5eeda, 0xf2d060, 0xf0b49a, 0x7fb8e8, 0x63b992, 0xf3cdd3]
        .map((hex) => new THREE.Color(hex));
    const white = palette[0];
    const c = new THREE.Color();
    const h = CONFIG.particles.treeHeight;

    for (let i = 0; i < count; i++) {
        const t = Math.pow(Math.random(), 0.75);
        const y = t * h - h / 2;
        const r = Math.max(CONFIG.particles.treeRadius * (1 - t), 0.5) * (1.0 + Math.random() * 0.22);
        const angle = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(angle) * r;
        const band = Math.floor(t * 6);
        const sector = Math.floor(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 3));
        const cluster = (band * 7 + sector * 3 + ((band + sector) % 3)) % palette.length;
        c.copy(Math.random() < 0.38 ? white : palette[cluster]);
        colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.01,
        map: createGlowTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
    });

    crystals = new THREE.Points(geometry, material);
    crystals.frustumCulled = false;
    mainGroup.add(crystals);
}

/** 螺旋灯串：沿树身锥面盘旋的发光小点，是这版画面的灵魂。 */
function createLights() {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const gold = new THREE.Color(CONFIG.colors.champagneGold);
    const warm = new THREE.Color(0xfff3d6);
    const red = new THREE.Color(CONFIG.colors.accentRed);
    const c = new THREE.Color();

    const h = CONFIG.particles.treeHeight;
    for (let i = 0; i < count; i++) {
        const t = i / count;
        const y = t * h - h / 2;
        const r = Math.max(CONFIG.particles.treeRadius * (1 - t), 0.4) * 1.02;
        const angle = t * Math.PI * 2 * 14 + Math.random() * 0.35;
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.35;
        positions[i * 3 + 2] = Math.sin(angle) * r;

        const roll = Math.random();
        c.copy(roll < 0.72 ? gold : roll < 0.92 ? warm : red);
        colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.42,
        map: createGlowTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
    });

    lights = new THREE.Points(geometry, material);
    lights.frustumCulled = false;
    mainGroup.add(lights);
}

/** 树干 + 树底一圈呼吸光晕，让树「落」在地面上而不是飘着。 */
function createTrunkAndHalo() {
    const h = CONFIG.particles.treeHeight;
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.8, 2.4, 12),
        new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.9 })
    );
    trunk.position.y = -h / 2 - 0.9;
    mainGroup.add(trunk);

    halo = new THREE.Mesh(
        new THREE.RingGeometry(3.2, 10.5, 64),
        new THREE.MeshBasicMaterial({
            color: CONFIG.colors.champagneGold, transparent: true, opacity: 0.10,
            side: THREE.DoubleSide, depthWrite: false,
        })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -h / 2 - 2.05;
    mainGroup.add(halo);
}

/** 每帧调用：星星呼吸 + 灯串闪烁（散开时灯串淡出）+ 光晕呼吸。 */
export function updateTreeGlow() {
    updateStar();
    if (lights) {
        const t = clock.elapsedTime;
        const target = STATE.mode === 'TREE' ? 0.5 + 0.1 * Math.sin(t * 2.2) : 0.08;
        lights.material.opacity += (target - lights.material.opacity) * 0.06;
    }
    if (halo) {
        halo.material.opacity = 0.08 + 0.035 * Math.sin(clock.elapsedTime * 1.4);
    }
    if (crystals) {
        // 结晶生长：自动模式前 14 秒长满；仪式模式由 setBloom 控制
        const t = bloomOverride !== null ? bloomOverride : Math.min(clock.elapsedTime / 14, 1);
        const grow = 1 - Math.pow(1 - t, 3);
        const inTree = STATE.mode === 'TREE';
        crystals.material.size = 0.85 * grow;
        const target = inTree ? 0.9 * grow : 0.08;
        crystals.material.opacity += (target - crystals.material.opacity) * 0.05;
    }
}

/** 按权重把 total 个名额分配给各种装饰物。 */
function rollKinds(kinds, total) {
    const counts = new Array(kinds.length).fill(0);

    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }

    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // 粒子散开后会远超初始包围球，交给 GPU 画就好，不值得每帧重算
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/**
 * 让星星始终正对镜头。
 *
 * 星星是一个沿 Z 轴挤出的扁平五角星，而整棵树是持续自转的 —— 每转过 90°
 * 就会看到它的侧面，变成一块没有形状的金片。做成 billboard 之后，
 * 无论树怎么转、用户怎么拖动视角，星星都保持完整的五角形。
 */
export function updateStar() {
    if (!star) return;

    star.lookAt(camera.position);

    // 轻微的明暗呼吸，让树顶不至于死板
    star.material.emissiveIntensity = 0.5 + 0.18 * Math.sin(clock.elapsedTime * 1.6);
}

function createStar() {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 1.5;
    const innerRadius = 0.7;

    for (let i = 0; i < points * 2; i++) {
        const angle = (i * Math.PI) / points + Math.PI / 2;
        const r = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.4,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.1,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: CONFIG.colors.champagneGold,
        emissive: CONFIG.colors.champagneGold, emissiveIntensity: 0.5,
        metalness: 0.6, roughness: 0.35,
    });

    const star = new THREE.Mesh(geometry, material);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.2, 0);
    return star;
}

/** 悬浮的金色尘埃，只在「散开」状态下可见。 */
export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.08, 0);
    const material = new THREE.MeshBasicMaterial({ color: 0xffeebb, transparent: true, opacity: 0.8 });
    const instanced = makeInstancedMesh(geometry, material, count);

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.5 + Math.random());
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}
