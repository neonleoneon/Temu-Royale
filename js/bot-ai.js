// --- TACTICAL CLASH ROYALE BOT AI ---
// Implements authentic Clash Royale micro & macro plays:
//   - Curated Meta Decks scaled by Trophy Arena (Hog 2.6, Log Bait, Golem Beatdown,
//     PEKKA Bridge Spam, Giant Double Prince, LavaLoon, RG Control, Splashyard,
//     MK Zap Bait, X-Bow 3.0, Electro Giant Beatdown, Royal Hogs Queen, etc.)
//   - Trophy-scaled skill curve (Beginner -> Intermediate -> Pro)
//   - 4-3 / 4-2 anti-wincon center building pulls (both Princess Towers fire + separates support)
//   - Kiting heavy melee units (PEKKA, Mega Knight, Prince, Mini PEKKA, E-Barbs) to center/opposite lane
//   - Tank & Spank: assassinating ranged/splash support behind enemy tanks
//   - Tornado King Tower activation against Hog Rider / Miner / Balloon / Giant
//   - Positive elixir trades & role counter-matrix (anti-air, swarm clear, tank killers, stun resets)
//   - Smart Spell Value (tower finishers, swarm clear, multi-target + tower "Fireball value", offensive Freeze/Rage)
//   - Opposite-lane punish when player commits heavy elixir (>=6) in the back
//   - Macro Beatdown (heavy tanks behind King Tower at 8.5+ elixir) + Tank+Support layering + Counterpushing
//   - Anti-spell split-lane cycling & smart Champion ability timing

import {
    CARD_DEFS,
    GRID_W,
    GRID_H,
    RIVER_Y,
    BRIDGE_LEFT_X,
    BRIDGE_RIGHT_X,
} from './cards.js';

export const BOT_META_DECKS = [
    // Starter-friendly classic decks (minTrophies: 0)
    {
        name: 'Giant Classic',
        minTrophies: 0,
        cards: ['giant', 'musketeer', 'knight', 'archers', 'minipekka', 'arrows', 'fireball', 'cannon']
    },
    {
        name: 'Hog 2.6 Cycle',
        minTrophies: 0,
        cards: ['hogrider', 'musketeer', 'cannon', 'icegolem', 'skeletons', 'icespirit', 'fireball', 'thelog']
    },
    {
        name: 'Classic Log Bait',
        minTrophies: 200,
        cards: ['goblinbarrel', 'princess', 'knight', 'infernotower', 'skarmy', 'rocket', 'thelog', 'icespirit']
    },
    {
        name: 'Giant Double Prince',
        minTrophies: 300,
        cards: ['giant', 'prince', 'darkprince', 'megaminion', 'ewiz', 'miner', 'fireball', 'zap']
    },
    {
        name: 'PEKKA Bridge Spam',
        minTrophies: 600,
        cards: ['pekka', 'bandit', 'royalghost', 'ewiz', 'magicarcher', 'ramrider', 'poison', 'zap']
    },
    {
        name: 'Golem Beatdown',
        minTrophies: 600,
        cards: ['golem', 'nightwitch', 'babydragon', 'megaminion', 'lumberjack', 'lightning', 'tornado', 'barbarians']
    },
    {
        name: 'LavaLoon Beatdown',
        minTrophies: 800,
        cards: ['lavahound', 'balloon', 'megaminion', 'babydragon', 'bats', 'guards', 'fireball', 'zap']
    },
    {
        name: 'Royal Giant Control',
        minTrophies: 800,
        cards: ['royalgiant', 'hunter', 'darkprince', 'ewiz', 'electrospirit', 'skeletons', 'fireball', 'thelog']
    },
    {
        name: 'Splashyard Control',
        minTrophies: 1000,
        cards: ['graveyard', 'icewizard', 'babydragon', 'valkyrie', 'bombtower', 'tornado', 'poison', 'skeletons']
    },
    {
        name: 'Mega Knight Zap Bait',
        minTrophies: 1000,
        cards: ['megaknight', 'infernodragon', 'miner', 'bats', 'speargoblins', 'wallbreakers', 'snowball', 'zap']
    },
    {
        name: 'X-Bow 3.0 Siege',
        minTrophies: 1200,
        cards: ['xbow', 'tesla', 'archers', 'knight', 'skeletons', 'electrospirit', 'fireball', 'thelog']
    },
    {
        name: 'LumberLoon Freeze',
        minTrophies: 1200,
        cards: ['balloon', 'lumberjack', 'bowler', 'infernodragon', 'babydragon', 'freeze', 'tornado', 'snowball']
    },
    {
        name: 'Electro Giant Beatdown',
        minTrophies: 1500,
        cards: ['electrogiant', 'babydragon', 'goldenknight', 'bomber', 'cannon', 'tornado', 'lightning', 'icespirit']
    },
    {
        name: 'Royal Hogs Queen Cycle',
        minTrophies: 1500,
        cards: ['royalhogs', 'valkyrie', 'cannon', 'archerqueen', 'icegolem', 'skeletons', 'fireball', 'thelog']
    },
    {
        name: 'E-Barbs Bridge Control',
        minTrophies: 1200,
        cards: ['elitebarbarians', 'motherwitch', 'bandit', 'magicarcher', 'goblincage', 'healspirit', 'fireball', 'zap']
    }
];

// Card role classification sets for fast tactical evaluation
const HEAVY_TANKS = new Set([
    'golem', 'giant', 'lavahound', 'pekka', 'megaknight', 'electrogiant',
    'giantskeleton', 'goblingiant', 'royalgiant'
]);

const FAST_WINCONS_PUNISH = new Set([
    'hogrider', 'ramrider', 'royalhogs', 'wallbreakers', 'balloon',
    'elitebarbarians', 'bandit', 'prince', 'darkprince', 'lumberjack', 'goldenknight'
]);

const TOWER_DIRECT_SPELLS = new Set([
    'goblinbarrel', 'graveyard', 'miner'
]);

const SMALL_SPELLS = new Set([
    'thelog', 'zap', 'arrows', 'snowball'
]);

const MEDIUM_HEAVY_SPELLS = new Set([
    'fireball', 'poison', 'rocket', 'lightning'
]);

const STUN_RESET_CARDS = new Set([
    'zap', 'ewiz', 'electrospirit', 'electrodragon', 'icespirit', 'freeze', 'snowball'
]);

const TANK_KILLERS = new Set([
    'infernotower', 'infernodragon', 'pekka', 'minipekka', 'hunter',
    'elitebarbarians', 'lumberjack', 'prince', 'barbarians', 'skarmy', 'guards', 'archerqueen'
]);

const MINI_TANKS_KITERS = new Set([
    'icegolem', 'knight', 'valkyrie', 'darkprince', 'royalghost', 'bandit',
    'goldenknight', 'lumberjack', 'minipekka', 'guards', 'skeletons', 'icespirit', 'electrospirit'
]);

