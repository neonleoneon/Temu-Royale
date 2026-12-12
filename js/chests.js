import { CARD_DEFS } from './cards.js';

export const CHEST_DEFS = {
    free: {
        tier: 'free',
        name: 'Holz-Truhe',
        subtitle: 'Tägliches Geschenk',
        cost: 0,
        currency: 'free',
        startStars: 1,
        cardStacks: 2,
        goldRange: [160, 320],
        bonusGemsRange: [5, 10],
        baseCards: 26,
        rarityWeights: { common: 0.72, rare: 0.24, epic: 0.038, legendary: 0.002 },
        guaranteedRarity: null,
        upgradeBonus: 0,
        accentBorder: 'border-emerald-400',
        cardBg: 'from-slate-900/90 to-emerald-950/60',
        badgeText: '1⭐–5⭐'
    },
    lucky: {
        tier: 'lucky',
        name: 'Silber-Truhe',
        subtitle: 'Solider Karten-Nachschub',
        cost: 350,
        currency: 'gold',
        startStars: 1,
        cardStacks: 2,
        goldRange: [110, 220],
        bonusGemsRange: null,
        baseCards: 44,
        rarityWeights: { common: 0.68, rare: 0.26, epic: 0.055, legendary: 0.005 },
        guaranteedRarity: null,
        upgradeBonus: 0.02,
        accentBorder: 'border-slate-400',
        cardBg: 'from-slate-800/90 to-slate-950/90',
        badgeText: '44+ Karten'
    },
    gold_lucky: {
        tier: 'gold_lucky',
        name: 'Gold-Truhe',
        subtitle: 'Garantiert Seltene Karten',
        cost: 1100,
        currency: 'gold',
        startStars: 2,
        cardStacks: 3,
        goldRange: [380, 680],
        bonusGemsRange: null,
        baseCards: 120,
        rarityWeights: { common: 0.54, rare: 0.34, epic: 0.105, legendary: 0.015 },
        guaranteedRarity: 'rare',
        upgradeBonus: 0.05,
        accentBorder: 'border-yellow-400',
        cardBg: 'from-amber-900/60 to-slate-950/90',
        badgeText: '120+ Karten'
    },
    giant: {
        tier: 'giant',
        name: 'Riesen-Truhe',
        subtitle: 'Riesiger Upgrade-Stapel!',
        cost: 2800,
        currency: 'gold',
        startStars: 2,
        cardStacks: 3,
        goldRange: [850, 1500],
        bonusGemsRange: null,
        baseCards: 360,
        rarityWeights: { common: 0.58, rare: 0.36, epic: 0.052, legendary: 0.008 },
        guaranteedRarity: 'rare',
        upgradeBonus: 0.07,
        accentBorder: 'border-orange-400',
        cardBg: 'from-orange-900/60 to-slate-950/90',
        badgeText: '360+ Karten'
    },
    epic: {
        tier: 'epic',
        name: 'Epische Truhe',
        subtitle: 'Nur Epische Karten!',
        cost: 6000,
        currency: 'gold',
        startStars: 3,
        cardStacks: 4,
        goldRange: [0, 0],
        bonusGemsRange: null,
        baseCards: 72,
        rarityWeights: { common: 0, rare: 0, epic: 1.0, legendary: 0 },
        guaranteedRarity: 'epic',
        upgradeBonus: 0.06,
        accentBorder: 'border-fuchsia-400',
        cardBg: 'from-fuchsia-950/85 to-purple-950/95',
        badgeText: '100% Episch'
    },
    magic: {
        tier: 'magic',
        name: 'Magie-Truhe',
        subtitle: 'Garantiert Episch • 22% Legendär',
        cost: 200,
        currency: 'gems',
        startStars: 3,
        cardStacks: 4,
        goldRange: [1800, 3000],
        bonusGemsRange: null,
        baseCards: 260,
        rarityWeights: { common: 0.42, rare: 0.34, epic: 0.19, legendary: 0.05 },
        guaranteedRarity: 'epic',
        legendaryChance: 0.22,
        upgradeBonus: 0.09,
        accentBorder: 'border-purple-300',
        cardBg: 'from-purple-800/85 to-indigo-950/95',
        badgeText: '260+ Karten'
    },
    lightning: {
        tier: 'lightning',
        name: 'Blitz-Truhe',
        subtitle: 'Hohe Kartenmenge • 45% Legendär',
        cost: 380,
        currency: 'gems',
        startStars: 3,
        cardStacks: 4,
        goldRange: [2800, 4500],
        bonusGemsRange: null,
        baseCards: 460,
        rarityWeights: { common: 0.38, rare: 0.34, epic: 0.21, legendary: 0.07 },
        guaranteedRarity: 'epic',
        legendaryChance: 0.45,
        upgradeBonus: 0.11,
        accentBorder: 'border-cyan-300',
        cardBg: 'from-cyan-800/80 via-blue-900/90 to-slate-950',
        badgeText: '460+ Karten'
    },
    mega_lightning: {
        tier: 'mega_lightning',
        name: 'Mega-Blitz-Truhe',
        subtitle: 'Garantiert 1× Legendär + 850+ Karten!',
        cost: 900,
        currency: 'gems',
        startStars: 4,
        cardStacks: 5,
        goldRange: [5500, 8500],
        bonusGemsRange: null,
        baseCards: 880,
        rarityWeights: { common: 0.35, rare: 0.33, epic: 0.23, legendary: 0.09 },
        guaranteedRarity: 'legendary',
        upgradeBonus: 0.12,
        accentBorder: 'border-sky-200',
        cardBg: 'from-sky-600/85 via-indigo-800/90 to-purple-950',
        badgeText: '1× Legendär!'
    },
    legendary_king: {
        tier: 'legendary_king',
        name: 'Legendäre Königs-Truhe',
        subtitle: '2× Legendär garantiert + 1.300+ Karten!',
        cost: 1500,
        currency: 'gems',
        startStars: 4,
        cardStacks: 6,
        goldRange: [8500, 13000],
        bonusGemsRange: null,
        baseCards: 1350,
        rarityWeights: { common: 0.30, rare: 0.32, epic: 0.26, legendary: 0.12 },
        guaranteedRarity: 'legendary',
        guaranteedLegendaryCount: 2,
        upgradeBonus: 0.14,
        accentBorder: 'border-yellow-200',
        cardBg: 'from-amber-600/90 via-rose-700/90 to-purple-950',
        badgeText: '2× Legendär!'
    }
};

