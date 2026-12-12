// --- AUTHENTIC CLASH ROYALE KING'S JOURNEY (KÖNIGSREISE) & TOWER LEVELS 1–16 ---
// Exact Clash Royale Tower HP/Damage tables (Levels 1–16), Card Max Level 16,
// authentic rarity starting levels (Common 1, Rare 3, Epic 6, Legendary 9),
// King Levels 1–75, and Tower Power unlock milestones (2, 4, 6, 8, 10, 14, 18, 22, 26, 30, 34, 38, 42, 54, 75).

import { sfx } from './audio.js';
import { CHEST_DEFS } from './chests.js';

export const MAX_CARD_LEVEL = 16;
export const MAX_KING_LEVEL = 75;
export const MAX_TOWER_LEVEL = 16;

export const RARITY_START_LEVEL = {
    common: 1,
    rare: 3,
    epic: 6,
    legendary: 9,
    champion: 11
};

// Exact official Clash Royale Princess Tower & King Tower stats (Levels 1–16)
export const TOWER_LEVEL_STATS = {
    1:  { princessHp: 1400, kingHp: 2400, dmg: 50 },
    2:  { princessHp: 1512, kingHp: 2568, dmg: 54 },
    3:  { princessHp: 1624, kingHp: 2736, dmg: 58 },
    4:  { princessHp: 1750, kingHp: 2904, dmg: 62 },
    5:  { princessHp: 1890, kingHp: 3096, dmg: 67 },
    6:  { princessHp: 2030, kingHp: 3312, dmg: 72 },
    7:  { princessHp: 2184, kingHp: 3528, dmg: 78 },
    8:  { princessHp: 2352, kingHp: 3768, dmg: 84 },
    9:  { princessHp: 2534, kingHp: 4008, dmg: 90 },
    10: { princessHp: 2786, kingHp: 4392, dmg: 99 },
    11: { princessHp: 3052, kingHp: 4824, dmg: 109 },
    12: { princessHp: 3346, kingHp: 5304, dmg: 119 },
    13: { princessHp: 3668, kingHp: 5832, dmg: 131 },
    14: { princessHp: 4032, kingHp: 6408, dmg: 144 },
    15: { princessHp: 4424, kingHp: 7032, dmg: 158 },
    16: { princessHp: 4858, kingHp: 7704, dmg: 173 }
};

// Exact Clash Royale King's Journey King Level -> Tower Power Level unlock map
export const TOWER_UNLOCK_KING_LEVELS = {
    1: 1,
    2: 2,
    4: 3,
    6: 4,
    8: 5,
    10: 6,
    14: 7,
    18: 8,
    22: 9,
    26: 10,
    30: 11,
    34: 12,
    38: 13,
    42: 14,
    54: 15,
    75: 16
};

// XP needed to advance FROM level L to L+1 (calibrated to feel snappy & rewarding across 70 cards up to Lv. 16)
export function getXpStepForKingLevel(level) {
    const lv = Math.max(1, Math.min(MAX_KING_LEVEL, Math.floor(level)));
    if (lv >= MAX_KING_LEVEL) return 0;
    if (lv <= 5) return 20 + (lv - 1) * 15;          // 20..80
    if (lv <= 14) return 100 + (lv - 6) * 35;        // 100..380
    if (lv <= 30) return 420 + (lv - 15) * 65;       // 420..1395
    if (lv <= 42) return 1500 + (lv - 31) * 180;     // 1500..3480
    if (lv <= 54) return 3800 + (lv - 43) * 350;     // 3800..7650
    return 8000 + (lv - 55) * 500;                   // 8000..17500
}

// Precompute cumulative XP thresholds for King Levels 1..75
const CUMULATIVE_XP = [0, 0]; // index = kingLevel (1-based)
for (let lv = 1; lv < MAX_KING_LEVEL; lv++) {
    CUMULATIVE_XP[lv + 1] = CUMULATIVE_XP[lv] + getXpStepForKingLevel(lv);
}

export function getKingLevelXpThreshold(level) {
    const lv = Math.max(1, Math.min(MAX_KING_LEVEL, Math.floor(level)));
    return CUMULATIVE_XP[lv] || 0;
}

