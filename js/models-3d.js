// --- REAL 3D PROCEDURAL MODEL & PBR TEXTURE FACTORY (Three.js) ---
// Procedural Canvas textures (stone, wood, metal, cloth, scales, fur, bone, ice, lava) + bump maps,
// shared geometry & material caches, and richly detailed multi-part 3D miniatures for all 60 cards & towers.

function getTHREE() {
    return typeof window !== 'undefined' ? window.THREE : null;
}

const matCache = new Map();
const geoCache = new Map();
const texCache = new Map();

/**
 * Safely parse numeric hex, '#rrggbb', or 'rgb/rgba(...)' strings into a 24-bit integer color.
 */
export function parseHexColor(col, fallback = 0xffffff) {
    if (typeof col === 'number' && Number.isFinite(col)) return col;
    if (typeof col !== 'string') return fallback;
    const s = col.trim();
    if (s.startsWith('#')) {
        const hex = s.slice(1);
        if (hex.length === 3) {
            const r = parseInt(hex[0] + hex[0], 16);
            const g = parseInt(hex[1] + hex[1], 16);
            const b = parseInt(hex[2] + hex[2], 16);
            return (r << 16) | (g << 8) | b;
        }
        const n = parseInt(hex.slice(0, 6), 16);
        return Number.isFinite(n) ? n : fallback;
    }
    const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) {
        const r = Math.min(255, parseInt(m[1], 10));
        const g = Math.min(255, parseInt(m[2], 10));
        const b = Math.min(255, parseInt(m[3], 10));
        return (r << 16) | (g << 8) | b;
    }
    return fallback;
}

/**
 * Procedural grayscale/detail CanvasTextures (used as both color detail map + bumpMap).
 * Neutral bright-gray base so Three.js material.color tints them cleanly without darkening too much.
 */
export function getProceduralTexture(kind) {
    if (!kind) return null;
    if (texCache.has(kind)) return texCache.get(kind);
    const THREE = getTHREE();
    if (!THREE || typeof document === 'undefined') return null;

    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    if (kind === 'stone') {
        // High-detail beveled medieval ashlar masonry with micro-cracks & weathered flecks
        ctx.fillStyle = '#c4c8ce';
        ctx.fillRect(0, 0, size, size);
        const rows = 4;
        const rh = size / rows;
        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * 64;
            for (let x = -64; x < size + 64; x += 128) {
                const shade = 194 + ((r * 37 + x * 17) % 36) - 18;
                const bx = x + offset + 3;
                const by = r * rh + 3;
                const bw = 122;
                const bh = rh - 6;
                const bGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
                bGrad.addColorStop(0, `rgb(${Math.min(240, shade + 14)},${Math.min(240, shade + 14)},${Math.min(245, shade + 16)})`);
                bGrad.addColorStop(1, `rgb(${Math.max(120, shade - 18)},${Math.max(120, shade - 18)},${Math.max(125, shade - 14)})`);
                ctx.fillStyle = bGrad;
                ctx.fillRect(bx, by, bw, bh);
                // Crisp chiseled top/left highlight & bottom/right bevel shadow
                ctx.fillStyle = 'rgba(255,255,255,0.28)';
                ctx.fillRect(bx, by, bw, 4);
                ctx.fillRect(bx, by, 4, bh);
                ctx.fillStyle = 'rgba(25,30,40,0.26)';
                ctx.fillRect(bx, by + bh - 4, bw, 4);
                ctx.strokeStyle = 'rgba(32,36,44,0.65)';
                ctx.lineWidth = 4;
                ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
            }
        }
        // Subtle chiseled cracks & mineral speckles
        ctx.strokeStyle = 'rgba(30,35,45,0.28)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 10; k++) {
            const cx = (k * 73 + 21) % size;
            const cy = (k * 109 + 15) % size;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + 12, cy + 8);
            ctx.lineTo(cx + 6, cy + 20);
            ctx.stroke();
        }
        for (let i = 0; i < 420; i++) {
            const px = (i * 53) % size;
            const py = (i * 97) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.11)';
            ctx.fillRect(px, py, 3, 2);
        }
    } else if (kind === 'wood') {
        // Rich carved oak planks with organic grain rings, knots, chamfered seams & iron studs
        ctx.fillStyle = '#d6c8b6';
        ctx.fillRect(0, 0, size, size);
        const planks = 4;
        const pw = size / planks;
        for (let p = 0; p < planks; p++) {
            const shade = 198 + ((p * 41) % 34) - 17;
            const pGrad = ctx.createLinearGradient(p * pw, 0, (p + 1) * pw, 0);
            pGrad.addColorStop(0, `rgb(${shade - 12},${shade - 18},${shade - 26})`);
            pGrad.addColorStop(0.5, `rgb(${shade + 8},${shade + 2},${shade - 8})`);
            pGrad.addColorStop(1, `rgb(${shade - 14},${shade - 20},${shade - 28})`);
            ctx.fillStyle = pGrad;
            ctx.fillRect(p * pw + 2, 0, pw - 4, size);
            // Organic flowing wood grain lines
            ctx.strokeStyle = 'rgba(58,32,12,0.22)';
            ctx.lineWidth = 1.6;
            for (let g = 0; g < 9; g++) {
                ctx.beginPath();
                const gx = p * pw + 6 + g * 6.2;
                ctx.moveTo(gx, 0);
                ctx.bezierCurveTo(gx + 6, size * 0.3, gx - 6, size * 0.7, gx, size);
                ctx.stroke();
            }
            // Wood knot oval
            const ky = ((p * 91 + 48) % (size - 64)) + 32;
            ctx.strokeStyle = 'rgba(55,30,10,0.32)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(p * pw + pw * 0.52, ky, 7, 15, 0.15, 0, Math.PI * 2);
            ctx.stroke();
            // Deep plank groove + highlight edge
            ctx.fillStyle = 'rgba(28,14,4,0.68)';
            ctx.fillRect(p * pw, 0, 3, size);
            ctx.fillStyle = 'rgba(255,245,230,0.16)';
            ctx.fillRect(p * pw + 3, 0, 2, size);
            // Hammered iron nails with specular dot
            for (const ny of [22, size - 22]) {
                ctx.fillStyle = 'rgba(35,38,44,0.75)';
                ctx.beginPath();
                ctx.arc(p * pw + pw * 0.5, ny, 4.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.45)';
                ctx.beginPath();
                ctx.arc(p * pw + pw * 0.5 - 1.3, ny - 1.3, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    } else if (kind === 'metal') {
        // Forged brushed steel armor plate with diagonal sheen, hammered dimples & 3D rivets
        ctx.fillStyle = '#dcdde0';
        ctx.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 2) {
            const v = 204 + ((y * 19) % 30) - 15;
            ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
            ctx.fillRect(0, y, size, 2);
        }
        // Diagonal metallic specular sheen band
        const mGrad = ctx.createLinearGradient(0, 0, size, size);
        mGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
        mGrad.addColorStop(0.35, 'rgba(30,40,55,0.12)');
        mGrad.addColorStop(0.55, 'rgba(255,255,255,0.28)');
        mGrad.addColorStop(1, 'rgba(20,28,40,0.18)');
        ctx.fillStyle = mGrad;
        ctx.fillRect(0, 0, size, size);
        // Subtle forged hammer marks & battle scratches
        for (let i = 0; i < 65; i++) {
            const hx = (i * 47 + 11) % size;
            const hy = (i * 83 + 19) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(20,25,35,0.1)';
            ctx.beginPath();
            ctx.arc(hx, hy, 4 + (i % 5), 0, Math.PI * 2);
            ctx.fill();
        }
        // Beveled armor plate border & 3D rivets
        ctx.strokeStyle = 'rgba(35,42,54,0.52)';
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, size - 16, size - 16);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, size - 24, size - 24);
        const rivets = [[22, 22], [size - 22, 22], [22, size - 22], [size - 22, size - 22], [size / 2, 22], [size / 2, size - 22], [22, size / 2], [size - 22, size / 2]];
        for (const [rx, ry] of rivets) {
            ctx.fillStyle = 'rgba(40,45,55,0.55)';
            ctx.beginPath();
            ctx.arc(rx + 1.5, ry + 1.5, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f1f5f9';
            ctx.beginPath();
            ctx.arc(rx, ry, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath();
            ctx.arc(rx - 1.5, ry - 1.5, 2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (kind === 'gold') {
        // Royal Clash Royale hammered gold & filigree trim
        const gGrad = ctx.createLinearGradient(0, 0, size, size);
        gGrad.addColorStop(0, '#f8ecc2');
        gGrad.addColorStop(0.35, '#d6c182');
        gGrad.addColorStop(0.6, '#fff3c4');
        gGrad.addColorStop(1, '#baa25c');
        ctx.fillStyle = gGrad;
        ctx.fillRect(0, 0, size, size);
        // Fine horizontal burnished metal lines
        for (let y = 0; y < size; y += 3) {
            ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(90,60,10,0.08)';
            ctx.fillRect(0, y, size, 1.5);
        }
        // Embossed royal diamond filigree border
        ctx.strokeStyle = 'rgba(110,72,10,0.42)';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, size - 20, size - 20);
        for (let x = 28; x < size - 20; x += 40) {
            for (const y of [28, size - 28]) {
                ctx.fillStyle = 'rgba(255,250,220,0.65)';
                ctx.beginPath();
                ctx.moveTo(x, y - 7);
                ctx.lineTo(x + 7, y);
                ctx.lineTo(x, y + 7);
                ctx.lineTo(x - 7, y);
                ctx.closePath();
                ctx.fill();
            }
        }
    } else if (kind === 'cloth') {
        // Fine royal woven twill fabric with stitched trim & draped folds
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < size; i += 5) {
            ctx.fillStyle = 'rgba(0,0,0,0.065)';
            ctx.fillRect(i, 0, 2, size);
            ctx.fillRect(0, i, size, 2);
        }
        // Subtle diagonal twill weave
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1.5;
        for (let d = -size; d < size * 2; d += 12) {
            ctx.beginPath();
            ctx.moveTo(d, 0);
            ctx.lineTo(d + size, size);
            ctx.stroke();
        }
        // Draped fabric folds
        const grad = ctx.createLinearGradient(0, 0, size, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0.16)');
        grad.addColorStop(0.22, 'rgba(255,255,255,0.18)');
        grad.addColorStop(0.5, 'rgba(0,0,0,0.12)');
        grad.addColorStop(0.78, 'rgba(255,255,255,0.18)');
        grad.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        // Stitched hem lines along top/bottom
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 12, size - 16, size - 24);
        ctx.setLineDash([]);
    } else if (kind === 'leather') {
        // Cured pebbled leather with hand-stitched seams
        ctx.fillStyle = '#cbc3ba';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 480; i++) {
            const lx = (i * 59 + 7) % size;
            const ly = (i * 103 + 13) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(40,22,10,0.14)' : 'rgba(255,245,235,0.14)';
            ctx.beginPath();
            ctx.arc(lx, ly, 2.8 + (i % 3), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.strokeStyle = 'rgba(35,18,6,0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, size - 20, size - 20);
        ctx.strokeStyle = 'rgba(250,235,200,0.52)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.strokeRect(18, 18, size - 36, size - 36);
        ctx.setLineDash([]);
    } else if (kind === 'skin') {
        // Warm painted Clash Royale sculpted skin shading
        const sGrad = ctx.createRadialGradient(size * 0.45, size * 0.4, 18, size * 0.5, size * 0.5, size * 0.65);
        sGrad.addColorStop(0, '#f2e8e2');
        sGrad.addColorStop(0.65, '#e2d5ce');
        sGrad.addColorStop(1, '#cdbdb5');
        ctx.fillStyle = sGrad;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 240; i++) {
            const sx = (i * 67) % size;
            const sy = (i * 113) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(180,120,100,0.06)' : 'rgba(255,250,245,0.08)';
            ctx.fillRect(sx, sy, 3, 3);
        }
    } else if (kind === 'scales') {
        // Layered overlapping dragon/goblin scales with specular rims
        ctx.fillStyle = '#b4b8bc';
        ctx.fillRect(0, 0, size, size);
        const r = 22;
        for (let row = -1; row < 12; row++) {
            for (let col = -1; col < 10; col++) {
                const cx = col * 36 + (row % 2) * 18;
                const cy = row * 24;
                const scGrad = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, r);
                scGrad.addColorStop(0, '#efefef');
                scGrad.addColorStop(0.65, (row + col) % 2 === 0 ? '#d2d6dc' : '#c2c7ce');
                scGrad.addColorStop(1, '#8c929c');
                ctx.fillStyle = scGrad;
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = 'rgba(25,32,38,0.54)';
                ctx.lineWidth = 2.4;
                ctx.stroke();
            }
        }
    } else if (kind === 'fur') {
        // Multi-layered directional fur & beard strokes
        ctx.fillStyle = '#cfcbc6';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 620; i++) {
            const fx = (i * 37) % size;
            const fy = (i * 71) % size;
            ctx.strokeStyle = i % 3 === 0 ? 'rgba(38,22,8,0.26)' : (i % 3 === 1 ? 'rgba(255,255,255,0.26)' : 'rgba(90,65,40,0.16)');
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.quadraticCurveTo(fx + ((i % 7) - 3), fy + 9, fx + ((i % 5) - 2), fy + 18);
            ctx.stroke();
        }
    } else if (kind === 'bone') {
        // Aged carved ivory bone with marrow speckles & hairline cracks
        const bGrad = ctx.createLinearGradient(0, 0, size, size);
        bGrad.addColorStop(0, '#f3f0e6');
        bGrad.addColorStop(1, '#d8d1be');
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 180; i++) {
            const bx = (i * 43) % size;
            const by = (i * 89) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(95,82,58,0.14)' : 'rgba(255,255,255,0.22)';
            ctx.fillRect(bx, by, 7, 2.5);
        }
        ctx.strokeStyle = 'rgba(85,72,50,0.24)';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 6; k++) {
            const cx = (k * 57 + 18) % size;
            const cy = (k * 83 + 22) % size;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + 16, cy + 9);
            ctx.lineTo(cx + 26, cy + 4);
            ctx.stroke();
        }
    } else if (kind === 'ice') {
        // Faceted crystalline frost with sharp diamond refractions
        const iGrad = ctx.createLinearGradient(0, 0, size, size);
        iGrad.addColorStop(0, '#eefaff');
        iGrad.addColorStop(0.5, '#c4ebff');
        iGrad.addColorStop(1, '#e0f7ff');
        ctx.fillStyle = iGrad;
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 24; i++) {
            const x1 = (i * 53) % size;
            const y1 = (i * 79) % size;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.32)' : 'rgba(125,211,252,0.22)';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + 36, y1 + 14);
            ctx.lineTo(x1 + 18, y1 + 48);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.82)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    } else if (kind === 'lava') {
        // Cracked obsidian volcanic rock with glowing magma fissures
        ctx.fillStyle = '#332b2b';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 16; i++) {
            const lx = (i * 37) % size;
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(lx, 0);
            ctx.lineTo(lx + 26, size * 0.48);
            ctx.lineTo(lx - 18, size);
            ctx.stroke();
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
    } else if (kind === 'evo') {
        // Royal Clash Royale Evolution Crystal & Amethyst Energy Armor!
        const eGrad = ctx.createLinearGradient(0, 0, size, size);
        eGrad.addColorStop(0, '#f5d0fe');
        eGrad.addColorStop(0.45, '#c084fc');
        eGrad.addColorStop(1, '#9333ea');
        ctx.fillStyle = eGrad;
        ctx.fillRect(0, 0, size, size);
        // Faceted crystalline diamond tiles
        for (let row = 0; row < 6; row++) {
            for (let col = 0; col < 6; col++) {
                const cx = col * 48 + (row % 2) * 24;
                const cy = row * 48;
                ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(255,255,255,0.26)' : 'rgba(88,28,135,0.22)';
                ctx.beginPath();
                ctx.moveTo(cx, cy - 22);
                ctx.lineTo(cx + 22, cy);
                ctx.lineTo(cx, cy + 22);
                ctx.lineTo(cx - 22, cy);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = 'rgba(250,232,255,0.68)';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    texCache.set(kind, tex);
    return tex;
}

export function getMat(color, opts = {}) {
    const THREE = getTHREE();
    const hexColor = parseHexColor(color, 0xffffff);
    const hexEmissive = opts.emissive !== undefined ? parseHexColor(opts.emissive, 0x000000) : 0x000000;
    const rawOp = opts.opacity ?? 1;
    const opacity = rawOp < 1 ? Math.round(rawOp * 20) / 20 : 1;
    const texKind = opts.tex || '';
    const doubleSide = opts.doubleSide ? 1 : 0;
    const depthWrite = opts.depthWrite === false ? 0 : 1;
    const key = `${hexColor}_${opts.roughness ?? 0.65}_${opts.metalness ?? 0.1}_${hexEmissive}_${opts.emissiveIntensity ?? 0}_${opacity}_${opts.transparent ? 1 : 0}_${opts.flatShading ? 1 : 0}_${texKind}_${doubleSide}_${depthWrite}`;
    if (matCache.has(key)) return matCache.get(key);

    const matOpts = {
        color: hexColor,
        roughness: opts.roughness ?? 0.65,
        metalness: opts.metalness ?? 0.1,
        emissive: hexEmissive,
        emissiveIntensity: opts.emissiveIntensity ?? 0,
        transparent: Boolean(opts.transparent),
        opacity,
        flatShading: Boolean(opts.flatShading),
        depthWrite: opts.depthWrite !== false
    };
    if (doubleSide) matOpts.side = THREE.DoubleSide;
    if (texKind) {
        const tex = getProceduralTexture(texKind);
        if (tex) {
            matOpts.map = tex;
            matOpts.bumpMap = tex;
            matOpts.bumpScale = opts.bumpScale ?? 0.055;
        }
    }
    const m = new THREE.MeshStandardMaterial(matOpts);
    matCache.set(key, m);
    return m;
}

function getBox(w, h, d) {
    const THREE = getTHREE();
    const k = `b_${w}_${h}_${d}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
    return geoCache.get(k);
}

function getSphere(r, ws = 12, hs = 10) {
    const THREE = getTHREE();
    const k = `s_${r}_${ws}_${hs}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, ws, hs));
    return geoCache.get(k);
}

function getCyl(rt, rb, h, seg = 10) {
    const THREE = getTHREE();
    const k = `c_${rt}_${rb}_${h}_${seg}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
    return geoCache.get(k);
}

function getCone(r, h, seg = 8) {
    const THREE = getTHREE();
    const k = `cn_${r}_${h}_${seg}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.ConeGeometry(r, h, seg));
    return geoCache.get(k);
}

