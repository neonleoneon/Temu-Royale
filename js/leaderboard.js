// --- CLASH ROYALE–STYLE LEADERBOARDS (GLOBAL & LOCAL PLAYERS + CLANS) ---
// Combines realistic trophy-ladder bots, recorded real players (Online 1v1 / BroadcastChannel),
// and the player's own live rank with full Clash Royale profile inspection, deck copying & 1v1 duels.

import { sfx } from './audio.js';
import { CARD_DEFS } from './cards.js';

const REAL_PLAYERS_STORAGE_KEY = 'crown_arena_real_players_v1';

const VALID_CARD_IDS = new Set(CARD_DEFS.map(c => c.id));

function sanitizeDeck(ids) {
    const valid = (ids || []).filter(id => VALID_CARD_IDS.has(id));
    const out = [...new Set(valid)].slice(0, 8);
    for (const c of CARD_DEFS) {
        if (out.length >= 8) break;
        if (!out.includes(c.id)) out.push(c.id);
    }
    return out;
}

export function getArenaInfo(trophies) {
    const t = Math.max(0, Number(trophies) || 0);
    if (t >= 8000) return { num: 20, name: 'Ultimativer Champion', icon: '👑' };
    if (t >= 6500) return { num: 18, name: 'Königlicher Champion', icon: '🏆' };
    if (t >= 5500) return { num: 16, name: 'Großmeister', icon: '💎' };
    if (t >= 4500) return { num: 14, name: 'Meister-Liga', icon: '⚜️' };
    if (t >= 3600) return { num: 12, name: 'Spukstadt', icon: '👻' };
    if (t >= 2800) return { num: 10, name: 'Schweineberg', icon: '🐗' };
    if (t >= 2200) return { num: 8, name: 'Frostgipfel', icon: '❄️' };
    if (t >= 1600) return { num: 7, name: 'Königliche Arena', icon: '🛡️' };
    if (t >= 1100) return { num: 5, name: 'Zaubertal', icon: '✨' };
    if (t >= 700) return { num: 4, name: 'P.E.K.K.A-Spielplatz', icon: '🦾' };
    if (t >= 400) return { num: 3, name: 'Barbarenkessel', icon: '⚔️' };
    if (t >= 150) return { num: 2, name: 'Knochengrube', icon: '💀' };
    return { num: 1, name: 'Koboldstadion', icon: '🏟️' };
}

function getSeasonCountdownText() {
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 8, 0, 0);
    const diffMs = Math.max(3600000, nextMonth.getTime() - now.getTime());
    const days = Math.floor(diffMs / 86400000);
    const hours = Math.floor((diffMs % 86400000) / 3600000);
    return `Saison endet in ${days} T ${hours} Std`;
}