export function getKingLevelFromXp(xp) {
    const totalXp = Math.max(0, Number(xp) || 0);
    let lv = 1;
    for (let i = 2; i <= MAX_KING_LEVEL; i++) {
        if (totalXp >= CUMULATIVE_XP[i]) lv = i;
        else break;
    }
    return lv;
}

export function getTowerPowerForKingLevel(kingLevel) {
    const kl = Math.max(1, Math.min(MAX_KING_LEVEL, Math.floor(kingLevel || 1)));
    let towerLv = 1;
    for (const [reqKl, tLv] of Object.entries(TOWER_UNLOCK_KING_LEVELS)) {
        if (kl >= Number(reqKl)) {
            towerLv = Math.max(towerLv, tLv);
        }
    }
    return towerLv;
}

export function getTowerStatsForLevel(towerLevel) {
    const lv = Math.max(1, Math.min(MAX_TOWER_LEVEL, Math.round(towerLevel || 1)));
    return TOWER_LEVEL_STATS[lv] || TOWER_LEVEL_STATS[11];
}

// Authentic Clash Royale–style XP granted when upgrading a card to `newLevel` (2..16)
export function getCardUpgradeXp(newLevel) {
    const map = {
        2: 12,
        3: 18,
        4: 28,
        5: 42,
        6: 65,
        7: 100,
        8: 150,
        9: 225,
        10: 340,
        11: 520,
        12: 800,
        13: 1250,
        14: 2000,
        15: 4500,
        16: 9000
    };
    return map[newLevel] || Math.max(12, newLevel * 30);
}

export function getKingsJourneyMilestones() {
    const list = [];
    for (let lv = 2; lv <= MAX_KING_LEVEL; lv++) {
        const towerUnlock = TOWER_UNLOCK_KING_LEVELS[lv] || null;
        let reward;
        if (lv === 75) {
            reward = { type: 'chest', tier: 'legendary_king', icon: '👑', title: CHEST_DEFS.legendary_king.name };
        } else if (lv === 54 || lv === 42) {
            reward = { type: 'chest', tier: 'mega_lightning', icon: '⚡', title: CHEST_DEFS.mega_lightning.name };
        } else if (towerUnlock && towerUnlock >= 10) {
            reward = { type: 'chest', tier: 'magic', icon: '✨', title: CHEST_DEFS.magic.name };
        } else if (towerUnlock && towerUnlock >= 6) {
            reward = { type: 'chest', tier: 'giant', icon: '🎁', title: CHEST_DEFS.giant.name };
        } else if (towerUnlock) {
            reward = { type: 'chest', tier: 'gold_lucky', icon: '🏆', title: CHEST_DEFS.gold_lucky.name };
        } else if (lv % 5 === 0) {
            const jokers = Math.min(250, 20 + Math.floor(lv / 5) * 15);
            reward = { type: 'joker', val: jokers, icon: '🃏', title: `${jokers}x Karten-Joker` };
        } else if (lv % 4 === 0) {
            const gems = Math.min(350, 25 + Math.floor(lv / 4) * 15);
            reward = { type: 'gems', val: gems, icon: '💎', title: `${gems} Juwelen` };
        } else if (lv % 3 === 0) {
            const chestTier = lv >= 45 ? 'lightning' : (lv >= 25 ? 'epic' : 'lucky');
            reward = { type: 'chest', tier: chestTier, icon: '🎁', title: (CHEST_DEFS[chestTier] || CHEST_DEFS.lucky).name };
        } else {
            const gold = Math.min(25000, 400 + lv * 220);
            reward = { type: 'gold', val: gold, icon: '🪙', title: `${gold.toLocaleString('de-DE')} Gold` };
        }

        list.push({
            kingLevel: lv,
            xpRequired: getKingLevelXpThreshold(lv),
            towerUnlock,
            towerStats: towerUnlock ? getTowerStatsForLevel(towerUnlock) : null,
            ...reward
        });
    }
    return list;
}