const SPLASH_TROOPS = new Set([
    'valkyrie', 'wizard', 'babydragon', 'executioner', 'bomber', 'bowler',
    'firecracker', 'princess', 'darkprince', 'megaknight', 'witch', 'icewizard',
    'bombtower', 'firespirit', 'electrospirit', 'motherwitch'
]);

const SIEGE_BUILDINGS = new Set(['xbow', 'mortar']);

const CHARGE_OR_INFERNO_THREATS = new Set([
    'prince', 'darkprince', 'ramrider', 'sparky', 'infernodragon', 'infernotower', 'megaknight'
]);

const HIGH_VALUE_SUPPORT = new Set([
    'wizard', 'witch', 'musketeer', 'executioner', 'magicarcher', 'firecracker',
    'princess', 'motherwitch', 'archerqueen', 'ewiz', 'icewizard', 'nightwitch',
    'dartgoblin', 'flyingmachine', 'sparky', 'electrodragon', 'bowler'
]);

const SPLITTABLE_CYCLE_CARDS = new Set([
    'skeletons', 'archers', 'speargoblins', 'royalhogs', 'wallbreakers', 'bats', 'guards'
]);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function isSpellCard(card) {
    return Boolean(card && card.type && card.type.startsWith('spell'));
}

export function canCardHitAir(card) {
    if (!card) return false;
    if (card.type === 'spell_log') return false;
    if (isSpellCard(card)) {
        return card.id !== 'goblinbarrel' && card.id !== 'graveyard';
    }
    return card.targetType === 'all';
}

export function isSwarmUnit(u) {
    if (!u || !u.def) return false;
    return (u.def.count || 1) >= 3 || u.def.id === 'skeletons' || u.def.id === 'bats' ||
        u.def.id === 'skarmy' || u.def.id === 'minionhorde' || u.def.id === 'speargoblins' ||
        u.def.id === 'barbarians' || u.def.id === 'royalhogs' || u.def.id === 'goblin_unit' ||
        u.def.id === 'skeleton_unit' || u.def.id === 'bat_unit';
}

export function isTankUnit(u) {
    if (!u || !u.def) return false;
    return HEAVY_TANKS.has(u.def.id) || (u.maxHp || u.def.hp || 0) >= 2200;
}

export function isWinConUnit(u) {
    if (!u || !u.def) return false;
    return u.def.targetType === 'buildings' || u.def.id === 'miner' || u.def.id === 'xbow' || u.def.id === 'mortar';
}

/**
 * Picks a curated Clash Royale meta deck appropriate for the player's trophy range.
 * Falls back safely to CARD_DEFS if any ID is missing.
 */
export function pickBotMetaDeck(trophies = 0, lastDeckName = null) {
    const t = Math.max(0, Number(trophies) || 0);
    let eligible = BOT_META_DECKS.filter(d => d.minTrophies <= t);
    if (eligible.length === 0) eligible = [BOT_META_DECKS[0]];
    if (eligible.length > 1 && lastDeckName) {
        const filtered = eligible.filter(d => d.name !== lastDeckName);
        if (filtered.length > 0) eligible = filtered;
    }
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    const cards = [];
    for (const id of chosen.cards) {
        const def = CARD_DEFS.find(c => c.id === id);
        if (def && !cards.some(c => c.id === def.id)) {
            cards.push(def);
        }
    }
    for (const c of CARD_DEFS) {
        if (cards.length >= 8) break;
        if (!cards.some(existing => existing.id === c.id)) cards.push(c);
    }
    return { name: chosen.name, cards };
}

/**
 * Computes the bot's trophy-scaled tactical skill profile.
 * Beginners (<400 trophies) get a forgiving Trainer; mid-ladder (400-1500) gets
 * solid fundamentals; high-ladder (1500+) & events get full pro Clash Royale plays.
 */
export function getBotSkillProfile(trophies = 0, matchMode = 'solo') {
    const t = Math.max(0, Number(trophies) || 0);
    if (matchMode === 'event' || matchMode === 'clan_friendly') {
        return {
            skill: 0.9,
            reactionMin: 0.75,
            reactionMax: 1.35,
            canKite: true,
            canCenterPull: true,
            canPunishOppositeLane: true,
            canKingActivate: true,
            canSpellFinish: true,
            canTankAndSpank: true,
            mistakeRate: 0.04
        };
    }
    if (t < 400) {
        return {
            skill: 0.45,
            reactionMin: 1.15,
            reactionMax: 1.95,
            canKite: false,
            canCenterPull: true,
            canPunishOppositeLane: false,
            canKingActivate: false,
            canSpellFinish: true,
            canTankAndSpank: false,
            mistakeRate: 0.18
        };
    }
    if (t < 1400) {
        return {
            skill: 0.75,
            reactionMin: 0.78,
            reactionMax: 1.42,
            canKite: true,
            canCenterPull: true,
            canPunishOppositeLane: true,
            canKingActivate: false,
            canSpellFinish: true,
            canTankAndSpank: true,
            mistakeRate: 0.08
        };
    }
    return {
        skill: 0.96,
        reactionMin: 0.48,
        reactionMax: 0.95,
        canKite: true,
        canCenterPull: true,
        canPunishOppositeLane: true,
        canKingActivate: true,
        canSpellFinish: true,
        canTankAndSpank: true,
        mistakeRate: 0.02
    };
}

/**
 * Estimate a spell's total tower damage at the bot's card level.
 */
function estimateSpellTowerDamage(game, card) {
    if (!card || !isSpellCard(card)) return 0;
    if (card.id === 'goblinbarrel' || card.id === 'graveyard' || card.id === 'freeze' || card.id === 'rage' || card.id === 'tornado') {
        return 0;
    }
    const mult = typeof game.getStatMultiplier === 'function'
        ? game.getStatMultiplier(game.matchEnemyLevel || 1)
        : 1;
    if (card.type === 'spell_poison') {
        // Poison ticks over 8 seconds
        return Math.round((card.towerDmg || 28) * mult * 8);
    }
    return Math.round((card.towerDmg || 0) * mult);
}

/**
 * Finds the best cluster center (gx, gy) and estimated elixir value for a damaging AOE spell.
 */