// Handcrafted Clash Royale–style Global & Local Bot/NPC Players (authentic meta decks)
// NOTE: All seeded players have isRealPlayer: false — the "🟢 SPIELER" badge is strictly reserved
// for YOU and genuine real players recorded from Online 1v1 / BroadcastChannel sessions!
export const SEED_LEADERBOARD_PLAYERS = [
    // Top Global Pro Tier (7000–9200)
    { id: 'lb_1', tag: '#2PP8Q9YL', name: 'Mohamed Light', region: 'EG', flag: '🇪🇬', trophies: 9180, bestTrophies: 9320, wins: 4820, threeCrowns: 1490, kingLevel: 15, clanName: 'Nova Esports', clanBadge: '🌟', rankDelta: 0, isRealPlayer: false, avatar: '👑', mood: 'leader', deckIds: ['miner', 'poison', 'wallbreakers', 'knight', 'ewiz', 'thelog', 'skeletons', 'icespirit'] },
    { id: 'lb_2', tag: '#8UL9CR2V', name: 'Morten_DE', region: 'DE', flag: '🇩🇪', trophies: 8940, bestTrophies: 9100, wins: 4190, threeCrowns: 1320, kingLevel: 15, clanName: 'SK Gaming DE', clanBadge: '🔥', rankDelta: 2, isRealPlayer: false, avatar: '🔥', mood: 'leader', deckIds: ['hogrider', 'musketeer', 'icegolem', 'cannon', 'fireball', 'thelog', 'skeletons', 'icespirit'] },
    { id: 'lb_3', tag: '#9QJ4K8PM', name: 'Ryley CR', region: 'CA', flag: '🇨🇦', trophies: 8790, bestTrophies: 8950, wins: 3940, threeCrowns: 1180, kingLevel: 15, clanName: 'Tribe Gaming', clanBadge: '⚡', rankDelta: -1, isRealPlayer: false, avatar: '⚡', mood: 'leader', deckIds: ['goblinbarrel', 'princess', 'knight', 'infernotower', 'rocket', 'thelog', 'goblingang', 'icespirit'] },
    { id: 'lb_4', tag: '#P8V2L9RG', name: 'LucasXGamer', region: 'BR', flag: '🇧🇷', trophies: 8610, bestTrophies: 8740, wins: 3680, threeCrowns: 1210, kingLevel: 15, clanName: 'Nova Esports', clanBadge: '🌟', rankDelta: 1, isRealPlayer: false, avatar: '🎯', mood: 'strict_co', deckIds: ['royalgiant', 'fisherman', 'hunter', 'royalghost', 'lightning', 'thelog', 'electrospirit', 'skeletons'] },
    { id: 'lb_5', tag: '#C9K2M4VY', name: 'Mugi_JP', region: 'JP', flag: '🇯🇵', trophies: 8450, bestTrophies: 8600, wins: 3510, threeCrowns: 1090, kingLevel: 15, clanName: 'Tokyo Crowns', clanBadge: '🏯', rankDelta: -1, isRealPlayer: false, avatar: '🏯', mood: 'leader', deckIds: ['lavahound', 'balloon', 'babydragon', 'megaminion', 'tombstone', 'fireball', 'zap', 'barbarians'] },
    { id: 'lb_6', tag: '#Y2R7P8CL', name: 'BigSpin_DE', region: 'DE', flag: '🇩🇪', trophies: 8120, bestTrophies: 8290, wins: 3290, threeCrowns: 1140, kingLevel: 14, clanName: 'SK Gaming DE', clanBadge: '🔥', rankDelta: 3, isRealPlayer: false, avatar: '⚔️', mood: 'strict_co', deckIds: ['pekka', 'bandit', 'royalghost', 'ewiz', 'magicarcher', 'ramrider', 'poison', 'zap'] },
    { id: 'lb_7', tag: '#L4P9V2KR', name: 'Ian77', region: 'US', flag: '🇺🇸', trophies: 7860, bestTrophies: 8010, wins: 3110, threeCrowns: 980, kingLevel: 14, clanName: 'Tribe Gaming', clanBadge: '⚡', rankDelta: 0, isRealPlayer: false, avatar: '🐗', mood: 'strict_co', deckIds: ['hogrider', 'valkyrie', 'musketeer', 'cannon', 'fireball', 'thelog', 'icespirit', 'skeletons'] },
    { id: 'lb_8', tag: '#Q7M2R9XN', name: 'GolemKing_KR', region: 'KR', flag: '🇰🇷', trophies: 7540, bestTrophies: 7690, wins: 2890, threeCrowns: 1410, kingLevel: 14, clanName: 'Seoul Legends', clanBadge: '🐉', rankDelta: 1, isRealPlayer: false, avatar: '🗿', mood: 'leader', deckIds: ['golem', 'nightwitch', 'lumberjack', 'babydragon', 'tornado', 'lightning', 'bomber', 'megaminion'] },

    // High Ladder / Master Tier (4000–7000)
    { id: 'lb_9', tag: '#V3K8N2PL', name: 'JoJonas_DE', region: 'DE', flag: '🇩🇪', trophies: 6890, bestTrophies: 7040, wins: 2540, threeCrowns: 890, kingLevel: 14, clanName: 'Berlin Brawlers', clanBadge: '🐻', rankDelta: 2, isRealPlayer: false, avatar: '🐻', mood: 'leader', deckIds: ['goblingiant', 'sparky', 'darkprince', 'ewiz', 'megaminion', 'zap', 'rage', 'healspirit'] },
    { id: 'lb_10', tag: '#R8P4J6YC', name: 'xBowMaster', region: 'FR', flag: '🇫🇷', trophies: 6420, bestTrophies: 6580, wins: 2310, threeCrowns: 620, kingLevel: 14, clanName: 'Paris Royale', clanBadge: '⚜️', rankDelta: -2, isRealPlayer: false, avatar: '🏹', mood: 'leader', deckIds: ['xbow', 'tesla', 'archers', 'knight', 'fireball', 'thelog', 'icespirit', 'skeletons'] },
    { id: 'lb_11', tag: '#G6T2W9KL', name: 'Meister Yoda', region: 'DE', flag: '🇩🇪', trophies: 5840, bestTrophies: 6010, wins: 1980, threeCrowns: 740, kingLevel: 13, clanName: 'Royal Knights DE', clanBadge: '🛡️', rankDelta: 1, isRealPlayer: false, avatar: '🧙‍♂️', mood: 'leader', deckIds: ['pekka', 'wizard', 'hogrider', 'valkyrie', 'ewiz', 'fireball', 'zap', 'skeletons'] },
    { id: 'lb_12', tag: '#H2N9C4QP', name: 'AlpenKönig', region: 'AT', flag: '🇦🇹', trophies: 5320, bestTrophies: 5490, wins: 1740, threeCrowns: 650, kingLevel: 13, clanName: 'Alpen Royale', clanBadge: '🏔️', rankDelta: 4, isRealPlayer: false, avatar: '🏔️', mood: 'leader', deckIds: ['megaknight', 'ramrider', 'bandit', 'ewiz', 'infernodragon', 'zap', 'poison', 'bats'] },
    { id: 'lb_13', tag: '#J5L8Q2MR', name: 'Klara_CR', region: 'DE', flag: '🇩🇪', trophies: 4860, bestTrophies: 4990, wins: 1520, threeCrowns: 540, kingLevel: 13, clanName: 'Arena Champions', clanBadge: '👑', rankDelta: 0, isRealPlayer: false, avatar: '👑', mood: 'leader', deckIds: ['graveyard', 'bowler', 'icewiz', 'babydragon', 'tornado', 'freeze', 'knight', 'barbarians'] },
    { id: 'lb_14', tag: '#M9R3P7LV', name: 'Ritter_Julian', region: 'DE', flag: '🇩🇪', trophies: 4410, bestTrophies: 4520, wins: 1390, threeCrowns: 480, kingLevel: 12, clanName: 'Royal Knights DE', clanBadge: '🛡️', rankDelta: -1, isRealPlayer: false, avatar: '⚔️', mood: 'strict_co', deckIds: ['royalgiant', 'ewiz', 'darkprince', 'babydragon', 'fireball', 'thelog', 'megaminion', 'electrospirit'] },
    { id: 'lb_15', tag: '#K4W7V2NP', name: 'ElixierPro', region: 'CH', flag: '🇨🇭', trophies: 3980, bestTrophies: 4120, wins: 1180, threeCrowns: 410, kingLevel: 12, clanName: 'Alpen Royale', clanBadge: '🏔️', rankDelta: 2, isRealPlayer: false, avatar: '💧', mood: 'strict_co', deckIds: ['giant', 'prince', 'darkprince', 'megaminion', 'ewiz', 'fireball', 'zap', 'miner'] },

    // Mid Ladder (1200–3800)
    { id: 'lb_16', tag: '#P2Y8K5RL', name: 'Lukas_CR', region: 'DE', flag: '🇩🇪', trophies: 3450, bestTrophies: 3560, wins: 980, threeCrowns: 350, kingLevel: 11, clanName: 'Royal Knights DE', clanBadge: '🛡️', rankDelta: 1, isRealPlayer: false, avatar: '🐗', mood: 'chill', deckIds: ['hogrider', 'musketeer', 'icegolem', 'cannon', 'fireball', 'thelog', 'icespirit', 'skeletons'] },
    { id: 'lb_17', tag: '#T6M4N8QV', name: 'xX_DarkPekka_Xx', region: 'DE', flag: '🇩🇪', trophies: 2910, bestTrophies: 3040, wins: 820, threeCrowns: 310, kingLevel: 11, clanName: 'P.E.K.K.A Elite', clanBadge: '🦾', rankDelta: -2, isRealPlayer: false, avatar: '🦾', mood: 'salty', deckIds: ['pekka', 'megaknight', 'sparky', 'wizard', 'rage', 'zap', 'skarmy', 'minions'] },
    { id: 'lb_18', tag: '#W9J2L4KR', name: 'NikoPlays', region: 'DE', flag: '🇩🇪', trophies: 2480, bestTrophies: 2610, wins: 690, threeCrowns: 245, kingLevel: 10, clanName: 'Berlin Brawlers', clanBadge: '🐻', rankDelta: 3, isRealPlayer: false, avatar: '🎈', mood: 'cocky', deckIds: ['lumberjack', 'balloon', 'freeze', 'babydragon', 'bowler', 'tornado', 'infernodragon', 'barbarians'] },
    { id: 'lb_19', tag: '#N3Q7P2VC', name: 'MiaRoyale', region: 'DE', flag: '🇩🇪', trophies: 2150, bestTrophies: 2230, wins: 590, threeCrowns: 210, kingLevel: 10, clanName: 'Royal Knights DE', clanBadge: '🛡️', rankDelta: 1, isRealPlayer: false, avatar: '👸', mood: 'friendly', deckIds: ['princess', 'goblinbarrel', 'valkyrie', 'babydragon', 'skarmy', 'thelog', 'fireball', 'healspirit'] },
    { id: 'lb_20', tag: '#B8V4K9PL', name: 'ShadowSniper', region: 'GB', flag: '🇬🇧', trophies: 1840, bestTrophies: 1920, wins: 470, threeCrowns: 180, kingLevel: 9, clanName: 'London Knights', clanBadge: '🦁', rankDelta: 0, isRealPlayer: false, avatar: '🎯', mood: 'leader', deckIds: ['magicarcher', 'miner', 'wallbreakers', 'knight', 'bomber', 'tornado', 'zap', 'bats'] },
    { id: 'lb_21', tag: '#D7R2M6NY', name: 'Tim_Arena', region: 'DE', flag: '🇩🇪', trophies: 1490, bestTrophies: 1580, wins: 360, threeCrowns: 140, kingLevel: 9, clanName: 'Arena Champions', clanBadge: '👑', rankDelta: 2, isRealPlayer: false, avatar: '🧙', mood: 'helpful', deckIds: ['giant', 'witch', 'minipekka', 'musketeer', 'babydragon', 'fireball', 'arrows', 'skarmy'] },
    { id: 'lb_22', tag: '#F5P8L2QR', name: 'Sophie_CR', region: 'DE', flag: '🇩🇪', trophies: 1120, bestTrophies: 1190, wins: 280, threeCrowns: 115, kingLevel: 8, clanName: 'P.E.K.K.A Elite', clanBadge: '🦾', rankDelta: -1, isRealPlayer: false, avatar: '🐲', mood: 'friendly', deckIds: ['hogrider', 'valkyrie', 'wizard', 'minions', 'goblinbarrel', 'zap', 'fireball', 'skeletons'] },

    // Starter & Early Arena Ladder (90–950)
    { id: 'lb_23', tag: '#S4K9T2VP', name: 'Leon_99', region: 'DE', flag: '🇩🇪', trophies: 860, bestTrophies: 910, wins: 195, threeCrowns: 84, kingLevel: 7, clanName: 'Berlin Brawlers', clanBadge: '🐻', rankDelta: 1, isRealPlayer: false, avatar: '⚔️', mood: 'friendly', deckIds: ['prince', 'babydragon', 'valkyrie', 'musketeer', 'skarmy', 'fireball', 'arrows', 'knight'] },
    { id: 'lb_24', tag: '#Z8N3W5JL', name: 'ValKyrie_Lisa', region: 'DE', flag: '🇩🇪', trophies: 680, bestTrophies: 720, wins: 148, threeCrowns: 62, kingLevel: 6, clanName: 'Royal Knights DE', clanBadge: '🛡️', rankDelta: 0, isRealPlayer: false, avatar: '🪓', mood: 'helpful', deckIds: ['valkyrie', 'giant', 'archers', 'musketeer', 'bomber', 'fireball', 'arrows', 'minipekka'] },
    { id: 'lb_25', tag: '#Q2L7M9CK', name: 'Rekrut_Ben', region: 'DE', flag: '🇩🇪', trophies: 420, bestTrophies: 460, wins: 92, threeCrowns: 41, kingLevel: 5, clanName: 'Arena Champions', clanBadge: '👑', rankDelta: 2, isRealPlayer: false, avatar: '🛡️', mood: 'friendly', deckIds: ['knight', 'archers', 'giant', 'minipekka', 'musketeer', 'fireball', 'arrows', 'goblins'] },
    { id: 'lb_26', tag: '#X9P2V4RN', name: 'Maxi_Royale', region: 'DE', flag: '🇩🇪', trophies: 240, bestTrophies: 270, wins: 46, threeCrowns: 22, kingLevel: 4, clanName: 'Royal Knights DE', clanBadge: '🛡️', rankDelta: -1, isRealPlayer: false, avatar: '💣', mood: 'chill', deckIds: ['knight', 'archers', 'giant', 'minipekka', 'bomber', 'fireball', 'arrows', 'skeletons'] },
    { id: 'lb_27', tag: '#A4T8J2WP', name: 'Trainer Max', region: 'DE', flag: '🇩🇪', trophies: 90, bestTrophies: 120, wins: 18, threeCrowns: 9, kingLevel: 3, clanName: 'Trainingslager', clanBadge: '🎯', rankDelta: 0, isRealPlayer: false, avatar: '🎯', mood: 'helpful', deckIds: ['knight', 'archers', 'giant', 'minipekka', 'musketeer', 'fireball', 'arrows', 'goblins'] }
];