export const SHOP_CHEST_ORDER = [
    'free',
    'lucky',
    'gold_lucky',
    'giant',
    'epic',
    'magic',
    'lightning',
    'mega_lightning',
    'legendary_king'
];

// Diminishing realistic Clash Royale Lucky Drop upgrade chances per tap
const BASE_STAR_UPGRADE_ODDS = {
    1: 0.38, // 1★ -> 2★
    2: 0.24, // 2★ -> 3★
    3: 0.14, // 3★ -> 4★
    4: 0.07  // 4★ -> 5★ (rare true jackpot!)
};

const STAR_REWARD_MULTIPLIER = {
    1: 1.0,
    2: 1.35,
    3: 1.85,
    4: 2.5,
    5: 3.8
};

export function getChestUpgradeChance(tier, currentStars) {
    if (currentStars >= 5) return 0;
    const def = CHEST_DEFS[tier] || CHEST_DEFS.lucky;
    const base = BASE_STAR_UPGRADE_ODDS[currentStars] || 0.07;
    return Math.min(0.65, base + (def.upgradeBonus || 0));
}

function randInt(min, max) {
    return min + Math.floor(Math.random() * (Math.max(0, max - min) + 1));
}

function pickCardByRarity(rarity, excludeIds = new Set()) {
    const pool = CARD_DEFS.filter(c => c.rarity === rarity && !excludeIds.has(c.id));
    if (pool.length > 0) return pool[Math.floor(Math.random() * pool.length)];
    const fallback = CARD_DEFS.filter(c => c.rarity === rarity);
    if (fallback.length > 0) return fallback[Math.floor(Math.random() * fallback.length)];
    return CARD_DEFS[Math.floor(Math.random() * CARD_DEFS.length)];
}