function evaluateBestSpellTarget(game, card, playerUnits, playerTowers) {
    const radius = card.radius || (card.type === 'spell_lightning' ? 3.5 : (card.type === 'spell_log' ? 2.0 : 2.5));
    const isLog = card.type === 'spell_log';
    const hitsAir = canCardHitAir(card);
    const mult = typeof game.getStatMultiplier === 'function'
        ? game.getStatMultiplier(game.matchEnemyLevel || 1)
        : 1;
    const rawDmg = card.type === 'spell_poison'
        ? (card.dmg || 91) * mult * 6
        : (card.dmg || 200) * mult;

    const validTargets = playerUnits.filter(u => {
        if (u.hp <= 0) return false;
        if (u.def.flying && !hitsAir) return false;
        // Log can only hit things in its roll path starting from enemy side (gy <= RIVER_Y - 0.5, rolls +10 tiles down)
        if (isLog && u.gy > RIVER_Y + 9.0) return false;
        return true;
    });

    if (validTargets.length === 0) return null;

    let best = null;
    for (const anchor of validTargets) {
        // Slight lead along movement direction (player units move toward smaller gy)
        const leadY = (card.type === 'spell' && card.id === 'rocket') ? -1.4 : (card.type === 'spell' ? -0.9 : -0.35);
        const cx = clamp(anchor.gx, 1.5, GRID_W - 1.5);
        const cy = isLog
            ? clamp(Math.min(RIVER_Y - 0.7, anchor.gy - 1.8), 4.0, RIVER_Y - 0.7)
            : clamp(anchor.gy + leadY, 2.0, GRID_H - 2.0);

        let valueScore = 0;
        let hitCount = 0;
        let killCount = 0;
        let swarmCount = 0;

        for (const u of validTargets) {
            let inside = false;
            if (isLog) {
                // Log rolls from cy to cy + 10.1 with width ~3.9
                inside = Math.abs(u.gx - cx) <= 2.1 && u.gy >= cy - 0.4 && u.gy <= cy + 10.0;
            } else {
                inside = Math.hypot(u.gx - cx, u.gy - cy) <= radius + 0.35;
            }
            if (!inside) continue;
            hitCount++;
            if (isSwarmUnit(u)) swarmCount++;
            const unitCost = (u.def.cost || 2) / Math.max(1, u.def.count || 1);
            const killsUnit = u.hp <= rawDmg * 1.05;
            if (killsUnit) {
                killCount++;
                valueScore += unitCost * 1.25;
            } else {
                const dmgFrac = Math.min(1, rawDmg / Math.max(1, u.maxHp || u.hp));
                valueScore += unitCost * dmgFrac * 0.85;
            }
            // Extra bonus for hitting high-value fireballies / glass cannons
            if (HIGH_VALUE_SUPPORT.has(u.def.id)) {
                valueScore += killsUnit ? 1.4 : 0.7;
            }
            // Bonus for resetting charge/inferno with Zap/Snowball
            if ((card.id === 'zap' || card.id === 'snowball') && CHARGE_OR_INFERNO_THREATS.has(u.def.id)) {
                valueScore += 1.2;
            }
        }

        // Check if spell also clips a standing player Princess Tower ("Spell Value!")
        let hitsTower = false;
        for (const t of playerTowers) {
            if (t.destroyed || t.kind === 'king') continue;
            if (isLog) {
                if (Math.abs(t.gx - cx) <= 2.2 && t.gy >= cy && t.gy <= cy + 10.2) hitsTower = true;
            } else if (Math.hypot(t.gx - cx, t.gy - cy) <= radius + t.radius * 0.7) {
                hitsTower = true;
            }
        }
        if (hitsTower) {
            valueScore += 1.6;
        }

        // Don't waste heavy spells on tiny lone units unless clipping tower + decent value
        if (MEDIUM_HEAVY_SPELLS.has(card.id) && hitCount === 1 && !hitsTower && valueScore < card.cost * 0.95) {
            continue;
        }
        // Small spells are great against swarms or ≥2 units or tower chip+kill
        if (SMALL_SPELLS.has(card.id) && swarmCount < 2 && killCount === 0 && valueScore < card.cost * 0.85) {
            continue;
        }

        const netValue = valueScore - card.cost * 0.72;
        if (!best || netValue > best.netValue) {
            best = { gx: cx, gy: cy, valueScore, netValue, hitCount, killCount, swarmCount, hitsTower };
        }
    }

    return best && best.netValue > 0.25 ? best : null;
}

/**
 * Picks the target lane for offense: prefers the standing player Princess Tower with lower HP.
 */
function pickOffensiveLane(game) {
    const pLeft = game.towers.find(t => t.id === 'p_left');
    const pRight = game.towers.find(t => t.id === 'p_right');
    if (pLeft && !pLeft.destroyed && pRight && !pRight.destroyed) {
        if (Math.abs(pLeft.hp - pRight.hp) > 150) {
            return pLeft.hp < pRight.hp ? 'left' : 'right';
        }
        return Math.random() < 0.5 ? 'left' : 'right';
    }
    if (pLeft && !pLeft.destroyed) return 'left';
    if (pRight && !pRight.destroyed) return 'right';
    return Math.random() < 0.5 ? 'left' : 'right';
}

/**
 * Evaluates and returns the best Clash Royale tactical decision `{ card, idx, gx, gy, reason }`
 * or `null` if the bot should wait/bank elixir.
 */