export const SEED_LEADERBOARD_CLANS = [
    { id: 'cl_1', name: 'Nova Esports', badge: '🌟', region: 'GLOBAL', flag: '🌍', score: 88420, members: 50, reqTrophies: 7000, rankDelta: 0, desc: 'Weltweite Top-Esports-Elite • Aktivität Pflicht!' },
    { id: 'cl_2', name: 'SK Gaming DE', badge: '🔥', region: 'DE', flag: '🇩🇪', score: 84910, members: 49, reqTrophies: 6000, rankDelta: 1, desc: 'Nr. 1 Deutscher Pro-Clan • Clankrieg & Ladder 🔥' },
    { id: 'cl_3', name: 'Tribe Gaming', badge: '⚡', region: 'GLOBAL', flag: '🇺🇸', score: 82350, members: 50, reqTrophies: 6500, rankDelta: -1, desc: 'Top NA & Global Competitive Clash Royale Clan ⚡' },
    { id: 'cl_4', name: 'Tokyo Crowns', badge: '🏯', region: 'GLOBAL', flag: '🇯🇵', score: 78640, members: 48, reqTrophies: 5500, rankDelta: 2, desc: 'Fast Cycle & LavaLoon Spezialisten aus Japan 🏯' },
    { id: 'cl_5', name: 'Seoul Legends', badge: '🐉', region: 'GLOBAL', flag: '🇰🇷', score: 74890, members: 47, reqTrophies: 5000, rankDelta: 0, desc: 'Beatdown & Golem Masters 🐉' },
    { id: 'cl_6', name: 'Berlin Brawlers', badge: '🐻', region: 'DE', flag: '🇩🇪', score: 69420, members: 46, reqTrophies: 2000, rankDelta: 3, desc: 'Starker Berliner Clan • Freundlich & 1v1-aktiv 🐻' },
    { id: 'cl_7', name: 'Alpen Royale', badge: '🏔️', region: 'DE', flag: '🇦🇹', score: 64150, members: 45, reqTrophies: 1600, rankDelta: 1, desc: 'DACH-Community aus AT, CH & DE • Täglich Spenden!' },
    { id: 'cl_8', name: 'Royal Knights DE', badge: '🛡️', region: 'DE', flag: '🇩🇪', score: 58900, members: 48, reqTrophies: 0, rankDelta: 2, desc: 'Deutscher Traditions-Clan • Freundlich, aktiv & spendenstark! 🛡️' },
    { id: 'cl_9', name: 'München Royals', badge: '🦁', region: 'DE', flag: '🇩🇪', score: 56200, members: 45, reqTrophies: 0, rankDelta: 1, desc: 'Bayerischer Top-Clan • Testkämpfe & tägliche Spenden 🦁' },
    { id: 'cl_10', name: 'Arena Champions', badge: '👑', region: 'DE', flag: '🇩🇪', score: 53400, members: 44, reqTrophies: 0, rankDelta: 0, desc: 'Testkämpfe, Deck-Tipps & entspannter Trophäen-Push 👑' },
    { id: 'cl_11', name: 'Madrid Masters', badge: '🐂', region: 'GLOBAL', flag: '🇪🇸', score: 51750, members: 46, reqTrophies: 1200, rankDelta: 2, desc: 'Clan español competitivo • Guerras cada semana 🐂' },
    { id: 'cl_12', name: 'P.E.K.K.A Elite', badge: '🦾', region: 'DE', flag: '🇩🇪', score: 49200, members: 39, reqTrophies: 0, rankDelta: -1, desc: 'Schwere Decks, Clankrieg & aktive Spender 🦾' },
    { id: 'cl_13', name: 'Hamburg Hafen', badge: '⚓', region: 'DE', flag: '🇩🇪', score: 47950, members: 43, reqTrophies: 0, rankDelta: 2, desc: 'Norddeutsche Clash-Crew • Moin & volle Spenden! ⚓' },
    { id: 'cl_14', name: 'Paris Royale', badge: '⚜️', region: 'GLOBAL', flag: '🇫🇷', score: 46800, members: 42, reqTrophies: 1000, rankDelta: 0, desc: 'Clan français actif • Tournois chaque week-end ⚜️' },
    { id: 'cl_15', name: 'Nordic Vikings', badge: '🪓', region: 'GLOBAL', flag: '🇸🇪', score: 44600, members: 44, reqTrophies: 800, rankDelta: 1, desc: 'Scandinavian Clashers • Friendly & Competitive 🪓' },
    { id: 'cl_16', name: 'Köln Kämpfer', badge: '⚔️', region: 'DE', flag: '🇩🇪', score: 43100, members: 41, reqTrophies: 0, rankDelta: 0, desc: 'Lockerer Rheinland-Clan • Jeder ist willkommen! ⚔️' },
    { id: 'cl_17', name: 'London Knights', badge: '🇬🇧', region: 'GLOBAL', flag: '🇬🇧', score: 41300, members: 40, reqTrophies: 500, rankDelta: 1, desc: 'Friendly UK Clashers • Donations & 1v1s 🇬🇧' },
    { id: 'cl_18', name: 'Wien Wächter', badge: '🦅', region: 'DE', flag: '🇦🇹', score: 39400, members: 38, reqTrophies: 0, rankDelta: 3, desc: 'Österreichische Arena-Elite • Spaß & Strategie 🦅' },
    { id: 'cl_19', name: 'Rio Royale', badge: '🌴', region: 'GLOBAL', flag: '🇧🇷', score: 37850, members: 45, reqTrophies: 400, rankDelta: -1, desc: 'Clã brasileiro super ativo • Doações sempre! 🌴' },
    { id: 'cl_20', name: 'Zürich Zapper', badge: '⚡', region: 'DE', flag: '🇨🇭', score: 35900, members: 36, reqTrophies: 0, rankDelta: 1, desc: 'Schweizer Cycle- & Elektro-Deck Fans ⚡' },
    { id: 'cl_21', name: 'New York Titans', badge: '🗽', region: 'GLOBAL', flag: '🇺🇸', score: 34100, members: 41, reqTrophies: 0, rankDelta: 0, desc: 'East Coast Clashers • Open to all active players 🗽' },
    { id: 'cl_22', name: 'Elixier Bande', badge: '💧', region: 'DE', flag: '🇩🇪', score: 31500, members: 37, reqTrophies: 0, rankDelta: 2, desc: '2x Elixier Liebhaber & entspannte Testkämpfe 💧' },
    { id: 'cl_23', name: 'Kronen Jäger DE', badge: '👑', region: 'DE', flag: '🇩🇪', score: 28900, members: 34, reqTrophies: 0, rankDelta: 1, desc: 'Gemeinsam 3-Kronen-Siege & Pass Royale grinden 👑' },
    { id: 'cl_24', name: 'Drachen Garde', badge: '🐲', region: 'DE', flag: '🇩🇪', score: 25400, members: 31, reqTrophies: 0, rankDelta: 0, desc: 'Anfängerfreundlicher Clan • Hilfsbereit & aktiv 🐲' }
];