function rollRarity(weights) {
    const r = Math.random();
    let acc = 0;
    for (const rar of ['legendary', 'epic', 'rare', 'common']) {
        acc += (weights[rar] || 0);
        if (r < acc) return rar;
    }
    return 'common';
}

// Build realistic multi-item Clash Royale chest loot (Gold + multiple card stacks, never infinite-currency exploit!)
export function buildChestRewards(tier, finalStars, arenaBonusLevel = 1) {
    const def = CHEST_DEFS[tier] || CHEST_DEFS.lucky;
    const starMult = STAR_REWARD_MULTIPLIER[finalStars] || 1.0;
    const arenaScale = 1 + Math.min(0.85, Math.max(0, (arenaBonusLevel - 1) * 0.12));
    const rewards = [];

    // 1. Gold reward (always strictly below Gold purchase cost for Gold-bought chests -> no infinite gold exploit!)
    if (def.goldRange && def.goldRange[1] > 0) {
        let goldVal = Math.round(randInt(def.goldRange[0], def.goldRange[1]) * (0.85 + (starMult - 1) * 0.35) * arenaScale);
        if (def.currency === 'gold' && def.cost > 0) {
            // Hard economic cap: Gold cashback from a Gold-bought chest never exceeds 75% of its purchase price!
            goldVal = Math.min(goldVal, Math.round(def.cost * 0.72));
        }
        rewards.push({
            type: 'gold',
            rarity: 'common',
            icon: '🪙',
            val: goldVal,
            amount: `+${goldVal.toLocaleString('de-DE')} Gold`,
            name: `${finalStars}⭐ Gold-Schatz`
        });
    }

    // 2. Small bonus Gems ONLY on Free Wooden Chest (never on Gem-bought chests -> no infinite gem exploit!)
    if (def.bonusGemsRange && def.currency === 'free') {
        const gemVal = randInt(def.bonusGemsRange[0], def.bonusGemsRange[1]) + (finalStars >= 4 ? 2 : 0);
        rewards.push({
            type: 'gems',
            rarity: 'rare',
            icon: '💎',
            val: gemVal,
            amount: `+${gemVal} Juwelen`,
            name: `${finalStars}⭐ Juwelen-Bonus`
        });
    }

    // 3. Multiple card stacks with realistic Clash Royale rarity progression (Common -> Rare -> Epic -> Legendary)
    const stackCount = def.cardStacks || 3;
    const totalBudget = Math.round(def.baseCards * starMult * arenaScale);
    const chosenRarities = [];

    const guaranteedLegs = def.guaranteedLegendaryCount || (def.guaranteedRarity === 'legendary' ? 1 : 0);
    for (let i = 0; i < guaranteedLegs; i++) chosenRarities.push('legendary');

    if (guaranteedLegs === 0 && def.legendaryChance && Math.random() < Math.min(0.9, def.legendaryChance * (1 + (finalStars - def.startStars) * 0.35))) {
        chosenRarities.push('legendary');
    } else if (guaranteedLegs === 0 && finalStars === 5 && def.tier !== 'epic') {
        // 5★ Jackpot grants a guaranteed Legendary!
        chosenRarities.push('legendary');
    }

    if (def.guaranteedRarity === 'epic' && !chosenRarities.includes('epic')) {
        chosenRarities.push('epic');
    }
    if (def.guaranteedRarity === 'rare' && !chosenRarities.includes('rare')) {
        chosenRarities.push('rare');
    }

    // Champion drop chance in high-tier chests (Legendary King / Mega Lightning / 5★ jackpot)
    if ((def.tier === 'legendary_king' && Math.random() < 0.65) ||
        (def.tier === 'mega_lightning' && Math.random() < 0.35) ||
        (finalStars === 5 && Math.random() < 0.45)) {
        chosenRarities.push('champion');
    }

    while (chosenRarities.length < stackCount) {
        chosenRarities.push(rollRarity(def.rarityWeights));
    }

    // Sort reveal order: Common -> Rare -> Epic -> Legendary -> Champion (most exciting card last!)
    const order = { common: 0, rare: 1, epic: 2, legendary: 3, champion: 4 };
    chosenRarities.sort((a, b) => (order[a] ?? 0) - (order[b] ?? 0));

    const usedIds = new Set();
    const rarityShareWeight = { common: 1.0, rare: 0.42, epic: 0.14, legendary: 0.03, champion: 0.02 };
    const totalWeight = chosenRarities.reduce((s, r) => s + (rarityShareWeight[r] || 0.5), 0) || 1;

    for (const rar of chosenRarities) {
        const card = pickCardByRarity(rar, usedIds);
        usedIds.add(card.id);

        let qty;
        if (rar === 'champion') {
            qty = Math.max(1, Math.min(3, finalStars >= 5 ? 2 : 1));
        } else if (rar === 'legendary') {
            qty = Math.max(1, Math.min(6, Math.round((totalBudget / 420) * (finalStars >= 5 ? 1.8 : 1))));
        } else if (rar === 'epic') {
            qty = Math.max(2, Math.round((totalBudget * (rarityShareWeight.epic / totalWeight)) * (def.tier === 'epic' ? 1.1 : 1)));
        } else if (rar === 'rare') {
            qty = Math.max(5, Math.round(totalBudget * (rarityShareWeight.rare / totalWeight)));
        } else {
            qty = Math.max(12, Math.round(totalBudget * (rarityShareWeight.common / totalWeight)));
        }

        const rarLabels = {
            common: 'Gewöhnlich',
            rare: 'Selten',
            epic: 'Episch',
            legendary: 'Legendär',
            champion: 'Champion'
        };

        rewards.push({
            type: 'card',
            rarity: rar,
            cardId: card.id,
            icon: card.icon,
            val: qty,
            amount: `x${qty.toLocaleString('de-DE')} ${card.name}`,
            name: `${rarLabels[rar] || 'Karte'} • ${finalStars}⭐`
        });
    }

    return rewards;
}