export function decideBotPlay(game) {
    const affordable = game.aiHand
        .map((card, idx) => ({ card, idx }))
        .filter(item => item.card && item.card.cost <= game.aiElixir);

    if (affordable.length === 0) return null;

    const skillProfile = getBotSkillProfile(game.trophies, game.matchMode);
    const playerUnits = game.units.filter(u => u.team === 'player' && u.hp > 0 && !u.isHidden);
    const botUnits = game.units.filter(u => u.team === 'enemy' && u.hp > 0);
    const playerTowers = game.towers.filter(t => t.team === 'player' && !t.destroyed);
    const botTowers = game.towers.filter(t => t.team === 'enemy' && !t.destroyed);
    const botKing = game.towers.find(t => t.id === 'e_king');

    // =========================================================================
    // 1. INSTANT TOWER FINISHER (Spell Cycle / Sudden Death lethal!)
    // =========================================================================
    if (skillProfile.canSpellFinish) {
        for (const item of affordable) {
            const towerDmg = estimateSpellTowerDamage(game, item.card);
            if (towerDmg <= 0) continue;
            for (const t of playerTowers) {
                if (t.hp > 0 && t.hp <= towerDmg) {
                    if (item.card.type === 'spell_log') {
                        // Log can reach Princess Tower from enemy side only if within roll range (~10 tiles)
                        if (t.gy <= RIVER_Y + 9.8) {
                            return { ...item, gx: t.gx, gy: RIVER_Y - 0.7, reason: 'spell_finisher_log' };
                        }
                    } else {
                        return { ...item, gx: t.gx, gy: t.gy, reason: 'spell_finisher' };
                    }
                }
            }
        }
    }

    // =========================================================================
    // 2. KING TOWER TORNADO ACTIVATION (Classic Pro Trick!)
    //    If bot King Tower is asleep and Hog/Miner/Balloon/Giant is near Princess Tower
    // =========================================================================
    if (skillProfile.canKingActivate && botKing && !botKing.active && !botKing.destroyed) {
        const tornadoItem = affordable.find(item => item.card.id === 'tornado');
        if (tornadoItem) {
            const kingActTarget = playerUnits.find(u =>
                (u.def.id === 'hogrider' || u.def.id === 'miner' || u.def.id === 'balloon' || u.def.id === 'giant' || u.def.id === 'ramrider') &&
                u.gy <= 9.2 && u.gy >= 4.2
            );
            if (kingActTarget) {
                const pullX = kingActTarget.gx < 9 ? 7.6 : 10.4;
                const pullY = 4.5;
                return { ...tornadoItem, gx: pullX, gy: pullY, reason: 'king_tower_activation' };
            }
        }
    }

    // =========================================================================
    // 3. DEFENSIVE THREAT ANALYSIS (Player units approaching/crossing river or on bot side)
    // =========================================================================
    const threats = playerUnits.filter(u =>
        u.gy < RIVER_Y + 4.5 ||
        (isWinConUnit(u) && u.gy < RIVER_Y + 6.5) ||
        (u.def.range >= 6.5 && u.gy < RIVER_Y + 6.5) // X-Bow / Mortar / Princess at bridge
    );

    if (threats.length > 0) {
        // Score threats by urgency (proximity to bot towers + win-con / DPS weight)
        const scoredThreats = threats.map(u => {
            const closeness = Math.max(0, (RIVER_Y + 3.5) - u.gy);
            let urgency = closeness * 2.0 + (u.def.cost || 3);
            if (isWinConUnit(u)) urgency += 6.0;
            if (u.def.flying) urgency += 2.5;
            if (u.def.id === 'sparky' || u.def.id === 'balloon' || u.def.id === 'hogrider' || u.def.id === 'ramrider') urgency += 4.0;
            if (u.gy < 10.5) urgency += 5.0; // Already near Princess Tower!
            return { u, urgency };
        }).sort((a, b) => b.urgency - a.urgency);

        const primary = scoredThreats[0].u;
        const primaryLane = primary.gx < 9 ? 'left' : 'right';
        const laneThreats = threats.filter(u => (u.gx < 9 ? 'left' : 'right') === primaryLane);
        const hasAirThreat = laneThreats.some(u => u.def.flying);
        const hasSwarmThreat = laneThreats.filter(isSwarmUnit).length >= 3 || laneThreats.some(u => (u.def.count || 1) >= 4);
        const hasHeavyTank = laneThreats.some(isTankUnit);
        const hasWinCon = laneThreats.some(isWinConUnit);
        const supportBehindTank = hasHeavyTank
            ? laneThreats.find(u => !isTankUnit(u) && !u.def.flying && HIGH_VALUE_SUPPORT.has(u.def.id) && u.gy < RIVER_Y + 0.5)
            : null;

        // 3a. High-value defensive spell (clear swarms / nuke push cluster)
        let bestSpellPlay = null;
        for (const item of affordable) {
            if (!isSpellCard(item.card)) continue;
            if (item.card.id === 'goblinbarrel' || item.card.id === 'graveyard' || item.card.id === 'rage' || item.card.id === 'freeze' || item.card.id === 'tornado') continue;
            const evalRes = evaluateBestSpellTarget(game, item.card, laneThreats, playerTowers);
            if (evalRes && (!bestSpellPlay || evalRes.netValue > bestSpellPlay.netValue)) {
                bestSpellPlay = { ...item, gx: evalRes.gx, gy: evalRes.gy, netValue: evalRes.netValue, reason: 'defensive_spell_value' };
            }
        }
        if (bestSpellPlay && (bestSpellPlay.netValue >= 1.2 || (hasSwarmThreat && SMALL_SPELLS.has(bestSpellPlay.card.id)))) {
            return bestSpellPlay;
        }

        // 3b. Center 4-3 / 4-2 Anti-WinCon Building Pull!
        // Pulls Hog Rider, Giant, Golem, Balloon, Royal Hogs into BOTH Princess Towers' range
        // and separates support troops from the building-targeting tank!
        const hasExistingDefBuilding = botUnits.some(u => u.def.type === 'building' && u.gy >= 8.0 && u.gy <= 13.5);
        if (skillProfile.canCenterPull && hasWinCon && !hasExistingDefBuilding) {
            const defBuildings = affordable.filter(item =>
                item.card.type === 'building' && !SIEGE_BUILDINGS.has(item.card.id)
            );
            if (defBuildings.length > 0) {
                // Prefer Inferno Tower vs Heavy Tanks, Bomb Tower vs Royal Hogs/Swarms, Tesla vs Air/Balloon
                defBuildings.sort((a, b) => {
                    let sa = 0, sb = 0;
                    if (hasAirThreat) {
                        if (canCardHitAir(a.card)) sa += 10;
                        if (canCardHitAir(b.card)) sb += 10;
                    }
                    if (hasHeavyTank) {
                        if (a.card.id === 'infernotower') sa += 8;
                        if (b.card.id === 'infernotower') sb += 8;
                    }
                    if (hasSwarmThreat) {
                        if (a.card.id === 'bombtower') sa += 6;
                        if (b.card.id === 'bombtower') sb += 6;
                    }
                    return sb - sa;
                });
                const bld = defBuildings[0];
                // 4-2 placement against fast river-jumpers (Hog/Ram/Royal Hogs) or Balloon; 4-3 against slow Giants/Golem
                const isFastPull = primary.def.id === 'hogrider' || primary.def.id === 'ramrider' ||
                    primary.def.id === 'royalhogs' || primary.def.id === 'balloon';
                // Opposite-lane offset by 1 tile from center (x=9) so both Princess Towers engage
                const pullX = primaryLane === 'left'
                    ? (isFastPull ? 8.2 : 9.8)
                    : (isFastPull ? 9.8 : 8.2);
                const pullY = isFastPull ? 11.4 : 11.8;
                return { ...bld, gx: pullX, gy: pullY, reason: 'center_building_pull' };
            }
        }

        // 3c. Tank & Spank: assassinate ranged/splash support behind an enemy tank once it crosses the river!
        if (skillProfile.canTankAndSpank && supportBehindTank && supportBehindTank.gy <= RIVER_Y - 1.2) {
            const spankers = affordable.filter(item =>
                item.card.type === 'troop' &&
                !isSpellCard(item.card) &&
                (item.card.id === 'valkyrie' || item.card.id === 'knight' || item.card.id === 'darkprince' ||
                    item.card.id === 'minipekka' || item.card.id === 'lumberjack' || item.card.id === 'megaknight' ||
                    item.card.id === 'royalghost' || item.card.id === 'bandit' || item.card.id === 'goldenknight' ||
                    item.card.id === 'barbarians')
            );
            if (spankers.length > 0) {
                // Pick the cheapest solid mini-tank/assassin for a positive elixir trade
                spankers.sort((a, b) => a.card.cost - b.card.cost);
                const sp = spankers[0];
                return {
                    ...sp,
                    gx: clamp(supportBehindTank.gx, 1.8, GRID_W - 1.8),
                    gy: clamp(supportBehindTank.gy - 0.6, 4.5, RIVER_Y - 1.2),
                    reason: 'tank_and_spank_support'
                };
            }
        }

        // 3d. Kiting Heavy Melee Ground Threats (PEKKA, Mega Knight, Prince, Mini PEKKA, E-Barbs) to Center/Opposite Lane!
        if (skillProfile.canKite && !primary.def.flying && !isWinConUnit(primary) &&
            (primary.def.range || 1.2) <= 2.2 && primary.gy <= RIVER_Y - 0.5 && primary.gy >= 8.0 &&
            (primary.def.cost >= 4 || primary.hp >= 1100)) {
            const kiters = affordable.filter(item =>
                item.card.type === 'troop' && MINI_TANKS_KITERS.has(item.card.id) && item.card.cost <= 4
            );
            if (kiters.length > 0) {
                // Ice Golem is the king of Clash Royale kiting, then Knight/Skeletons/Spirits
                kiters.sort((a, b) => {
                    const score = (c) => c.id === 'icegolem' ? 10 : (c.id === 'knight' ? 8 : (c.id === 'valkyrie' ? 7 : (6 - c.cost)));
                    return score(b.card) - score(a.card);
                });
                const kiter = kiters[0];
                // Place 1 tile into the opposite lane, ~5 tiles from Princess Tower (gy ~ 11.2)
                const kiteX = primaryLane === 'left' ? 10.0 : 8.0;
                const kiteY = clamp(primary.gy - 1.0, 9.5, 12.2);
                return { ...kiter, gx: kiteX, gy: kiteY, reason: 'center_kite' };
            }
        }

        // 3e. Score all affordable defensive counters using Clash Royale Role Counter Matrix
        let bestDef = null;
        for (const item of affordable) {
            const c = item.card;
            if (c.id === 'goblinbarrel' || c.id === 'graveyard' || c.id === 'rage' || c.id === 'freeze') continue;
            if (SIEGE_BUILDINGS.has(c.id)) continue;
            if (isSpellCard(c)) continue; // Spells already evaluated above

            let score = 0;

            // Air defense rule: NEVER defend a lone air threat with ground-only troops!
            if (primary.def.flying) {
                if (canCardHitAir(c)) {
                    score += 12;
                    if (c.flying) score += 2;
                    if ((c.range || 0) >= 4.5) score += 3;
                } else {
                    score -= 25;
                }
            } else {
                // Ground threat
                if (c.type === 'troop') score += 3;
            }

            // Swarm vs Splash
            if (hasSwarmThreat) {
                if (SPLASH_TROOPS.has(c.id) || (c.splash || 0) > 0) score += 9;
                if (c.id === 'motherwitch') score += 10; // Mother Witch loves swarms!
            }

            // Heavy Tank vs Tank Killer
            if (hasHeavyTank || isTankUnit(primary)) {
                if (TANK_KILLERS.has(c.id)) score += 9;
                if ((c.dmg || 0) / Math.max(0.5, c.hitSpeed || 1) >= 240) score += 4;
                // Don't drop fragile swarms into splash tanks (Mega Knight / Electro Giant / Valkyrie / Bowler)
                if ((primary.def.id === 'megaknight' || primary.def.id === 'electrogiant' || (primary.def.splash || 0) > 0) && (c.count || 1) >= 4) {
                    score -= 10;
                }
            }

            // Charge / Inferno / Sparky threats -> Stunners or cheap distraction
            if (CHARGE_OR_INFERNO_THREATS.has(primary.def.id)) {
                if (STUN_RESET_CARDS.has(c.id)) score += 7;
                if (c.id === 'guards' || c.id === 'skeletons') score += 5;
            }

            // Positive elixir trade preference
            const threatCost = primary.def.cost || 4;
            if (c.cost <= threatCost) score += (threatCost - c.cost) * 0.8 + 1.5;
            else score -= (c.cost - threatCost) * 1.1;

            // Avoid wasting building-only wincons on pure defense (unless Ice Golem kiting)
            if (c.targetType === 'buildings' && c.id !== 'icegolem') {
                score -= 14;
            }

            // Add small controlled variance at lower trophies
            if (skillProfile.mistakeRate > 0.1) {
                score += (Math.random() - 0.5) * 4.5 * skillProfile.mistakeRate * 4;
            }

            if (!bestDef || score > bestDef.score) {
                bestDef = { ...item, score };
            }
        }

        if (bestDef && bestDef.score > -5) {
            const c = bestDef.card;
            let gx, gy;

            if (c.type === 'building') {
                gx = primaryLane === 'left' ? 8.2 : 9.8;
                gy = 11.4;
            } else if ((c.range || 0) >= 4.0) {
                // Ranged defenders: stay safe, away from Princess Tower (anti-Fireball!) and behind/center pocket
                gx = primaryLane === 'left' ? 7.2 : 10.8;
                gy = clamp(Math.min(primary.gy - 3.6, 8.8), 5.2, 11.2);
            } else if (c.id === 'megaknight') {
                // Mega Knight spawn slam directly on top of the threat cluster!
                gx = clamp(primary.gx, 1.8, GRID_W - 1.8);
                gy = clamp(primary.gy - 0.4, 4.5, RIVER_Y - 1.2);
            } else if (primary.gy <= 8.5 && (primary.def.id === 'miner' || primary.def.id === 'goblin_unit')) {
                // Defend Miner / Goblin Barrel directly on Princess Tower!
                gx = clamp(primary.gx, 1.8, GRID_W - 1.8);
                gy = clamp(primary.gy, 4.5, 9.0);
            } else {
                // Melee defender: pull slightly toward center so tower helps
                const towardCenter = primary.gx < 9 ? 1.2 : -1.2;
                gx = clamp(primary.gx + towardCenter, 2.0, GRID_W - 2.0);
                gy = clamp(primary.gy - 1.6, 5.0, RIVER_Y - 1.2);
            }

            return { ...bestDef, gx, gy, reason: 'tactical_defense' };
        }
    }

    // =========================================================================
    // 4. OFFENSIVE SUPPORT SPELLS (Freeze / Rage / Offensive Fireball/Poison on defenders)
    // =========================================================================
    const activeBotPush = botUnits.filter(u => u.gy >= RIVER_Y + 2.5 && u.def.type === 'troop');
    if (activeBotPush.length > 0) {
        // Offensive Freeze or Rage when bot troops are attacking player tower / fighting defenders near tower
        const pushNearTower = activeBotPush.find(u =>
            playerTowers.some(t => Math.hypot(u.gx - t.gx, u.gy - t.gy) <= 5.0)
        );
        if (pushNearTower) {
            const freezeItem = affordable.find(i => i.card.id === 'freeze');
            if (freezeItem) {
                const targetTower = playerTowers.reduce((best, t) =>
                    Math.hypot(pushNearTower.gx - t.gx, pushNearTower.gy - t.gy) < Math.hypot(pushNearTower.gx - best.gx, pushNearTower.gy - best.gy) ? t : best
                , playerTowers[0]);
                const defendingNear = playerUnits.filter(u => Math.hypot(u.gx - targetTower.gx, u.gy - targetTower.gy) <= 4.0);
                if (targetTower && (defendingNear.length >= 1 || pushNearTower.def.id === 'balloon' || pushNearTower.def.id === 'hogrider' || pushNearTower.def.id === 'graveyard')) {
                    return { ...freezeItem, gx: targetTower.gx, gy: targetTower.gy - 0.6, reason: 'offensive_freeze' };
                }
            }
            const rageItem = affordable.find(i => i.card.id === 'rage');
            if (rageItem && activeBotPush.length >= 2) {
                return { ...rageItem, gx: pushNearTower.gx, gy: pushNearTower.gy, reason: 'offensive_rage' };
            }
        }

        // Offensive spell to clear player's defenders + clip tower!
        const defendersOnPlayerSide = playerUnits.filter(u => u.gy >= RIVER_Y + 1.0);
        if (defendersOnPlayerSide.length > 0) {
            for (const item of affordable) {
                if (!isSpellCard(item.card)) continue;
                if (item.card.id === 'goblinbarrel' || item.card.id === 'graveyard' || item.card.id === 'rage' || item.card.id === 'freeze' || item.card.id === 'tornado') continue;
                const evalRes = evaluateBestSpellTarget(game, item.card, defendersOnPlayerSide, playerTowers);
                if (evalRes && evalRes.netValue >= 1.1) {
                    return { ...item, gx: evalRes.gx, gy: evalRes.gy, reason: 'offensive_support_spell' };
                }
            }
        }
    }

    // =========================================================================
    // 5. OPPOSITE-LANE PUNISH (Pro Macro Play!)
    //    Player drops a heavy tank (cost >= 6) in the back -> rush opposite bridge!
    // =========================================================================
    if (skillProfile.canPunishOppositeLane && game.aiElixir >= 4.0) {
        const heavyBackPlay = playerUnits.find(u =>
            (HEAVY_TANKS.has(u.def.id) || (u.def.cost || 0) >= 6) && u.gy >= 21.5
        );
        if (heavyBackPlay) {
            const punishCandidates = affordable.filter(i =>
                FAST_WINCONS_PUNISH.has(i.card.id) || i.card.id === 'goblinbarrel' || i.card.id === 'miner'
            );
            if (punishCandidates.length > 0) {
                const chosen = punishCandidates[0];
                const oppositeLane = heavyBackPlay.gx < 9 ? 'right' : 'left';
                const targetTower = game.towers.find(t => t.id === (oppositeLane === 'left' ? 'p_left' : 'p_right'));
                if (TOWER_DIRECT_SPELLS.has(chosen.card.id) && targetTower && !targetTower.destroyed) {
                    return { ...chosen, gx: targetTower.gx, gy: targetTower.gy - 0.5, reason: 'opposite_lane_punish' };
                }
                const bx = oppositeLane === 'left' ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
                return { ...chosen, gx: bx, gy: RIVER_Y - 1.4, reason: 'opposite_lane_punish' };
            }
        }
    }

    // =========================================================================
    // 6. TANK + SUPPORT LAYERING & COUNTERPUSHING
    // =========================================================================
    // 6a. Add ranged/air support behind an advancing bot tank!
    const advancingTank = botUnits.find(u => isTankUnit(u) && u.gy >= 3.0 && u.gy <= RIVER_Y - 1.2);
    if (advancingTank && game.aiElixir >= 3.5) {
        const supportCards = affordable.filter(i =>
            i.card.type === 'troop' && !isTankUnit({ def: i.card }) && !isSpellCard(i.card) &&
            (HIGH_VALUE_SUPPORT.has(i.card.id) || i.card.id === 'balloon' || i.card.id === 'babydragon' ||
                i.card.id === 'megaminion' || i.card.id === 'lumberjack' || i.card.id === 'darkprince' ||
                i.card.id === 'prince' || i.card.id === 'bomber' || i.card.id === 'archers')
        );
        if (supportCards.length > 0) {
            // LavaLoon synergy: prioritize Balloon behind Lava Hound!
            supportCards.sort((a, b) => {
                if (advancingTank.def.id === 'lavahound') {
                    if (a.card.id === 'balloon') return -1;
                    if (b.card.id === 'balloon') return 1;
                }
                if (advancingTank.def.id === 'golem') {
                    if (a.card.id === 'nightwitch') return -1;
                    if (b.card.id === 'nightwitch') return 1;
                }
                return b.card.cost - a.card.cost;
            });
            const sup = supportCards[0];
            return {
                ...sup,
                gx: clamp(advancingTank.gx + (Math.random() - 0.5) * 1.2, 2.0, GRID_W - 2.0),
                gy: clamp(advancingTank.gy - 2.6, 2.2, RIVER_Y - 1.5),
                reason: 'tank_support_push'
            };
        }
    }

    // 6b. Counterpush: put a tank/wincon in front of surviving defensive support troops!
    const survivingSupport = botUnits.find(u =>
        u.def.type === 'troop' && !isTankUnit(u) && u.hp >= (u.maxHp || 1) * 0.45 &&
        u.gy >= 8.5 && u.gy <= RIVER_Y - 1.0 && (HIGH_VALUE_SUPPORT.has(u.def.id) || (u.def.range || 0) >= 3.5)
    );
    if (survivingSupport && game.aiElixir >= 4.0) {
        const frontliners = affordable.filter(i =>
            (HEAVY_TANKS.has(i.card.id) || FAST_WINCONS_PUNISH.has(i.card.id) ||
                i.card.id === 'knight' || i.card.id === 'valkyrie' || i.card.id === 'icegolem' ||
                i.card.id === 'miner' || i.card.id === 'goblinbarrel' || i.card.id === 'graveyard')
        );
        if (frontliners.length > 0) {
            const fl = frontliners[0];
            const lane = survivingSupport.gx < 9 ? 'left' : 'right';
            const targetTower = game.towers.find(t => t.id === (lane === 'left' ? 'p_left' : 'p_right'));
            if (TOWER_DIRECT_SPELLS.has(fl.card.id) && targetTower && !targetTower.destroyed) {
                return { ...fl, gx: targetTower.gx, gy: targetTower.gy - 0.4, reason: 'counterpush_tank_tower' };
            }
            return {
                ...fl,
                gx: lane === 'left' ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X,
                gy: clamp(Math.max(survivingSupport.gy + 1.8, RIVER_Y - 1.6), 9.0, RIVER_Y - 1.2),
                reason: 'counterpush_frontline'
            };
        }
    }

    // =========================================================================
    // 7. PROACTIVE MACRO PLAY (Actively pressure when player is idle & never leak!)
    // =========================================================================
    const botHasActivePush = botUnits.some(u => u.def.type !== 'building');
    const arenaIsQuiet = playerUnits.length === 0 && !botHasActivePush;
    const elixirThreshold = (game.timeLeft <= 60 || game.overtime)
        ? 5.5
        : (arenaIsQuiet ? 6.0 : (botHasActivePush ? 7.2 : 6.4));

    // Only hold elixir briefly at lower elixir; never stay passive at >= 7.5 elixir or on an empty board >= 6.5!
    if (game.aiElixir < elixirThreshold && !(arenaIsQuiet && game.aiElixir >= 6.5) && Math.random() < 0.35) {
        return null;
    }

    const lane = pickOffensiveLane(game);
    const bridgeX = lane === 'left' ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
    const targetTower = game.towers.find(t => t.id === (lane === 'left' ? 'p_left' : 'p_right')) || playerTowers[0];

    // 7a. Heavy Beatdown Tank BEHIND King Tower! (Gives time to build elixir for support)
    if (game.aiElixir >= 7.0) {
        const backTanks = affordable.filter(i =>
            HEAVY_TANKS.has(i.card.id) && i.card.id !== 'royalgiant'
        );
        if (backTanks.length > 0) {
            const tank = backTanks[0];
            const backX = lane === 'left' ? 6.2 : 11.8;
            return { ...tank, gx: backX, gy: 2.0, reason: 'tank_in_back' };
        }
    }

    // 7b. Siege Building (X-Bow / Mortar) at the bridge when lane is clear!
    const siegeItem = affordable.find(i => SIEGE_BUILDINGS.has(i.card.id));
    if (siegeItem && game.aiElixir >= 6.0) {
        const siegeX = lane === 'left' ? 4.3 : 13.7;
        return { ...siegeItem, gx: siegeX, gy: RIVER_Y - 1.6, reason: 'siege_bridge' };
    }

    // 7c. Direct Tower Pressure (Goblin Barrel, Miner, Graveyard — with tank if available, or chip)
    const directItem = affordable.find(i => TOWER_DIRECT_SPELLS.has(i.card.id));
    if (directItem && targetTower && !targetTower.destroyed) {
        // Graveyard is best when a tank is already crossing; Goblin Barrel & Miner can chip anytime
        if (directItem.card.id !== 'graveyard' || botUnits.some(u => u.gy >= RIVER_Y - 2.0)) {
            const offsetX = targetTower.gx + (lane === 'left' ? -0.6 : 0.6); // Avoid King Tower activation!
            return { ...directItem, gx: clamp(offsetX, 1.5, GRID_W - 1.5), gy: targetTower.gy - 0.5, reason: 'tower_pressure' };
        }
    }

    // 7d. Bridge Win-Condition / Fast Pressure (Hog Rider, Royal Giant, Ram Rider, Royal Hogs, Wall Breakers, Princess at bridge)
    const bridgePress = affordable.find(i =>
        FAST_WINCONS_PUNISH.has(i.card.id) || i.card.id === 'royalgiant' || i.card.id === 'princess'
    );
    if (bridgePress) {
        // Anti-building bypass placement (outer edge at bridge) for Hog/Ram/Balloon/Royal Giant
        const outerX = lane === 'left' ? 2.4 : 15.6;
        const deployX = (bridgePress.card.id === 'hogrider' || bridgePress.card.id === 'balloon' || bridgePress.card.id === 'ramrider')
            ? outerX
            : bridgeX;
        return { ...bridgePress, gx: deployX, gy: RIVER_Y - 1.4, reason: 'bridge_pressure' };
    }

    // 7e. Proactive Cycle / Start Push Behind King Tower (keeps pressure up even without a win-con in hand!)
    const proactiveCycleThreshold = arenaIsQuiet ? 6.0 : (botHasActivePush ? 7.8 : 6.8);
    if (game.aiElixir >= proactiveCycleThreshold) {
        const splittable = affordable.find(i => SPLITTABLE_CYCLE_CARDS.has(i.card.id));
        if (splittable) {
            return { ...splittable, gx: 9.0, gy: 4.5, reason: 'split_cycle_back' };
        }
        const safeCycle = affordable
            .filter(i => !isSpellCard(i.card) && i.card.type !== 'building')
            .sort((a, b) => a.card.cost - b.card.cost);
        if (safeCycle.length > 0) {
            const c = safeCycle[0];
            return { ...c, gx: lane === 'left' ? 6.0 : 12.0, gy: 3.0, reason: 'safe_cycle_back' };
        }
        // Passive defensive building in center if hand is all spells + buildings
        const bld = affordable.find(i => i.card.type === 'building');
        if (bld && game.aiElixir >= 7.5) {
            return { ...bld, gx: 9.0, gy: 10.8, reason: 'passive_center_building' };
        }
        // Last resort: cycle a cheap spell on enemy Princess Tower so we never leak at 10
        if (game.aiElixir >= 8.5) {
            const cheapSpell = affordable
                .filter(i => isSpellCard(i.card) && i.card.id !== 'freeze' && i.card.id !== 'rage' && i.card.id !== 'tornado')
                .sort((a, b) => a.card.cost - b.card.cost)[0];
            if (cheapSpell && targetTower) {
                if (cheapSpell.card.type === 'spell_log') {
                    return { ...cheapSpell, gx: targetTower.gx, gy: RIVER_Y - 0.7, reason: 'cycle_spell_tower' };
                }
                return { ...cheapSpell, gx: targetTower.gx, gy: targetTower.gy, reason: 'cycle_spell_tower' };
            }
        }
    }

    return null;
}