// Unique additional clanmates per clan so EVERY one of the 24 clans has completely distinct,
// deterministic members (identical on every real player's device!) while ALWAYS including
// every leaderboard player AND every real player/friend whose profile belongs to that clan!
const CLAN_EXTRA_MEMBERS = {
    'Nova Esports': [
        { name: 'Nova_Kael', trophies: 7420, donations: 310, avatar: '🌟', mood: 'chill' },
        { name: 'Nova_Vex', trophies: 6980, donations: 245, avatar: '⚡', mood: 'cocky' },
        { name: 'Nova_Aria', trophies: 6540, donations: 290, avatar: '🏹', mood: 'friendly' }
    ],
    'SK Gaming DE': [
        { name: 'SK_Jannik', trophies: 7180, donations: 280, avatar: '🛡️', mood: 'chill' },
        { name: 'SK_Marlon', trophies: 6610, donations: 195, avatar: '🦾', mood: 'salty' },
        { name: 'SK_Hanna', trophies: 6190, donations: 320, avatar: '👸', mood: 'friendly' }
    ],
    'Tribe Gaming': [
        { name: 'Tribe_Jax', trophies: 7090, donations: 260, avatar: '🔥', mood: 'chill' },
        { name: 'Tribe_Zoe', trophies: 6520, donations: 305, avatar: '🔮', mood: 'friendly' },
        { name: 'Tribe_Cole', trophies: 6080, donations: 175, avatar: '⚔️', mood: 'cocky' }
    ],
    'Tokyo Crowns': [
        { name: 'Kenji_CR', trophies: 7310, donations: 315, avatar: '⚔️', mood: 'strict_co' },
        { name: 'Yuki_Hog', trophies: 6640, donations: 240, avatar: '🐗', mood: 'chill' },
        { name: 'Sora_Loon', trophies: 5980, donations: 210, avatar: '🎈', mood: 'friendly' },
        { name: 'Ren_Cycle', trophies: 5420, donations: 165, avatar: '❄️', mood: 'helpful' }
    ],
    'Seoul Legends': [
        { name: 'Minho_PK', trophies: 6780, donations: 295, avatar: '🦾', mood: 'strict_co' },
        { name: 'Jihoon_CR', trophies: 6120, donations: 225, avatar: '🐉', mood: 'chill' },
        { name: 'Soojin_Ice', trophies: 5590, donations: 260, avatar: '❄️', mood: 'friendly' },
        { name: 'Tae_Lava', trophies: 5140, donations: 140, avatar: '🌋', mood: 'salty' }
    ],
    'Berlin Brawlers': [
        { name: 'Bärlin_Paul', trophies: 4210, donations: 270, avatar: '🐻', mood: 'strict_co' },
        { name: 'SpreeKrieger', trophies: 3140, donations: 185, avatar: '⚔️', mood: 'chill' },
        { name: 'Kiez_Mila', trophies: 1920, donations: 145, avatar: '✨', mood: 'helpful' }
    ],
    'Alpen Royale': [
        { name: 'Tirol_Flo', trophies: 3210, donations: 230, avatar: '🏔️', mood: 'chill' },
        { name: 'Zürich_Lea', trophies: 2670, donations: 195, avatar: '👸', mood: 'friendly' },
        { name: 'GipfelStürmer', trophies: 2040, donations: 120, avatar: '🪓', mood: 'cocky' }
    ],
    'Royal Knights DE': [],
    'München Royals': [
        { name: 'IsarKönig', trophies: 4920, donations: 310, avatar: '🦁', mood: 'leader' },
        { name: 'Bavaria_Max', trophies: 4180, donations: 245, avatar: '⚔️', mood: 'strict_co' },
        { name: 'Servus_Sepp', trophies: 3390, donations: 190, avatar: '🐗', mood: 'chill' },
        { name: 'Clara_MUC', trophies: 2640, donations: 175, avatar: '👸', mood: 'friendly' },
        { name: 'BrezelBomber', trophies: 1890, donations: 95, avatar: '💣', mood: 'helpful' }
    ],
    'Arena Champions': [
        { name: 'Vize_Kira', trophies: 4120, donations: 290, avatar: '⚡', mood: 'strict_co' },
        { name: 'TaktikTobi', trophies: 3290, donations: 195, avatar: '🎯', mood: 'chill' }
    ],
    'Madrid Masters': [
        { name: 'Carlos_CR', trophies: 5120, donations: 295, avatar: '🐂', mood: 'leader' },
        { name: 'Mateo_Hog', trophies: 4380, donations: 230, avatar: '🐗', mood: 'strict_co' },
        { name: 'Lucía_Royale', trophies: 3560, donations: 210, avatar: '🔥', mood: 'friendly' },
        { name: 'Diego_Pekka', trophies: 2790, donations: 140, avatar: '🦾', mood: 'cocky' },
        { name: 'Elena_Log', trophies: 2120, donations: 165, avatar: '🪵', mood: 'chill' }
    ],
    'P.E.K.K.A Elite': [
        { name: 'Lord_Valkyr', trophies: 5340, donations: 275, avatar: '🗿', mood: 'leader' },
        { name: 'ShadowHexer', trophies: 4210, donations: 210, avatar: '🧙‍♀️', mood: 'strict_co' },
        { name: 'GoblinKing07', trophies: 2180, donations: 85, avatar: '👺', mood: 'cocky' }
    ],
    'Hamburg Hafen': [
        { name: 'Käptn_Jan', trophies: 4650, donations: 280, avatar: '⚓', mood: 'leader' },
        { name: 'Elbe_Fynn', trophies: 3890, donations: 225, avatar: '⚔️', mood: 'strict_co' },
        { name: 'Moin_Nele', trophies: 3120, donations: 195, avatar: '👸', mood: 'friendly' },
        { name: 'Sturm_Ole', trophies: 2480, donations: 145, avatar: '⚡', mood: 'chill' },
        { name: 'Hafen_Timo', trophies: 1760, donations: 110, avatar: '🛡️', mood: 'helpful' }
    ],
    'Paris Royale': [
        { name: 'Louis_CR', trophies: 4890, donations: 265, avatar: '⚜️', mood: 'strict_co' },
        { name: 'Chloé_Royale', trophies: 3760, donations: 220, avatar: '👸', mood: 'friendly' },
        { name: 'Théo_Pekka', trophies: 2840, donations: 135, avatar: '🦾', mood: 'salty' },
        { name: 'Camille_Log', trophies: 1950, donations: 160, avatar: '🪵', mood: 'chill' }
    ],
    'Nordic Vikings': [
        { name: 'Björn_CR', trophies: 4540, donations: 270, avatar: '🪓', mood: 'leader' },
        { name: 'Freja_Ice', trophies: 3780, donations: 235, avatar: '❄️', mood: 'strict_co' },
        { name: 'Sven_Golem', trophies: 3040, donations: 180, avatar: '🗿', mood: 'chill' },
        { name: 'Astrid_Bow', trophies: 2390, donations: 160, avatar: '🏹', mood: 'friendly' },
        { name: 'Loki_Zap', trophies: 1820, donations: 115, avatar: '⚡', mood: 'cocky' }
    ],
    'Köln Kämpfer': [
        { name: 'DomRitter', trophies: 4320, donations: 260, avatar: '⚔️', mood: 'leader' },
        { name: 'Rhein_Lukas', trophies: 3540, donations: 215, avatar: '🛡️', mood: 'strict_co' },
        { name: 'Kölle_Jule', trophies: 2890, donations: 190, avatar: '✨', mood: 'friendly' },
        { name: 'Alaaf_Benny', trophies: 2140, donations: 130, avatar: '🔥', mood: 'chill' },
        { name: 'Tobi_Geist', trophies: 1420, donations: 95, avatar: '👻', mood: 'helpful' }
    ],
    'London Knights': [
        { name: 'Arthur_UK', trophies: 3420, donations: 250, avatar: '🦁', mood: 'strict_co' },
        { name: 'Oliver_Hog', trophies: 2610, donations: 190, avatar: '🐗', mood: 'chill' },
        { name: 'Emily_Wiz', trophies: 1540, donations: 145, avatar: '🔥', mood: 'friendly' },
        { name: 'Harry_Zap', trophies: 980, donations: 95, avatar: '⚡', mood: 'helpful' }
    ],
    'Wien Wächter': [
        { name: 'Donau_Felix', trophies: 3980, donations: 240, avatar: '🦅', mood: 'leader' },
        { name: 'Wien_Hannah', trophies: 3250, donations: 205, avatar: '👑', mood: 'strict_co' },
        { name: 'Servus_Moritz', trophies: 2580, donations: 165, avatar: '🐗', mood: 'chill' },
        { name: 'Prater_Lina', trophies: 1940, donations: 140, avatar: '👸', mood: 'friendly' },
        { name: 'Kaiser_Flo', trophies: 1310, donations: 85, avatar: '⚔️', mood: 'helpful' }
    ],
    'Rio Royale': [
        { name: 'Gabriel_BR', trophies: 3820, donations: 255, avatar: '🌴', mood: 'leader' },
        { name: 'Rafael_Hog', trophies: 3110, donations: 195, avatar: '🐗', mood: 'strict_co' },
        { name: 'Beatriz_CR', trophies: 2490, donations: 180, avatar: '🔥', mood: 'friendly' },
        { name: 'Thiago_MK', trophies: 1870, donations: 120, avatar: '🦾', mood: 'cocky' },
        { name: 'Vitor_Zap', trophies: 1260, donations: 90, avatar: '⚡', mood: 'chill' }
    ],
    'Zürich Zapper': [
        { name: 'Limmat_Noel', trophies: 3640, donations: 235, avatar: '⚡', mood: 'leader' },
        { name: 'Helvetia_Mia', trophies: 2980, donations: 190, avatar: '❄️', mood: 'strict_co' },
        { name: 'Züri_Fabio', trophies: 2310, donations: 155, avatar: '🐗', mood: 'chill' },
        { name: 'Alpen_Sara', trophies: 1720, donations: 130, avatar: '👸', mood: 'friendly' },
        { name: 'Choco_Tim', trophies: 1180, donations: 80, avatar: '💣', mood: 'helpful' }
    ],
    'New York Titans': [
        { name: 'NYC_Marcus', trophies: 3520, donations: 225, avatar: '🗽', mood: 'leader' },
        { name: 'Brooklyn_Sam', trophies: 2840, donations: 185, avatar: '⚔️', mood: 'strict_co' },
        { name: 'Queens_Maya', trophies: 2190, donations: 160, avatar: '🔥', mood: 'friendly' },
        { name: 'Bronx_Leo', trophies: 1640, donations: 115, avatar: '🦾', mood: 'cocky' },
        { name: 'Hudson_Eli', trophies: 1090, donations: 85, avatar: '⚡', mood: 'chill' }
    ],
    'Elixier Bande': [
        { name: 'Pumpen_Peter', trophies: 3290, donations: 245, avatar: '💧', mood: 'leader' },
        { name: 'Cycle_Clara', trophies: 2670, donations: 210, avatar: '❄️', mood: 'strict_co' },
        { name: 'Wut_Willi', trophies: 2050, donations: 150, avatar: '🪓', mood: 'cocky' },
        { name: 'Geist_Greta', trophies: 1510, donations: 135, avatar: '👻', mood: 'friendly' },
        { name: 'Zap_Zeno', trophies: 940, donations: 75, avatar: '⚡', mood: 'helpful' }
    ],
    'Kronen Jäger DE': [
        { name: 'DreiKronen_Kai', trophies: 2960, donations: 220, avatar: '👑', mood: 'leader' },
        { name: 'Turm_Tanja', trophies: 2340, donations: 185, avatar: '🏰', mood: 'strict_co' },
        { name: 'Push_Philipp', trophies: 1790, donations: 140, avatar: '🐗', mood: 'chill' },
        { name: 'Stern_Sina', trophies: 1280, donations: 125, avatar: '✨', mood: 'friendly' },
        { name: 'Ritter_Rico', trophies: 760, donations: 70, avatar: '🛡️', mood: 'helpful' }
    ],
    'Drachen Garde': [
        { name: 'Inferno_Erik', trophies: 2580, donations: 205, avatar: '🐲', mood: 'leader' },
        { name: 'BabyDrache_Lia', trophies: 1990, donations: 175, avatar: '🔥', mood: 'strict_co' },
        { name: 'Lavahund_Mats', trophies: 1460, donations: 130, avatar: '🌋', mood: 'chill' },
        { name: 'Flügel_Finja', trophies: 980, donations: 110, avatar: '🦇', mood: 'friendly' },
        { name: 'Funki_Fabi', trophies: 520, donations: 65, avatar: '⚡', mood: 'helpful' }
    ]
};