export function attachKingsJourneyMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        getKingLevel() {
            return getKingLevelFromXp(this.kingXp || 0);
        },

        getTowerPowerLevel() {
            return getTowerPowerForKingLevel(this.getKingLevel());
        },

        getKingXpProgress() {
            const totalXp = Math.max(0, Number(this.kingXp) || 0);
            const kingLevel = getKingLevelFromXp(totalXp);
            const curFloor = getKingLevelXpThreshold(kingLevel);
            const isMax = kingLevel >= MAX_KING_LEVEL;
            const step = isMax ? 1 : Math.max(1, getXpStepForKingLevel(kingLevel));
            const inLevel = isMax ? step : Math.max(0, totalXp - curFloor);
            const pct = isMax ? 100 : Math.min(100, Math.round((inLevel / step) * 100));
            return { kingLevel, totalXp, inLevel, step, pct, isMax };
        },

        getUnclaimedKingsJourneyCount() {
            if (!Array.isArray(this.claimedKingMilestones)) this.claimedKingMilestones = [];
            const kl = this.getKingLevel();
            return getKingsJourneyMilestones().filter(m => kl >= m.kingLevel && !this.claimedKingMilestones.includes(m.kingLevel)).length;
        },

        openKingsJourneyModal() {
            const modal = document.getElementById('kings-journey-modal');
            if (!modal) return;
            sfx.playClick?.();
            this.renderKingsJourneyModal();
            modal.classList.remove('hidden');
        },

        closeKingsJourneyModal() {
            const modal = document.getElementById('kings-journey-modal');
            if (modal) modal.classList.add('hidden');
            sfx.playChime?.('G5', '32n', -14);
        },

        renderKingsJourneyModal() {
            if (!Array.isArray(this.claimedKingMilestones)) this.claimedKingMilestones = [];
            const prog = this.getKingXpProgress();
            const towerLv = this.getTowerPowerLevel();
            const stats = getTowerStatsForLevel(towerLv);
            const milestones = getKingsJourneyMilestones();

            // Find next tower upgrade milestone
            const nextTowerMs = milestones.find(m => m.towerUnlock && m.towerUnlock > towerLv) || null;

            const klEl = document.getElementById('kj-king-level');
            const xpTextEl = document.getElementById('kj-xp-text');
            const xpBarEl = document.getElementById('kj-xp-bar');
            const towerLvEl = document.getElementById('kj-tower-level');
            const kingStatEl = document.getElementById('kj-king-tower-stats');
            const princessStatEl = document.getElementById('kj-princess-tower-stats');
            const nextTowerHintEl = document.getElementById('kj-next-tower-hint');

            if (klEl) klEl.textContent = `${prog.kingLevel}`;
            if (xpTextEl) xpTextEl.textContent = prog.isMax ? 'MAX LEVEL (75)' : `${prog.inLevel.toLocaleString('de-DE')} / ${prog.step.toLocaleString('de-DE')} XP`;
            if (xpBarEl) xpBarEl.style.width = `${Math.max(4, prog.pct)}%`;
            if (towerLvEl) towerLvEl.textContent = `Turm-Kraft Level ${towerLv} / ${MAX_TOWER_LEVEL}`;
            if (kingStatEl) kingStatEl.textContent = `❤️ ${stats.kingHp.toLocaleString('de-DE')} • ⚔️ ${stats.dmg}`;
            if (princessStatEl) princessStatEl.textContent = `❤️ ${stats.princessHp.toLocaleString('de-DE')} • ⚔️ ${stats.dmg}`;
            if (nextTowerHintEl) {
                nextTowerHintEl.textContent = nextTowerMs
                    ? `Nächstes Turm-Upgrade (Lv. ${nextTowerMs.towerUnlock}) bei Königs-Level ${nextTowerMs.kingLevel}`
                    : '👑 Maximale Turm-Kraft (Level 16) erreicht!';
            }

            const listEl = document.getElementById('kj-milestones-list');
            if (!listEl) return;

            listEl.innerHTML = milestones.map(m => {
                const unlocked = prog.kingLevel >= m.kingLevel;
                const claimed = this.claimedKingMilestones.includes(m.kingLevel);
                const isTower = Boolean(m.towerUnlock);

                let statusBtn = `<span class="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/10 font-clash text-[10px] text-slate-400">🔒 Lv. ${m.kingLevel}</span>`;
                if (claimed) {
                    statusBtn = `<span class="px-2.5 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 font-clash text-[10px] text-emerald-300">✅ Abgeholt</span>`;
                } else if (unlocked) {
                    statusBtn = `<button type="button" onclick="game.claimKingsJourneyMilestone(${m.kingLevel})" class="px-3 py-1.5 rounded-xl bg-gradient-to-b from-emerald-400 to-green-600 hover:from-emerald-300 hover:to-green-500 border-b-2 border-green-800 font-clash text-[11px] text-white cursor-pointer active:translate-y-0.5 animate-pulse">Abholen!</button>`;
                }

                const cardBorder = isTower
                    ? (unlocked && !claimed ? 'bg-gradient-to-r from-amber-900/75 via-yellow-900/45 to-slate-900 border-2 border-amber-300 shadow-lg' : 'bg-gradient-to-r from-amber-950/60 to-slate-900/90 border border-amber-400/50')
                    : (unlocked && !claimed ? 'bg-sky-950/70 border border-sky-400/70' : 'bg-slate-900/85 border border-white/10');

                const towerBanner = isTower
                    ? `<div class="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/50 text-[10px] font-black text-amber-200">
                           🏰 Turm-Upgrade Lv. ${m.towerUnlock}: 👑 ${m.towerStats.kingHp.toLocaleString('de-DE')} HP • 🏹 ${m.towerStats.princessHp.toLocaleString('de-DE')} HP • ⚔️ ${m.towerStats.dmg}
                       </div>`
                    : '';

                return `
                    <div class="rounded-2xl p-2.5 ${cardBorder} flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-10 h-10 rounded-xl ${isTower ? 'bg-gradient-to-br from-amber-400 to-orange-600 border-yellow-200' : 'bg-gradient-to-br from-indigo-500 to-purple-700 border-sky-300/50'} border-2 flex flex-col items-center justify-center shrink-0 shadow">
                                <span class="text-[8px] font-black text-white/90 leading-none">LVL</span>
                                <span class="font-clash text-sm text-white leading-none">${m.kingLevel}</span>
                            </div>
                            <div class="min-w-0">
                                <div class="font-clash text-xs text-white truncate">${m.icon} ${m.title}</div>
                                <div class="text-[10px] font-bold text-slate-400">Ab ${m.xpRequired.toLocaleString('de-DE')} Gesamt-XP</div>
                                ${towerBanner}
                            </div>
                        </div>
                        <div class="shrink-0">${statusBtn}</div>
                    </div>
                `;
            }).join('');
        },

        claimKingsJourneyMilestone(kingLevel) {
            if (!Array.isArray(this.claimedKingMilestones)) this.claimedKingMilestones = [];
            const lv = Number(kingLevel);
            const ms = getKingsJourneyMilestones().find(m => m.kingLevel === lv);
            if (!ms) return false;
            if (this.getKingLevel() < lv) {
                sfx.playError?.();
                this.showToast?.(`🔒 Erreiche zuerst Königs-Level ${lv}!`);
                return false;
            }
            if (this.claimedKingMilestones.includes(lv)) return false;

            this.claimedKingMilestones.push(lv);

            if (ms.type === 'gold') {
                this.gold += ms.val;
                sfx.playTowerDestroy?.();
                this.showToast?.(`👑 Königsreise Lv. ${lv}: +${ms.val.toLocaleString('de-DE')} Gold!`);
            } else if (ms.type === 'gems') {
                this.gems += ms.val;
                sfx.playTowerDestroy?.();
                this.showToast?.(`👑 Königsreise Lv. ${lv}: +${ms.val} Juwelen!`);
            } else if (ms.type === 'joker') {
                sfx.playTowerDestroy?.();
                this.openJokerPicker?.(ms.val);
                this.showToast?.(`👑 Königsreise Lv. ${lv}: +${ms.val}x Karten-Joker!`);
            } else if (ms.type === 'chest') {
                const def = CHEST_DEFS[ms.tier] || CHEST_DEFS.lucky;
                this.triggerChestModal?.({
                    tier: ms.tier,
                    name: `Königsreise Lv. ${lv}: ${def.name}`,
                    icon: def.icon
                });
            }

            if (ms.towerUnlock) {
                this.showToast?.(`🏰 Turm-Kraft Level ${ms.towerUnlock} freigeschaltet! (👑 ${ms.towerStats.kingHp} HP / 🏹 ${ms.towerStats.princessHp} HP)`);
            }

            this.renderKingsJourneyModal();
            this.updateLobbyUI?.();
            if (typeof window.saveGameData === 'function') window.saveGameData();
            return true;
        }
    });
}