/**
 * Evaluates whether the bot should activate its active Champion's ability right now.
 */
function shouldActivateBotChampionAbility(game, aiChamp) {
    if (!aiChamp || aiChamp.deployTimer > 0 || (aiChamp.abilityCooldownTimer || 0) > 0) return false;
    const cost = aiChamp.def.abilityCost || 1;
    if (game.aiElixir < cost) return false;

    const playerUnits = game.units.filter(u => u.team === 'player' && u.hp > 0);
    const playerTowers = game.towers.filter(t => t.team === 'player' && !t.destroyed);

    if (aiChamp.def.abilityType === 'dash_chain') {
        // Golden Knight: dash when >=2 ground enemies are within chain range, OR 1 ground enemy near a tower!
        const nearbyGround = playerUnits.filter(u => !u.def.flying && Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 5.5);
        if (nearbyGround.length >= 2) return true;
        const nearTower = playerTowers.some(t => Math.hypot(t.gx - aiChamp.gx, t.gy - aiChamp.gy) <= 6.0);
        if (nearbyGround.length >= 1 && nearTower) return true;
        return false;
    }

    if (aiChamp.def.abilityType === 'cloaking_cape' || aiChamp.def.abilityType === 'cloak_rapid') {
        // Archer Queen: cloak when under fire / engaging enemies within 5.5 tiles OR locking onto a player tower!
        const nearbyEnemy = playerUnits.some(u => Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 5.5);
        const nearTower = playerTowers.some(t => Math.hypot(t.gx - aiChamp.gx, t.gy - aiChamp.gy) <= 5.8);
        return nearbyEnemy || nearTower || aiChamp.hp < (aiChamp.maxHp || 1) * 0.75;
    }

    if (aiChamp.def.abilityType === 'soul_summoning') {
        // Skeleton King: summon skeletons when holding >=6 souls OR near a player tower!
        const nearTower = playerTowers.some(t => Math.hypot(t.gx - aiChamp.gx, t.gy - aiChamp.gy) <= 6.5);
        return (aiChamp.soulCount || 0) >= 6 || nearTower || aiChamp.hp < (aiChamp.maxHp || 1) * 0.45;
    }

    if (aiChamp.def.abilityType === 'explosive_escape') {
        // Mighty Miner: swap lanes & bomb when surrounded by >=2 ground enemies or under half HP!
        const nearbyGround = playerUnits.filter(u => !u.def.flying && Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 3.0);
        return nearbyGround.length >= 2 || aiChamp.hp < (aiChamp.maxHp || 1) * 0.45;
    }

    if (aiChamp.def.abilityType === 'pensive_protection') {
        // Monk: reflect when ranged enemies or projectiles are nearby or approaching a player tower!
        const nearbyRanged = playerUnits.some(u => (u.def.range || 0) >= 3.5 && Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 6.5);
        const nearTower = playerTowers.some(t => Math.hypot(t.gx - aiChamp.gx, t.gy - aiChamp.gy) <= 6.5);
        return nearbyRanged || nearTower || aiChamp.hp < (aiChamp.maxHp || 1) * 0.55;
    }

    if (aiChamp.def.abilityType === 'royal_rescue') {
        // Little Prince: summon Guardian when enemies get close (<4.5 tiles) or crossing the river!
        const closeThreat = playerUnits.some(u => Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 4.5);
        return closeThreat || aiChamp.gy >= RIVER_Y + 1.0;
    }

    if (aiChamp.def.abilityType === 'lightning_link') {
        // Goblinstein: zap when Monster or Doctor is near >=2 enemies or near a player tower!
        const ax = aiChamp.monsterAnchorX !== undefined ? aiChamp.monsterAnchorX : aiChamp.gx;
        const ay = aiChamp.monsterAnchorY !== undefined ? aiChamp.monsterAnchorY : aiChamp.gy;
        const nearbyMonster = playerUnits.filter(u => Math.hypot(u.gx - ax, u.gy - ay) <= 3.0);
        const nearTower = playerTowers.some(t => Math.hypot(t.gx - ax, t.gy - ay) <= 3.5);
        return nearbyMonster.length >= 2 || nearTower || aiChamp.hp < (aiChamp.maxHp || 1) * 0.5;
    }

    if (aiChamp.def.abilityType === 'getaway_grenade') {
        // Boss Bandit: pop Getaway Grenade when surrounded or under 60% HP to reset for another double-damage dash!
        if (aiChamp.abilityChargesLeft !== null && aiChamp.abilityChargesLeft <= 0) return false;
        const closeEnemies = playerUnits.filter(u => Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 2.6);
        return closeEnemies.length >= 2 || aiChamp.hp < (aiChamp.maxHp || 1) * 0.6;
    }

    if (aiChamp.def.abilityType === 'gauntlet_grab') {
        // Barbarian King: pull & smash when >=2 enemy troops are within 5.2 tiles!
        const pullTargets = playerUnits.filter(u => u.def.type !== 'building' && Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 5.2);
        return pullTargets.length >= 2 || aiChamp.hp < (aiChamp.maxHp || 1) * 0.45;
    }

    return playerUnits.some(u => Math.hypot(u.gx - aiChamp.gx, u.gy - aiChamp.gy) <= 5.5);
}