/**
 * Builds the exact member roster for any clan so that:
 * 1) EVERY player whose leaderboard profile lists `clanName` is guaranteed to be in that clan.
 * 2) EVERY real player / friend whose profile lists `clanName` appears in that clan with isRealPlayer=true!
 * 3) Every clan has its own unique, deterministic members (identical on every player's device!).
 */
export function getLeaderboardRosterForClan(clanName, extraRealPlayers = []) {
    const targetLower = String(clanName || '').toLowerCase();
    const clanMeta = SEED_LEADERBOARD_CLANS.find(c => c.name.toLowerCase() === targetLower);
    const canonicalName = clanMeta ? clanMeta.name : clanName;

    // 1. Collect all recorded real players & friends who belong to this clan (highest priority!)
    const fromReal = (extraRealPlayers || [])
        .filter(p => p && p.name && (p.clanName || '').toLowerCase() === targetLower)
        .map((p, idx) => ({
            id: p.id || `cm_real_${idx}_${p.name}`,
            name: p.name,
            trophies: Math.max(0, Number(p.trophies) || 0),
            donations: Math.max(40, Math.round((p.wins || 40) * 0.25)),
            avatar: '🟢',
            mood: 'friendly',
            isRealPlayer: true
        }));

    // 2. Collect all leaderboard NPC/bot players belonging to this clan
    const fromLeaderboard = SEED_LEADERBOARD_PLAYERS
        .filter(p => (p.clanName || '').toLowerCase() === targetLower)
        .map((p, idx) => ({
            id: `cm_${p.id}_${idx}`,
            name: p.name,
            trophies: p.trophies,
            donations: Math.max(40, Math.round((p.wins || 100) * 0.12)),
            avatar: p.avatar || '⚔️',
            mood: p.mood || 'friendly',
            isRealPlayer: false
        }));

    // 3. Add this clan's own unique extra members (dedup by name)
    const extras = (CLAN_EXTRA_MEMBERS[canonicalName] || []).map((m, idx) => ({
        id: `cm_extra_${canonicalName.replace(/\W+/g, '_')}_${idx}`,
        ...m,
        isRealPlayer: false
    }));

    const seen = new Set();
    const combined = [];
    for (const m of [...fromReal, ...fromLeaderboard, ...extras]) {
        const k = m.name.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        combined.push(m);
    }

    // If it's a completely custom unknown clan name, create unique deterministic clanmates
    if (combined.length === 0) {
        const prefix = canonicalName.replace(/[^A-Za-z0-9ÄÖÜäöüß]/g, '').slice(0, 6) || 'Arena';
        combined.push(
            { id: 'cm_gen_1', name: `${prefix}_Chef`, trophies: 3400, donations: 210, avatar: '👑', mood: 'leader', isRealPlayer: false },
            { id: 'cm_gen_2', name: `${prefix}_Vize`, trophies: 2750, donations: 165, avatar: '⚔️', mood: 'strict_co', isRealPlayer: false },
            { id: 'cm_gen_3', name: `${prefix}_Pro`, trophies: 2120, donations: 120, avatar: '🔥', mood: 'chill', isRealPlayer: false },
            { id: 'cm_gen_4', name: `${prefix}_Nova`, trophies: 1580, donations: 95, avatar: '✨', mood: 'friendly', isRealPlayer: false }
        );
    }

    // Sort by trophies descending and assign authentic Clash Royale roles
    combined.sort((a, b) => b.trophies - a.trophies);
    const members = combined.map((m, idx) => ({
        ...m,
        role: idx === 0 ? 'Anführer' : (idx === 1 ? 'Vize-Anführer' : (idx === 2 ? 'Ältester' : 'Mitglied'))
    }));

    return {
        desc: clanMeta ? clanMeta.desc : `Aktiver Clan „${canonicalName}“ • Spenden, Chat & 1v1 Testkämpfe! 🛡️`,
        members
    };
}

export function computePlayerTag(name) {
    let hash = 2166136261;
    const str = String(name || 'NEON');
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const chars = '0289PYLQGRJCUV';
    let tag = '#';
    let v = Math.abs(hash);
    for (let i = 0; i < 8; i++) {
        tag += chars[v % chars.length];
        v = Math.floor(v / chars.length) + i * 7 + 3;
    }
    return tag;
}