function getTorus(r, tube, rs = 8, ts = 16) {
    const THREE = getTHREE();
    const k = `t_${r}_${tube}_${rs}_${ts}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.TorusGeometry(r, tube, rs, ts));
    return geoCache.get(k);
}

function addPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true) {
    const THREE = getTHREE();
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
}

function teamColors(team) {
    return team === 'player'
        ? { main: 0x1d4ed8, light: 0x3b82f6, dark: 0x1e3a8a, accent: 0xfacc15, banner: 0x2563eb }
        : { main: 0xb91c1c, light: 0xef4444, dark: 0x7f1d1d, accent: 0xfde047, banner: 0xdc2626 };
}

// =========================================================================
// 1. REAL 3D PRINCESS & KING TOWERS (Textured Masonry, Buttresses, Gate, Banners, King Cannon)
// =========================================================================
export function buildTower3D(tower) {
    const THREE = getTHREE();
    const root = new THREE.Group();
    const isKing = tower.kind === 'king';
    const tc = teamColors(tower.team);

    const stoneMat = getMat(0xcbd5e1, { roughness: 0.88, tex: 'stone', bumpScale: 0.08 });
    const stoneDark = getMat(0x64748b, { roughness: 0.92, tex: 'stone', bumpScale: 0.09 });
    const stoneTrim = getMat(0x94a3b8, { roughness: 0.82, tex: 'stone', bumpScale: 0.06 });
    const woodMat = getMat(0x7c3f12, { roughness: 0.85, tex: 'wood', bumpScale: 0.07 });
    const woodDark = getMat(0x451a03, { roughness: 0.9, tex: 'wood', bumpScale: 0.06 });
    const teamCloth = getMat(tc.banner, { roughness: 0.65, tex: 'cloth', bumpScale: 0.04 });
    const goldMat = getMat(0xf59e0b, { roughness: 0.24, metalness: 0.84, tex: 'gold', bumpScale: 0.04 });
    const ironMat = getMat(0x334155, { roughness: 0.42, metalness: 0.72, tex: 'metal', bumpScale: 0.04 });

    const intact = new THREE.Group();
    const w = isKing ? 3.15 : 2.32;
    const h = isKing ? 3.55 : 2.75;

    // Stepped stone foundation plinth
    addPart(intact, getBox(w + 0.56, 0.36, w + 0.56), stoneDark, 0, 0.18, 0);
    addPart(intact, getBox(w + 0.3, 0.28, w + 0.3), stoneTrim, 0, 0.48, 0);

    // Main stone fortress body
    addPart(intact, getBox(w, h, w), stoneMat, 0, 0.58 + h / 2, 0);

    // 4 Corner stone buttress pillars with iron bands
    const cOff = w / 2 - 0.02;
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            addPart(intact, getBox(0.42, h + 0.14, 0.42), stoneDark, sx * cOff, 0.6 + h / 2, sz * cOff);
            addPart(intact, getBox(0.46, 0.14, 0.46), ironMat, sx * cOff, 1.35, sz * cOff);
        }
    }

    // Recessed arched oak castle gate on the front face
    const frontZ = tower.team === 'player' ? -w / 2 - 0.04 : w / 2 + 0.04;
    const dirZ = tower.team === 'player' ? -1 : 1;
    addPart(intact, getBox(isKing ? 1.15 : 0.82, isKing ? 1.35 : 1.05, 0.14), stoneDark, 0, 1.12, frontZ);
    addPart(intact, getBox(isKing ? 0.92 : 0.64, isKing ? 1.15 : 0.88, 0.16), woodDark, 0, 1.04, frontZ + dirZ * 0.02);
    // Iron gate cross-bars
    addPart(intact, getBox(isKing ? 0.94 : 0.66, 0.08, 0.18), ironMat, 0, 0.82, frontZ + dirZ * 0.03);
    addPart(intact, getBox(isKing ? 0.94 : 0.66, 0.08, 0.18), ironMat, 0, 1.24, frontZ + dirZ * 0.03);

    // Wooden timber brackets supporting the parapet overhang
    const deckY = 0.58 + h;
    addPart(intact, getBox(w + 0.44, 0.24, w + 0.44), woodMat, 0, deckY - 0.06, 0);
    addPart(intact, getBox(w + 0.34, 0.22, w + 0.34), stoneTrim, 0, deckY + 0.12, 0);

    // Royal team cloth skirt & pleated hanging banners with gold trim
    addPart(intact, getBox(w + 0.08, 0.44, w + 0.08), teamCloth, 0, deckY - 0.38, 0);
    addPart(intact, getBox(w + 0.11, 0.08, w + 0.11), goldMat, 0, deckY - 0.6, 0);
    // Front & side royal tapestry banners
    const banW = isKing ? 1.05 : 0.78;
    const banH = isKing ? 1.28 : 0.98;
    addPart(intact, getBox(banW, banH, 0.08), teamCloth, 0, deckY - 0.95, frontZ + dirZ * 0.06);
    addPart(intact, getBox(banW + 0.08, 0.1, 0.1), goldMat, 0, deckY - 0.34, frontZ + dirZ * 0.07);
    addPart(intact, getBox(banW * 0.55, 0.18, 0.1), goldMat, 0, deckY - 0.98, frontZ + dirZ * 0.08);
    // Side heraldic shields
    for (const sx of [-1, 1]) {
        addPart(intact, getCyl(0.32, 0.26, 0.1, 6), goldMat, sx * (w / 2 + 0.05), deckY - 1.15, 0, 0, 0, Math.PI / 2);
        addPart(intact, getCyl(0.24, 0.2, 0.12, 6), teamCloth, sx * (w / 2 + 0.07), deckY - 1.15, 0, 0, 0, Math.PI / 2);
    }

    // Top parapet stone crenellations (merlons)
    const crenelY = deckY + 0.44;
    const half = (w + 0.26) / 2;
    const steps = isKing ? [-half, -half * 0.34, half * 0.34, half] : [-half, 0, half];
    for (const cx of steps) {
        addPart(intact, getBox(0.38, 0.44, 0.34), stoneMat, cx, crenelY, -half);
        addPart(intact, getBox(0.38, 0.44, 0.34), stoneMat, cx, crenelY, half);
    }
    for (const cz of steps.slice(1, -1)) {
        addPart(intact, getBox(0.34, 0.44, 0.38), stoneMat, -half, crenelY, cz);
        addPart(intact, getBox(0.34, 0.44, 0.38), stoneMat, half, crenelY, cz);
    }

    // Wooden inner fighting deck floor
    addPart(intact, getBox(w - 0.15, 0.1, w - 0.15), woodMat, 0, deckY + 0.22, 0);

    // Defender on top: Crowned King + Velvet Throne + Cannon OR Aiming Princess Archer!
    const defender = new THREE.Group();
    defender.position.set(0, deckY + 0.28, 0);

    const skinMat = getMat(0xfcd5b5, { roughness: 0.62, tex: 'skin', bumpScale: 0.02 });
    const hairMat = getMat(0x5c3317, { roughness: 0.85, tex: 'fur', bumpScale: 0.03 });

    if (isKing) {
        // Ornate velvet & gold royal throne backrest
        addPart(defender, getBox(1.15, 1.15, 0.18), goldMat, 0, 0.58, -dirZ * 0.42);
        addPart(defender, getBox(0.92, 0.96, 0.2), teamCloth, 0, 0.56, -dirZ * 0.4);
        // King body with white ermine fur collar
        addPart(defender, getCyl(0.46, 0.58, 0.95, 10), teamCloth, 0, 0.48, 0);
        addPart(defender, getTorus(0.46, 0.12, 8, 14), getMat(0xf8fafc, { roughness: 0.9, tex: 'fur' }), 0, 0.86, 0, Math.PI / 2, 0, 0);
        addPart(defender, getCyl(0.56, 0.56, 0.14, 10), goldMat, 0, 0.36, 0);
        // Head, eyes, bushy mustache & royal beard
        addPart(defender, getSphere(0.4, 12, 10), skinMat, 0, 1.24, 0);
        addPart(defender, getBox(0.46, 0.24, 0.24), hairMat, 0, 1.06, dirZ * 0.28);
        addPart(defender, getBox(0.54, 0.12, 0.14), hairMat, 0, 1.18, dirZ * 0.35);
        addPart(defender, getSphere(0.06, 6, 6), getMat(0x111827), -0.14, 1.29, dirZ * 0.34, 0, 0, 0, false);
        addPart(defender, getSphere(0.06, 6, 6), getMat(0x111827), 0.14, 1.29, dirZ * 0.34, 0, 0, 0, false);
        // Jeweled Golden Crown with 5 spires
        addPart(defender, getCyl(0.42, 0.36, 0.28, 8), goldMat, 0, 1.56, 0);
        for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2;
            addPart(defender, getCone(0.1, 0.26, 5), goldMat, Math.cos(ang) * 0.32, 1.78, Math.sin(ang) * 0.32);
        }
        addPart(defender, getSphere(0.08, 8, 8), getMat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.4 }), 0, 1.58, dirZ * 0.38, 0, 0, 0, false);

        // Detailed King Cannon (pops out when active!)
        const cannon = new THREE.Group();
        addPart(cannon, getBox(0.7, 0.28, 0.72), woodMat, 0, 0.32, 0.55);
        addPart(cannon, getCyl(0.24, 0.34, 1.18, 12), ironMat, 0, 0.56, 0.82, Math.PI / 2, 0, 0);
        addPart(cannon, getTorus(0.26, 0.05, 8, 14), goldMat, 0, 0.56, 1.38);
        addPart(cannon, getTorus(0.32, 0.05, 8, 14), goldMat, 0, 0.56, 0.75);
        for (const sx of [-0.42, 0.42]) {
            addPart(cannon, getCyl(0.24, 0.24, 0.1, 10), woodDark, sx, 0.26, 0.62, 0, 0, Math.PI / 2);
        }
        cannon.visible = false;
        defender.add(cannon);
        root.userData.kingCannon = cannon;
    } else {
        // Princess Archer on top!
        addPart(defender, getCone(0.36, 0.88, 10), teamCloth, 0, 0.44, 0);
        addPart(defender, getBox(0.56, 0.18, 0.26), getMat(tc.light, { tex: 'cloth' }), 0, 0.78, 0);
        // Arrow quiver on back
        addPart(defender, getCyl(0.09, 0.07, 0.5, 8), woodMat, -0.18, 0.68, -0.24, 0.25, 0, 0.2);
        // Head, hair bun & golden tiara
        addPart(defender, getSphere(0.27, 10, 8), skinMat, 0, 1.05, 0);
        addPart(defender, getSphere(0.29, 10, 8), hairMat, 0, 1.1, -0.06);
        addPart(defender, getSphere(0.14, 8, 6), hairMat, 0, 1.16, -0.26);
        addPart(defender, getTorus(0.22, 0.04, 6, 12), goldMat, 0, 1.24, 0.02, Math.PI / 2, 0, 0);
        // Curved 3D Bow + nocked fire arrow
        addPart(defender, getTorus(0.34, 0.04, 6, 12), woodMat, 0.32, 0.74, 0.28, 0, Math.PI / 2, 0);
        addPart(defender, getCyl(0.025, 0.025, 0.62, 6), woodDark, 0.32, 0.74, 0.36, Math.PI / 2, 0, 0);
        addPart(defender, getSphere(0.06, 6, 6), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.4 }), 0.32, 0.74, 0.68, 0, 0, 0, false);
    }
    intact.add(defender);
    root.userData.turret = defender;

    // Destroyed Stone Rubble Ruins (shown when tower.destroyed)
    const ruins = new THREE.Group();
    addPart(ruins, getBox(w + 0.42, 0.26, w + 0.42), stoneDark, 0, 0.13, 0);
    addPart(ruins, getCyl(w * 0.46, w * 0.5, 0.12, 10), getMat(0x1e293b, { roughness: 1 }), 0, 0.28, 0);
    const rubblePos = [
        [-0.75, 0.48, -0.55, 0.78, 0.68, 0.66],
        [0.68, 0.42, -0.52, 0.74, 0.52, 0.7],
        [-0.58, 0.38, 0.65, 0.82, 0.46, 0.6],
        [0.64, 0.54, 0.54, 0.68, 0.82, 0.62],
        [0.05, 0.32, 0.12, 0.9, 0.34, 0.75]
    ];
    for (const [rx, ry, rz, rw, rh, rd] of rubblePos) {
        addPart(ruins, getBox(rw, rh, rd), stoneMat, rx, ry, rz, 0.18, rx * 1.1, rz * 0.4);
    }
    ruins.visible = false;

    // Crystalline translucent 3D Ice Encasement when Frozen!
    const iceBlock = new THREE.Group();
    const iceMat = getMat(0x7dd3fc, {
        roughness: 0.12,
        metalness: 0.15,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.58,
        tex: 'ice',
        bumpScale: 0.08,
        depthWrite: false
    });
    addPart(iceBlock, getBox(w + 0.65, h + 1.4, w + 0.65), iceMat, 0, (h + 1.4) / 2, 0, 0, 0, 0, false);
    for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * Math.PI * 2 + 0.4;
        addPart(iceBlock, getCone(0.45, 1.5, 5), iceMat, Math.cos(ang) * (w * 0.58), 0.75, Math.sin(ang) * (w * 0.58), 0.2, ang, 0, false);
    }
    iceBlock.visible = false;

    root.add(intact);
    root.add(ruins);
    root.add(iceBlock);
    root.userData.aliveGroup = intact;
    root.userData.ruinGroup = ruins;
    root.userData.iceBlock = iceBlock;
    return root;
}

// =========================================================================
// 2. REAL 3D BUILDINGS (Textured Stone, Timber, Brass, Glowing Cores)
// =========================================================================
export function buildBuilding3D(unit) {
    const THREE = getTHREE();
    const root = new THREE.Group();
    const id = unit.def.id;
    const tc = teamColors(unit.team);

    const stoneMat = getMat(0x94a3b8, { roughness: 0.88, tex: 'stone', bumpScale: 0.09 });
    const stoneDark = getMat(0x475569, { roughness: 0.92, tex: 'stone', bumpScale: 0.1 });
    const woodMat = getMat(0x854d0e, { roughness: 0.84, tex: 'wood', bumpScale: 0.08 });
    const woodDark = getMat(0x451a03, { roughness: 0.9, tex: 'wood', bumpScale: 0.07 });
    const ironMat = getMat(0x334155, { roughness: 0.38, metalness: 0.78, tex: 'metal', bumpScale: 0.05 });
    const steelMat = getMat(0xcbd5e1, { roughness: 0.28, metalness: 0.86, tex: 'metal', bumpScale: 0.04 });
    const goldMat = getMat(0xf59e0b, { roughness: 0.24, metalness: 0.86, tex: 'gold', bumpScale: 0.04 });
    const teamMat = getMat(tc.main, { roughness: 0.55, tex: 'cloth', bumpScale: 0.04 });
    const teamLight = getMat(tc.light, { roughness: 0.5, tex: 'cloth', bumpScale: 0.03 });
    const isEvoBld = Boolean(unit.isEvolved);
    const evoArmorMat = getMat(0xa855f7, { roughness: 0.28, metalness: 0.72, emissive: 0x7e22ce, emissiveIntensity: 0.65, tex: 'evo', bumpScale: 0.06 });
    const evoGlowMat = getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 2.1, roughness: 0.12 });

    // Layered octagonal stone plinth with bevelled trim & team ring
    addPart(root, getCyl(1.14, 1.24, 0.26, 8), stoneDark, 0, 0.13, 0);
    addPart(root, getCyl(1.04, 1.12, 0.14, 8), stoneMat, 0, 0.31, 0);
    addPart(root, getCyl(0.96, 1.0, 0.09, 8), teamMat, 0, 0.41, 0);

    if (unit.isEvolved) {
        const evoAuraRing = new THREE.Mesh(
            new THREE.RingGeometry(1.22, 1.48, 24),
            getMat(0xf0abfc, { emissive: 0xc026d3, emissiveIntensity: 1.55, transparent: true, opacity: 0.85, doubleSide: true, depthWrite: false })
        );
        evoAuraRing.rotation.x = -Math.PI / 2;
        evoAuraRing.position.y = 0.06;
        root.add(evoAuraRing);
        root.userData.evoAuraRing = evoAuraRing;

        const evoCrown = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.24, 0),
            getMat(0xf5d0fe, { emissive: 0xd946ef, emissiveIntensity: 1.9, roughness: 0.15, metalness: 0.35 })
        );
        evoCrown.scale.set(0.85, 1.35, 0.85);
        evoCrown.position.y = 2.65;
        root.add(evoCrown);
        root.userData.evoCrown = evoCrown;
        root.userData.evoCrownBaseY = 2.65;
    }

    const turret = new THREE.Group();
    turret.position.set(0, 0.44, 0);

    if (id === 'cannon') {
        // Heavy timber naval gun carriage (Evo Cannon: royal-purple armored carriage, amethyst muzzle & purple cannonballs!)
        addPart(turret, getBox(0.92, 0.24, 1.04), isEvoBld ? evoArmorMat : woodMat, 0, 0.18, -0.04);
        addPart(turret, getBox(0.16, 0.46, 0.96), isEvoBld ? evoArmorMat : woodDark, -0.38, 0.38, -0.02);
        addPart(turret, getBox(0.16, 0.46, 0.96), isEvoBld ? evoArmorMat : woodDark, 0.38, 0.38, -0.02);
        // Rear iron recoil cascabel & heavy tapered cannon barrel
        addPart(turret, getCyl(0.28, 0.42, 1.48, 14), ironMat, 0, 0.68, 0.26, Math.PI / 2, 0, 0);
        addPart(turret, getSphere(0.24, 10, 8), isEvoBld ? evoArmorMat : ironMat, 0, 0.68, -0.48); // Breech knob
        addPart(turret, getTorus(0.32, 0.06, 8, 16), isEvoBld ? evoGlowMat : goldMat, 0, 0.68, 0.95); // Flared muzzle ring
        addPart(turret, getTorus(0.37, 0.055, 8, 16), isEvoBld ? evoArmorMat : goldMat, 0, 0.68, 0.46); // Mid-barrel band
        addPart(turret, getTorus(0.42, 0.055, 8, 16), goldMat, 0, 0.68, -0.04); // Breech brass band
        addPart(turret, getCyl(0.22, 0.22, 0.08, 10), getMat(0x090d16, { roughness: 0.95 }), 0, 0.68, 0.99, Math.PI / 2, 0, 0); // Dark bore
        // Spoked wooden wheels with iron rims & gold/purple hubs
        for (const sx of [-0.56, 0.56]) {
            addPart(turret, getCyl(0.36, 0.36, 0.12, 14), woodDark, sx, 0.32, 0.02, 0, 0, Math.PI / 2);
            addPart(turret, getTorus(0.35, 0.045, 6, 14), isEvoBld ? evoArmorMat : ironMat, sx, 0.32, 0.02, 0, Math.PI / 2, 0);
            addPart(turret, getCyl(0.12, 0.12, 0.18, 8), isEvoBld ? evoGlowMat : goldMat, sx, 0.32, 0.02, 0, 0, Math.PI / 2);
        }
        // Stacked cannonballs next to base
        addPart(root, getSphere(0.18, 8, 8), isEvoBld ? evoArmorMat : ironMat, -0.78, 0.56, -0.58);
        addPart(root, getSphere(0.18, 8, 8), isEvoBld ? evoArmorMat : ironMat, -0.52, 0.56, -0.66);
        addPart(root, getSphere(0.18, 8, 8), isEvoBld ? evoGlowMat : ironMat, -0.65, 0.78, -0.62);
        if (isEvoBld) root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
    } else if (id === 'bombtower') {
        // Tall octagonal stone watchtower + timber corner struts + battlements + Skeleton bombardier with aviator goggles & blazing bomb
        addPart(root, getCyl(0.76, 0.94, 1.56, 8), stoneMat, 0, 1.18, 0);
        // Vertical timber corner beams
        for (const [bx, bz] of [[-0.64, -0.64], [0.64, -0.64], [-0.64, 0.64], [0.64, 0.64]]) {
            addPart(root, getBox(0.14, 1.56, 0.14), woodDark, bx, 1.18, bz);
        }
        // Wooden ladder up front
        addPart(root, getBox(0.06, 1.48, 0.06), woodMat, -0.18, 1.16, 0.84);
        addPart(root, getBox(0.06, 1.48, 0.06), woodMat, 0.18, 1.16, 0.84);
        for (let ly = 0.68; ly <= 1.72; ly += 0.26) {
            addPart(root, getBox(0.4, 0.05, 0.05), woodMat, 0, ly, 0.85);
        }
        // Platform + team banner + wooden parapet crenels
        addPart(root, getCyl(0.98, 0.86, 0.26, 8), woodMat, 0, 2.02, 0);
        addPart(root, getCyl(0.94, 0.94, 0.16, 8), teamMat, 0, 1.84, 0);
        for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            addPart(root, getBox(0.28, 0.24, 0.12), woodDark, Math.cos(ang) * 0.86, 2.24, Math.sin(ang) * 0.86, 0, -ang + Math.PI / 2, 0);
        }
        turret.position.set(0, 2.15, 0);
        // Skeleton bombardier with aviator cap & brass goggles
        const boneMat = getMat(0xf1f5f9, { tex: 'bone' });
        addPart(turret, getCyl(0.2, 0.24, 0.38, 8), teamMat, 0, 0.22, 0);
        addPart(turret, getSphere(0.26, 10, 8), boneMat, 0, 0.58, 0);
        addPart(turret, getSphere(0.28, 9, 7), woodDark, 0, 0.68, -0.02); // Aviator cap
        addPart(turret, getTorus(0.08, 0.028, 6, 10), goldMat, -0.1, 0.62, 0.24, 0, 0, 0, false);
        addPart(turret, getTorus(0.08, 0.028, 6, 10), goldMat, 0.1, 0.62, 0.24, 0, 0, 0, false);
        // Blazing giant bomb held aloft + extra bomb barrel
        addPart(turret, getSphere(0.32, 10, 8), ironMat, 0.4, 0.66, 0.26);
        addPart(turret, getCyl(0.09, 0.1, 0.12, 8), steelMat, 0.4, 0.96, 0.26);
        addPart(turret, getSphere(0.11, 7, 7), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.3 }), 0.4, 1.08, 0.26, 0, 0, 0, false);
        addPart(turret, getCyl(0.26, 0.24, 0.36, 8), woodDark, -0.42, 0.22, -0.2);
        addPart(turret, getSphere(0.2, 8, 6), ironMat, -0.42, 0.46, -0.2);
    } else if (id === 'infernotower') {
        // Volcanic obsidian spire with glowing magma core, iron containment bands, jagged obsidian crown & blazing Eye of Fire
        const lavaStone = isEvoBld
            ? getMat(0x2e1065, { roughness: 0.55, tex: 'evo', bumpScale: 0.1, emissive: 0x7e22ce, emissiveIntensity: 0.7 })
            : getMat(0x27272a, { roughness: 0.82, tex: 'lava', bumpScale: 0.1, emissive: 0x9a3412, emissiveIntensity: 0.65 });
        const magmaGlow = isEvoBld ? evoGlowMat : getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 2.1, roughness: 0.15 });
        const collarMat = isEvoBld ? evoArmorMat : ironMat;
        addPart(root, getCyl(0.48, 0.84, 2.1, 8), lavaStone, 0, 1.44, 0);
        // Glowing vertical magma/amethyst ribs
        for (let a = 0; a < 4; a++) {
            const ang = (a / 4) * Math.PI * 2;
            addPart(root, getBox(0.12, 1.85, 0.14), magmaGlow, Math.cos(ang) * 0.62, 1.38, Math.sin(ang) * 0.62, 0, -ang, 0, false);
        }
        // Heavy iron/Evo-purple containment collars
        addPart(root, getTorus(0.74, 0.085, 8, 16), collarMat, 0, 0.85, 0, Math.PI / 2, 0, 0);
        addPart(root, getTorus(0.62, 0.08, 8, 16), collarMat, 0, 1.5, 0, Math.PI / 2, 0, 0);
        addPart(root, getTorus(0.52, 0.075, 8, 16), collarMat, 0, 2.15, 0, Math.PI / 2, 0, 0);
        // Twin curved horns cradling the Eye of Fire (Evo: purple amethyst twin prongs!)
        addPart(root, getCone(0.2, 0.95, 6), collarMat, -0.52, 2.66, 0, 0, 0, 0.28);
        addPart(root, getCone(0.2, 0.95, 6), collarMat, 0.52, 2.66, 0, 0, 0, -0.28);
        addPart(root, getCone(0.14, 0.62, 5), lavaStone, 0, 2.52, -0.44, -0.3, 0, 0);
        const eye = addPart(root, getSphere(0.44, 14, 12), magmaGlow, 0, 2.78, 0);
        addPart(eye, getSphere(0.22, 10, 8), getMat(isEvoBld ? 0xf5d0fe : 0xfef9c3, { emissive: isEvoBld ? 0xe879f9 : 0xfacc15, emissiveIntensity: 2.5 }), 0, 0, 0.28, 0, 0, 0, false);
        addPart(eye, getTorus(0.58, 0.06, 8, 18), getMat(isEvoBld ? 0xe879f9 : 0xfef08a, { emissive: isEvoBld ? 0xc026d3 : 0xf59e0b, emissiveIntensity: 1.7 }), 0, 0, 0, Math.PI / 3, 0, 0, false);
        addPart(eye, getTorus(0.54, 0.045, 8, 18), magmaGlow, 0, 0, 0, -Math.PI / 3, Math.PI / 4, 0, false);
        if (isEvoBld) {
            addPart(eye, getTorus(0.72, 0.045, 6, 18), evoGlowMat, 0, 0, 0, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }
        root.userData.infernoEye = eye;
    } else if (id === 'tesla') {
        // Split oak trapdoor frame + copper/Evo-purple Tesla coils + crackling plasma orb
        addPart(root, getBox(1.62, 0.14, 1.62), isEvoBld ? evoArmorMat : woodDark, 0, 0.46, 0);
        addPart(root, getBox(0.74, 0.18, 1.48), woodMat, -0.44, 0.54, 0, 0, 0, 0.28);
        addPart(root, getBox(0.74, 0.18, 1.48), woodMat, 0.44, 0.54, 0, 0, 0, -0.28);
        const coil = new THREE.Group();
        addPart(coil, getCyl(0.32, 0.48, 1.38, 12), isEvoBld ? evoArmorMat : woodMat, 0, 0.72, 0);
        const copper = isEvoBld ? evoArmorMat : getMat(0xd97706, { metalness: 0.88, roughness: 0.22, tex: 'gold' });
        const plasma = isEvoBld ? evoGlowMat : getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 2.1, roughness: 0.08 });
        // 4 stepped coil rings + vertical rods
        for (const [ry, rad] of [[0.82, 0.48], [1.14, 0.44], [1.46, 0.4], [1.76, 0.35]]) {
            addPart(coil, getTorus(rad, 0.075, 8, 16), copper, 0, ry, 0, Math.PI / 2, 0, 0);
        }
        for (const [rx, rz] of [[-0.44, 0], [0.44, 0], [0, -0.44], [0, 0.44]]) {
            addPart(coil, getCyl(0.04, 0.04, 1.2, 6), isEvoBld ? evoGlowMat : steelMat, rx, 1.26, rz);
        }
        addPart(coil, getSphere(0.38, 14, 12), plasma, 0, 2.16, 0);
        addPart(coil, getTorus(0.48, 0.045, 6, 16), isEvoBld ? evoGlowMat : getMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 2.2 }), 0, 2.16, 0, Math.PI / 2.6, 0.4, 0, false);
        addPart(coil, getCone(0.08, 0.34, 5), plasma, 0, 2.58, 0, 0, 0, 0, false);
        if (isEvoBld) root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        root.add(coil);
        root.userData.teslaCoil = coil;
    } else if (id === 'xbow') {
        // Heavy siege oak turret + steel rail + recurve bow limbs + taut bowstring + winch gear + loaded glowing bolt!
        addPart(turret, getBox(1.06, 0.36, 1.06), isEvoBld ? evoArmorMat : woodMat, 0, 0.24, 0);
        addPart(turret, getBox(1.12, 0.12, 1.12), isEvoBld ? evoGlowMat : ironMat, 0, 0.42, 0);
        // Steel bolt track + bolt magazine side box
        addPart(turret, getBox(0.34, 0.28, 1.62), isEvoBld ? evoArmorMat : ironMat, 0, 0.66, 0.16);
        addPart(turret, getBox(0.28, 0.34, 0.48), isEvoBld ? evoArmorMat : woodDark, 0.36, 0.7, -0.14);
        // Swept composite bow limbs with gold/Evo-purple tips
        addPart(turret, getBox(1.88, 0.16, 0.24), isEvoBld ? evoGlowMat : goldMat, 0, 0.72, 0.62);
        addPart(turret, getBox(0.96, 0.16, 0.2), isEvoBld ? evoArmorMat : woodDark, -0.62, 0.72, 0.36, 0, 0.52, 0);
        addPart(turret, getBox(0.96, 0.16, 0.2), isEvoBld ? evoArmorMat : woodDark, 0.62, 0.72, 0.36, 0, -0.52, 0);
        // Taut glowing bowstring + loaded glowing team/Evo bolt
        const stringMat = isEvoBld ? evoGlowMat : getMat(0xf8fafc, { emissive: 0xe2e8f0, emissiveIntensity: 0.7 });
        addPart(turret, getBox(0.96, 0.04, 0.04), stringMat, -0.45, 0.74, 0.02, 0, -0.35, 0, false);
        addPart(turret, getBox(0.96, 0.04, 0.04), stringMat, 0.45, 0.74, 0.02, 0, 0.35, 0, false);
        addPart(turret, getCyl(0.05, 0.05, 1.12, 6), isEvoBld ? evoGlowMat : teamLight, 0, 0.84, 0.38, Math.PI / 2, 0, 0);
        addPart(turret, getCone(0.11, 0.28, 5), isEvoBld ? evoGlowMat : steelMat, 0, 0.84, 0.98, Math.PI / 2, 0, 0);
        // Rear brass/Evo winch wheel
        addPart(turret, getCyl(0.26, 0.26, 0.16, 10), isEvoBld ? evoArmorMat : goldMat, 0, 0.62, -0.58, 0, 0, Math.PI / 2);
        addPart(turret, getCyl(0.07, 0.07, 0.48, 6), steelMat, 0, 0.62, -0.58, 0, 0, Math.PI / 2);
        if (isEvoBld) {
            addPart(turret, getTorus(0.32, 0.05, 6, 14), evoGlowMat, 0, 0.84, 0.56, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }
    } else if (id === 'mortar') {
        // Heavy iron-bound timber baseplate + massive flared siege mortar barrel (with purple Evo armored bands!)
        addPart(turret, getBox(1.22, 0.3, 1.22), isEvoBld ? evoArmorMat : woodDark, 0, 0.2, 0);
        addPart(turret, getBox(0.18, 0.58, 0.82), isEvoBld ? evoArmorMat : ironMat, -0.48, 0.5, 0);
        addPart(turret, getBox(0.18, 0.58, 0.82), isEvoBld ? evoArmorMat : ironMat, 0.48, 0.5, 0);
        addPart(turret, getCyl(0.52, 0.62, 1.38, 14), ironMat, 0, 0.92, 0.16, 0.58, 0, 0);
        addPart(turret, getTorus(0.54, 0.085, 8, 16), isEvoBld ? evoGlowMat : goldMat, 0, 1.44, 0.5, 0.58, 0, 0);
        addPart(turret, getTorus(0.6, 0.07, 8, 16), isEvoBld ? evoArmorMat : goldMat, 0, 0.88, 0.14, 0.58, 0, 0);
        addPart(turret, getCyl(0.38, 0.38, 0.08, 12), getMat(0x090d16), 0, 1.48, 0.53, 0.58, 0, 0);
        // Elevation gear wheel + stacked mortar shells (purple Evo shells!)
        addPart(turret, getCyl(0.24, 0.24, 0.1, 10), isEvoBld ? evoArmorMat : goldMat, 0.62, 0.56, 0.06, 0, 0, Math.PI / 2);
        addPart(turret, getSphere(0.24, 8, 8), isEvoBld ? evoArmorMat : ironMat, -0.68, 0.28, -0.28);
        addPart(turret, getSphere(0.24, 8, 8), isEvoBld ? evoArmorMat : ironMat, 0.68, 0.28, -0.28);
        addPart(turret, getSphere(0.22, 8, 8), isEvoBld ? evoGlowMat : ironMat, -0.68, 0.28, 0.18);
        if (isEvoBld) root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
    } else if (id === 'elixircollector') {
        // Ornate pink-elixir glass vat with glowing liquid core, brass cage ribs, top pump piston & curved feed pipe
        const glassMat = getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 1.35, transparent: true, opacity: 0.84, roughness: 0.1 });
        const liquidCore = getMat(0xe879f9, { emissive: 0xc026d3, emissiveIntensity: 1.8 });
        addPart(root, getCyl(0.72, 0.84, 0.52, 10), ironMat, 0, 0.68, 0);
        addPart(root, getCyl(0.58, 0.58, 1.28, 14), glassMat, 0, 1.52, 0);
        addPart(root, getCyl(0.42, 0.42, 0.92, 12), liquidCore, 0, 1.4, 0, 0, 0, 0, false);
        // Brass top cap + pumping piston + vertical brass cage ribs
        addPart(root, getCyl(0.7, 0.7, 0.22, 12), goldMat, 0, 2.22, 0);
        addPart(root, getCyl(0.18, 0.18, 0.48, 8), steelMat, 0, 2.52, 0);
        addPart(root, getCyl(0.42, 0.42, 0.14, 10), goldMat, 0, 2.74, 0);
        addPart(root, getTorus(0.64, 0.07, 8, 16), goldMat, 0, 1.52, 0, Math.PI / 2, 0, 0);
        for (const [rx, rz] of [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]]) {
            addPart(root, getCyl(0.05, 0.05, 1.32, 6), goldMat, rx, 1.52, rz);
        }
        // Curved brass discharge pipe + side gauge
        addPart(root, getCyl(0.14, 0.14, 0.84, 8), goldMat, 0.74, 1.24, 0, 0, 0, -0.28);
        addPart(root, getSphere(0.18, 8, 8), liquidCore, -0.68, 1.0, 0.24, 0, 0, 0, false);
    } else if (id === 'tombstone') {
        // Cracked graveyard mound + weathered arched tombstone + sculpted skull relief + eerie cyan spirit mist + iron fence posts
        const boneMat = getMat(0xf1f5f9, { tex: 'bone' });
        const mistMat = getMat(0x5eead4, { emissive: 0x14b8a6, emissiveIntensity: 1.4, transparent: true, opacity: 0.55 });
        addPart(root, getCyl(0.84, 1.02, 0.28, 8), getMat(0x57534e, { tex: 'stone' }), 0, 0.48, 0);
        addPart(root, getBox(1.04, 1.54, 0.36), stoneMat, 0, 1.24, -0.04);
        addPart(root, getCyl(0.52, 0.52, 0.36, 12), stoneMat, 0, 2.0, -0.04, Math.PI / 2, 0, 0);
        // Sculpted bone skull relief with dark eye sockets
        addPart(root, getSphere(0.26, 10, 8), boneMat, 0, 1.52, 0.16);
        addPart(root, getBox(0.2, 0.12, 0.12), boneMat, 0, 1.3, 0.16);
        addPart(root, getSphere(0.065, 6, 6), getMat(0x0f172a), -0.09, 1.54, 0.38, 0, 0, 0, false);
        addPart(root, getSphere(0.065, 6, 6), getMat(0x0f172a), 0.09, 1.54, 0.38, 0, 0, 0, false);
        // Wrought-iron graveyard fence posts flanking the stone
        for (const fx of [-0.76, 0.76]) {
            addPart(root, getCyl(0.055, 0.055, 0.96, 6), ironMat, fx, 0.96, 0.32);
            addPart(root, getCone(0.09, 0.22, 4), ironMat, fx, 1.52, 0.32);
        }
        // Eerie glowing mist & skeleton hand reaching out of the grave
        addPart(root, getCyl(0.68, 0.8, 0.1, 10), mistMat, 0, 0.52, 0.44, 0, 0, 0, false);
        addPart(root, getCyl(0.05, 0.045, 0.36, 6), boneMat, 0.24, 0.68, 0.54, 0.25, 0, -0.15);
    } else if (id === 'goblincage') {
        // Reinforced timber & iron-barred Goblin Cage (Evo Goblin Cage: purple amethyst bars, glowing lock & purple-mohawk Brawler!)
        addPart(root, getBox(1.58, 0.24, 1.58), isEvoBld ? evoArmorMat : woodDark, 0, 0.48, 0);
        addPart(root, getBox(1.62, 0.24, 1.62), isEvoBld ? evoArmorMat : woodMat, 0, 1.94, 0);
        addPart(root, getBox(1.66, 0.14, 1.66), isEvoBld ? evoGlowMat : teamMat, 0, 2.08, 0);
        // Heavy wooden corner posts + iron/purple corner caps
        for (const [cx, cz] of [[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]]) {
            addPart(root, getBox(0.18, 1.48, 0.18), woodMat, cx, 1.22, cz);
            addPart(root, getBox(0.22, 0.18, 0.22), isEvoBld ? evoArmorMat : ironMat, cx, 1.92, cz);
        }
        // Iron / purple amethyst prison bars on all 4 sides
        const barMat = isEvoBld ? evoArmorMat : ironMat;
        for (const p of [-0.46, -0.15, 0.15, 0.46]) {
            addPart(root, getCyl(0.055, 0.055, 1.42, 6), barMat, p, 1.22, 0.72);
            addPart(root, getCyl(0.055, 0.055, 1.42, 6), barMat, p, 1.22, -0.72);
            addPart(root, getCyl(0.055, 0.055, 1.42, 6), barMat, 0.72, 1.22, p);
            addPart(root, getCyl(0.055, 0.055, 1.42, 6), barMat, -0.72, 1.22, p);
        }
        // Heavy gold/purple padlock on the front door!
        addPart(root, getBox(0.28, 0.3, 0.14), isEvoBld ? evoGlowMat : goldMat, 0, 1.1, 0.8);
        addPart(root, getTorus(0.1, 0.035, 6, 10), steelMat, 0, 1.3, 0.8);
        // Angry muscular Goblin Brawler with mohawk rattling the bars inside!
        const gSkin = getMat(0x4ade80, { roughness: 0.58, tex: 'scales' });
        addPart(root, getBox(0.68, 0.64, 0.48), gSkin, 0, 1.0, 0);
        addPart(root, getSphere(0.34, 10, 8), gSkin, 0, 1.54, 0.06);
        addPart(root, getBox(0.14, 0.28, 0.36), isEvoBld ? evoGlowMat : getMat(0x1c1917), 0, 1.84, 0.06); // Mohawk!
        addPart(root, getCone(0.1, 0.38, 5), gSkin, -0.4, 1.56, 0.06, 0, 0, 1.35);
        addPart(root, getCone(0.1, 0.38, 5), gSkin, 0.4, 1.56, 0.06, 0, 0, -1.35);
        addPart(root, getSphere(0.07, 6, 6), isEvoBld ? evoGlowMat : getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.4 }), -0.13, 1.58, 0.36, 0, 0, 0, false);
        addPart(root, getSphere(0.07, 6, 6), isEvoBld ? evoGlowMat : getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.4 }), 0.13, 1.58, 0.36, 0, 0, 0, false);
        if (isEvoBld) root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
    } else {
        // Goblin Hut / Barbarian Hut — Detailed timber cabin with log corners, pitched roof, glowing doorway & iconic mounted weapons!
        const isGobHut = id === 'goblinhut';
        const roofCol = isGobHut ? 0x15803d : 0x9a3412;
        addPart(root, getBox(1.56, 1.18, 1.46), woodMat, 0, 1.0, 0);
        // Corner log timbers
        for (const [cx, cz] of [[-0.78, -0.72], [0.78, -0.72], [-0.78, 0.72], [0.78, 0.72]]) {
            addPart(root, getCyl(0.14, 0.14, 1.24, 7), woodDark, cx, 1.0, cz);
        }
        // Timber doorway frame + warm glowing interior
        addPart(root, getBox(0.72, 0.88, 0.14), woodDark, 0, 0.84, 0.73);
        addPart(root, getBox(0.54, 0.74, 0.16), getMat(0x1c1917, { emissive: 0x9a3412, emissiveIntensity: 0.65 }), 0, 0.8, 0.74);
        // Pitched overhanging roof + team trim + roof ridge
        addPart(root, getCone(1.44, 1.14, 4), getMat(roofCol, { roughness: 0.82, tex: 'wood' }), 0, 2.12, 0, 0, Math.PI / 4, 0);
        addPart(root, getBox(1.66, 0.16, 0.16), teamMat, 0, 1.56, 0.74);
        if (isGobHut) {
            // Crossed Goblin Spears above the entrance!
            addPart(root, getCyl(0.04, 0.04, 1.4, 6), woodDark, 0, 1.72, 0.82, 0, 0, 0.65);
            addPart(root, getCyl(0.04, 0.04, 1.4, 6), woodDark, 0, 1.72, 0.82, 0, 0, -0.65);
            addPart(root, getCone(0.09, 0.24, 5), steelMat, -0.42, 2.26, 0.82, 0, 0, 0.65);
            addPart(root, getCone(0.09, 0.24, 5), steelMat, 0.42, 2.26, 0.82, 0, 0, -0.65);
        } else {
            // Crossed Barbarian Broadswords & Viking Shield emblem on the roof!
            addPart(root, getBox(0.12, 1.15, 0.06), steelMat, 0, 1.88, 0.8, 0, 0, 0.65);
            addPart(root, getBox(0.12, 1.15, 0.06), steelMat, 0, 1.88, 0.8, 0, 0, -0.65);
            addPart(root, getCyl(0.32, 0.32, 0.1, 10), goldMat, 0, 1.84, 0.84, Math.PI / 2, 0, 0);
        }
    }

    if (id === 'phoenix_egg') {
        root.children.slice().forEach(ch => { if (ch !== turret) root.remove(ch); });
        const emberMat = getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.4 });
        const shellMat = getMat(0xfed7aa, { roughness: 0.4, emissive: 0xf97316, emissiveIntensity: 0.35 });
        const flameTip = getMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.7 });
        addPart(root, getTorus(0.62, 0.12, 7, 16), emberMat, 0, 0.14, 0, Math.PI / 2, 0, 0);
        addPart(root, getSphere(0.46, 12, 10), shellMat, 0, 0.64, 0);
        addPart(root, getCone(0.42, 0.52, 10), shellMat, 0, 1.05, 0);
        addPart(root, getTorus(0.44, 0.055, 6, 12), emberMat, 0, 0.68, 0, Math.PI / 2, 0.25, 0);
        addPart(root, getCone(0.14, 0.45, 6), flameTip, -0.38, 0.35, 0.22);
        addPart(root, getCone(0.14, 0.45, 6), flameTip, 0.38, 0.35, -0.22);
        addPart(root, getCone(0.16, 0.48, 6), flameTip, 0, 0.38, 0.42);
    }

    root.add(turret);
    root.userData.turret = turret;
    return root;
}

// =========================================================================
// 3. REAL 3D ARTICULATED TROOP MODELS (ALL 60 CARDS + SUB-UNITS)
// =========================================================================
export function buildTroop3D(unit) {
    const THREE = getTHREE();
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    root.userData.body = body;

    const id = unit.def.id;
    const tc = teamColors(unit.team);
    const scale = Math.max(0.72, Math.min(2.1, (unit.def.radius || 0.42) * 2.15));

    // Shared high-res 256px PBR textured materials
    const isEvo = Boolean(unit.isEvolved);
    const skinMat = getMat(0xfcd5b5, { roughness: 0.62, tex: 'skin', bumpScale: 0.025 });
    const goblinSkin = getMat(0x4ade80, { roughness: 0.58, tex: 'scales', bumpScale: 0.04 });
    const boneMat = getMat(0xf1f5f9, { roughness: 0.52, tex: 'bone', bumpScale: 0.045 });
    const steelMat = getMat(0xcbd5e1, { roughness: 0.28, metalness: 0.84, tex: 'metal', bumpScale: 0.045 });
    const darkArmor = getMat(0x1e293b, { roughness: 0.3, metalness: 0.86, tex: 'metal', bumpScale: 0.055 });
    const teamCloth = getMat(tc.main, { roughness: 0.58, tex: 'cloth', bumpScale: 0.045 });
    const teamLight = getMat(tc.light, { roughness: 0.54, tex: 'cloth', bumpScale: 0.035 });
    const goldMat = getMat(0xf59e0b, { roughness: 0.24, metalness: 0.86, tex: 'gold', bumpScale: 0.04 });
    const woodMat = getMat(0x854d0e, { roughness: 0.8, tex: 'wood', bumpScale: 0.065 });
    const leatherMat = getMat(0x78350f, { roughness: 0.76, tex: 'leather', bumpScale: 0.05 });
    const evoArmor = getMat(0xa855f7, { roughness: 0.26, metalness: 0.72, emissive: 0x7e22ce, emissiveIntensity: 0.62, tex: 'evo', bumpScale: 0.06 });
    const evoCloth = getMat(0x9333ea, { roughness: 0.48, emissive: 0x6b21a8, emissiveIntensity: 0.45, tex: 'cloth', bumpScale: 0.045 });
    const evoGlow = getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 2.1, roughness: 0.12 });

    // Subtle colored ground selection base ring
    const baseRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 18),
        getMat(tc.light, { emissive: tc.main, emissiveIntensity: 0.45, transparent: true, opacity: 0.65, doubleSide: true, depthWrite: false })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.04;
    root.add(baseRing);
    root.userData.baseRing = baseRing;

    // --- CARD EVOLUTION 3D VISUALS (Glowing Violet Ground Ring + Floating Crystal + Evo Shields) ---
    if (unit.isEvolved) {
        const evoRingScale = Math.max(0.88, Math.min(2.2, (unit.def.radius || 0.42) * 2.2));
        const evoAuraRing = new THREE.Mesh(
            new THREE.RingGeometry(0.42 * evoRingScale, 0.62 * evoRingScale, 24),
            getMat(0xf0abfc, { emissive: 0xc026d3, emissiveIntensity: 1.55, transparent: true, opacity: 0.85, doubleSide: true, depthWrite: false })
        );
        evoAuraRing.rotation.x = -Math.PI / 2;
        evoAuraRing.position.y = 0.06;
        root.add(evoAuraRing);
        root.userData.evoAuraRing = evoAuraRing;

        // Floating spinning royal-purple Evolution Crystal Diamond above unit
        const evoCrown = new THREE.Mesh(
            new THREE.OctahedronGeometry(Math.max(0.14, Math.min(0.26, evoRingScale * 0.16)), 0),
            getMat(0xf5d0fe, { emissive: 0xd946ef, emissiveIntensity: 1.9, roughness: 0.15, metalness: 0.35 })
        );
        evoCrown.scale.set(0.85, 1.35, 0.85);
        const crownBaseY = Math.max(1.85, Math.min(3.35, evoRingScale * 1.95));
        evoCrown.position.y = crownBaseY;
        root.add(evoCrown);
        root.userData.evoCrown = evoCrown;
        root.userData.evoCrownBaseY = crownBaseY;

        // Evo Knight Shielded Armor: shimmering translucent purple dome while moving!
        if (id === 'knight') {
            const evoMoveShield = new THREE.Mesh(
                new THREE.SphereGeometry(0.92, 16, 12),
                getMat(0xe879f9, { emissive: 0xa21caf, emissiveIntensity: 1.35, transparent: true, opacity: 0.34, doubleSide: true, depthWrite: false })
            );
            evoMoveShield.position.y = 0.95;
            evoMoveShield.visible = false;
            root.add(evoMoveShield);
            root.userData.evoMoveShield = evoMoveShield;
        }

        // Evo Wizard Fiery Shield: fiery violet-orange energy barrier until broken!
        if (id === 'wizard') {
            const fireShieldGroup = new THREE.Group();
            const shieldOrb = new THREE.Mesh(
                new THREE.SphereGeometry(0.98, 16, 12),
                getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 1.4, transparent: true, opacity: 0.32, doubleSide: true, depthWrite: false })
            );
            const shieldBand = new THREE.Mesh(
                new THREE.TorusGeometry(0.95, 0.065, 8, 20),
                getMat(0xfb923c, { emissive: 0xf97316, emissiveIntensity: 1.8, transparent: true, opacity: 0.82, depthWrite: false })
            );
            shieldBand.rotation.x = Math.PI / 2;
            fireShieldGroup.add(shieldOrb, shieldBand);
            fireShieldGroup.position.y = 0.98;
            root.add(fireShieldGroup);
            root.userData.shieldMesh = fireShieldGroup;
        }
    }

    // --- A. FLYING DRAGONS, LAVA HOUND, MINIONS, BATS & BALLOON ---
    if (id === 'balloon') {
        // Detailed stitched timber gondola + sandbags + 4 rigging ropes + brass burner + striped stitched canopy with skull emblem + dangling bomb!
        addPart(body, getBox(0.76, 0.48, 0.76), woodMat, 0, 0.32, 0);
        addPart(body, getBox(0.82, 0.1, 0.82), darkArmor, 0, 0.56, 0); // Iron rim
        addPart(body, getSphere(0.15, 6, 6), leatherMat, -0.44, 0.24, 0.22);
        addPart(body, getSphere(0.15, 6, 6), leatherMat, 0.44, 0.24, -0.22);
        addPart(body, getSphere(0.15, 6, 6), leatherMat, -0.44, 0.24, -0.22);
        // Pilot skeleton with aviator cap & goggles peeking out!
        addPart(body, getSphere(0.22, 10, 8), boneMat, 0, 0.72, 0.14);
        addPart(body, getSphere(0.23, 8, 7), isEvo ? evoCloth : leatherMat, 0, 0.82, 0.12);
        addPart(body, getTorus(0.07, 0.024, 6, 10), isEvo ? evoGlow : goldMat, -0.09, 0.76, 0.34, 0, 0, 0, false);
        addPart(body, getTorus(0.07, 0.024, 6, 10), isEvo ? evoGlow : goldMat, 0.09, 0.76, 0.34, 0, 0, 0, false);
        // Brass burner + glowing flame under balloon mouth
        addPart(body, getCyl(0.18, 0.22, 0.18, 8), isEvo ? evoArmor : goldMat, 0, 1.05, 0);
        addPart(body, getCone(0.15, 0.34, 7), isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2 }), 0, 1.28, 0, 0, 0, 0, false);
        for (const [rx, rz] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) {
            addPart(body, getCyl(0.028, 0.028, 0.98, 5), woodMat, rx, 0.98, rz);
        }
        // Iconic multi-band stitched hot-air balloon canopy + skull emblem!
        addPart(body, getSphere(1.12, 16, 14), isEvo ? evoCloth : getMat(tc.main, { roughness: 0.44, tex: 'cloth' }), 0, 2.16, 0);
        addPart(body, getTorus(1.1, 0.09, 8, 20), isEvo ? evoGlow : goldMat, 0, 2.16, 0, Math.PI / 2, 0, 0);
        addPart(body, getTorus(0.95, 0.075, 8, 18), isEvo ? evoArmor : teamLight, 0, 2.66, 0, Math.PI / 2, 0, 0);
        addPart(body, getTorus(0.78, 0.07, 8, 16), isEvo ? evoArmor : teamLight, 0, 1.54, 0, Math.PI / 2, 0, 0);
        // Front bone/Evo-glow skull emblem on the balloon!
        addPart(body, getSphere(0.24, 8, 8), isEvo ? evoGlow : boneMat, 0, 2.24, 1.04);
        addPart(body, getBox(0.18, 0.12, 0.12), isEvo ? evoGlow : boneMat, 0, 2.04, 1.06);
        // Hanging iron/Evo-purple skull bomb with lit fuse underneath
        addPart(body, getSphere(0.28, 10, 8), isEvo ? evoArmor : darkArmor, 0, -0.1, 0);
        addPart(body, getSphere(0.1, 6, 6), isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.1 }), 0, -0.4, 0, 0, 0, 0, false);
        if (isEvo) {
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }
        body.scale.setScalar(scale * 0.72);
        return root;
    }

    if (id === 'babydragon' || id === 'infernodragon' || id === 'electrodragon' || id === 'lavahound' || id === 'lavapup') {
        const isLava = id === 'lavahound' || id === 'lavapup';
        const isElectro = id === 'electrodragon';
        const isInferno = id === 'infernodragon';
        const bodyCol = isLava ? 0x3f1d14 : (isElectro ? 0x2563eb : (isInferno ? 0xb91c1c : 0x22c55e));
        const bellyCol = isLava ? 0xf97316 : (isElectro ? 0x93c5fd : (isInferno ? 0xfbbf24 : 0x86efac));
        const bodyTex = isLava ? 'lava' : 'scales';
        const dMat = getMat(bodyCol, {
            roughness: isLava ? 0.85 : 0.46,
            tex: bodyTex,
            bumpScale: 0.08,
            emissive: isLava ? 0xea580c : (isElectro ? 0x1d4ed8 : 0x000000),
            emissiveIntensity: isLava ? 0.65 : (isElectro ? 0.35 : 0)
        });
        const bellyMat = getMat(bellyCol, {
            roughness: 0.5,
            tex: 'scales',
            emissive: isLava ? 0xf97316 : (isElectro ? 0x38bdf8 : 0x000000),
            emissiveIntensity: isLava ? 0.9 : (isElectro ? 0.45 : 0)
        });
        const wingMat = getMat(isLava ? 0xf97316 : (isElectro ? 0x60a5fa : tc.main), {
            roughness: 0.4,
            tex: 'cloth',
            emissive: isElectro ? 0x38bdf8 : (isLava ? 0xc2410c : 0x000000),
            emissiveIntensity: isElectro ? 0.55 : (isLava ? 0.45 : 0)
        });

        // Sculpted dragon torso + glowing belly plates + segmented spiked tail
        addPart(body, getSphere(0.48, 12, 10), dMat, 0, 0.56, 0);
        addPart(body, getSphere(0.36, 10, 8), bellyMat, 0, 0.44, 0.18);
        addPart(body, getCone(0.24, 0.95, 7), dMat, 0, 0.46, -0.72, -Math.PI / 2.2, 0, 0);
        // Dorsal spine ridges / electric spikes / volcanic plates
        const ridgeMat = (isElectro && isEvo) ? evoGlow
            : (isElectro ? getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.8 })
            : (isLava ? getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 1.6 }) : goldMat));
        for (let sp = 0; sp < 4; sp++) {
            addPart(body, getCone(0.085, isElectro && isEvo ? 0.34 : 0.26, 5), ridgeMat, 0, 0.98 - sp * 0.08, -0.08 - sp * 0.22);
        }
        // Dragon head, snout, lower jaw, fangs, glowing eyes & swept horns
        addPart(body, getSphere(0.34, 12, 10), dMat, 0, 0.86, 0.48);
        addPart(body, getBox(0.32, 0.22, 0.38), dMat, 0, 0.82, 0.76);
        addPart(body, getBox(0.26, 0.1, 0.32), bellyMat, 0, 0.68, 0.74); // Lower jaw
        addPart(body, getCone(0.04, 0.12, 4), boneMat, -0.1, 0.72, 0.9, Math.PI, 0, 0); // Fang L
        addPart(body, getCone(0.04, 0.12, 4), boneMat, 0.1, 0.72, 0.9, Math.PI, 0, 0);  // Fang R
        const eyeCol = (isElectro && isEvo) ? 0xf0abfc : (isElectro ? 0xbae6fd : (isLava ? 0xfef08a : 0xfacc15));
        addPart(body, getSphere(0.08, 6, 6), getMat(eyeCol, { emissive: eyeCol, emissiveIntensity: 1.8 }), -0.16, 0.94, 0.7, 0, 0, 0, false);
        addPart(body, getSphere(0.08, 6, 6), getMat(eyeCol, { emissive: eyeCol, emissiveIntensity: 1.8 }), 0.16, 0.94, 0.7, 0, 0, 0, false);
        const hornMat = isElectro ? (isEvo ? evoArmor : ridgeMat) : boneMat;
        addPart(body, getCone(0.08, isElectro && isEvo ? 0.54 : 0.42, 6), hornMat, -0.2, 1.18, 0.34, -0.45, 0, 0.28);
        addPart(body, getCone(0.08, isElectro && isEvo ? 0.54 : 0.42, 6), hornMat, 0.2, 1.18, 0.34, -0.45, 0, -0.28);

        if (isInferno) {
            // Iconic Inferno Dragon riveted helmet + twin eye visors + fuel barrel backpack (Evo: royal-purple helmet, glowing magenta visor & amethyst barrel!)
            addPart(body, getCyl(0.38, 0.36, 0.4, 12), isEvo ? evoArmor : goldMat, 0, 0.92, 0.48);
            addPart(body, getBox(0.36, 0.14, 0.12), isEvo ? evoGlow : getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 2.0 }), 0, 0.94, 0.84, 0, 0, 0, false);
            addPart(body, getCyl(0.28, 0.28, 0.64, 10), isEvo ? evoArmor : getMat(0x9a3412, { tex: 'metal', metalness: 0.7 }), 0, 1.0, -0.14, Math.PI / 2, 0, 0);
            addPart(body, getTorus(0.29, 0.045, 6, 12), isEvo ? evoGlow : goldMat, 0, 1.0, 0.08);
            addPart(body, getTorus(0.29, 0.045, 6, 12), isEvo ? evoGlow : goldMat, 0, 1.0, -0.34);
            if (isEvo) {
                addPart(body, getCone(0.11, 0.38, 5), evoGlow, 0, 1.24, 0.48, 0, 0, 0, false);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
            }
        } else if (isElectro) {
            // Crackling electric halo rings around Electro Dragon's neck & horns (royal-purple Evo double halo!)
            addPart(body, getTorus(0.38, 0.045, 6, 14), ridgeMat, 0, 0.82, 0.22, Math.PI / 2, 0, 0, false);
            if (isEvo) {
                addPart(body, getTorus(0.46, 0.04, 6, 14), evoArmor, 0, 1.05, 0.42, Math.PI / 2.5, 0, 0, false);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
            }
        } else if (id === 'babydragon' && isEvo) {
            // Evo Baby Dragon: Royal-purple tailwind crest horns, amethyst wind collar & glowing tail crystal!
            addPart(body, getCone(0.11, 0.42, 6), evoGlow, -0.22, 1.24, 0.5, 0.15, 0, 0.32, false);
            addPart(body, getCone(0.11, 0.42, 6), evoGlow, 0.22, 1.24, 0.5, 0.15, 0, -0.32, false);
            addPart(body, getTorus(0.36, 0.055, 6, 14), evoArmor, 0, 0.84, 0.26, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.14, 8, 8), evoGlow, 0, 0.66, -0.82, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }

        // Articulated 3D flapping dragon wings with bone spars & wing claws
        const evoDragonWings = isEvo && (isElectro || id === 'babydragon');
        const wL = new THREE.Group();
        wL.position.set(-0.38, 0.74, 0);
        addPart(wL, getBox(1.06, 0.06, 0.62), evoDragonWings ? evoCloth : wingMat, -0.54, 0, -0.06);
        addPart(wL, getCyl(0.045, 0.045, 1.08, 6), evoDragonWings ? evoArmor : dMat, -0.54, 0.04, 0.24, 0, 0, Math.PI / 2);
        addPart(wL, getCone(0.06, 0.18, 5), evoDragonWings ? evoGlow : boneMat, -1.06, 0.06, 0.24, 0, 0, 1.2);
        const wR = new THREE.Group();
        wR.position.set(0.38, 0.74, 0);
        addPart(wR, getBox(1.06, 0.06, 0.62), evoDragonWings ? evoCloth : wingMat, 0.54, 0, -0.06);
        addPart(wR, getCyl(0.045, 0.045, 1.08, 6), evoDragonWings ? evoArmor : dMat, 0.54, 0.04, 0.24, 0, 0, Math.PI / 2);
        addPart(wR, getCone(0.06, 0.18, 5), evoDragonWings ? evoGlow : boneMat, 1.06, 0.06, 0.24, 0, 0, -1.2);
        body.add(wL, wR);
        root.userData.wings = [wL, wR];
        body.scale.setScalar(scale * 0.86);
        return root;
    }

    if (id === 'minion' || id === 'minionhorde' || id === 'megaminion' || id === 'bat' || id === 'bats') {
        const isBat = id === 'bat' || id === 'bats';
        const isMega = id === 'megaminion';
        const isEvoFlyer = isEvo && (isBat || id === 'minionhorde');
        const mCol = isBat ? (isEvo ? 0x9333ea : 0x4c1d95) : (isMega ? 0x334155 : (isEvoFlyer ? 0x7e22ce : 0x3b82f6));
        const mMat = getMat(mCol, { roughness: isMega ? 0.35 : 0.6, metalness: isMega ? 0.8 : 0.1, tex: isMega ? 'metal' : 'fur', emissive: isEvoFlyer ? 0x7e22ce : 0, emissiveIntensity: isEvoFlyer ? 0.55 : 0 });
        addPart(body, getSphere(0.32, 10, 8), mMat, 0, 0.52, 0);
        if (isMega) {
            addPart(body, getBox(0.56, 0.46, 0.48), steelMat, 0, 0.62, 0.04);
            addPart(body, getCone(0.1, 0.34, 5), goldMat, -0.24, 0.96, 0.05, 0, 0, 0.35);
            addPart(body, getCone(0.1, 0.34, 5), goldMat, 0.24, 0.96, 0.05, 0, 0, -0.35);
        } else {
            addPart(body, getCone(0.08, isEvoFlyer ? 0.38 : 0.26, 5), isEvoFlyer ? evoGlow : mMat, -0.16, 0.84, 0.06, 0, 0, 0.25);
            addPart(body, getCone(0.08, isEvoFlyer ? 0.38 : 0.26, 5), isEvoFlyer ? evoGlow : mMat, 0.16, 0.84, 0.06, 0, 0, -0.25);
        }
        const eyeM = isEvoFlyer ? evoGlow : getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.5 });
        addPart(body, getSphere(0.065, 6, 6), eyeM, -0.12, 0.58, 0.28, 0, 0, 0, false);
        addPart(body, getSphere(0.065, 6, 6), eyeM, 0.12, 0.58, 0.28, 0, 0, 0, false);
        if (isBat && isEvo) {
            // Vampiric glowing purple crystal fangs + purple collar crest!
            addPart(body, getCone(0.04, 0.14, 4), evoGlow, -0.08, 0.42, 0.32, Math.PI, 0, 0, false);
            addPart(body, getCone(0.04, 0.14, 4), evoGlow, 0.08, 0.42, 0.32, Math.PI, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
        } else if (id === 'minionhorde' && isEvo) {
            // Evo Minion Horde: glowing purple spectral shield halo + amethyst collar crest!
            addPart(body, getTorus(0.38, 0.045, 6, 14), evoGlow, 0, 0.52, 0, Math.PI / 2, 0, 0, false);
            addPart(body, getCone(0.09, 0.26, 5), evoArmor, 0, 0.9, 0, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
        const wMat = isEvoFlyer ? evoArmor : getMat(isBat ? 0x1e1b4b : 0x1e293b, { roughness: 0.7, tex: 'cloth' });
        const wL = new THREE.Group();
        wL.position.set(-0.24, 0.6, 0);
        addPart(wL, getBox(0.62, 0.05, 0.36), wMat, -0.32, 0, 0);
        const wR = new THREE.Group();
        wR.position.set(0.24, 0.6, 0);
        addPart(wR, getBox(0.62, 0.05, 0.36), wMat, 0.32, 0, 0);
        body.add(wL, wR);
        root.userData.wings = [wL, wR];
        body.scale.setScalar(scale * (isBat ? 0.72 : 0.95));
        return root;
    }

    // --- B. SPARKY (Wheeled Tesla Siege Machine) ---
    if (id === 'sparky') {
        addPart(body, getBox(1.12, 0.44, 1.48), isEvo ? evoArmor : woodMat, 0, 0.46, 0);
        addPart(body, getBox(1.2, 0.14, 1.54), isEvo ? evoGlow : darkArmor, 0, 0.68, 0);
        // Team stripe + brass rear power generator box
        addPart(body, getBox(1.18, 0.12, 0.56), isEvo ? evoCloth : teamCloth, 0, 0.46, -0.35);
        addPart(body, getBox(0.76, 0.42, 0.46), isEvo ? evoArmor : darkArmor, 0, 0.92, -0.44);
        addPart(body, getCyl(0.18, 0.18, 0.12, 10), isEvo ? evoGlow : goldMat, -0.42, 0.88, -0.42, 0, 0, Math.PI / 2);
        addPart(body, getCyl(0.18, 0.18, 0.12, 10), isEvo ? evoGlow : goldMat, 0.42, 0.88, -0.42, 0, 0, Math.PI / 2);
        // 4 heavy iron-rimmed spoked wheels with gold hubs
        for (const sx of [-0.66, 0.66]) {
            for (const sz of [-0.48, 0.48]) {
                addPart(body, getCyl(0.32, 0.32, 0.16, 12), darkArmor, sx, 0.32, sz, 0, 0, Math.PI / 2);
                addPart(body, getTorus(0.31, 0.045, 6, 12), isEvo ? evoArmor : steelMat, sx, 0.32, sz, 0, Math.PI / 2, 0);
                addPart(body, getCyl(0.12, 0.12, 0.2, 8), isEvo ? evoGlow : goldMat, sx, 0.32, sz, 0, 0, Math.PI / 2);
            }
        }
        // Triple stepped copper/Evo-purple Tesla coil rings + crackling plasma orb + electric halo!
        const copper = isEvo ? evoArmor : getMat(0xd97706, { metalness: 0.88, roughness: 0.22, tex: 'metal' });
        const plasma = isEvo ? evoGlow : getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 2.2 });
        addPart(body, getCyl(0.24, 0.38, 1.05, 12), copper, 0, 0.98, 0.24, Math.PI / 2.15, 0, 0);
        addPart(body, getTorus(0.42, 0.065, 8, 16), isEvo ? evoGlow : goldMat, 0, 0.92, 0.12);
        addPart(body, getTorus(0.36, 0.06, 8, 16), isEvo ? evoGlow : goldMat, 0, 0.98, 0.38);
        addPart(body, getTorus(0.3, 0.055, 8, 16), isEvo ? evoGlow : goldMat, 0, 1.04, 0.62);
        addPart(body, getSphere(0.34, 12, 10), plasma, 0, 1.1, 0.88);
        addPart(body, getTorus(0.46, 0.045, 6, 16), isEvo ? evoGlow : getMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 2.0 }), 0, 1.1, 0.88, 0.5, 0.6, 0, false);
        if (isEvo) {
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }
        body.scale.setScalar(scale * 0.72);
        return root;
    }

    // --- C. BATTLE RAM (Two Barbarians Carrying Iron-Tipped Timber Ram) ---
    if (id === 'battleram') {
        addPart(body, getCyl(0.24, 0.26, 1.65, 10), woodMat, 0, 0.76, 0.12, Math.PI / 2, 0, 0);
        addPart(body, getCone(0.3, 0.44, 8), steelMat, 0, 0.76, 1.06, Math.PI / 2, 0, 0);
        addPart(body, getTorus(0.26, 0.05, 6, 12), darkArmor, 0, 0.76, 0.45);
        addPart(body, getTorus(0.26, 0.05, 6, 12), darkArmor, 0, 0.76, -0.35);
        for (const sx of [-0.44, 0.44]) {
            addPart(body, getCyl(0.2, 0.22, 0.56, 8), skinMat, sx, 0.56, -0.1);
            addPart(body, getSphere(0.2, 8, 8), skinMat, sx, 0.98, -0.1);
            addPart(body, getBox(0.36, 0.12, 0.2), goldMat, sx, 1.08, -0.1);
        }
        body.scale.setScalar(scale * 0.85);
        return root;
    }

    // --- D. SPIRITS (Fire Spirit, Ice Spirit, Electro Spirit, Heal Spirit) ---
    if (id === 'firespirit' || id === 'icespirit' || id === 'electrospirit' || id === 'healspirit') {
        const sCol = id === 'firespirit' ? 0xf97316 : (id === 'icespirit' ? 0x7dd3fc : (id === 'healspirit' ? 0xfde047 : 0x60a5fa));
        const eCol = id === 'firespirit' ? 0xea580c : (id === 'icespirit' ? 0x0284c7 : (id === 'healspirit' ? 0xf59e0b : 0x2563eb));
        const sMat = getMat(sCol, { emissive: eCol, emissiveIntensity: 1.4, roughness: 0.18, tex: id === 'icespirit' ? 'ice' : '' });
        addPart(body, getSphere(0.36, 12, 10), sMat, 0, 0.44, 0);
        // Cute stubby spirit feet
        addPart(body, getSphere(0.11, 6, 6), sMat, -0.15, 0.12, 0.06);
        addPart(body, getSphere(0.11, 6, 6), sMat, 0.15, 0.12, 0.06);
        if (id === 'healspirit') {
            // Radiant golden halo floating above Heal Spirit!
            addPart(body, getTorus(0.28, 0.055, 8, 16), getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 2.0 }), 0, 0.96, 0, Math.PI / 2, 0, 0, false);
        } else if (id === 'electrospirit') {
            // Crackling electric spikes + iconic tiny brown mustache!
            addPart(body, getCone(0.16, 0.42, 5), getMat(0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 1.8 }), 0, 0.88, 0);
            addPart(body, getBox(0.3, 0.08, 0.08), getMat(0x78350f), 0, 0.34, 0.34, 0, 0, 0, false);
        } else if (id === 'icespirit') {
            // Crystalline ice spikes on head (Evo Ice Spirit: royal-purple crystal crown horns + glowing amethyst collar!)
            const icMat = isEvo ? evoArmor : sMat;
            addPart(body, getCone(0.16, isEvo ? 0.58 : 0.44, 5), icMat, -0.14, 0.88, 0, 0, 0, 0.28);
            addPart(body, getCone(0.16, isEvo ? 0.58 : 0.44, 5), icMat, 0.14, 0.88, 0, 0, 0, -0.28);
            if (isEvo) {
                addPart(body, getCone(0.14, 0.52, 5), evoGlow, 0, 0.96, 0, 0, 0, 0, false);
                addPart(body, getTorus(0.32, 0.045, 6, 14), evoGlow, 0, 0.66, 0, Math.PI / 2, 0, 0, false);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
            }
        } else {
            // Blazing flame crest for Fire Spirit
            addPart(body, getCone(0.24, 0.5, 7), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 1.8 }), 0, 0.86, 0);
        }
        addPart(body, getSphere(0.065, 6, 6), getMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.4 }), -0.13, 0.48, 0.31, 0, 0, 0, false);
        addPart(body, getSphere(0.065, 6, 6), getMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.4 }), 0.13, 0.48, 0.31, 0, 0, 0, false);
        body.scale.setScalar(scale * 1.08);
        return root;
    }

    // --- E. MOUNTED RIDERS (Hog Rider, Prince, Dark Prince, Ram Rider) ---
    if (id === 'hogrider' || id === 'prince' || id === 'darkprince' || id === 'ramrider') {
        const isHog = id === 'hogrider';
        const isRam = id === 'ramrider';
        const isDark = id === 'darkprince';
        const mountCol = isHog ? 0x92400e : (isRam ? 0xd6d3d1 : (isDark ? 0x1e293b : 0xb45309));
        const mountMat = getMat(mountCol, { roughness: 0.78, tex: 'fur', bumpScale: 0.06 });

        // Sculpted mount body + saddle + neck + head + legs
        addPart(body, getBox(0.62, 0.52, 1.18), mountMat, 0, 0.62, 0);
        addPart(body, getBox(0.66, 0.14, 0.56), leatherMat, 0, 0.9, -0.05);
        addPart(body, getBox(0.36, 0.44, 0.48), mountMat, 0, 0.92, 0.68, 0.2, 0, 0);
        if (isHog) {
            addPart(body, getCyl(0.14, 0.16, 0.16, 8), getMat(0xfda4af), 0, 0.84, 0.96, Math.PI / 2, 0, 0);
            addPart(body, getCone(0.05, 0.24, 5), boneMat, -0.16, 0.88, 0.94, 0.6, 0, 0.3);
            addPart(body, getCone(0.05, 0.24, 5), boneMat, 0.16, 0.88, 0.94, 0.6, 0, -0.3);
        } else if (isRam) {
            addPart(body, getTorus(0.18, 0.06, 6, 12), leatherMat, -0.24, 1.06, 0.72, 0, Math.PI / 2, 0);
            addPart(body, getTorus(0.18, 0.06, 6, 12), leatherMat, 0.24, 1.06, 0.72, 0, Math.PI / 2, 0);
        } else {
            // Horse armor barding & bridle
            addPart(body, getBox(0.66, 0.38, 0.46), isDark ? darkArmor : goldMat, 0, 0.7, 0.42);
        }

        const legL = new THREE.Group();
        const legR = new THREE.Group();
        addPart(legL, getCyl(0.1, 0.09, 0.48, 7), mountMat, -0.22, 0.24, 0.38);
        addPart(legL, getCyl(0.1, 0.09, 0.48, 7), mountMat, 0.22, 0.24, -0.38);
        addPart(legR, getCyl(0.1, 0.09, 0.48, 7), mountMat, 0.22, 0.24, 0.38);
        addPart(legR, getCyl(0.1, 0.09, 0.48, 7), mountMat, -0.22, 0.24, -0.38);
        body.add(legL, legR);
        root.userData.leftLeg = legL;
        root.userData.rightLeg = legR;

        // Detailed Rider on top!
        const riderSkin = (isHog || isRam) ? getMat(0x854d0e, { roughness: 0.7 }) : skinMat;
        const torsoMat = isDark ? darkArmor : (id === 'prince' ? goldMat : teamCloth);
        addPart(body, getBox(0.46, 0.56, 0.34), torsoMat, 0, 1.24, -0.05);
        // Flowing royal cape for Princes
        if (id === 'prince' || isDark) {
            addPart(body, getBox(0.44, 0.62, 0.08), teamCloth, 0, 1.12, -0.28, 0.25, 0, 0);
        }
        addPart(body, getSphere(0.24, 10, 8), isDark ? darkArmor : riderSkin, 0, 1.66, -0.02);
        if (isHog) {
            addPart(body, getBox(0.12, isEvo ? 0.34 : 0.26, 0.38), isEvo ? evoGlow : getMat(0x1c1917), 0, isEvo ? 1.94 : 1.9, -0.02); // Mohawk (Evo: glowing purple crest!)
            if (isEvo) {
                addPart(body, getSphere(0.18, 8, 8), evoArmor, -0.34, 1.44, 0.02);
                addPart(body, getSphere(0.18, 8, 8), evoArmor, 0.34, 1.44, 0.02);
                addPart(body, getTorus(0.32, 0.05, 6, 12), evoGlow, 0, 0.86, 0.44);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
            }
        } else if (id === 'prince') {
            addPart(body, getCyl(0.24, 0.26, 0.28, 8), isEvo ? evoArmor : goldMat, 0, 1.76, -0.02);
            addPart(body, getCone(0.11, isEvo ? 0.42 : 0.32, 6), isEvo ? evoGlow : teamCloth, 0, isEvo ? 2.06 : 2.02, -0.04); // Plume!
            if (isEvo) {
                addPart(body, getBox(0.68, 0.26, 1.18), evoArmor, 0, 0.94, 0.04);
                addPart(body, getBox(0.24, 0.2, 0.26), evoArmor, -0.34, 1.42, 0.02);
                addPart(body, getBox(0.24, 0.2, 0.26), evoArmor, 0.34, 1.42, 0.02);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
            }
        } else if (isDark) {
            addPart(body, getCyl(0.26, 0.28, 0.32, 8), darkArmor, 0, 1.74, -0.02);
            addPart(body, getCone(0.08, 0.26, 5), steelMat, 0, 2.0, -0.02);
        } else if (isRam) {
            addPart(body, getSphere(0.26, 8, 8), getMat(0x1c1917, { tex: 'fur' }), 0, 1.74, -0.06);
        }

        const rArm = new THREE.Group();
        rArm.position.set(0.32, 1.38, 0.04);
        if (isHog) {
            addPart(rArm, getCyl(0.055, 0.055, 0.85, 6), isEvo ? evoArmor : woodMat, 0, 0.2, 0.14, 0.3, 0, 0);
            addPart(rArm, getBox(0.38, 0.28, 0.28), isEvo ? evoArmor : darkArmor, 0, 0.6, 0.26);
            if (isEvo) {
                addPart(rArm, getTorus(0.22, 0.05, 6, 12), evoGlow, 0, 0.6, 0.26, 0, Math.PI / 2, 0, false);
            }
        } else if (id === 'prince') {
            addPart(rArm, getCone(0.15, 1.95, 8), isEvo ? evoArmor : goldMat, 0, 0.06, 0.95, Math.PI / 2, 0, 0);
            addPart(rArm, getTorus(0.18, 0.04, 6, 12), isEvo ? evoGlow : teamCloth, 0, 0.06, 0.22);
            if (isEvo) {
                addPart(rArm, getTorus(0.11, 0.035, 6, 12), evoGlow, 0, 0.06, 1.15, 0, 0, 0, false);
            }
        } else if (isDark) {
            addPart(rArm, getCyl(0.05, 0.05, 0.9, 6), darkArmor, 0, 0.12, 0.28, 0.45, 0, 0);
            addPart(rArm, getSphere(0.22, 8, 8), steelMat, 0, 0.48, 0.54);
        } else {
            // Ram Rider spinning bola
            addPart(rArm, getSphere(0.14, 8, 8), getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.0 }), 0, 0.42, 0.25);
        }
        body.add(rArm);
        root.userData.rightArm = rArm;

        if (isDark) {
            // Dark Prince Shield on left arm
            addPart(body, getBox(0.1, 0.56, 0.46), darkArmor, -0.36, 1.24, 0.16);
            addPart(body, getBox(0.12, 0.36, 0.28), teamCloth, -0.37, 1.24, 0.16);
        }
        body.scale.setScalar(scale * 0.78);
        return root;
    }

    // --- F. MASSIVE HULKING GOLEMS (Stone Golem, Golemite & Crystalline Ice Golem!) ---
    if (id === 'golem' || id === 'golemite' || id === 'icegolem') {
        const isBig = id === 'golem';
        const isIce = id === 'icegolem';
        const rockMat = isIce
            ? getMat(0xbae6fd, { roughness: 0.18, metalness: 0.12, tex: 'ice', bumpScale: 0.08, emissive: 0x0284c7, emissiveIntensity: 0.35 })
            : getMat(0x64748b, { roughness: 0.92, tex: 'stone', bumpScale: 0.11, flatShading: true });
        const rockDark = isIce
            ? getMat(0x7dd3fc, { roughness: 0.22, tex: 'ice', bumpScale: 0.09, emissive: 0x0369a1, emissiveIntensity: 0.3 })
            : getMat(0x475569, { roughness: 0.95, tex: 'stone', bumpScale: 0.12, flatShading: true });
        const crystMat = isIce
            ? getMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 1.4, roughness: 0.12 })
            : getMat(0xd946ef, { emissive: 0xc026d3, emissiveIntensity: 1.25, roughness: 0.18 });
        const eyeMat = isIce
            ? getMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 2.0 })
            : getMat(0xf0abfc, { emissive: 0xe879f9, emissiveIntensity: 1.9 });

        const lLeg = new THREE.Group();
        lLeg.position.set(-0.36, 0.52, 0);
        addPart(lLeg, getBox(0.42, 0.56, 0.44), rockDark, 0, -0.24, 0);
        const rLeg = new THREE.Group();
        rLeg.position.set(0.36, 0.52, 0);
        addPart(rLeg, getBox(0.42, 0.56, 0.44), rockDark, 0, -0.24, 0);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        addPart(body, getBox(1.12, 0.92, 0.84), rockMat, 0, 0.98, 0.04);
        addPart(body, getBox(0.34, 0.12, 0.86), crystMat, 0, 0.96, 0.05, 0, 0, 0.25);
        addPart(body, getSphere(0.46, 8, 7), rockDark, -0.66, 1.32, 0.02);
        addPart(body, getSphere(0.46, 8, 7), rockDark, 0.66, 1.32, 0.02);

        addPart(body, getCone(0.22, 0.78, 5), crystMat, 0, 1.66, -0.26, -0.35, 0, 0);
        addPart(body, getCone(0.18, 0.64, 5), crystMat, -0.38, 1.58, -0.22, -0.3, 0, 0.35);
        addPart(body, getCone(0.18, 0.64, 5), crystMat, 0.38, 1.58, -0.22, -0.3, 0, -0.35);
        addPart(body, getCone(0.14, 0.46, 5), crystMat, -0.68, 1.66, -0.04, -0.1, 0, 0.45);
        addPart(body, getCone(0.14, 0.46, 5), crystMat, 0.68, 1.66, -0.04, -0.1, 0, -0.45);

        addPart(body, getBox(0.62, 0.5, 0.56), rockDark, 0, 1.44, 0.36);
        addPart(body, getBox(0.66, 0.16, 0.32), (isEvo && isBig) ? evoArmor : rockMat, 0, 1.66, 0.42);
        addPart(body, getBox(0.14, 0.09, 0.08), eyeMat, -0.16, 1.48, 0.64, 0, 0, 0, false);
        addPart(body, getBox(0.14, 0.09, 0.08), eyeMat, 0.16, 1.48, 0.64, 0, 0, 0, false);
        if (isEvo && isBig) {
            addPart(body, getCone(0.24, 0.92, 5), evoGlow, 0, 2.02, 0.32, 0.12, 0, 0, false);
            addPart(body, getSphere(0.26, 8, 8), evoGlow, 0, 1.0, 0.48, 0, 0, 0, false);
            addPart(body, getTorus(0.62, 0.08, 6, 14), evoArmor, 0, 1.15, 0.04, Math.PI / 2, 0, 0);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }

        const lArm = new THREE.Group();
        lArm.position.set(-0.78, 1.24, 0.08);
        addPart(lArm, getBox(0.36, 0.64, 0.36), rockMat, 0, -0.26, 0.08);
        addPart(lArm, getBox(0.48, 0.46, 0.48), (isEvo && isBig) ? evoArmor : rockDark, 0, -0.7, 0.18);
        const rArm = new THREE.Group();
        rArm.position.set(0.78, 1.24, 0.08);
        addPart(rArm, getBox(0.36, 0.64, 0.36), rockMat, 0, -0.26, 0.08);
        addPart(rArm, getBox(0.48, 0.46, 0.48), (isEvo && isBig) ? evoArmor : rockDark, 0, -0.7, 0.18);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;

        body.scale.setScalar(isBig ? 1.55 : (isIce ? 1.02 : 0.86));
        baseRing.scale.setScalar(isBig ? 2.1 : (isIce ? 1.32 : 1.15));
        return root;
    }

    // --- G. AUTHENTIC CLASH ROYALE 3D SKELETONS (skeletons, skarmy, skeleton_token, guards, giantskeleton, bomber, wallbreakers, evo_wb_runner) ---
    if (id === 'skeletons' || id === 'skarmy' || id === 'skeleton_token' || id === 'evo_general_gerry' || id === 'guards' || id === 'giantskeleton' || id === 'bomber' || id === 'wallbreakers' || id === 'evo_wb_runner') {
        const isGiantSkel = id === 'giantskeleton';
        const isGuard = id === 'guards';
        const isBomber = id === 'bomber';
        const isWallBreaker = id === 'wallbreakers' || id === 'evo_wb_runner';
        const isEvoWbRunner = id === 'evo_wb_runner';
        const darkSocket = getMat(0x0f172a, { roughness: 0.9 });

        const lLeg = new THREE.Group();
        lLeg.position.set(-0.14, 0.44, 0);
        addPart(lLeg, getCyl(0.055, 0.05, 0.42, 6), boneMat, 0, -0.21, 0);
        addPart(lLeg, getBox(0.11, 0.06, 0.18), boneMat, 0, -0.42, 0.05);
        const rLeg = new THREE.Group();
        rLeg.position.set(0.14, 0.44, 0);
        addPart(rLeg, getCyl(0.055, 0.05, 0.42, 6), boneMat, 0, -0.21, 0);
        addPart(rLeg, getBox(0.11, 0.06, 0.18), boneMat, 0, -0.42, 0.05);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        addPart(body, getBox(0.3, 0.1, 0.18), boneMat, 0, 0.48, 0);
        addPart(body, getCyl(0.065, 0.065, 0.56, 6), boneMat, 0, 0.76, -0.02);
        for (const ry of [0.64, 0.78, 0.92]) {
            addPart(body, getBox(0.38, 0.065, 0.24), boneMat, 0, ry, 0.02);
        }
        addPart(body, getTorus(0.15, 0.045, 6, 12), teamCloth, 0, 1.04, 0, Math.PI / 2, 0, 0);

        addPart(body, getSphere(0.33, 12, 10), boneMat, 0, 1.36, 0.02);
        addPart(body, getBox(0.28, 0.18, 0.24), boneMat, 0, 1.15, 0.14);
        addPart(body, getBox(0.24, 0.045, 0.05), darkSocket, 0, 1.14, 0.26, 0, 0, 0, false);
        addPart(body, getSphere(0.095, 8, 8), darkSocket, -0.12, 1.37, 0.28, 0, 0, 0, false);
        addPart(body, getSphere(0.095, 8, 8), darkSocket, 0.12, 1.37, 0.28, 0, 0, 0, false);
        addPart(body, getCone(0.045, 0.09, 4), darkSocket, 0, 1.27, 0.33, 0, 0, 0, false);

        const lArm = new THREE.Group();
        lArm.position.set(-0.28, 0.96, 0);
        addPart(lArm, getCyl(0.05, 0.045, 0.44, 6), boneMat, 0, -0.18, 0);
        const rArm = new THREE.Group();
        rArm.position.set(0.28, 0.96, 0);
        addPart(rArm, getCyl(0.05, 0.045, 0.44, 6), boneMat, 0, -0.18, 0);

        if (isGuard) {
            addPart(body, getCyl(0.35, 0.36, 0.28, 10), steelMat, 0, 1.56, 0.02);
            addPart(body, getCone(0.07, 0.24, 5), boneMat, -0.32, 1.66, 0.04, 0, 0, 0.55);
            addPart(body, getCone(0.07, 0.24, 5), boneMat, 0.32, 1.66, 0.04, 0, 0, -0.55);
            addPart(lArm, getCyl(0.32, 0.28, 0.08, 8), darkArmor, -0.1, -0.12, 0.26, Math.PI / 2, 0, 0);
            addPart(lArm, getCyl(0.2, 0.18, 0.1, 8), teamCloth, -0.1, -0.12, 0.27, Math.PI / 2, 0, 0);
            addPart(rArm, getCyl(0.04, 0.04, 1.5, 6), woodMat, 0, -0.02, 0.56, Math.PI / 2, 0, 0);
            addPart(rArm, getCone(0.09, 0.28, 5), steelMat, 0, -0.02, 1.32, Math.PI / 2, 0, 0);
        } else if (isGiantSkel) {
            addPart(body, getSphere(0.36, 10, 8), leatherMat, 0, 1.54, -0.02);
            addPart(body, getBox(0.14, 0.32, 0.22), leatherMat, -0.34, 1.38, 0);
            addPart(body, getBox(0.14, 0.32, 0.22), leatherMat, 0.34, 1.38, 0);
            addPart(body, getSphere(0.52, 12, 10), darkArmor, 0, 1.04, -0.44);
            addPart(body, getCyl(0.12, 0.14, 0.2, 8), steelMat, 0, 1.54, -0.44);
            addPart(body, getSphere(0.15, 7, 7), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 2.2 }), 0, 1.72, -0.44, 0, 0, 0, false);
        } else if (isBomber || isWallBreaker) {
            // Iconic Leather Aviator Bomber Cap + Brass Goggles (Evo Bomber & Evo Wall Breakers get royal-purple Evo caps & amethyst bombs!)
            const evoPurpleMat = evoArmor;
            const capMat = (isEvo || isEvoWbRunner) ? evoCloth : (isWallBreaker ? teamCloth : leatherMat);
            addPart(body, getSphere(0.36, 10, 8), capMat, 0, 1.52, -0.02);
            if (isEvo) {
                addPart(body, getTorus(0.33, 0.055, 6, 14), evoGlow, 0, 1.46, 0, Math.PI / 2, 0, 0, false);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 3;
            }
            addPart(body, getTorus(0.1, 0.03, 6, 10), isEvo ? evoGlow : goldMat, -0.12, 1.44, 0.31, 0, 0, 0, false);
            addPart(body, getTorus(0.1, 0.03, 6, 10), isEvo ? evoGlow : goldMat, 0.12, 1.44, 0.31, 0, 0, 0, false);
            if (isWallBreaker) {
                // Hugging a HUGE iron barrel-bomb (or blazing purple Evo Barrel!) out in front!
                if (unit.isEvolved && !isEvoWbRunner) {
                    addPart(body, getCyl(0.42, 0.42, 0.74, 12), darkArmor, 0, 0.88, 0.44, 0, 0, Math.PI / 2);
                    addPart(body, getTorus(0.43, 0.055, 6, 14), evoPurpleMat, -0.22, 0.88, 0.44, 0, Math.PI / 2, 0);
                    addPart(body, getTorus(0.43, 0.055, 6, 14), evoPurpleMat, 0.22, 0.88, 0.44, 0, Math.PI / 2, 0);
                    addPart(body, getSphere(0.14, 7, 7), evoGlow, 0, 1.36, 0.44, 0, 0, 0, false);
                } else {
                    addPart(body, getSphere(0.36, 10, 8), isEvoWbRunner ? evoPurpleMat : darkArmor, 0, 0.88, 0.44);
                    addPart(body, getSphere(0.12, 6, 6), getMat(isEvoWbRunner ? 0xf0abfc : 0xfef08a, { emissive: isEvoWbRunner ? 0xd946ef : 0xf97316, emissiveIntensity: 2.2 }), 0, 1.28, 0.44, 0, 0, 0, false);
                }
            } else {
                // Bomber holding a big lit iron bomb (Evo Bomber: purple-banded amethyst bouncing bomb!)
                addPart(rArm, getSphere(0.28, 10, 8), isEvo ? evoArmor : darkArmor, 0, 0.22, 0.24);
                if (isEvo) {
                    addPart(rArm, getTorus(0.29, 0.045, 6, 14), evoGlow, 0, 0.22, 0.24, Math.PI / 2, 0, 0, false);
                }
                addPart(rArm, getSphere(0.1, 6, 6), isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2 }), 0, 0.54, 0.24, 0, 0, 0, false);
            }
        } else {
            // Regular Skeleton vs. ICONIC EVO SKELETON (Royal-purple Ushanka / Evo hat with ear flaps + glowing purple crystal blade!)
            if (isEvo) {
                addPart(body, getCyl(0.36, 0.38, 0.32, 10), evoCloth, 0, 1.62, 0); // Royal-purple Evo Ushanka hat!
                addPart(body, getBox(0.13, 0.34, 0.16), evoCloth, -0.34, 1.4, 0.02, 0, 0, 0.12); // Left ear flap
                addPart(body, getBox(0.13, 0.34, 0.16), evoCloth, 0.34, 1.4, 0.02, 0, 0, -0.12); // Right ear flap
                addPart(body, getTorus(0.37, 0.06, 6, 14), evoArmor, 0, 1.5, 0.02, Math.PI / 2, 0, 0); // Fur/crystal rim
                addPart(body, getCone(0.11, 0.22, 4), evoGlow, 0, 1.66, 0.34, Math.PI / 2, 0, 0, false); // Glowing amethyst front emblem!
                addPart(rArm, getBox(0.08, 0.76, 0.14), evoArmor, 0, 0.18, 0.28, 0.55, 0, 0); // Glowing purple Evo blade!
                addPart(rArm, getBox(0.22, 0.07, 0.13), goldMat, 0, -0.12, 0.12, 0.55, 0, 0);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
            } else {
                addPart(rArm, getBox(0.06, 0.68, 0.12), steelMat, 0, 0.16, 0.28, 0.55, 0, 0);
                addPart(rArm, getBox(0.2, 0.06, 0.12), woodMat, 0, -0.12, 0.12, 0.55, 0, 0);
            }
        }

        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        body.scale.setScalar(isGiantSkel ? 1.52 : (isGuard || isBomber ? 0.84 : (isEvoWbRunner ? 0.72 : (isWallBreaker ? 0.8 : 0.68))));
        if (isGiantSkel) baseRing.scale.setScalar(1.65);
        return root;
    }

    // --- H. AUTHENTIC CLASH ROYALE 3D GOBLINS (goblin, evo_decoy_goblin, speargoblins, dartgoblin, goblinbrawler, goblingiant) ---
    if (id === 'goblin' || id === 'evo_decoy_goblin' || id === 'speargoblins' || id === 'dartgoblin' || id === 'goblinbrawler' || id === 'goblingiant') {
        const isDecoyGob = id === 'evo_decoy_goblin';
        const isBrawler = id === 'goblinbrawler';
        const isGobGiant = id === 'goblingiant';
        const isDart = id === 'dartgoblin';
        const isSpear = id === 'speargoblins';
        const gSkin = isDecoyGob
            ? getMat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 0.6, roughness: 0.45 })
            : getMat(0x4ade80, { roughness: 0.58, tex: 'scales', bumpScale: 0.03 });
        const gDark = isDecoyGob ? getMat(0x7e22ce, { roughness: 0.55 }) : getMat(0x16a34a, { roughness: 0.65 });
        const eyeYel = getMat(0xfef08a, { emissive: 0xeab308, emissiveIntensity: 0.6 });
        const isHeavy = isBrawler || isGobGiant;

        const lLeg = new THREE.Group();
        lLeg.position.set(isHeavy ? -0.22 : -0.16, 0.4, 0);
        addPart(lLeg, getCyl(isHeavy ? 0.13 : 0.085, isHeavy ? 0.12 : 0.075, 0.38, 7), gSkin, 0, -0.19, 0);
        addPart(lLeg, getBox(isHeavy ? 0.2 : 0.14, 0.09, 0.24), gDark, 0, -0.38, 0.05);
        const rLeg = new THREE.Group();
        rLeg.position.set(isHeavy ? 0.22 : 0.16, 0.4, 0);
        addPart(rLeg, getCyl(isHeavy ? 0.13 : 0.085, isHeavy ? 0.12 : 0.075, 0.38, 7), gSkin, 0, -0.19, 0);
        addPart(rLeg, getBox(isHeavy ? 0.2 : 0.14, 0.09, 0.24), gDark, 0, -0.38, 0.05);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        addPart(body, getBox(isHeavy ? 0.78 : 0.44, isHeavy ? 0.7 : 0.48, isHeavy ? 0.52 : 0.32), gSkin, 0, 0.68, 0.04, 0.14, 0, 0);
        addPart(body, getBox(isHeavy ? 0.82 : 0.48, 0.22, isHeavy ? 0.56 : 0.36), leatherMat, 0, 0.44, 0.02);
        addPart(body, getBox(isHeavy ? 0.3 : 0.2, 0.25, isHeavy ? 0.58 : 0.38), teamCloth, 0, 0.44, 0.04);
        if (isHeavy) {
            addPart(body, getBox(0.16, 0.66, 0.54), leatherMat, -0.26, 0.7, 0.04);
            addPart(body, getBox(0.16, 0.66, 0.54), leatherMat, 0.26, 0.7, 0.04);
        }

        const headY = isHeavy ? 1.26 : 1.12;
        addPart(body, getSphere(isHeavy ? 0.34 : 0.3, 10, 8), gSkin, 0, headY, 0.08);
        addPart(body, getCone(0.11, 0.52, 5), gSkin, -0.46, headY + 0.04, 0.04, 0, 0, 1.42);
        addPart(body, getCone(0.11, 0.52, 5), gSkin, 0.46, headY + 0.04, 0.04, 0, 0, -1.42);
        addPart(body, getCone(0.085, 0.26, 5), gDark, 0, headY - 0.02, 0.4, Math.PI / 2.2, 0, 0);
        addPart(body, getSphere(0.075, 6, 6), eyeYel, -0.12, headY + 0.06, 0.34, 0, 0, 0, false);
        addPart(body, getSphere(0.075, 6, 6), eyeYel, 0.12, headY + 0.06, 0.34, 0, 0, 0, false);
        addPart(body, getBox(0.24, 0.06, 0.06), getMat(0xf8fafc), 0, headY - 0.12, 0.34, 0, 0, 0, false);

        if (isGobGiant) {
            // Iconic Wooden Backpack strapped to Goblin Giant's back (Evo: royal-purple armored cage backpack + glowing shoulder spikes!)
            addPart(body, getBox(0.76, 0.66, 0.46), isEvo ? evoArmor : woodMat, 0, 1.06, -0.44);
            if (isEvo) {
                addPart(body, getBox(0.84, 0.12, 0.52), evoGlow, 0, 1.4, -0.44, 0, 0, 0, false);
                addPart(body, getCone(0.11, 0.34, 5), evoGlow, -0.52, 1.18, 0, 0, 0, 0.55);
                addPart(body, getCone(0.11, 0.34, 5), evoGlow, 0.52, 1.18, 0, 0, 0, -0.55);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
            }
            for (const sx of [-0.2, 0.2]) {
                addPart(body, getSphere(0.16, 8, 6), gSkin, sx, 1.48, -0.42);
                addPart(body, getCone(0.05, 0.22, 4), gSkin, sx - 0.18, 1.5, -0.42, 0, 0, 1.4);
                addPart(body, getCone(0.05, 0.22, 4), gSkin, sx + 0.18, 1.5, -0.42, 0, 0, -1.4);
                addPart(body, getCyl(0.025, 0.025, 0.8, 5), woodMat, sx, 1.56, -0.32, 0.35, 0, 0);
            }
            // Big lower tusks on Goblin Giant!
            addPart(body, getCone(0.05, 0.18, 5), boneMat, -0.14, headY - 0.1, 0.38);
            addPart(body, getCone(0.05, 0.18, 5), boneMat, 0.14, headY - 0.1, 0.38);
        } else if (isDart) {
            addPart(body, getBox(0.42, 0.46, 0.14), isEvo ? evoArmor : woodMat, 0, headY + 0.02, 0.3);
            addPart(body, getBox(0.34, 0.08, 0.16), isEvo ? evoGlow : getMat(0xfacc15), 0, headY + 0.14, 0.31);
            addPart(body, getCone(0.1, isEvo ? 0.52 : 0.42, 5), isEvo ? evoGlow : getMat(0xef4444), 0, headY + 0.48, 0.16);
            addPart(body, getCone(0.08, 0.38, 5), isEvo ? evoCloth : getMat(0xfacc15), -0.16, headY + 0.42, 0.14, 0, 0, 0.35);
            addPart(body, getCone(0.08, 0.38, 5), isEvo ? evoCloth : getMat(0x38bdf8), 0.16, headY + 0.42, 0.14, 0, 0, -0.35);
            if (isEvo) root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        } else if (isBrawler) {
            addPart(body, getBox(0.14, 0.28, 0.44), getMat(0x1c1917), 0, headY + 0.34, 0.06);
        }

        const lArm = new THREE.Group();
        lArm.position.set(isHeavy ? -0.48 : -0.3, 0.84, 0.04);
        addPart(lArm, getCyl(isHeavy ? 0.14 : 0.075, isHeavy ? 0.13 : 0.07, 0.46, 7), gSkin, 0, -0.2, 0);
        const rArm = new THREE.Group();
        rArm.position.set(isHeavy ? 0.48 : 0.3, 0.84, 0.04);
        addPart(rArm, getCyl(isHeavy ? 0.14 : 0.075, isHeavy ? 0.13 : 0.07, 0.46, 7), gSkin, 0, -0.2, 0);

        if (isSpear) {
            addPart(rArm, getCyl(0.04, 0.04, 1.48, 6), woodMat, 0, -0.02, 0.56, Math.PI / 2, 0, 0);
            addPart(rArm, getCone(0.085, 0.26, 5), steelMat, 0, -0.02, 1.32, Math.PI / 2, 0, 0);
            addPart(body, getCyl(0.09, 0.08, 0.46, 7), leatherMat, -0.14, 0.78, -0.22, 0.25, 0, 0.2);
        } else if (isDart) {
            addPart(rArm, getCyl(0.045, 0.045, 1.15, 7), isEvo ? evoArmor : getMat(0x65a30d, { tex: 'wood' }), -0.26, 0.22, 0.64, Math.PI / 2, 0, 0);
            if (isEvo) addPart(rArm, getTorus(0.06, 0.02, 6, 10), evoGlow, -0.26, 0.22, 1.2, 0, 0, 0, false);
        } else if (isBrawler) {
            addPart(lArm, getSphere(0.18, 8, 8), goldMat, 0, -0.4, 0.06);
            addPart(rArm, getSphere(0.18, 8, 8), goldMat, 0, -0.4, 0.06);
        } else if (isGobGiant) {
            addPart(lArm, getSphere(0.22, 8, 8), gDark, 0, -0.44, 0.08);
            addPart(rArm, getSphere(0.22, 8, 8), gDark, 0, -0.44, 0.08);
        } else {
            addPart(rArm, getBox(0.07, 0.56, 0.12), steelMat, 0, 0.12, 0.26, 0.58, 0, 0);
            addPart(rArm, getBox(0.18, 0.06, 0.12), leatherMat, 0, -0.12, 0.1, 0.58, 0, 0);
        }

        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        body.scale.setScalar(isGobGiant ? 1.46 : (isBrawler ? 1.18 : 0.74));
        if (isGobGiant) baseRing.scale.setScalar(1.85);
        else if (isBrawler) baseRing.scale.setScalar(1.3);
        return root;
    }

    // --- I. FLOATING SPECTRAL ROYAL GHOST (Translucent Glowing King!) ---
    if (id === 'royalghost' || id === 'evo_souldier') {
        const isSouldier = id === 'evo_souldier';
        const ghostMat = (isEvo || isSouldier)
            ? getMat(0xe879f9, { emissive: 0xa855f7, emissiveIntensity: 1.3, transparent: true, opacity: 0.78, roughness: 0.18, depthWrite: false })
            : getMat(0x5eead4, { emissive: 0x14b8a6, emissiveIntensity: 1.15, transparent: true, opacity: 0.72, roughness: 0.2, depthWrite: false });
        const ghostCloth = (isEvo || isSouldier)
            ? getMat(0x7e22ce, { emissive: 0x9333ea, emissiveIntensity: 0.95, transparent: true, opacity: 0.76, depthWrite: false })
            : getMat(tc.light, { emissive: tc.main, emissiveIntensity: 0.85, transparent: true, opacity: 0.68, depthWrite: false });
        // Floating spectral tapered tail & cape (no legs!)
        addPart(body, getCone(0.46, 1.05, 10), ghostCloth, 0, 0.72, 0, Math.PI, 0, 0, false);
        addPart(body, getBox(0.56, 0.52, 0.36), ghostMat, 0, 1.08, 0, 0, 0, 0, false);
        // Spectral head, glowing beard & jeweled crown (Evo: royal-purple amethyst crown + glowing spectral pauldrons!)
        addPart(body, getSphere(0.3, 10, 8), ghostMat, 0, 1.54, 0, 0, 0, 0, false);
        addPart(body, getBox(0.42, 0.28, 0.22), getMat((isEvo || isSouldier) ? 0xf5d0fe : 0xccfbf1, { emissive: (isEvo || isSouldier) ? 0xe879f9 : 0x5eead4, emissiveIntensity: 1.3, transparent: true, opacity: 0.88 }), 0, 1.32, 0.22, 0, 0, 0, false);
        addPart(body, getCyl(0.3, 0.26, 0.22, 8), (isEvo || isSouldier) ? evoArmor : goldMat, 0, 1.82, 0, 0, 0, 0, false);
        if (isEvo || isSouldier) {
            addPart(body, getTorus(0.3, 0.05, 6, 14), evoGlow, 0, 1.9, 0, Math.PI / 2, 0, 0, false);
            addPart(body, getSphere(0.16, 8, 8), evoArmor, -0.36, 1.24, 0);
            addPart(body, getSphere(0.16, 8, 8), evoArmor, 0.36, 1.24, 0);
            addPart(body, getCone(0.11, 0.28, 5), evoGlow, 0, 2.04, 0.14, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }
        const rArm = new THREE.Group();
        rArm.position.set(0.38, 1.16, 0.05);
        addPart(rArm, getBox(0.12, 1.38, 0.22), getMat((isEvo || isSouldier) ? 0xf5d0fe : 0xccfbf1, { emissive: (isEvo || isSouldier) ? 0xd946ef : 0x2dd4bf, emissiveIntensity: 1.7, transparent: true, opacity: 0.88 }), 0, 0.32, 0.42, 0.55, 0, 0, false);
        addPart(rArm, getBox(0.34, 0.1, 0.2), (isEvo || isSouldier) ? evoArmor : goldMat, 0, -0.18, 0.14, 0.55, 0, 0, false);
        body.add(rArm);
        root.userData.rightArm = rArm;
        body.scale.setScalar(scale * (isSouldier ? 0.72 : 0.96));
        return root;
    }

    // --- J. DEDICATED HULKING BOWLER (Plump Purple Ogre Carrying Giant Stone Boulder!) ---
    if (id === 'bowler') {
        const bSkin = getMat(0x9333ea, { roughness: 0.72, tex: 'fur' });
        const bDark = getMat(0x6b21a8, { roughness: 0.8 });
        const lLeg = new THREE.Group();
        lLeg.position.set(-0.24, 0.44, 0);
        addPart(lLeg, getCyl(0.15, 0.14, 0.42, 8), bDark, 0, -0.2, 0);
        const rLeg = new THREE.Group();
        rLeg.position.set(0.24, 0.44, 0);
        addPart(rLeg, getCyl(0.15, 0.14, 0.42, 8), bDark, 0, -0.2, 0);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Huge plump round purple ogre belly & leather harness
        addPart(body, getSphere(0.56, 12, 10), bSkin, 0, 0.84, 0.04);
        addPart(body, getBox(0.76, 0.16, 0.76), leatherMat, 0, 0.54, 0.04);
        addPart(body, getBox(0.22, 0.22, 0.8), teamCloth, 0, 0.54, 0.06);
        // Big goofy purple ogre head, big nose & tiny dark hair tuft
        addPart(body, getSphere(0.34, 10, 8), bSkin, 0, 1.44, 0.12);
        addPart(body, getSphere(0.12, 7, 7), bDark, 0, 1.42, 0.44);
        addPart(body, getSphere(0.055, 6, 6), getMat(0xfef08a), -0.12, 1.5, 0.38, 0, 0, 0, false);
        addPart(body, getSphere(0.055, 6, 6), getMat(0xfef08a), 0.12, 1.5, 0.38, 0, 0, 0, false);
        addPart(body, getBox(0.1, 0.2, 0.24), getMat(0x1c1917), 0, 1.78, 0.08);
        // Massive purple arms cradling a giant faceted stone boulder!
        const rArm = new THREE.Group();
        rArm.position.set(0.52, 1.04, 0.15);
        addPart(rArm, getCyl(0.15, 0.14, 0.54, 7), bSkin, 0, -0.2, 0.12, 0.4, 0, 0);
        addPart(rArm, getSphere(0.46, 9, 7), getMat(0x64748b, { tex: 'stone', flatShading: true }), -0.3, -0.22, 0.52);
        body.add(rArm);
        root.userData.rightArm = rArm;
        body.scale.setScalar(1.22);
        baseRing.scale.setScalar(1.5);
        return root;
    }

    // --- J2. ROYAL HOGS & CURSED HOG ---
    if (id === 'royalhogs' || id === 'cursedhog') {
        const isCursed = id === 'cursedhog';
        const hogSkin = isCursed ? getMat(0xc026d3, { emissive: 0x86198f, emissiveIntensity: 0.55 }) : getMat(0xf9a8d4, { roughness: 0.62 });
        const snoutMat = isCursed ? getMat(0xf0abfc) : getMat(0xf472b6);
        addPart(body, getSphere(0.38, 12, 10), hogSkin, 0, 0.44, 0);
        addPart(body, getSphere(0.26, 10, 8), hogSkin, 0, 0.52, 0.34);
        addPart(body, getCyl(0.12, 0.13, 0.14, 8), snoutMat, 0, 0.48, 0.58, Math.PI / 2, 0, 0);
        // Cute nostrils, eyes, floppy pig ears & curly tail
        addPart(body, getSphere(0.032, 5, 5), darkArmor, -0.045, 0.49, 0.65, 0, 0, 0, false);
        addPart(body, getSphere(0.032, 5, 5), darkArmor, 0.045, 0.49, 0.65, 0, 0, 0, false);
        addPart(body, getSphere(0.045, 6, 6), isCursed ? getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.8 }) : darkArmor, -0.11, 0.58, 0.53, 0, 0, 0, false);
        addPart(body, getSphere(0.045, 6, 6), isCursed ? getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.8 }) : darkArmor, 0.11, 0.58, 0.53, 0, 0, 0, false);
        addPart(body, getBox(0.14, 0.12, 0.06), snoutMat, -0.22, 0.68, 0.3, 0, 0, 0.45);
        addPart(body, getBox(0.14, 0.12, 0.06), snoutMat, 0.22, 0.68, 0.3, 0, 0, -0.45);
        addPart(body, getTorus(0.09, 0.025, 5, 10), snoutMat, 0, 0.52, -0.38, 0, Math.PI / 2, 0);
        // Iconic gleaming golden royal helmet with crest (Evo: royal-purple winged flight helmet + amethyst wings!)
        addPart(body, getCyl(0.24, 0.27, 0.18, 10), isCursed ? getMat(0x581c87) : (isEvo ? evoArmor : goldMat), 0, 0.72, 0.3);
        addPart(body, getBox(0.08, 0.14, 0.28), isEvo ? evoGlow : teamCloth, 0, 0.84, 0.28);
        if (isEvo && id === 'royalhogs') {
            addPart(body, getBox(0.46, 0.06, 0.28), evoCloth, -0.48, 0.62, 0.02, 0, 0, 0.28);
            addPart(body, getBox(0.46, 0.06, 0.28), evoCloth, 0.48, 0.62, 0.02, 0, 0, -0.28);
            addPart(body, getCone(0.08, 0.24, 5), evoGlow, -0.28, 0.82, 0.3, 0, 0, 0.65, false);
            addPart(body, getCone(0.08, 0.24, 5), evoGlow, 0.28, 0.82, 0.3, 0, 0, -0.65, false);
            addPart(body, getTorus(0.38, 0.04, 6, 12), evoGlow, 0, 0.46, 0.02, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 6;
        }
        // 4 little legs with hooves
        const lLeg = new THREE.Group(); lLeg.position.set(-0.16, 0.26, 0.16);
        addPart(lLeg, getCyl(0.065, 0.055, 0.26, 6), hogSkin, 0, -0.13, 0);
        const rLeg = new THREE.Group(); rLeg.position.set(0.16, 0.26, 0.16);
        addPart(rLeg, getCyl(0.065, 0.055, 0.26, 6), hogSkin, 0, -0.13, 0);
        addPart(body, getCyl(0.065, 0.055, 0.26, 6), hogSkin, -0.16, 0.13, -0.18);
        addPart(body, getCyl(0.065, 0.055, 0.26, 6), hogSkin, 0.16, 0.13, -0.18);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;
        body.scale.setScalar(scale * 0.94);
        return root;
    }

    // --- J3. FLYING MACHINE (Steampunk Wooden Barrel + Brass Goggles + Twin Wings + Top Rotor + Front Cannon) ---
    if (id === 'flyingmachine') {
        const barrelWood = getMat(0xb45309, { roughness: 0.72, tex: 'wood' });
        addPart(body, getCyl(0.4, 0.4, 0.86, 12), barrelWood, 0, 1.35, 0, Math.PI / 2, 0, 0);
        addPart(body, getTorus(0.41, 0.05, 6, 14), steelMat, 0, 1.35, 0.26);
        addPart(body, getTorus(0.41, 0.05, 6, 14), steelMat, 0, 1.35, -0.26);
        // Brass aviator cockpit porthole + pilot goggles peeking out
        addPart(body, getTorus(0.16, 0.04, 6, 12), goldMat, 0, 1.48, 0.42);
        addPart(body, getSphere(0.13, 8, 8), getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 0.7 }), 0, 1.48, 0.41);
        // Front flared iron cannon barrel
        addPart(body, getCyl(0.14, 0.17, 0.56, 10), darkArmor, 0, 1.24, 0.62, Math.PI / 2, 0, 0);
        addPart(body, getTorus(0.15, 0.035, 6, 12), goldMat, 0, 1.24, 0.88);
        // Canvas biplane side wings + tail fin
        addPart(body, getBox(1.32, 0.06, 0.38), teamCloth, 0, 1.38, -0.02);
        addPart(body, getBox(0.08, 0.42, 0.34), teamLight, 0, 1.56, -0.52);
        // Top spinning 4-blade brass propeller rotor
        const rotor = new THREE.Group();
        rotor.position.set(0, 1.88, 0);
        addPart(rotor, getCyl(0.07, 0.07, 0.26, 8), steelMat, 0, -0.08, 0);
        addPart(rotor, getSphere(0.12, 8, 8), goldMat, 0, 0.06, 0);
        addPart(rotor, getBox(1.24, 0.05, 0.14), goldMat, 0, 0.05, 0);
        addPart(rotor, getBox(0.14, 0.05, 1.24), goldMat, 0, 0.05, 0);
        body.add(rotor);
        root.userData.leftWing = rotor;
        body.scale.setScalar(scale * 0.98);
        return root;
    }

    // --- J4. CHAMPIONS: GOLDEN KNIGHT & ARCHER QUEEN ---
    if (id === 'goldenknight' || id === 'archerqueen') {
        const isGK = id === 'goldenknight';
        const lLeg = new THREE.Group(); lLeg.position.set(-0.18, 0.48, 0);
        addPart(lLeg, getCyl(0.12, 0.1, 0.46, 8), isGK ? goldMat : darkArmor, 0, -0.22, 0);
        addPart(lLeg, getBox(0.19, 0.14, 0.26), isGK ? goldMat : getMat(0x047857), 0, -0.44, 0.04);
        const rLeg = new THREE.Group(); rLeg.position.set(0.18, 0.48, 0);
        addPart(rLeg, getCyl(0.12, 0.1, 0.46, 8), isGK ? goldMat : darkArmor, 0, -0.22, 0);
        addPart(rLeg, getBox(0.19, 0.14, 0.26), isGK ? goldMat : getMat(0x047857), 0, -0.44, 0.04);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        const armorMat = isGK
            ? getMat(0xfacc15, { metalness: 0.88, roughness: 0.18, tex: 'metal', emissive: 0xca8a04, emissiveIntensity: 0.28 })
            : getMat(0x10b981, { roughness: 0.42, tex: 'cloth', emissive: 0x059669, emissiveIntensity: 0.25 });
        const capeMat = isGK
            ? getMat(0xfef08a, { tex: 'cloth', emissive: 0xeab308, emissiveIntensity: 0.35 })
            : getMat(0x047857, { tex: 'cloth', emissive: 0x10b981, emissiveIntensity: 0.4 });

        // Sculpted Torso, Belt, Winged Pauldrons & Heroic Cape
        addPart(body, getBox(0.58, 0.66, 0.38), armorMat, 0, 0.86, 0);
        addPart(body, getBox(0.62, 0.14, 0.42), isGK ? teamCloth : goldMat, 0, 0.58, 0);
        addPart(body, getSphere(0.22, 8, 8), isGK ? goldMat : armorMat, -0.38, 1.1, 0);
        addPart(body, getSphere(0.22, 8, 8), isGK ? goldMat : armorMat, 0.38, 1.1, 0);
        addPart(body, getBox(0.64, 0.86, 0.1), capeMat, 0, 0.8, -0.26, 0.2, 0, 0);
        // Head + Eyes + Iconic Crown / Swept Hair
        addPart(body, getSphere(0.28, 10, 8), skinMat, 0, 1.42, 0);
        addPart(body, getSphere(0.046, 6, 6), getMat(0x0f172a), -0.09, 1.44, 0.25, 0, 0, 0, false);
        addPart(body, getSphere(0.046, 6, 6), getMat(0x0f172a), 0.09, 1.44, 0.25, 0, 0, 0, false);
        if (isGK) {
            // Glorious swept golden hair + golden forehead band + heroic chin!
            addPart(body, getSphere(0.32, 10, 8), getMat(0xfde047, { emissive: 0xca8a04, emissiveIntensity: 0.3, tex: 'fur' }), 0, 1.54, -0.05);
            addPart(body, getBox(0.52, 0.16, 0.34), goldMat, 0, 1.62, 0.08);
            addPart(body, getCone(0.14, 0.36, 6), getMat(0xfde047), -0.22, 1.68, -0.04, -0.2, 0, 0.45);
            addPart(body, getCone(0.14, 0.36, 6), getMat(0xfde047), 0.22, 1.68, -0.04, -0.2, 0, -0.45);
        } else {
            // Royal Archer Queen sleek purple hair + 3-point golden tiara with glowing emerald gem!
            addPart(body, getSphere(0.31, 10, 8), getMat(0x9333ea, { roughness: 0.45 }), 0, 1.48, -0.06);
            addPart(body, getCyl(0.26, 0.22, 0.2, 8), goldMat, 0, 1.74, 0);
            addPart(body, getCone(0.07, 0.2, 5), goldMat, 0, 1.9, 0.14);
            addPart(body, getSphere(0.075, 6, 6), getMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.8 }), 0, 1.76, 0.24, 0, 0, 0, false);
        }
        // Left arm + Weapon arm
        const lArm = new THREE.Group();
        lArm.position.set(-0.4, 1.02, 0);
        addPart(lArm, getCyl(0.095, 0.085, 0.48, 7), isGK ? goldMat : skinMat, 0, -0.2, 0);
        const rArm = new THREE.Group();
        rArm.position.set(0.4, 1.02, 0.05);
        addPart(rArm, getCyl(0.095, 0.085, 0.48, 7), isGK ? goldMat : skinMat, 0, -0.2, 0);
        if (isGK) {
            // Radiant Golden Greatsword with wide crossguard!
            addPart(rArm, getBox(0.13, 1.32, 0.22), getMat(0xfef08a, { metalness: 0.92, roughness: 0.12, emissive: 0xfacc15, emissiveIntensity: 0.55 }), 0, 0.34, 0.42, 0.52, 0, 0);
            addPart(rArm, getBox(0.42, 0.1, 0.2), goldMat, 0, -0.14, 0.14, 0.52, 0, 0);
        } else {
            // Rapid-fire emerald X-Bow gauntlet with glowing multi-bolt magazine!
            addPart(rArm, getBox(0.16, 0.16, 0.78), darkArmor, 0, -0.02, 0.36);
            addPart(rArm, getBox(0.84, 0.1, 0.14), goldMat, 0, 0.02, 0.62);
            addPart(rArm, getBox(0.1, 0.1, 0.52), getMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.6 }), 0, 0.08, 0.54, 0, 0, 0, false);
        }
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        // Radiant Golden Champion base halo ring
        addPart(root, getTorus(0.6, 0.06, 6, 20), getMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.95 }), 0, 0.08, 0, Math.PI / 2, 0, 0, false);
        body.scale.setScalar(scale * 1.08);
        return root;
    }

    // --- J5. CHAMPION: SKELETON KING (Hulking Undead Monarch + Iron Crown + Soul Aura + Massive Spiked Club!) ---
    if (id === 'skeletonking') {
        const soulGlow = getMat(0x5eead4, { emissive: 0x14b8a6, emissiveIntensity: 2.0 });
        const kingArmor = getMat(0x1e293b, { metalness: 0.85, roughness: 0.28, tex: 'metal' });
        const kingCape = getMat(0x0f766e, { tex: 'cloth', emissive: 0x115e59, emissiveIntensity: 0.35 });

        const lLeg = new THREE.Group(); lLeg.position.set(-0.24, 0.5, 0);
        addPart(lLeg, getCyl(0.14, 0.12, 0.46, 8), kingArmor, 0, -0.22, 0);
        addPart(lLeg, getBox(0.24, 0.16, 0.3), darkArmor, 0, -0.44, 0.05);
        const rLeg = new THREE.Group(); rLeg.position.set(0.24, 0.5, 0);
        addPart(rLeg, getCyl(0.14, 0.12, 0.46, 8), kingArmor, 0, -0.22, 0);
        addPart(rLeg, getBox(0.24, 0.16, 0.3), darkArmor, 0, -0.44, 0.05);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Hulking armored ribcage torso + glowing cyan soul-core + soul-jar belt + tattered royal cloak
        addPart(body, getBox(0.86, 0.78, 0.54), kingArmor, 0, 0.9, 0);
        addPart(body, getSphere(0.22, 10, 8), soulGlow, 0, 0.92, 0.22, 0, 0, 0, false);
        addPart(body, getBox(0.9, 0.16, 0.58), leatherMat, 0, 0.56, 0);
        addPart(body, getSphere(0.12, 8, 6), soulGlow, -0.34, 0.56, 0.3, 0, 0, 0, false); // Soul jar L
        addPart(body, getSphere(0.12, 8, 6), soulGlow, 0.34, 0.56, 0.3, 0, 0, 0, false);  // Soul jar R
        addPart(body, getBox(0.84, 0.96, 0.1), kingCape, 0, 0.84, -0.34, 0.18, 0, 0);
        // Spiked colossal steel pauldrons
        for (const sx of [-0.56, 0.56]) {
            addPart(body, getSphere(0.32, 10, 8), kingArmor, sx, 1.18, 0);
            addPart(body, getCone(0.1, 0.38, 5), steelMat, sx * 1.22, 1.4, 0, 0, 0, sx < 0 ? 0.55 : -0.55);
        }
        // Armored Skull Head + Glowing Cyan Eyes + Tall 5-Spiked Dark-Iron Royal Crown!
        addPart(body, getSphere(0.34, 12, 10), boneMat, 0, 1.54, 0.04);
        addPart(body, getBox(0.3, 0.18, 0.24), boneMat, 0, 1.32, 0.16);
        addPart(body, getSphere(0.08, 6, 6), soulGlow, -0.12, 1.56, 0.32, 0, 0, 0, false);
        addPart(body, getSphere(0.08, 6, 6), soulGlow, 0.12, 1.56, 0.32, 0, 0, 0, false);
        addPart(body, getCyl(0.36, 0.32, 0.22, 8), darkArmor, 0, 1.84, 0.02);
        for (const [cx, cz] of [[0, 0.28], [-0.26, 0.14], [0.26, 0.14], [-0.22, -0.2], [0.22, -0.2]]) {
            addPart(body, getCone(0.075, 0.32, 5), steelMat, cx, 2.08, cz);
        }
        // Arms + Massive Spiked Iron War Club with Glowing Soul Runes!
        const lArm = new THREE.Group(); lArm.position.set(-0.56, 1.06, 0);
        addPart(lArm, getCyl(0.12, 0.11, 0.56, 7), kingArmor, 0, -0.24, 0);
        const rArm = new THREE.Group(); rArm.position.set(0.56, 1.06, 0.06);
        addPart(rArm, getCyl(0.12, 0.11, 0.56, 7), kingArmor, 0, -0.24, 0);
        addPart(rArm, getCyl(0.07, 0.06, 1.55, 8), darkArmor, 0, 0.36, 0.42, 0.55, 0, 0);
        addPart(rArm, getCyl(0.28, 0.2, 0.68, 8), kingArmor, 0, 0.88, 0.74, 0.55, 0, 0);
        addPart(rArm, getTorus(0.28, 0.05, 6, 12), soulGlow, 0, 0.88, 0.74, 0.55, 0, 0, false);
        addPart(rArm, getCone(0.09, 0.26, 5), steelMat, 0.24, 0.96, 0.78, 0, 0, -1.2);
        addPart(rArm, getCone(0.09, 0.26, 5), steelMat, -0.24, 0.96, 0.78, 0, 0, 1.2);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        addPart(root, getTorus(0.68, 0.065, 6, 20), getMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.95 }), 0, 0.08, 0, Math.PI / 2, 0, 0, false);
        body.scale.setScalar(scale * 1.18);
        return root;
    }

    // --- J6. CHAMPION: MIGHTY MINER (Burly Miner + Blazing Headlamp + Dynamite + Giant Spinning Steel Drill!) ---
    if (id === 'mightyminer') {
        const bronzeMat = getMat(0xb45309, { metalness: 0.78, roughness: 0.3, tex: 'metal' });
        const lampGlow = getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 2.3 });

        const lLeg = new THREE.Group(); lLeg.position.set(-0.22, 0.48, 0);
        addPart(lLeg, getCyl(0.14, 0.13, 0.46, 8), leatherMat, 0, -0.22, 0);
        addPart(lLeg, getBox(0.24, 0.16, 0.28), darkArmor, 0, -0.44, 0.05);
        const rLeg = new THREE.Group(); rLeg.position.set(0.22, 0.48, 0);
        addPart(rLeg, getCyl(0.14, 0.13, 0.46, 8), leatherMat, 0, -0.22, 0);
        addPart(rLeg, getBox(0.24, 0.16, 0.28), darkArmor, 0, -0.44, 0.05);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Burly muscular miner torso + leather suspenders + red dynamite bandolier + back bomb pack!
        addPart(body, getBox(0.8, 0.72, 0.5), skinMat, 0, 0.86, 0);
        addPart(body, getBox(0.84, 0.22, 0.54), teamCloth, 0, 0.58, 0);
        addPart(body, getBox(0.14, 0.68, 0.54), leatherMat, -0.22, 0.88, 0);
        addPart(body, getBox(0.14, 0.68, 0.54), leatherMat, 0.22, 0.88, 0);
        // Back explosive bomb with lit orange fuse!
        addPart(body, getSphere(0.36, 10, 8), darkArmor, 0, 0.94, -0.44);
        addPart(body, getCyl(0.08, 0.1, 0.16, 8), steelMat, 0, 1.3, -0.44);
        addPart(body, getSphere(0.11, 6, 6), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 2.3 }), 0, 1.44, -0.44, 0, 0, 0, false);
        // Head + Thick Handlebar Mustache + Heavy Bronze Mining Helmet with Blazing Headlamp!
        addPart(body, getSphere(0.3, 10, 8), skinMat, 0, 1.44, 0);
        addPart(body, getBox(0.52, 0.14, 0.14), getMat(0x5c3317, { tex: 'fur' }), 0, 1.3, 0.28);
        addPart(body, getCyl(0.34, 0.38, 0.3, 12), bronzeMat, 0, 1.62, 0);
        addPart(body, getCyl(0.42, 0.42, 0.06, 12), bronzeMat, 0, 1.5, 0);
        addPart(body, getCyl(0.14, 0.14, 0.12, 8), goldMat, 0, 1.66, 0.34, Math.PI / 2, 0, 0);
        addPart(body, getSphere(0.12, 8, 8), lampGlow, 0, 1.66, 0.42, 0, 0, 0, false);
        // Left arm + Giant Tapered Steel Drill Gauntlet with Brass Spiral Collars & Heated Tip!
        const lArm = new THREE.Group(); lArm.position.set(-0.5, 1.02, 0);
        addPart(lArm, getCyl(0.13, 0.12, 0.52, 7), skinMat, 0, -0.22, 0);
        const rArm = new THREE.Group(); rArm.position.set(0.5, 1.02, 0.08);
        addPart(rArm, getCyl(0.24, 0.26, 0.36, 10), bronzeMat, 0.04, -0.06, 0.24, Math.PI / 2, 0, 0);
        addPart(rArm, getCone(0.28, 1.25, 10), steelMat, 0.04, -0.06, 0.96, Math.PI / 2, 0, 0);
        addPart(rArm, getTorus(0.25, 0.045, 6, 12), goldMat, 0.04, -0.06, 0.56);
        addPart(rArm, getTorus(0.18, 0.04, 6, 12), goldMat, 0.04, -0.06, 0.88);
        addPart(rArm, getSphere(0.12, 7, 7), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 2.1 }), 0.04, -0.06, 1.56, 0, 0, 0, false);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        addPart(root, getTorus(0.64, 0.06, 6, 20), getMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.95 }), 0, 0.08, 0, Math.PI / 2, 0, 0, false);
        body.scale.setScalar(scale * 1.14);
        return root;
    }

    // --- J7. CHAMPION: MONK (Saffron Martial-Arts Robe + Giant Wooden Prayer Beads + White Beard + Golden Aura!) ---
    if (id === 'monk') {
        const saffronMat = getMat(0xf59e0b, { roughness: 0.55, tex: 'cloth' });
        const robeRed = getMat(0xb91c1c, { roughness: 0.58, tex: 'cloth' });
        const beadMat = getMat(0x78350f, { roughness: 0.5, tex: 'wood' });

        const lLeg = new THREE.Group(); lLeg.position.set(-0.2, 0.48, 0);
        addPart(lLeg, getCyl(0.13, 0.12, 0.44, 8), saffronMat, 0, -0.22, 0);
        addPart(lLeg, getBox(0.2, 0.12, 0.26), leatherMat, 0, -0.44, 0.04);
        const rLeg = new THREE.Group(); rLeg.position.set(0.2, 0.48, 0);
        addPart(rLeg, getCyl(0.13, 0.12, 0.44, 8), saffronMat, 0, -0.22, 0);
        addPart(rLeg, getBox(0.2, 0.12, 0.26), leatherMat, 0, -0.44, 0.04);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Muscular torso with diagonal saffron & crimson monk robe + waist sash
        addPart(body, getBox(0.7, 0.68, 0.44), skinMat, 0, 0.86, 0);
        addPart(body, getBox(0.46, 0.7, 0.48), saffronMat, -0.14, 0.86, 0, 0, 0, -0.25);
        addPart(body, getBox(0.74, 0.18, 0.48), robeRed, 0, 0.56, 0);
        // Giant Wooden Prayer Bead Necklace (8 beads wrapping neck & chest!)
        for (let b = 0; b < 8; b++) {
            const ang = (b / 8) * Math.PI * 2;
            addPart(body, getSphere(0.1, 7, 7), beadMat, Math.cos(ang) * 0.34, 1.14 - Math.sin(ang) * 0.06, Math.sin(ang) * 0.28);
        }
        // Bald serene head + flowing white beard + thick white eyebrows + glowing golden forehead bindi!
        addPart(body, getSphere(0.3, 12, 10), skinMat, 0, 1.44, 0);
        addPart(body, getBox(0.42, 0.3, 0.22), getMat(0xf1f5f9, { tex: 'fur' }), 0, 1.22, 0.22); // White beard
        addPart(body, getBox(0.38, 0.08, 0.1), getMat(0xf1f5f9), 0, 1.54, 0.26); // White brows
        addPart(body, getSphere(0.065, 6, 6), getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 2.2 }), 0, 1.58, 0.29, 0, 0, 0, false);
        // Muscular bare arms with gleaming gold bracers!
        const lArm = new THREE.Group(); lArm.position.set(-0.46, 1.02, 0);
        addPart(lArm, getCyl(0.12, 0.11, 0.5, 7), skinMat, 0, -0.22, 0.06);
        addPart(lArm, getCyl(0.13, 0.13, 0.14, 8), goldMat, 0, -0.36, 0.06);
        const rArm = new THREE.Group(); rArm.position.set(0.46, 1.02, 0);
        addPart(rArm, getCyl(0.12, 0.11, 0.5, 7), skinMat, 0, -0.22, 0.06);
        addPart(rArm, getCyl(0.13, 0.13, 0.14, 8), goldMat, 0, -0.36, 0.06);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        addPart(root, getTorus(0.62, 0.06, 6, 20), getMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.0 }), 0, 0.08, 0, Math.PI / 2, 0, 0, false);
        body.scale.setScalar(scale * 1.12);
        return root;
    }

    // --- J8. CHAMPION: LITTLE PRINCE & HIS SUMMONED GUARDIAN ---
    if (id === 'littleprince' || id === 'guardian') {
        const isLP = id === 'littleprince';
        const lLeg = new THREE.Group(); lLeg.position.set(isLP ? -0.14 : -0.2, 0.44, 0);
        addPart(lLeg, getCyl(isLP ? 0.09 : 0.12, isLP ? 0.08 : 0.11, 0.42, 8), isLP ? leatherMat : steelMat, 0, -0.2, 0);
        const rLeg = new THREE.Group(); rLeg.position.set(isLP ? 0.14 : 0.2, 0.44, 0);
        addPart(rLeg, getCyl(isLP ? 0.09 : 0.12, isLP ? 0.08 : 0.11, 0.42, 8), isLP ? leatherMat : steelMat, 0, -0.2, 0);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        if (isLP) {
            // Cocky young prince in royal velvet tunic, flowing cape, oversized golden crown & rapid-fire crossbow!
            addPart(body, getBox(0.48, 0.54, 0.32), teamCloth, 0, 0.78, 0);
            addPart(body, getBox(0.52, 0.12, 0.36), goldMat, 0, 0.54, 0);
            addPart(body, getBox(0.54, 0.72, 0.08), teamLight, 0, 0.72, -0.22, 0.2, 0, 0);
            addPart(body, getSphere(0.26, 10, 8), skinMat, 0, 1.28, 0);
            addPart(body, getSphere(0.042, 6, 6), getMat(0x0f172a), -0.09, 1.3, 0.24, 0, 0, 0, false);
            addPart(body, getSphere(0.042, 6, 6), getMat(0x0f172a), 0.09, 1.3, 0.24, 0, 0, 0, false);
            addPart(body, getSphere(0.28, 9, 7), getMat(0xfacc15, { roughness: 0.55 }), 0, 1.38, -0.05); // Blond hair
            // Oversized gleaming golden crown with ruby gem & crown points!
            addPart(body, getCyl(0.32, 0.26, 0.26, 8), goldMat, 0, 1.62, 0, 0, 0, 0.12);
            addPart(body, getCone(0.07, 0.2, 5), goldMat, -0.18, 1.82, 0.08);
            addPart(body, getCone(0.07, 0.2, 5), goldMat, 0.18, 1.82, 0.08);
            addPart(body, getSphere(0.08, 6, 6), getMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.5 }), 0, 1.62, 0.28, 0, 0, 0, false);
            const lArm = new THREE.Group(); lArm.position.set(-0.34, 0.9, 0);
            addPart(lArm, getCyl(0.08, 0.07, 0.4, 7), skinMat, 0, -0.18, 0);
            const rArm = new THREE.Group(); rArm.position.set(0.34, 0.9, 0.06);
            addPart(rArm, getCyl(0.08, 0.07, 0.4, 7), skinMat, 0, -0.18, 0);
            // Royal gold-and-blue rapid crossbow
            addPart(rArm, getBox(0.14, 0.14, 0.72), goldMat, 0, -0.02, 0.32);
            addPart(rArm, getBox(0.76, 0.09, 0.12), steelMat, 0, 0.02, 0.54);
            addPart(rArm, getBox(0.09, 0.09, 0.48), getMat(0x60a5fa, { emissive: 0x3b82f6, emissiveIntensity: 1.8 }), 0, 0.08, 0.48, 0, 0, 0, false);
            body.add(lArm, rArm);
            root.userData.leftArm = lArm;
            root.userData.rightArm = rArm;
            addPart(root, getTorus(0.52, 0.055, 6, 18), getMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.95 }), 0, 0.08, 0, Math.PI / 2, 0, 0, false);
            body.scale.setScalar(scale * 0.96);
        } else {
            // GUARDIAN: Tall heavily armored royal knight lady with plumed silver helm, huge kite shield & halberd!
            addPart(body, getBox(0.68, 0.72, 0.44), steelMat, 0, 0.88, 0);
            addPart(body, getBox(0.72, 0.16, 0.48), teamCloth, 0, 0.56, 0);
            addPart(body, getSphere(0.24, 8, 8), steelMat, -0.44, 1.14, 0);
            addPart(body, getSphere(0.24, 8, 8), steelMat, 0.44, 1.14, 0);
            addPart(body, getBox(0.68, 0.92, 0.09), teamCloth, 0, 0.82, -0.28, 0.18, 0, 0);
            // Plumed silver knight helmet + sky-blue horsehair crest!
            addPart(body, getSphere(0.3, 10, 8), steelMat, 0, 1.46, 0);
            addPart(body, getBox(0.36, 0.1, 0.1), darkArmor, 0, 1.46, 0.28);
            addPart(body, getCone(0.14, 0.54, 6), getMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.6 }), 0, 1.9, -0.12, -0.4, 0, 0);
            // Towering gilded royal kite shield on left arm + long halberd on right arm!
            const lArm = new THREE.Group(); lArm.position.set(-0.46, 1.02, 0.12);
            addPart(lArm, getBox(0.12, 0.92, 0.62), steelMat, -0.08, -0.1, 0.24);
            addPart(lArm, getBox(0.14, 0.68, 0.42), teamCloth, -0.09, -0.1, 0.24);
            addPart(lArm, getBox(0.16, 0.22, 0.22), goldMat, -0.1, -0.1, 0.24);
            const rArm = new THREE.Group(); rArm.position.set(0.46, 1.02, 0.08);
            addPart(rArm, getCyl(0.055, 0.055, 1.75, 7), woodMat, 0, 0.28, 0.44, 0.5, 0, 0);
            addPart(rArm, getCone(0.12, 0.42, 6), steelMat, 0, 0.94, 0.84, 0.5, 0, 0);
            addPart(rArm, getBox(0.1, 0.36, 0.36), goldMat, 0, 0.72, 0.72, 0.5, 0, 0);
            body.add(lArm, rArm);
            root.userData.leftArm = lArm;
            root.userData.rightArm = rArm;
            body.scale.setScalar(scale * 1.12);
        }
        return root;
    }

    // --- J5. GOBLINSTEIN (DOCTOR + FRANKENSTEIN MONSTER) ---
    if (id === 'goblinstein' || id === 'goblinstein_monster') {
        const gobGreen = getMat(0x22c55e, { roughness: 0.58, tex: 'cloth' });
        const darkGobGreen = getMat(0x15803d, { roughness: 0.68, tex: 'cloth' });
        const cyanCoil = getMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.5 });
        if (id === 'goblinstein') {
            // Mad-Scientist Goblin Doctor: white lab coat, brass goggles, frizzy white Einstein hair, Tesla coil backpack & zap-pistol!
            const labCoat = getMat(0xf8fafc, { roughness: 0.72, tex: 'cloth' });
            const hairWhite = getMat(0xe2e8f0, { roughness: 0.85 });
            const brassMat = getMat(0xd97706, { metalness: 0.85, roughness: 0.28 });
            const lLeg = new THREE.Group(); lLeg.position.set(-0.14, 0.34, 0);
            addPart(lLeg, getCyl(0.08, 0.08, 0.32, 7), darkArmor, 0, -0.16, 0);
            const rLeg = new THREE.Group(); rLeg.position.set(0.14, 0.34, 0);
            addPart(rLeg, getCyl(0.08, 0.08, 0.32, 7), darkArmor, 0, -0.16, 0);
            body.add(lLeg, rLeg);
            root.userData.leftLeg = lLeg;
            root.userData.rightLeg = rLeg;

            // Lab coat + team lapel + leather belt
            addPart(body, getCyl(0.24, 0.34, 0.62, 10), labCoat, 0, 0.64, 0);
            addPart(body, getBox(0.16, 0.44, 0.08), teamCloth, 0, 0.68, 0.25);
            addPart(body, getBox(0.54, 0.09, 0.38), leatherMat, 0, 0.52, 0);
            addPart(body, getBox(0.14, 0.12, 0.08), goldMat, 0, 0.52, 0.2);
            // Tesla backpack with glowing cyan coil rings
            addPart(body, getBox(0.38, 0.48, 0.24), darkArmor, 0, 0.74, -0.28);
            addPart(body, getCyl(0.06, 0.06, 0.46, 8), steelMat, 0, 1.08, -0.28);
            addPart(body, getTorus(0.13, 0.032, 6, 12), cyanCoil, 0, 1.06, -0.28, Math.PI / 2, 0, 0);
            addPart(body, getTorus(0.11, 0.03, 6, 12), cyanCoil, 0, 1.2, -0.28, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.09, 8, 8), cyanCoil, 0, 1.32, -0.28);
            // Goblin head, pointy ears, frizzy white hair tufts & brass goggles
            addPart(body, getSphere(0.24, 12, 10), gobGreen, 0, 1.12, 0.02);
            addPart(body, getCone(0.08, 0.26, 6), gobGreen, -0.28, 1.14, 0, 0, 0, 1.25);
            addPart(body, getCone(0.08, 0.26, 6), gobGreen, 0.28, 1.14, 0, 0, 0, -1.25);
            addPart(body, getSphere(0.15, 8, 8), hairWhite, -0.18, 1.28, -0.06);
            addPart(body, getSphere(0.15, 8, 8), hairWhite, 0.18, 1.28, -0.06);
            addPart(body, getSphere(0.14, 8, 8), hairWhite, 0, 1.34, -0.08);
            addPart(body, getTorus(0.08, 0.025, 6, 10), brassMat, -0.09, 1.14, 0.22);
            addPart(body, getTorus(0.08, 0.025, 6, 10), brassMat, 0.09, 1.14, 0.22);
            addPart(body, getSphere(0.06, 8, 8), cyanCoil, -0.09, 1.14, 0.23);
            addPart(body, getSphere(0.06, 8, 8), cyanCoil, 0.09, 1.14, 0.23);
            // Champion Halo
            addPart(body, getTorus(0.28, 0.032, 6, 16), goldMat, 0, 1.54, 0, Math.PI / 2, 0, 0);
            // Arms + Electric Zap Pistol
            const lArm = new THREE.Group(); lArm.position.set(-0.32, 0.86, 0.04);
            addPart(lArm, getCyl(0.07, 0.06, 0.36, 7), labCoat, 0, -0.16, 0.06);
            const rArm = new THREE.Group(); rArm.position.set(0.32, 0.86, 0.04);
            addPart(rArm, getCyl(0.07, 0.06, 0.36, 7), labCoat, 0, -0.14, 0.12, 0.7, 0, 0);
            addPart(rArm, getBox(0.12, 0.14, 0.44), brassMat, 0, -0.22, 0.4);
            addPart(rArm, getSphere(0.09, 8, 8), cyanCoil, 0, -0.22, 0.65);
            body.add(lArm, rArm);
            root.userData.leftArm = lArm;
            root.userData.rightArm = rArm;
            body.scale.setScalar(scale * 0.98);
        } else {
            // Goblinstein Monster: hulking stitched Frankenstein goblin-titan with neck bolts, chest Tesla rod & iron shackles!
            const lLeg = new THREE.Group(); lLeg.position.set(-0.28, 0.56, 0);
            addPart(lLeg, getCyl(0.18, 0.17, 0.54, 8), leatherMat, 0, -0.27, 0);
            addPart(lLeg, getBox(0.28, 0.16, 0.36), darkArmor, 0, -0.5, 0.05);
            const rLeg = new THREE.Group(); rLeg.position.set(0.28, 0.56, 0);
            addPart(rLeg, getCyl(0.18, 0.17, 0.54, 8), leatherMat, 0, -0.27, 0);
            addPart(rLeg, getBox(0.28, 0.16, 0.36), darkArmor, 0, -0.5, 0.05);
            body.add(lLeg, rLeg);
            root.userData.leftLeg = lLeg;
            root.userData.rightLeg = rLeg;

            // Hulking stitched torso + team loincloth + glowing Tesla chest rod
            addPart(body, getBox(0.96, 0.86, 0.62), darkGobGreen, 0, 1.0, 0);
            addPart(body, getBox(0.88, 0.18, 0.66), leatherMat, 0, 0.62, 0);
            addPart(body, getBox(0.32, 0.34, 0.12), teamCloth, 0, 0.52, 0.34);
            addPart(body, getCyl(0.08, 0.08, 0.62, 8), steelMat, 0, 1.56, -0.18);
            addPart(body, getTorus(0.18, 0.04, 6, 14), cyanCoil, 0, 1.66, -0.18, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.14, 10, 8), cyanCoil, 0, 1.88, -0.18);
            // Flat-top Frankenstein goblin head + iron neck bolts + glowing eyes
            addPart(body, getBox(0.56, 0.48, 0.48), gobGreen, 0, 1.62, 0.06);
            addPart(body, getBox(0.58, 0.12, 0.5), darkArmor, 0, 1.88, 0.06);
            addPart(body, getCyl(0.07, 0.07, 0.24, 8), steelMat, -0.34, 1.54, 0.06, 0, 0, Math.PI / 2);
            addPart(body, getCyl(0.07, 0.07, 0.24, 8), steelMat, 0.34, 1.54, 0.06, 0, 0, Math.PI / 2);
            addPart(body, getSphere(0.07, 8, 8), cyanCoil, -0.12, 1.64, 0.31);
            addPart(body, getSphere(0.07, 8, 8), cyanCoil, 0.12, 1.64, 0.31);
            // Massive shackled arms
            const lArm = new THREE.Group(); lArm.position.set(-0.62, 1.24, 0.06);
            addPart(lArm, getCyl(0.17, 0.15, 0.68, 8), darkGobGreen, 0, -0.32, 0.08);
            addPart(lArm, getTorus(0.18, 0.045, 6, 12), steelMat, 0, -0.54, 0.08, Math.PI / 2, 0, 0);
            addPart(lArm, getBox(0.28, 0.28, 0.28), gobGreen, 0, -0.72, 0.1);
            const rArm = new THREE.Group(); rArm.position.set(0.62, 1.24, 0.06);
            addPart(rArm, getCyl(0.17, 0.15, 0.68, 8), darkGobGreen, 0, -0.32, 0.08);
            addPart(rArm, getTorus(0.18, 0.045, 6, 12), steelMat, 0, -0.54, 0.08, Math.PI / 2, 0, 0);
            addPart(rArm, getBox(0.28, 0.28, 0.28), gobGreen, 0, -0.72, 0.1);
            body.add(lArm, rArm);
            root.userData.leftArm = lArm;
            root.userData.rightArm = rArm;
            body.scale.setScalar(scale * 1.18);
        }
        return root;
    }

    // --- J6. BOSS BANDIT (TEAL-GOLD ARMORED FOREST GANG LEADER) ---
    if (id === 'bossbandit') {
        const tealArmor = getMat(0x0f766e, { metalness: 0.45, roughness: 0.38, tex: 'cloth' });
        const redHair = getMat(0xef4444, { roughness: 0.72 });
        const capeMat = getMat(0x451a03, { roughness: 0.8, tex: 'cloth' });
        const lLeg = new THREE.Group(); lLeg.position.set(-0.18, 0.48, 0);
        addPart(lLeg, getCyl(0.1, 0.09, 0.46, 8), darkArmor, 0, -0.23, 0);
        addPart(lLeg, getBox(0.18, 0.14, 0.28), leatherMat, 0, -0.44, 0.04);
        const rLeg = new THREE.Group(); rLeg.position.set(0.18, 0.48, 0);
        addPart(rLeg, getCyl(0.1, 0.09, 0.46, 8), darkArmor, 0, -0.23, 0);
        addPart(rLeg, getBox(0.18, 0.14, 0.28), leatherMat, 0, -0.44, 0.04);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Teal & gold tunic, dark gold-trimmed cape, hip smoke grenades
        addPart(body, getCyl(0.28, 0.36, 0.68, 10), tealArmor, 0, 0.84, 0);
        addPart(body, getBox(0.62, 0.14, 0.38), goldMat, 0, 0.62, 0);
        addPart(body, getBox(0.56, 0.74, 0.1), capeMat, 0, 0.78, -0.28, 0.16, 0, 0);
        addPart(body, getBox(0.58, 0.08, 0.12), goldMat, 0, 0.42, -0.34);
        addPart(body, getSphere(0.14, 8, 8), goldMat, -0.34, 1.12, 0);
        addPart(body, getSphere(0.14, 8, 8), goldMat, 0.34, 1.12, 0);
        // Two teal smoke grenades clipped to hip!
        addPart(body, getSphere(0.11, 8, 8), getMat(0x2dd4bf, { emissive: 0x0d9488, emissiveIntensity: 0.6 }), -0.32, 0.62, 0.16);
        addPart(body, getSphere(0.11, 8, 8), getMat(0x2dd4bf, { emissive: 0x0d9488, emissiveIntensity: 0.6 }), 0.32, 0.62, 0.16);
        // Head, bandit mask, golden circlet & flowing red ponytail
        addPart(body, getSphere(0.24, 12, 10), skinMat, 0, 1.38, 0.02);
        addPart(body, getBox(0.36, 0.16, 0.22), darkArmor, 0, 1.32, 0.14);
        addPart(body, getTorus(0.23, 0.045, 6, 14), goldMat, 0, 1.5, 0.02, Math.PI / 2, 0, 0);
        addPart(body, getCone(0.14, 0.56, 8), redHair, 0, 1.32, -0.28, -0.5, 0, 0);
        // Champion Halo
        addPart(body, getTorus(0.3, 0.035, 6, 16), goldMat, 0, 1.76, 0, Math.PI / 2, 0, 0);
        // Arms + Heavy 3-Gold-Banded War Bat!
        const lArm = new THREE.Group(); lArm.position.set(-0.38, 1.06, 0.06);
        addPart(lArm, getCyl(0.08, 0.07, 0.42, 7), tealArmor, 0, -0.18, 0.08);
        const rArm = new THREE.Group(); rArm.position.set(0.38, 1.06, 0.08);
        addPart(rArm, getCyl(0.08, 0.07, 0.42, 7), tealArmor, 0, -0.14, 0.14, 0.6, 0, 0);
        addPart(rArm, getCyl(0.06, 0.13, 1.25, 8), woodMat, 0, 0.16, 0.52, 0.65, 0, 0);
        addPart(rArm, getTorus(0.11, 0.028, 6, 10), goldMat, 0, 0.32, 0.66, 0.65, 0, 0);
        addPart(rArm, getTorus(0.125, 0.028, 6, 10), goldMat, 0, 0.48, 0.8, 0.65, 0, 0);
        addPart(rArm, getTorus(0.135, 0.028, 6, 10), goldMat, 0, 0.62, 0.92, 0.65, 0, 0);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        body.scale.setScalar(scale * 1.12);
        return root;
    }

    // --- J7. BARBARIAN KING (TOWERING CROWNED TITAN WITH RUNE GAUNTLET & GREATSWORD) ---
    if (id === 'barbarianking') {
        const blondeMat = getMat(0xfacc15, { roughness: 0.72 });
        const bronzeMat = getMat(0xb45309, { metalness: 0.78, roughness: 0.32 });
        const runeGlow = getMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 1.6 });
        const lLeg = new THREE.Group(); lLeg.position.set(-0.28, 0.56, 0);
        addPart(lLeg, getCyl(0.18, 0.16, 0.52, 8), skinMat, 0, -0.24, 0);
        addPart(lLeg, getBox(0.28, 0.22, 0.36), leatherMat, 0, -0.46, 0.05);
        const rLeg = new THREE.Group(); rLeg.position.set(0.28, 0.56, 0);
        addPart(rLeg, getCyl(0.18, 0.16, 0.52, 8), skinMat, 0, -0.24, 0);
        addPart(rLeg, getBox(0.28, 0.22, 0.36), leatherMat, 0, -0.46, 0.05);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Muscular bare chest, royal kilt, crown belt, spiked bronze shoulder pauldron
        addPart(body, getBox(0.92, 0.84, 0.56), skinMat, 0, 1.04, 0);
        addPart(body, getCyl(0.46, 0.54, 0.42, 10), teamCloth, 0, 0.62, 0);
        addPart(body, getBox(0.96, 0.16, 0.6), leatherMat, 0, 0.74, 0);
        addPart(body, getBox(0.24, 0.2, 0.12), goldMat, 0, 0.74, 0.32);
        // Spiked bronze left pauldron
        addPart(body, getSphere(0.32, 10, 8), bronzeMat, -0.56, 1.36, 0);
        addPart(body, getCone(0.08, 0.28, 6), steelMat, -0.78, 1.48, 0, 0, 0, 0.9);
        addPart(body, getCone(0.08, 0.28, 6), steelMat, -0.64, 1.62, 0, 0, 0, 0.35);
        // Royal Barbarian Head: blonde hair, iconic mutton-chop mustache & gleaming 5-point Golden Crown!
        addPart(body, getSphere(0.32, 12, 10), skinMat, 0, 1.68, 0.04);
        addPart(body, getBox(0.46, 0.14, 0.18), blondeMat, 0, 1.58, 0.28);
        addPart(body, getBox(0.14, 0.22, 0.14), blondeMat, -0.22, 1.54, 0.22);
        addPart(body, getBox(0.14, 0.22, 0.14), blondeMat, 0.22, 1.54, 0.22);
        addPart(body, getCyl(0.3, 0.26, 0.26, 8), goldMat, 0, 1.98, 0.04);
        addPart(body, getCone(0.08, 0.18, 4), goldMat, -0.18, 2.16, 0.14);
        addPart(body, getCone(0.08, 0.18, 4), goldMat, 0.18, 2.16, 0.14);
        addPart(body, getCone(0.09, 0.22, 4), goldMat, 0, 2.18, 0.2);
        // Champion Halo
        addPart(body, getTorus(0.38, 0.04, 6, 18), goldMat, 0, 2.34, 0, Math.PI / 2, 0, 0);
        // Left Arm: Giant Iron Gauntlet with glowing blue rune amulet!
        const lArm = new THREE.Group(); lArm.position.set(-0.62, 1.24, 0.08);
        addPart(lArm, getCyl(0.16, 0.15, 0.44, 8), skinMat, 0, -0.18, 0.06);
        addPart(lArm, getBox(0.34, 0.38, 0.34), darkArmor, 0, -0.48, 0.12);
        addPart(lArm, getSphere(0.11, 8, 8), runeGlow, -0.14, -0.48, 0.22);
        // Right Arm: Massive Rune Greatsword!
        const rArm = new THREE.Group(); rArm.position.set(0.62, 1.24, 0.08);
        addPart(rArm, getCyl(0.16, 0.15, 0.48, 8), skinMat, 0, -0.2, 0.12);
        addPart(rArm, getBox(0.56, 0.14, 0.18), goldMat, 0, -0.34, 0.36, 0.45, 0, 0);
        addPart(rArm, getBox(0.24, 1.55, 0.08), steelMat, 0, 0.26, 0.72, 0.45, 0, 0);
        addPart(rArm, getBox(0.09, 1.2, 0.1), runeGlow, 0, 0.22, 0.72, 0.45, 0, 0);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        body.scale.setScalar(scale * 1.24);
        return root;
    }

    // --- J8. ELIXIR GOLEM, ELIXIR GOLEMITE & ELIXIR BLOB ---
    if (id === 'elixirgolem' || id === 'elixirgolemite' || id === 'elixirblob') {
        const elixMain = getMat(0xd946ef, { emissive: 0xa21caf, emissiveIntensity: 0.72, roughness: 0.22, metalness: 0.18 });
        const elixGlow = getMat(0xf5d0fe, { emissive: 0xe879f9, emissiveIntensity: 1.4, roughness: 0.15 });
        const elixDark = getMat(0x86198f, { roughness: 0.35, metalness: 0.25 });
        const isBlob = id === 'elixirblob';
        const isGolemite = id === 'elixirgolemite';
        const sz = isBlob ? 0.62 : (isGolemite ? 0.84 : 1.18);

        const lLeg = new THREE.Group(); lLeg.position.set(-0.24, 0.42, 0);
        addPart(lLeg, getCyl(0.16, 0.18, 0.42, 8), elixDark, 0, -0.2, 0);
        const rLeg = new THREE.Group(); rLeg.position.set(0.24, 0.42, 0);
        addPart(rLeg, getCyl(0.16, 0.18, 0.42, 8), elixDark, 0, -0.2, 0);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Crystalline glowing magenta-pink Elixir body & crystal spikes
        addPart(body, getSphere(0.54, 12, 10), elixMain, 0, 0.9, 0);
        addPart(body, getSphere(0.32, 10, 8), elixGlow, 0, 0.96, 0.28);
        addPart(body, getCone(0.18, 0.56, 6), elixGlow, -0.34, 1.38, -0.06, -0.2, 0, 0.45);
        addPart(body, getCone(0.18, 0.56, 6), elixGlow, 0.34, 1.38, -0.06, -0.2, 0, -0.45);
        addPart(body, getCone(0.15, 0.48, 6), elixMain, 0, 1.48, -0.18, -0.35, 0, 0);
        // Glowing white-cyan eyes + grinning jaw
        addPart(body, getSphere(0.085, 8, 8), getMat(0xffffff, { emissive: 0x38bdf8, emissiveIntensity: 1.8 }), -0.16, 1.06, 0.48);
        addPart(body, getSphere(0.085, 8, 8), getMat(0xffffff, { emissive: 0x38bdf8, emissiveIntensity: 1.8 }), 0.16, 1.06, 0.48);
        addPart(body, getBox(0.36, 0.1, 0.14), elixDark, 0, 0.84, 0.48);
        // Floating Elixir droplets + big crystalline fists
        addPart(body, getSphere(0.11, 8, 8), elixGlow, -0.56, 1.45, 0.12);
        addPart(body, getSphere(0.1, 8, 8), elixGlow, 0.56, 1.5, -0.08);
        const lArm = new THREE.Group(); lArm.position.set(-0.56, 0.96, 0.08);
        addPart(lArm, getCyl(0.16, 0.14, 0.54, 8), elixMain, 0, -0.24, 0.08);
        addPart(lArm, getSphere(0.24, 10, 8), elixGlow, 0, -0.52, 0.12);
        const rArm = new THREE.Group(); rArm.position.set(0.56, 0.96, 0.08);
        addPart(rArm, getCyl(0.16, 0.14, 0.54, 8), elixMain, 0, -0.24, 0.08);
        addPart(rArm, getSphere(0.24, 10, 8), elixGlow, 0, -0.52, 0.12);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        body.scale.setScalar(scale * sz);
        return root;
    }

    // --- J9. FISHERMAN (YELLOW RAINCOAT, SOU'WESTER HAT, SLAPPING FISH & IRON ANCHOR!) ---
    if (id === 'fisherman') {
        const rainYellow = getMat(0xfacc15, { roughness: 0.48, tex: 'cloth' });
        const beardOrange = getMat(0xea580c, { roughness: 0.78 });
        const fishBlue = getMat(0x38bdf8, { metalness: 0.3, roughness: 0.35 });
        const lLeg = new THREE.Group(); lLeg.position.set(-0.18, 0.44, 0);
        addPart(lLeg, getCyl(0.11, 0.1, 0.42, 8), darkArmor, 0, -0.21, 0);
        addPart(lLeg, getBox(0.2, 0.16, 0.3), rainYellow, 0, -0.4, 0.04);
        const rLeg = new THREE.Group(); rLeg.position.set(0.18, 0.44, 0);
        addPart(rLeg, getCyl(0.11, 0.1, 0.42, 8), darkArmor, 0, -0.21, 0);
        addPart(rLeg, getBox(0.2, 0.16, 0.3), rainYellow, 0, -0.4, 0.04);
        body.add(lLeg, rLeg);
        root.userData.leftLeg = lLeg;
        root.userData.rightLeg = rLeg;

        // Yellow waterproof slicker raincoat + rope belt + team neckerchief
        addPart(body, getCyl(0.32, 0.44, 0.72, 10), rainYellow, 0, 0.82, 0);
        addPart(body, getBox(0.68, 0.12, 0.44), leatherMat, 0, 0.62, 0);
        addPart(body, getTorus(0.28, 0.07, 6, 12), teamCloth, 0, 1.16, 0, Math.PI / 2, 0, 0);
        // Head, bushy orange sailor beard & wide-brim yellow Sou'wester hat!
        addPart(body, getSphere(0.26, 12, 10), skinMat, 0, 1.38, 0.02);
        addPart(body, getCone(0.26, 0.36, 8), beardOrange, 0, 1.18, 0.18, Math.PI, 0, 0);
        addPart(body, getCyl(0.26, 0.3, 0.2, 10), rainYellow, 0, 1.58, -0.02);
        addPart(body, getCyl(0.44, 0.48, 0.07, 12), rainYellow, 0, 1.5, -0.06, -0.18, 0, 0);
        // Left Arm holding slapping Blue Fish!
        const lArm = new THREE.Group(); lArm.position.set(-0.42, 1.02, 0.08);
        addPart(lArm, getCyl(0.09, 0.08, 0.4, 7), rainYellow, 0, -0.16, 0.12, 0.6, 0, 0);
        addPart(lArm, getSphere(0.16, 10, 8), fishBlue, -0.04, -0.26, 0.44);
        addPart(lArm, getCone(0.14, 0.24, 6), fishBlue, -0.04, -0.26, 0.64, Math.PI / 2, 0, 0);
        // Right Arm holding Heavy Iron Anchor Hook!
        const rArm = new THREE.Group(); rArm.position.set(0.42, 1.02, 0.08);
        addPart(rArm, getCyl(0.09, 0.08, 0.4, 7), rainYellow, 0, -0.16, 0.12, 0.6, 0, 0);
        addPart(rArm, getCyl(0.055, 0.055, 0.85, 7), steelMat, 0.04, -0.1, 0.48, 0.45, 0, 0);
        addPart(rArm, getBox(0.48, 0.09, 0.09), steelMat, 0.04, -0.32, 0.64);
        addPart(rArm, getTorus(0.24, 0.055, 6, 12), steelMat, 0.04, -0.34, 0.64, 0, 0, 0);
        body.add(lArm, rArm);
        root.userData.leftArm = lArm;
        root.userData.rightArm = rArm;
        body.scale.setScalar(scale * 1.08);
        return root;
    }

    // --- J10. PHOENIX (MAJESTIC BLAZING FIREBIRD WITH ARTICULATED WINGS & TAIL PLUMES!) ---
    if (id === 'phoenix') {
        const fireBody = getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.95, roughness: 0.35 });
        const fireGold = getMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.25 });
        const fireRed = getMat(0xdc2626, { emissive: 0xb91c1c, emissiveIntensity: 0.85, roughness: 0.4 });

        // Sculpted avian torso + golden breastplate + glowing head & beak + crown crest
        addPart(body, getSphere(0.42, 12, 10), fireBody, 0, 0.95, 0);
        addPart(body, getSphere(0.28, 10, 8), fireGold, 0, 0.92, 0.26);
        addPart(body, getSphere(0.24, 10, 8), fireRed, 0, 1.34, 0.28);
        addPart(body, getCone(0.11, 0.34, 6), goldMat, 0, 1.32, 0.56, Math.PI / 2, 0, 0);
        addPart(body, getCone(0.08, 0.38, 6), fireGold, 0, 1.62, 0.16, -0.45, 0, 0);
        addPart(body, getCone(0.07, 0.32, 6), fireBody, -0.12, 1.56, 0.14, -0.4, 0, 0.25);
        addPart(body, getCone(0.07, 0.32, 6), fireBody, 0.12, 1.56, 0.14, -0.4, 0, -0.25);
        // Blazing triple tail plumes
        addPart(body, getCone(0.16, 0.95, 6), fireRed, 0, 0.82, -0.68, -Math.PI * 0.42, 0, 0);
        addPart(body, getCone(0.12, 0.82, 6), fireGold, -0.2, 0.84, -0.62, -Math.PI * 0.4, 0.25, 0);
        addPart(body, getCone(0.12, 0.82, 6), fireGold, 0.2, 0.84, -0.62, -Math.PI * 0.4, -0.25, 0);
        // Talons
        addPart(body, getCone(0.08, 0.26, 5), goldMat, -0.16, 0.5, 0.08, Math.PI, 0, 0);
        addPart(body, getCone(0.08, 0.26, 5), goldMat, 0.16, 0.5, 0.08, Math.PI, 0, 0);
        // Articulated Blazing Wings!
        const lWing = new THREE.Group(); lWing.position.set(-0.34, 1.05, 0);
        addPart(lWing, getBox(1.15, 0.08, 0.54), fireBody, -0.58, 0.08, -0.04, 0, 0.15, 0.12);
        addPart(lWing, getBox(0.85, 0.06, 0.32), fireGold, -0.95, 0.12, -0.14, 0, 0.22, 0.18);
        addPart(lWing, getCone(0.14, 0.48, 5), fireRed, -1.22, 0.14, -0.18, 0, 0, Math.PI / 2);
        const rWing = new THREE.Group(); rWing.position.set(0.34, 1.05, 0);
        addPart(rWing, getBox(1.15, 0.08, 0.54), fireBody, 0.58, 0.08, -0.04, 0, -0.15, -0.12);
        addPart(rWing, getBox(0.85, 0.06, 0.32), fireGold, 0.95, 0.12, -0.14, 0, -0.22, -0.18);
        addPart(rWing, getCone(0.14, 0.48, 5), fireRed, 1.22, 0.14, -0.18, 0, 0, -Math.PI / 2);
        body.add(lWing, rWing);
        root.userData.leftWing = lWing;
        root.userData.rightWing = rWing;
        body.scale.setScalar(scale * 1.12);
        return root;
    }

    // --- K. DETAILED HUMAN, ARMORED MECHA, CASTER, BARBARIAN & GIANT HERO TROOPS ---
    const isPekka = id === 'pekka' || id === 'minipekka' || id === 'megaknight';
    const isCaster = id === 'wizard' || id === 'icewizard' || id === 'ewiz' || id === 'witch' || id === 'nightwitch' || id === 'magicarcher' || id === 'motherwitch';
    const isGiant = id === 'giant' || id === 'royalgiant' || id === 'electrogiant';
    const isBarb = id === 'barbarians' || id === 'elitebarbarians';
    const isEBarb = id === 'elitebarbarians';
    const isEGiant = id === 'electrogiant';
    const isMotherWitch = id === 'motherwitch';

    const headMat = isPekka ? (id === 'pekka' ? getMat(0x312e81, { metalness: 0.88, roughness: 0.22, tex: 'metal' }) : darkArmor) : skinMat;
    const torsoMat = isPekka ? headMat
        : (isBarb ? skinMat
            : (id === 'knight' || id === 'valkyrie' || id === 'musketeer' ? steelMat
                : (id === 'lumberjack' || id === 'giant' ? leatherMat
                    : (id === 'royalgiant' || isEGiant ? getMat(0x1e293b, { tex: 'metal', metalness: 0.72 })
                        : (id === 'witch' || id === 'nightwitch' || isMotherWitch ? getMat(0x3b0764, { tex: 'cloth' })
                            : (id === 'magicarcher' ? getMat(0x0f766e, { tex: 'cloth' })
                                : (id === 'bandit' ? getMat(0x065f46, { tex: 'cloth' }) : teamCloth)))))));

    // Articulated Legs with boots/greaves
    const lLeg = new THREE.Group();
    lLeg.position.set(isGiant || isPekka ? -0.23 : -0.17, 0.46, 0);
    addPart(lLeg, getCyl(isGiant ? 0.15 : 0.11, isGiant ? 0.14 : 0.1, 0.44, 8), isPekka ? headMat : leatherMat, 0, -0.22, 0);
    addPart(lLeg, getBox(isGiant ? 0.24 : 0.18, 0.14, 0.28), darkArmor, 0, -0.42, 0.04);

    const rLeg = new THREE.Group();
    rLeg.position.set(isGiant || isPekka ? 0.23 : 0.17, 0.46, 0);
    addPart(rLeg, getCyl(isGiant ? 0.15 : 0.11, isGiant ? 0.14 : 0.1, 0.44, 8), isPekka ? headMat : leatherMat, 0, -0.22, 0);
    addPart(rLeg, getBox(isGiant ? 0.24 : 0.18, 0.14, 0.28), darkArmor, 0, -0.42, 0.04);
    body.add(lLeg, rLeg);
    root.userData.leftLeg = lLeg;
    root.userData.rightLeg = rLeg;

    // Sculpted Torso, Belt, Pauldrons, Backpacks & Cloaks
    if (isCaster) {
        const robeMat = (id === 'witch' || id === 'nightwitch' || isMotherWitch)
            ? getMat(0x3b0764, { tex: 'cloth', roughness: 0.6 })
            : (id === 'icewizard' ? getMat(0x0284c7, { tex: 'cloth' })
                : (id === 'magicarcher' ? getMat(0x0f766e, { tex: 'cloth' }) : teamCloth));
        addPart(body, getCone(0.46, 1.0, 10), robeMat, 0, 0.56, 0);
        addPart(body, getBox(0.6, 0.26, 0.38), isMotherWitch ? getMat(0xd946ef, { tex: 'cloth' }) : (id === 'magicarcher' ? getMat(0xf8fafc, { tex: 'cloth' }) : teamLight), 0, 0.98, 0);
        addPart(body, getCyl(0.34, 0.36, 0.1, 10), goldMat, 0, 0.58, 0);
        if (id === 'witch' || id === 'nightwitch' || isMotherWitch || id === 'magicarcher') {
            const cloakCol = id === 'magicarcher' ? 0xf1f5f9 : (isMotherWitch ? 0x581c87 : 0x1e1b4b);
            addPart(body, getBox(0.58, 0.78, 0.09), getMat(cloakCol, { tex: 'cloth' }), 0, 0.74, -0.24, 0.18, 0, 0);
        }
    } else if (isPekka) {
        // Broad layered Samurai/Mecha Armor for P.E.K.K.A, Mini P.E.K.K.A & Mega Knight!
        const wT = id === 'minipekka' ? 0.6 : 0.84;
        addPart(body, getBox(wT, 0.72, 0.5), headMat, 0, 0.84, 0);
        addPart(body, getBox(wT + 0.08, 0.16, 0.54), teamCloth, 0, 0.52, 0);
        // Glowing chest reactor core for P.E.K.K.A
        if (id === 'pekka') {
            addPart(body, getSphere(0.16, 8, 8), getMat(0xe879f9, { emissive: 0xd946ef, emissiveIntensity: 1.9 }), 0, 0.9, 0.24, 0, 0, 0, false);
        }
        // Layered spiky shoulder pauldrons!
        const pRad = id === 'minipekka' ? 0.21 : 0.3;
        addPart(body, getSphere(pRad, 8, 8), headMat, -(wT / 2 + 0.12), 1.1, 0);
        addPart(body, getSphere(pRad, 8, 8), headMat, (wT / 2 + 0.12), 1.1, 0);
        if (id === 'pekka' || id === 'megaknight') {
            addPart(body, getCone(0.1, 0.34, 5), id === 'pekka' ? getMat(0xd946ef, { emissive: 0xa21caf, emissiveIntensity: 0.7 }) : steelMat, -(wT / 2 + 0.26), 1.28, 0, 0, 0, 0.65);
            addPart(body, getCone(0.1, 0.34, 5), id === 'pekka' ? getMat(0xd946ef, { emissive: 0xa21caf, emissiveIntensity: 0.7 }) : steelMat, (wT / 2 + 0.26), 1.28, 0, 0, 0, -0.65);
        }
        if (id === 'megaknight') {
            addPart(body, getBox(0.74, 0.84, 0.09), teamCloth, 0, 0.78, -0.32, 0.2, 0, 0);
            addPart(body, getBox(0.7, 0.12, 0.12), goldMat, 0, 1.14, -0.26); // Cape clasp
        }
    } else {
        const wT = isGiant ? 0.84 : (isEBarb ? 0.62 : 0.54);
        addPart(body, getBox(wT, isGiant ? 0.76 : 0.64, isGiant ? 0.52 : 0.36), torsoMat, 0, 0.82, 0);
        addPart(body, getBox(wT + 0.04, 0.14, isGiant ? 0.56 : 0.4), leatherMat, 0, 0.54, 0);
        addPart(body, getBox(0.2, 0.16, isGiant ? 0.58 : 0.42), goldMat, 0, 0.54, 0);
        if (!isBarb && !isGiant) addPart(body, getBox(0.38, 0.58, 0.39), teamCloth, 0, 0.82, 0);
        // Crossed leather chest harness for Elite Barbarians & Executioner
        if (isEBarb || id === 'executioner') {
            addPart(body, getBox(0.12, 0.68, 0.42), leatherMat, 0, 0.84, 0, 0, 0, 0.55);
            addPart(body, getBox(0.12, 0.68, 0.42), leatherMat, 0, 0.84, 0, 0, 0, -0.55);
        }
        if (isGiant || isEBarb || id === 'knight' || id === 'valkyrie' || id === 'executioner') {
            const padMat = isEBarb ? darkArmor : (isGiant ? (isEGiant ? steelMat : leatherMat) : steelMat);
            addPart(body, getSphere(isGiant ? 0.26 : 0.21, 8, 8), padMat, -(wT / 2 + 0.08), 1.06, 0);
            addPart(body, getSphere(isGiant ? 0.26 : 0.21, 8, 8), padMat, (wT / 2 + 0.08), 1.06, 0);
            if (isEBarb) {
                addPart(body, getCone(0.07, 0.24, 5), steelMat, -(wT / 2 + 0.2), 1.2, 0, 0, 0, 0.7);
                addPart(body, getCone(0.07, 0.24, 5), steelMat, (wT / 2 + 0.2), 1.2, 0, 0, 0, -0.7);
            }
        }
        // Iconic ELECTRO GIANT Tesla-Coil Zap Backpack with Twin Glowing Blue Plasma Domes!
        if (isEGiant) {
            const copper = getMat(0xd97706, { metalness: 0.88, roughness: 0.22, tex: 'metal' });
            const zapGlow = getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 2.2 });
            addPart(body, getBox(0.86, 0.74, 0.44), darkArmor, 0, 0.94, -0.44);
            for (const sx of [-0.32, 0.32]) {
                addPart(body, getCyl(0.16, 0.2, 0.78, 10), copper, sx, 1.38, -0.48);
                addPart(body, getTorus(0.22, 0.045, 6, 12), goldMat, sx, 1.26, -0.48, Math.PI / 2, 0, 0);
                addPart(body, getTorus(0.2, 0.045, 6, 12), goldMat, sx, 1.5, -0.48, Math.PI / 2, 0, 0);
                addPart(body, getSphere(0.22, 10, 8), zapGlow, sx, 1.84, -0.48, 0, 0, 0, false);
            }
            addPart(body, getBox(0.68, 0.07, 0.07), zapGlow, 0, 1.84, -0.48, 0, 0, 0, false); // Arc bridge!
        }
        // Royal Giant flowing royal cape & cannonball satchel
        if (id === 'royalgiant' || id === 'bandit' || id === 'archers' || id === 'princess' || id === 'valkyrie') {
            const cMat = id === 'bandit' ? getMat(0x065f46, { tex: 'cloth' }) : teamCloth;
            addPart(body, getBox(0.56, 0.72, 0.08), cMat, 0, 0.76, -0.26, 0.18, 0, 0);
        }
    }

    // Head + Facial Features + Unmistakable Iconic Helmets / Hats / Hoods / Crowns!
    addPart(body, getSphere(isPekka ? 0.31 : (isGiant ? 0.3 : 0.27), 10, 8), headMat, 0, 1.38, 0);
    if (!isPekka) {
        const eyeCol = (id === 'ewiz' || id === 'icewizard' || isEGiant) ? 0x7dd3fc
            : ((id === 'witch' || isMotherWitch) ? 0xf0abfc : 0x111827);
        addPart(body, getSphere(0.05, 6, 6), getMat(eyeCol, { emissive: eyeCol !== 0x111827 ? eyeCol : 0, emissiveIntensity: 1.8 }), -0.095, 1.42, 0.25, 0, 0, 0, false);
        addPart(body, getSphere(0.05, 6, 6), getMat(eyeCol, { emissive: eyeCol !== 0x111827 ? eyeCol : 0, emissiveIntensity: 1.8 }), 0.095, 1.42, 0.25, 0, 0, 0, false);
    }

    if (isPekka) {
        const visorCol = (id === 'megaknight' && isEvo) ? 0xf0abfc : (id === 'megaknight' ? 0xf97316 : (id === 'pekka' ? 0xe879f9 : 0x38bdf8));
        const hornMat = (id === 'pekka' || (id === 'megaknight' && isEvo)) ? evoGlow : steelMat;
        if (id === 'minipekka') {
            addPart(body, getBox(0.26, 0.15, 0.12), getMat(isEvo ? 0xf0abfc : 0x38bdf8, { emissive: isEvo ? 0xd946ef : 0x0ea5e9, emissiveIntensity: 2.3 }), 0, 1.4, 0.29, 0, 0, 0, false);
        } else {
            addPart(body, getBox(0.44, 0.13, 0.12), getMat(visorCol, { emissive: visorCol, emissiveIntensity: 2.0 }), 0, 1.4, 0.29, 0, 0, 0, false);
        }
        addPart(body, getCone(0.13, id === 'pekka' ? (isEvo ? 0.78 : 0.64) : (isEvo ? 0.58 : 0.44), 6), (id === 'minipekka' && isEvo) ? evoGlow : hornMat, -0.3, 1.72, 0, 0, 0, 0.48);
        addPart(body, getCone(0.13, id === 'pekka' ? (isEvo ? 0.78 : 0.64) : (isEvo ? 0.58 : 0.44), 6), (id === 'minipekka' && isEvo) ? evoGlow : hornMat, 0.3, 1.72, 0, 0, 0, -0.48);
        if (isEvo && id === 'minipekka') {
            // Evo Mini P.E.K.K.A: Royal-purple crystal chest core, amethyst pauldrons & pancake crest!
            addPart(body, getSphere(0.16, 8, 8), evoGlow, 0, 1.0, 0.32, 0, 0, 0, false);
            addPart(body, getBox(0.28, 0.2, 0.28), evoArmor, -0.42, 1.18, 0);
            addPart(body, getBox(0.28, 0.2, 0.28), evoArmor, 0.42, 1.18, 0);
            addPart(body, getTorus(0.26, 0.05, 6, 12), evoGlow, 0, 1.62, 0, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        } else if (isEvo && id === 'pekka') {
            // Evo P.E.K.K.A: Royal-purple crystal chest core + amethyst shoulder plates + butterfly crest!
            addPart(body, getSphere(0.18, 8, 8), evoGlow, 0, 1.0, 0.36, 0, 0, 0, false);
            addPart(body, getBox(0.32, 0.22, 0.34), evoArmor, -0.52, 1.18, 0);
            addPart(body, getBox(0.32, 0.22, 0.34), evoArmor, 0.52, 1.18, 0);
            addPart(body, getCone(0.14, 0.34, 4), evoGlow, 0, 1.82, 0.14, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        } else if (isEvo && id === 'megaknight') {
            // Evo Mega Knight: Royal-purple spiked crown-helm + glowing purple shoulder crests!
            addPart(body, getCyl(0.36, 0.38, 0.22, 10), evoArmor, 0, 1.62, 0);
            addPart(body, getCone(0.11, 0.32, 5), evoGlow, 0, 1.84, 0.18, 0, 0, 0, false);
            addPart(body, getBox(0.34, 0.24, 0.34), evoArmor, -0.54, 1.2, 0);
            addPart(body, getBox(0.34, 0.24, 0.34), evoArmor, 0.54, 1.2, 0);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (isEBarb) {
        // Iconic ELITE BARBARIANS dark-iron horned Viking helmet + nose guard + fierce golden mustache (Evo: purple helm, amethyst horns & rage crest!)
        const blonde = getMat(0xfacc15, { roughness: 0.62, tex: 'fur' });
        addPart(body, getCyl(0.3, 0.32, 0.32, 10), isEvo ? evoArmor : darkArmor, 0, 1.54, 0);
        addPart(body, getBox(0.08, 0.24, 0.08), isEvo ? evoGlow : steelMat, 0, 1.44, 0.28); // Nose guard
        addPart(body, getCone(0.09, isEvo ? 0.44 : 0.38, 6), isEvo ? evoGlow : boneMat, -0.32, 1.66, 0.02, 0, 0, 0.62);
        addPart(body, getCone(0.09, isEvo ? 0.44 : 0.38, 6), isEvo ? evoGlow : boneMat, 0.32, 1.66, 0.02, 0, 0, -0.62);
        if (isEvo) {
            addPart(body, getSphere(0.11, 6, 6), evoGlow, 0, 1.62, 0.3, 0, 0, 0, false);
            addPart(body, getBox(0.28, 0.2, 0.28), evoArmor, -0.44, 1.12, 0);
            addPart(body, getBox(0.28, 0.2, 0.28), evoArmor, 0.44, 1.12, 0);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
        addPart(body, getBox(0.46, 0.13, 0.12), blonde, 0, 1.26, 0.27);
        addPart(body, getBox(0.1, 0.2, 0.1), blonde, -0.22, 1.18, 0.27);
        addPart(body, getBox(0.1, 0.2, 0.1), blonde, 0.22, 1.18, 0.27);
    } else if (isBarb) {
        // Iconic Blonde Barbarian (Evo Barbarians: royal-purple horned Viking helmet + glowing gem!)
        const blonde = getMat(0xfacc15, { roughness: 0.65, tex: 'fur' });
        addPart(body, getSphere(0.3, 9, 8), blonde, 0, 1.5, -0.04);
        if (isEvo) {
            addPart(body, getCyl(0.31, 0.34, 0.3, 10), evoArmor, 0, 1.58, 0); // Purple Viking helmet!
            addPart(body, getCone(0.09, 0.38, 6), evoGlow, -0.34, 1.72, 0.02, 0, 0, 0.6);
            addPart(body, getCone(0.09, 0.38, 6), evoGlow, 0.34, 1.72, 0.02, 0, 0, -0.6);
            addPart(body, getSphere(0.09, 6, 6), evoGlow, 0, 1.6, 0.3, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
        }
        addPart(body, getBox(0.46, 0.12, 0.12), blonde, 0, 1.28, 0.26);
        addPart(body, getBox(0.1, 0.18, 0.1), blonde, -0.21, 1.19, 0.26);
        addPart(body, getBox(0.1, 0.18, 0.1), blonde, 0.21, 1.19, 0.26);
    } else if (id === 'knight' || id === 'miner') {
        addPart(body, getCyl(0.29, 0.32, 0.26, 10), id === 'miner' ? getMat(0x78350f, { tex: 'metal' }) : (isEvo ? evoArmor : steelMat), 0, 1.52, 0);
        if (id === 'miner') {
            addPart(body, getCyl(0.13, 0.13, 0.1, 8), goldMat, 0, 1.6, 0.26, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.11, 7, 7), getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 2.3 }), 0, 1.6, 0.32, 0, 0, 0, false);
        } else {
            // Knight's glorious handlebar mustache + pointed helmet tip (Evo Knight: royal-purple plume + amethyst pauldrons!)
            addPart(body, getCone(0.16, 0.24, 8), isEvo ? evoGlow : steelMat, 0, 1.74, 0);
            if (isEvo) {
                addPart(body, getBox(0.12, 0.34, 0.42), evoCloth, 0, 1.78, -0.1, -0.25, 0, 0); // Royal-purple helmet plume!
                addPart(body, getSphere(0.22, 8, 8), evoArmor, -0.4, 1.06, 0); // Purple pauldron L
                addPart(body, getSphere(0.22, 8, 8), evoArmor, 0.4, 1.06, 0);  // Purple pauldron R
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
            }
            addPart(body, getBox(0.42, 0.1, 0.1), getMat(0x92400e, { tex: 'fur' }), 0, 1.28, 0.26);
        }
    } else if (isEGiant) {
        // Electro Giant glowing steampunk goggles + huge blonde handlebar mustache (Evo: glowing magenta goggles, purple Tesla halo & amethyst shoulder coils!)
        const gogGlow = isEvo ? evoGlow : getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 2.2 });
        addPart(body, getTorus(0.11, 0.035, 6, 12), isEvo ? evoArmor : goldMat, -0.12, 1.44, 0.29);
        addPart(body, getTorus(0.11, 0.035, 6, 12), isEvo ? evoArmor : goldMat, 0.12, 1.44, 0.29);
        addPart(body, getSphere(0.085, 6, 6), gogGlow, -0.12, 1.44, 0.29, 0, 0, 0, false);
        addPart(body, getSphere(0.085, 6, 6), gogGlow, 0.12, 1.44, 0.29, 0, 0, 0, false);
        addPart(body, getBox(0.52, 0.14, 0.14), getMat(0xf59e0b, { tex: 'fur' }), 0, 1.24, 0.29);
        if (isEvo) {
            addPart(body, getTorus(0.46, 0.055, 6, 16), evoGlow, 0, 1.72, 0, Math.PI / 2, 0, 0, false);
            addPart(body, getCyl(0.16, 0.18, 0.44, 8), evoArmor, -0.48, 1.32, -0.2);
            addPart(body, getCyl(0.16, 0.18, 0.44, 8), evoArmor, 0.48, 1.32, -0.2);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'giant') {
        // Giant ginger sideburns + bushy eyebrows (Evo Giant: full purple-band hair crest, glowing amethyst knuckledusters & purple shoulder straps!)
        const ginger = getMat(0xd97706, { tex: 'fur' });
        addPart(body, getBox(0.5, 0.28, 0.22), ginger, 0, 1.2, 0.22);
        addPart(body, getBox(0.46, 0.09, 0.1), ginger, 0, 1.52, 0.26);
        if (isEvo) {
            addPart(body, getSphere(0.32, 9, 8), evoCloth, 0, 1.62, -0.04);
            addPart(body, getTorus(0.33, 0.055, 6, 14), evoGlow, 0, 1.56, 0, Math.PI / 2, 0, 0, false);
            addPart(body, getBox(0.3, 0.24, 0.3), evoArmor, -0.52, 1.14, 0);
            addPart(body, getBox(0.3, 0.24, 0.3), evoArmor, 0.52, 1.14, 0);
            addPart(body, getSphere(0.18, 8, 8), evoGlow, 0, 0.96, 0.34, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'royalgiant') {
        addPart(body, getCyl(0.32, 0.28, 0.26, 8), isEvo ? evoArmor : goldMat, 0, 1.66, 0);
        addPart(body, getCone(0.07, 0.22, 5), isEvo ? evoGlow : goldMat, 0, 1.88, 0.16);
        if (isEvo) {
            addPart(body, getTorus(0.33, 0.055, 6, 14), goldMat, 0, 1.56, 0, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.24, 8, 8), evoArmor, -0.52, 1.12, 0);
            addPart(body, getSphere(0.24, 8, 8), evoArmor, 0.52, 1.12, 0);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
        }
        addPart(body, getBox(0.48, 0.22, 0.2), getMat(0x92400e, { tex: 'fur' }), 0, 1.22, 0.26);
    } else if (id === 'princess') {
        // Iconic PRINCESS chestnut hair + gleaming 3-point tiara crown (Evo: royal-purple frosted tiara, amethyst cape collar & ice crystal gem!)
        addPart(body, getSphere(0.31, 10, 8), getMat(0x78350f, { roughness: 0.55 }), 0, 1.46, -0.06);
        addPart(body, getCyl(0.24, 0.21, 0.18, 8), isEvo ? evoArmor : goldMat, 0, 1.72, 0);
        addPart(body, getCone(0.065, isEvo ? 0.26 : 0.2, 5), isEvo ? evoGlow : goldMat, 0, 1.88, 0.12);
        addPart(body, getCone(0.055, 0.16, 5), isEvo ? evoGlow : goldMat, -0.14, 1.84, 0.06);
        addPart(body, getCone(0.055, 0.16, 5), isEvo ? evoGlow : goldMat, 0.14, 1.84, 0.06);
        if (isEvo) {
            addPart(body, getTorus(0.34, 0.055, 6, 14), evoCloth, 0, 1.16, 0, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.11, 7, 7), evoGlow, 0, 1.82, 0.22, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'archers' || id === 'firecracker') {
        addPart(body, getSphere(0.31, 10, 8), getMat(isEvo ? 0xd946ef : 0xf472b6, { roughness: 0.52, tex: 'fur' }), 0, 1.46, -0.05);
        if (id === 'firecracker') {
            addPart(body, getSphere(0.18, 7, 7), isEvo ? evoGlow : getMat(0xec4899), 0, 1.7, -0.14);
            addPart(body, getTorus(0.24, 0.055, 6, 12), isEvo ? evoCloth : getMat(0xdc2626), 0, 1.14, 0.02, Math.PI / 2, 0, 0);
            if (isEvo) {
                addPart(body, getTorus(0.29, 0.055, 6, 14), evoArmor, 0, 1.56, 0, Math.PI / 2, 0, 0); // Purple Evo bandana!
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
            }
        } else if (isEvo) {
            // Evo Archers: Royal-purple hooded cape + glowing amethyst tiara!
            addPart(body, getCone(0.36, 0.44, 8), evoCloth, 0, 1.66, -0.04);
            addPart(body, getTorus(0.27, 0.045, 6, 12), evoGlow, 0, 1.56, 0.04, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
        }
    } else if (id === 'musketeer') {
        // Wide-brim steel musketeer helmet + tall plume (Evo Musketeer: royal-purple helmet, glowing amethyst plume & sniper visor!)
        addPart(body, getCyl(0.32, 0.34, 0.28, 10), isEvo ? evoArmor : darkArmor, 0, 1.54, 0);
        addPart(body, getCyl(0.42, 0.42, 0.06, 12), isEvo ? evoArmor : darkArmor, 0, 1.44, 0);
        addPart(body, getCone(0.12, isEvo ? 0.56 : 0.44, 6), isEvo ? evoGlow : getMat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 0.4 }), 0.18, 1.84, -0.14, -0.35, 0, -0.25);
        if (isEvo) {
            addPart(body, getTorus(0.34, 0.045, 6, 14), evoGlow, 0, 1.52, 0, Math.PI / 2, 0, 0, false);
            addPart(body, getSphere(0.11, 6, 6), evoGlow, 0.1, 1.44, 0.29, 0, 0, 0, false); // Sniper monocle!
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'valkyrie') {
        addPart(body, getSphere(0.32, 10, 8), getMat(0xea580c, { tex: 'fur' }), 0, 1.46, -0.06);
        addPart(body, getCyl(0.09, 0.06, 0.5, 6), getMat(0xea580c, { tex: 'fur' }), -0.28, 1.24, -0.14, 0.2, 0, 0.28);
        addPart(body, getCyl(0.09, 0.06, 0.5, 6), getMat(0xea580c, { tex: 'fur' }), 0.28, 1.24, -0.14, 0.2, 0, -0.28);
        if (isEvo) {
            // Evo Valkyrie: Royal-purple horned Valkyrie battle-tiara + amethyst cape trim!
            addPart(body, getTorus(0.3, 0.055, 6, 14), evoArmor, 0, 1.58, 0, Math.PI / 2, 0, 0);
            addPart(body, getCone(0.08, 0.34, 5), evoGlow, -0.3, 1.72, 0.04, 0, 0, 0.52);
            addPart(body, getCone(0.08, 0.34, 5), evoGlow, 0.3, 1.72, 0.04, 0, 0, -0.52);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
        }
    } else if (id === 'lumberjack' || id === 'evo_lumberjack_ghost') {
        const isLjGhost = id === 'evo_lumberjack_ghost';
        const ljHatMat = (isEvo || isLjGhost) ? evoCloth : getMat(0x991b1b, { tex: 'fur' });
        addPart(body, getCyl(0.3, 0.32, 0.28, 8), ljHatMat, 0, 1.56, 0);
        addPart(body, getBox(0.12, 0.26, 0.16), (isEvo || isLjGhost) ? evoArmor : leatherMat, -0.28, 1.4, 0); // Ear flap L
        addPart(body, getBox(0.12, 0.26, 0.16), (isEvo || isLjGhost) ? evoArmor : leatherMat, 0.28, 1.4, 0);  // Ear flap R
        addPart(body, getBox(0.38, 0.26, 0.2), isLjGhost ? evoGlow : getMat(0xb45309, { tex: 'fur' }), 0, 1.2, 0.22);
        // Glowing pink Rage Potion bottle strapped at waist!
        addPart(body, getCyl(0.13, 0.13, 0.34, 8), getMat(0xf472b6, { emissive: 0xd946ef, emissiveIntensity: 1.8 }), -0.36, 0.66, 0.14);
        if (isEvo || isLjGhost) {
            addPart(body, getTorus(0.31, 0.05, 6, 14), evoGlow, 0, 1.5, 0, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'hunter') {
        // Huge fuzzy ushanka trapper hat (Evo Hunter: royal-purple ushanka hat + glowing amethyst crest!)
        addPart(body, getCyl(0.38, 0.4, 0.38, 10), isEvo ? evoCloth : leatherMat, 0, 1.58, 0);
        addPart(body, getBox(0.14, 0.34, 0.18), isEvo ? evoArmor : leatherMat, -0.34, 1.38, 0);
        addPart(body, getBox(0.14, 0.34, 0.18), isEvo ? evoArmor : leatherMat, 0.34, 1.38, 0);
        addPart(body, getBox(0.52, 0.16, 0.15), getMat(0x451a03, { tex: 'fur' }), 0, 1.3, 0.26);
        if (isEvo) {
            addPart(body, getSphere(0.12, 7, 7), evoGlow, 0, 1.62, 0.38, 0, 0, 0, false);
            addPart(body, getTorus(0.39, 0.045, 6, 14), evoGlow, 0, 1.48, 0, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'executioner') {
        // Iconic executioner cowl hood (Evo Executioner: royal-purple cowl + glowing amethyst eyes + spiked collar!)
        addPart(body, getSphere(0.33, 10, 8), isEvo ? evoCloth : getMat(0x1e1b4b, { tex: 'cloth' }), 0, 1.42, 0);
        addPart(body, getCone(0.28, 0.42, 8), isEvo ? evoArmor : getMat(0x1e1b4b, { tex: 'cloth' }), 0, 1.68, -0.06, -0.25, 0, 0);
        const exEye = isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.5 });
        addPart(body, getSphere(0.055, 6, 6), exEye, -0.1, 1.44, 0.3, 0, 0, 0, false);
        addPart(body, getSphere(0.055, 6, 6), exEye, 0.1, 1.44, 0.3, 0, 0, 0, false);
        if (isEvo) {
            addPart(body, getTorus(0.34, 0.055, 6, 14), evoGlow, 0, 1.18, 0, Math.PI / 2, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (id === 'ewiz' || id === 'icewizard') {
        const isEvoEw = Boolean(isEvo && id === 'ewiz');
        const spCol = id === 'icewizard' ? 0xbae6fd : (isEvoEw ? 0xf0abfc : 0x38bdf8);
        const eHair = isEvoEw ? evoGlow : getMat(spCol, { emissive: 0x0284c7, emissiveIntensity: 1.4 });
        addPart(body, getCone(0.12, isEvoEw ? 0.6 : 0.5, 5), eHair, -0.3, 1.62, 0, 0, 0, 0.72);
        addPart(body, getCone(0.12, isEvoEw ? 0.6 : 0.5, 5), eHair, 0.3, 1.62, 0, 0, 0, -0.72);
        addPart(body, getCone(0.11, isEvoEw ? 0.54 : 0.44, 5), eHair, 0, 1.74, -0.04, -0.2, 0, 0);
        addPart(body, getBox(0.38, 0.11, 0.1), id === 'icewizard' ? eHair : getMat(0x451a03), 0, 1.28, 0.26);
        if (isEvoEw) {
            addPart(body, getTorus(0.35, 0.055, 6, 14), evoArmor, 0, 1.18, 0, Math.PI / 2, 0, 0);
            addPart(body, getSphere(0.15, 7, 7), evoGlow, -0.4, 1.12, 0.06, 0, 0, 0, false);
            addPart(body, getSphere(0.15, 7, 7), evoGlow, 0.4, 1.12, 0.06, 0, 0, 0, false);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
    } else if (isMotherWitch) {
        // Iconic MOTHER WITCH crooked pointed witch hat with gold buckle + long silver hair!
        const hatMat = getMat(0x3b0764, { tex: 'cloth', roughness: 0.65 });
        addPart(body, getSphere(0.3, 10, 8), getMat(0xe2e8f0, { roughness: 0.55 }), 0, 1.42, -0.06); // Silver hair
        addPart(body, getCyl(0.48, 0.48, 0.06, 12), hatMat, 0, 1.6, 0); // Wide witch hat brim
        addPart(body, getCone(0.28, 0.66, 8), hatMat, 0, 1.94, -0.04, -0.22, 0, 0.12); // Crooked pointed spire
        addPart(body, getBox(0.14, 0.12, 0.08), goldMat, 0, 1.68, 0.24); // Gold buckle
    } else if (id === 'magicarcher') {
        // Iconic MAGIC ARCHER white hooded cowl + silver hair!
        addPart(body, getCone(0.38, 0.52, 8), getMat(0xf1f5f9, { tex: 'cloth' }), 0, 1.64, -0.02);
        addPart(body, getBox(0.36, 0.08, 0.1), getMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 1.4 }), 0, 1.54, 0.24, 0, 0, 0, false);
    } else if (isCaster || id === 'bandit') {
        const hoodCol = ((id === 'wizard' || id === 'witch') && isEvo) ? 0x9333ea : (id === 'nightwitch' ? 0x3b0764 : (id === 'witch' ? 0x4c1d95 : (id === 'bandit' ? 0x065f46 : tc.main)));
        addPart(body, getCone(0.38, 0.52, 8), ((id === 'wizard' || id === 'witch') && isEvo) ? evoCloth : getMat(hoodCol, { tex: 'cloth' }), 0, 1.62, -0.02);
        if (id === 'bandit') {
            addPart(body, getBox(0.34, 0.11, 0.09), getMat(0x0f172a), 0, 1.42, 0.26); // Domino mask
            addPart(body, getBox(0.3, 0.08, 0.08), getMat(0xf8fafc), 0, 1.54, 0.22); // White bangs
        }
        if (id === 'wizard') {
            addPart(body, getBox(0.3, 0.16, 0.12), getMat(0x451a03, { tex: 'fur' }), 0, 1.24, 0.25); // Goatee
            if (isEvo) {
                addPart(body, getTorus(0.36, 0.055, 6, 14), evoGlow, 0, 1.44, 0, Math.PI / 2, 0, 0, false); // Glowing purple hood rim!
                addPart(body, getSphere(0.18, 7, 7), evoArmor, -0.4, 1.06, 0);
                addPart(body, getSphere(0.18, 7, 7), evoArmor, 0.4, 1.06, 0);
                root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 4;
            }
        }
        if (id === 'witch' && isEvo) {
            // Evo Witch: glowing amethyst crown rim + purple crystalline shoulder mantle!
            addPart(body, getTorus(0.36, 0.055, 6, 14), evoGlow, 0, 1.48, 0, Math.PI / 2, 0, 0, false);
            addPart(body, getCone(0.1, 0.28, 5), evoGlow, 0, 1.88, 0.12, 0, 0, 0, false);
            addPart(body, getSphere(0.18, 7, 7), evoArmor, -0.4, 1.06, 0);
            addPart(body, getSphere(0.18, 7, 7), evoArmor, 0.4, 1.06, 0);
            root.userData.evoPartCount = (root.userData.evoPartCount || 0) + 5;
        }
        if (id === 'nightwitch') {
            // Iconic Night Witch bat-winged dark velvet crown!
            addPart(body, getBox(0.76, 0.22, 0.08), getMat(0x1e1b4b), 0, 1.64, 0.16);
            addPart(body, getCone(0.08, 0.28, 4), getMat(0x3b0764), -0.34, 1.78, 0.16, 0, 0, 0.35);
            addPart(body, getCone(0.08, 0.28, 4), getMat(0x3b0764), 0.34, 1.78, 0.16, 0, 0, -0.35);
        }
    }

    // Articulated Left & Right Arms + Bespoke Iconic Weapons / Shields!
    const armX = isGiant || isPekka ? 0.5 : 0.37;
    const lArm = new THREE.Group();
    lArm.position.set(-armX, 1.0, 0);
    addPart(lArm, getCyl(isGiant ? 0.14 : 0.09, isGiant ? 0.13 : 0.08, 0.48, 7), isPekka ? headMat : (id === 'evo_lumberjack_ghost' ? evoCloth : skinMat), 0, -0.2, 0);

    const rArm = new THREE.Group();
    rArm.position.set(armX, 1.0, 0);
    addPart(rArm, getCyl(isGiant ? 0.14 : 0.09, isGiant ? 0.13 : 0.08, 0.48, 7), isPekka ? headMat : (id === 'evo_lumberjack_ghost' ? evoCloth : skinMat), 0, -0.2, 0);

    if (id === 'royalgiant') {
        // Massive brass-banded naval cannon (Evo Royal Giant: royal-purple amethyst-banded Siege Cannon!)
        addPart(rArm, getCyl(0.25, 0.32, 1.52, 12), isEvo ? evoArmor : darkArmor, 0.08, 0.06, 0.6, Math.PI / 2, 0, 0);
        addPart(rArm, getTorus(0.27, 0.055, 8, 14), isEvo ? evoGlow : goldMat, 0.08, 0.06, 1.32);
        addPart(rArm, getTorus(0.31, 0.05, 8, 14), goldMat, 0.08, 0.06, 0.48);
        addPart(rArm, getSphere(0.09, 6, 6), isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2 }), 0.08, 0.34, 0.05, 0, 0, 0, false);
    } else if (isEGiant) {
        // Conductive iron gauntlets with crackling electric knuckles!
        addPart(lArm, getSphere(0.22, 8, 8), darkArmor, 0, -0.44, 0.08);
        addPart(rArm, getSphere(0.22, 8, 8), darkArmor, 0, -0.44, 0.08);
        addPart(lArm, getTorus(0.2, 0.04, 6, 12), getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 2.0 }), 0, -0.42, 0.08, Math.PI / 2, 0, 0, false);
        addPart(rArm, getTorus(0.2, 0.04, 6, 12), getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 2.0 }), 0, -0.42, 0.08, Math.PI / 2, 0, 0, false);
    } else if (id === 'firecracker') {
        addPart(rArm, getCyl(0.17, 0.19, 1.24, 10), isEvo ? evoArmor : getMat(0xdc2626, { tex: 'metal' }), 0.06, 0.12, 0.48, Math.PI / 2, 0, 0);
        addPart(rArm, getTorus(0.18, 0.045, 6, 12), isEvo ? evoGlow : goldMat, 0.06, 0.12, 1.06);
        addPart(rArm, getSphere(0.09, 6, 6), isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2 }), 0.06, 0.12, 1.12, 0, 0, 0, false);
    } else if (id === 'musketeer' || id === 'hunter') {
        addPart(rArm, getCyl(id === 'hunter' ? 0.11 : 0.065, 0.075, isEvo && id === 'musketeer' ? 1.48 : 1.18, 8), isEvo ? evoArmor : darkArmor, 0, -0.1, 0.56, Math.PI / 2, 0, 0);
        addPart(rArm, getTorus(id === 'hunter' ? 0.12 : 0.07, 0.03, 6, 10), isEvo ? evoGlow : goldMat, 0, -0.1, isEvo && id === 'musketeer' ? 1.26 : 1.12);
        if (isEvo && id === 'musketeer') {
            addPart(rArm, getCyl(0.055, 0.055, 0.42, 8), evoGlow, 0, 0.03, 0.58, Math.PI / 2, 0, 0, false); // Sniper Scope!
        }
        addPart(rArm, getBox(0.1, 0.15, 0.44), woodMat, 0, -0.14, 0.12);
    } else if (id === 'archers' || id === 'princess' || id === 'magicarcher') {
        const bowMat = (id === 'archers' && isEvo) ? evoGlow
            : (id === 'magicarcher' ? getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.7 })
            : (id === 'princess' ? goldMat : woodMat));
        addPart(lArm, getTorus(0.34, 0.045, 6, 14), bowMat, 0, -0.05, 0.3, 0, Math.PI / 2, 0);
        if (id === 'archers' && isEvo) {
            // Glowing amethyst Power-Shot arrow nocked in Evo Archer's bow!
            addPart(lArm, getCyl(0.035, 0.035, 0.72, 6), evoGlow, 0, -0.05, 0.46, Math.PI / 2, 0, 0, false);
        } else if (id === 'princess') {
            // Blazing flaming arrow nocked in Princess's bow!
            addPart(lArm, getCyl(0.03, 0.03, 0.65, 5), woodMat, 0, -0.05, 0.44, Math.PI / 2, 0, 0);
            addPart(lArm, getSphere(0.1, 6, 6), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.3 }), 0, -0.05, 0.78, 0, 0, 0, false);
        } else if (id === 'magicarcher') {
            // Glowing cyan magic arrow nocked!
            addPart(lArm, getCyl(0.035, 0.035, 0.78, 6), getMat(0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 2.2 }), 0, -0.05, 0.48, Math.PI / 2, 0, 0, false);
        }
        addPart(body, getCyl(0.085, 0.075, 0.48, 7), (id === 'archers' && isEvo) ? evoArmor : leatherMat, -0.16, 0.94, -0.26, 0.25, 0, 0.2);
    } else if (id === 'ewiz' || id === 'icewizard' || id === 'wizard') {
        const orbCol = (id === 'wizard' && isEvo) ? 0xe879f9 : (id === 'wizard' ? 0xf97316 : (id === 'icewizard' ? 0xbae6fd : 0x38bdf8));
        const zMat = getMat(orbCol, { emissive: orbCol, emissiveIntensity: 2.2 });
        addPart(lArm, getSphere(0.18, 8, 8), zMat, 0, -0.36, 0.26, 0, 0, 0, false);
        addPart(rArm, getSphere(0.2, 8, 8), zMat, 0, -0.36, 0.26, 0, 0, 0, false);
        if (id === 'wizard') {
            addPart(rArm, getCone(0.14, 0.34, 6), isEvo ? evoGlow : getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.0 }), 0, -0.16, 0.26, 0, 0, 0, false);
        }
    } else if (id === 'witch' || id === 'nightwitch' || isMotherWitch) {
        addPart(rArm, getCyl(0.05, 0.05, 1.48, 7), (id === 'witch' && isEvo) ? evoArmor : woodMat, 0, 0.18, 0.22);
        if (id === 'nightwitch') {
            // Iconic Night Witch glowing crescent battle-axe staff!
            addPart(rArm, getBox(0.12, 0.44, 0.46), getMat(0xa855f7, { emissive: 0x9333ea, emissiveIntensity: 1.4 }), 0, 0.86, 0.32);
        } else if (isMotherWitch) {
            // Iconic Mother Witch cursed magenta crystal & hex ring staff!
            addPart(rArm, getSphere(0.19, 8, 8), getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 2.2 }), 0, 0.94, 0.22, 0, 0, 0, false);
            addPart(rArm, getTorus(0.26, 0.04, 6, 12), goldMat, 0, 0.94, 0.22, Math.PI / 3, 0, 0, false);
        } else {
            // Witch's glowing purple orb + tiny bone skull finial (Evo Witch: larger blazing amethyst crystal orb + halo!)
            addPart(rArm, getSphere(isEvo ? 0.24 : 0.18, 8, 8), isEvo ? evoGlow : getMat(0xd946ef, { emissive: 0xc026d3, emissiveIntensity: 1.9 }), 0, 0.94, 0.22, 0, 0, 0, false);
            if (isEvo) addPart(rArm, getTorus(0.28, 0.04, 6, 12), evoGlow, 0, 0.94, 0.22, Math.PI / 3, 0, 0, false);
            addPart(rArm, getSphere(0.11, 6, 6), boneMat, 0, 0.72, 0.22);
        }
    } else if (id === 'valkyrie' || id === 'lumberjack' || id === 'evo_lumberjack_ghost' || id === 'executioner') {
        addPart(rArm, getCyl(0.055, 0.055, 1.28, 7), woodMat, 0, 0.14, 0.3, 0.5, 0, 0);
        const bladeMat = isEvo ? evoArmor : (id === 'valkyrie' ? goldMat : steelMat);
        addPart(rArm, getBox(0.12, 0.54, 0.62), bladeMat, 0, 0.62, 0.58, 0.5, 0, 0);
        if (id === 'valkyrie' || id === 'executioner') {
            // Double-headed axe blade!
            addPart(rArm, getBox(0.12, 0.54, 0.42), isEvo ? evoGlow : bladeMat, 0, 0.62, 0.18, 0.5, 0, 0);
        }
    } else if (id === 'megaknight') {
        // Huge spiked iron mace-gauntlets (Evo Mega Knight: glowing royal-purple uppercut gauntlets with amethyst spikes!)
        const mkFistMat = isEvo ? evoArmor : darkArmor;
        const mkSpikeMat = isEvo ? evoGlow : steelMat;
        for (const arm of [lArm, rArm]) {
            addPart(arm, getSphere(0.36, 10, 8), mkFistMat, 0, -0.44, 0.16);
            addPart(arm, getCone(0.09, isEvo ? 0.34 : 0.26, 5), mkSpikeMat, 0, -0.44, 0.54, Math.PI / 2, 0, 0);
            addPart(arm, getCone(0.08, isEvo ? 0.28 : 0.22, 5), mkSpikeMat, 0.28, -0.44, 0.2, 0, 0, -Math.PI / 2);
            addPart(arm, getCone(0.08, isEvo ? 0.28 : 0.22, 5), mkSpikeMat, -0.28, -0.44, 0.2, 0, 0, Math.PI / 2);
        }
    } else if (id === 'miner') {
        addPart(rArm, getCyl(0.05, 0.05, 1.12, 6), woodMat, 0, 0.08, 0.26, 0.6, 0, 0);
        addPart(rArm, getBox(0.32, 0.38, 0.08), steelMat, 0, 0.58, 0.58, 0.6, 0, 0);
    } else if (id === 'bandit') {
        addPart(rArm, getCyl(0.1, 0.065, 0.96, 7), woodMat, 0, 0.2, 0.28, 0.55, 0, 0);
        addPart(rArm, getTorus(0.1, 0.03, 6, 10), steelMat, 0, 0.54, 0.48, 0.55, 0, 0);
    } else if (!isGiant) {
        const bladeLen = id === 'pekka' ? 1.52 : (id === 'minipekka' || isEBarb ? 1.24 : 0.96);
        const swordMat = (isEvo && (id === 'knight' || id === 'barbarians' || id === 'pekka')) ? evoArmor : steelMat;
        addPart(rArm, getBox(0.11, bladeLen, 0.2), swordMat, 0, 0.28, 0.38, 0.52, 0, 0);
        addPart(rArm, getBox(0.34, 0.1, 0.2), (isEvo && (id === 'knight' || id === 'barbarians' || id === 'pekka')) ? evoGlow : goldMat, 0, -0.14, 0.12, 0.52, 0, 0);
    }

    body.add(lArm, rArm);
    root.userData.leftArm = lArm;
    root.userData.rightArm = rArm;
    const heroBoost = (id === 'pekka' || id === 'megaknight' || id === 'giant' || id === 'royalgiant' || isEGiant) ? 1.26 : (isEBarb ? 1.06 : 0.96);
    body.scale.setScalar(scale * heroBoost);
    return root;
}

// =========================================================================
// 4. REAL 3D PROJECTILES & SHOTS (Every Spell, Troop, Tower & Building Shot!)
// =========================================================================
export function buildProjectile3D(p) {
    const THREE = getTHREE();
    const g = new THREE.Group();
    const teamAccent = p.team === 'player' ? 0x60a5fa : 0xf87171;
    const teamEmissive = p.team === 'player' ? 0x2563eb : 0xdc2626;

    if (p.isArrows) {
        // Iconic 7-Arrow 3D Volley Formation!
        const shaftMat = getMat(0x92400e, { tex: 'wood' });
        const tipMat = getMat(0xe2e8f0, { metalness: 0.9, roughness: 0.2 });
        const fletchMat = getMat(teamAccent, { emissive: teamEmissive, emissiveIntensity: 0.9 });
        const offsets = [
            [0, 0, 0], [-0.55, 0.18, -0.35], [0.55, 0.18, -0.35],
            [-0.95, -0.12, -0.75], [0.95, -0.12, -0.75],
            [-0.35, 0.32, -0.8], [0.35, 0.32, -0.8]
        ];
        for (const [ox, oy, oz] of offsets) {
            addPart(g, getCyl(0.045, 0.045, 1.25, 6), shaftMat, ox, oy, oz, Math.PI / 2, 0, 0, false);
            addPart(g, getCone(0.11, 0.3, 5), tipMat, ox, oy, oz + 0.72, Math.PI / 2, 0, 0, false);
            addPart(g, getBox(0.22, 0.06, 0.28), fletchMat, ox, oy, oz - 0.56, 0, 0, 0, false);
        }
        return g;
    }

    if (p.isRocket) {
        // Huge Iconic Clash Royale Warhead Rocket + Exhaust Flame!
        const brass = getMat(0x475569, { metalness: 0.85, roughness: 0.25, tex: 'metal' });
        const redTip = getMat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.55, roughness: 0.3 });
        addPart(g, getCyl(0.36, 0.4, 1.55, 10), brass, 0, 0, 0, Math.PI / 2, 0, 0);
        addPart(g, getCone(0.4, 0.78, 10), redTip, 0, 0, 1.12, Math.PI / 2, 0, 0);
        addPart(g, getTorus(0.38, 0.06, 6, 14), getMat(0xf59e0b, { metalness: 0.85 }), 0, 0, 0.45);
        addPart(g, getBox(1.15, 0.08, 0.42), redTip, 0, 0, -0.62, 0, 0, 0, false);
        addPart(g, getBox(0.08, 1.15, 0.42), redTip, 0, 0, -0.62, 0, 0, 0, false);
        addPart(g, getCone(0.34, 1.1, 8), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 }), 0, 0, -1.25, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.kind === 'fireball') {
        // Blazing Molten Fireball + Outer Flame Aura (Evo Fireball: royal-purple amethyst meteor!)
        const isEvoFb = Boolean(p.isEvolved && !p.isRocket && !p.isArrows);
        addPart(g, getSphere(0.56, 12, 10), getMat(isEvoFb ? 0xf5d0fe : 0xfef08a, { emissive: isEvoFb ? 0xc026d3 : 0xf97316, emissiveIntensity: 2.1 }), 0, 0, 0);
        addPart(g, getSphere(0.76, 12, 10), getMat(isEvoFb ? 0xa855f7 : 0xf97316, { emissive: isEvoFb ? 0x7e22ce : 0xea580c, emissiveIntensity: 1.6, transparent: true, opacity: 0.54, depthWrite: false }), 0, 0, 0, 0, 0, 0, false);
        addPart(g, getCone(0.46, 1.25, 8), getMat(isEvoFb ? 0xd946ef : 0xef4444, { emissive: isEvoFb ? 0xa855f7 : 0xf97316, emissiveIntensity: 1.7, transparent: true, opacity: 0.68, depthWrite: false }), 0, 0, -0.78, -Math.PI / 2, 0, 0, false);
        if (isEvoFb) {
            addPart(g, getTorus(0.68, 0.08, 6, 16), getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 2.0 }), 0, 0, 0, Math.PI / 2, 0, 0, false);
        }
        return g;
    }

    if (p.kind === 'barrel') {
        // Textured Oak Goblin Barrel with Iron Hoops (Evo Barrel: glowing purple amethyst hoops & crest!)
        const hoopMat = p.isEvolved
            ? getMat(0xc026d3, { metalness: 0.78, emissive: 0x9333ea, emissiveIntensity: 0.9, tex: 'evo' })
            : getMat(0x334155, { metalness: 0.85, tex: 'metal' });
        addPart(g, getCyl(0.42, 0.42, 1.02, 12), getMat(0x854d0e, { roughness: 0.85, tex: 'wood', bumpScale: 0.07 }), 0, 0, 0, Math.PI / 2, 0, 0);
        addPart(g, getTorus(0.43, 0.055, 6, 14), hoopMat, 0, 0, -0.28);
        addPart(g, getTorus(0.43, 0.055, 6, 14), hoopMat, 0, 0, 0.28);
        addPart(g, getSphere(0.22, 8, 8), getMat(p.isDecoyBarrel ? 0xc084fc : 0x4ade80, { emissive: p.isDecoyBarrel ? 0x9333ea : 0x16a34a, emissiveIntensity: 0.55 }), 0, 0.24, 0);
        return g;
    }

    if (p.kind === 'snowball') {
        // Giant Frosty Snowball (Evo Snowball: purple crystalline ice spikes & amethyst aura!)
        addPart(g, getSphere(0.58, 12, 10), getMat(0xf0f9ff, { emissive: p.isEvolved ? 0xc084fc : 0x7dd3fc, emissiveIntensity: p.isEvolved ? 0.95 : 0.65, roughness: 0.4, tex: 'ice' }), 0, 0, 0);
        addPart(g, getSphere(0.74, 12, 10), getMat(p.isEvolved ? 0xe879f9 : 0xbae6fd, { emissive: p.isEvolved ? 0xa855f7 : 0x38bdf8, emissiveIntensity: 0.95, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0, 0, 0, 0, 0, false);
        if (p.isEvolved) {
            const spkMat = getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 1.6, tex: 'evo' });
            addPart(g, getCone(0.16, 0.42, 5), spkMat, 0, 0.62, 0, 0, 0, 0, false);
            addPart(g, getCone(0.16, 0.42, 5), spkMat, 0.52, 0.28, 0, 0, 0, -1.1, false);
            addPart(g, getCone(0.16, 0.42, 5), spkMat, -0.52, 0.28, 0, 0, 0, 1.1, false);
        }
        return g;
    }

    if (p.kind === 'boomerang') {
        // Gleaming Twin-Bladed Executioner Throwing Axe (Evo: glowing amethyst energy blades!)
        const bladeMat = p.isEvolved
            ? getMat(0xd946ef, { metalness: 0.78, roughness: 0.2, emissive: 0xa21caf, emissiveIntensity: 1.25, tex: 'evo' })
            : getMat(0xe2e8f0, { metalness: 0.92, roughness: 0.16, tex: 'metal' });
        addPart(g, getBox(1.08, 0.08, 0.36), bladeMat, 0, 0, 0);
        addPart(g, getCone(0.22, 0.36, 4), bladeMat, -0.58, 0, 0, 0, 0, Math.PI / 2, false);
        addPart(g, getCone(0.22, 0.36, 4), bladeMat, 0.58, 0, 0, 0, 0, -Math.PI / 2, false);
        addPart(g, getCyl(0.08, 0.08, 0.55, 8), getMat(0x78350f, { tex: 'wood' }), 0, 0, 0, Math.PI / 2, 0, 0);
        return g;
    }

    if (p.kind === 'pierce_arrow') {
        // Magic Archer Glowing Cyan Energy Arrow!
        const cyanGlow = getMat(0x67e8f9, { emissive: 0x06b6d4, emissiveIntensity: 2.1 });
        addPart(g, getCyl(0.055, 0.045, 1.55, 6), cyanGlow, 0, 0, 0, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.16, 0.42, 5), getMat(0xffffff, { emissive: 0x22d3ee, emissiveIntensity: 2.3 }), 0, 0, 0.9, Math.PI / 2, 0, 0, false);
        addPart(g, getTorus(0.18, 0.035, 6, 12), cyanGlow, 0, 0, -0.4, 0, 0, 0, false);
        return g;
    }

    if (p.kind === 'fc_spark') {
        // Firecracker Glowing Crimson/Pink Shrapnel Spark!
        const spMat = getMat(0xfda4af, { emissive: 0xf43f5e, emissiveIntensity: 2.2 });
        addPart(g, getSphere(0.18, 8, 6), spMat, 0, 0, 0, 0, 0, 0, false);
        addPart(g, getCone(0.12, 0.55, 6), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.0, transparent: true, opacity: 0.85, depthWrite: false }), 0, 0, -0.32, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.kind === 'hunter_pellet') {
        // Hunter Glowing Blunderbuss Lead Buckshot + Fiery Tracer!
        addPart(g, getSphere(0.13, 7, 6), getMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.9 }), 0, 0, 0, 0, 0, 0, false);
        addPart(g, getCone(0.09, 0.44, 6), getMat(0xfb923c, { emissive: 0xea580c, emissiveIntensity: 1.6, transparent: true, opacity: 0.78, depthWrite: false }), 0, 0, -0.26, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.style === 'princess') {
        // Princess Iconic 3-Arrow Flaming Volley!
        const shaftMat = getMat(0x78350f, { tex: 'wood' });
        const fireMat = getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2 });
        for (const [ox, oz] of [[0, 0], [-0.32, -0.22], [0.32, -0.22]]) {
            addPart(g, getCyl(0.04, 0.04, 1.05, 6), shaftMat, ox, 0, oz, Math.PI / 2, 0, 0, false);
            addPart(g, getSphere(0.13, 7, 6), fireMat, ox, 0, oz + 0.56, 0, 0, 0, false);
            addPart(g, getCone(0.12, 0.34, 6), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.8, transparent: true, opacity: 0.8, depthWrite: false }), ox, 0, oz + 0.36, -Math.PI / 2, 0, 0, false);
        }
        return g;
    }

    if (p.style === 'firecracker') {
        // Firecracker Iconic Red & Gold Mini-Firework Rocket!
        const redBody = getMat(0xe11d48, { emissive: 0xbe123c, emissiveIntensity: 0.6, roughness: 0.3 });
        addPart(g, getCyl(0.14, 0.14, 0.72, 8), redBody, 0, 0, 0, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.17, 0.34, 8), getMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.9 }), 0, 0, 0.52, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.15, 0.65, 7), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.2, transparent: true, opacity: 0.9, depthWrite: false }), 0, 0, -0.62, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.style === 'fireorb') {
        // Wizard / Baby Dragon Blazing Fire Orb + Trailing Flame Cone!
        addPart(g, getSphere(0.28, 10, 8), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.1 }), 0, 0, 0, 0, 0, 0, false);
        addPart(g, getSphere(0.4, 10, 8), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.5, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0, 0, 0, 0, 0, false);
        addPart(g, getCone(0.26, 0.78, 7), getMat(0xef4444, { emissive: 0xf97316, emissiveIntensity: 1.7, transparent: true, opacity: 0.72, depthWrite: false }), 0, 0, -0.48, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.style === 'iceshard') {
        // Ice Wizard Faceted Crystalline 3D Icicle Spear!
        const iceGlow = getMat(0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 1.7, roughness: 0.12, tex: 'ice' });
        addPart(g, getCone(0.18, 0.78, 5), iceGlow, 0, 0, 0.36, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.18, 0.56, 5), iceGlow, 0, 0, -0.3, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.style === 'lightning') {
        // Electro Wizard / Tesla Crackling Electric Plasma Bolt!
        const eCore = getMat(0xffffff, { emissive: 0x7dd3fc, emissiveIntensity: 2.4 });
        const eRing = getMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 2.0, transparent: true, opacity: 0.85, depthWrite: false });
        addPart(g, getCyl(0.08, 0.08, 1.15, 6), eCore, 0, 0, 0, Math.PI / 2, 0, 0, false);
        addPart(g, getTorus(0.2, 0.04, 6, 12), eRing, 0, 0, 0.22, 0, 0, 0, false);
        addPart(g, getTorus(0.16, 0.035, 6, 12), eRing, 0, 0, -0.25, 0, 0, 0, false);
        return g;
    }

    if (p.style === 'magicorb') {
        // Witch Swirling Purple/Magenta Arcane Orb + Orbiting Rune Ring!
        addPart(g, getSphere(0.26, 10, 8), getMat(0xf0abfc, { emissive: 0xd946ef, emissiveIntensity: 2.0 }), 0, 0, 0, 0, 0, 0, false);
        addPart(g, getTorus(0.36, 0.045, 6, 14), getMat(0xc084fc, { emissive: 0xa855f7, emissiveIntensity: 1.8, transparent: true, opacity: 0.85, depthWrite: false }), 0, 0, 0, Math.PI / 3, 0, 0, false);
        return g;
    }

    if (p.style === 'sparky') {
        // Massive Supercharged Sparky Electric Plasma Sphere + Twin Crossed Energy Rings!
        const spCore = getMat(0xffffff, { emissive: 0x38bdf8, emissiveIntensity: 2.4 });
        const spAura = getMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 1.9, transparent: true, opacity: 0.58, depthWrite: false });
        addPart(g, getSphere(0.46, 12, 10), spCore, 0, 0, 0, 0, 0, 0, false);
        addPart(g, getSphere(0.66, 12, 10), spAura, 0, 0, 0, 0, 0, 0, false);
        addPart(g, getTorus(0.72, 0.06, 6, 16), spCore, 0, 0, 0, Math.PI / 3, 0, 0, false);
        addPart(g, getTorus(0.72, 0.06, 6, 16), spCore, 0, 0, 0, -Math.PI / 3, Math.PI / 2, 0, false);
        return g;
    }

    if (p.style === 'bullet') {
        // Musketeer Gleaming Brass Rifle Slug + Golden Muzzle Streak!
        addPart(g, getCyl(0.08, 0.09, 0.42, 8), getMat(0xfde047, { metalness: 0.9, roughness: 0.18, emissive: 0xeab308, emissiveIntensity: 0.9 }), 0, 0, 0.1, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.11, 0.68, 7), getMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.8, transparent: true, opacity: 0.78, depthWrite: false }), 0, 0, -0.38, -Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.style === 'xbow_bolt') {
        // Sleek Steel & Gold X-Bow Bolt!
        addPart(g, getCyl(0.045, 0.045, 0.95, 6), getMat(0xf59e0b, { metalness: 0.85, emissive: 0xd97706, emissiveIntensity: 0.7 }), 0, 0, 0, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.095, 0.26, 5), getMat(0xf8fafc, { metalness: 0.95 }), 0, 0, 0.56, Math.PI / 2, 0, 0, false);
        return g;
    }

    if (p.style === 'bola') {
        const bMat = getMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.7 });
        addPart(g, getSphere(0.17, 8, 8), bMat, -0.34, 0, 0, 0, 0, 0, false);
        addPart(g, getSphere(0.17, 8, 8), bMat, 0.34, 0, 0, 0, 0, 0, false);
        addPart(g, getCyl(0.04, 0.04, 0.68, 6), bMat, 0, 0, 0, 0, 0, Math.PI / 2, false);
        return g;
    }

    if (p.style === 'mortar_shell' || p.style === 'bomb') {
        // Heavy Iron Bomb/Mortar Shell with Brass Collar & Blazing Fuse Spark!
        addPart(g, getSphere(0.38, 12, 10), getMat(0x1e293b, { metalness: 0.85, roughness: 0.28, tex: 'metal' }), 0, 0, 0);
        addPart(g, getCyl(0.12, 0.14, 0.16, 8), getMat(0xf59e0b, { metalness: 0.85 }), 0, 0.38, 0);
        addPart(g, getSphere(0.14, 7, 7), getMat(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 2.3 }), 0, 0.52, 0, 0, 0, 0, false);
        return g;
    }

    if (p.style === 'arrow' || p.style === 'spear' || p.style === 'dart') {
        // Detailed 3D Arrow / Spear / Dart with Wooden Shaft, Steel Tip & Feathered Fletching!
        const shaftCol = p.style === 'dart' ? 0x65a30d : 0x92400e;
        const fletchCol = p.style === 'dart' ? 0xfacc15 : teamAccent;
        const len = p.style === 'spear' ? 1.32 : (p.style === 'dart' ? 0.88 : 1.05);
        addPart(g, getCyl(0.045, 0.045, len, 6), getMat(shaftCol, { tex: 'wood' }), 0, 0, 0, Math.PI / 2, 0, 0, false);
        addPart(g, getCone(0.1, 0.28, 5), getMat(0xe2e8f0, { metalness: 0.92, roughness: 0.18 }), 0, 0, len * 0.56, Math.PI / 2, 0, 0, false);
        addPart(g, getBox(0.22, 0.06, 0.26), getMat(fletchCol, { emissive: fletchCol, emissiveIntensity: 0.6 }), 0, 0, -len * 0.45, 0, 0, 0, false);
        return g;
    }

    if (p.kind === 'evo_cannon_bomb' || p.style === 'evo_cannon_bomb') {
        // Evo Cannon Barrage Bomb: heavy purple-amethyst iron bomb with glowing magenta band & vertical sky-fall streak!
        addPart(g, getSphere(0.42, 12, 10), getMat(0x2e1065, { metalness: 0.72, roughness: 0.22, tex: 'evo' }), 0, 0, 0);
        addPart(g, getTorus(0.41, 0.08, 8, 16), getMat(0xe879f9, { emissive: 0xc026d3, emissiveIntensity: 1.9, roughness: 0.12 }), 0, 0, 0, Math.PI / 2, 0, 0, false);
        addPart(g, getCyl(0.14, 0.16, 0.18, 8), getMat(0x6b21a8, { metalness: 0.8, roughness: 0.25 }), 0, 0.44, 0, 0, 0, 0, false);
        // Glowing vertical meteor trail pointing upward (+Y) as the bomb plummets straight down from the sky!
        addPart(g, getCone(0.32, 2.6, 8), getMat(0xd946ef, { emissive: 0xc026d3, emissiveIntensity: 2.2, transparent: true, opacity: 0.65, depthWrite: false }), 0, 1.55, 0, 0, 0, 0, false);
        addPart(g, getCone(0.16, 1.8, 8), getMat(0xf5d0fe, { emissive: 0xf0abfc, emissiveIntensity: 2.6, transparent: true, opacity: 0.85, depthWrite: false }), 0, 1.15, 0, 0, 0, 0, false);
        return g;
    }

    if (p.style === 'cannonball' || p.style === 'orb') {
        // Cast-Iron 3D Cannonball (King Tower, Cannon, Royal Giant) + Glowing Ember Trail Cone!
        addPart(g, getSphere(0.29, 10, 8), getMat(0x1e293b, { metalness: 0.88, roughness: 0.25, tex: 'metal' }), 0, 0, 0);
        addPart(g, getCone(0.18, 0.55, 7), getMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.4, transparent: true, opacity: 0.55, depthWrite: false }), 0, 0, -0.4, -Math.PI / 2, 0, 0, false);
        return g;
    }

    // Fallback Glowing Elemental Orb
    const col = parseHexColor(p.color, 0xfbbf24);
    addPart(g, getSphere(0.26, 10, 8), getMat(col, {
        emissive: col,
        emissiveIntensity: 1.7,
        roughness: 0.2
    }), 0, 0, 0, 0, 0, 0, false);
    return g;
}