export function attachBotAIMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        pickBotMetaDeck(trophies = this.trophies) {
            const picked = pickBotMetaDeck(trophies, this._lastBotMetaDeckName);
            this._lastBotMetaDeckName = picked.name;
            return picked;
        },

        decideBotPlay() {
            return decideBotPlay(this);
        },

        updateAI(dt) {
            const hasUrgentThreat = this.units.some(u => u.team === 'player' && u.hp > 0 && !u.isHidden && u.gy < RIVER_Y + 2.5);
            // Defensive urgency boost: snap into action much faster when a player push crosses the bridge!
            const timerSpeed = (hasUrgentThreat && this.aiElixir >= 2.5) ? 2.15 : 1.0;
            this.aiTimer -= dt * timerSpeed;
            if (this.aiTimer > 0) return;

            // Smart Champion ability activation (supports multiple active Champions on the field!)
            const aiChamps = typeof this.getActiveChampions === 'function'
                ? this.getActiveChampions('enemy')
                : (this.getActiveChampion('enemy') ? [this.getActiveChampion('enemy')] : []);
            for (const aiChamp of aiChamps) {
                if (!(aiChamp.abilityWindupTimer > 0) && shouldActivateBotChampionAbility(this, aiChamp)) {
                    this.activateChampionAbility('enemy', false, aiChamp.uid);
                }
            }

            const skillProfile = getBotSkillProfile(this.trophies, this.matchMode);
            const decision = decideBotPlay(this);

            if (!decision) {
                this.aiTimer = 0.25 + Math.random() * 0.22;
                return;
            }

            // Safety clamp coordinates into valid arena bounds
            const gx = clamp(decision.gx, 1.0, GRID_W - 1.0);
            const gy = clamp(decision.gy, 1.0, GRID_H - 1.0);

            this.aiElixir = Math.max(0, this.aiElixir - decision.card.cost);
            this._lastBotPlayReason = decision.reason || 'tactical';
            this.deployCard('enemy', decision.card, gx, gy);

            this.aiDeck.push(decision.card);
            this.aiHand[decision.idx] = this.aiNext;
            this.aiNext = this.aiDeck.shift();

            // Faster follow-up if actively defending a threat or sitting on high elixir
            const urgencyFactor = hasUrgentThreat ? 0.55 : (this.aiElixir >= 7.0 ? 0.72 : 1.0);
            this.aiTimer = (skillProfile.reactionMin + Math.random() * (skillProfile.reactionMax - skillProfile.reactionMin)) * urgencyFactor;
        }
    });
}