export function attachLeaderboardMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        initLeaderboardSync() {
            if (this._leaderboardSyncInitialized) return;
            this._leaderboardSyncInitialized = true;
            this.leaderboardTab = 'global_players';
            this.leaderboardFilter = 'all';
            this.leaderboardSearch = '';

            if (typeof BroadcastChannel !== 'undefined') {
                try {
                    this._lbChannel = new BroadcastChannel('crown_arena_leaderboard_v1');
                    this._lbChannel.onmessage = (ev) => {
                        const msg = ev.data;
                        if (!msg || !msg.entry || !msg.entry.name) return;
                        if (msg.entry.name === (this.playerName || '• NEON •')) return;
                        this.recordRealPlayerOnLeaderboard(msg.entry, true);
                    };
                } catch (e) {}
            }
        },

        loadRecordedRealPlayers() {
            try {
                const raw = localStorage.getItem(REAL_PLAYERS_STORAGE_KEY);
                if (!raw) return [];
                const arr = JSON.parse(raw);
                return Array.isArray(arr) ? arr : [];
            } catch (e) {
                return [];
            }
        },

        recordRealPlayerOnLeaderboard(entry, silent = false) {
            if (!entry || !entry.name) return;
            const list = this.loadRecordedRealPlayers();
            const cleanName = String(entry.name).trim().slice(0, 24);
            if (!cleanName) return;

            const normalized = {
                id: 'real_' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
                tag: entry.tag || computePlayerTag(cleanName),
                name: cleanName,
                region: entry.region || 'DE',
                flag: entry.flag || '🇩🇪',
                trophies: Math.max(0, Number(entry.trophies) || 0),
                bestTrophies: Math.max(Number(entry.trophies) || 0, Number(entry.bestTrophies) || 0),
                wins: Math.max(0, Number(entry.wins) || 12),
                threeCrowns: Math.max(0, Number(entry.threeCrowns) || 4),
                kingLevel: Math.max(1, Math.min(15, Number(entry.kingLevel) || 1)),
                clanName: entry.clanName || 'Kein Clan',
                clanBadge: entry.clanBadge || '🛡️',
                rankDelta: 1,
                isRealPlayer: true,
                deckIds: sanitizeDeck(entry.deckIds),
                updatedAt: Date.now()
            };

            const idx = list.findIndex(p => p.name.toLowerCase() === cleanName.toLowerCase());
            if (idx >= 0) {
                list[idx] = { ...list[idx], ...normalized };
            } else {
                list.push(normalized);
            }
            // Keep most recent 40 real players
            const trimmed = list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 40);
            try {
                localStorage.setItem(REAL_PLAYERS_STORAGE_KEY, JSON.stringify(trimmed));
            } catch (e) {}

            if (!silent && this._lbChannel) {
                try {
                    this._lbChannel.postMessage({ entry: normalized });
                } catch (e) {}
            }
        },

        broadcastMyLeaderboardProfile() {
            this.initLeaderboardSync();
            if (!this._lbChannel) return;
            const pName = this.playerName || '• NEON •';
            const kingLvl = this.getKingLevel ? this.getKingLevel() : 1;
            try {
                this._lbChannel.postMessage({
                    entry: {
                        name: pName,
                        trophies: this.trophies || 0,
                        bestTrophies: Math.max(this.trophies || 0, this.bestTrophies || 0),
                        wins: this.totalWins || Math.floor((this.trophies || 0) / 30),
                        threeCrowns: Math.floor(((this.totalWins || Math.floor((this.trophies || 0) / 30)) * 0.4)),
                        kingLevel: kingLvl,
                        clanName: this.clanName || 'Kein Clan',
                        deckIds: this.selectedDeckIds || [],
                        region: 'DE',
                        flag: '🇩🇪'
                    }
                });
            } catch (e) {}
        },

        buildLeaderboardPlayers(scope = 'global') {
            const pName = this.playerName || '• NEON •';
            const kingLvl = this.getKingLevel ? this.getKingLevel() : 1;
            const myTrophies = Math.max(0, this.trophies || 0);
            const myWins = Math.max(0, this.totalWins || Math.floor(myTrophies / 30));

            const meEntry = {
                id: 'me_player',
                tag: computePlayerTag(pName),
                name: pName,
                region: 'DE',
                flag: '🇩🇪',
                trophies: myTrophies,
                bestTrophies: Math.max(myTrophies, this.bestTrophies || myTrophies),
                wins: myWins,
                threeCrowns: Math.floor(myWins * 0.42),
                kingLevel: kingLvl,
                clanName: this.clanName || 'Kein Clan',
                clanBadge: '👑',
                rankDelta: 0,
                isRealPlayer: true,
                isMe: true,
                deckIds: sanitizeDeck(this.selectedDeckIds)
            };

            const myUid = this.cloudUid || '';
            const recorded = this.loadRecordedRealPlayers().filter(
                p => p && p.name && (!myUid || p.uid !== myUid) && p.name.toLowerCase() !== pName.toLowerCase()
            );

            // Merge seed players + recorded local real players + EVERY live Firebase cloudPlayer (dedup real accounts by uid!)
            const cloudList = Array.isArray(this.cloudPlayers) ? this.cloudPlayers : [];
            const entries = new Map();

            // 1. Seed players (skip if same name as current player)
            for (const s of SEED_LEADERBOARD_PLAYERS) {
                if (s.name.toLowerCase() === pName.toLowerCase()) continue;
                entries.set('seed:' + s.name.toLowerCase(), { ...s, deckIds: sanitizeDeck(s.deckIds), isMe: false });
            }

            // 2. Every live Firebase cloud player gets its own entry keyed by uid so NO real player is hidden!
            const cloudNames = new Set();
            for (const r of cloudList) {
                if (!r || !r.name) continue;
                if (myUid && r.uid === myUid) continue;
                const uidKey = r.uid ? ('uid:' + r.uid) : ('cloud:' + r.name.toLowerCase());
                cloudNames.add(r.name.toLowerCase());
                // Remove seed bot if a real player has the exact same name
                entries.delete('seed:' + r.name.toLowerCase());
                entries.set(uidKey, {
                    ...r,
                    id: r.id || (r.uid ? 'cloud_' + r.uid : 'real_' + r.name.toLowerCase()),
                    deckIds: sanitizeDeck(r.deckIds),
                    isRealPlayer: true,
                    isMe: false
                });
            }

            // 3. Recorded local real players (PeerJS/BroadcastChannel) if not already represented in cloudList
            for (const r of recorded) {
                const lower = r.name.toLowerCase();
                if (r.uid && entries.has('uid:' + r.uid)) continue;
                if (!r.uid && cloudNames.has(lower)) continue;
                entries.delete('seed:' + lower);
                const key = r.uid ? ('uid:' + r.uid) : ('rec:' + lower);
                entries.set(key, {
                    ...r,
                    id: r.id || ('rec_' + lower),
                    deckIds: sanitizeDeck(r.deckIds),
                    isRealPlayer: true,
                    isMe: false
                });
            }

            if (!this._accountDeleted) {
                entries.set('me', meEntry);
            }

            let list = Array.from(entries.values());
            if (scope === 'local') {
                list = list.filter(p => p.isMe || p.region === 'DE' || p.region === 'AT' || p.region === 'CH');
            }
            list.sort((a, b) => (b.trophies - a.trophies) || (b.wins - a.wins));
            return list.map((p, idx) => ({ ...p, rank: idx + 1 }));
        },

        removePlayerFromLocalLeaderboards(uid, name) {
            const lowerName = String(name || '').trim().toLowerCase();
            // 1. Remove from recorded local real players
            try {
                const recorded = this.loadRecordedRealPlayers().filter(p => {
                    if (!p) return false;
                    if (uid && p.uid === uid) return false;
                    if (lowerName && String(p.name || '').trim().toLowerCase() === lowerName) return false;
                    return true;
                });
                this.saveRecordedRealPlayers(recorded);
            } catch (e) {}

            // 2. Remove from cloudPlayers cache
            if (Array.isArray(this.cloudPlayers)) {
                this.cloudPlayers = this.cloudPlayers.filter(p => {
                    if (!p) return false;
                    if (uid && p.uid === uid) return false;
                    if (lowerName && String(p.name || '').trim().toLowerCase() === lowerName) return false;
                    return true;
                });
                if (typeof this.saveCachedCloudPlayers === 'function') {
                    this.saveCachedCloudPlayers(this.cloudPlayers);
                }
            }

            // 3. Remove from friendsList if present
            if (Array.isArray(this.friendsList)) {
                this.friendsList = this.friendsList.filter(f => {
                    if (!f) return false;
                    if (uid && f.uid === uid) return false;
                    if (lowerName && String(f.name || '').trim().toLowerCase() === lowerName) return false;
                    return true;
                });
                if (typeof this.saveFriendsList === 'function') {
                    this.saveFriendsList();
                }
            }

            if (typeof this.renderLeaderboardModal === 'function') {
                const lbModal = document.getElementById('leaderboard-modal');
                if (lbModal && !lbModal.classList.contains('hidden')) {
                    this.renderLeaderboardModal();
                }
            }
        },

        buildLeaderboardClans(scope = 'global') {
            const byName = new Map();
            for (const c of SEED_LEADERBOARD_CLANS) {
                byName.set(c.name.toLowerCase(), { ...c });
            }
            if (this.clanName) {
                const key = this.clanName.toLowerCase();
                const memberSum = (this.clanMembers || []).reduce((acc, m) => acc + (m.trophies || 0), 0);
                if (byName.has(key)) {
                    const existing = byName.get(key);
                    existing.score = Math.max(existing.score, Math.round(existing.score + (this.trophies || 0) * 0.5));
                    existing.isMyClan = true;
                } else {
                    byName.set(key, {
                        id: 'cl_my_custom',
                        name: this.clanName,
                        badge: '👑',
                        region: 'DE',
                        flag: '🇩🇪',
                        score: Math.max(1200, memberSum * 4 + (this.trophies || 0)),
                        members: Math.max((this.clanMembers || []).length, 3),
                        reqTrophies: 0,
                        rankDelta: 3,
                        desc: this.clanDesc || 'Dein eigener Clan!',
                        isMyClan: true
                    });
                }
            }

            let list = Array.from(byName.values());
            if (scope === 'local') {
                list = list.filter(c => c.region === 'DE' || c.isMyClan);
            }
            list.sort((a, b) => b.score - a.score);
            return list.map((c, idx) => ({ ...c, rank: idx + 1 }));
        },

        openLeaderboardModal(tab) {
            this.initLeaderboardSync();
            if (tab) this.leaderboardTab = tab;
            this.broadcastMyLeaderboardProfile();
            this.syncMyProfileToCloud?.(false);
            this.fetchCloudPlayers?.(true);
            const modal = document.getElementById('leaderboard-modal');
            if (modal) modal.classList.remove('hidden');
            sfx.playChime?.('G5', '32n', -14);
            this.renderLeaderboard();
        },

        closeLeaderboardModal() {
            const modal = document.getElementById('leaderboard-modal');
            if (modal) modal.classList.add('hidden');
            sfx.playChime?.('G5', '32n', -14);
        },

        switchLeaderboardTab(tab) {
            this.leaderboardTab = tab;
            sfx.playChime?.('G5', '32n', -14);
            this.renderLeaderboard();
        },

        setLeaderboardFilter(filter) {
            this.leaderboardFilter = filter;
            sfx.playChime?.('G5', '32n', -14);
            this.renderLeaderboard();
        },

        setLeaderboardSearch(query) {
            this.leaderboardSearch = String(query || '').trim();
            this.renderLeaderboard();
        },

        scrollToMyLeaderboardRank() {
            const row = document.getElementById('lb-my-row');
            if (row) {
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                sfx.playChime?.('G5', '32n', -14);
            } else {
                this.showToast('Setze den Filter auf „Alle“, um deinen Rang zu sehen!');
            }
        },

        renderLeaderboard() {
            this.initLeaderboardSync();
            const listEl = document.getElementById('leaderboard-list');
            const seasonEl = document.getElementById('leaderboard-season-timer');
            const footerEl = document.getElementById('leaderboard-my-rank-bar');
            const filterRow = document.getElementById('leaderboard-filter-row');
            if (!listEl) return;

            if (seasonEl) seasonEl.textContent = '⏳ ' + getSeasonCountdownText();

            // Update tab button active states
            const tabs = ['global_players', 'local_players', 'global_clans', 'local_clans'];
            tabs.forEach(t => {
                const btn = document.getElementById('lb-tab-' + t);
                if (!btn) return;
                const active = this.leaderboardTab === t;
                btn.className = active
                    ? 'py-1.5 px-1.5 rounded-xl bg-amber-400 text-amber-950 font-clash text-[10px] border-b-2 border-amber-600 cursor-pointer shadow'
                    : 'py-1.5 px-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 font-clash text-[10px] border border-white/10 cursor-pointer';
            });

            // Update filter pills
            const isPlayerTab = this.leaderboardTab === 'global_players' || this.leaderboardTab === 'local_players';
            if (filterRow) filterRow.classList.toggle('hidden', !isPlayerTab);
            ['all', 'real', 'clan'].forEach(f => {
                const btn = document.getElementById('lb-filter-' + f);
                if (!btn) return;
                const active = this.leaderboardFilter === f;
                btn.className = active
                    ? 'px-2.5 py-1 rounded-full bg-sky-500 text-white font-clash text-[10px] border border-sky-300 cursor-pointer'
                    : 'px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 font-bold text-[10px] border border-white/10 cursor-pointer';
            });

            const q = (this.leaderboardSearch || '').toLowerCase();

            const renderRankBadge = (rank) => {
                if (rank === 1) return `<div class="w-8 h-8 rounded-xl bg-gradient-to-b from-yellow-300 to-amber-500 border-2 border-yellow-100 flex items-center justify-center font-clash text-sm text-amber-950 shadow">🥇</div>`;
                if (rank === 2) return `<div class="w-8 h-8 rounded-xl bg-gradient-to-b from-slate-200 to-slate-400 border-2 border-white flex items-center justify-center font-clash text-sm text-slate-900 shadow">🥈</div>`;
                if (rank === 3) return `<div class="w-8 h-8 rounded-xl bg-gradient-to-b from-amber-600 to-orange-800 border-2 border-amber-300 flex items-center justify-center font-clash text-sm text-white shadow">🥉</div>`;
                return `<div class="w-8 h-8 rounded-xl bg-slate-800/95 border border-white/15 flex items-center justify-center font-clash text-xs text-sky-200">#${rank}</div>`;
            };

            const renderDelta = (delta) => {
                if (delta > 0) return `<span class="text-[9px] font-black text-emerald-400">▲${delta}</span>`;
                if (delta < 0) return `<span class="text-[9px] font-black text-rose-400">▼${Math.abs(delta)}</span>`;
                return `<span class="text-[9px] font-bold text-slate-500">—</span>`;
            };

            if (isPlayerTab) {
                const scope = this.leaderboardTab === 'local_players' ? 'local' : 'global';
                const fullList = this.buildLeaderboardPlayers(scope);
                this._lastLeaderboardPlayers = fullList;

                let filtered = fullList;
                if (this.leaderboardFilter === 'real') {
                    filtered = filtered.filter(p => p.isRealPlayer || p.isMe);
                } else if (this.leaderboardFilter === 'clan') {
                    filtered = filtered.filter(p => p.isMe || (this.clanName && p.clanName === this.clanName));
                }
                if (q) {
                    filtered = filtered.filter(p =>
                        p.name.toLowerCase().includes(q) ||
                        (p.clanName || '').toLowerCase().includes(q) ||
                        (p.tag || '').toLowerCase().includes(q)
                    );
                }

                if (filtered.length === 0) {
                    listEl.innerHTML = `<div class="text-center py-8 text-xs font-bold text-slate-400">Keine Spieler für diesen Filter gefunden.</div>`;
                } else {
                    listEl.innerHTML = filtered.map(p => {
                        const arena = getArenaInfo(p.trophies);
                        const rowHighlight = p.isMe
                            ? 'bg-gradient-to-r from-sky-800/90 via-blue-900/90 to-indigo-900/90 border-2 border-amber-300 shadow-lg'
                            : (p.rank <= 3
                                ? 'bg-gradient-to-r from-amber-950/60 via-slate-900/95 to-slate-900 border border-amber-400/40 hover:border-amber-300'
                                : 'bg-slate-900/85 hover:bg-slate-800/95 border border-white/10');
                        const badge = p.isMe
                            ? `<span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-amber-950">DU</span>`
                            : (p.isRealPlayer
                                ? `<span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 text-emerald-300">🟢 SPIELER</span>`
                                : `<span class="text-[8px] font-bold px-1.5 py-0.5 rounded bg-slate-700/80 text-slate-300">BOT</span>`);

                        return `
                            <div ${p.isMe ? 'id="lb-my-row"' : ''} onclick="game.openLeaderboardPlayerModal('${p.id}')" class="rounded-2xl p-2 flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition ${rowHighlight}">
                                <div class="flex items-center gap-2 min-w-0">
                                    <div class="flex flex-col items-center shrink-0">
                                        ${renderRankBadge(p.rank)}
                                        ${renderDelta(p.rankDelta)}
                                    </div>
                                    <div class="min-w-0">
                                        <div class="flex items-center gap-1.5 flex-wrap">
                                            <span class="text-xs">${p.flag || '🌍'}</span>
                                            <span class="font-clash text-sm text-white truncate max-w-[130px]">${p.name}</span>
                                            ${badge}
                                        </div>
                                        <div class="text-[10px] text-slate-300 font-bold truncate flex items-center gap-1.5">
                                            <span>${p.clanBadge || '🛡️'} ${p.clanName || 'Kein Clan'}</span>
                                            <span class="text-slate-500">•</span>
                                            <span class="text-sky-300">${arena.icon} ${arena.name}</span>
                                        </div>
                                    </div>
                                </div>
                                <div class="flex items-center gap-1 bg-black/45 border border-amber-400/40 rounded-xl px-2.5 py-1 shrink-0">
                                    <span class="text-xs">🏆</span>
                                    <span class="font-clash text-sm text-amber-300">${p.trophies}</span>
                                </div>
                            </div>
                        `;
                    }).join('') + (this.leaderboardFilter === 'real' && filtered.length <= 1
                        ? `<div class="rounded-2xl p-3 bg-emerald-950/50 border border-emerald-400/35 text-center text-[11px] font-bold text-emerald-200 mt-1">☁️ <b>Live-Cloud aktiv!</b> Alle echten Spieler, die Temu Royale ab <b>v1.0.23</b> öffnen, erscheinen automatisch hier als <b>🟢 SPIELER</b>!</div>`
                        : '');
                }

                // Sticky My Rank Footer
                const me = fullList.find(p => p.isMe);
                if (footerEl && me) {
                    const above = fullList.find(p => p.rank === me.rank - 1);
                    const gapText = above
                        ? `Noch ${Math.max(1, above.trophies - me.trophies + 1)} 🏆 bis Rang #${above.rank} (${above.name})`
                        : '👑 Du bist Platz #1 der Bestenliste!';
                    footerEl.innerHTML = `
                        <div class="flex items-center justify-between gap-2">
                            <div class="min-w-0">
                                <div class="font-clash text-xs text-amber-300">Dein Rang: #${me.rank} • 🏆 ${me.trophies}</div>
                                <div class="text-[10px] font-bold text-sky-200 truncate">${gapText}</div>
                            </div>
                            <button onclick="game.scrollToMyLeaderboardRank()" class="px-2.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-2 border-sky-700 font-clash text-[10px] text-white cursor-pointer shrink-0">
                                📍 Zu mir
                            </button>
                        </div>
                    `;
                }
            } else {
                const scope = this.leaderboardTab === 'local_clans' ? 'local' : 'global';
                const fullClans = this.buildLeaderboardClans(scope);
                let filtered = fullClans;
                if (q) {
                    filtered = filtered.filter(c => c.name.toLowerCase().includes(q));
                }

                if (filtered.length === 0) {
                    listEl.innerHTML = `<div class="text-center py-8 text-xs font-bold text-slate-400">Keine Clans für diese Suche gefunden.</div>`;
                } else {
                    listEl.innerHTML = filtered.map(c => {
                        const isMine = this.clanName && this.clanName.toLowerCase() === c.name.toLowerCase();
                        const rowCls = isMine
                            ? 'bg-gradient-to-r from-emerald-900/85 via-slate-900 to-slate-900 border-2 border-emerald-400 shadow-lg'
                            : 'bg-slate-900/90 border border-white/10';
                        const safeName = c.name.replace(/'/g, "\\'");
                        return `
                            <div class="rounded-2xl p-2.5 flex items-center justify-between gap-2 ${rowCls}">
                                <div class="flex items-center gap-2 min-w-0">
                                    <div class="flex flex-col items-center shrink-0">
                                        ${renderRankBadge(c.rank)}
                                        ${renderDelta(c.rankDelta)}
                                    </div>
                                    <div class="w-9 h-9 rounded-xl bg-slate-800 border border-amber-300/40 flex items-center justify-center text-xl shrink-0">
                                        ${c.badge}
                                    </div>
                                    <div class="min-w-0">
                                        <div class="flex items-center gap-1.5">
                                            <span class="text-xs">${c.flag}</span>
                                            <span class="font-clash text-sm text-white truncate">${c.name}</span>
                                        </div>
                                        <div class="text-[10px] text-slate-300 font-bold">
                                            👥 ${c.members}/50 • 🏆 ${c.score.toLocaleString('de-DE')}
                                        </div>
                                    </div>
                                </div>
                                ${isMine
                                    ? `<span class="px-2.5 py-1.5 rounded-xl bg-emerald-600/40 border border-emerald-400 font-clash text-[10px] text-emerald-200 shrink-0">DEIN CLAN</span>`
                                    : `<button onclick="game.joinClanFromLeaderboard('${safeName}')" class="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-2 border-emerald-700 font-clash text-[10px] text-white cursor-pointer shrink-0">BEITRETEN</button>`
                                }
                            </div>
                        `;
                    }).join('');
                }

                if (footerEl) {
                    const myClan = fullClans.find(c => this.clanName && c.name.toLowerCase() === this.clanName.toLowerCase());
                    footerEl.innerHTML = myClan
                        ? `<div class="flex items-center justify-between"><div class="font-clash text-xs text-emerald-300">Dein Clan: #${myClan.rank} ${myClan.name}</div><div class="font-clash text-xs text-amber-300">🏆 ${myClan.score.toLocaleString('de-DE')}</div></div>`
                        : `<div class="text-[11px] font-bold text-slate-300 text-center">Tritt einem Clan bei, um auf der Clan-Bestenliste mitzukämpfen! 🛡️</div>`;
                }
            }
        },

        openLeaderboardPlayerModal(playerId) {
            const list = this._lastLeaderboardPlayers || this.buildLeaderboardPlayers('global');
            const player = list.find(p => p.id === playerId);
            if (!player) return;
            this._inspectedLeaderboardPlayer = player;
            sfx.playChime?.('G5', '32n', -14);

            const modal = document.getElementById('leaderboard-player-modal');
            const body = document.getElementById('leaderboard-player-body');
            if (!modal || !body) return;

            const arena = getArenaInfo(player.trophies);
            const deckCards = sanitizeDeck(player.deckIds).map(id => CARD_DEFS.find(c => c.id === id)).filter(Boolean);
            const avgElixir = (deckCards.reduce((s, c) => s + c.cost, 0) / Math.max(1, deckCards.length)).toFixed(1);
            const favCard = deckCards[0] || CARD_DEFS[0];

            const playerTypeBadge = player.isMe
                ? `<span class="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 font-black text-[10px]">DU</span>`
                : (player.isRealPlayer
                    ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400 text-emerald-300 font-black text-[10px]">🟢 ECHTER SPIELER</span>`
                    : `<span class="px-2 py-0.5 rounded-full bg-slate-700 text-slate-200 font-bold text-[10px]">🤖 ARENA-BOT</span>`);

            body.innerHTML = `
                <div class="flex items-center justify-between gap-2 mb-3">
                    <div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-base">${player.flag || '🌍'}</span>
                            <span class="font-clash text-xl text-white leading-tight">${player.name}</span>
                            ${playerTypeBadge}
                        </div>
                        <div class="text-[10px] font-mono text-sky-300 mt-0.5">${player.tag} • König-Level ${player.kingLevel}</div>
                        <div class="text-[11px] font-bold text-amber-200 mt-0.5">${player.clanBadge || '🛡️'} ${player.clanName || 'Kein Clan'}</div>
                    </div>
                    <div class="text-right bg-black/45 border border-amber-400/50 rounded-2xl px-3 py-1.5">
                        <div class="text-[9px] font-black text-amber-200 uppercase">Rang #${player.rank}</div>
                        <div class="font-clash text-lg text-amber-300">🏆 ${player.trophies}</div>
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-1.5 mb-3">
                    <div class="bg-slate-950/80 border border-white/10 rounded-xl p-2 text-center">
                        <div class="text-[9px] font-bold text-slate-400 uppercase">Rekord</div>
                        <div class="font-clash text-sm text-amber-300">🏆 ${player.bestTrophies}</div>
                    </div>
                    <div class="bg-slate-950/80 border border-white/10 rounded-xl p-2 text-center">
                        <div class="text-[9px] font-bold text-slate-400 uppercase">Siege</div>
                        <div class="font-clash text-sm text-emerald-300">⚔️ ${player.wins}</div>
                    </div>
                    <div class="bg-slate-950/80 border border-white/10 rounded-xl p-2 text-center">
                        <div class="text-[9px] font-bold text-slate-400 uppercase">3-Kronen</div>
                        <div class="font-clash text-sm text-sky-300">👑 ${player.threeCrowns}</div>
                    </div>
                </div>

                <div class="bg-slate-950/75 border border-white/10 rounded-2xl p-2.5 mb-3">
                    <div class="flex items-center justify-between mb-2">
                        <span class="font-clash text-xs text-sky-200">⚔️ Kampfdeck (${arena.icon} ${arena.name})</span>
                        <span class="text-[10px] font-black text-fuchsia-300">Ø ${avgElixir} 💧</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                        ${deckCards.map(c => `
                            <div class="rounded-xl p-1.5 bg-slate-900 border rarity-${c.rarity} flex flex-col items-center text-center relative">
                                <span class="absolute top-0.5 left-1 text-[9px] font-clash text-fuchsia-300">${c.cost}</span>
                                <span class="text-xl leading-none mt-1">${c.icon}</span>
                                <span class="text-[8px] font-bold text-white truncate w-full mt-0.5">${c.name}</span>
                            </div>
                        `).join('')}
                    </div>
                    <div class="text-[10px] text-slate-300 font-bold mt-2">⭐ Lieblingskarte: <span class="text-amber-300">${favCard.icon} ${favCard.name}</span></div>
                </div>

                <div class="grid ${player.isMe ? 'grid-cols-1' : 'grid-cols-2'} gap-2">
                    ${player.isMe ? '' : `
                        <button onclick="game.copyLeaderboardDeck('${player.id}')" class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 border-b-4 border-blue-800 font-clash text-xs text-white cursor-pointer active:translate-y-0.5">
                            📋 Deck kopieren
                        </button>
                        <button onclick="game.challengeLeaderboardPlayer('${player.id}')" class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 border-b-4 border-orange-700 font-clash text-xs text-white cursor-pointer active:translate-y-0.5">
                            ⚔️ 1v1 Testkampf
                        </button>
                    `}
                    ${(!player.isMe && player.isRealPlayer && player.uid) ? `
                        <button onclick="game.openDirectChatWithPlayer('${String(player.uid).replace(/'/g, '')}', '${String(player.name || 'Spieler').replace(/'/g, '')}', ${Number(player.trophies) || 0}, '${String(player.clanName || 'Kein Clan').replace(/'/g, '')}')" class="col-span-2 py-2.5 px-3 rounded-2xl bg-gradient-to-b from-fuchsia-500 to-purple-700 hover:from-fuchsia-400 hover:to-purple-600 border-b-4 border-purple-900 font-clash text-xs text-white cursor-pointer active:translate-y-0.5">
                            💬 Privat-Chat starten
                        </button>
                    ` : ''}
                    ${player.isMe ? `<button onclick="game.closeLeaderboardPlayerModal()" class="py-2.5 rounded-2xl bg-slate-700 hover:bg-slate-600 font-clash text-xs text-white cursor-pointer">Schließen</button>` : ''}
                </div>
            `;

            modal.classList.remove('hidden');
        },

        closeLeaderboardPlayerModal() {
            const modal = document.getElementById('leaderboard-player-modal');
            if (modal) modal.classList.add('hidden');
            sfx.playChime?.('G5', '32n', -14);
        },

        copyLeaderboardDeck(playerId) {
            const list = this._lastLeaderboardPlayers || this.buildLeaderboardPlayers('global');
            const player = list.find(p => p.id === playerId) || this._inspectedLeaderboardPlayer;
            if (!player) return;

            const deck = sanitizeDeck(player.deckIds);
            // Ensure copied cards are available in collection so the deck is immediately playable
            deck.forEach(id => {
                if (this.collection && !this.collection[id]) {
                    this.collection[id] = { level: 1, count: 1 };
                }
            });
            this.selectedDeckIds = deck;
            if (typeof this.updateLobbyUI === 'function') this.updateLobbyUI();
            if (typeof this.saveProgress === 'function') this.saveProgress();
            sfx.playChime?.('G5', '32n', -14);
            this.showToast(`📋 Deck von ${player.name} wurde in dein Kampfdeck kopiert!`);
            this.closeLeaderboardPlayerModal();
        },

        challengeLeaderboardPlayer(playerId) {
            const list = this._lastLeaderboardPlayers || this.buildLeaderboardPlayers('global');
            const player = list.find(p => p.id === playerId) || this._inspectedLeaderboardPlayer;
            if (!player) return;

            this.closeLeaderboardPlayerModal();
            this.closeLeaderboardModal();
            this.launchMatchWithLoading({
                mode: 'clan_friendly',
                enemyName: `${player.name} (#${player.rank})`,
                enemyLevel: Math.max(1, Math.min(15, player.kingLevel || 9)),
                enemyDeckIds: sanitizeDeck(player.deckIds)
            });
            this.showToast(`⚔️ Testkampf gegen ${player.name} gestartet!`);
        },

        joinClanFromLeaderboard(clanName) {
            if (!clanName) return;
            this.closeLeaderboardModal();
            if (typeof this.joinClan === 'function') {
                this.joinClan(clanName, false);
            }
            if (typeof this.switchTab === 'function') {
                this.switchTab('clan');
            }
        }
    });
}
