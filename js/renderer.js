import { GRID_W, GRID_H, RIVER_Y, BRIDGE_LEFT_X, BRIDGE_RIGHT_X, EVO_DEFS, getEvoCannonBarragePoints } from './cards.js';
import { ARENA_THEMES, getArenaForTrophies } from './renderer-3d.js';

export function attachRendererMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
    render() {
        const ctx = this.ctx;
        const nowMs = performance.now();
        const nowSec = nowMs / 1000;
        const rect = this.wrapper.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        if (
            rect.width > 0 && rect.height > 0 &&
            (Math.abs(this.canvas.width - Math.round(rect.width * dpr)) > 2 ||
             Math.abs(this.canvas.height - Math.round(rect.height * dpr)) > 2)
        ) {
            this.resize();
        }
        const ts = this.tileSize;

        // Clear the entire backing buffer (immune to mobile viewport/DPR rounding drift)
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.restore();

        // Real 3D WebGL Mode (Three.js) + Pixel-Perfect Projected 2D HUD Overlay!
        if (this.use3D && this.ensure3DRenderer() && this.renderer3d && this.renderer3d.ready) {
            this.renderer3d.render(this);
            this.render3DHudOverlay(ctx, rect);
            return;
        }

        ctx.save();
        ctx.translate(this.offsetX, this.offsetY);

        const arenaW = GRID_W * ts;
        const arenaH = GRID_H * ts;
        const arenaInfo = getArenaForTrophies(this.trophies || 0);
        const theme = arenaInfo.theme || ARENA_THEMES[1];

        // 1. Themed Arena Checkerboard Floor
        for (let r = 0; r < GRID_H; r++) {
            for (let c = 0; c < GRID_W; c++) {
                ctx.fillStyle = (r + c) % 2 === 0 ? theme.grassA : theme.grassB;
                ctx.fillRect(c * ts, r * ts, ts + 0.5, ts + 0.5);
            }
        }

        // Stone Arena Border & Lane Paths
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, arenaW - 2, arenaH - 2);

        ctx.fillStyle = theme.pathColor;
        ctx.globalAlpha = 0.42;
        ctx.fillRect((BRIDGE_LEFT_X - 0.85) * ts, 5.5 * ts, 1.7 * ts, 21 * ts);
        ctx.fillRect((BRIDGE_RIGHT_X - 0.85) * ts, 5.5 * ts, 1.7 * ts, 21 * ts);
        ctx.globalAlpha = 1;

        // 2. Animated Themed River / Lava / Arcane Moat & Bridges
        const riverTop = (RIVER_Y - 1.0) * ts;
        const riverH = 2.0 * ts;
        const riverGrad = ctx.createLinearGradient(0, riverTop, 0, riverTop + riverH);
        riverGrad.addColorStop(0, theme.river2d[0]);
        riverGrad.addColorStop(0.5, theme.river2d[1]);
        riverGrad.addColorStop(1, theme.river2d[2]);
        ctx.fillStyle = riverGrad;
        ctx.fillRect(0, riverTop, arenaW, riverH);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.lineWidth = 1.5;
        for (let wx = 0; wx < arenaW; wx += ts * 2.2) {
            const shift = ((nowSec * 24 + wx) % arenaW);
            ctx.beginPath();
            ctx.moveTo(shift, RIVER_Y * ts - 4);
            ctx.lineTo(shift + ts * 0.9, RIVER_Y * ts - 4);
            ctx.stroke();
        }

        const drawBridge = (bx) => {
            const left = (bx - 1.25) * ts;
            const w = 2.5 * ts;
            const top = (RIVER_Y - 1.2) * ts;
            const h = 2.4 * ts;
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(left + 3, top + 4, w, h);
            ctx.fillStyle = theme.bridge2d;
            ctx.fillRect(left, top, w, h);
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = 2;
            ctx.strokeRect(left, top, w, h);
            for (let py = top + 5; py < top + h; py += 7) {
                ctx.beginPath();
                ctx.moveTo(left, py);
                ctx.lineTo(left + w, py);
                ctx.stroke();
            }
            ctx.fillStyle = '#b45309';
            ctx.fillRect(left - 3, top, 5, h);
            ctx.fillRect(left + w - 2, top, 5, h);
        };
        drawBridge(BRIDGE_LEFT_X);
        drawBridge(BRIDGE_RIGHT_X);

        // 3. Deploy Zone Preview when a Card is Selected
        if (this.selectedCardIndex !== null && this.playerHand[this.selectedCardIndex]) {
            const card = this.playerHand[this.selectedCardIndex];
            const isAnywhere = card.type === 'spell' || card.type === 'spell_zap' || card.type === 'spell_barrel' || card.type === 'spell_poison' || card.type === 'spell_graveyard' || card.canDeployAnywhere;
            if (!isAnywhere) {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
                const eLeftDown = this.towers.find(t => t.id === 'e_left').destroyed;
                const eRightDown = this.towers.find(t => t.id === 'e_right').destroyed;
                if (!eLeftDown) ctx.fillRect(0, 0, arenaW / 2, (RIVER_Y + 1.0) * ts);
                else ctx.fillRect(0, 0, arenaW / 2, 11 * ts);
                if (!eRightDown) ctx.fillRect(arenaW / 2, 0, arenaW / 2, (RIVER_Y + 1.0) * ts);
                else ctx.fillRect(arenaW / 2, 0, arenaW / 2, 11 * ts);
            }

            if (this.pointerGrid && this.pointerGrid.gy >= 0 && this.pointerGrid.gy <= GRID_H - 0.05) {
                const { gx, gy } = this.pointerGrid;
                const valid = this.isValidDeployZone('player', gx, gy, card);
                ctx.save();
                if (card.type === 'spell_log') {
                    const logW = (card.width || 3.9) * ts;
                    const logLen = (card.rollDistance || 10.1) * ts;
                    const left = gx * ts - logW / 2;
                    const top = gy * ts - logLen;
                    ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.22)' : 'rgba(239, 68, 68, 0.28)';
                    ctx.strokeStyle = valid ? '#38bdf8' : '#ef4444';
                    ctx.lineWidth = 2.5;
                    ctx.fillRect(left, top, logW, logLen);
                    ctx.strokeRect(left, top, logW, logLen);
                    // Forward rolling chevrons along The Log's path
                    ctx.strokeStyle = valid ? 'rgba(224, 242, 254, 0.9)' : 'rgba(254, 202, 202, 0.9)';
                    ctx.lineWidth = 2.2;
                    for (let k = 1; k <= 3; k++) {
                        const cy = gy * ts - logLen * (k * 0.25);
                        ctx.beginPath();
                        ctx.moveTo(gx * ts - logW * 0.24, cy + ts * 0.4);
                        ctx.lineTo(gx * ts, cy - ts * 0.35);
                        ctx.lineTo(gx * ts + logW * 0.24, cy + ts * 0.4);
                        ctx.stroke();
                    }
                    // Starting log placement bar
                    ctx.fillStyle = valid ? 'rgba(255, 255, 255, 0.7)' : 'rgba(239, 68, 68, 0.75)';
                    ctx.fillRect(left + 4, gy * ts - 4, logW - 8, 6);
                } else {
                    const previewRad = (card.range && card.range > 1.8)
                        ? card.range
                        : (card.radius || card.splash || 1.1);
                    const rad = previewRad * ts;
                    ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.18)' : 'rgba(239, 68, 68, 0.26)';
                    ctx.strokeStyle = valid ? '#38bdf8' : '#ef4444';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.arc(gx * ts, gy * ts, rad, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    // Inner blind-spot ring for Mortar!
                    if (card.minRange) {
                        ctx.setLineDash([5, 4]);
                        ctx.strokeStyle = '#fbbf24';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(gx * ts, gy * ts, card.minRange * ts, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }

                    // Placement footprint indicator at cursor center
                    ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.55)' : 'rgba(239, 68, 68, 0.65)';
                    ctx.beginPath();
                    ctx.arc(gx * ts, gy * ts, (card.radius || 0.65) * ts, 0, Math.PI * 2);
                    ctx.fill();

                    // Evo Cannon Barrage: preview all 9 purple bomb landing zones while aiming!
                    const evoSt = typeof this.getEvoCycleState === 'function' ? this.getEvoCycleState('player', card.id) : null;
                    if (card.id === 'cannon' && evoSt && evoSt.ready) {
                        const bRad = ((EVO_DEFS.cannon && EVO_DEFS.cannon.barrageRadius) || 2.0) * ts;
                        const pts = getEvoCannonBarragePoints('player', gx, gy);
                        for (const pt of pts) {
                            const bx = pt.gx * ts;
                            const by = pt.gy * ts;
                            ctx.fillStyle = valid ? 'rgba(192, 38, 211, 0.22)' : 'rgba(239, 68, 68, 0.16)';
                            ctx.strokeStyle = valid ? '#e879f9' : '#fca5a5';
                            ctx.lineWidth = 2;
                            ctx.beginPath();
                            ctx.arc(bx, by, bRad, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.stroke();
                            // Inner bullseye dot + crosshair
                            ctx.fillStyle = valid ? 'rgba(240, 171, 252, 0.85)' : 'rgba(252, 165, 165, 0.65)';
                            ctx.beginPath();
                            ctx.arc(bx, by, 4, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                }
                ctx.restore();
            }
        }

        // 3a. Pending Spell Spawn-Time Indicators & Deploy Clocks (2D)
        if (Array.isArray(this.pendingSpells) && this.pendingSpells.length > 0) {
            for (const ps of this.pendingSpells) {
                const isPlayer = ps.team === 'player';
                const strokeCol = isPlayer ? '#38bdf8' : '#f87171';
                const fillCol = isPlayer ? 'rgba(56, 189, 248, 0.18)' : 'rgba(248, 113, 113, 0.20)';
                ctx.save();
                if (ps.card.type === 'spell_log') {
                    const logW = (ps.card.width || 3.9) * ts;
                    const logLen = (ps.card.rollDistance || 10.1) * ts;
                    const dir = isPlayer ? -1 : 1;
                    const top = dir < 0 ? ps.gy * ts - logLen : ps.gy * ts;
                    ctx.fillStyle = fillCol;
                    ctx.strokeStyle = strokeCol;
                    ctx.lineWidth = 2.2;
                    ctx.setLineDash([5, 4]);
                    ctx.fillRect(ps.gx * ts - logW / 2, top, logW, logLen);
                    ctx.strokeRect(ps.gx * ts - logW / 2, top, logW, logLen);
                    ctx.setLineDash([]);
                } else {
                    const rad = (ps.card.radius || 2.5) * ts;
                    ctx.fillStyle = fillCol;
                    ctx.strokeStyle = strokeCol;
                    ctx.lineWidth = 2.2;
                    ctx.setLineDash([5, 4]);
                    ctx.beginPath();
                    ctx.arc(ps.gx * ts, ps.gy * ts, rad, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
                ctx.restore();
                this.drawDeployClock(ctx, ps.gx * ts, ps.gy * ts, 14, ps.timer, ps.maxTimer || 0.5);
                if (ps.card.icon) {
                    ctx.save();
                    ctx.font = '14px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(ps.card.icon, ps.gx * ts, ps.gy * ts - 18);
                    ctx.restore();
                }
            }
        }

        // 3b. Show Firing Range Ring when tapping/selecting a placed Building on the Arena (X-Bow, Mortar, Inferno, Cannon, Tesla)
        if (this.selectedArenaBuilding && this.selectedArenaBuilding.hp > 0 && this.units.includes(this.selectedArenaBuilding)) {
            const sb = this.selectedArenaBuilding;
            const bx = sb.gx * ts;
            const by = sb.gy * ts;
            const br = sb.def.range * ts;
            ctx.save();
            ctx.fillStyle = sb.team === 'player' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(248, 113, 113, 0.14)';
            ctx.strokeStyle = sb.team === 'player' ? '#38bdf8' : '#f87171';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (sb.def.minRange) {
                ctx.setLineDash([5, 4]);
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(bx, by, sb.def.minRange * ts, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
            }
            ctx.restore();
        }

        // 4. Spell Zones (Rage, Poison, Graveyard)
        for (const rz of this.rageZones) {
            const rx = rz.gx * ts;
            const ry = rz.gy * ts;
            const rr = rz.radius * ts;
            ctx.fillStyle = 'rgba(192, 38, 211, 0.34)';
            ctx.strokeStyle = 'rgba(244, 114, 182, 0.9)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(rx, ry, rr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        for (const pz of this.poisonZones) {
            const px = pz.gx * ts;
            const py = pz.gy * ts;
            const pr = pz.radius * ts;
            ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        // Evo Firecracker burning purple Spark Zones
        for (const sz of (this.evoSparkZones || [])) {
            const sx = sz.gx * ts;
            const sy = sz.gy * ts;
            const sr = sz.radius * ts;
            const fade = Math.min(1, (sz.timer || 1) / 0.5);
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.fillStyle = 'rgba(217, 70, 239, 0.30)';
            ctx.strokeStyle = '#f0abfc';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // Evo Snowball rolling avalanche
        for (const sb of (this.evoSnowballs || [])) {
            const sx = sb.gx * ts;
            const sy = sb.gy * ts;
            ctx.save();
            ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
            ctx.strokeStyle = '#d946ef';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(sx, sy, ts * 0.95, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // Evo Ice Spirit Frost Marks
        for (const ib of (this.evoIceBlasts || [])) {
            const ix = ib.gx * ts;
            const iy = ib.gy * ts;
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.strokeStyle = '#f0abfc';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(ix, iy, ib.radius * ts * 0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        for (const gyz of this.graveyards) {
            const gzx = gyz.gx * ts;
            const gzy = gyz.gy * ts;
            const gr = gyz.radius * ts;
            ctx.fillStyle = 'rgba(88, 28, 135, 0.24)';
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)';
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(gzx, gzy, gr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);

            // Small Tombstone Markers inside the Graveyard ring
            ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
            for (let tIdx = 0; tIdx < 5; tIdx++) {
                const tAng = (tIdx / 5) * Math.PI * 2 + 0.4;
                const tx = gzx + Math.cos(tAng) * (gr * 0.62);
                const ty = gzy + Math.sin(tAng) * (gr * 0.62);
                ctx.fillRect(tx - 3, ty - 5, 6, 8);
            }
        }

        // 4b. Freeze Spell Ice Zones
        for (const fz of (this.freezeZones || [])) {
            const fx = fz.gx * ts;
            const fy = fz.gy * ts;
            const fr = fz.radius * ts;
            const fade = Math.min(1, fz.timer / 0.6);
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(fx, fy, fr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Frost crystal star lines
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
            ctx.lineWidth = 1.5;
            for (let cIdx = 0; cIdx < 6; cIdx++) {
                const a = (cIdx / 6) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(fx, fy);
                ctx.lineTo(fx + Math.cos(a) * fr * 0.72, fy + Math.sin(a) * fr * 0.72);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 4c. Tornado Swirling Vortex Zones
        for (const tz of (this.tornadoZones || [])) {
            const tx = tz.gx * ts;
            const ty = tz.gy * ts;
            const tr = tz.radius * ts;
            const spin = tz.spin || 0;
            ctx.save();
            ctx.fillStyle = 'rgba(45, 212, 191, 0.16)';
            ctx.strokeStyle = 'rgba(94, 234, 212, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(tx, ty, tr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            for (let ring = 1; ring <= 3; ring++) {
                const rr = tr * (ring / 3.4);
                ctx.strokeStyle = ring === 1 ? '#ccfbf1' : 'rgba(94, 234, 212, 0.75)';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.arc(tx, ty, rr, spin + ring * 1.4, spin + ring * 1.4 + Math.PI * 1.15);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 5. Rolling Logs
        for (const lg of this.logs) {
            const lx = lg.gx * ts;
            const ly = lg.gy * ts;
            const lw = lg.width * ts;
            const lh = 0.72 * ts;
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.beginPath();
            ctx.roundRect(lx - lw / 2 + 2, ly - lh / 2 + 4, lw, lh, 6);
            ctx.fill();

            const logGrad = ctx.createLinearGradient(0, ly - lh / 2, 0, ly + lh / 2);
            logGrad.addColorStop(0, '#b45309');
            logGrad.addColorStop(0.5, '#78350f');
            logGrad.addColorStop(1, '#451a03');
            ctx.fillStyle = logGrad;
            ctx.beginPath();
            ctx.roundRect(lx - lw / 2, ly - lh / 2, lw, lh, 6);
            ctx.fill();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        // 6. 3D King & Princess Towers
        for (const t of this.towers) {
            const tx = t.gx * ts;
            const ty = t.gy * ts;
            const tr = t.radius * ts;
            const isKing = t.kind === 'king';
            const wallH = isKing ? tr * 0.95 : tr * 0.78;
            const teamLight = t.team === 'player' ? '#60a5fa' : '#f87171';
            const teamMid = t.team === 'player' ? '#2563eb' : '#dc2626';
            const teamDark = t.team === 'player' ? '#1e3a8a' : '#7f1d1d';

            // Ground Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.beginPath();
            ctx.roundRect(tx - tr + 3, ty - tr * 0.55 + 5, tr * 2, tr * 1.45, 10);
            ctx.fill();

            if (t.destroyed) {
                // Stone Rubble Ruins
                ctx.fillStyle = '#475569';
                ctx.beginPath();
                ctx.roundRect(tx - tr * 0.92, ty - tr * 0.65, tr * 1.84, tr * 1.3, 8);
                ctx.fill();
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = '#1e293b';
                ctx.beginPath();
                ctx.arc(tx - tr * 0.3, ty - tr * 0.1, tr * 0.25, 0, Math.PI * 2);
                ctx.arc(tx + tr * 0.35, ty + tr * 0.15, tr * 0.28, 0, Math.PI * 2);
                ctx.fill();
                continue;
            }

            // 3D Stone Base & Front Wall
            const wallGrad = ctx.createLinearGradient(tx - tr, ty, tx + tr, ty);
            wallGrad.addColorStop(0, '#64748b');
            wallGrad.addColorStop(0.5, '#cbd5e1');
            wallGrad.addColorStop(1, '#475569');
            ctx.fillStyle = wallGrad;
            ctx.beginPath();
            ctx.roundRect(tx - tr, ty - tr * 0.65, tr * 2, tr * 1.35 + wallH * 0.25, 9);
            ctx.fill();
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2.2;
            ctx.stroke();

            // Team Colored Roof Deck
            const roofGrad = ctx.createLinearGradient(tx, ty - tr * 0.85, tx, ty + tr * 0.35);
            roofGrad.addColorStop(0, teamLight);
            roofGrad.addColorStop(0.6, teamMid);
            roofGrad.addColorStop(1, teamDark);
            ctx.fillStyle = roofGrad;
            ctx.beginPath();
            ctx.roundRect(tx - tr * 0.92, ty - tr * 0.82, tr * 1.84, tr * 1.15, 8);
            ctx.fill();
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Hanging Team Banner on Front Wall
            ctx.fillStyle = teamMid;
            ctx.beginPath();
            ctx.moveTo(tx - tr * 0.36, ty + tr * 0.22);
            ctx.lineTo(tx + tr * 0.36, ty + tr * 0.22);
            ctx.lineTo(tx + tr * 0.36, ty + tr * 0.75);
            ctx.lineTo(tx, ty + tr * 0.92);
            ctx.lineTo(tx - tr * 0.36, ty + tr * 0.75);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // King or Princess Character on Tower Roof
            if (isKing) {
                this.draw3DCrown(ctx, tx, ty - tr * 0.25, tr * 0.62, t.active, t.team);
            } else {
                this.draw3DCrossbow(ctx, tx, ty - tr * 0.25, tr * 0.6, t.team);
            }

            // Visible Ice-Blue Frost Tint on Tower if slowed by Ice Wizard
            if (t.slowTimer > 0) {
                ctx.fillStyle = 'rgba(125, 211, 252, 0.38)';
                ctx.beginPath();
                ctx.roundRect(tx - tr, ty - tr * 0.85, tr * 2, tr * 1.65, 10);
                ctx.fill();
            }

            // Tower Health Bar + Exact HP Number (placed below Enemy King Tower so the top timer never covers it!)
            const barW = tr * 2.15;
            const barY = (t.id === 'e_king') ? (ty + tr * 1.05) : (ty - tr * 1.28);
            this.drawHealthBar(tx, barY, barW, 6, t.hp, t.maxHp, t.team, true);
        }

        // 8. Rolling Bowler Boulders
        for (const bd of this.boulders) {
            const bx = bd.gx * ts;
            const by = bd.gy * ts;
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.ellipse(bx + 2, by + ts * 0.42, ts * 0.65, ts * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
            this.draw3DSphere(ctx, bx, by, ts * 0.62, '#cbd5e1', '#64748b', '#1e293b', '#0f172a');
        }

        // 9. Ground Units & Buildings (Sorted by Y for proper 3D overlap)
        const sortedUnits = [...this.units].sort((a, b) => {
            if (a.def.flying !== b.def.flying) return a.def.flying ? 1 : -1;
            return a.gy - b.gy;
        });

        for (const u of sortedUnits) {
            const cx = u.gx * ts;
            const cy = u.gy * ts;
            const r = u.def.radius * ts;
            const flyOffset = u.def.flying ? ts * 1.15 : 0;
            const jumpOffset = u.isJumping ? Math.sin(u.jumpProgress * Math.PI) * ts * 2.7 : 0;
            const drawY = cy - flyOffset - jumpOffset;

            // Ground Shadow
            ctx.fillStyle = (u.def.flying || u.isJumping) ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(cx + 1, cy + r * 0.45, r * ((u.def.flying || u.isJumping) ? 0.85 : 1.05), r * 0.46, 0, 0, Math.PI * 2);
            ctx.fill();

            // Electro Giant visible electric Zap-Reflect field around him!
            if (u.def.reflectZapDmg > 0 && u.deployTimer <= 0) {
                const fieldR = (u.def.reflectRadius || 2.8) * ts;
                const pulse = 0.85 + Math.sin(nowSec * 9) * 0.15;
                ctx.save();
                ctx.fillStyle = `rgba(56, 189, 248, ${(0.12 * pulse).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(cx, cy, fieldR, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = `rgba(125, 211, 252, ${(0.78 * pulse).toFixed(3)})`;
                ctx.lineWidth = 2.2;
                ctx.setLineDash([7, 5]);
                ctx.lineDashOffset = -nowSec * 28;
                ctx.beginPath();
                ctx.arc(cx, cy, fieldR, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            if (u.def.type === 'building') {
                this.draw3DBuilding(ctx, u, cx, drawY, r, nowSec);
            } else {
                if (u.cloakTimer > 0) {
                    ctx.save();
                    ctx.globalAlpha = 0.25;
                    this.draw3DUnitModel(ctx, u, cx, drawY, r, nowSec);
                    ctx.restore();
                    ctx.save();
                    ctx.strokeStyle = '#34d399';
                    ctx.lineWidth = 2.2;
                    ctx.setLineDash([4, 3]);
                    ctx.beginPath();
                    ctx.arc(cx, drawY, r * 1.25, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                } else if (u.evoGhostFading) {
                    const fadeMax = u.evoGhostFadeMax || 0.55;
                    const fadeProg = 1 - Math.max(0, Math.min(1, (u.evoGhostFadeTimer || 0) / fadeMax));
                    ctx.save();
                    ctx.globalAlpha = Math.max(0.05, (1 - fadeProg) * 0.85);
                    this.draw3DUnitModel(ctx, u, cx, drawY - fadeProg * ts * 0.9, r * (1 - fadeProg * 0.25), nowSec);
                    ctx.restore();
                } else if (u.isEvoGhostSkeleton) {
                    if (u.team !== 'enemy') {
                        ctx.save();
                        ctx.globalAlpha = 0.48;
                        this.draw3DUnitModel(ctx, u, cx, drawY, r, nowSec);
                        ctx.restore();
                        ctx.save();
                        ctx.strokeStyle = '#c084fc';
                        ctx.lineWidth = 1.8;
                        ctx.setLineDash([3, 3]);
                        ctx.beginPath();
                        ctx.arc(cx, drawY, r * 1.15, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.restore();
                    }
                } else {
                    this.draw3DUnitModel(ctx, u, cx, drawY, r, nowSec);
                }
            }

            // Visible Ice-Blue Frost Tint when slowed by Ice Wizard!
            if (u.slowTimer > 0) {
                ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
                ctx.beginPath();
                ctx.arc(cx, drawY - r * 0.15, r * 1.08, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#bae6fd';
                ctx.lineWidth = 1.6;
                ctx.stroke();
            }

            // Stunned Electric Ring
            if (u.stunTimer > 0) {
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.arc(cx, drawY - r * 0.7, r * 0.65, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Deploy Clock Indicator
            if (u.deployTimer > 0) {
                this.drawDeployClock(ctx, cx, drawY - r * 0.25, r, u.deployTimer, u.maxDeployTimer || 1.0);
            }

            // Unit Health & Shield Bars
            if (u.hp < u.maxHp || (u.shieldHp && u.shieldHp > 0) || u.def.type === 'building') {
                const barW = Math.max(24, r * 2.1);
                const barY = drawY - r * 1.48;
                this.drawHealthBar(cx, barY, barW, 4.5, u.hp, u.maxHp, u.team);
                if (u.shieldHp && u.shieldHp > 0) {
                    this.drawHealthBar(cx, barY - 5, barW, 3.5, u.shieldHp, u.maxShieldHp, 'shield');
                }
            }
        }

        // 12. Continuous Ramping Inferno Tower & Inferno Dragon Heat Beams!
        for (const bm of this.beams) {
            const sx = bm.sx * ts;
            const sy = bm.sy * ts;
            const tx = bm.tx * ts;
            const ty = bm.ty * ts;
            const width = bm.stage === 3 ? 11 : (bm.stage === 2 ? 7 : 4);
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = bm.stage === 3 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(249, 115, 22, 0.8)';
            ctx.lineWidth = width + 4;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(tx, ty);
            ctx.stroke();

            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = Math.max(2, width * 0.52);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(tx, ty);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(tx, ty, width * 0.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // 13. True 3D Arcing Projectiles & Shots (with Ground Shadows, Dynamic Angles & Glowing Trails!)
        for (const p of this.projectiles) {
            if (p.kind === 'evo_cannon_bomb') {
                const bx = p.tx * ts;
                const by = p.ty * ts;
                const bRad = (p.radius || 2.0) * ts;
                const prog = (p.delay || 0) > 0 ? 0 : Math.min(1, (p.elapsed || 0) / (p.fallDuration || 0.44));
                ctx.save();
                // Ground target ring + shrinking arrival ring
                ctx.fillStyle = 'rgba(192, 38, 211, 0.18)';
                ctx.strokeStyle = '#e879f9';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(bx, by, bRad, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = 'rgba(245, 208, 254, 0.85)';
                ctx.beginPath();
                ctx.arc(bx, by, Math.max(3, bRad * (1 - prog)), 0, Math.PI * 2);
                ctx.stroke();
                // Falling bomb plummeting straight down from above once its wave drops
                if ((p.delay || 0) <= 0) {
                    const dropY = by - (p.height || 0) * ts * 0.55;
                    const grad = ctx.createLinearGradient(bx, dropY - ts * 2.2, bx, dropY);
                    grad.addColorStop(0, 'rgba(217, 70, 239, 0)');
                    grad.addColorStop(1, 'rgba(232, 121, 249, 0.9)');
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = Math.max(4, ts * 0.35);
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(bx, dropY - ts * 2.2);
                    ctx.lineTo(bx, dropY);
                    ctx.stroke();
                    ctx.fillStyle = '#3b0764';
                    ctx.strokeStyle = '#f0abfc';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(bx, dropY, Math.max(6, ts * 0.36), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
                ctx.restore();
                continue;
            }
            const px = p.x * ts;
            const py = p.y * ts;

            // Compute 3D parabolic arc height and flight slope for lobbed projectiles
            let arcHeight = 0;
            let arcSlope = 0;
            if (p.sx !== undefined && p.sy !== undefined) {
                const destX = p.targetUnit ? p.targetUnit.gx : p.tx;
                const destY = p.targetUnit ? p.targetUnit.gy : p.ty;
                const totalD = Math.max(0.5, Math.hypot(destX - p.sx, destY - p.sy));
                const curD = Math.hypot(p.x - p.sx, p.y - p.sy);
                const prog = Math.max(0, Math.min(1, curD / totalD));
                const peak = p.kind === 'barrel' ? ts * 3.8
                    : (p.isRocket ? ts * 4.4
                    : (p.isArrows ? ts * 4.0
                    : (p.kind === 'fireball' ? ts * 3.3
                    : (p.style === 'mortar_shell' ? ts * 4.6
                    : (p.style === 'princess' ? ts * 2.3
                    : (p.style === 'arrow' || p.style === 'spear' ? ts * 0.95 : 0))))));
                arcHeight = 4 * prog * (1 - prog) * peak;
                arcSlope = (1 - 2 * prog) * (peak / (totalD * ts));
            }
            const drawY = py - arcHeight;

            // Ground Shadow beneath 3D flying projectile (scales subtly with altitude!)
            if (arcHeight > 2) {
                const altScale = Math.max(0.55, 1 - (arcHeight / (ts * 8)));
                ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
                ctx.beginPath();
                ctx.ellipse(px, py + 4, ts * 0.42 * altScale, ts * 0.2 * altScale, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            if (p.kind === 'boomerang') {
                ctx.save();
                ctx.translate(px, py - ts * 0.25);
                ctx.rotate(p.spin || (nowSec * 18));
                // Glowing cyan/silver spinning double-bladed Executioner axe
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(0, 0, ts * 0.72, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = '#f8fafc';
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(0, 0, ts * 0.62, -0.75, 0.75);
                ctx.lineTo(0, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(0, 0, ts * 0.62, Math.PI - 0.75, Math.PI + 0.75);
                ctx.lineTo(0, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#78350f';
                ctx.fillRect(-ts * 0.52, -2.5, ts * 1.04, 5);
                ctx.restore();
                continue;
            }

            if (p.kind === 'pierce_arrow') {
                ctx.save();
                ctx.translate(px, py - ts * 0.28);
                ctx.rotate(p.angle || 0);
                const mTrail = ctx.createLinearGradient(-ts * 1.35, 0, ts * 0.45, 0);
                mTrail.addColorStop(0, 'rgba(34, 211, 238, 0)');
                mTrail.addColorStop(0.6, 'rgba(34, 211, 238, 0.9)');
                mTrail.addColorStop(1, '#ffffff');
                ctx.strokeStyle = mTrail;
                ctx.lineWidth = 4.5;
                ctx.beginPath();
                ctx.moveTo(-ts * 1.35, 0);
                ctx.lineTo(ts * 0.45, 0);
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(ts * 0.62, 0);
                ctx.lineTo(ts * 0.28, -4.5);
                ctx.lineTo(ts * 0.28, 4.5);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
                continue;
            }

            if (p.kind === 'hunter_pellet' || p.kind === 'fc_spark') {
                ctx.save();
                ctx.translate(px, py - ts * 0.25);
                ctx.rotate(p.angle || 0);
                if (p.kind === 'hunter_pellet') {
                    const pTrail = ctx.createLinearGradient(-ts * 0.55, 0, 0, 0);
                    pTrail.addColorStop(0, 'rgba(254, 240, 138, 0)');
                    pTrail.addColorStop(1, 'rgba(251, 191, 36, 0.85)');
                    ctx.strokeStyle = pTrail;
                    ctx.lineWidth = 2.6;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.55, 0);
                    ctx.lineTo(0, 0);
                    ctx.stroke();

                    ctx.fillStyle = '#fef08a';
                    ctx.strokeStyle = '#92400e';
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                } else {
                    const sTrail = ctx.createLinearGradient(-ts * 0.65, 0, 0, 0);
                    sTrail.addColorStop(0, 'rgba(251, 113, 133, 0)');
                    sTrail.addColorStop(1, '#fef08a');
                    ctx.strokeStyle = sTrail;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.65, 0);
                    ctx.lineTo(0, 0);
                    ctx.stroke();

                    ctx.fillStyle = '#fef08a';
                    ctx.strokeStyle = '#e11d48';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
                ctx.restore();
                continue;
            }

            if (p.style === 'firecracker' || p.style === 'spark_shrapnel') {
                const ang = p.fireAng !== undefined ? p.fireAng : Math.atan2(p.ty - p.y, p.tx - p.x);
                ctx.save();
                ctx.translate(px, py - ts * 0.25);
                ctx.rotate(ang);
                if (p.style === 'firecracker') {
                    // Glowing Crimson & Gold Firework Rocket with Spark Tail
                    const fcTrail = ctx.createLinearGradient(-ts * 1.25, 0, 0, 0);
                    fcTrail.addColorStop(0, 'rgba(251, 113, 133, 0)');
                    fcTrail.addColorStop(1, '#fde047');
                    ctx.strokeStyle = fcTrail;
                    ctx.lineWidth = 4.5;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 1.25, 0);
                    ctx.lineTo(0, 0);
                    ctx.stroke();

                    ctx.fillStyle = '#e11d48';
                    ctx.fillRect(-ts * 0.25, -4, ts * 0.55, 8);
                    ctx.fillStyle = '#fde047';
                    ctx.beginPath();
                    ctx.moveTo(ts * 0.58, 0);
                    ctx.lineTo(ts * 0.26, -5);
                    ctx.lineTo(ts * 0.26, 5);
                    ctx.closePath();
                    ctx.fill();
                } else {
                    // Shrapnel Spark Shard
                    ctx.fillStyle = '#fef08a';
                    ctx.strokeStyle = '#f43f5e';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
                ctx.restore();
                continue;
            }

            if (p.kind === 'barrel') {
                ctx.save();
                ctx.translate(px, drawY);
                ctx.rotate(nowMs / 72);
                const bw = ts * 1.08;
                const bh = ts * 0.8;
                const barGrad = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
                barGrad.addColorStop(0, '#d97706');
                barGrad.addColorStop(0.5, '#78350f');
                barGrad.addColorStop(1, '#451a03');
                ctx.fillStyle = barGrad;
                ctx.beginPath();
                ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 7);
                ctx.fill();
                ctx.strokeStyle = '#e2e8f0';
                ctx.lineWidth = 2.8;
                ctx.strokeRect(-bw * 0.28, -bh / 2, bw * 0.56, bh);
                ctx.restore();
                continue;
            }

            if (p.kind === 'fireball') {
                const baseAng = Math.atan2(p.ty - p.y, p.tx - p.x);
                const pitchAdjust = Math.cos(baseAng) >= 0 ? -arcSlope * 0.65 : arcSlope * 0.65;
                ctx.save();
                ctx.translate(px, drawY);
                ctx.rotate(baseAng + pitchAdjust);
                if (p.isRocket) {
                    // Exhaust Smoke & Fiery Afterburner
                    const flicker = 0.88 + Math.sin(nowSec * 45) * 0.16;
                    const flameGrad = ctx.createLinearGradient(-ts * 2.1 * flicker, 0, -ts * 0.35, 0);
                    flameGrad.addColorStop(0, 'rgba(251, 146, 60, 0)');
                    flameGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.92)');
                    flameGrad.addColorStop(1, '#ffffff');
                    ctx.fillStyle = flameGrad;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 2.1 * flicker, 0);
                    ctx.lineTo(-ts * 0.35, -ts * 0.38);
                    ctx.lineTo(-ts * 0.35, ts * 0.38);
                    ctx.closePath();
                    ctx.fill();

                    // Fins
                    ctx.fillStyle = '#dc2626';
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.45, -ts * 0.44);
                    ctx.lineTo(-ts * 0.05, -ts * 0.2);
                    ctx.lineTo(-ts * 0.45, -ts * 0.2);
                    ctx.moveTo(-ts * 0.45, ts * 0.44);
                    ctx.lineTo(-ts * 0.05, ts * 0.2);
                    ctx.lineTo(-ts * 0.45, ts * 0.2);
                    ctx.fill();

                    // 3D Cylindrical Steel Rocket Fuselage
                    const rBody = ctx.createLinearGradient(0, -ts * 0.24, 0, ts * 0.24);
                    rBody.addColorStop(0, '#ffffff');
                    rBody.addColorStop(0.5, '#cbd5e1');
                    rBody.addColorStop(1, '#475569');
                    ctx.fillStyle = rBody;
                    ctx.beginPath();
                    ctx.roundRect(-ts * 0.42, -ts * 0.24, ts * 0.82, ts * 0.48, 5);
                    ctx.fill();
                    ctx.strokeStyle = '#1e293b';
                    ctx.lineWidth = 1.6;
                    ctx.stroke();

                    // Red Warhead Nose
                    ctx.fillStyle = '#ef4444';
                    ctx.beginPath();
                    ctx.moveTo(ts * 0.8, 0);
                    ctx.lineTo(ts * 0.36, -ts * 0.26);
                    ctx.lineTo(ts * 0.36, ts * 0.26);
                    ctx.closePath();
                    ctx.fill();
                } else if (p.isArrows) {
                    // Dense 3D Sweeping Rain of Arrows Volley (12 Arrows in Cluster!)
                    const arrowOffsets = [
                        [-0.5, -18], [0.2, -13], [-0.3, -8], [0.45, -4],
                        [-0.15, 0], [0.3, 5], [-0.45, 9], [0.15, 14],
                        [-0.25, 18], [0.5, -10], [-0.6, 3], [0.05, -15]
                    ];
                    for (const [oxFactor, offY] of arrowOffsets) {
                        const ox = oxFactor * ts;
                        // Wind streak behind arrow
                        ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
                        ctx.lineWidth = 1.6;
                        ctx.beginPath();
                        ctx.moveTo(ox - ts * 0.9, offY);
                        ctx.lineTo(ox - ts * 0.3, offY);
                        ctx.stroke();

                        // Wooden Shaft
                        ctx.strokeStyle = '#78350f';
                        ctx.lineWidth = 2.4;
                        ctx.beginPath();
                        ctx.moveTo(ox - ts * 0.48, offY);
                        ctx.lineTo(ox + ts * 0.36, offY);
                        ctx.stroke();

                        // White Fletching Feathers
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(ox - ts * 0.5, offY - 3);
                        ctx.lineTo(ox - ts * 0.34, offY);
                        ctx.lineTo(ox - ts * 0.5, offY + 3);
                        ctx.stroke();

                        // Steel/Blue Arrowhead
                        ctx.fillStyle = '#38bdf8';
                        ctx.beginPath();
                        ctx.moveTo(ox + ts * 0.54, offY);
                        ctx.lineTo(ox + ts * 0.3, offY - 3.5);
                        ctx.lineTo(ox + ts * 0.3, offY + 3.5);
                        ctx.fill();
                    }
                } else {
                    // Blazing 3D Comet Fireball with Swirling Magma Core
                    const tailGrad = ctx.createLinearGradient(-ts * 1.65, 0, ts * 0.45, 0);
                    tailGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
                    tailGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.92)');
                    tailGrad.addColorStop(1, '#fef08a');
                    ctx.fillStyle = tailGrad;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 1.65, 0);
                    ctx.lineTo(0, -ts * 0.58);
                    ctx.lineTo(0, ts * 0.58);
                    ctx.closePath();
                    ctx.fill();

                    const fbGrad = ctx.createRadialGradient(3, 0, 2, 0, 0, ts * 0.68);
                    fbGrad.addColorStop(0, '#ffffff');
                    fbGrad.addColorStop(0.32, '#fef08a');
                    fbGrad.addColorStop(0.68, '#f97316');
                    fbGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
                    ctx.fillStyle = fbGrad;
                    ctx.beginPath();
                    ctx.arc(0, 0, ts * 0.68, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
                continue;
            }

            if (p.style === 'mortar_shell') {
                this.draw3DSphere(ctx, px, drawY, ts * 0.46, '#64748b', '#1e293b', '#090d16', '#f97316');
                // Sparkling Fuse
                const sparkR = 3.2 + Math.sin(nowSec * 35) * 1.5;
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(px + 5, drawY - 7, sparkR, 0, Math.PI * 2);
                ctx.fill();
                continue;
            }

            if ((p.style === 'arrow' || p.style === 'spear' || p.style === 'princess' || p.style === 'xbow_bolt' || p.style === 'iceshard' || p.style === 'bullet') && (p.targetUnit || p.tx !== undefined)) {
                const destX = p.targetUnit ? p.targetUnit.gx : p.tx;
                const destY = p.targetUnit ? p.targetUnit.gy : p.ty;
                const ang = Math.atan2(destY - p.y, destX - p.x);
                const pitchAdjust = (p.style === 'arrow' || p.style === 'spear' || p.style === 'princess')
                    ? (Math.cos(ang) >= 0 ? -arcSlope * 0.6 : arcSlope * 0.6)
                    : 0;
                ctx.save();
                ctx.translate(px, drawY);
                ctx.rotate(ang + pitchAdjust);
                if (p.style === 'xbow_bolt') {
                    // Glowing Golden Siege Bolt with Tracer Wake
                    const boltGrad = ctx.createLinearGradient(-ts * 0.85, 0, ts * 0.48, 0);
                    boltGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
                    boltGrad.addColorStop(1, '#facc15');
                    ctx.strokeStyle = boltGrad;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.85, 0);
                    ctx.lineTo(ts * 0.48, 0);
                    ctx.stroke();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(ts * 0.5, 0, 3.4, 0, Math.PI * 2);
                    ctx.fill();
                } else if (p.style === 'iceshard') {
                    // Faceted 3D Glacial Ice Crystal Shard
                    ctx.rotate(Math.sin(nowSec * 14) * 0.12);
                    ctx.fillStyle = '#e0f2fe';
                    ctx.strokeStyle = '#0284c7';
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(ts * 0.56, 0);
                    ctx.lineTo(-ts * 0.28, -ts * 0.25);
                    ctx.lineTo(-ts * 0.1, 0);
                    ctx.lineTo(-ts * 0.28, ts * 0.25);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(ts * 0.2, 0, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                } else if (p.style === 'princess') {
                    // Iconic 5-Arrow Flaming Fan Volley!
                    const fanAngles = [-0.18, -0.09, 0, 0.09, 0.18];
                    const fanOffsets = [-9, -4.5, 0, 4.5, 9];
                    for (let fIdx = 0; fIdx < 5; fIdx++) {
                        ctx.save();
                        ctx.translate(0, fanOffsets[fIdx]);
                        ctx.rotate(fanAngles[fIdx]);
                        ctx.strokeStyle = '#fb7185';
                        ctx.lineWidth = 2.6;
                        ctx.beginPath();
                        ctx.moveTo(-ts * 0.45, 0);
                        ctx.lineTo(ts * 0.38, 0);
                        ctx.stroke();
                        // Glowing Fire Arrowhead
                        const fTip = ctx.createRadialGradient(ts * 0.4, 0, 1, ts * 0.4, 0, 6);
                        fTip.addColorStop(0, '#ffffff');
                        fTip.addColorStop(0.5, '#fef08a');
                        fTip.addColorStop(1, 'rgba(249, 115, 22, 0)');
                        ctx.fillStyle = fTip;
                        ctx.beginPath();
                        ctx.arc(ts * 0.4, 0, 6, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.restore();
                    }
                } else if (p.style === 'bullet') {
                    // Supersonic Tracer Wake + Brass/Lead Slug
                    const bTrail = ctx.createLinearGradient(-ts * 0.85, 0, 0, 0);
                    bTrail.addColorStop(0, 'rgba(254, 240, 138, 0)');
                    bTrail.addColorStop(1, 'rgba(254, 240, 138, 0.75)');
                    ctx.strokeStyle = bTrail;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.85, 0);
                    ctx.lineTo(0, 0);
                    ctx.stroke();

                    ctx.fillStyle = '#fef08a';
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, ts * 0.3, ts * 0.13, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                } else {
                    // Wind Streak + Wooden Shaft + Fletching + Steel Broadhead
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.78, 0);
                    ctx.lineTo(-ts * 0.45, 0);
                    ctx.stroke();

                    ctx.strokeStyle = p.style === 'spear' ? '#b45309' : '#fef08a';
                    ctx.lineWidth = p.style === 'spear' ? 3 : 2.5;
                    ctx.beginPath();
                    ctx.moveTo(-ts * 0.48, 0);
                    ctx.lineTo(ts * 0.36, 0);
                    ctx.stroke();

                    if (p.style === 'arrow') {
                        ctx.strokeStyle = p.team === 'player' ? '#60a5fa' : '#f87171';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(-ts * 0.5, -3);
                        ctx.lineTo(-ts * 0.35, 0);
                        ctx.lineTo(-ts * 0.5, 3);
                        ctx.stroke();
                    }

                    ctx.fillStyle = '#f8fafc';
                    ctx.beginPath();
                    ctx.moveTo(ts * 0.56, 0);
                    ctx.lineTo(ts * 0.3, -3.8);
                    ctx.lineTo(ts * 0.3, 3.8);
                    ctx.fill();
                }
                ctx.restore();
                continue;
            }

            if (p.style === 'sparky') {
                // Massive Overcharged 3D Plasma Cannon Sphere + Rotating Electric Rings!
                const sGrad = ctx.createRadialGradient(px, py, 2, px, py, ts * 0.95);
                sGrad.addColorStop(0, '#ffffff');
                sGrad.addColorStop(0.35, '#7dd3fc');
                sGrad.addColorStop(0.7, '#0284c7');
                sGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
                ctx.fillStyle = sGrad;
                ctx.beginPath();
                ctx.arc(px, py, ts * 0.95, 0, Math.PI * 2);
                ctx.fill();

                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(nowSec * 16);
                ctx.strokeStyle = '#e0f2fe';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.ellipse(0, 0, ts * 0.85, ts * 0.35, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.rotate(Math.PI / 2);
                ctx.beginPath();
                ctx.ellipse(0, 0, ts * 0.85, ts * 0.35, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
                continue;
            }

            if (p.style === 'lightning' && p.targetUnit) {
                // Multi-segment Jagged High-Voltage Lightning Bolt + Branching Fork!
                const tx = p.targetUnit.gx * ts;
                const ty = p.targetUnit.gy * ts;
                const m1x = px + (tx - px) * 0.33 + (Math.random() - 0.5) * 18;
                const m1y = py + (ty - py) * 0.33 + (Math.random() - 0.5) * 18;
                const m2x = px + (tx - px) * 0.66 + (Math.random() - 0.5) * 18;
                const m2y = py + (ty - py) * 0.66 + (Math.random() - 0.5) * 18;
                ctx.save();
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 6.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(m1x, m1y);
                ctx.lineTo(m2x, m2y);
                ctx.lineTo(tx, ty);
                ctx.stroke();

                // Secondary crackling branch
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(m1x, m1y);
                ctx.lineTo(m1x + (Math.random() - 0.5) * 24, m1y + (Math.random() - 0.5) * 24);
                ctx.stroke();

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(m1x, m1y);
                ctx.lineTo(m2x, m2y);
                ctx.lineTo(tx, ty);
                ctx.stroke();

                // Electric Plasma Glow at Impact
                ctx.fillStyle = 'rgba(125, 211, 252, 0.75)';
                ctx.beginPath();
                ctx.arc(tx, ty, 7, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                continue;
            }

            if (p.style === 'fireorb' || p.style === 'magicorb') {
                const orbR = ts * 0.48;
                const oGrad = ctx.createRadialGradient(px, py, 1, px, py, orbR);
                oGrad.addColorStop(0, '#ffffff');
                oGrad.addColorStop(0.45, p.style === 'fireorb' ? '#fb923c' : '#e879f9');
                oGrad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = oGrad;
                ctx.beginPath();
                ctx.arc(px, py, orbR, 0, Math.PI * 2);
                ctx.fill();

                if (p.style === 'magicorb') {
                    ctx.save();
                    ctx.translate(px, py);
                    ctx.rotate(nowSec * 14);
                    ctx.strokeStyle = '#f0abfc';
                    ctx.lineWidth = 1.6;
                    ctx.strokeRect(-orbR * 0.55, -orbR * 0.55, orbR * 1.1, orbR * 1.1);
                    ctx.restore();
                }
                continue;
            }

            const pGrad = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, ts * 0.3);
            pGrad.addColorStop(0, '#ffffff');
            pGrad.addColorStop(0.5, p.color || '#fbbf24');
            pGrad.addColorStop(1, '#000000');
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.arc(px, py, ts * 0.28, 0, Math.PI * 2);
            ctx.fill();
        }

        // 14. Explosions, Shockwaves, Melee Slashes, Sky Lightning & Floating Text
        for (const ef of this.effects) {
            const ex = ef.gx * ts;
            const ey = ef.gy * ts;
            ctx.save();
            ctx.globalAlpha = Math.max(0, ef.alpha);
            if (ef.type === 'text') {
                ctx.font = `900 ${Math.round(ts * 0.72)}px 'Lilita One', sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillStyle = '#000000';
                ctx.fillText(ef.text, ex + 1.5, ey + 1.5);
                ctx.fillStyle = ef.color;
                ctx.fillText(ef.text, ex, ey);
            } else if (ef.type === 'slash') {
                ctx.translate(ex, ey);
                ctx.rotate(ef.angle || 0);
                ctx.strokeStyle = ef.color;
                ctx.lineWidth = 4.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.arc(0, 0, ef.radius * ts, -0.95, 0.95);
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, ef.radius * ts * 0.88, -0.75, 0.75);
                ctx.stroke();
            } else if (ef.type === 'skybolt') {
                const topY = Math.max(0, ey - ts * 9);
                const m1x = ex + (Math.random() - 0.5) * 24;
                const m1y = topY + (ey - topY) * 0.45;
                const m2x = ex + (Math.random() - 0.5) * 20;
                const m2y = topY + (ey - topY) * 0.75;
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 8;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(ex, topY);
                ctx.lineTo(m1x, m1y);
                ctx.lineTo(m2x, m2y);
                ctx.lineTo(ex, ey);
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3.2;
                ctx.beginPath();
                ctx.moveTo(ex, topY);
                ctx.lineTo(m1x, m1y);
                ctx.lineTo(m2x, m2y);
                ctx.lineTo(ex, ey);
                ctx.stroke();
            } else if (ef.type === 'chain_bolt') {
                const sx = ef.sx * ts;
                const sy = ef.sy * ts;
                const tx = ef.tx * ts;
                const ty = ef.ty * ts;
                const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 16;
                const my = (sy + ty) / 2 + (Math.random() - 0.5) * 16;
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 5.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(mx, my);
                ctx.lineTo(tx, ty);
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(mx, my);
                ctx.lineTo(tx, ty);
                ctx.stroke();
            } else if (ef.type === 'trail') {
                const tR = ef.radius * ts;
                const tGrad = ctx.createRadialGradient(ex, ey, 1, ex, ey, tR);
                tGrad.addColorStop(0, ef.color);
                tGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = tGrad;
                ctx.beginPath();
                ctx.arc(ex, ey, tR, 0, Math.PI * 2);
                ctx.fill();
            } else if (ef.type === 'explosion') {
                const eR = ef.radius * ts;
                const exGrad = ctx.createRadialGradient(ex, ey, eR * 0.1, ex, ey, eR);
                exGrad.addColorStop(0, '#ffffff');
                exGrad.addColorStop(0.45, ef.color);
                exGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = exGrad;
                ctx.beginPath();
                ctx.arc(ex, ey, eR, 0, Math.PI * 2);
                ctx.fill();
            } else if (ef.type === 'dirt') {
                ctx.fillStyle = ef.color;
                ctx.beginPath();
                ctx.arc(ex, ey, Math.max(0.5, ef.radius * ts), 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.strokeStyle = ef.color;
                ctx.lineWidth = 3.2;
                ctx.beginPath();
                ctx.arc(ex, ey, Math.max(0.5, ef.radius * ts), 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }

        ctx.restore();
    },

    drawDeployClock(ctx, cx, cy, r, timer, maxTimer) {
        const pct = Math.max(0, Math.min(1, 1 - (timer / maxTimer)));
        const clockR = Math.max(10, r * 0.65);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.beginPath();
        ctx.arc(cx, cy, clockR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, clockR - 1.5, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, clockR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    },

    draw3DSphere(ctx, x, y, r, topCol, midCol, botCol, strokeCol = null) {
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r);
        g.addColorStop(0, topCol);
        g.addColorStop(0.58, midCol);
        g.addColorStop(1, botCol);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (strokeCol) {
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
    },

    draw3DCrown(ctx, cx, cy, size, active, team) {
        ctx.save();
        // King's Robed Body & Beard on Top of King Tower
        this.draw3DSphere(ctx, cx, cy + size * 0.32, size * 0.72, team === 'player' ? '#60a5fa' : '#f87171', team === 'player' ? '#1d4ed8' : '#b91c1c', '#0f172a');
        this.draw3DSphere(ctx, cx, cy - size * 0.15, size * 0.52, '#fed7aa', '#fdba74', '#9a3412');
        // Royal Beard
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(cx, cy - size * 0.02, size * 0.38, 0, Math.PI);
        ctx.fill();
        // Golden Crown
        ctx.fillStyle = active ? '#facc15' : '#cbd5e1';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - size * 0.58, cy - size * 0.42);
        ctx.lineTo(cx - size * 0.58, cy - size * 0.92);
        ctx.lineTo(cx - size * 0.2, cy - size * 0.65);
        ctx.lineTo(cx, cy - size * 1.05);
        ctx.lineTo(cx + size * 0.2, cy - size * 0.65);
        ctx.lineTo(cx + size * 0.58, cy - size * 0.92);
        ctx.lineTo(cx + size * 0.58, cy - size * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (active) {
            // King's Pop-Out Cannon Barrel!
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(cx - size * 0.22, cy + (team === 'player' ? -size * 1.4 : size * 0.45), size * 0.44, size * 0.75);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(cx - size * 0.22, cy + (team === 'player' ? -size * 1.4 : size * 0.45), size * 0.44, size * 0.75);
        }
        ctx.restore();
    },

    draw3DCrossbow(ctx, cx, cy, size, team) {
        ctx.save();
        // 3D Princess Archer Standing on Princess Tower
        this.draw3DSphere(ctx, cx, cy + size * 0.2, size * 0.62, team === 'player' ? '#60a5fa' : '#f87171', team === 'player' ? '#1d4ed8' : '#b91c1c', '#0f172a');
        this.draw3DSphere(ctx, cx, cy - size * 0.35, size * 0.45, '#fed7aa', '#fdba74', '#7c2d12');
        // Hair & Golden Tiara
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(cx, cy - size * 0.42, size * 0.46, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - size * 0.28, cy - size * 0.85, size * 0.56, size * 0.2);
        // Bow
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx + size * 0.42, cy - size * 0.1, size * 0.52, -1.0, 1.0);
        ctx.stroke();
        ctx.restore();
    },

    draw3DBuilding(ctx, u, cx, cy, r, nowSec) {
        const flash = u.hitFlash > 0;
        const dir = u.team === 'player' ? -1 : 1;
        const aimAng = u.lockedTarget
            ? Math.atan2(u.lockedTarget.gy - u.gy, u.lockedTarget.gx - u.gx)
            : (dir === -1 ? -Math.PI / 2 : Math.PI / 2);

        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy + r * 0.68, r * 1.12, r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        if (u.def.id === 'cannon') {
            // Wooden Wheels & Stone Base
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.roundRect(cx - r * 1.02, cy - r * 0.38, r * 0.34, r * 0.92, 3);
            ctx.roundRect(cx + r * 0.68, cy - r * 0.38, r * 0.34, r * 0.92, 3);
            ctx.fill();
            this.draw3DSphere(ctx, cx, cy, r * 0.84, flash ? '#ffffff' : '#94a3b8', '#475569', '#1e293b', u.team === 'player' ? '#38bdf8' : '#f87171');
            // Rotating 3D Cast-Iron Cannon Barrel
            ctx.save();
            ctx.translate(cx, cy - r * 0.1);
            ctx.rotate(aimAng + Math.PI / 2);
            const cGrad = ctx.createLinearGradient(-r * 0.32, 0, r * 0.32, 0);
            cGrad.addColorStop(0, '#0f172a');
            cGrad.addColorStop(0.45, '#64748b');
            cGrad.addColorStop(1, '#0f172a');
            ctx.fillStyle = cGrad;
            ctx.beginPath();
            ctx.roundRect(-r * 0.3, -r * 1.25, r * 0.6, r * 1.35, 5);
            ctx.fill();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.strokeRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.25);
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.arc(0, -r * 1.22, r * 0.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (u.def.id === 'tesla') {
            // Wooden Trapdoor & Stone Foundation
            ctx.fillStyle = flash ? '#ffffff' : '#78350f';
            ctx.beginPath();
            ctx.roundRect(cx - r * 0.92, cy - r * 0.72, r * 1.84, r * 1.44, 8);
            ctx.fill();
            ctx.strokeStyle = u.team === 'player' ? '#38bdf8' : '#f87171';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            if (!u.isHidden) {
                // Raised Copper Tesla Tower & Glowing Plasma Sphere
                ctx.fillStyle = '#b45309';
                ctx.fillRect(cx - r * 0.24, cy - r * 1.0, r * 0.48, r * 0.95);
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 2;
                for (let ry = -0.3; ry >= -0.85; ry -= 0.25) {
                    ctx.beginPath();
                    ctx.moveTo(cx - r * 0.42, cy + r * ry);
                    ctx.lineTo(cx + r * 0.42, cy + r * ry);
                    ctx.stroke();
                }
                const pulse = 1 + Math.sin(nowSec * 18) * 0.16;
                this.draw3DSphere(ctx, cx, cy - r * 1.12, r * 0.46 * pulse, '#ffffff', '#38bdf8', '#0369a1');
            }
        } else if (u.def.id === 'infernotower') {
            // 3D Obsidian Pillar with Lava Cracks & Eye of Fire
            this.draw3DSphere(ctx, cx, cy + r * 0.15, r * 0.96, flash ? '#ffffff' : '#57534e', '#292524', '#090d16', u.team === 'player' ? '#38bdf8' : '#f87171');
            ctx.fillStyle = '#44403c';
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.6, cy + r * 0.1);
            ctx.lineTo(cx - r * 0.32, cy - r * 1.15);
            ctx.lineTo(cx + r * 0.32, cy - r * 1.15);
            ctx.lineTo(cx + r * 0.6, cy + r * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 2;
            ctx.stroke();
            const flamePulse = 1 + Math.sin(nowSec * 14) * 0.18;
            this.draw3DSphere(ctx, cx, cy - r * 1.05, r * 0.48 * flamePulse, '#fef08a', '#f97316', '#b91c1c');
        } else if (u.def.id === 'goblincage') {
            // 3D Iron Jail Cage with Glowing Yellow Goblin Eyes Inside
            ctx.fillStyle = flash ? '#ffffff' : '#14532d';
            ctx.beginPath();
            ctx.roundRect(cx - r * 0.92, cy - r * 1.05, r * 1.84, r * 1.84, 8);
            ctx.fill();
            // Peering Goblin Face
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.15, r * 0.46, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(cx - r * 0.18, cy - r * 0.2, 3, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.18, cy - r * 0.2, 3, 0, Math.PI * 2);
            ctx.fill();
            // Iron Bars
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2.8;
            ctx.strokeRect(cx - r * 0.92, cy - r * 1.05, r * 1.84, r * 1.84);
            for (let bx = -0.55; bx <= 0.56; bx += 0.36) {
                ctx.beginPath();
                ctx.moveTo(cx + r * bx, cy - r * 1.02);
                ctx.lineTo(cx + r * bx, cy + r * 0.76);
                ctx.stroke();
            }
        } else if (u.def.id === 'xbow') {
            // 3D Siege Wooden Deck + Rotating Golden Mechanical Crossbow
            ctx.fillStyle = flash ? '#ffffff' : '#78350f';
            ctx.beginPath();
            ctx.roundRect(cx - r * 0.98, cy - r * 0.85, r * 1.96, r * 1.7, 10);
            ctx.fill();
            ctx.strokeStyle = u.team === 'player' ? '#38bdf8' : '#f87171';
            ctx.lineWidth = 2.6;
            ctx.stroke();

            ctx.save();
            ctx.translate(cx, cy - r * 0.1);
            ctx.rotate(aimAng + Math.PI / 2);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 4.6;
            ctx.beginPath();
            ctx.arc(0, -r * 0.12, r * 1.0, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-r * 0.88, -r * 0.55);
            ctx.lineTo(0, r * 0.28);
            ctx.lineTo(r * 0.88, -r * 0.55);
            ctx.stroke();
            ctx.fillStyle = '#334155';
            ctx.fillRect(-4, -r * 1.12, 8, r * 1.62);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(-2, -r * 1.15, 4, r * 0.65);
            ctx.restore();
        } else if (u.def.id === 'mortar') {
            // Stone Base + Tilted Heavy Iron Mortar Tube with Golden Rim
            ctx.fillStyle = flash ? '#ffffff' : '#57534e';
            ctx.beginPath();
            ctx.arc(cx, cy + 2, r * 1.06, 0, Math.PI * 2);
            ctx.fill();
            this.draw3DSphere(ctx, cx, cy - r * 0.35, r * 0.84, flash ? '#ffffff' : '#64748b', '#334155', '#0f172a', '#fbbf24');
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.58, r * 0.48, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else if (u.def.id === 'bombtower') {
            // Stone Watchtower + Bomber Skeleton holding a live lit Bomb!
            ctx.fillStyle = flash ? '#ffffff' : '#64748b';
            ctx.beginPath();
            ctx.roundRect(cx - r * 0.92, cy - r * 0.55, r * 1.84, r * 1.2, 6);
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.fillStyle = u.team === 'player' ? '#2563eb' : '#dc2626';
            ctx.fillRect(cx - r * 0.72, cy - r * 0.65, r * 1.44, r * 0.25);
            // Bomber skull on top + black bomb with orange spark
            this.draw3DSphere(ctx, cx, cy - r * 0.85, r * 0.42, '#f8fafc', '#e2e8f0', '#94a3b8');
            this.draw3DSphere(ctx, cx + r * 0.55, cy - r * 0.9, r * 0.34, '#475569', '#1e293b', '#020617', '#f97316');
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx + r * 0.55, cy - r * 1.28, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    },

    draw3DUnitModel(ctx, u, cx, cy, r, nowSec) {
        const id = u.def.id;
        const flash = u.hitFlash > 0;
        const dir = u.team === 'player' ? -1 : 1;
        const teamPrimary = u.team === 'player' ? '#38bdf8' : '#f87171';
        const teamDark = u.team === 'player' ? '#1d4ed8' : '#b91c1c';
        const walkPhase = nowSec * 11 + cx * 0.25;
        const bob = Math.sin(walkPhase) * (u.def.flying ? 4.2 : 2.2);
        const legSwing = Math.sin(walkPhase) * r * 0.28;
        const isAttacking = u.cooldown > (u.def.hitSpeed * 0.68);
        const swingAng = isAttacking ? -0.65 : Math.sin(walkPhase) * 0.12;

        ctx.save();

        const drawFeet = (bootCol = '#1e293b') => {
            if (u.def.flying) return;
            ctx.fillStyle = bootCol;
            ctx.beginPath();
            ctx.ellipse(cx - r * 0.35, cy + r * 0.46 + legSwing, r * 0.24, r * 0.15, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + r * 0.35, cy + r * 0.46 - legSwing, r * 0.24, r * 0.15, 0, 0, Math.PI * 2);
            ctx.fill();
        };

        const drawFace = (hy, hr, skinTop = '#fed7aa', skinMid = '#fdba74', eyeCol = '#0f172a') => {
            this.draw3DSphere(ctx, cx, hy, hr, flash ? '#ffffff' : skinTop, skinMid, '#7c2d12');
            ctx.fillStyle = eyeCol;
            ctx.beginPath();
            ctx.arc(cx - hr * 0.32, hy + dir * hr * 0.08, Math.max(1.2, hr * 0.14), 0, Math.PI * 2);
            ctx.arc(cx + hr * 0.32, hy + dir * hr * 0.08, Math.max(1.2, hr * 0.14), 0, Math.PI * 2);
            ctx.fill();
        };

        // 1. P.E.K.K.A & MINI-P.E.K.K.A (Full Samurai Plate Armor, Spiky Pauldrons, Glowing Horns & Sword)
        if (id === 'pekka' || id === 'minipekka') {
            drawFeet('#0f172a');
            const glowCol = id === 'pekka' ? '#e879f9' : '#38bdf8';
            // Armored Torso
            this.draw3DSphere(ctx, cx, cy - r * 0.05 + bob, r * 0.98, flash ? '#ffffff' : '#64748b', '#1e1b4b', '#090d16', teamPrimary);
            // Spiky Shoulder Pauldrons
            this.draw3DSphere(ctx, cx - r * 0.82, cy - r * 0.25 + bob, r * 0.4, '#94a3b8', '#312e81', '#090d16');
            this.draw3DSphere(ctx, cx + r * 0.82, cy - r * 0.25 + bob, r * 0.4, '#94a3b8', '#312e81', '#090d16');
            // Samurai Helmet
            this.draw3DSphere(ctx, cx, cy - r * 0.65 + bob, r * 0.62, flash ? '#ffffff' : '#94a3b8', '#1e1b4b', '#090d16');
            // Curved Glowing Horns
            ctx.fillStyle = flash ? '#ffffff' : glowCol;
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.45, cy - r * 0.85 + bob);
            ctx.lineTo(cx - r * 1.1, cy - r * 1.5 + bob);
            ctx.lineTo(cx - r * 0.22, cy - r * 1.05 + bob);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.45, cy - r * 0.85 + bob);
            ctx.lineTo(cx + r * 1.1, cy - r * 1.5 + bob);
            ctx.lineTo(cx + r * 0.22, cy - r * 1.05 + bob);
            ctx.fill();
            // Glowing Slit Visor
            ctx.fillStyle = glowCol;
            ctx.fillRect(cx - r * 0.38, cy - r * 0.7 + bob, r * 0.76, r * 0.2);
            // Gleaming Broadsword with Attack Swing
            ctx.save();
            ctx.translate(cx + r * 0.88, cy - r * 0.1 + bob);
            ctx.rotate(swingAng);
            ctx.fillStyle = '#f8fafc';
            ctx.strokeStyle = glowCol;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-r * 0.14, 0);
            ctx.lineTo(-r * 0.14, -r * 1.3);
            ctx.lineTo(0, -r * 1.55);
            ctx.lineTo(r * 0.14, -r * 1.3);
            ctx.lineTo(r * 0.14, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#facc15';
            ctx.fillRect(-r * 0.34, -r * 0.08, r * 0.68, r * 0.18);
            ctx.restore();
            ctx.restore();
            return;
        }

        // 2. GOLEM (Massive Rock Titan with Glowing Elixir Crystals & Giant Stone Fists)
        if (id === 'golem') {
            drawFeet('#334155');
            this.draw3DSphere(ctx, cx, cy - r * 0.05 + bob, r * 1.12, flash ? '#ffffff' : '#cbd5e1', '#64748b', '#1e293b', teamPrimary);
            // Heavy Stone Fists
            this.draw3DSphere(ctx, cx - r * 1.02, cy + bob + legSwing * 0.6, r * 0.52, '#e2e8f0', '#64748b', '#1e293b');
            this.draw3DSphere(ctx, cx + r * 1.02, cy + bob - legSwing * 0.6, r * 0.52, '#e2e8f0', '#64748b', '#1e293b');
            // Craggy Stone Head & Glowing Pink Eyes
            this.draw3DSphere(ctx, cx, cy - r * 0.68 + bob, r * 0.62, '#e2e8f0', '#64748b', '#1e293b');
            ctx.fillStyle = '#f472b6';
            ctx.fillRect(cx - r * 0.32, cy - r * 0.72 + bob, r * 0.2, r * 0.14);
            ctx.fillRect(cx + r * 0.12, cy - r * 0.72 + bob, r * 0.2, r * 0.14);
            // Jagged Purple Elixir Crystals on Back/Shoulders
            ctx.fillStyle = '#e879f9';
            ctx.strokeStyle = '#701a75';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.78, cy - r * 0.55 + bob);
            ctx.lineTo(cx - r * 0.95, cy - r * 1.18 + bob);
            ctx.lineTo(cx - r * 0.45, cy - r * 0.72 + bob);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.78, cy - r * 0.55 + bob);
            ctx.lineTo(cx + r * 0.95, cy - r * 1.18 + bob);
            ctx.lineTo(cx + r * 0.45, cy - r * 0.72 + bob);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            return;
        }

        // 3. HOG RIDER & PRINCE (Wild Boar with Tusks + Mohawk Hammer Rider / Armored Warhorse + Crowned Lance Prince)
        if (id === 'hogrider' || id === 'prince') {
            drawFeet('#451a03');
            if (id === 'hogrider') {
                // Wild Boar Mount
                this.draw3DSphere(ctx, cx, cy + r * 0.15 + bob, r * 0.96, flash ? '#ffffff' : '#b45309', '#78350f', '#292524', teamPrimary);
                // Boar Snout & Ivory Tusks
                this.draw3DSphere(ctx, cx, cy + dir * r * 0.72 + bob, r * 0.38, '#fca5a5', '#f87171', '#991b1b');
                ctx.fillStyle = '#fef3c7';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.45, cy + dir * r * 0.55 + bob);
                ctx.lineTo(cx - r * 0.72, cy + dir * r * 0.95 + bob);
                ctx.lineTo(cx - r * 0.28, cy + dir * r * 0.7 + bob);
                ctx.moveTo(cx + r * 0.45, cy + dir * r * 0.55 + bob);
                ctx.lineTo(cx + r * 0.72, cy + dir * r * 0.95 + bob);
                ctx.lineTo(cx + r * 0.28, cy + dir * r * 0.7 + bob);
                ctx.fill();
                // Rider Torso & Head with Black Mohawk
                this.draw3DSphere(ctx, cx, cy - r * 0.35 + bob, r * 0.56, flash ? '#ffffff' : '#b45309', '#713f12', '#292524');
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(cx - r * 0.12, cy - r * 1.08 + bob, r * 0.24, r * 0.48);
                // Heavy Iron Blacksmith Hammer
                ctx.save();
                ctx.translate(cx + r * 0.72, cy - r * 0.35 + bob);
                ctx.rotate(swingAng);
                ctx.fillStyle = '#78350f';
                ctx.fillRect(-3, -r * 0.65, 6, r * 0.85);
                ctx.fillStyle = '#cbd5e1';
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 1.4;
                ctx.fillRect(-r * 0.38, -r * 0.95, r * 0.76, r * 0.42);
                ctx.strokeRect(-r * 0.38, -r * 0.95, r * 0.76, r * 0.42);
                ctx.restore();
            } else {
                // Armored White Warhorse
                this.draw3DSphere(ctx, cx, cy + r * 0.15 + bob, r * 0.98, flash ? '#ffffff' : '#f8fafc', '#cbd5e1', '#475569', teamPrimary);
                // Gold Horse Barding
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.arc(cx, cy + r * 0.15 + bob, r * 0.76, 0, Math.PI * 2);
                ctx.stroke();
                // Golden Prince Torso & Royal Crown
                this.draw3DSphere(ctx, cx, cy - r * 0.42 + bob, r * 0.58, flash ? '#ffffff' : '#fde047', '#ca8a04', '#713f12');
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.38, cy - r * 0.85 + bob);
                ctx.lineTo(cx - r * 0.38, cy - r * 1.18 + bob);
                ctx.lineTo(cx, cy - r * 1.28 + bob);
                ctx.lineTo(cx + r * 0.38, cy - r * 1.18 + bob);
                ctx.lineTo(cx + r * 0.38, cy - r * 0.85 + bob);
                ctx.closePath();
                ctx.fill();
                // Long Striped Jousting Lance
                ctx.fillStyle = '#fde047';
                ctx.strokeStyle = '#b45309';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(cx + r * 0.65, cy - r * 1.75 + bob);
                ctx.lineTo(cx + r * 0.36, cy + r * 0.25 + bob);
                ctx.lineTo(cx + r * 0.92, cy + r * 0.25 + bob);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
            return;
        }

        // 4. WITCH, WIZARD, ICE WIZARD & ELECTRO WIZARD
        if (id === 'witch' || id === 'wizard' || id === 'ewiz' || id === 'icewizard') {
            drawFeet('#0f172a');
            const robeTop = id === 'witch' ? '#c084fc' : (id === 'wizard' ? '#60a5fa' : (id === 'icewizard' ? '#bae6fd' : '#38bdf8'));
            const robeMid = id === 'witch' ? '#7e22ce' : (id === 'wizard' ? '#1d4ed8' : (id === 'icewizard' ? '#0284c7' : '#0369a1'));
            // 3D Robe
            this.draw3DSphere(ctx, cx, cy + bob, r * 0.94, flash ? '#ffffff' : robeTop, robeMid, '#0f172a', teamPrimary);
            drawFace(cy - r * 0.56 + bob, r * 0.54);

            if (id === 'witch') {
                // Purple Hood + Glowing Magenta Eyes + Skull Staff
                ctx.fillStyle = '#581c87';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.72, cy - r * 0.6 + bob);
                ctx.lineTo(cx, cy - r * 1.42 + bob);
                ctx.lineTo(cx + r * 0.72, cy - r * 0.6 + bob);
                ctx.fill();
                ctx.fillStyle = '#e879f9';
                ctx.fillRect(cx - r * 0.24, cy - r * 0.58 + bob, r * 0.16, r * 0.12);
                ctx.fillRect(cx + r * 0.08, cy - r * 0.58 + bob, r * 0.16, r * 0.12);
                // Staff
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx + r * 0.75, cy - r * 1.15 + bob, 4, r * 1.55);
                this.draw3DSphere(ctx, cx + r * 0.77, cy - r * 1.2 + bob, r * 0.34, '#ffffff', '#e879f9', '#7e22ce');
            } else if (id === 'wizard') {
                // Blue Hood + Beard + Blazing Fire Hands
                ctx.fillStyle = '#1e40af';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.72, cy - r * 0.62 + bob);
                ctx.lineTo(cx, cy - r * 1.4 + bob);
                ctx.lineTo(cx + r * 0.72, cy - r * 0.62 + bob);
                ctx.fill();
                this.draw3DSphere(ctx, cx + r * 0.82, cy - r * 0.25 + bob, r * 0.38, '#fef08a', '#f97316', '#dc2626');
                this.draw3DSphere(ctx, cx - r * 0.82, cy - r * 0.25 + bob, r * 0.32, '#fef08a', '#f97316', '#dc2626');
            } else if (id === 'icewizard') {
                // Icy Spiky Hair + Ice Mustache + Glowing Frost Crystals
                ctx.fillStyle = '#7dd3fc';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.55, cy - r * 0.78 + bob);
                ctx.lineTo(cx - r * 0.2, cy - r * 1.38 + bob);
                ctx.lineTo(cx + r * 0.22, cy - r * 1.45 + bob);
                ctx.lineTo(cx + r * 0.58, cy - r * 0.78 + bob);
                ctx.fill();
                ctx.fillStyle = '#bae6fd';
                ctx.fillRect(cx - r * 0.32, cy - r * 0.4 + bob, r * 0.64, r * 0.16);
                this.draw3DSphere(ctx, cx + r * 0.82, cy - r * 0.25 + bob, r * 0.36, '#ffffff', '#7dd3fc', '#0284c7');
            } else if (id === 'ewiz') {
                // Wild Spiky Electric Hair + Dual Crackling Lightning Hands
                ctx.fillStyle = '#334155';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.85, cy - r * 0.68 + bob);
                ctx.lineTo(cx - r * 0.4, cy - r * 1.32 + bob);
                ctx.lineTo(cx, cy - r * 0.92 + bob);
                ctx.lineTo(cx + r * 0.4, cy - r * 1.32 + bob);
                ctx.lineTo(cx + r * 0.85, cy - r * 0.68 + bob);
                ctx.fill();
                this.draw3DSphere(ctx, cx - r * 0.85, cy - r * 0.25 + bob, r * 0.36, '#ffffff', '#38bdf8', '#0284c7');
                this.draw3DSphere(ctx, cx + r * 0.85, cy - r * 0.25 + bob, r * 0.36, '#ffffff', '#38bdf8', '#0284c7');
            }
            ctx.restore();
            return;
        }

        // 5. VALKYRIE (Fiery Orange Hair, Fur Armor & Giant Double-Bladed Spinning Battleaxe)
        if (id === 'valkyrie') {
            drawFeet('#78350f');
            this.draw3DSphere(ctx, cx, cy + bob, r * 0.92, flash ? '#ffffff' : '#fb923c', '#c2410c', '#431407', teamPrimary);
            drawFace(cy - r * 0.52 + bob, r * 0.52);
            // Fiery Orange Braided Hair
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.62 + bob, r * 0.56, Math.PI, 0);
            ctx.fill();
            // Spinning Double-Bladed Battleaxe
            ctx.save();
            ctx.translate(cx, cy - r * 0.05 + bob);
            ctx.rotate(isAttacking ? nowSec * 18 : 0.4);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(-r * 1.15, -3, r * 2.3, 6);
            ctx.fillStyle = '#f8fafc';
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(r * 1.0, 0, r * 0.48, -Math.PI * 0.45, Math.PI * 0.45);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            ctx.restore();
            return;
        }

        // 6. ALL FLYING UNITS (Ballon, Lavahund, Infernodrache, Drachenbaby, Megamini, Lakaienhorde)
        if (id === 'babydragon' || id === 'minionhorde' || id === 'lavahound' || id === 'lavapup' || id === 'infernodragon' || id === 'balloon' || id === 'megaminion') {
            const flap = Math.sin(nowSec * 16) * r * 0.55;
            if (id === 'balloon') {
                // Wicker Basket + Ropes
                ctx.strokeStyle = '#d97706';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.42, cy + r * 0.4 + bob);
                ctx.lineTo(cx - r * 0.65, cy - r * 0.25 + bob);
                ctx.moveTo(cx + r * 0.42, cy + r * 0.4 + bob);
                ctx.lineTo(cx + r * 0.65, cy - r * 0.25 + bob);
                ctx.stroke();
                ctx.fillStyle = '#92400e';
                ctx.fillRect(cx - r * 0.48, cy + r * 0.35 + bob, r * 0.96, r * 0.58);
                ctx.strokeStyle = '#451a03';
                ctx.strokeRect(cx - r * 0.48, cy + r * 0.35 + bob, r * 0.96, r * 0.58);
                // Striped 3D Hot-Air Balloon Envelope
                this.draw3DSphere(ctx, cx, cy - r * 0.52 + bob, r * 1.15, flash ? '#ffffff' : '#f87171', '#dc2626', '#7f1d1d', '#fde047');
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(cx, cy - r * 0.52 + bob, r * 0.55, r * 1.1, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
                return;
            }
            // Flapping 3D Bat/Dragon Wings
            const wingCol = (id === 'lavahound' || id === 'lavapup') ? '#ea580c'
                : (id === 'infernodragon' ? '#f59e0b'
                : (id === 'babydragon' ? '#10b981'
                : (id === 'megaminion' ? '#60a5fa' : '#4f46e5')));
            ctx.fillStyle = wingCol;
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(cx - r * 1.05, cy + flap + bob, r * 0.82, r * 0.38, -0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx + r * 1.05, cy + flap + bob, r * 0.82, r * 0.38, 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (id === 'lavahound' || id === 'lavapup') {
                this.draw3DSphere(ctx, cx, cy + bob, r * 1.02, flash ? '#ffffff' : '#fb923c', '#7c2d12', '#1c1917', '#facc15');
                // Molten Lava Cracks
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.5, cy - r * 0.2 + bob);
                ctx.lineTo(cx, cy + r * 0.2 + bob);
                ctx.lineTo(cx + r * 0.5, cy - r * 0.2 + bob);
                ctx.stroke();
                // Fiery Eyes
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(cx - r * 0.28, cy - r * 0.38 + bob, r * 0.14, 0, Math.PI * 2);
                ctx.arc(cx + r * 0.28, cy - r * 0.38 + bob, r * 0.14, 0, Math.PI * 2);
                ctx.fill();
            } else if (id === 'infernodragon') {
                // Dragon Body + Barrel Iron Helmet + Glowing Slit
                this.draw3DSphere(ctx, cx, cy + bob, r * 0.94, flash ? '#ffffff' : '#fdba74', '#ea580c', '#431407', '#fde047');
                this.draw3DSphere(ctx, cx, cy - r * 0.55 + bob, r * 0.56, '#94a3b8', '#475569', '#0f172a');
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(cx - r * 0.32, cy - r * 0.58 + bob, r * 0.64, r * 0.16);
            } else if (id === 'megaminion') {
                // Heavy Iron-Plated Flying Minion with Horned Helmet
                this.draw3DSphere(ctx, cx, cy + bob, r * 0.95, flash ? '#ffffff' : '#93c5fd', '#1d4ed8', '#0f172a', '#cbd5e1');
                this.draw3DSphere(ctx, cx, cy - r * 0.52 + bob, r * 0.56, '#f8fafc', '#64748b', '#1e293b');
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(cx - r * 0.65, cy - r * 0.95 + bob, r * 0.2, r * 0.38);
                ctx.fillRect(cx + r * 0.45, cy - r * 0.95 + bob, r * 0.2, r * 0.38);
            } else if (id === 'babydragon') {
                this.draw3DSphere(ctx, cx, cy + bob, r * 0.94, flash ? '#ffffff' : '#6ee7b7', '#059669', '#064e3b', teamPrimary);
                drawFace(cy - r * 0.52 + bob, r * 0.56, '#a7f3d0', '#10b981', '#0f172a');
            } else {
                this.draw3DSphere(ctx, cx, cy + bob, r * 0.88, flash ? '#ffffff' : '#818cf8', '#4338ca', '#1e1b4b', teamPrimary);
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(cx - r * 0.25, cy - r * 0.2 + bob, r * 0.14, 0, Math.PI * 2);
                ctx.arc(cx + r * 0.25, cy - r * 0.2 + bob, r * 0.14, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
            return;
        }

        // 7. SPARKY (Siege Chariot on 4 Wheels with 3 Electric-Blue Charging Rings!)
        if (id === 'sparky') {
            const chargePct = Math.max(0, Math.min(1, 1 - (u.cooldown / u.def.hitSpeed)));
            const chargedRings = chargePct >= 0.98 ? 3 : (chargePct >= 0.66 ? 2 : (chargePct >= 0.33 ? 1 : 0));

            ctx.fillStyle = '#1e293b';
            ctx.fillRect(cx - r * 1.15, cy - r * 0.6, r * 0.36, r * 1.25);
            ctx.fillRect(cx + r * 0.79, cy - r * 0.6, r * 0.36, r * 1.25);
            this.draw3DSphere(ctx, cx, cy, r * 0.96, flash ? '#ffffff' : '#fde047', '#ca8a04', '#713f12', teamPrimary);

            const coilPositions = [0.24, -0.18, -0.6];
            for (let cIdx = 0; cIdx < 3; cIdx++) {
                const ringY = cy + dir * (-r * coilPositions[cIdx]);
                const isLit = cIdx < chargedRings;
                ctx.fillStyle = isLit ? '#38bdf8' : '#475569';
                ctx.strokeStyle = isLit ? '#ffffff' : '#1e293b';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.roundRect(cx - r * 0.5, ringY - 3.5, r * 1.0, 7, 3.5);
                ctx.fill();
                ctx.stroke();
            }

            if (chargePct > 0.12) {
                const orbR = r * (0.22 + chargePct * 0.44);
                const tipY = cy + dir * r * 1.02;
                this.draw3DSphere(ctx, cx, tipY, orbR, '#ffffff', '#38bdf8', '#0284c7');
                if (chargedRings === 3) {
                    ctx.strokeStyle = '#7dd3fc';
                    ctx.lineWidth = 2.4;
                    ctx.beginPath();
                    ctx.arc(cx, tipY, orbR + 4 + Math.sin(nowSec * 25) * 3, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
            ctx.restore();
            return;
        }

        // 7b. MEGA KNIGHT (Heavy Black Spiked Plate Armor, Huge Spiked Mace Fists & Iron Helmet!)
        if (id === 'megaknight') {
            drawFeet('#020617');
            // Heavy Dark Armored Torso with Team Trim
            this.draw3DSphere(ctx, cx, cy - r * 0.05 + bob, r * 1.08, flash ? '#ffffff' : '#64748b', '#1e293b', '#020617', teamPrimary);
            // Gold Belt Buckle
            ctx.fillStyle = '#facc15';
            ctx.fillRect(cx - r * 0.35, cy + r * 0.25 + bob, r * 0.7, r * 0.2);
            // Massive Spiked Iron Mace Gauntlets!
            const fistSwing = isAttacking ? -r * 0.32 : legSwing * 0.55;
            this.draw3DSphere(ctx, cx - r * 1.05, cy + r * 0.05 + bob + fistSwing, r * 0.52, '#94a3b8', '#334155', '#020617', '#e2e8f0');
            this.draw3DSphere(ctx, cx + r * 1.05, cy + r * 0.05 + bob - fistSwing, r * 0.52, '#94a3b8', '#334155', '#020617', '#e2e8f0');
            // Spikes on Mace Fists
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(cx - r * 1.38, cy + r * 0.05 + bob + fistSwing, 3, 0, Math.PI * 2);
            ctx.arc(cx + r * 1.38, cy + r * 0.05 + bob - fistSwing, 3, 0, Math.PI * 2);
            ctx.fill();
            // Dark Visored Knight Helmet with Crest
            this.draw3DSphere(ctx, cx, cy - r * 0.68 + bob, r * 0.62, flash ? '#ffffff' : '#94a3b8', '#1e293b', '#020617');
            ctx.fillStyle = '#020617';
            ctx.fillRect(cx - r * 0.42, cy - r * 0.72 + bob, r * 0.84, r * 0.2);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(cx - r * 0.24, cy - r * 0.66 + bob, r * 0.14, r * 0.08);
            ctx.fillRect(cx + r * 0.1, cy - r * 0.66 + bob, r * 0.14, r * 0.08);
            ctx.restore();
            return;
        }

        // 7c. MAGIC ARCHER (Emerald Tunic, White Spiky Hair & Glowing Cyan Magic Bow!)
        if (id === 'magicarcher') {
            drawFeet('#1e293b');
            this.draw3DSphere(ctx, cx, cy + bob, r * 0.9, flash ? '#ffffff' : '#34d399', '#047857', '#022c22', teamPrimary);
            drawFace(cy - r * 0.52 + bob, r * 0.52);
            // White Spiky Arcane Hair & Green Hood Trim
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.58, cy - r * 0.68 + bob);
            ctx.lineTo(cx - r * 0.25, cy - r * 1.22 + bob);
            ctx.lineTo(cx + r * 0.15, cy - r * 1.28 + bob);
            ctx.lineTo(cx + r * 0.58, cy - r * 0.68 + bob);
            ctx.fill();
            // Glowing Cyan Arcane Bow
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(cx + r * 0.65, cy - r * 0.08 + bob, r * 0.65, -1.15, 1.15);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cx + r * 0.95, cy - r * 0.08 + bob, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            return;
        }

        // 7d. FIRECRACKER (Crimson Bandana, Ponytail & Oversized Firework Bazooka!)
        if (id === 'firecracker') {
            drawFeet('#1e293b');
            this.draw3DSphere(ctx, cx, cy + bob, r * 0.88, flash ? '#ffffff' : '#fb7185', '#be123c', '#4c0519', teamPrimary);
            drawFace(cy - r * 0.52 + bob, r * 0.52);
            // Dark Hair + Bright Red Bandana Headband
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.62 + bob, r * 0.54, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(cx - r * 0.52, cy - r * 0.72 + bob, r * 1.04, r * 0.2);
            // Huge Shoulder-Mounted Bamboo/Iron Firework Bazooka
            ctx.fillStyle = '#b45309';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(cx + r * 0.35, cy + (dir === -1 ? -r * 1.32 : -r * 0.15) + bob, r * 0.45, r * 1.35, 3);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            return;
        }

        // 8. ALL REMAINING GROUND TROOPS (Full Individual 3D Outfits, Helmets, Hair & Weapons)
        drawFeet('#1e293b');
        const paletteMap = {
            knight: ['#93c5fd', '#2563eb', '#1e3a8a', '#fed7aa'],
            giant: ['#fdba74', '#d97706', '#78350f', '#fed7aa'],
            princess: ['#fda4af', '#e11d48', '#881337', '#fed7aa'],
            archers: ['#6ee7b7', '#059669', '#064e3b', '#fed7aa'],
            musketeer: ['#c4b5fd', '#7c3aed', '#4c1d95', '#fed7aa'],
            executioner: ['#c084fc', '#6b21a8', '#1e1b4b', '#1e293b'],
            miner: ['#fde047', '#ca8a04', '#713f12', '#fed7aa'],
            giantskeleton: ['#f8fafc', '#94a3b8', '#334155', '#ffffff'],
            bowler: ['#c4b5fd', '#6d28d9', '#3b0764', '#a78bfa'],
            lumberjack: ['#fda4af', '#be185d', '#831843', '#fed7aa'],
            bandit: ['#5eead4', '#0f766e', '#134e4a', '#fed7aa'],
            hunter: ['#fcd34d', '#b45309', '#78350f', '#fed7aa'],
            guards: ['#f8fafc', '#94a3b8', '#334155', '#f8fafc'],
            goblinbrawler: ['#4ade80', '#15803d', '#14532d', '#86efac'],
            speargoblins: ['#86efac', '#16a34a', '#14532d', '#4ade80'],
            goblin: ['#86efac', '#22c55e', '#14532d', '#4ade80'],
            skarmy: ['#f8fafc', '#cbd5e1', '#475569', '#ffffff'],
            skeleton_token: ['#f8fafc', '#cbd5e1', '#475569', '#ffffff']
        };
        const pal = paletteMap[id] || [teamPrimary, teamDark, '#0f172a', '#fed7aa'];

        if (id === 'bandit' && u.isDashing) {
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy + bob, r * 1.15, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 3D Torso & Detailed Head
        this.draw3DSphere(ctx, cx, cy + bob, r * 0.9, flash ? '#ffffff' : pal[0], pal[1], pal[2], teamPrimary);
        drawFace(cy - r * 0.54 + bob, r * 0.56, pal[3], pal[3] === '#ffffff' ? '#cbd5e1' : '#fdba74');

        if (id === 'knight') {
            // Iron Helmet, Blonde Mustache, Shield & Swinging Broadsword
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.65 + bob, r * 0.56, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#facc15';
            ctx.fillRect(cx - r * 0.28, cy - r * 0.4 + bob, r * 0.56, r * 0.14);
            this.draw3DSphere(ctx, cx - r * 0.82, cy + bob, r * 0.44, '#fde047', '#ca8a04', '#713f12');
            ctx.save();
            ctx.translate(cx + r * 0.78, cy - r * 0.1 + bob);
            ctx.rotate(swingAng);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(-3, -r * 0.95, 6, r * 1.05);
            ctx.restore();
        } else if (id === 'giant') {
            // Big Orange Beard & Giant Fists
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.38 + bob, r * 0.54, 0, Math.PI);
            ctx.fill();
            this.draw3DSphere(ctx, cx - r * 0.9, cy + bob + legSwing * 0.5, r * 0.42, '#fed7aa', '#fdba74', '#9a3412');
            this.draw3DSphere(ctx, cx + r * 0.9, cy + bob - legSwing * 0.5, r * 0.42, '#fed7aa', '#fdba74', '#9a3412');
        } else if (id === 'princess') {
            // Golden Crown & Bow
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.36, cy - r * 0.95 + bob);
            ctx.lineTo(cx, cy - r * 1.32 + bob);
            ctx.lineTo(cx + r * 0.36, cy - r * 0.95 + bob);
            ctx.fill();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx + r * 0.72, cy - r * 0.05 + bob, r * 0.52, -1.1, 1.1);
            ctx.stroke();
        } else if (id === 'archers') {
            // Pink Hair & Bow
            ctx.fillStyle = '#f472b6';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.65 + bob, r * 0.55, Math.PI, 0);
            ctx.fill();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx + r * 0.72, cy - r * 0.05 + bob, r * 0.5, -1.2, 1.2);
            ctx.stroke();
        } else if (id === 'musketeer' || id === 'hunter') {
            ctx.fillStyle = id === 'hunter' ? '#78350f' : '#94a3b8';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.66 + bob, r * 0.58, Math.PI, 0);
            ctx.fill();
            if (id === 'hunter') {
                // Big Bushy Hunter Mustache
                ctx.fillStyle = '#451a03';
                ctx.fillRect(cx - r * 0.42, cy - r * 0.45 + bob, r * 0.84, r * 0.24);
            }
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(cx + r * 0.42, cy + (dir === -1 ? -r * 1.25 : -r * 0.1) + bob, id === 'hunter' ? 7 : 4.5, r * 1.3);
        } else if (id === 'bowler') {
            // Purple Mohawk + Holding Heavy Spiked Boulder
            this.draw3DSphere(ctx, cx, cy + dir * r * 0.78 + bob, r * 0.64, '#e2e8f0', '#64748b', '#1e293b');
        } else if (id === 'lumberjack') {
            // Fur Hat, Glowing Rage Bottle & Woodcutter Axe
            ctx.fillStyle = '#78350f';
            ctx.fillRect(cx - r * 0.52, cy - r * 1.08 + bob, r * 1.04, r * 0.38);
            this.draw3DSphere(ctx, cx - r * 0.76, cy - r * 0.12 + bob, r * 0.36, '#f0abfc', '#d946ef', '#86198f');
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(cx + r * 0.72, cy - r * 0.92 + bob, 5, r * 1.05);
        } else if (id === 'bandit') {
            // Dark Teal Assassin Hood & Black Mask
            ctx.fillStyle = '#134e4a';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.64 + bob, r * 0.58, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(cx - r * 0.42, cy - r * 0.6 + bob, r * 0.84, r * 0.2);
        } else if (id === 'guards') {
            // Iron Helmet, Spear & Breakable Gold-Rimmed Shield
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.66 + bob, r * 0.56, Math.PI, 0);
            ctx.fill();
            if (u.shieldHp && u.shieldHp > 0) {
                this.draw3DSphere(ctx, cx - r * 0.8, cy + bob, r * 0.52, '#f8fafc', '#94a3b8', '#475569', '#fde047');
            }
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(cx + r * 0.72, cy - r * 1.25 + bob, 3.2, r * 1.75);
        } else if (id === 'miner') {
            // Yellow Hard-Hat with Glowing Candle + Digging Shovel
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.66 + bob, r * 0.56, Math.PI, 0);
            ctx.fill();
            this.draw3DSphere(ctx, cx, cy - r * 1.12 + bob, 4.5, '#ffffff', '#facc15', '#ea580c');
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(cx + r * 0.72, cy - r * 0.85 + bob, 4.5, r * 1.15);
        } else if (id === 'giantskeleton') {
            // Dark Captain Hat + Huge Black Bomb with Sparkling Fuse!
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(cx - r * 0.52, cy - r * 1.08 + bob, r * 1.04, r * 0.36);
            this.draw3DSphere(ctx, cx - r * 0.68, cy - r * 0.15 + bob, r * 0.54, '#475569', '#1e293b', '#020617', '#f97316');
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx - r * 0.68, cy - r * 0.72 + bob, 3.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (id === 'executioner') {
            // Black Executioner Mask + Huge Silver Boomerang Axe
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.64 + bob, r * 0.56, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#f8fafc';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(cx + r * 0.88, cy - r * 0.32 + bob, r * 0.48, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else if (id === 'speargoblins' || id === 'goblin' || id === 'goblinbrawler') {
            // Long Pointy Goblin Ears + Spear
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.48, cy - r * 0.55 + bob);
            ctx.lineTo(cx - r * 0.96, cy - r * 0.78 + bob);
            ctx.lineTo(cx - r * 0.44, cy - r * 0.32 + bob);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.48, cy - r * 0.55 + bob);
            ctx.lineTo(cx + r * 0.96, cy - r * 0.78 + bob);
            ctx.lineTo(cx + r * 0.44, cy - r * 0.32 + bob);
            ctx.fill();
            if (id === 'speargoblins') {
                ctx.fillStyle = '#b45309';
                ctx.fillRect(cx + r * 0.68, cy - r * 1.15 + bob, 3, r * 1.5);
            }
        } else if (id === 'darkprince') {
            // Black Armored Bucket Helmet + Spiked Mace + Iron Shield
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(cx - r * 0.52, cy - r * 1.02 + bob, r * 1.04, r * 0.62);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(cx - r * 0.36, cy - r * 0.72 + bob, r * 0.72, 2.5);
            if (u.shieldHp && u.shieldHp > 0) {
                this.draw3DSphere(ctx, cx - r * 0.82, cy + bob, r * 0.52, '#64748b', '#334155', '#0f172a', '#cbd5e1');
            }
            this.draw3DSphere(ctx, cx + r * 0.85, cy - r * 0.55 + bob, r * 0.36, '#94a3b8', '#475569', '#0f172a', '#facc15');
        } else if (id === 'electrodragon') {
            // Electric Cyan Dragon Wings + Glowing Lightning Horns
            const flap = Math.sin(nowSec * 16) * r * 0.38;
            ctx.fillStyle = '#0284c7';
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.35, cy - r * 0.2 + bob);
            ctx.lineTo(cx - r * 1.5, cy - r * 0.9 + flap + bob);
            ctx.lineTo(cx - r * 1.1, cy + r * 0.25 + bob);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.35, cy - r * 0.2 + bob);
            ctx.lineTo(cx + r * 1.5, cy - r * 0.9 + flap + bob);
            ctx.lineTo(cx + r * 1.1, cy + r * 0.25 + bob);
            ctx.fill();
            this.draw3DSphere(ctx, cx, cy - r * 0.35 + bob, r * 0.55, '#bae6fd', '#38bdf8', '#0369a1', '#ffffff');
        } else if (id === 'ramrider') {
            // Charging Ram Horns + Rider with Golden Snare Bola
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx - r * 0.58, cy - r * 0.32 + bob, r * 0.34, Math.PI * 0.5, Math.PI * 1.8);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx + r * 0.58, cy - r * 0.32 + bob, r * 0.34, -Math.PI * 0.8, Math.PI * 0.5);
            ctx.stroke();
            this.draw3DSphere(ctx, cx + r * 0.82, cy - r * 0.65 + bob, r * 0.28, '#fef08a', '#f59e0b', '#b45309');
        } else if (id === 'nightwitch') {
            // Dark Hood + Glowing Purple Battle-Axe Staff
            ctx.fillStyle = '#3b0764';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.66 + bob, r * 0.58, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#64748b';
            ctx.fillRect(cx + r * 0.72, cy - r * 1.25 + bob, 3.2, r * 1.65);
            ctx.fillStyle = '#e879f9';
            ctx.beginPath();
            ctx.arc(cx + r * 0.76, cy - r * 1.05 + bob, r * 0.34, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.fill();
        } else if (id === 'dartgoblin') {
            // Tribal Wooden Mask + Long Bamboo Blowpipe!
            ctx.fillStyle = '#92400e';
            ctx.fillRect(cx - r * 0.45, cy - r * 0.92 + bob, r * 0.9, r * 0.58);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx - r * 0.25, cy - r * 0.72 + bob, 3, 3);
            ctx.fillRect(cx + r * 0.12, cy - r * 0.72 + bob, 3, 3);
            ctx.fillStyle = '#15803d';
            ctx.fillRect(cx + r * 0.55, cy - r * 0.55 + bob, r * 1.15, 3.5);
        } else if (id === 'royalgiant') {
            // Golden Crown + Massive Shoulder Iron Cannon!
            ctx.fillStyle = '#facc15';
            ctx.fillRect(cx - r * 0.45, cy - r * 1.05 + bob, r * 0.9, r * 0.32);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(cx + r * 0.35, cy - r * 0.75 + bob, r * 0.85, r * 0.52);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(cx + r * 0.35, cy - r * 0.75 + bob, r * 0.85, r * 0.52);
        } else if (id === 'firespirit' || id === 'icespirit' || id === 'electrospirit' || id === 'healspirit') {
            // Glowing Elemental Spirits with distinct color & crest!
            const pal = id === 'firespirit' ? ['#fef08a', '#f97316', '#dc2626', '#fde047']
                : (id === 'icespirit' ? ['#e0f2fe', '#7dd3fc', '#0284c7', '#bae6fd']
                : (id === 'healspirit' ? ['#fef9c3', '#fde047', '#ca8a04', '#fef08a']
                : ['#e0f2fe', '#60a5fa', '#1d4ed8', '#93c5fd']));
            this.draw3DSphere(ctx, cx, cy - r * 0.15 + bob, r * 0.78, pal[0], pal[1], pal[2], pal[3]);
            if (id === 'healspirit') {
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(cx, cy - r * 1.15 + bob, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else if (id === 'bat' || id === 'bats') {
            // Fast Flapping Purple Bat Wings!
            const flap = Math.sin(nowSec * 22) * r * 0.5;
            ctx.fillStyle = '#581c87';
            ctx.beginPath();
            ctx.moveTo(cx, cy + bob);
            ctx.lineTo(cx - r * 1.35, cy - r * 0.5 + flap + bob);
            ctx.lineTo(cx - r * 0.7, cy + r * 0.4 + bob);
            ctx.moveTo(cx, cy + bob);
            ctx.lineTo(cx + r * 1.35, cy - r * 0.5 + flap + bob);
            ctx.lineTo(cx + r * 0.7, cy + r * 0.4 + bob);
            ctx.fill();
        } else if (id === 'electrogiant') {
            // Twin glowing Tesla coils on back + steampunk blue goggles + blonde mustache!
            ctx.fillStyle = '#d97706';
            ctx.fillRect(cx - r * 0.85, cy - r * 1.15 + bob, r * 0.35, r * 0.7);
            ctx.fillRect(cx + r * 0.5, cy - r * 1.15 + bob, r * 0.35, r * 0.7);
            this.draw3DSphere(ctx, cx - r * 0.68, cy - r * 1.25 + bob, r * 0.28, '#e0f2fe', '#38bdf8', '#0284c7');
            this.draw3DSphere(ctx, cx + r * 0.68, cy - r * 1.25 + bob, r * 0.28, '#e0f2fe', '#38bdf8', '#0284c7');
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(cx - r * 0.22, cy - r * 0.52 + bob, r * 0.16, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.22, cy - r * 0.52 + bob, r * 0.16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(cx - r * 0.42, cy - r * 0.3 + bob, r * 0.84, r * 0.18);
        } else if (id === 'motherwitch') {
            // Crooked pointed dark-purple witch hat + glowing magenta hex staff!
            ctx.fillStyle = '#3b0764';
            ctx.beginPath();
            ctx.ellipse(cx, cy - r * 0.82 + bob, r * 0.85, r * 0.22, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.48, cy - r * 0.82 + bob);
            ctx.lineTo(cx + r * 0.12, cy - r * 1.65 + bob);
            ctx.lineTo(cx + r * 0.48, cy - r * 0.82 + bob);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(cx - r * 0.14, cy - r * 0.96 + bob, r * 0.28, r * 0.16);
            this.draw3DSphere(ctx, cx + r * 0.78, cy - r * 0.85 + bob, r * 0.26, '#fae8ff', '#d946ef', '#86198f');
        } else if (id === 'elitebarbarians' || id === 'barbarians') {
            // Horned iron Viking helmet (Elite) or Blonde spiky hair + golden handlebar mustache + broadsword!
            if (id === 'elitebarbarians') {
                ctx.fillStyle = '#1e293b';
                ctx.beginPath();
                ctx.arc(cx, cy - r * 0.64 + bob, r * 0.52, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#f1f5f9';
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.45, cy - r * 0.78 + bob);
                ctx.lineTo(cx - r * 0.85, cy - r * 1.25 + bob);
                ctx.lineTo(cx - r * 0.25, cy - r * 0.92 + bob);
                ctx.moveTo(cx + r * 0.45, cy - r * 0.78 + bob);
                ctx.lineTo(cx + r * 0.85, cy - r * 1.25 + bob);
                ctx.lineTo(cx + r * 0.25, cy - r * 0.92 + bob);
                ctx.fill();
            } else {
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.arc(cx, cy - r * 0.68 + bob, r * 0.48, Math.PI, 0);
                ctx.fill();
            }
            ctx.fillStyle = '#facc15';
            ctx.fillRect(cx - r * 0.44, cy - r * 0.42 + bob, r * 0.88, r * 0.18);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(cx + r * 0.55, cy - r * 1.25 + bob, r * 0.22, r * 1.15);
        } else if (id === 'goldenknight' || id === 'archerqueen') {
            // Champion Golden Aura + Swept Gold Hair & Sword (GK) OR Emerald Cape, Tiara & X-Bow (AQ)
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx, cy + bob, r * 1.18, 0, Math.PI * 2);
            ctx.stroke();
            if (id === 'goldenknight') {
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(cx, cy - r * 0.72 + bob, r * 0.56, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(cx + r * 0.58, cy - r * 1.35 + bob, r * 0.24, r * 1.35);
            } else {
                ctx.fillStyle = '#9333ea';
                ctx.beginPath();
                ctx.arc(cx, cy - r * 0.66 + bob, r * 0.48, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - r * 0.35, cy - r * 1.1 + bob, r * 0.7, r * 0.24);
                ctx.fillStyle = '#10b981';
                ctx.fillRect(cx + r * 0.45, cy - r * 0.55 + bob, r * 0.75, r * 0.24);
            }
        } else if (id === 'skeletonking' || id === 'mightyminer' || id === 'monk' || id === 'littleprince' || id === 'guardian') {
            if (id !== 'guardian') {
                ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.arc(cx, cy + bob, r * 1.18, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (id === 'skeletonking') {
                this.draw3DSphere(ctx, cx, cy - r * 0.45 + bob, r * 0.56, '#f1f5f9', '#cbd5e1', '#475569');
                ctx.fillStyle = '#14b8a6';
                ctx.fillRect(cx - r * 0.25, cy - r * 0.52 + bob, 4, 4);
                ctx.fillRect(cx + r * 0.12, cy - r * 0.52 + bob, 4, 4);
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(cx - r * 0.44, cy - r * 1.05 + bob, r * 0.88, r * 0.28);
            } else if (id === 'mightyminer') {
                ctx.fillStyle = '#b45309';
                ctx.beginPath();
                ctx.arc(cx, cy - r * 0.62 + bob, r * 0.52, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(cx, cy - r * 0.8 + bob, r * 0.18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#cbd5e1';
                ctx.beginPath();
                ctx.moveTo(cx + r * 0.45, cy - r * 0.4 + bob);
                ctx.lineTo(cx + r * 1.35, cy - r * 0.15 + bob);
                ctx.lineTo(cx + r * 0.45, cy + r * 0.1 + bob);
                ctx.closePath();
                ctx.fill();
            } else if (id === 'monk') {
                ctx.fillStyle = '#f59e0b';
                ctx.fillRect(cx - r * 0.55, cy - r * 0.3 + bob, r * 1.1, r * 0.85);
                ctx.fillStyle = '#f1f5f9';
                ctx.fillRect(cx - r * 0.32, cy - r * 0.35 + bob, r * 0.64, r * 0.28);
                if (u.monkReflectTimer > 0) {
                    ctx.strokeStyle = '#fde047';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(cx, cy + bob, r * 1.45, 0, Math.PI * 2);
                    ctx.stroke();
                }
            } else if (id === 'littleprince') {
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - r * 0.42, cy - r * 1.08 + bob, r * 0.84, r * 0.34);
                ctx.fillStyle = '#60a5fa';
                ctx.fillRect(cx + r * 0.42, cy - r * 0.5 + bob, r * 0.65, r * 0.22);
            } else {
                // Guardian
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(cx - r * 0.85, cy - r * 0.65 + bob, r * 0.45, r * 0.95);
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(cx - r * 0.18, cy - r * 1.25 + bob, r * 0.36, r * 0.45);
            }
        } else if (id === 'goblinstein' || id === 'goblinstein_monster' || id === 'bossbandit' || id === 'barbarianking') {
            if (id === 'goblinstein') {
                this.draw3DSphere(ctx, cx, cy - r * 0.1 + bob, r * 0.78, '#f8fafc', '#cbd5e1', '#64748b');
                this.draw3DSphere(ctx, cx, cy - r * 0.62 + bob, r * 0.42, '#86efac', '#22c55e', '#15803d');
                ctx.fillStyle = '#22d3ee';
                ctx.beginPath(); ctx.arc(cx + r * 0.52, cy - r * 0.15 + bob, r * 0.24, 0, Math.PI * 2); ctx.fill();
            } else if (id === 'goblinstein_monster') {
                this.draw3DSphere(ctx, cx, cy - r * 0.12 + bob, r * 0.92, '#4ade80', '#16a34a', '#14532d');
                ctx.fillStyle = '#22d3ee';
                ctx.fillRect(cx - r * 0.15, cy - r * 1.15 + bob, r * 0.3, r * 0.45);
            } else if (id === 'bossbandit') {
                this.draw3DSphere(ctx, cx, cy - r * 0.1 + bob, r * 0.82, '#2dd4bf', '#0f766e', '#134e4a');
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - r * 0.45, cy - r * 0.95 + bob, r * 0.9, r * 0.22);
                ctx.fillStyle = '#92400e';
                ctx.fillRect(cx + r * 0.4, cy - r * 0.8 + bob, r * 0.24, r * 1.1);
            } else {
                // Barbarian King
                this.draw3DSphere(ctx, cx, cy - r * 0.1 + bob, r * 0.96, '#fed7aa', '#fb923c', '#9a3412');
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - r * 0.5, cy - r * 1.2 + bob, r * 1.0, r * 0.36);
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(cx + r * 0.55, cy - r * 1.0 + bob, r * 0.25, r * 1.25);
            }
        } else if (id === 'elixirgolem' || id === 'elixirgolemite' || id === 'elixirblob' || id === 'fisherman' || id === 'phoenix' || id === 'phoenix_egg') {
            if (id === 'elixirgolem' || id === 'elixirgolemite' || id === 'elixirblob') {
                this.draw3DSphere(ctx, cx, cy - r * 0.1 + bob, r * 0.9, '#f5d0fe', '#d946ef', '#86198f');
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(cx - r * 0.32, cy - r * 0.25 + bob, r * 0.18, r * 0.18);
                ctx.fillRect(cx + r * 0.14, cy - r * 0.25 + bob, r * 0.18, r * 0.18);
            } else if (id === 'fisherman') {
                this.draw3DSphere(ctx, cx, cy - r * 0.1 + bob, r * 0.82, '#fef08a', '#facc15', '#a16207');
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(cx - r * 0.8, cy - r * 0.2 + bob, r * 0.45, r * 0.35);
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(cx + r * 0.42, cy - r * 0.5 + bob, r * 0.28, r * 0.85);
            } else if (id === 'phoenix') {
                this.draw3DSphere(ctx, cx, cy - r * 0.15 + bob, r * 0.86, '#fef08a', '#f97316', '#c2410c');
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - r * 1.2, cy - r * 0.25 + bob, r * 2.4, r * 0.26);
            } else {
                // Phoenix Egg
                this.draw3DSphere(ctx, cx, cy - r * 0.1, r * 0.78, '#fed7aa', '#fb923c', '#c2410c');
            }
        } else if (id === 'flyingmachine') {
            // Wooden Barrel + Spinning Brass Propeller Rotor + Side Wings!
            ctx.fillStyle = '#b45309';
            ctx.fillRect(cx - r * 0.65, cy - r * 0.55 + bob, r * 1.3, r * 0.95);
            ctx.fillStyle = '#f59e0b';
            const spin = Math.cos(nowSec * 18) * r * 1.25;
            ctx.fillRect(cx - Math.abs(spin), cy - r * 0.98 + bob, Math.abs(spin) * 2, 4);
        } else if (id === 'royalhogs' || id === 'cursedhog') {
            const isC = id === 'cursedhog';
            this.draw3DSphere(ctx, cx, cy - r * 0.1 + bob, r * 0.72, isC ? '#f0abfc' : '#fbcfe8', isC ? '#c026d3' : '#f472b6', isC ? '#701a75' : '#db2777');
            ctx.fillStyle = isC ? '#581c87' : '#facc15';
            ctx.fillRect(cx - r * 0.42, cy - r * 0.82 + bob, r * 0.84, r * 0.26);
        } else if (id === 'icegolem' || id === 'golemite') {
            const isI = id === 'icegolem';
            this.draw3DSphere(ctx, cx, cy - r * 0.12 + bob, r * 0.86, isI ? '#e0f2fe' : '#94a3b8', isI ? '#7dd3fc' : '#64748b', isI ? '#0284c7' : '#334155');
        } else if (id === 'wallbreakers' || id === 'bomber' || id === 'evo_wb_runner') {
            // Aviator cap + blazing iron bomb (or purple Evo bomb)!
            const isEvoRunner = id === 'evo_wb_runner';
            ctx.fillStyle = isEvoRunner ? '#f0abfc' : '#f1f5f9';
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.52 + bob, r * 0.42, 0, Math.PI * 2);
            ctx.fill();
            this.draw3DSphere(
                ctx,
                cx + r * 0.45,
                cy - r * 0.2 + bob,
                r * 0.38,
                isEvoRunner ? '#f0abfc' : '#64748b',
                isEvoRunner ? '#c026d3' : '#1e293b',
                isEvoRunner ? '#581c87' : '#0f172a'
            );
            ctx.fillStyle = isEvoRunner ? '#e879f9' : '#f97316';
            ctx.beginPath();
            ctx.arc(cx + r * 0.45, cy - r * 0.62 + bob, 3.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (id === 'royalghost') {
            ctx.globalAlpha = 0.75;
            this.draw3DSphere(ctx, cx, cy - r * 0.2 + bob, r * 0.78, '#ccfbf1', '#2dd4bf', '#0f766e');
            ctx.fillStyle = '#facc15';
            ctx.fillRect(cx - r * 0.36, cy - r * 1.05 + bob, r * 0.72, r * 0.24);
        } else if (id === 'goblingiant') {
            this.draw3DSphere(ctx, cx, cy - r * 0.15 + bob, r * 0.9, '#86efac', '#22c55e', '#15803d');
            ctx.fillStyle = '#854d0e';
            ctx.fillRect(cx - r * 0.72, cy - r * 0.92 + bob, r * 1.44, r * 0.52);
        }

        // Purple Evolution Aura Ring in 2D mode
        if (u.isEvolved) {
            ctx.strokeStyle = 'rgba(217, 70, 239, 0.92)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(cx, cy + bob, r * 1.24, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Golden Charge Speed Aura (Dark Prince & Ram Rider)
        if (u.isCharged) {
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx, cy + bob, r * 1.15, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Translucent Ice Block Shell when Frozen by Freeze Spell!
        if (u.freezeTimer > 0) {
            ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx - r * 0.95, cy - r * 1.1, r * 1.9, r * 1.85, 6);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    },

    render3DHudOverlay(ctx, rect) {
        const r3d = this.renderer3d;
        if (!r3d || !r3d.ready) return;

        const drawProjectedRing = (gx, gy, radiusTiles, fillStyle, strokeStyle, dashed = false) => {
            const pts = 28;
            ctx.save();
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
                const a = (i / pts) * Math.PI * 2;
                const p = r3d.projectToScreen(gx + Math.cos(a) * radiusTiles, gy + Math.sin(a) * radiusTiles, 0.08);
                if (!p) continue;
                if (i === 0) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
            }
            ctx.closePath();
            if (fillStyle) {
                ctx.fillStyle = fillStyle;
                ctx.fill();
            }
            if (strokeStyle) {
                if (dashed) ctx.setLineDash([5, 4]);
                ctx.strokeStyle = strokeStyle;
                ctx.lineWidth = 2.2;
                ctx.stroke();
                if (dashed) ctx.setLineDash([]);
            }
            ctx.restore();
        };

        const drawProjectedLogRect = (gx, gy, width, length, valid) => {
            const halfW = width / 2;
            const pBL = r3d.projectToScreen(gx - halfW, gy, 0.08);
            const pBR = r3d.projectToScreen(gx + halfW, gy, 0.08);
            const pTR = r3d.projectToScreen(gx + halfW, gy - length, 0.08);
            const pTL = r3d.projectToScreen(gx - halfW, gy - length, 0.08);
            if (!pBL || !pBR || !pTR || !pTL) return;

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(pBL.x, pBL.y);
            ctx.lineTo(pBR.x, pBR.y);
            ctx.lineTo(pTR.x, pTR.y);
            ctx.lineTo(pTL.x, pTL.y);
            ctx.closePath();
            ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.22)' : 'rgba(239, 68, 68, 0.28)';
            ctx.fill();
            ctx.strokeStyle = valid ? '#38bdf8' : '#ef4444';
            ctx.lineWidth = 2.4;
            ctx.stroke();

            // Forward rolling chevrons projected onto the 3D lane
            ctx.strokeStyle = valid ? 'rgba(224, 242, 254, 0.92)' : 'rgba(254, 202, 202, 0.92)';
            ctx.lineWidth = 2.2;
            for (let k = 1; k <= 3; k++) {
                const cy = gy - length * (k * 0.25);
                const cL = r3d.projectToScreen(gx - halfW * 0.48, cy + 0.5, 0.1);
                const cTip = r3d.projectToScreen(gx, cy - 0.55, 0.1);
                const cR = r3d.projectToScreen(gx + halfW * 0.48, cy + 0.5, 0.1);
                if (!cL || !cTip || !cR) continue;
                ctx.beginPath();
                ctx.moveTo(cL.x, cL.y);
                ctx.lineTo(cTip.x, cTip.y);
                ctx.lineTo(cR.x, cR.y);
                ctx.stroke();
            }

            // Crisp starting log bar at bottom edge
            const bL = r3d.projectToScreen(gx - halfW * 0.88, gy, 0.12);
            const bR = r3d.projectToScreen(gx + halfW * 0.88, gy, 0.12);
            if (bL && bR) {
                ctx.strokeStyle = valid ? '#ffffff' : '#fca5a5';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(bL.x, bL.y);
                ctx.lineTo(bR.x, bR.y);
                ctx.stroke();
            }
            ctx.restore();
        };

        // 1. Card Placement Preview & Spell/Building Range Ring on 3D Floor
        if (this.selectedCardIndex !== null && this.pointerGrid && this.pointerGrid.gy >= 0 && this.pointerGrid.gy <= GRID_H - 0.05) {
            const card = this.playerHand[this.selectedCardIndex];
            if (card) {
                const gx = this.pointerGrid.gx;
                const gy = this.pointerGrid.gy;
                const valid = this.isValidDeployZone('player', gx, gy, card);
                if (card.type === 'spell_log') {
                    drawProjectedLogRect(gx, gy, card.width || 3.9, card.rollDistance || 10.1, valid);
                } else {
                    const isSpell = card.type && card.type.startsWith('spell');
                    const previewRad = isSpell ? (card.radius || 2.5) : (card.type === 'building' && card.range > 0 ? card.range : (card.radius || 0.75));
                    drawProjectedRing(
                        gx, gy, previewRad,
                        valid ? 'rgba(56, 189, 248, 0.16)' : 'rgba(239, 68, 68, 0.22)',
                        valid ? '#38bdf8' : '#ef4444'
                    );
                    if (card.type === 'building' && card.minRange) {
                        drawProjectedRing(gx, gy, card.minRange, null, '#fbbf24', true);
                    }
                    if (!isSpell) {
                        drawProjectedRing(
                            gx, gy, card.radius || 0.65,
                            valid ? 'rgba(56, 189, 248, 0.5)' : 'rgba(239, 68, 68, 0.6)',
                            '#ffffff'
                        );
                    }
                    // Evo Cannon Barrage: show all 9 projected purple bomb drop zones on the 3D arena floor while aiming!
                    const evoSt = typeof this.getEvoCycleState === 'function' ? this.getEvoCycleState('player', card.id) : null;
                    if (card.id === 'cannon' && evoSt && evoSt.ready) {
                        const bRad = (EVO_DEFS.cannon && EVO_DEFS.cannon.barrageRadius) || 2.0;
                        const pts = getEvoCannonBarragePoints('player', gx, gy);
                        for (const pt of pts) {
                            drawProjectedRing(
                                pt.gx, pt.gy, bRad,
                                valid ? 'rgba(192, 38, 211, 0.22)' : 'rgba(239, 68, 68, 0.14)',
                                valid ? '#e879f9' : '#fca5a5'
                            );
                            drawProjectedRing(
                                pt.gx, pt.gy, 0.38,
                                valid ? 'rgba(240, 171, 252, 0.72)' : 'rgba(252, 165, 165, 0.5)',
                                valid ? '#f5d0fe' : '#fecaca',
                                true
                            );
                        }
                    }
                }
            }
        }

        // 1a. Evo Cannon Barrage in-flight bomb ground reticles (shrinking impact rings on 3D floor)
        if (Array.isArray(this.projectiles) && this.projectiles.length > 0) {
            for (const p of this.projectiles) {
                if (p.kind !== 'evo_cannon_bomb') continue;
                const bRad = p.radius || 2.0;
                const prog = (p.delay || 0) > 0 ? 0 : Math.min(1, (p.elapsed || 0) / (p.fallDuration || 0.44));
                drawProjectedRing(p.tx, p.ty, bRad, 'rgba(192, 38, 211, 0.18)', '#e879f9', true);
                drawProjectedRing(p.tx, p.ty, Math.max(0.22, bRad * (1 - prog)), null, '#f5d0fe');
            }
        }

        // 1b. Pending Spell Spawn-Time Indicators & Deploy Clocks on 3D Floor
        if (Array.isArray(this.pendingSpells) && this.pendingSpells.length > 0) {
            for (const ps of this.pendingSpells) {
                const isPlayer = ps.team === 'player';
                if (ps.card.type === 'spell_log') {
                    const len = ps.card.rollDistance || 10.1;
                    drawProjectedLogRect(ps.gx, ps.gy, ps.card.width || 3.9, isPlayer ? len : -len, isPlayer);
                } else {
                    drawProjectedRing(
                        ps.gx, ps.gy, ps.card.radius || 2.5,
                        isPlayer ? 'rgba(56, 189, 248, 0.18)' : 'rgba(248, 113, 113, 0.22)',
                        isPlayer ? '#38bdf8' : '#f87171',
                        true
                    );
                }
                const pt = r3d.projectToScreen(ps.gx, ps.gy, 1.35);
                if (pt) {
                    this.drawDeployClock(ctx, pt.x, pt.y, 16, ps.timer, ps.maxTimer || 0.5);
                    if (ps.card.icon) {
                        ctx.save();
                        ctx.font = '15px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(ps.card.icon, pt.x, pt.y - 20);
                        ctx.restore();
                    }
                }
            }
        }

        // 2. Tapped Building Firing Range Ring
        if (this.selectedArenaBuilding && this.selectedArenaBuilding.hp > 0 && this.units.includes(this.selectedArenaBuilding)) {
            const sb = this.selectedArenaBuilding;
            drawProjectedRing(
                sb.gx, sb.gy, sb.def.range,
                sb.team === 'player' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(248, 113, 113, 0.14)',
                sb.team === 'player' ? '#38bdf8' : '#f87171'
            );
            if (sb.def.minRange) {
                drawProjectedRing(sb.gx, sb.gy, sb.def.minRange, null, '#fbbf24', true);
            }
        }

        // 3. Projected Tower HP Bars
        for (const t of this.towers) {
            if (t.destroyed) continue;
            const hTop = t.kind === 'king' ? 5.6 : 4.5;
            const pt = r3d.projectToScreen(t.gx, t.gy, hTop);
            if (!pt) continue;
            const barW = t.kind === 'king' ? 62 : 50;
            this.drawHealthBar(pt.x, pt.y, barW, 6.5, t.hp, t.maxHp, t.team, true);
        }

        // 4. Projected Unit & Building HP Bars, Shields, Stealth Rings, Electro Field & Deploy Clocks
        const nowHudSec = performance.now() * 0.001;
        for (const u of this.units) {
            if (u.hp <= 0 || u.isEvoGhostSkeleton) continue;
            if (u.bkGrabActive && Array.isArray(u.bkGrabTargets)) {
                const kingPt = r3d.projectToScreen(u.gx, u.gy, 1.45);
                if (kingPt) {
                    ctx.save();
                    for (const t of u.bkGrabTargets) {
                        const enemy = t.unit;
                        if (!enemy || enemy.hp <= 0) continue;
                        const ePt = r3d.projectToScreen(enemy.gx, enemy.gy, enemy.def && enemy.def.flying ? 2.0 : 0.8);
                        if (!ePt) continue;
                        ctx.strokeStyle = '#38bdf8';
                        ctx.shadowColor = '#0284c7';
                        ctx.shadowBlur = 12;
                        ctx.lineWidth = 3.2;
                        ctx.beginPath();
                        ctx.moveTo(kingPt.x, kingPt.y);
                        ctx.lineTo(ePt.x, ePt.y);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }
            if (u.bkSlashAnimTimer > 0) {
                const alpha = Math.max(0, Math.min(1, u.bkSlashAnimTimer / 0.36));
                const sPt = r3d.projectToScreen(u.gx, u.gy + (u.bkGrabDir || -1) * 0.9, 1.1);
                if (sPt) {
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.strokeStyle = '#fef08a';
                    ctx.shadowColor = '#f59e0b';
                    ctx.shadowBlur = 16;
                    ctx.lineWidth = 8 * alpha + 2;
                    const baseAng = (u.bkGrabDir || -1) < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
                    ctx.beginPath();
                    ctx.arc(sPt.x, sPt.y, 44 + (1 - alpha) * 18, baseAng - 1.15, baseAng + 1.15);
                    ctx.stroke();
                    ctx.restore();
                }
            }
            if (u.fishHookActive && u.fishHookTarget) {
                const fPt = r3d.projectToScreen(u.gx, u.gy, 1.1);
                const tPt = r3d.projectToScreen(u.fishHookTarget.gx, u.fishHookTarget.gy, 0.9);
                if (fPt && tPt) {
                    ctx.save();
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.shadowColor = '#38bdf8';
                    ctx.shadowBlur = 10;
                    ctx.lineWidth = 3.5;
                    ctx.setLineDash([6, 4]);
                    ctx.beginPath();
                    ctx.moveTo(fPt.x, fPt.y);
                    ctx.lineTo(tPt.x, tPt.y);
                    ctx.stroke();
                    ctx.restore();
                }
            }
            if (u.def.id === 'phoenix_egg' && u.eggHatchTimer > 0) {
                drawProjectedRing(u.gx, u.gy, 1.1, 'rgba(249, 115, 22, 0.22)', '#fb923c', true);
                const ePt = r3d.projectToScreen(u.gx, u.gy, 2.2);
                if (ePt) {
                    ctx.save();
                    ctx.font = 'bold 11px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'rgba(124, 45, 18, 0.88)';
                    ctx.beginPath();
                    ctx.roundRect(ePt.x - 24, ePt.y - 20, 48, 16, 6);
                    ctx.fill();
                    ctx.fillStyle = '#fed7aa';
                    ctx.fillText(`🥚 ${u.eggHatchTimer.toFixed(1)}s`, ePt.x, ePt.y - 8);
                    ctx.restore();
                }
            }
            if (u.monkReflectTimer > 0) {
                const pulse = 0.82 + Math.sin(nowHudSec * 10) * 0.18;
                drawProjectedRing(u.gx, u.gy, 1.75, `rgba(250, 204, 21, ${(0.24 * pulse).toFixed(3)})`, '#fde047', false);
                drawProjectedRing(u.gx, u.gy, 1.45, null, '#ffffff', true);
            }
            if (u.def.id === 'skeletonking' && (u.soulCount || 0) > 0) {
                const maxSouls = u.def.abilityMaxSouls || 16;
                const soulRatio = Math.min(1, u.soulCount / maxSouls);
                drawProjectedRing(u.gx, u.gy, 1.15 + soulRatio * 0.45, `rgba(45, 212, 191, ${(0.12 + soulRatio * 0.16).toFixed(3)})`, '#2dd4bf', true);
                const sPt = r3d.projectToScreen(u.gx, u.gy, 3.0);
                if (sPt) {
                    ctx.save();
                    ctx.font = 'bold 11px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
                    ctx.beginPath();
                    ctx.roundRect(sPt.x - 24, sPt.y - 22, 48, 16, 6);
                    ctx.fill();
                    ctx.fillStyle = '#5eead4';
                    ctx.fillText(`👻 ${u.soulCount}/${maxSouls}`, sPt.x, sPt.y - 10);
                    ctx.restore();
                }
            }
            if (u.def.id === 'goblinstein' && u.lightningLinkTimer > 0) {
                const ax = u.monsterAnchorX !== undefined ? u.monsterAnchorX : u.gx;
                const ay = u.monsterAnchorY !== undefined ? u.monsterAnchorY : u.gy;
                const p1 = r3d.projectToScreen(u.gx, u.gy, 1.35);
                const p2 = r3d.projectToScreen(ax, ay, 1.65);
                drawProjectedRing(ax, ay, 2.0, 'rgba(34, 211, 238, 0.16)', '#22d3ee', true);
                if (p1 && p2) {
                    ctx.save();
                    ctx.strokeStyle = '#67e8f9';
                    ctx.shadowColor = '#06b6d4';
                    ctx.shadowBlur = 14;
                    ctx.lineWidth = 4.2;
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    const segs = 6;
                    for (let s = 1; s < segs; s++) {
                        const frac = s / segs;
                        const jitter = Math.sin(nowHudSec * 38 + s * 2.1) * 11;
                        ctx.lineTo(p1.x + (p2.x - p1.x) * frac + jitter, p1.y + (p2.y - p1.y) * frac + jitter * 0.5);
                    }
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                    ctx.restore();
                }
            }
            if (u.def.id === 'barbarianking') {
                const maxR = u.def.kingRageMax || 4;
                const curR = u.bkRageCharges || 0;
                if (u.bkPermanentRage) {
                    const pulse = 0.8 + Math.sin(nowHudSec * 10) * 0.2;
                    drawProjectedRing(u.gx, u.gy, 1.6, `rgba(217, 70, 239, ${(0.22 * pulse).toFixed(3)})`, '#e879f9', false);
                }
                const bkPt = r3d.projectToScreen(u.gx, u.gy, 3.25);
                if (bkPt) {
                    ctx.save();
                    ctx.font = 'bold 11px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = u.bkPermanentRage ? 'rgba(134, 25, 143, 0.88)' : 'rgba(15, 23, 42, 0.82)';
                    ctx.beginPath();
                    ctx.roundRect(bkPt.x - 27, bkPt.y - 22, 54, 16, 6);
                    ctx.fill();
                    ctx.fillStyle = u.bkPermanentRage ? '#f5d0fe' : '#fbbf24';
                    ctx.fillText(u.bkPermanentRage ? '👑 WUT!' : `🔥 ${curR}/${maxR}`, bkPt.x, bkPt.y - 10);
                    ctx.restore();
                }
            }
            if (u.def.id === 'bossbandit' && u.abilityChargesLeft !== null && u.abilityChargesLeft > 0) {
                const bbPt = r3d.projectToScreen(u.gx, u.gy, 2.85);
                if (bbPt) {
                    ctx.save();
                    ctx.font = 'bold 11px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
                    ctx.beginPath();
                    ctx.roundRect(bbPt.x - 21, bbPt.y - 22, 42, 16, 6);
                    ctx.fill();
                    ctx.fillStyle = '#5eead4';
                    ctx.fillText(`💨 ${u.abilityChargesLeft}×`, bbPt.x, bbPt.y - 10);
                    ctx.restore();
                }
            }
            if (u.def.reflectZapDmg > 0 && u.deployTimer <= 0) {
                const eRad = u.def.reflectRadius || 2.8;
                const pulse = 0.8 + Math.sin(nowHudSec * 9) * 0.2;
                drawProjectedRing(u.gx, u.gy, eRad, `rgba(56, 189, 248, ${(0.13 * pulse).toFixed(3)})`, '#38bdf8', true);
                drawProjectedRing(u.gx, u.gy, eRad * 0.96, null, 'rgba(186, 230, 253, 0.72)', false);
                // Animated electric sparks orbiting the Electro Giant's field edge
                for (let s = 0; s < 3; s++) {
                    const ang = nowHudSec * 3.2 + (s * Math.PI * 2) / 3;
                    const sp = r3d.projectToScreen(u.gx + Math.cos(ang) * eRad, u.gy + Math.sin(ang) * eRad, 0.14);
                    if (sp) {
                        ctx.save();
                        ctx.fillStyle = '#e0f2fe';
                        ctx.shadowColor = '#38bdf8';
                        ctx.shadowBlur = 8;
                        ctx.beginPath();
                        ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.restore();
                    }
                }
            }
            if (u.cloakTimer > 0) {
                drawProjectedRing(u.gx, u.gy, (u.def.radius || 0.45) * 1.9, 'rgba(16, 185, 129, 0.2)', '#34d399', true);
            } else if (u.gkDashActive) {
                drawProjectedRing(u.gx, u.gy, (u.def.radius || 0.45) * 2.1, 'rgba(250, 204, 21, 0.22)', '#fde047', false);
            }
            if (u.isEvolved && u.def.id === 'knight' && u.isMoving && u.deployTimer <= 0) {
                drawProjectedRing(u.gx, u.gy, (u.def.radius || 0.45) * 2.15, 'rgba(192, 38, 211, 0.24)', '#e879f9', false);
            }
            if (u.hasEvoFireShield && u.shieldHp > 0) {
                drawProjectedRing(u.gx, u.gy, (u.def.radius || 0.45) * 2.35, 'rgba(249, 115, 22, 0.18)', '#f0abfc', true);
            }
            const elev = u.def.flying ? 3.95 : (u.def.type === 'building' ? 2.55 : (u.isJumping ? 5.15 : Math.max(2.25, (u.def.radius || 0.42) * 4.35)));
            const pt = r3d.projectToScreen(u.gx, u.gy, elev);
            if (!pt) continue;

            if (u.deployTimer > 0 && u.maxDeployTimer > 0) {
                this.drawDeployClock(ctx, pt.x, pt.y + 8, 15, u.deployTimer, u.maxDeployTimer);
            }

            if (u.cloakTimer > 0) {
                ctx.save();
                ctx.font = "900 11px 'Nunito', sans-serif";
                ctx.textAlign = 'center';
                ctx.fillStyle = '#6ee7b7';
                ctx.strokeStyle = '#064e3b';
                ctx.lineWidth = 3;
                const cloakTxt = `🫥 ${u.cloakTimer.toFixed(1)}s`;
                ctx.strokeText(cloakTxt, pt.x, pt.y - 10);
                ctx.fillText(cloakTxt, pt.x, pt.y - 10);
                ctx.restore();
            }

            if (u.hp < u.maxHp || u.hp > u.maxHp || u.isEvolved || u.def.type === 'building' || (u.shieldHp && u.shieldHp > 0)) {
                const bw = Math.max(24, Math.min(48, (u.def.radius || 0.4) * 58));
                this.drawHealthBar(pt.x, pt.y, bw, 4.5, u.hp, u.maxHp, u.team, false);
                if (u.shieldHp && u.shieldHp > 0) {
                    this.drawHealthBar(pt.x, pt.y - 6, bw, 3.8, u.shieldHp, u.maxShieldHp || u.shieldHp, u.hasEvoFireShield ? 'evo_shield' : 'shield', false);
                }
                if (u.isEvolved) {
                    ctx.save();
                    ctx.font = "900 10px 'Nunito', sans-serif";
                    ctx.textAlign = 'right';
                    ctx.fillStyle = '#f0abfc';
                    ctx.strokeStyle = '#4a044e';
                    ctx.lineWidth = 2.5;
                    ctx.strokeText('💎', pt.x - bw / 2 - 2, pt.y + 4.5);
                    ctx.fillText('💎', pt.x - bw / 2 - 2, pt.y + 4.5);
                    ctx.restore();
                }
            }
        }

        // 5. Projected Floating Text (+1 👑, SUDDEN DEATH!, Elixir Warnings)
        for (const ef of this.effects) {
            if (ef.type !== 'text') continue;
            const pt = r3d.projectToScreen(ef.gx, ef.gy, 2.2 + (1 - ef.alpha) * 1.8);
            if (!pt) continue;
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, ef.alpha));
            ctx.font = "900 16px 'Lilita One', sans-serif";
            ctx.textAlign = 'center';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#0f172a';
            ctx.strokeText(ef.text, pt.x, pt.y);
            ctx.fillStyle = ef.color || '#ffffff';
            ctx.fillText(ef.text, pt.x, pt.y);
            ctx.restore();
        }
    },

    drawHealthBar(cx, cy, w, h, hp, maxHp, team, showHpText = false) {
        const ctx = this.ctx;
        const pct = Math.max(0, Math.min(1, hp / maxHp));
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(cx - w / 2 - 1, cy - 1, w + 2, h + 2);
        ctx.fillStyle = team === 'evo_shield'
            ? '#e879f9'
            : (team === 'shield' ? '#e2e8f0' : (team === 'player' ? '#3b82f6' : '#ef4444'));
        ctx.fillRect(cx - w / 2, cy, w * pct, h);
        // Evo P.E.K.K.A Overheal (> 100% max HP) shimmering purple overlay!
        if (hp > maxHp && maxHp > 0 && team !== 'shield' && team !== 'evo_shield') {
            const overPct = Math.max(0, Math.min(1, (hp - maxHp) / (maxHp * 0.3)));
            ctx.fillStyle = '#e879f9';
            ctx.fillRect(cx - w / 2, cy, w * overPct, h);
        }

        if (showHpText && hp > 0) {
            const hpLabel = Math.ceil(hp).toLocaleString('de-DE');
            ctx.save();
            ctx.font = "900 10px 'Nunito', sans-serif";
            ctx.textAlign = 'center';
            ctx.fillStyle = '#000000';
            ctx.fillText(hpLabel, cx + 1, cy - 2.5);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(hpLabel, cx, cy - 3.5);
            ctx.restore();
        }
    },
    });
}