// High-craft illustrated SVG treasure chests for every single chest tier!
export function renderChestSvg(tier = 'lucky', sizeClass = 'w-14 h-14') {
    const palettes = {
        free: {
            bodyTop: '#b45309', bodyBot: '#78350f', lidTop: '#d97706', lidBot: '#92400e',
            band: '#94a3b8', bandDark: '#475569', gem: '#34d399', glow: '#6ee7b7'
        },
        lucky: {
            bodyTop: '#94a3b8', bodyBot: '#475569', lidTop: '#cbd5e1', lidBot: '#64748b',
            band: '#e2e8f0', bandDark: '#334155', gem: '#38bdf8', glow: '#7dd3fc'
        },
        gold_lucky: {
            bodyTop: '#f59e0b', bodyBot: '#92400e', lidTop: '#fde047', lidBot: '#d97706',
            band: '#fef08a', bandDark: '#78350f', gem: '#ef4444', glow: '#fca5a5'
        },
        giant: {
            bodyTop: '#c2410c', bodyBot: '#7c2d12', lidTop: '#fb923c', lidBot: '#9a3412',
            band: '#fcd34d', bandDark: '#78350f', gem: '#38bdf8', glow: '#bae6fd'
        },
        epic: {
            bodyTop: '#7e22ce', bodyBot: '#3b0764', lidTop: '#c084fc', lidBot: '#6b21a8',
            band: '#facc15', bandDark: '#713f12', gem: '#f472b6', glow: '#fbcfe8'
        },
        magic: {
            bodyTop: '#6d28d9', bodyBot: '#2e1065', lidTop: '#a78bfa', lidBot: '#5b21b6',
            band: '#fde047', bandDark: '#854d0e', gem: '#e879f9', glow: '#f5d0fe'
        },
        lightning: {
            bodyTop: '#0284c7', bodyBot: '#0c4a6e', lidTop: '#38bdf8', lidBot: '#0369a1',
            band: '#fef08a', bandDark: '#713f12', gem: '#22d3ee', glow: '#a5f3fc'
        },
        mega_lightning: {
            bodyTop: '#1d4ed8', bodyBot: '#1e1b4b', lidTop: '#60a5fa', lidBot: '#1d4ed8',
            band: '#fde047', bandDark: '#92400e', gem: '#38bdf8', glow: '#e0f2fe'
        },
        legendary_king: {
            bodyTop: '#be123c', bodyBot: '#4c0519', lidTop: '#fbbf24', lidBot: '#b45309',
            band: '#fef08a', bandDark: '#78350f', gem: '#2dd4bf', glow: '#99f6e4'
        }
    };
    const p = palettes[tier] || palettes.lucky;
    const uid = `ch_${tier}_${Math.floor(Math.random() * 100000)}`;
    const hasCrown = tier === 'legendary_king';
    const hasBolts = tier === 'lightning' || tier === 'mega_lightning';
    const hasRunes = tier === 'magic' || tier === 'epic';

    return `
        <svg viewBox="0 0 96 96" class="${sizeClass} drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)] shrink-0" aria-hidden="true">
            <defs>
                <linearGradient id="${uid}_lid" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${p.lidTop}"/>
                    <stop offset="100%" stop-color="${p.lidBot}"/>
                </linearGradient>
                <linearGradient id="${uid}_body" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${p.bodyTop}"/>
                    <stop offset="100%" stop-color="${p.bodyBot}"/>
                </linearGradient>
                <linearGradient id="${uid}_band" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${p.band}"/>
                    <stop offset="100%" stop-color="${p.bandDark}"/>
                </linearGradient>
            </defs>
            <!-- Soft Shadow -->
            <ellipse cx="48" cy="85" rx="34" ry="7" fill="rgba(0,0,0,0.45)"/>
            <!-- Chest Base Body -->
            <rect x="13" y="45" width="70" height="36" rx="8" fill="url(#${uid}_body)" stroke="#0f172a" stroke-width="3.2"/>
            <!-- Curved Chest Lid -->
            <path d="M11 46 C11 24 22 18 48 18 C74 18 85 24 85 46 Z" fill="url(#${uid}_lid)" stroke="#0f172a" stroke-width="3.2" stroke-linejoin="round"/>
            <!-- Glossy Top Highlight -->
            <path d="M22 27 C32 22 64 22 74 27" stroke="rgba(255,255,255,0.45)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
            <!-- Vertical Metal Straps -->
            <rect x="23" y="21" width="9" height="60" rx="2.5" fill="url(#${uid}_band)" stroke="#0f172a" stroke-width="2.2"/>
            <rect x="64" y="21" width="9" height="60" rx="2.5" fill="url(#${uid}_band)" stroke="#0f172a" stroke-width="2.2"/>
            <!-- Horizontal Rim Band -->
            <rect x="11" y="42" width="74" height="9" rx="3" fill="url(#${uid}_band)" stroke="#0f172a" stroke-width="2.4"/>
            <!-- Center Lock Shield -->
            <path d="M40 39 H56 V53 C56 59 48 63 48 63 C48 63 40 59 40 53 Z" fill="url(#${uid}_band)" stroke="#0f172a" stroke-width="2.5"/>
            <!-- Glowing Gem / Keyhole -->
            <polygon points="48,43 53,50 48,57 43,50" fill="${p.gem}" stroke="#0f172a" stroke-width="1.6"/>
            <circle cx="46.5" cy="48.5" r="1.6" fill="${p.glow}"/>
            ${hasCrown ? `
                <path d="M33 21 L30 7 L41 15 L48 4 L55 15 L66 7 L63 21 Z" fill="#fde047" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
                <circle cx="48" cy="14" r="2.6" fill="#2dd4bf"/>
            ` : ''}
            ${hasBolts ? `
                <polygon points="15,12 22,12 18,22 24,22 13,34 16,24 11,24" fill="#fef08a" stroke="#0f172a" stroke-width="1.6"/>
                <polygon points="78,10 85,10 81,20 87,20 76,32 79,22 74,22" fill="#fef08a" stroke="#0f172a" stroke-width="1.6"/>
            ` : ''}
            ${hasRunes ? `
                <circle cx="48" cy="30" r="3.5" fill="${p.glow}" opacity="0.85"/>
                <circle cx="36" cy="64" r="2.2" fill="${p.glow}" opacity="0.7"/>
                <circle cx="60" cy="64" r="2.2" fill="${p.glow}" opacity="0.7"/>
            ` : ''}
        </svg>
    `;
}
