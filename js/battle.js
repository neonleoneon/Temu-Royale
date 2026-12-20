import { sfx } from './audio.js';
import {
    CARD_DEFS,
    GOBLIN_UNIT_DEF,
    SKELETON_UNIT_DEF,
    LAVAPUP_UNIT_DEF,
    GOBLIN_BRAWLER_DEF,
    BAT_UNIT_DEF,
    GOLEMITE_UNIT_DEF,
    CURSED_HOG_DEF,
    GUARDIAN_UNIT_DEF,
    GOBLINSTEIN_MONSTER_DEF,
    ELIXIR_GOLEMITE_DEF,
    ELIXIR_BLOB_DEF,
    PHOENIX_EGG_DEF,
    EVO_WB_RUNNER_DEF,
    EVO_DECOY_GOBLIN_DEF,
    EVO_LUMBERJACK_GHOST_DEF,
    EVO_SOULDIER_DEF,
    EVO_GENERAL_GERRY_DEF,
    EVO_DEFS,
    getEvoDef,
    getEvoCannonBarragePoints,
    GRID_W,
    GRID_H,
    RIVER_Y,
    BRIDGE_LEFT_X,
    BRIDGE_RIGHT_X,
} from './cards.js';
import { getTowerStatsForLevel, MAX_TOWER_LEVEL, MAX_CARD_LEVEL } from './kings-journey.js';
import { getArenaForTrophies } from './renderer-3d.js';
import { buildTroop3D, buildBuilding3D } from './models-3d.js';

const MATCH_LOADING_TIPS = [
    '💡 Tipp: Ziehe Riesen & Schweinereiter mit Gebäuden in die Arena-Mitte!',
    '💡 Tipp: Mönchs Reflexion wirft Feuerball, Rakete & Koboldfass direkt zurück!',
    '💡 Tipp: Im letzten Abschnitt startet 2× Elixier – starte jetzt deinen finalen Push!',
    '💡 Tipp: Barbarenkönig wird nach 4 gegnerischen Karten dauerhaft wütend!',
    '💡 Tipp: Setze Fernkämpfer hinter deine Tanks für maximale Durchschlagskraft!',
    '💡 Tipp: Goblinsteins Blitz-Verbindung schockt Boden- UND Lufttruppen!',
    '💡 Tipp: Mit Boss-Banditins Ausweich-Granate kannst du sofort erneut anstürmen!',
    '💡 Tipp: Ein gut platzierter Tornado kann den gegnerischen Königsturm aktivieren!'
];

const SOLO_BOT_NAMES_LIST = [
    'Lukas_CR', 'ShadowKing', 'LenaRoyale', 'Kaito', 'Milo99',
    'TornadoTim', 'ValkyriePro', 'Jonas_YT', 'PekkaBoss', 'Emilia',
    'Noah_DE', 'GolemMaster', 'XBowQueen', 'Finn2010', 'LogBaitLeo',
    'Mina_GG', 'HogCycleMax', 'DrachenLord', 'Svenja', 'Kilian',
    'MegaRitter77', 'Clara', 'Beni_CR', 'Nova_Alex', 'Tobi_Arena',
    'Alina', 'Dario', 'Felix_GG', 'Sarah_CR', 'Trainer Max'
];

export function attachBattleMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
    cancelMatchLoading() {
        if (!this._matchLoadingActive) return false;
        this._matchLoadingCancelled = true;
        this._matchLoadingActive = false;
        this._matchLoadingToken = null;
        const overlay = document.getElementById('match-loading-screen');
        if (overlay) {
            overlay.classList.add('hidden');
            overlay.style.opacity = '1';
        }
        const lobby = document.getElementById('main-lobby');
        if (lobby) lobby.classList.remove('hidden');
        document.getElementById('battle-hud-top')?.classList.add('hidden');
        document.getElementById('battle-hud-bottom')?.classList.add('hidden');
        this.running = false;
        if (typeof sfx.startLobbyMusic === 'function') sfx.startLobbyMusic();
        return true;
    },

    async launchMatchWithLoading(options = {}) {
        if (this._matchLoadingActive) return false;
        if (typeof this.ensureCompleteDeckOrWarn === 'function' && !this.ensureCompleteDeckOrWarn()) return false;

        sfx.unlockAudioSync();
        const overlay = document.getElementById('match-loading-screen');
        if (!overlay) {
            // Fallback if loading screen DOM not present
            await sfx.init();
            sfx.stopLoadingJingle();
            sfx.stopLobbyMusic();
            document.getElementById('main-lobby')?.classList.add('hidden');
            document.getElementById('battle-hud-top')?.classList.remove('hidden');
            document.getElementById('battle-hud-bottom')?.classList.remove('hidden');
            this.resize();
            this.startMatch(options);
            return true;
        }

        const token = Symbol('matchLoad');
        this._matchLoadingToken = token;
        this._matchLoadingActive = true;
        this._matchLoadingCancelled = false;

        const isAborted = () => this._matchLoadingCancelled || this._matchLoadingToken !== token;
        const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
        const waitMs = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        const mode = options.mode || 'solo';
        const arena = getArenaForTrophies(this.trophies || 0);
        const modeLabels = {
            solo: '🏆 TROPHÄEN-KAMPF',
            event: options.eventConfig ? `${options.eventConfig.icon || '⚡'} ${(options.eventConfig.title || 'EVENT').toUpperCase()}` : '⚡ EVENT-KAMPF',
            clan_friendly: '🛡️ TESTKAMPF',
            online_mp: '🌐 ONLINE 1v1'
        };

        // Pre-pick opponent name & level cleanly so loading screen and HUD match 100%
        let resolvedEnemyName = options.enemyName || null;
        if (!resolvedEnemyName && mode === 'solo') {
            const pool = SOLO_BOT_NAMES_LIST.filter(n => n !== this._lastSoloBotName);
            resolvedEnemyName = pool[Math.floor(Math.random() * pool.length)] || 'Lukas_CR';
            this._lastSoloBotName = resolvedEnemyName;
        } else if (!resolvedEnemyName) {
            resolvedEnemyName = mode === 'event' ? 'Event-Herausforderer' : (mode === 'online_mp' ? 'Online-Gegner' : 'Clan-Mitglied');
        }
        const filledDeck = this.selectedDeckIds.filter(Boolean);
        const playerAvgLvl = filledDeck.length > 0
            ? Math.round(filledDeck.reduce((sum, id) => sum + this.getCardProg(id).level, 0) / filledDeck.length)
            : 1;
        const resolvedEnemyLevel = typeof options.enemyLevel === 'number'
            ? Math.max(1, Math.min(MAX_CARD_LEVEL, options.enemyLevel))
            : Math.max(1, Math.min(MAX_CARD_LEVEL, playerAvgLvl));

        const modeBadgeEl = document.getElementById('match-load-mode-badge');
        const arenaBadgeEl = document.getElementById('match-load-arena-badge');
        const playerNameEl = document.getElementById('match-load-player-name');
        const playerSubEl = document.getElementById('match-load-player-sub');
        const playerLvlEl = document.getElementById('match-load-player-lvl');
        const enemyNameEl = document.getElementById('match-load-enemy-name');
        const enemySubEl = document.getElementById('match-load-enemy-sub');
        const enemyLvlEl = document.getElementById('match-load-enemy-lvl');
        const cancelBtnEl = document.getElementById('match-load-cancel-btn');
        const statusEl = document.getElementById('match-load-status');
        const barFillEl = document.getElementById('match-load-bar-fill');
        const pctEl = document.getElementById('match-load-percent');
        const tipEl = document.getElementById('match-load-tip');

        const setProgress = (pct, statusText) => {
            const clamped = Math.max(0, Math.min(100, Math.round(pct)));
            if (barFillEl) barFillEl.style.width = `${clamped}%`;
            if (pctEl) pctEl.textContent = `${clamped}%`;
            if (statusText && statusEl) statusEl.textContent = statusText;
        };

        if (modeBadgeEl) modeBadgeEl.textContent = modeLabels[mode] || '⚔️ KAMPF';
        if (arenaBadgeEl) arenaBadgeEl.textContent = `${arena.icon || '⚔️'} Arena ${arena.id} • ${arena.name}`;
        if (playerNameEl) playerNameEl.textContent = this.playerName || 'Spieler';
        const clanTag = this.clan && this.clan.name ? ` • 🛡️ ${this.clan.name}` : '';
        if (playerSubEl) playerSubEl.textContent = `🏆 ${this.trophies || 0}${clanTag}`;
        const myTowerLv = typeof this.getTowerLevel === 'function' ? this.getTowerLevel() : (this.kingLevel || 1);
        if (playerLvlEl) playerLvlEl.textContent = `Turm Lvl ${myTowerLv}`;
        if (enemyNameEl) enemyNameEl.textContent = mode === 'solo' ? 'Gegner wird gesucht...' : resolvedEnemyName;
        if (enemySubEl) enemySubEl.textContent = mode === 'solo' ? 'Matchmaking läuft...' : `Arena ${arena.id} • Bereit`;
        if (enemyLvlEl) enemyLvlEl.textContent = mode === 'solo' ? 'Lvl ?' : `Lvl ${resolvedEnemyLevel}`;
        if (cancelBtnEl) cancelBtnEl.classList.toggle('hidden', mode === 'online_mp');
        if (tipEl) tipEl.textContent = MATCH_LOADING_TIPS[Math.floor(Math.random() * MATCH_LOADING_TIPS.length)];

        // Show loading screen IMMEDIATELY on frame 0 so Play button feels 100% lag-free!
        overlay.style.opacity = '1';
        overlay.classList.remove('hidden');
        setProgress(6, mode === 'solo' ? 'Gegner wird gesucht...' : 'Verbinde mit Arena...');

        // Let the browser paint the loading screen before doing ANY heavy initialization!
        await nextFrame();
        await nextFrame();
        if (isAborted()) return false;

        // Stage 1: Initialize audio engine asynchronously while bar advances
        setProgress(22, mode === 'solo' ? 'Gegner wird gesucht...' : 'Audio wird geladen...');
        await sfx.init();
        sfx.stopLoadingJingle();
        sfx.stopLobbyMusic();
        if (isAborted()) return false;

        await waitMs(options.fastLoad ? 40 : 220);
        if (isAborted()) return false;

        // Stage 2: Lock in Opponent! Hide Cancel button just like real Clash Royale
        if (cancelBtnEl) cancelBtnEl.classList.add('hidden');
        if (enemyNameEl) enemyNameEl.textContent = resolvedEnemyName;
        const enemyTrophies = Math.max(0, (this.trophies || 0) + Math.floor((Math.random() - 0.5) * 40));
        if (enemySubEl) enemySubEl.textContent = mode === 'solo' ? `🏆 ${enemyTrophies} • Gegner gefunden!` : `Arena ${arena.id} • Bereit!`;
        if (enemyLvlEl) enemyLvlEl.textContent = `Lvl ${resolvedEnemyLevel}`;
        setProgress(45, 'Gegner gefunden! Arena wird geladen...');
        await nextFrame();
        await waitMs(options.fastLoad ? 30 : 180);
        if (isAborted()) return false;

        // Stage 3: Switch DOM to Battle Arena & initialize/resize 3D WebGL renderer behind the loading screen!
        document.getElementById('gameover-overlay')?.classList.add('hidden');
        document.getElementById('main-lobby')?.classList.add('hidden');
        document.getElementById('battle-hud-top')?.classList.remove('hidden');
        document.getElementById('battle-hud-bottom')?.classList.remove('hidden');
        this.resize();
        setProgress(68, '3D-Arena & Türme werden aufgebaut...');
        await nextFrame();
        if (isAborted()) return false;

        // Stage 4: Setup match state & 3D towers without starting the match timer yet
        this.startMatch({
            ...options,
            enemyName: resolvedEnemyName,
            enemyLevel: resolvedEnemyLevel,
            deferLoop: true
        });
        setProgress(82, 'Truppen & Effekte werden vorbereitet...');
        await nextFrame();
        if (isAborted()) return false;

        // Stage 5: Pre-warm 3D meshes & shaders for player's 8 cards + render 1 warm-up frame behind loading screen!
        if (this.use3DGraphics && this.renderer3D) {
            try {
                const warmCards = (this.currentMatchPlayerDeckIds || []).slice(0, 8);
                for (let i = 0; i < warmCards.length; i++) {
                    const cDef = CARD_DEFS.find(c => c.id === warmCards[i]);
                    if (cDef && !String(cDef.type || '').startsWith('spell')) {
                        if (cDef.type === 'building') {
                            buildBuilding3D({ def: cDef, team: 'player' });
                        } else {
                            buildTroop3D({ def: cDef, team: 'player' });
                        }
                    }
                    if (i === 3) {
                        setProgress(90, 'Shader werden vorkompiliert...');
                        await nextFrame();
                    }
                }
            } catch (e) {}
        }
        try {
            this.render(); // First 3D frame + WebGL shader compile happens invisibly behind the loading screen!
        } catch (e) {}
        if (isAborted()) return false;

        setProgress(100, 'Bereit zum Kampf!');
        await waitMs(options.fastLoad ? 40 : 200);
        if (isAborted()) return false;

        // Stage 6: Smooth fade-out reveal & start battle clock cleanly at 3:00!
        overlay.style.opacity = '0';
        this._matchLoadingActive = false;
        this._matchLoadingToken = null;
        sfx.playMatchStart();
        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.loop(t));

        await waitMs(options.fastLoad ? 30 : 280);
        if (!this._matchLoadingActive) {
            overlay.classList.add('hidden');
            overlay.style.opacity = '1';
        }
        return true;
    },

    startMatch(options = {}) {
        this.running = true;
        this.matchMode = options.mode || 'solo';
        this.activeEventConfig = (this.matchMode === 'event' && options.eventConfig) ? options.eventConfig : null;
        this.matchStartTimestamp = Date.now();
        this.timeLeft = 180;
        this.overtime = Boolean(this.activeEventConfig && this.activeEventConfig.suddenDeath);
        this.doubleElixirAnnounced = false;
        this.lastCountdownSec = null;
        const startElixir = (this.activeEventConfig && typeof this.activeEventConfig.startElixir === 'number')
            ? this.activeEventConfig.startElixir
            : 5;
        this.playerElixir = startElixir;
        this.aiElixir = startElixir;
        this.playerCrowns = 0;
        this.aiCrowns = 0;
        this.selectedCardIndex = null;
        this.selectedArenaBuilding = null;
        this.units = [];
        this.projectiles = [];
        this.logs = [];
        this.pendingSpells = [];
        this.effects = [];
        this.beams = [];
        this.burrowers = [];
        this.boulders = [];
        this.rageZones = [];
        this.poisonZones = [];
        this.graveyards = [];
        this.freezeZones = [];
        this.tornadoZones = [];
        this.evoSparkZones = [];
        this.evoZapWaves = [];
        this.evoIceBlasts = [];
        this.evoSnowballs = [];
        const overtimeBadge = document.getElementById('overtime-badge');
        if (overtimeBadge) {
            if (this.overtime) overtimeBadge.classList.remove('hidden');
            else overtimeBadge.classList.add('hidden');
        }

        let chosenCards;
        let aiCardPool;
        if (this.activeEventConfig && this.activeEventConfig.mirrorDeck) {
            const shuffledAll = [...CARD_DEFS].sort(() => Math.random() - 0.5);
            const mirrorChamps = [];
            const mirrorNonChamps = [];
            for (const c of shuffledAll) {
                if (c.rarity === 'champion' || c.isChampion) {
                    if (mirrorChamps.length < 2) mirrorChamps.push(c);
                } else {
                    mirrorNonChamps.push(c);
                }
            }
            const champCount = Math.min(2, Math.floor(Math.random() * 2)); // 0 or 1 Champion like real Mirror Duels
            const pickedChamps = mirrorChamps.slice(0, champCount);
            const pickedOthers = mirrorNonChamps.slice(0, 8 - pickedChamps.length);
            // Put Evo-eligible cards in slots 0 & 1, Champions in slots 2 & 3!
            const evoFirst = [
                ...pickedOthers.filter(c => getEvoDef(c.id)),
                ...pickedOthers.filter(c => !getEvoDef(c.id))
            ];
            const mirrorCards = [
                evoFirst[0],
                evoFirst[1],
                pickedChamps[0] || evoFirst[2],
                pickedChamps[1] || (pickedChamps.length === 1 ? evoFirst[2] : evoFirst[3]),
                ...evoFirst.slice(4 - pickedChamps.length)
            ].slice(0, 8);
            chosenCards = [...mirrorCards];
            aiCardPool = [...mirrorCards];
        } else {
            chosenCards = this.selectedDeckIds.map(id => id ? CARD_DEFS.find(c => c.id === id) : null).filter(Boolean);
            for (const c of CARD_DEFS) {
                if (chosenCards.length >= 8) break;
                if (!chosenCards.some(existing => existing.id === c.id)) chosenCards.push(c);
            }
            const customEnemyDeck = Array.isArray(options.enemyDeckIds) && options.enemyDeckIds.length === 8
                ? options.enemyDeckIds.map(id => CARD_DEFS.find(c => c.id === id)).filter(Boolean)
                : null;
            aiCardPool = (customEnemyDeck && customEnemyDeck.length === 8)
                ? [...customEnemyDeck]
                : (typeof this.pickBotMetaDeck === 'function'
                    ? this.pickBotMetaDeck(this.trophies).cards
                    : [...CARD_DEFS].sort(() => Math.random() - 0.5).slice(0, 8));
        }

        this.currentMatchPlayerDeckIds = chosenCards.map(c => c.id);
        this.currentMatchEnemyDeckIds = this.matchMode === 'online_mp' ? [] : aiCardPool.map(c => c.id);

        // Evolution Slots: Player's active Evos come from Deck Slots 0 & 1 (or first 2 Evo cards in Mirror Deck)!
        const activePlayerEvos = (this.activeEventConfig && this.activeEventConfig.mirrorDeck)
            ? chosenCards.filter(c => getEvoDef(c.id)).slice(0, 2).map(c => c.id)
            : (typeof this.getActiveEvoCardIds === 'function' ? this.getActiveEvoCardIds(this.selectedDeckIds) : []);
        const activeEnemyEvos = this.matchMode === 'online_mp'
            ? []
            : aiCardPool.filter(c => getEvoDef(c.id)).slice(0, 2).map(c => c.id);
        this.playerEvoIds = new Set(activePlayerEvos);
        this.enemyEvoIds = new Set(activeEnemyEvos);
        this.playerEvoCycle = {};
        this.enemyEvoCycle = {};
        activePlayerEvos.forEach(id => { this.playerEvoCycle[id] = 0; });
        activeEnemyEvos.forEach(id => { this.enemyEvoCycle[id] = 0; });

        const shuffled = [...chosenCards].sort(() => Math.random() - 0.5);
        this.playerHand = shuffled.slice(0, 4);
        this.playerNext = shuffled[4];
        this.playerDeck = shuffled.slice(5);

        const aiShuffled = [...aiCardPool].sort(() => Math.random() - 0.5);
        this.aiHand = aiShuffled.slice(0, 4);
        this.aiNext = aiShuffled[4];
        this.aiDeck = aiShuffled.slice(5);

        if (this.matchMode === 'online_mp') {
            this.enemyDisplayName = options.enemyName || 'Online-Gegner';
            this.matchEnemyLevel = options.enemyLevel || 1;
            this.mpState.syncTimer = 0;
            this.mpState.guestEndWaitTimer = 0;
            const modeTag = options.transport === 'peerjs' ? '🟢 P2P Live' : '🟢 Online';
            document.getElementById('hud-enemy-badge').textContent = '1v1';
            document.getElementById('hud-enemy-name').textContent = this.enemyDisplayName;
            document.getElementById('hud-enemy-arena').textContent = `${modeTag} • Lvl ${this.matchEnemyLevel}`;
        } else if (this.matchMode === 'clan_friendly') {
            this.enemyDisplayName = options.enemyName || 'Lukas_CR (Clan)';
            this.matchEnemyLevel = options.enemyLevel || 1;
            document.getElementById('hud-enemy-badge').textContent = 'CLAN';
            document.getElementById('hud-enemy-name').textContent = this.enemyDisplayName;
            document.getElementById('hud-enemy-arena').textContent = `Testkampf • Lvl ${this.matchEnemyLevel}`;
        } else if (this.matchMode === 'event' && this.activeEventConfig) {
            this.enemyDisplayName = options.enemyName || 'Event-Herausforderer';
            const playerAvgLvl = this.selectedDeckIds.reduce((sum, id) => sum + this.getCardProg(id).level, 0) / 8;
            this.matchEnemyLevel = Math.max(1, Math.round(playerAvgLvl));
            document.getElementById('hud-enemy-badge').textContent = 'EVENT';
            document.getElementById('hud-enemy-name').textContent = this.enemyDisplayName;
            document.getElementById('hud-enemy-arena').textContent = `${this.activeEventConfig.icon} ${this.activeEventConfig.title}`;
        } else {
            if (options.enemyName) {
                this.enemyDisplayName = options.enemyName;
                this._lastSoloBotName = options.enemyName;
            } else {
                const pool = SOLO_BOT_NAMES_LIST.filter(n => n !== this._lastSoloBotName);
                const pickedBot = pool[Math.floor(Math.random() * pool.length)] || 'Lukas_CR';
                this._lastSoloBotName = pickedBot;
                this.enemyDisplayName = pickedBot;
            }

            const filledDeck = this.selectedDeckIds.filter(Boolean);
            const playerAvgLvl = filledDeck.length > 0
                ? (filledDeck.reduce((sum, id) => sum + this.getCardProg(id).level, 0) / filledDeck.length)
                : 1;
            const explicitEnemyLv = (options && typeof options.enemyLevel === 'number') ? options.enemyLevel : null;
            this._explicitEnemyLevel = explicitEnemyLv;
            this.matchEnemyLevel = Math.max(1, Math.min(MAX_CARD_LEVEL, explicitEnemyLv !== null ? explicitEnemyLv : Math.round(playerAvgLvl)));

            const arenaNum = getArenaForTrophies(this.trophies).id;
            document.getElementById('hud-enemy-badge').textContent = 'KI';
            document.getElementById('hud-enemy-name').textContent = this.enemyDisplayName;
            document.getElementById('hud-enemy-arena').textContent = `Arena ${arenaNum} • Lvl ${this.matchEnemyLevel}`;
        }

        this.initTowers();
        this.updateHUD();
        this.renderHand();
        if (typeof this.clearEmoteBubbles === 'function') this.clearEmoteBubbles();
        if (typeof this.triggerBotEmote === 'function') this.triggerBotEmote('match_start');

        if (!options.deferLoop) {
            sfx.playMatchStart();
            this.lastTime = performance.now();
            requestAnimationFrame((t) => this.loop(t));
        }
    },

    initTowers() {
        // Authentic Clash Royale Tower Levels (1–16) in Solo Ladder; Tournament Standard (Level 11) in Online 1v1 / Events / Friendly
        const isTournamentStandard = this.matchMode === 'online_mp' || this.matchMode === 'event' || this.matchMode === 'friendly';
        const playerTowerLv = isTournamentStandard
            ? 11
            : (typeof this.getTowerPowerLevel === 'function' ? this.getTowerPowerLevel() : 1);
        const enemyTowerLv = isTournamentStandard
            ? 11
            : (this._explicitEnemyLevel !== null && this._explicitEnemyLevel !== undefined
                ? Math.max(1, Math.min(MAX_TOWER_LEVEL, this._explicitEnemyLevel))
                : Math.max(1, Math.min(MAX_TOWER_LEVEL, playerTowerLv)));

        const pStats = getTowerStatsForLevel(playerTowerLv);
        const eStats = getTowerStatsForLevel(enemyTowerLv);

        this.towers = [
            { id: 'p_left', team: 'player', kind: 'princess', towerLevel: playerTowerLv, gx: 3.5, gy: 25.5, radius: 1.3, hp: pStats.princessHp, maxHp: pStats.princessHp, dmg: pStats.dmg, range: 7.5, hitSpeed: 0.8, cooldown: 0, slowTimer: 0, freezeTimer: 0, lockedTarget: null, active: true, destroyed: false },
            { id: 'p_right', team: 'player', kind: 'princess', towerLevel: playerTowerLv, gx: 14.5, gy: 25.5, radius: 1.3, hp: pStats.princessHp, maxHp: pStats.princessHp, dmg: pStats.dmg, range: 7.5, hitSpeed: 0.8, cooldown: 0, slowTimer: 0, freezeTimer: 0, lockedTarget: null, active: true, destroyed: false },
            { id: 'p_king', team: 'player', kind: 'king', towerLevel: playerTowerLv, gx: 9.0, gy: 29.0, radius: 1.7, hp: pStats.kingHp, maxHp: pStats.kingHp, dmg: pStats.dmg, range: 7.0, hitSpeed: 1.0, cooldown: 0, slowTimer: 0, freezeTimer: 0, lockedTarget: null, active: false, destroyed: false },

            { id: 'e_left', team: 'enemy', kind: 'princess', towerLevel: enemyTowerLv, gx: 3.5, gy: 6.5, radius: 1.3, hp: eStats.princessHp, maxHp: eStats.princessHp, dmg: eStats.dmg, range: 7.5, hitSpeed: 0.8, cooldown: 0, slowTimer: 0, freezeTimer: 0, lockedTarget: null, active: true, destroyed: false },
            { id: 'e_right', team: 'enemy', kind: 'princess', towerLevel: enemyTowerLv, gx: 14.5, gy: 6.5, radius: 1.3, hp: eStats.princessHp, maxHp: eStats.princessHp, dmg: eStats.dmg, range: 7.5, hitSpeed: 0.8, cooldown: 0, slowTimer: 0, freezeTimer: 0, lockedTarget: null, active: true, destroyed: false },
            { id: 'e_king', team: 'enemy', kind: 'king', towerLevel: enemyTowerLv, gx: 9.0, gy: 3.0, radius: 1.7, hp: eStats.kingHp, maxHp: eStats.kingHp, dmg: eStats.dmg, range: 7.0, hitSpeed: 1.0, cooldown: 0, slowTimer: 0, freezeTimer: 0, lockedTarget: null, active: false, destroyed: false }
        ];
    },

    isValidDeployZone(team, gx, gy, card) {
        if (gx < 0.5 || gx > GRID_W - 0.5 || gy < 0.5 || gy > GRID_H - 0.5) return false;
        if (card.type === 'spell' || card.type === 'spell_zap' || card.type === 'spell_barrel' || card.type === 'spell_poison' || card.type === 'spell_graveyard' || card.type === 'spell_freeze' || card.type === 'spell_tornado' || card.type === 'spell_lightning' || card.type === 'spell_snowball' || card.type === 'spell_rage' || card.canDeployAnywhere) return true;

        if (card.type === 'spell_log') {
            return team === 'player' ? gy >= RIVER_Y + 0.5 : gy <= RIVER_Y - 0.5;
        }

        if (gy > RIVER_Y - 1.1 && gy < RIVER_Y + 1.1) return false;

        if (team === 'player') {
            if (gy >= RIVER_Y + 1.1) return true;
            const eLeftDown = this.towers.find(t => t.id === 'e_left').destroyed;
            const eRightDown = this.towers.find(t => t.id === 'e_right').destroyed;
            if (eLeftDown && gx <= 9 && gy >= 11) return true;
            if (eRightDown && gx >= 9 && gy >= 11) return true;
            return false;
        } else {
            return gy <= RIVER_Y - 1.1;
        }
    },

    getEvoCycleState(team, cardId) {
        const evoDef = getEvoDef(cardId);
        if (!evoDef) return { active: false, current: 0, required: 0, ready: false, evoDef: null };
        const evoSet = team === 'player' ? this.playerEvoIds : this.enemyEvoIds;
        if (!evoSet || !evoSet.has(cardId)) {
            return { active: false, current: 0, progress: 0, required: evoDef.cycles, cycles: evoDef.cycles, ready: false, evoDef };
        }
        const map = team === 'player' ? (this.playerEvoCycle || {}) : (this.enemyEvoCycle || {});
        const cur = map[cardId] || 0;
        return {
            active: true,
            current: cur,
            progress: cur,
            required: evoDef.cycles,
            cycles: evoDef.cycles,
            ready: cur >= evoDef.cycles,
            evoDef
        };
    },

    consumeOrAdvanceEvoCycle(team, cardId) {
        const st = this.getEvoCycleState(team, cardId);
        if (!st.active) return false;
        const map = team === 'player'
            ? (this.playerEvoCycle = this.playerEvoCycle || {})
            : (this.enemyEvoCycle = this.enemyEvoCycle || {});
        if (st.current >= st.required) {
            map[cardId] = 0;
            return true;
        }
        map[cardId] = st.current + 1;
        return false;
    },

    tryPlayPlayerCard(handIdx, gx, gy) {
        const card = this.playerHand[handIdx];
        if (!card) return;

        if (this.playerElixir < card.cost) {
            sfx.playError();
            this.spawnFloatingText(gx, gy, "Nicht genug Elixier!", "#f87171");
            return;
        }

        if (!this.isValidDeployZone('player', gx, gy, card)) {
            sfx.playError();
            this.spawnFloatingText(gx, gy, "Ungültige Zone!", "#fbbf24");
            return;
        }

        this.playerElixir -= card.cost;
        sfx.playElixirDrop(gx);
        const myLevel = this.getCardProg(card.id).level;
        const isEvolved = this.consumeOrAdvanceEvoCycle('player', card.id);
        this.deployCard('player', card, gx, gy, myLevel, isEvolved);

        // Broadcast deploy to online opponent if in Online 1v1 mode!
        if (this.matchMode === 'online_mp' && typeof this.mpState.onSendDeploy === 'function') {
            this.mpState.onSendDeploy(card.id, gx, gy, myLevel, isEvolved);
        }

        this.playerDeck.push(card);
        this.playerHand[handIdx] = this.playerNext;
        this.playerNext = this.playerDeck.shift();

        this.selectedCardIndex = null;
        this.selectedArenaBuilding = null;
        this.pointerGrid = null;
        this.renderHand();
    },

    deployCard(team, card, gx, gy, explicitLevel = null, explicitEvolved = null) {
        if (team === 'player' && card && card.id) {
            if (!this._matchPlayedCardIds) this._matchPlayedCardIds = new Set();
            this._matchPlayedCardIds.add(card.id);
            if (typeof this.recordCardMasteryPlay === 'function') {
                this.recordCardMasteryPlay(card.id);
            }
        }
        if (team === 'enemy' && this.matchMode === 'online_mp' && card && card.id) {
            if (!Array.isArray(this.currentMatchEnemyDeckIds)) this.currentMatchEnemyDeckIds = [];
            if (!this.currentMatchEnemyDeckIds.includes(card.id) && this.currentMatchEnemyDeckIds.length < 8) {
                this.currentMatchEnemyDeckIds.push(card.id);
            }
        }
        // Barbarian King Passive (King Rage): every card played by the opponent charges his Rage bar (0->4 -> permanent Rage!)
        if (Array.isArray(this.units)) {
            for (const u of this.units) {
                if (u.team !== team && u.hp > 0 && u.def && u.def.id === 'barbarianking' && !u.bkPermanentRage) {
                    const maxC = u.def.kingRageMax || 4;
                    u.bkRageCharges = Math.min(maxC, (u.bkRageCharges || 0) + 1);
                    if (u.bkRageCharges >= maxC) {
                        u.bkPermanentRage = true;
                        sfx.playSpellImpact('frost_nova', u.gx);
                        this.effects.push({
                            type: 'ring',
                            gx: u.gx,
                            gy: u.gy,
                            radius: 0.25,
                            maxRadius: 2.6,
                            alpha: 1,
                            color: '#d946ef'
                        });
                        if (typeof this.spawnFloatingText === 'function') {
                            this.spawnFloatingText(u.gx, u.gy - 0.8, 'KÖNIGS-WUT!', '#e879f9');
                        }
                    }
                }
            }
        }
        let level;
        if (explicitLevel !== null) {
            level = explicitLevel;
        } else if (team === 'player') {
            level = this.getCardProg(card.id).level;
        } else {
            const cardHash = card.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
            const cardOffset = (cardHash % 3) - 1;
            level = Math.max(1, (this.matchEnemyLevel || 1) + cardOffset);
        }
        const mult = this.getStatMultiplier(level);
        const isEvolved = typeof explicitEvolved === 'boolean'
            ? explicitEvolved
            : this.consumeOrAdvanceEvoCycle(team, card.id);

        const spawnAudioOpts = { team, allowEnemyVoice: card.rarity === 'legendary' || isEvolved };

        if (isEvolved) {
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: 0.3,
                maxRadius: 2.3,
                alpha: 1,
                color: '#e879f9'
            });
            if (typeof this.spawnFloatingText === 'function') {
                const evoDef = getEvoDef(card.id);
                this.spawnFloatingText(gx, gy - 0.8, `💎 ${evoDef ? evoDef.name : 'EVO'}!`, '#f0abfc');
            }
        }

        if (card.type && card.type.startsWith('spell')) {
            this.executeSpellCard(team, card, gx, gy, level, mult, isEvolved);
            return;
        }
        this.deployNonSpellCard(team, card, gx, gy, level, mult, spawnAudioOpts, isEvolved);
    },

    getSpellDeployTime() {
        return 0;
    },

    _triggerZapWave(team, gx, gy, radius, dmg, towerDmg, stunDuration, isEvoWave = false) {
        this.effects.push({
            type: 'skybolt',
            gx,
            gy,
            alpha: 1,
            color: isEvoWave ? '#e879f9' : '#38bdf8'
        });
        this.effects.push({
            type: 'explosion',
            gx,
            gy,
            radius: 0.4,
            maxRadius: radius,
            alpha: 1,
            color: isEvoWave ? '#c026d3' : '#38bdf8'
        });
        for (const u of this.units) {
            if (u.team !== team && u.hp > 0 && Math.hypot(u.gx - gx, u.gy - gy) <= radius + u.def.radius) {
                this.damageEntity(u, dmg);
                u.stunTimer = Math.max(u.stunTimer || 0, stunDuration || 0.5);
                u.cooldown = Math.max(u.cooldown, 0.5);
                u.lockedTarget = null;
                u.beamTime = 0;
                u.isCharged = false;
                u.chargeDist = 0;
                if (u.def && u.def.id === 'sparky') u.cooldown = u.def.hitSpeed;
            }
        }
        for (const t of this.towers) {
            if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= radius + t.radius) {
                this.damageEntity(t, towerDmg);
                t.cooldown = Math.max(t.cooldown, 0.5);
                t.lockedTarget = null;
            }
        }
    },

    _triggerEvoRoyalHogCrash(hog) {
        if (!hog || !hog.evoFlyingHog) return;
        hog.evoFlyingHog = false;
        if (hog.def) hog.def.flying = false;
        const evoRh = getEvoDef('royalhogs') || {};
        const cRad = evoRh.crashRadius || 1.8;
        const cDmg = Math.round((evoRh.crashDmg || 155) * this.getStatMultiplier(hog.level || 1));
        sfx.playSpellImpact('mortar_hit', hog.gx);
        this.effects.push({
            type: 'explosion',
            gx: hog.gx,
            gy: hog.gy,
            radius: 0.25,
            maxRadius: cRad,
            alpha: 0.95,
            color: '#c026d3'
        });
        for (const enemy of this.units) {
            if (enemy.team !== hog.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying && Math.hypot(enemy.gx - hog.gx, enemy.gy - hog.gy) <= cRad + enemy.def.radius) {
                this.damageEntity(enemy, cDmg, hog);
            }
        }
        for (const t of this.towers) {
            if (!t.destroyed && t.team !== hog.team && Math.hypot(t.gx - hog.gx, t.gy - hog.gy) <= cRad + t.radius) {
                this.damageEntity(t, Math.round(cDmg * 0.65), hog);
            }
        }
    },

    _triggerEvoTeslaPulse(unit) {
        if (!unit || !unit.isEvolved || !unit.def || unit.def.id !== 'tesla') return;
        const evoT = getEvoDef('tesla') || {};
        const mult = this.getStatMultiplier(unit.level || 1);
        const rad = evoT.pulseRadius || 6.0;
        const dmg = Math.round((evoT.pulseDmg || 160) * mult);
        const stunDur = evoT.pulseStun || 0.5;
        sfx.playZap(unit.gx);
        this.effects.push({
            type: 'ring',
            gx: unit.gx,
            gy: unit.gy,
            radius: 0.3,
            maxRadius: rad,
            alpha: 1,
            color: '#e879f9'
        });
        this.effects.push({
            type: 'ring',
            gx: unit.gx,
            gy: unit.gy,
            radius: 0.15,
            maxRadius: rad * 0.72,
            alpha: 0.95,
            color: '#38bdf8'
        });
        if (typeof this.spawnFloatingText === 'function') {
            this.spawnFloatingText(unit.gx, unit.gy - 0.8, '⚡ ELEKTROPULS!', '#f0abfc');
        }
        for (const other of this.units) {
            if (other.team !== unit.team && other.hp > 0 && !other.isHidden && Math.hypot(other.gx - unit.gx, other.gy - unit.gy) <= rad + other.def.radius) {
                this.damageEntity(other, dmg, unit);
                if (other.hp > 0) {
                    other.stunTimer = Math.max(other.stunTimer || 0, stunDur);
                    other.isCharged = false;
                    other.chargeDist = 0;
                    other.beamTime = 0;
                    other.lockedTarget = null;
                    if (other.def && other.def.id === 'sparky') other.cooldown = other.def.hitSpeed;
                }
            }
        }
        for (const t of this.towers) {
            if (!t.destroyed && t.team !== unit.team && Math.hypot(t.gx - unit.gx, t.gy - unit.gy) <= rad + t.radius) {
                this.damageEntity(t, Math.round(dmg * 0.4), unit);
            }
        }
    },

    executeSpellCard(team, card, gx, gy, level, mult, isEvolved = false) {
        const spawnAudioOpts = { team, allowEnemyVoice: card.rarity === 'legendary' || isEvolved };

        if (card.type === 'spell_barrel') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const king = this.towers.find(t => t.team === team && t.kind === 'king');
            this.projectiles.push({
                kind: 'barrel',
                team,
                level,
                mult,
                isEvolved: Boolean(isEvolved),
                isDecoyBarrel: false,
                x: king.gx,
                y: king.gy,
                sx: king.gx,
                sy: king.gy,
                tx: gx,
                ty: gy,
                speed: 13,
                color: isEvolved ? '#a855f7' : '#15803d'
            });
            // Evo Goblin Barrel: launches a mirrored Decoy Barrel to the opposite lane simultaneously!
            if (isEvolved) {
                const decoyX = Math.max(1.2, Math.min(GRID_W - 1.2, GRID_W - gx));
                this.projectiles.push({
                    kind: 'barrel',
                    team,
                    level,
                    mult,
                    isEvolved: true,
                    isDecoyBarrel: true,
                    x: king.gx,
                    y: king.gy,
                    sx: king.gx,
                    sy: king.gy,
                    tx: decoyX,
                    ty: gy,
                    speed: 13,
                    color: '#c026d3'
                });
            }
            return;
        }

        if (card.type === 'spell_zap') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const zDmg = Math.round(card.dmg * mult);
            const zTowerDmg = Math.round(card.towerDmg * mult);
            const stunDur = card.stunDuration || 0.5;
            const evoDef = isEvolved ? getEvoDef('zap') : null;
            const waveRadii = (evoDef && Array.isArray(evoDef.waveRadii)) ? evoDef.waveRadii : [card.radius || 2.5];
            // Strike Wave 1 immediately!
            this._triggerZapWave(team, gx, gy, waveRadii[0], zDmg, zTowerDmg, stunDur, Boolean(evoDef));
            // Evo Zap: schedule Waves 2 & 3 (expanding radius 3.0 -> 3.5, 0.75s apart)!
            if (evoDef && evoDef.waves > 1) {
                const interval = evoDef.waveInterval || 0.75;
                if (!Array.isArray(this.evoZapWaves)) this.evoZapWaves = [];
                for (let w = 1; w < evoDef.waves; w++) {
                    this.evoZapWaves.push({
                        team,
                        gx,
                        gy,
                        radius: waveRadii[w] || (2.5 + w * 0.5),
                        dmg: zDmg,
                        towerDmg: zTowerDmg,
                        stunDuration: stunDur,
                        timer: w * interval
                    });
                }
            }
            return;
        }

        if (card.type === 'spell_log') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const isEvoLog = Boolean(isEvolved && card.id === 'thelog');
            const evoLog = isEvoLog ? (getEvoDef('thelog') || {}) : null;
            const logDmgMult = isEvoLog ? (evoLog.dmgMult || 1.25) : 1.0;
            this.logs.push({
                team,
                gx,
                gy,
                dir: team === 'player' ? -1 : 1,
                width: card.width || 3.9,
                distLeft: (card.rollDistance || 10.1) + (isEvoLog ? (evoLog.extraDistance || 3.1) : 0),
                speed: 7.5,
                dmg: Math.round(card.dmg * mult * logDmgMult),
                towerDmg: Math.round(card.towerDmg * mult * logDmgMult),
                isEvolved: isEvoLog,
                burstRadius: isEvoLog ? (evoLog.burstRadius || 2.4) : 0,
                burstDmg: isEvoLog ? Math.round((evoLog.burstDmg || 145) * mult) : 0,
                hitIds: new Set()
            });
            return;
        }

        if (card.type === 'spell') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const king = this.towers.find(t => t.team === team && t.kind === 'king');
            const isRocket = card.id === 'rocket';
            const isArrows = card.id === 'arrows';
            const isEvoFireball = Boolean(isEvolved && card.id === 'fireball');
            this.projectiles.push({
                kind: 'fireball',
                isRocket,
                isArrows,
                isEvolved: isEvoFireball,
                level,
                team,
                x: king.gx,
                y: king.gy,
                sx: king.gx,
                sy: king.gy,
                tx: gx,
                ty: gy,
                speed: isRocket ? 11.5 : (isArrows ? 19.5 : 15.0),
                dmg: Math.round(card.dmg * mult),
                towerDmg: Math.round(card.towerDmg * mult),
                radius: card.radius,
                color: isEvoFireball ? '#c026d3' : (card.color || '#f97316')
            });
            return;
        }

        if (card.type === 'spell_poison') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            this.poisonZones.push({
                team,
                gx,
                gy,
                radius: card.radius || 3.5,
                timer: card.duration || 8.0,
                maxTimer: card.duration || 8.0,
                tickTimer: 0.1,
                dmgPerSec: Math.round(card.dmg * mult),
                towerDmgPerSec: Math.round(card.towerDmg * mult)
            });
            this.effects.push({
                type: 'explosion',
                gx,
                gy,
                radius: 0.4,
                maxRadius: card.radius || 3.5,
                alpha: 0.75,
                color: '#a855f7'
            });
            return;
        }

        if (card.type === 'spell_graveyard') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            this.graveyards.push({
                team,
                gx,
                gy,
                radius: card.radius || 4.0,
                timer: card.duration || 9.5,
                spawnTimer: 1.4,
                level
            });
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: 0.4,
                maxRadius: card.radius || 4.0,
                alpha: 0.9,
                color: '#c084fc'
            });
            return;
        }

        if (card.type === 'spell_freeze') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            sfx.playSpellImpact('frost_nova', gx);
            const dur = card.duration || 4.0;
            const rad = card.radius || 3.0;
            this.freezeZones.push({
                team,
                gx,
                gy,
                radius: rad,
                timer: dur,
                maxTimer: dur
            });
            this.effects.push({
                type: 'explosion',
                gx,
                gy,
                radius: 0.4,
                maxRadius: rad,
                alpha: 0.95,
                color: '#7dd3fc'
            });
            for (const u of this.units) {
                if (u.team !== team && u.hp > 0 && Math.hypot(u.gx - gx, u.gy - gy) <= rad + u.def.radius) {
                    this.damageEntity(u, Math.round((card.dmg || 115) * mult));
                    u.freezeTimer = Math.max(u.freezeTimer || 0, dur);
                    u.isCharged = false;
                    u.chargeDist = 0;
                    u.isDashing = false;
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= rad + t.radius) {
                    this.damageEntity(t, Math.round((card.towerDmg || 35) * mult));
                    t.freezeTimer = Math.max(t.freezeTimer || 0, dur);
                }
            }
            return;
        }

        if (card.type === 'spell_tornado') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const dur = card.duration || 1.5;
            const rad = card.radius || 5.0;
            this.tornadoZones.push({
                team,
                gx,
                gy,
                radius: rad,
                timer: dur,
                maxTimer: dur,
                tickTimer: 0.05,
                spin: 0,
                dmgPerTick: Math.max(1, Math.round(((card.dmg || 168) * mult) / 3)),
                towerDmgPerTick: Math.max(1, Math.round(((card.towerDmg || 59) * mult) / 3))
            });
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: rad,
                maxRadius: 0.6,
                alpha: 0.9,
                color: '#2dd4bf'
            });
            return;
        }

        if (card.type === 'spell_snowball') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const king = this.towers.find(t => t.team === team && t.kind === 'king');
            this.projectiles.push({
                kind: 'snowball',
                team,
                level,
                isEvolved: Boolean(isEvolved),
                x: king ? king.gx : gx,
                y: king ? king.gy : gy,
                sx: king ? king.gx : gx,
                sy: king ? king.gy : gy,
                tx: gx,
                ty: gy,
                speed: 18.5,
                dmg: Math.round((card.dmg || 179) * mult),
                towerDmg: Math.round((card.towerDmg || 54) * mult),
                radius: card.radius || 2.5,
                slowDuration: isEvolved ? ((getEvoDef('snowball') && getEvoDef('snowball').slowDuration) || 3.0) : (card.slowDuration || 2.5),
                knockback: card.knockback || 1.4,
                color: isEvolved ? '#c084fc' : '#bae6fd'
            });
            return;
        }

        if (card.type === 'spell_rage') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const rad = card.radius || 3.0;
            const dur = card.duration || 4.5;
            this.rageZones.push({
                team,
                gx,
                gy,
                radius: rad,
                timer: dur,
                maxTimer: dur
            });
            this.effects.push({
                type: 'explosion',
                gx,
                gy,
                radius: 0.4,
                maxRadius: rad,
                alpha: 0.9,
                color: '#d946ef'
            });
            for (const u of this.units) {
                if (u.team !== team && u.hp > 0 && Math.hypot(u.gx - gx, u.gy - gy) <= rad + u.def.radius) {
                    this.damageEntity(u, Math.round((card.dmg || 192) * mult));
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= rad + t.radius) {
                    this.damageEntity(t, Math.round((card.towerDmg || 58) * mult));
                }
            }
            return;
        }

        if (card.type === 'spell_lightning') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const rad = card.radius || 3.5;
            const maxT = card.maxTargets || 3;
            const candidates = [];
            for (const u of this.units) {
                if (u.team !== team && u.hp > 0 && !u.isHidden && Math.hypot(u.gx - gx, u.gy - gy) <= rad + u.def.radius) {
                    candidates.push({ entity: u, isTower: false, hp: u.hp + (u.shieldHp || 0) });
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= rad + t.radius) {
                    candidates.push({ entity: t, isTower: true, hp: t.hp });
                }
            }
            // Authentic Clash Royale Lightning: strikes the up to 3 highest-HP targets!
            candidates.sort((a, b) => b.hp - a.hp);
            const chosen = candidates.slice(0, maxT);
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: 0.4,
                maxRadius: rad,
                alpha: 0.85,
                color: '#38bdf8'
            });
            chosen.forEach((c) => {
                const target = c.entity;
                sfx.playZap(target.gx);
                this.effects.push({
                    type: 'skybolt',
                    gx: target.gx,
                    gy: target.gy,
                    alpha: 1,
                    color: '#38bdf8'
                });
                this.effects.push({
                    type: 'explosion',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.2,
                    maxRadius: 1.5,
                    alpha: 1,
                    color: '#60a5fa'
                });
                if (c.isTower) {
                    this.damageEntity(target, Math.round((card.towerDmg || 317) * mult));
                    target.cooldown = Math.max(target.cooldown, 0.5);
                    target.lockedTarget = null;
                } else {
                    this.damageEntity(target, Math.round((card.dmg || 1056) * mult));
                    target.stunTimer = Math.max(target.stunTimer || 0, card.stunDuration || 0.5);
                    target.cooldown = Math.max(target.cooldown, 0.5);
                    target.lockedTarget = null;
                    target.isCharged = false;
                    target.chargeDist = 0;
                    if (target.def && target.def.id === 'sparky') {
                        target.cooldown = target.def.hitSpeed;
                    }
                }
            });
            return;
        }
    },

    deployNonSpellCard(team, card, gx, gy, level, mult, spawnAudioOpts, isEvolved = false) {
        // Human-like AI reaction delay whenever the player deploys a troop/building
        if (team === 'player') {
            this.aiTimer = Math.max(this.aiTimer, 0.95 + Math.random() * 0.55);
        }

        // Miner burrows super fast underground from King Tower (routing under the nearest bridge across the river!)
        if (card.id === 'miner') {
            sfx.playCardSpawn(card.id, spawnAudioOpts);
            const king = this.towers.find(t => t.team === team && t.kind === 'king');
            const crossesRiver = (king.gy > RIVER_Y && gy < RIVER_Y) || (king.gy < RIVER_Y && gy > RIVER_Y);
            const bridgeX = Math.abs(gx - BRIDGE_LEFT_X) <= Math.abs(gx - BRIDGE_RIGHT_X) ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
            const waypoints = crossesRiver
                ? [{ x: bridgeX, y: RIVER_Y }, { x: gx, y: gy }]
                : [{ x: gx, y: gy }];
            this.burrowers.push({
                team,
                def: card,
                level,
                isEvolved: Boolean(isEvolved),
                x: king.gx,
                y: king.gy,
                tx: gx,
                ty: gy,
                waypoints,
                wpIdx: 0,
                speed: 22.0,
                dirtTimer: 0
            });
            return;
        }

        // Standard Troop or Building Spawn (unique per-card sound + voice line!)
        sfx.playCardSpawn(card.id, spawnAudioOpts);
        if (card.id === 'goblinstein') {
            const dir = team === 'player' ? -1 : 1;
            const docX = Math.max(0.8, Math.min(GRID_W - 0.8, gx));
            const docY = Math.max(0.8, Math.min(GRID_H - 0.8, gy));
            const monX = docX;
            const monY = Math.max(1.0, Math.min(GRID_H - 1.0, gy + dir * 1.6));
            const doctor = this.spawnUnit(team, card, docX, docY, level, { isEvolved });
            const monster = this.spawnUnit(team, GOBLINSTEIN_MONSTER_DEF, monX, monY, level);
            if (doctor && monster) {
                doctor.linkedMonster = monster;
                doctor.monsterAnchorX = monster.gx;
                doctor.monsterAnchorY = monster.gy;
                monster.linkedDoctor = doctor;
            }
            return;
        }
        const count = card.count || 1;
        for (let i = 0; i < count; i++) {
            let ox = 0;
            let oy = 0;
            if (card.id === 'royalhogs' && count === 4) {
                ox = (i - 1.5) * 0.85;
                oy = 0;
            } else if (count > 1) {
                const ang = (i / count) * Math.PI * 2;
                const spread = count >= 10 ? 1.15 : (count >= 6 ? 0.9 : 0.65);
                ox = Math.cos(ang) * spread;
                oy = Math.sin(ang) * spread;
            }
            const sx = Math.max(0.8, Math.min(GRID_W - 0.8, gx + ox));
            const sy = Math.max(0.8, Math.min(GRID_H - 0.8, gy + oy));
            this.spawnUnit(team, card, sx, sy, level, { isEvolved });
        }

        // Authentic Ice Wizard Spawn Frost Nova (damages & slows nearby enemies immediately!)
        if (card.id === 'icewizard') {
            sfx.playSpellImpact('frost_nova', gx);
            const frostRadius = 2.6;
            const spawnDmg = Math.round((card.dmg || 54) * mult);
            this.effects.push({
                type: 'explosion',
                gx,
                gy,
                radius: 0.35,
                maxRadius: frostRadius,
                alpha: 0.95,
                color: '#7dd3fc'
            });
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: 0.25,
                maxRadius: frostRadius,
                alpha: 1,
                color: '#e0f2fe'
            });
            for (const enemy of this.units) {
                if (enemy.team !== team && Math.hypot(enemy.gx - gx, enemy.gy - gy) <= frostRadius + enemy.def.radius) {
                    this.damageEntity(enemy, spawnDmg);
                    enemy.slowTimer = Math.max(enemy.slowTimer || 0, 2.5);
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= frostRadius + t.radius) {
                    this.damageEntity(t, spawnDmg);
                    t.slowTimer = Math.max(t.slowTimer || 0, 2.5);
                }
            }
        }

        // Authentic Electro Wizard Spawn Zap (damages, stuns 0.5s & resets targets/charges in 2.5 radius!)
        if (card.id === 'ewiz') {
            sfx.playZap(gx);
            const zapRadius = 2.5;
            const zapDmg = Math.round(192 * mult);
            const zapTowerDmg = Math.round(58 * mult);
            this.effects.push({
                type: 'skybolt',
                gx,
                gy,
                alpha: 1,
                color: '#38bdf8'
            });
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: 0.3,
                maxRadius: zapRadius,
                alpha: 1,
                color: '#38bdf8'
            });
            for (const enemy of this.units) {
                if (enemy.team !== team && enemy.hp > 0 && Math.hypot(enemy.gx - gx, enemy.gy - gy) <= zapRadius + enemy.def.radius) {
                    this.damageEntity(enemy, zapDmg);
                    enemy.stunTimer = Math.max(enemy.stunTimer || 0, 0.5);
                    enemy.cooldown = Math.max(enemy.cooldown, 0.5);
                    enemy.lockedTarget = null;
                    enemy.beamTime = 0;
                    enemy.isCharged = false;
                    enemy.chargeDist = 0;
                    if (enemy.def && enemy.def.id === 'sparky') enemy.cooldown = enemy.def.hitSpeed;
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= zapRadius + t.radius) {
                    this.damageEntity(t, zapTowerDmg);
                    t.cooldown = Math.max(t.cooldown, 0.5);
                    t.lockedTarget = null;
                }
            }
        }

        // Authentic Mega Knight Spawn Smash (heavy area slam + knockback on landing!)
        if (card.id === 'megaknight') {
            sfx.playSpellImpact('mega_slam', gx);
            const slamRadius = 2.4;
            const slamDmg = Math.round((card.dashDmg || 320) * mult);
            this.effects.push({
                type: 'explosion',
                gx,
                gy,
                radius: 0.35,
                maxRadius: slamRadius,
                alpha: 0.95,
                color: '#f97316'
            });
            this.effects.push({
                type: 'ring',
                gx,
                gy,
                radius: 0.3,
                maxRadius: slamRadius * 1.15,
                alpha: 1,
                color: '#facc15'
            });
            for (const enemy of this.units) {
                if (enemy.team !== team && !enemy.def.flying && Math.hypot(enemy.gx - gx, enemy.gy - gy) <= slamRadius + enemy.def.radius) {
                    this.damageEntity(enemy, slamDmg);
                    if (enemy.def.type !== 'building' && (enemy.def.mass || 2) < 7) {
                        const ang = Math.atan2(enemy.gy - gy, enemy.gx - gx);
                        enemy.gx = Math.max(0.8, Math.min(GRID_W - 0.8, enemy.gx + Math.cos(ang) * 0.85));
                        enemy.gy = Math.max(0.8, Math.min(GRID_H - 0.8, enemy.gy + Math.sin(ang) * 0.85));
                    }
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== team && Math.hypot(t.gx - gx, t.gy - gy) <= slamRadius + t.radius) {
                    this.damageEntity(t, slamDmg);
                }
            }
        }
        // Evo Cannon: 9-bomb carpet-bombing Cannon Barrage falling fast from high above!
        if (isEvolved && card.id === 'cannon') {
            const evoCan = getEvoDef('cannon') || {};
            const bDmg = Math.round((evoCan.barrageDmg || 215) * mult);
            const bTowerDmg = Math.round((evoCan.barrageTowerDmg || 72) * mult);
            const bRad = evoCan.barrageRadius || 2.0;
            sfx.playRangedShot('mortar', gx);
            if (typeof this.spawnFloatingText === 'function') {
                this.spawnFloatingText(gx, gy - 0.9, '💥 KANONENHAGEL!', '#f0abfc');
            }
            const pts = getEvoCannonBarragePoints(team, gx, gy);
            for (const pt of pts) {
                this.projectiles.push({
                    kind: 'evo_cannon_bomb',
                    style: 'evo_cannon_bomb',
                    isEvolved: true,
                    team,
                    x: pt.gx,
                    y: pt.gy,
                    tx: pt.gx,
                    ty: pt.gy,
                    row: pt.row,
                    col: pt.col,
                    delay: pt.delay,
                    elapsed: 0,
                    fallDuration: 0.44,
                    startHeight: 16.0,
                    height: 16.0,
                    dmg: bDmg,
                    towerDmg: bTowerDmg,
                    radius: bRad
                });
            }
        }
        // Evo Skeleton Army: spawns armored General Gerry in the center to rally Ghost Skeletons!
        if (isEvolved && card.id === 'skarmy') {
            const gerry = this.spawnUnit(team, EVO_GENERAL_GERRY_DEF, gx, gy, level, { isEvolved: true });
            if (gerry) {
                this.effects.push({ type: 'ring', gx, gy, radius: 0.2, maxRadius: 1.8, alpha: 0.95, color: '#c026d3' });
                if (typeof this.spawnFloatingText === 'function') {
                    this.spawnFloatingText(gx, gy - 0.9, '💀 GENERAL GERRY!', '#f0abfc');
                }
            }
        }
    },

    spawnUnit(team, baseDef, gx, gy, level = 1, opts = {}) {
        const isEvolved = Boolean((opts && opts.isEvolved) || baseDef.isEvoUnit);
        const evoDef = isEvolved ? getEvoDef(baseDef.id) : null;
        const mult = this.getStatMultiplier(level);
        const hpBonusMult = (evoDef && evoDef.hpMult) ? evoDef.hpMult : 1.0;
        const evoShieldScaled = (evoDef && evoDef.evoShieldHp) ? Math.round(evoDef.evoShieldHp * mult) : 0;
        const isEvoFlyingHog = Boolean(isEvolved && baseDef.id === 'royalhogs');
        const scaledDef = {
            ...baseDef,
            flying: isEvoFlyingHog ? true : Boolean(baseDef.flying),
            hp: Math.round((baseDef.hp || 100) * mult * hpBonusMult),
            dmg: Math.round((baseDef.dmg || 0) * mult),
            hitSpeed: Number(((baseDef.hitSpeed || 1.0) * ((evoDef && evoDef.hitSpeedMult) ? evoDef.hitSpeedMult : 1.0)).toFixed(2)),
            range: (baseDef.range || 1.0) + ((evoDef && evoDef.rangeBonus) ? evoDef.rangeBonus : 0),
            towerDmg: baseDef.towerDmg ? Math.round(baseDef.towerDmg * mult) : 0,
            dashDmg: baseDef.dashDmg ? Math.round(baseDef.dashDmg * mult) : 0,
            sparkDmg: baseDef.sparkDmg ? Math.round(baseDef.sparkDmg * mult) : 0,
            bolaDmg: baseDef.bolaDmg ? Math.round(baseDef.bolaDmg * mult) : 0,
            deathBombDmg: baseDef.deathBombDmg ? Math.round(baseDef.deathBombDmg * mult) : 0,
            shieldHp: (baseDef.shieldHp ? Math.round(baseDef.shieldHp * mult) : 0) + evoShieldScaled,
            reflectZapDmg: baseDef.reflectZapDmg ? Math.round(baseDef.reflectZapDmg * mult) : 0,
            abilityDashDmg: baseDef.abilityDashDmg ? Math.round(baseDef.abilityDashDmg * mult) : 0
        };
        const deployDur = baseDef.deployTime !== undefined ? baseDef.deployTime : 1.0;

        const u = {
            uid: 'u_' + Math.random().toString(36).slice(2, 9),
            team,
            level,
            isEvolved,
            hasEvoFireShield: Boolean(evoShieldScaled > 0 && baseDef.id === 'wizard'),
            evoRageTimer: 0,
            sniperAmmo: (isEvolved && baseDef.id === 'musketeer') ? ((evoDef && evoDef.sniperAmmo) || 3) : 0,
            evoNetCooldown: (isEvolved && baseDef.id === 'hunter') ? 0.25 : 0,
            evoNetTimer: 0,
            evoGobSpawnTimer: (isEvolved && baseDef.id === 'goblingiant') ? 0.6 : 0,
            evoInfernoKeepTimer: 0,
            evoTrappedUnit: null,
            evoTrappedBy: null,
            evoTrapTick: 0,
            evoFlyingHog: isEvoFlyingHog,
            evoPancakeStacks: 0,
            evoTailwindAllyTimer: 0,
            evoTailwindEnemyTimer: 0,
            isEvoGhostSkeleton: false,
            evoGiantRageTimer: (isEvolved && baseDef.id === 'giant') ? 0.25 : 0,
            evoSpearCooldown: (isEvolved && baseDef.id === 'elitebarbarians') ? 0.25 : 0,
            evoPulseTimer: (isEvolved && baseDef.id === 'electrogiant') ? 1.2 : 0,
            evoWeakenStacks: 0,
            evoMinionShieldReady: Boolean(isEvolved && baseDef.id === 'minionhorde'),
            evoImmuneTimer: 0,
            evoPrincessShotCount: 0,
            evoGolemQuakeTimer: (isEvolved && baseDef.id === 'golem') ? 1.5 : 0,
            evoBalloonDropTimer: (isEvolved && baseDef.id === 'balloon') ? 1.2 : 0,
            evoXbowShotCount: 0,
            isMoving: false,
            def: scaledDef,
            gx,
            gy,
            hp: scaledDef.hp,
            maxHp: scaledDef.hp,
            shieldHp: scaledDef.shieldHp,
            maxShieldHp: scaledDef.shieldHp,
            cooldown: baseDef.id === 'sparky' ? baseDef.hitSpeed : 0.25,
            deployTimer: deployDur,
            maxDeployTimer: deployDur,
            lifetime: baseDef.lifetime || null,
            maxLifetime: baseDef.lifetime || null,
            stunTimer: 0,
            slowTimer: 0,
            freezeTimer: 0,
            snareTimer: 0,
            chargeDist: 0,
            isCharged: false,
            bolaCooldown: 0.4,
            hitFlash: 0,
            spawnTimer: baseDef.spawnInterval ? 1.5 : 0,
            isHidden: Boolean(baseDef.hiddenWhenIdle),
            isDashing: false,
            dashTarget: null,
            isJumping: false,
            jumpStartX: 0,
            jumpStartY: 0,
            jumpTargetX: 0,
            jumpTargetY: 0,
            jumpProgress: 0,
            beamTarget: null,
            beamTime: 0,
            lockedTarget: null,
            isChampion: Boolean(baseDef.isChampion || baseDef.rarity === 'champion'),
            abilityCooldownTimer: 0,
            abilityWindupTimer: 0,
            abilityWindupMax: 1.0,
            abilityChargesLeft: baseDef.abilityMaxCharges ? baseDef.abilityMaxCharges : null,
            bkRageCharges: 0,
            bkPermanentRage: false,
            lightningLinkTimer: 0,
            lightningLinkTickTimer: 0,
            cloakTimer: 0,
            cursedTimer: 0,
            cursedByTeam: null,
            cursedLevel: 1
        };

        this.units.push(u);
        if (u.isChampion && team === 'player') {
            this.updateChampionAbilityHUD();
        }
        return u;
    },

    getActiveChampions(team = 'player') {
        const list = [];
        for (let i = 0; i < this.units.length; i++) {
            const u = this.units[i];
            if (
                u.team === team && u.hp > 0 && u.isChampion && u.def && u.def.abilityType &&
                (u.abilityChargesLeft === null || u.abilityChargesLeft > 0 || (u.abilityWindupTimer || 0) > 0)
            ) {
                list.push(u);
            }
        }
        return list;
    },

    getActiveChampion(team = 'player') {
        const list = this.getActiveChampions(team);
        return list.length > 0 ? list[list.length - 1] : null;
    },

    _syncChampionAbilityButton(btn, champ, refs) {
        btn.classList.remove('hidden');
        btn.dataset.champUid = champ.uid;
        btn.dataset.champId = champ.def.id;

        const abilityCost = champ.def.abilityCost || 1;
        if (refs.iconEl) refs.iconEl.textContent = champ.def.abilityIcon || '⚡';
        const baseLabel = champ.def.abilityName || 'Fähigkeit';
        if (refs.labelEl) {
            refs.labelEl.textContent = champ.abilityChargesLeft !== null ? `${baseLabel} (${champ.abilityChargesLeft}×)` : baseLabel;
        }
        if (refs.costEl) refs.costEl.textContent = abilityCost;

        const windup = Math.max(0, champ.abilityWindupTimer || 0);
        const cd = Math.max(0, champ.abilityCooldownTimer || 0);
        const canAfford = this.playerElixir >= abilityCost;

        if (windup > 0.01) {
            if (refs.cdOverlay) {
                refs.cdOverlay.classList.remove('hidden', 'bg-slate-950/75');
                refs.cdOverlay.classList.add('bg-amber-950/70');
            }
            if (refs.cdText) refs.cdText.textContent = `⚡${windup.toFixed(1)}s`;
            btn.classList.remove('champion-ability-ready', 'opacity-60', 'grayscale');
            btn.classList.add('ring-2', 'ring-yellow-200', 'scale-95');
        } else if (cd > 0.05) {
            if (refs.cdOverlay) {
                refs.cdOverlay.classList.remove('hidden', 'bg-amber-950/70');
                refs.cdOverlay.classList.add('bg-slate-950/75');
            }
            if (refs.cdText) refs.cdText.textContent = `${Math.ceil(cd)}s`;
            btn.classList.remove('champion-ability-ready', 'ring-2', 'ring-yellow-200', 'scale-95');
            btn.classList.add('opacity-85');
        } else {
            if (refs.cdOverlay) refs.cdOverlay.classList.add('hidden');
            btn.classList.remove('ring-2', 'ring-yellow-200', 'scale-95', 'opacity-85');
            if (canAfford && champ.deployTimer <= 0) {
                btn.classList.add('champion-ability-ready');
                btn.classList.remove('opacity-60', 'grayscale');
            } else {
                btn.classList.remove('champion-ability-ready');
                btn.classList.add('opacity-60', 'grayscale');
            }
        }
    },

    updateChampionAbilityHUD() {
        const btn = document.getElementById('champion-ability-btn');
        if (!btn) return;
        const extraWrap = document.getElementById('champion-ability-extra');
        const champs = this.running ? this.getActiveChampions('player') : [];

        if (champs.length === 0) {
            btn.classList.add('hidden');
            btn.classList.remove('champion-ability-ready', 'ring-2', 'ring-yellow-200', 'scale-95');
            delete btn.dataset.champUid;
            delete btn.dataset.champId;
            if (extraWrap && extraWrap.childElementCount > 0) {
                extraWrap.innerHTML = '';
            }
            return;
        }

        // Primary Champion ability button (always champs[0])
        this._syncChampionAbilityButton(btn, champs[0], {
            iconEl: document.getElementById('champion-ability-icon'),
            labelEl: document.getElementById('champion-ability-label'),
            costEl: document.getElementById('champion-ability-cost'),
            cdOverlay: document.getElementById('champion-ability-cd-overlay'),
            cdText: document.getElementById('champion-ability-cd-text')
        });

        // Additional Champion ability buttons (champs[1..n] — one button for EVERY active Champion!)
        if (!extraWrap) return;
        const extras = champs.slice(1);
        const existingBtns = Array.from(extraWrap.querySelectorAll('button.champion-ability-extra-btn'));
        const existingUids = existingBtns.map(b => b.dataset.champUid);
        const targetUids = extras.map(c => c.uid);
        const needsRebuild = existingUids.length !== targetUids.length || existingUids.some((u, i) => u !== targetUids[i]);

        if (needsRebuild) {
            extraWrap.innerHTML = '';
            for (const c of extras) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'champion-ability-extra-btn pointer-events-auto relative w-16 h-16 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-600 border-[3px] border-yellow-100 border-b-4 border-b-amber-900 shadow-2xl flex flex-col items-center justify-center cursor-pointer active:scale-95 transition';
                b.dataset.champUid = c.uid;
                b.dataset.champId = c.def.id;
                b.onclick = () => this.activateChampionAbility('player', false, c.uid);
                b.innerHTML = `
                    <span class="ca-icon text-2xl leading-none drop-shadow">⚡</span>
                    <span class="ca-label font-clash text-[8px] text-amber-950 leading-tight px-1 truncate max-w-full mt-0.5" style="text-shadow:none;">FÄHIGKEIT</span>
                    <span class="ca-cost absolute -top-2 -left-2 w-6 h-6 rounded-full bg-fuchsia-600 border-2 border-white font-clash text-xs text-white flex items-center justify-center shadow">1</span>
                    <div class="ca-cd-overlay hidden absolute inset-0 rounded-2xl bg-slate-950/75 flex items-center justify-center">
                        <span class="ca-cd-text font-clash text-sm text-amber-300">11s</span>
                    </div>
                `;
                extraWrap.appendChild(b);
            }
        }

        const syncedBtns = extraWrap.querySelectorAll('button.champion-ability-extra-btn');
        extras.forEach((c, idx) => {
            const b = syncedBtns[idx];
            if (!b) return;
            this._syncChampionAbilityButton(b, c, {
                iconEl: b.querySelector('.ca-icon'),
                labelEl: b.querySelector('.ca-label'),
                costEl: b.querySelector('.ca-cost'),
                cdOverlay: b.querySelector('.ca-cd-overlay'),
                cdText: b.querySelector('.ca-cd-text')
            });
        });
    },

    _findNextGoldenKnightTarget(u) {
        const chainRange = (u.def && u.def.abilityChainRange) || 5.5;
        const hitSet = u.gkDashHitSet || new Set();
        let best = null;
        let bestD = chainRange;
        for (const enemy of this.units) {
            if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying && !hitSet.has(enemy)) {
                const d = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                if (d <= bestD) { bestD = d; best = enemy; }
            }
        }
        if (!best) {
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== u.team && !hitSet.has(t)) {
                    const d = Math.hypot(t.gx - u.gx, t.gy - u.gy);
                    if (d <= bestD + t.radius) { bestD = d; best = t; }
                }
            }
        }
        return best;
    },

    activateChampionAbility(team = 'player', fromRemote = false, champIdentifier = null) {
        if (!this.running) return false;
        let champ = null;
        if (champIdentifier) {
            const activeList = this.getActiveChampions(team);
            champ = activeList.find(c => c.uid === champIdentifier)
                || activeList.find(c => c.def && c.def.id === champIdentifier && (c.abilityCooldownTimer || 0) <= 0.05 && !(c.abilityWindupTimer > 0))
                || activeList.find(c => c.def && c.def.id === champIdentifier)
                || null;
        } else {
            champ = this.getActiveChampion(team);
        }
        if (!champ || champ.hp <= 0) return false;
        if (
            champ.deployTimer > 0 ||
            (champ.abilityCooldownTimer || 0) > 0.05 ||
            (champ.abilityWindupTimer || 0) > 0.01 ||
            (champ.abilityChargesLeft !== null && champ.abilityChargesLeft <= 0)
        ) {
            if (team === 'player' && !fromRemote) sfx.playError();
            return false;
        }
        const cost = champ.def.abilityCost || 1;
        if (team === 'player') {
            if (!fromRemote && this.playerElixir < cost) {
                sfx.playError();
                return false;
            }
            if (!fromRemote) this.playerElixir = Math.max(0, this.playerElixir - cost);
        } else {
            if (!fromRemote && this.aiElixir < cost) return false;
            if (!fromRemote) this.aiElixir = Math.max(0, this.aiElixir - cost);
        }

        // Authentic Clash Royale 1.0s Champion ability activation delay (windup)!
        const windup = champ.def.abilityWindup !== undefined ? champ.def.abilityWindup : 1.0;
        champ.abilityWindupTimer = windup;
        champ.abilityWindupMax = Math.max(0.05, windup);
        sfx.playCardSpawn(champ.def.id, { team });

        if (team === 'player' && !fromRemote && this.isOnlineMatch && this.mpConn && this.mpConn.open) {
            try { this.mpConn.send({ type: 'champion_ability', champCardId: champ.def.id }); } catch (e) {}
        }
        if (team === 'player') {
            this.updateChampionAbilityHUD();
            this.updateHUD();
        }
        return true;
    },

    _executeChampionAbilityEffect(champ) {
        if (!champ || champ.hp <= 0 || !champ.def || !champ.def.abilityType) return false;
        const team = champ.team;
        champ.abilityCooldownTimer = champ.def.abilityCooldown || 12;

        if (champ.def.abilityType === 'dash_chain') {
            // Golden Knight: Dashing Dash — smooth physical high-speed dash chaining through up to 6 ground enemies!
            champ.gkDashActive = true;
            champ.gkDashHitsLeft = champ.def.abilityMaxChains || 6;
            champ.gkDashHitSet = new Set();
            champ.gkDashTrailTimer = 0;
            champ.gkDashTarget = this._findNextGoldenKnightTarget(champ);
            if (!champ.gkDashTarget) {
                const dir = team === 'player' ? -1 : 1;
                champ.gkDashFallback = {
                    gx: champ.gx,
                    gy: Math.max(1.2, Math.min(GRID_H - 1.2, champ.gy + dir * 3.8))
                };
            } else {
                champ.gkDashFallback = null;
            }

            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playMeleeHit('dash', champ.gx);
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: 0.2,
                maxRadius: 2.0,
                alpha: 1,
                color: '#fde047'
            });
        } else if (champ.def.abilityType === 'cloaking_cape') {
            // Archer Queen: Cloaking Cape — drops all enemy target locks + invisible + 2.8x rapid-fire speed for 3.5s!
            const dur = champ.def.abilityDuration || 3.5;
            champ.cloakTimer = dur;
            champ.isHidden = true;
            for (const other of this.units) {
                if (other.lockedTarget === champ) other.lockedTarget = null;
            }
            for (const t of this.towers) {
                if (t.lockedTarget === champ) t.lockedTarget = null;
            }
            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playSpellImpact('frost_nova', champ.gx);
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: 0.2,
                maxRadius: 2.4,
                alpha: 1,
                color: '#34d399'
            });
        } else if (champ.def.abilityType === 'soul_summoning') {
            // Skeleton King: Graveyard-style Soul Summoning — spawns 6 to 16 Skeletons OVER TIME inside a glowing soul ring!
            const baseSkels = champ.def.abilityBaseSkels || 6;
            const bonusSkels = Math.min(10, champ.soulCount || 0);
            const totalSkels = baseSkels + bonusSkels;
            const interval = 0.34;
            champ.soulCount = 0;
            this.graveyards.push({
                team,
                gx: champ.gx,
                gy: champ.gy,
                radius: 3.4,
                level: champ.level || 1,
                timer: totalSkels * interval + 0.45,
                spawnTimer: 0.08,
                spawnInterval: interval,
                remainingSpawns: totalSkels,
                isSoulSummoning: true,
                color: '#2dd4bf'
            });
            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playSpellImpact('graveyard', champ.gx);
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: 0.25,
                maxRadius: 3.4,
                alpha: 1,
                color: '#2dd4bf'
            });
        } else if (champ.def.abilityType === 'explosive_escape') {
            // Mighty Miner: Explosive Escape — drops ticking bomb & burrows underground across the arena to the mirrored opposite lane!
            const oldX = champ.gx;
            const oldY = champ.gy;
            const mult = this.getStatMultiplier(champ.level || 1);
            const bombRad = champ.def.abilityBombRadius || 2.6;
            this.pendingSpells.push({
                team,
                card: {
                    id: 'mightyminer_bomb',
                    type: 'spell_zap',
                    icon: '💣',
                    dmg: champ.def.abilityBombDmg || 620,
                    towerDmg: Math.round((champ.def.abilityBombDmg || 620) * 0.35),
                    radius: bombRad,
                    stun: 0.35,
                    color: '#f97316'
                },
                gx: oldX,
                gy: oldY,
                level: champ.level || 1,
                mult,
                timer: 0.9,
                maxTimer: 0.9
            });
            // Clear enemy target locks on Mighty Miner as he dives underground
            for (const other of this.units) {
                if (other.lockedTarget === champ) other.lockedTarget = null;
            }
            for (const t of this.towers) {
                if (t.lockedTarget === champ) t.lockedTarget = null;
            }
            champ.mmBurrowActive = true;
            champ.mmBurrowStartX = oldX;
            champ.mmBurrowTargetX = Math.max(1.5, Math.min(GRID_W - 1.5, GRID_W - oldX));
            champ.mmBurrowProgress = 0;
            champ.mmBurrowDirtTimer = 0;
            champ.isHidden = true;
            champ.lockedTarget = null;
            champ.beamTime = 0;
            champ.beamTarget = null;
            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playSpellImpact('explosion', oldX);
            this.effects.push({
                type: 'ring',
                gx: oldX,
                gy: oldY,
                radius: 0.2,
                maxRadius: bombRad,
                alpha: 1,
                color: '#f97316'
            });
        } else if (champ.def.abilityType === 'pensive_protection') {
            // Monk: Pensive Protection — 4s meditation dome: -80% damage taken & reflects ALL enemy projectiles + The Log!
            champ.monkReflectTimer = champ.def.abilityDuration || 4.0;
            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playSpellImpact('frost_nova', champ.gx);
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: 0.2,
                maxRadius: 2.5,
                alpha: 1,
                color: '#facc15'
            });
        } else if (champ.def.abilityType === 'royal_rescue') {
            // Little Prince: Royal Rescue — Guardian spawns behind Little Prince and physically charges forward knocking enemies back!
            const dir = team === 'player' ? -1 : 1;
            const startX = Math.max(1.4, Math.min(GRID_W - 1.4, champ.gx));
            const startY = Math.max(1.6, Math.min(GRID_H - 1.6, champ.gy - dir * 2.6));
            const targetY = Math.max(1.6, Math.min(GRID_H - 1.6, champ.gy + dir * 3.0));
            const mult = this.getStatMultiplier(champ.level || 1);
            const chargeDmg = Math.round((champ.def.abilityChargeDmg || 240) * mult);
            const guard = this.spawnUnit(team, GUARDIAN_UNIT_DEF, startX, startY, champ.level || 1);
            if (guard) {
                guard.deployTimer = 0;
                guard.guardianChargeActive = true;
                guard.guardianChargeTargetY = targetY;
                guard.guardianChargeDir = dir;
                guard.guardianChargeDmg = chargeDmg;
                guard.guardianChargeHitSet = new Set();
                guard.guardianTrailTimer = 0;
            }
            sfx.playCardSpawn('guardian', { team });
            sfx.playMeleeHit('lance', startX);
            this.effects.push({
                type: 'ring',
                gx: startX,
                gy: startY,
                radius: 0.2,
                maxRadius: 2.2,
                alpha: 1,
                color: '#38bdf8'
            });
        } else if (champ.def.abilityType === 'lightning_link') {
            // Goblinstein: Lightning Link — electrifies a crackling beam between Doctor & Monster (or dropped anchor) for 4s!
            const mult = this.getStatMultiplier(champ.level || 1);
            champ.lightningLinkTimer = champ.def.abilityDuration || 4.0;
            champ.lightningLinkTickTimer = 0.04;
            champ.lightningLinkDmg = Math.round((champ.def.abilityTickDmg || 152) * mult);
            champ.lightningLinkTowerDmg = Math.round((champ.def.abilityTowerTickDmg || 54) * mult);
            if (champ.linkedMonster && champ.linkedMonster.hp > 0) {
                champ.monsterAnchorX = champ.linkedMonster.gx;
                champ.monsterAnchorY = champ.linkedMonster.gy;
            } else if (champ.monsterAnchorX === undefined) {
                const dir = team === 'player' ? -1 : 1;
                champ.monsterAnchorX = champ.gx;
                champ.monsterAnchorY = Math.max(1.2, Math.min(GRID_H - 1.2, champ.gy + dir * 2.2));
            }
            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playZap(champ.gx);
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: 0.2,
                maxRadius: 2.2,
                alpha: 1,
                color: '#22d3ee'
            });
        } else if (champ.def.abilityType === 'getaway_grenade') {
            // Boss Bandit: Getaway Grenade — up to 2 uses per deploy; drops smoke, turns invisible, clears aggro & teleports 5.5 tiles back!
            if (champ.abilityChargesLeft !== null) {
                champ.abilityChargesLeft = Math.max(0, champ.abilityChargesLeft - 1);
            }
            const dir = team === 'player' ? -1 : 1;
            const oldX = champ.gx;
            const oldY = champ.gy;
            const tpDist = champ.def.abilityTeleportDist || 5.5;
            const newY = Math.max(1.4, Math.min(GRID_H - 1.4, oldY - dir * tpDist));

            for (const other of this.units) {
                if (other.lockedTarget === champ) other.lockedTarget = null;
            }
            for (const t of this.towers) {
                if (t.lockedTarget === champ) t.lockedTarget = null;
            }
            champ.cloakTimer = champ.def.abilityCloakDuration || 0.85;
            champ.isHidden = true;
            champ.isDashing = false;
            champ.dashTarget = null;
            champ.lockedTarget = null;
            champ.gy = newY;

            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playSpellImpact('frost_nova', oldX);
            this.effects.push({
                type: 'explosion',
                gx: oldX,
                gy: oldY,
                radius: 0.25,
                maxRadius: 2.1,
                alpha: 0.95,
                color: '#14b8a6'
            });
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: 0.2,
                maxRadius: 1.8,
                alpha: 1,
                color: '#2dd4bf'
            });
        } else if (champ.def.abilityType === 'gauntlet_grab') {
            // Barbarian King: Gauntlet Grab — Phase 1: magnetically pulls ALL enemy ground & air troops within 5.5 tiles smoothly to him, THEN Phase 2: slashes & smashes them!
            const mult = this.getStatMultiplier(champ.level || 1);
            const grabRad = champ.def.abilityGrabRadius || 5.5;
            const grabDmg = Math.round((champ.def.abilityGrabDmg || 563) * mult);
            const grabStun = champ.def.abilityGrabStun || 0.7;
            const dir = team === 'player' ? -1 : 1;
            const pullX = champ.gx;
            const pullY = Math.max(1.2, Math.min(GRID_H - 1.2, champ.gy + dir * 1.15));

            const grabbed = [];
            let pulledIdx = 0;
            for (const enemy of this.units) {
                if (enemy.team !== team && enemy.hp > 0 && !enemy.isHidden && enemy.def.type !== 'building') {
                    const d = Math.hypot(enemy.gx - champ.gx, enemy.gy - champ.gy);
                    if (d <= grabRad + enemy.def.radius) {
                        const ang = (pulledIdx * 1.15) % (Math.PI * 2);
                        const spread = Math.min(0.85, 0.25 + pulledIdx * 0.08);
                        const destX = Math.max(0.8, Math.min(GRID_W - 0.8, pullX + Math.cos(ang) * spread));
                        const destY = Math.max(0.8, Math.min(GRID_H - 0.8, pullY + Math.sin(ang) * spread));
                        grabbed.push({
                            unit: enemy,
                            startX: enemy.gx,
                            startY: enemy.gy,
                            destX,
                            destY
                        });
                        enemy.lockedTarget = null;
                        enemy.isCharged = false;
                        enemy.chargeDist = 0;
                        enemy.isDashing = false;
                        enemy.beamTime = 0;
                        pulledIdx++;
                    }
                }
            }

            champ.bkGrabActive = true;
            champ.bkGrabDuration = 0.45;
            champ.bkGrabTimer = 0.45;
            champ.bkGrabTargets = grabbed;
            champ.bkGrabPullX = pullX;
            champ.bkGrabPullY = pullY;
            champ.bkGrabDir = dir;
            champ.bkGrabDmg = grabDmg;
            champ.bkGrabStun = grabStun;

            sfx.playCardSpawn(champ.def.id, { team });
            sfx.playRangedShot('boomerang', champ.gx);
            this.effects.push({
                type: 'ring',
                gx: champ.gx,
                gy: champ.gy,
                radius: grabRad,
                maxRadius: 0.7,
                alpha: 0.9,
                color: '#38bdf8'
            });
        }

        if (team === 'player') {
            this.updateChampionAbilityHUD();
            this.updateHUD();
        }
        return true;
    },

    loop(timestamp) {
        if (!this.running) return;
        const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTime) / 1000));
        this.lastTime = timestamp;

        this.update(dt);
        this.render();

        if (this.running) {
            requestAnimationFrame((t) => this.loop(t));
        }
    },

    update(dt) {
        // 1. Match Clock, Double/Event Elixir & Overtime
        this.timeLeft -= dt;
        const evCfg = this.matchMode === 'event' ? this.activeEventConfig : null;
        let elixirMult = (this.overtime || this.timeLeft <= 60) ? 2 : 1;
        if (evCfg) {
            if (typeof evCfg.elixirMultiplier === 'number' && evCfg.elixirMultiplier > 0) {
                elixirMult = evCfg.elixirMultiplier;
            } else if (evCfg.rampUp) {
                if (this.overtime || this.timeLeft <= 60) elixirMult = 3;
                else if (this.timeLeft <= 120) elixirMult = 2;
                else elixirMult = 1;
            }
        }
        const isDoubleElixir = elixirMult >= 2;
        if (isDoubleElixir && !this.doubleElixirAnnounced && !this.overtime && !(evCfg && evCfg.elixirMultiplier >= 2)) {
            this.doubleElixirAnnounced = true;
            sfx.playDoubleElixir();
        }
        const secsInt = Math.ceil(this.timeLeft);
        if (secsInt <= 10 && secsInt > 0 && secsInt !== this.lastCountdownSec) {
            this.lastCountdownSec = secsInt;
            sfx.playCountdownTick(secsInt);
        }
        const elixirRate = elixirMult / 2.8;

        this.playerElixir = Math.min(10, this.playerElixir + elixirRate * dt);
        this.aiElixir = Math.min(10, this.aiElixir + elixirRate * dt);

        // 1b. Pending Spell Deploy Clocks (authentic spell spawn time before effect triggers)
        if (Array.isArray(this.pendingSpells) && this.pendingSpells.length > 0) {
            for (let i = this.pendingSpells.length - 1; i >= 0; i--) {
                const ps = this.pendingSpells[i];
                ps.timer -= dt;
                if (ps.timer <= 0) {
                    this.pendingSpells.splice(i, 1);
                    this.executeSpellCard(ps.team, ps.card, ps.gx, ps.gy, ps.level, ps.mult);
                }
            }
        }

        // 1c. Evo Zap Delayed Waves (Waves 2 & 3 with expanding radii!)
        if (Array.isArray(this.evoZapWaves) && this.evoZapWaves.length > 0) {
            for (let i = this.evoZapWaves.length - 1; i >= 0; i--) {
                const zw = this.evoZapWaves[i];
                zw.timer -= dt;
                if (zw.timer <= 0) {
                    this.evoZapWaves.splice(i, 1);
                    sfx.playZap(zw.gx);
                    this._triggerZapWave(zw.team, zw.gx, zw.gy, zw.radius, zw.dmg, zw.towerDmg, zw.stunDuration, true);
                }
            }
        }

        // 1d. Evo Firecracker Purple Spark DoT & Slow Zones!
        if (Array.isArray(this.evoSparkZones) && this.evoSparkZones.length > 0) {
            for (let i = this.evoSparkZones.length - 1; i >= 0; i--) {
                const sz = this.evoSparkZones[i];
                sz.timer -= dt;
                sz.tickTimer = (sz.tickTimer || 0) - dt;
                if (sz.tickTimer <= 0) {
                    sz.tickTimer = 0.5;
                    const tickDmg = Math.max(1, Math.round((sz.dps || 112) * 0.5));
                    const tickTowerDmg = Math.max(1, Math.round((sz.towerDps || 36) * 0.5));
                    for (const u of this.units) {
                        if (u.team !== sz.team && u.hp > 0 && !u.isHidden && Math.hypot(u.gx - sz.gx, u.gy - sz.gy) <= sz.radius + u.def.radius) {
                            this.damageEntity(u, tickDmg);
                            u.slowTimer = Math.max(u.slowTimer || 0, 0.6);
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== sz.team && Math.hypot(t.gx - sz.gx, t.gy - sz.gy) <= sz.radius + t.radius) {
                            this.damageEntity(t, tickTowerDmg);
                        }
                    }
                }
                if (sz.timer <= 0) this.evoSparkZones.splice(i, 1);
            }
        }

        // 1e. Evo Ice Spirit Delayed Frost Blasts (2nd & 3rd freeze pulses!)
        if (Array.isArray(this.evoIceBlasts) && this.evoIceBlasts.length > 0) {
            for (let i = this.evoIceBlasts.length - 1; i >= 0; i--) {
                const ib = this.evoIceBlasts[i];
                if (ib.attachTarget && ib.attachTarget.hp > 0 && !ib.attachTarget.destroyed) {
                    ib.gx = ib.attachTarget.gx;
                    ib.gy = ib.attachTarget.gy;
                }
                ib.timer -= dt;
                if (ib.timer <= 0) {
                    this.evoIceBlasts.splice(i, 1);
                    sfx.playSpellImpact('frost_nova', ib.gx);
                    this.effects.push({
                        type: 'explosion',
                        gx: ib.gx,
                        gy: ib.gy,
                        radius: 0.25,
                        maxRadius: ib.radius,
                        alpha: 1,
                        color: '#e879f9'
                    });
                    this.effects.push({
                        type: 'ring',
                        gx: ib.gx,
                        gy: ib.gy,
                        radius: 0.2,
                        maxRadius: ib.radius * 1.15,
                        alpha: 0.95,
                        color: '#7dd3fc'
                    });
                    for (const enemy of this.units) {
                        if (enemy.team !== ib.team && enemy.hp > 0 && !enemy.isHidden && Math.hypot(enemy.gx - ib.gx, enemy.gy - ib.gy) <= ib.radius + enemy.def.radius) {
                            this.damageEntity(enemy, ib.dmg);
                            if (enemy.hp > 0) {
                                enemy.freezeTimer = Math.max(enemy.freezeTimer || 0, ib.freezeDuration);
                                enemy.isCharged = false;
                                enemy.chargeDist = 0;
                                enemy.beamTime = 0;
                                enemy.lockedTarget = null;
                                if (enemy.def && enemy.def.id === 'sparky') enemy.cooldown = enemy.def.hitSpeed;
                            }
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== ib.team && Math.hypot(t.gx - ib.gx, t.gy - ib.gy) <= ib.radius + t.radius) {
                            this.damageEntity(t, ib.dmg);
                            if (!t.destroyed) {
                                t.freezeTimer = Math.max(t.freezeTimer || 0, ib.freezeDuration);
                                t.lockedTarget = null;
                            }
                        }
                    }
                }
            }
        }

        // 1f. Evo Snowball Rolling Avalanche (scoops & rolls enemy troops 4.5 tiles forward!)
        if (Array.isArray(this.evoSnowballs) && this.evoSnowballs.length > 0) {
            for (let i = this.evoSnowballs.length - 1; i >= 0; i--) {
                const sb = this.evoSnowballs[i];
                const step = sb.speed * dt;
                const moveY = sb.dirY * step;
                sb.gy = Math.max(0.8, Math.min(GRID_H - 0.8, sb.gy + moveY));
                sb.distLeft -= step;
                sb.trailTimer = (sb.trailTimer || 0) - dt;
                if (sb.trailTimer <= 0) {
                    sb.trailTimer = 0.08;
                    this.effects.push({
                        type: 'ring',
                        gx: sb.gx,
                        gy: sb.gy,
                        radius: 0.25,
                        maxRadius: sb.radius * 0.85,
                        alpha: 0.85,
                        color: '#e879f9'
                    });
                }
                for (const u of this.units) {
                    if (u.team !== sb.team && u.hp > 0 && !u.isHidden && u.def.type !== 'building') {
                        const d = Math.hypot(u.gx - sb.gx, u.gy - sb.gy);
                        if (d <= sb.radius + u.def.radius) {
                            u.slowTimer = Math.max(u.slowTimer || 0, sb.slowDuration);
                            if ((u.def.mass || 2) < 9) {
                                u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + moveY));
                                u.gx += (sb.gx - u.gx) * Math.min(1, dt * 4.5);
                                u.lockedTarget = null;
                            }
                            if (!sb.hitIds.has(u.uid)) {
                                sb.hitIds.add(u.uid);
                                this.damageEntity(u, Math.round(sb.dmg * 0.5));
                            }
                        }
                    }
                }
                if (sb.distLeft <= 0) {
                    this.effects.push({
                        type: 'explosion',
                        gx: sb.gx,
                        gy: sb.gy,
                        radius: 0.3,
                        maxRadius: sb.radius,
                        alpha: 0.9,
                        color: '#bae6fd'
                    });
                    this.evoSnowballs.splice(i, 1);
                }
            }
        }

        if (this.timeLeft <= 0) {
            if (this.matchMode === 'online_mp' && this.mpState.role === 'guest' && this.mpState.connected) {
                this.timeLeft = 0;
                this.mpState.guestEndWaitTimer = (this.mpState.guestEndWaitTimer || 0) + dt;
                if (this.mpState.guestEndWaitTimer >= 1.5) {
                    if (this.playerCrowns > this.aiCrowns) this.endMatch('player');
                    else if (this.aiCrowns > this.playerCrowns) this.endMatch('enemy');
                    else this.endMatch('draw');
                    return;
                }
            } else if (!this.overtime && this.playerCrowns === this.aiCrowns) {
                this.overtime = true;
                this.timeLeft = 60;
                this.lastCountdownSec = null;
                sfx.playOvertime();
                document.getElementById('overtime-badge').classList.remove('hidden');
                this.spawnFloatingText(GRID_W / 2, GRID_H / 2, "SUDDEN DEATH!", "#f87171");
            } else {
                if (this.playerCrowns > this.aiCrowns) this.endMatch('player');
                else if (this.aiCrowns > this.playerCrowns) this.endMatch('enemy');
                else this.endMatch('draw');
                return;
            }
        }

        // 2. AI Opponent (Solo & Clan Friendly Battles) or Host State Sync (Online 1v1)
        if (this.matchMode !== 'online_mp') {
            this.updateAI(dt);
        } else if (this.mpState.role === 'host' && typeof this.mpState.onSendSync === 'function') {
            this.mpState.syncTimer = (this.mpState.syncTimer || 0) + dt;
            if (this.mpState.syncTimer >= 0.6) {
                this.mpState.syncTimer = 0;
                const towerSnapshot = {};
                for (const t of this.towers) {
                    towerSnapshot[t.id] = {
                        hp: Math.round(t.hp),
                        destroyed: Boolean(t.destroyed),
                        active: Boolean(t.active)
                    };
                }
                this.mpState.onSendSync({
                    timeLeft: this.timeLeft,
                    overtime: this.overtime,
                    hostCrowns: this.playerCrowns,
                    guestCrowns: this.aiCrowns,
                    towers: towerSnapshot
                });
            }
        }

        // 3. Rage Zones (from Lumberjack)
        for (let i = this.rageZones.length - 1; i >= 0; i--) {
            const rz = this.rageZones[i];
            rz.timer -= dt;
            if (rz.timer <= 0) this.rageZones.splice(i, 1);
        }

        // 3b. Poison Spell Zones (Continuous DoT + subtle movement slow)
        for (let i = this.poisonZones.length - 1; i >= 0; i--) {
            const pz = this.poisonZones[i];
            pz.timer -= dt;
            pz.tickTimer -= dt;
            if (pz.tickTimer <= 0) {
                pz.tickTimer = 0.5;
                const tickDmg = Math.max(1, Math.round(pz.dmgPerSec * 0.5));
                const tickTowerDmg = Math.max(1, Math.round(pz.towerDmgPerSec * 0.5));
                for (const u of this.units) {
                    if (u.team !== pz.team && u.hp > 0 && Math.hypot(u.gx - pz.gx, u.gy - pz.gy) <= pz.radius + u.def.radius) {
                        this.damageEntity(u, tickDmg);
                        u.slowTimer = Math.max(u.slowTimer || 0, 0.55);
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== pz.team && Math.hypot(t.gx - pz.gx, t.gy - pz.gy) <= pz.radius + t.radius) {
                        this.damageEntity(t, tickTowerDmg);
                    }
                }
                // Rising toxic bubble
                sfx.playSpellImpact('poison_tick', pz.gx);
                const bAng = Math.random() * Math.PI * 2;
                const bRad = Math.random() * (pz.radius * 0.85);
                this.effects.push({
                    type: 'trail',
                    gx: pz.gx + Math.cos(bAng) * bRad,
                    gy: pz.gy + Math.sin(bAng) * bRad,
                    radius: 0.14,
                    maxRadius: 0.42,
                    alpha: 0.8,
                    color: Math.random() < 0.5 ? '#c084fc' : '#84cc16'
                });
            }
            if (pz.timer <= 0) this.poisonZones.splice(i, 1);
        }

        // 3c. Graveyard & Skeleton King Soul Summoning Zones (Periodic Skeleton Summoning over time!)
        for (let i = this.graveyards.length - 1; i >= 0; i--) {
            const gyz = this.graveyards[i];
            gyz.timer -= dt;
            gyz.spawnTimer -= dt;
            const canSpawnMore = gyz.remainingSpawns === undefined || gyz.remainingSpawns > 0;
            if (gyz.spawnTimer <= 0 && gyz.timer > 0 && canSpawnMore) {
                gyz.spawnTimer = gyz.spawnInterval || 0.62;
                if (gyz.remainingSpawns !== undefined) gyz.remainingSpawns--;
                const ang = Math.random() * Math.PI * 2;
                const distFromCenter = gyz.radius * (0.45 + Math.random() * 0.45);
                const sx = Math.max(0.8, Math.min(GRID_W - 0.8, gyz.gx + Math.cos(ang) * distFromCenter));
                const sy = Math.max(0.8, Math.min(GRID_H - 0.8, gyz.gy + Math.sin(ang) * distFromCenter));
                this.spawnUnit(gyz.team, SKELETON_UNIT_DEF, sx, sy, gyz.level || 1);
                this.effects.push({
                    type: 'ring',
                    gx: sx,
                    gy: sy,
                    radius: 0.12,
                    maxRadius: 0.68,
                    alpha: 0.88,
                    color: gyz.color || '#d8b4fe'
                });
            }
            if (gyz.timer <= 0 || (gyz.remainingSpawns !== undefined && gyz.remainingSpawns <= 0 && gyz.timer < 0.35)) {
                this.graveyards.splice(i, 1);
            }
        }

        // 3d. Freeze Spell Zones (visual frost ring timer)
        for (let i = this.freezeZones.length - 1; i >= 0; i--) {
            this.freezeZones[i].timer -= dt;
            if (this.freezeZones[i].timer <= 0) this.freezeZones.splice(i, 1);
        }

        // 3e. Tornado Spell Zones (Continuous Vortex Pull on enemy troops + tick damage!)
        for (let i = this.tornadoZones.length - 1; i >= 0; i--) {
            const tz = this.tornadoZones[i];
            tz.timer -= dt;
            tz.tickTimer -= dt;
            tz.spin = (tz.spin || 0) + dt * 9;

            for (const u of this.units) {
                if (u.team !== tz.team && u.hp > 0 && u.def.type !== 'building') {
                    const dx = tz.gx - u.gx;
                    const dy = tz.gy - u.gy;
                    const dist = Math.hypot(dx, dy);
                    if (dist <= tz.radius + u.def.radius && dist > 0.25) {
                        const massResist = Math.max(0.45, 1.15 - (u.def.mass || 2) * 0.06);
                        const pullSpd = 5.4 * massResist;
                        const step = Math.min(dist - 0.15, pullSpd * dt);
                        u.gx = Math.max(0.7, Math.min(GRID_W - 0.7, u.gx + (dx / dist) * step));
                        u.gy = Math.max(0.7, Math.min(GRID_H - 0.7, u.gy + (dy / dist) * step));
                        u.isCharged = false;
                        u.chargeDist = 0;
                    }
                }
            }

            if (tz.tickTimer <= 0) {
                tz.tickTimer = 0.5;
                for (const u of this.units) {
                    if (u.team !== tz.team && u.hp > 0 && Math.hypot(u.gx - tz.gx, u.gy - tz.gy) <= tz.radius + u.def.radius) {
                        this.damageEntity(u, tz.dmgPerTick);
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== tz.team && Math.hypot(t.gx - tz.gx, t.gy - tz.gy) <= tz.radius + t.radius) {
                        this.damageEntity(t, tz.towerDmgPerTick);
                    }
                }
            }
            if (tz.timer <= 0) this.tornadoZones.splice(i, 1);
        }

        const isRaged = (team, gx, gy) => {
            for (const rz of this.rageZones) {
                if (rz.team === team && Math.hypot(rz.gx - gx, rz.gy - gy) <= rz.radius) return true;
            }
            return false;
        };

        // 4. Miner Underground Burrowers (fast tunneling under the ground & under the bridge!)
        for (let i = this.burrowers.length - 1; i >= 0; i--) {
            const b = this.burrowers[i];
            const wp = (b.waypoints && b.waypoints[b.wpIdx]) ? b.waypoints[b.wpIdx] : { x: b.tx, y: b.ty };
            const dx = wp.x - b.x;
            const dy = wp.y - b.y;
            const dist = Math.hypot(dx, dy);
            b.dirtTimer -= dt;
            if (b.dirtTimer <= 0) {
                b.dirtTimer = 0.025;
                this.effects.push({
                    type: 'dirt',
                    gx: b.x + (Math.random() - 0.5) * 0.42,
                    gy: b.y + (Math.random() - 0.5) * 0.42,
                    radius: 0.28,
                    maxRadius: 0.52,
                    alpha: 0.92,
                    color: '#78350f'
                });
            }
            if (dist <= b.speed * dt + 0.25) {
                b.x = wp.x;
                b.y = wp.y;
                if (b.waypoints && b.wpIdx < b.waypoints.length - 1) {
                    b.wpIdx++;
                } else {
                    this.spawnUnit(b.team, b.def, b.tx, b.ty, b.level);
                    sfx.playCardSpawn('miner_emerge', { team: b.team });
                    this.effects.push({
                        type: 'explosion',
                        gx: b.tx,
                        gy: b.ty,
                        radius: 0.25,
                        maxRadius: 1.15,
                        alpha: 0.9,
                        color: '#92400e'
                    });
                    this.burrowers.splice(i, 1);
                }
            } else {
                b.x += (dx / dist) * b.speed * dt;
                b.y += (dy / dist) * b.speed * dt;
            }
        }

        // 5. Rolling Logs
        for (let i = this.logs.length - 1; i >= 0; i--) {
            const lg = this.logs[i];
            const step = lg.speed * dt;
            lg.gy += lg.dir * step;
            lg.distLeft -= step;

            // Monk Pensive Protection: reflect The Log straight back at the enemy!
            if (!lg.reflectedByMonk) {
                const rMonk = this.units.find(u =>
                    u.team !== lg.team && u.hp > 0 && u.monkReflectTimer > 0 &&
                    Math.abs(u.gx - lg.gx) <= lg.width / 2 + 0.8 && Math.abs(u.gy - lg.gy) <= 1.4
                );
                if (rMonk) {
                    lg.reflectedByMonk = true;
                    lg.team = rMonk.team;
                    lg.dir = -lg.dir;
                    lg.distLeft = Math.max(lg.distLeft, 9.5);
                    if (lg.hitIds) lg.hitIds.clear();
                    sfx.playMeleeHit('dash', rMonk.gx);
                    this.effects.push({
                        type: 'ring',
                        gx: rMonk.gx,
                        gy: rMonk.gy,
                        radius: 0.25,
                        maxRadius: 1.8,
                        alpha: 1,
                        color: '#fde047'
                    });
                }
            }

            for (const u of this.units) {
                if (u.team !== lg.team && !u.def.flying && !lg.hitIds.has(u.uid)) {
                    if (Math.abs(u.gx - lg.gx) <= lg.width / 2 + u.def.radius && Math.abs(u.gy - lg.gy) <= 0.75 + u.def.radius) {
                        lg.hitIds.add(u.uid);
                        sfx.playSpellImpact('log_hit', lg.gx);
                        this.damageEntity(u, lg.dmg);
                        if (u.def.type !== 'building') {
                            u.gy = Math.max(1.0, Math.min(GRID_H - 1.0, u.gy + lg.dir * 0.85));
                            u.stunTimer = Math.max(u.stunTimer, 0.2);
                        }
                    }
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== lg.team && !lg.hitIds.has(t.id)) {
                    if (Math.abs(t.gx - lg.gx) <= lg.width / 2 + t.radius && Math.abs(t.gy - lg.gy) <= 0.75 + t.radius) {
                        lg.hitIds.add(t.id);
                        sfx.playSpellImpact('log_hit', lg.gx);
                        this.damageEntity(t, lg.towerDmg);
                    }
                }
            }
            if (lg.distLeft <= 0 || lg.gy < 0.5 || lg.gy > GRID_H - 0.5) {
                if (lg.isEvolved && lg.burstDmg > 0) {
                    const bRad = lg.burstRadius || 2.4;
                    sfx.playSpellImpact('mortar_hit', lg.gx);
                    this.effects.push({
                        type: 'explosion',
                        gx: lg.gx,
                        gy: lg.gy,
                        radius: 0.3,
                        maxRadius: bRad,
                        alpha: 0.95,
                        color: '#c026d3'
                    });
                    for (const u of this.units) {
                        if (u.team !== lg.team && u.hp > 0 && !u.def.flying && Math.hypot(u.gx - lg.gx, u.gy - lg.gy) <= bRad + u.def.radius) {
                            this.damageEntity(u, lg.burstDmg);
                            if (u.def.type !== 'building') {
                                u.gy = Math.max(1.0, Math.min(GRID_H - 1.0, u.gy + lg.dir * 1.1));
                                u.stunTimer = Math.max(u.stunTimer, 0.25);
                            }
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== lg.team && Math.hypot(t.gx - lg.gx, t.gy - lg.gy) <= bRad + t.radius) {
                            this.damageEntity(t, Math.round(lg.burstDmg * 0.4));
                        }
                    }
                }
                this.logs.splice(i, 1);
            }
        }

        // 6. Rolling Bowler Boulders
        for (let i = this.boulders.length - 1; i >= 0; i--) {
            const bd = this.boulders[i];
            const step = bd.speed * dt;
            bd.gx += bd.vx * step;
            bd.gy += bd.vy * step;
            bd.distLeft -= step;
            bd.spin = (bd.spin || 0) + 12 * dt;

            for (const u of this.units) {
                if (u.team !== bd.team && !u.def.flying && !bd.hitIds.has(u.uid)) {
                    if (Math.hypot(u.gx - bd.gx, u.gy - bd.gy) <= 0.85 + u.def.radius) {
                        bd.hitIds.add(u.uid);
                        sfx.playSpellImpact('boulder_hit', bd.gx);
                        this.damageEntity(u, bd.dmg);
                        if (u.def.type !== 'building' && (u.def.mass || 2) < 7) {
                            u.gx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + bd.vx * 0.75));
                            u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + bd.vy * 0.75));
                            u.stunTimer = Math.max(u.stunTimer, 0.25);
                        }
                    }
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== bd.team && !bd.hitIds.has(t.id)) {
                    if (Math.hypot(t.gx - bd.gx, t.gy - bd.gy) <= 0.85 + t.radius) {
                        bd.hitIds.add(t.id);
                        sfx.playSpellImpact('boulder_hit', bd.gx);
                        this.damageEntity(t, bd.dmg);
                    }
                }
            }
            if (bd.distLeft <= 0 || bd.gx < 0.5 || bd.gx > GRID_W - 0.5 || bd.gy < 0.5 || bd.gy > GRID_H - 0.5) {
                this.boulders.splice(i, 1);
            }
        }

        // 7. Towers Combat
        for (const t of this.towers) {
            if (t.destroyed || !t.active) continue;
            if (t.freezeTimer > 0) {
                t.freezeTimer = Math.max(0, t.freezeTimer - dt);
                continue;
            }
            if (t.slowTimer > 0) t.slowTimer = Math.max(0, t.slowTimer - dt);
            const rateMult = (t.slowTimer > 0 ? 0.65 : 1.0) * (isRaged(t.team, t.gx, t.gy) ? 1.35 : 1.0);
            t.cooldown -= dt * rateMult;

            // Validate current locked target
            if (t.lockedTarget) {
                const lt = t.lockedTarget;
                const d = Math.hypot(lt.gx - t.gx, lt.gy - t.gy) - (lt.def ? lt.def.radius : 0);
                if (lt.hp <= 0 || lt.isHidden || d > t.range) {
                    t.lockedTarget = null;
                }
            }
            if (!t.lockedTarget) {
                let best = null;
                let bestD = t.range;
                for (const u of this.units) {
                    if (u.team !== t.team && u.hp > 0 && !u.isHidden) {
                        const d = Math.hypot(u.gx - t.gx, u.gy - t.gy) - u.def.radius;
                        if (d <= bestD) {
                            bestD = d;
                            best = u;
                        }
                    }
                }
                t.lockedTarget = best;
            }
            if (t.lockedTarget && t.cooldown <= 0) {
                t.cooldown = t.hitSpeed;
                sfx.playRangedShot(t.kind === 'king' ? 'king_tower' : 'tower', t.gx);
                this.projectiles.push({
                    kind: 'shot',
                    style: t.kind === 'king' ? 'orb' : 'arrow',
                    team: t.team,
                    x: t.gx,
                    y: t.gy - 0.6,
                    sx: t.gx,
                    sy: t.gy - 0.6,
                    targetUnit: t.lockedTarget,
                    tx: t.lockedTarget.gx,
                    ty: t.lockedTarget.gy,
                    speed: 17,
                    dmg: t.dmg,
                    splash: 0,
                    color: t.team === 'player' ? '#60a5fa' : '#f87171'
                });
            }
        }

        // 8. Clear transient Inferno Beams (re-populated by active Inferno units this tick)
        this.beams = [];

        // 9. Units & Buildings AI, Pathfinding & Combat
        for (let i = this.units.length - 1; i >= 0; i--) {
            const u = this.units[i];
            if (u.hp <= 0) {
                this.units.splice(i, 1);
                continue;
            }

            if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
            if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);
            if (u.snareTimer > 0) u.snareTimer = Math.max(0, u.snareTimer - dt);

            // Deploy timer countdown
            if (u.deployTimer > 0) {
                u.deployTimer = Math.max(0, u.deployTimer - dt);
                continue;
            }

            // Building lifetime decay
            if (u.def.type === 'building' && u.maxLifetime) {
                u.lifetime -= dt;
                const decayDmg = (u.maxHp / u.maxLifetime) * dt;
                u.hp -= decayDmg;
                if (u.hp <= 0 || u.lifetime <= 0) {
                    this.damageEntity(u, 99999);
                    continue;
                }
            }

            // Freeze check (Freeze spell completely immobilizes units!)
            if (u.freezeTimer > 0) {
                u.freezeTimer = Math.max(0, u.freezeTimer - dt);
                u.beamTime = 0;
                u.beamTarget = null;
                u.isDashing = false;
                u.isCharged = false;
                u.chargeDist = 0;
                continue;
            }

            // Stun check (Zap / Electro Wizard / Lightning / Electro Dragon)
            if (u.stunTimer > 0) {
                u.stunTimer = Math.max(0, u.stunTimer - dt);
                u.beamTime = 0;
                u.beamTarget = null;
                u.isDashing = false;
                u.isCharged = false;
                u.chargeDist = 0;
                continue;
            }

            // Active Mega Knight Leap Flight & Landing Slam!
            if (u.isJumping) {
                u.jumpProgress += dt * 1.9;
                if (u.jumpProgress >= 1) {
                    u.isJumping = false;
                    u.jumpProgress = 0;
                    u.gx = Math.max(0.8, Math.min(GRID_W - 0.8, u.jumpTargetX));
                    u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, u.jumpTargetY));
                    u.cooldown = u.def.hitSpeed;
                    sfx.playSpellImpact('mega_slam', u.gx);
                    const jumpSlamDmg = u.def.dashDmg || Math.round(u.def.dmg * 2);
                    const slamRad = 2.0;
                    this.effects.push({
                        type: 'explosion',
                        gx: u.gx,
                        gy: u.gy,
                        radius: 0.3,
                        maxRadius: slamRad,
                        alpha: 0.95,
                        color: '#fb923c'
                    });
                    this.effects.push({
                        type: 'ring',
                        gx: u.gx,
                        gy: u.gy,
                        radius: 0.25,
                        maxRadius: slamRad * 1.2,
                        alpha: 1,
                        color: '#fef08a'
                    });
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && !enemy.def.flying && Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= slamRad + enemy.def.radius) {
                            this.damageEntity(enemy, jumpSlamDmg);
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== u.team && Math.hypot(t.gx - u.gx, t.gy - u.gy) <= slamRad + t.radius) {
                            this.damageEntity(t, jumpSlamDmg);
                        }
                    }
                } else {
                    u.gx = u.jumpStartX + (u.jumpTargetX - u.jumpStartX) * u.jumpProgress;
                    u.gy = u.jumpStartY + (u.jumpTargetY - u.jumpStartY) * u.jumpProgress;
                }
                continue;
            }

            if (u.abilityCooldownTimer > 0) u.abilityCooldownTimer = Math.max(0, u.abilityCooldownTimer - dt);
            if (u.abilityWindupTimer > 0) {
                u.abilityWindupTimer = Math.max(0, u.abilityWindupTimer - dt);
                if (u.abilityWindupTimer <= 0 && u.hp > 0) {
                    this._executeChampionAbilityEffect(u);
                }
            }
            if (u.bkSlashAnimTimer > 0) u.bkSlashAnimTimer = Math.max(0, u.bkSlashAnimTimer - dt);
            // Barbarian King: smooth Gauntlet Grab pull -> massive Greatsword Slash & damage!
            if (u.bkGrabActive) {
                const dur = Math.max(0.05, u.bkGrabDuration || 0.45);
                u.bkGrabTimer = Math.max(0, (u.bkGrabTimer || 0) - dt);
                const rawProg = Math.max(0, Math.min(1, 1 - u.bkGrabTimer / dur));
                // Smooth ease-out-cubic yank toward Barbarian King's front
                const eased = 1 - Math.pow(1 - rawProg, 3);
                const targets = u.bkGrabTargets || [];
                for (const t of targets) {
                    const enemy = t.unit;
                    if (!enemy || enemy.hp <= 0) continue;
                    enemy.gx = t.startX + (t.destX - t.startX) * eased;
                    enemy.gy = t.startY + (t.destY - t.startY) * eased;
                    enemy.stunTimer = Math.max(enemy.stunTimer || 0, 0.16);
                    enemy.lockedTarget = null;
                }
                if (u.bkGrabTimer <= 0) {
                    u.bkGrabActive = false;
                    u.bkSlashAnimTimer = 0.36;
                    const slashX = u.bkGrabPullX !== undefined ? u.bkGrabPullX : u.gx;
                    const slashY = u.bkGrabPullY !== undefined ? u.bkGrabPullY : u.gy;
                    const grabDmg = u.bkGrabDmg || 563;
                    const grabStun = u.bkGrabStun || 0.7;
                    const hitIds = new Set();

                    // Slash & damage every pulled enemy + anything right in front of Barbarian King!
                    for (const t of targets) {
                        const enemy = t.unit;
                        if (!enemy || enemy.hp <= 0) continue;
                        enemy.gx = t.destX;
                        enemy.gy = t.destY;
                        enemy.stunTimer = Math.max(enemy.stunTimer || 0, grabStun);
                        enemy.lockedTarget = null;
                        hitIds.add(enemy.uid);
                        this.damageEntity(enemy, grabDmg, u);
                    }
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !hitIds.has(enemy.uid)) {
                            if (Math.hypot(enemy.gx - slashX, enemy.gy - slashY) <= 2.4 + (enemy.def.radius || 0.4)) {
                                if (enemy.def.type !== 'building') {
                                    enemy.stunTimer = Math.max(enemy.stunTimer || 0, grabStun);
                                }
                                this.damageEntity(enemy, grabDmg, u);
                            }
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== u.team && Math.hypot(t.gx - u.gx, t.gy - u.gy) <= 2.8 + t.radius) {
                            this.damageEntity(t, Math.round(grabDmg * 0.5), u);
                        }
                    }
                    u.bkGrabTargets = null;
                    sfx.playMeleeHit('heavy', u.gx);
                    sfx.playSpellImpact('mega_slam', slashX);
                    this.effects.push({
                        type: 'explosion',
                        gx: slashX,
                        gy: slashY,
                        radius: 0.3,
                        maxRadius: 2.6,
                        alpha: 1,
                        color: '#fbbf24'
                    });
                    this.effects.push({
                        type: 'ring',
                        gx: slashX,
                        gy: slashY,
                        radius: 0.35,
                        maxRadius: 2.9,
                        alpha: 0.95,
                        color: '#f59e0b'
                    });
                }
                continue;
            }
            // Phoenix Egg: hatches into a Reborn Phoenix (80% HP/DMG, no 2nd egg) if it survives 4.0s!
            if (u.def.id === 'phoenix_egg') {
                if (u.eggHatchTimer === undefined) u.eggHatchTimer = u.def.hatchTimer || 4.0;
                u.eggHatchTimer -= dt;
                if (u.eggHatchTimer <= 0) {
                    const phxBase = CARD_DEFS.find(c => c.id === 'phoenix');
                    if (phxBase) {
                        const rebornDef = {
                            ...phxBase,
                            hp: Math.round(phxBase.hp * 0.8),
                            dmg: Math.round(phxBase.dmg * 0.8),
                            deathSpawnId: null,
                            deployTime: 0.25
                        };
                        const reborn = this.spawnUnit(u.team, rebornDef, u.gx, u.gy, u.level || 1);
                        if (reborn) reborn.isRebornPhoenix = true;
                    }
                    sfx.playSpellImpact('fireball', u.gx);
                    this.effects.push({
                        type: 'explosion',
                        gx: u.gx,
                        gy: u.gy,
                        radius: 0.25,
                        maxRadius: 2.1,
                        alpha: 1,
                        color: '#f97316'
                    });
                    if (typeof this.spawnFloatingText === 'function') {
                        this.spawnFloatingText(u.gx, u.gy - 0.6, '🔥 WIEDERGEBOREN!', '#fb923c');
                    }
                    u.hp = 0;
                }
                continue;
            }
            // Fisherman Anchor Hook: reels enemy ground troops to him, or pulls HIMSELF to enemy buildings/towers!
            if (u.fishHookCooldown > 0) u.fishHookCooldown = Math.max(0, u.fishHookCooldown - dt);
            if (u.fishHookActive) {
                const dur = Math.max(0.05, u.fishHookDuration || 0.38);
                u.fishHookTimer = Math.max(0, (u.fishHookTimer || 0) - dt);
                const rawP = Math.max(0, Math.min(1, 1 - u.fishHookTimer / dur));
                const eased = 1 - Math.pow(1 - rawP, 2);
                const tgt = u.fishHookTarget;
                const tgtDead = !tgt || (tgt.destroyed) || (tgt.hp !== undefined && tgt.hp <= 0);
                if (tgtDead) {
                    u.fishHookActive = false;
                    u.fishHookTarget = null;
                } else {
                    if (u.fishHookPullSelf) {
                        u.gx = u.fishHookStartX + (u.fishHookDestX - u.fishHookStartX) * eased;
                        u.gy = u.fishHookStartY + (u.fishHookDestY - u.fishHookStartY) * eased;
                    } else {
                        tgt.gx = u.fishHookStartX + (u.fishHookDestX - u.fishHookStartX) * eased;
                        tgt.gy = u.fishHookStartY + (u.fishHookDestY - u.fishHookStartY) * eased;
                        tgt.stunTimer = Math.max(tgt.stunTimer || 0, 0.14);
                        tgt.lockedTarget = null;
                    }
                    if (u.fishHookTimer <= 0) {
                        u.fishHookActive = false;
                        if (u.fishHookPullSelf) {
                            u.gx = u.fishHookDestX;
                            u.gy = u.fishHookDestY;
                        } else {
                            tgt.gx = u.fishHookDestX;
                            tgt.gy = u.fishHookDestY;
                            tgt.slowTimer = Math.max(tgt.slowTimer || 0, u.def.hookSlowDuration || 2.5);
                        }
                        u.fishHookTarget = null;
                    }
                }
                continue;
            }
            if (u.cursedTimer > 0) u.cursedTimer = Math.max(0, u.cursedTimer - dt);
            if (u.cloakTimer > 0) {
                u.cloakTimer = Math.max(0, u.cloakTimer - dt);
                u.isHidden = u.cloakTimer > 0;
            } else if (u.isChampion && !u.def.stealthWhenIdle && !u.def.hiddenWhenIdle) {
                u.isHidden = false;
            }
            // Goblinstein: keep Monster anchor updated & fire Lightning Link every 0.5s along Doctor <-> Monster beam!
            if (u.def.id === 'goblinstein') {
                if (u.linkedMonster && u.linkedMonster.hp > 0) {
                    u.monsterAnchorX = u.linkedMonster.gx;
                    u.monsterAnchorY = u.linkedMonster.gy;
                }
                if (u.lightningLinkTimer > 0) {
                    u.lightningLinkTimer = Math.max(0, u.lightningLinkTimer - dt);
                    u.lightningLinkTickTimer = (u.lightningLinkTickTimer || 0) - dt;
                    if (u.lightningLinkTickTimer <= 0) {
                        u.lightningLinkTickTimer = 0.5;
                        const ax = u.monsterAnchorX !== undefined ? u.monsterAnchorX : u.gx;
                        const ay = u.monsterAnchorY !== undefined ? u.monsterAnchorY : u.gy;
                        const tickDmg = u.lightningLinkDmg || 152;
                        const tickTowerDmg = u.lightningLinkTowerDmg || 54;
                        sfx.playZap(ax);
                        this.effects.push({
                            type: 'chain_bolt',
                            sx: u.gx,
                            sy: u.gy,
                            tx: ax,
                            ty: ay,
                            alpha: 1,
                            color: '#22d3ee'
                        });
                        this.effects.push({
                            type: 'ring',
                            gx: ax,
                            gy: ay,
                            radius: 0.25,
                            maxRadius: 2.0,
                            alpha: 0.9,
                            color: '#38bdf8'
                        });
                        const segDx = ax - u.gx;
                        const segDy = ay - u.gy;
                        const segLenSq = segDx * segDx + segDy * segDy;
                        const pointToSegDist = (px, py) => {
                            if (segLenSq < 0.0001) return Math.hypot(px - u.gx, py - u.gy);
                            const t = Math.max(0, Math.min(1, ((px - u.gx) * segDx + (py - u.gy) * segDy) / segLenSq));
                            return Math.hypot(px - (u.gx + t * segDx), py - (u.gy + t * segDy));
                        };
                        for (const enemy of this.units) {
                            if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden) {
                                const dSeg = pointToSegDist(enemy.gx, enemy.gy);
                                const dMon = Math.hypot(enemy.gx - ax, enemy.gy - ay);
                                if (dSeg <= 1.35 + (enemy.def.radius || 0.35) || dMon <= 2.0 + (enemy.def.radius || 0.35)) {
                                    this.damageEntity(enemy, tickDmg, u);
                                }
                            }
                        }
                        for (const t of this.towers) {
                            if (!t.destroyed && t.team !== u.team) {
                                const dSeg = pointToSegDist(t.gx, t.gy);
                                const dMon = Math.hypot(t.gx - ax, t.gy - ay);
                                if (dSeg <= 1.35 + t.radius || dMon <= 2.0 + t.radius) {
                                    this.damageEntity(t, tickTowerDmg, u);
                                }
                            }
                        }
                    }
                }
            }
            if (u.monkReflectTimer > 0) {
                u.monkReflectTimer = Math.max(0, u.monkReflectTimer - dt);
                continue; // Monk meditates stationary while reflecting projectiles!
            }

            // Mighty Miner Explosive Escape: smooth underground burrow with dirt trail to mirrored opposite lane!
            if (u.mmBurrowActive) {
                u.mmBurrowProgress = (u.mmBurrowProgress || 0) + dt / 0.9;
                u.isHidden = true;
                u.mmBurrowDirtTimer = (u.mmBurrowDirtTimer || 0) - dt;
                if (u.mmBurrowDirtTimer <= 0) {
                    u.mmBurrowDirtTimer = 0.04;
                    this.effects.push({
                        type: 'dirt',
                        gx: u.gx + (Math.random() - 0.5) * 0.4,
                        gy: u.gy + (Math.random() - 0.5) * 0.4,
                        radius: 0.26,
                        maxRadius: 0.52,
                        alpha: 0.9,
                        color: '#78350f'
                    });
                }
                if (u.mmBurrowProgress >= 1) {
                    u.gx = u.mmBurrowTargetX;
                    u.mmBurrowActive = false;
                    u.isHidden = false;
                    u.deployTimer = 0.25;
                    sfx.playCardSpawn('miner_emerge', { team: u.team });
                    this.effects.push({
                        type: 'explosion',
                        gx: u.gx,
                        gy: u.gy,
                        radius: 0.25,
                        maxRadius: 1.4,
                        alpha: 0.95,
                        color: '#fbbf24'
                    });
                } else {
                    u.gx = u.mmBurrowStartX + (u.mmBurrowTargetX - u.mmBurrowStartX) * u.mmBurrowProgress;
                }
                continue;
            }

            // Little Prince's Guardian: physical Royal Rescue charge knocking back & damaging all ground enemies in her path!
            if (u.guardianChargeActive) {
                const cSpd = 13.5;
                const dy = u.guardianChargeTargetY - u.gy;
                const step = Math.sign(dy) * Math.min(Math.abs(dy), cSpd * dt);
                u.gy = Math.max(1.2, Math.min(GRID_H - 1.2, u.gy + step));
                u.guardianTrailTimer = (u.guardianTrailTimer || 0) - dt;
                if (u.guardianTrailTimer <= 0) {
                    u.guardianTrailTimer = 0.04;
                    this.effects.push({
                        type: 'trail',
                        gx: u.gx,
                        gy: u.gy,
                        radius: 0.22,
                        maxRadius: 0.55,
                        alpha: 0.85,
                        color: '#38bdf8'
                    });
                }
                for (const enemy of this.units) {
                    if (enemy.team !== u.team && enemy.hp > 0 && !enemy.def.flying && !u.guardianChargeHitSet.has(enemy.uid)) {
                        if (Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= 1.35 + (enemy.def.radius || 0.4)) {
                            u.guardianChargeHitSet.add(enemy.uid);
                            this.damageEntity(enemy, u.guardianChargeDmg || 240, u);
                            if (enemy.def.type !== 'building') {
                                enemy.gy = Math.max(1.2, Math.min(GRID_H - 1.2, enemy.gy + (u.guardianChargeDir || -1) * 1.8));
                                enemy.lockedTarget = null;
                            }
                            this.effects.push({
                                type: 'ring',
                                gx: enemy.gx,
                                gy: enemy.gy,
                                radius: 0.2,
                                maxRadius: 1.3,
                                alpha: 0.9,
                                color: '#38bdf8'
                            });
                        }
                    }
                }
                if (Math.abs(u.guardianChargeTargetY - u.gy) <= 0.15) {
                    u.guardianChargeActive = false;
                }
                continue;
            }

            // Golden Knight smooth physical chain dash (16 tiles/sec, golden trail, up to 6 targets!)
            if (u.gkDashActive) {
                const dashSpeed = 16.0;
                // Re-acquire if current target died mid-dash
                if (u.gkDashTarget && ((u.gkDashTarget.hp !== undefined && u.gkDashTarget.hp <= 0) || u.gkDashTarget.destroyed)) {
                    u.gkDashTarget = this._findNextGoldenKnightTarget(u);
                }
                const dest = u.gkDashTarget || u.gkDashFallback;
                if (!dest) {
                    u.gkDashActive = false;
                    u.gkDashTarget = null;
                    u.gkDashFallback = null;
                } else {
                    u.lockedTarget = u.gkDashTarget || null;
                    const dx = dest.gx - u.gx;
                    const dy = dest.gy - u.gy;
                    const dist = Math.hypot(dx, dy);
                    const hitReach = u.gkDashTarget ? ((u.gkDashTarget.radius || (u.gkDashTarget.def ? u.gkDashTarget.def.radius : 0.4)) + 0.55) : 0.35;
                    const step = dashSpeed * dt;

                    u.gkDashTrailTimer = (u.gkDashTrailTimer || 0) - dt;
                    if (u.gkDashTrailTimer <= 0) {
                        u.gkDashTrailTimer = 0.035;
                        this.effects.push({
                            type: 'trail',
                            gx: u.gx,
                            gy: u.gy,
                            radius: 0.42,
                            maxRadius: 0.1,
                            alpha: 0.9,
                            color: '#fde047'
                        });
                    }

                    if (dist <= Math.max(step, hitReach)) {
                        u.gx = Math.max(0.8, Math.min(GRID_W - 0.8, dest.gx - (dist > 0.01 ? (dx / dist) * 0.25 : 0)));
                        u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, dest.gy - (dist > 0.01 ? (dy / dist) * 0.25 : 0)));
                        if (u.gkDashTarget) {
                            const tgt = u.gkDashTarget;
                            const dashDmg = u.def.abilityDashDmg || Math.round(374 * this.getStatMultiplier(u.level || 11));
                            if (!u.gkDashHitSet) u.gkDashHitSet = new Set();
                            u.gkDashHitSet.add(tgt);
                            this.damageEntity(tgt, dashDmg, u);
                            sfx.playMeleeHit('dash', u.gx);
                            this.effects.push({
                                type: 'ring',
                                gx: tgt.gx,
                                gy: tgt.gy,
                                radius: 0.15,
                                maxRadius: 1.35,
                                alpha: 0.95,
                                color: '#facc15'
                            });
                            u.gkDashHitsLeft = Math.max(0, (u.gkDashHitsLeft || 1) - 1);
                            if (u.gkDashHitsLeft > 0) {
                                u.gkDashTarget = this._findNextGoldenKnightTarget(u);
                                if (!u.gkDashTarget) u.gkDashActive = false;
                            } else {
                                u.gkDashActive = false;
                                u.gkDashTarget = null;
                            }
                        } else {
                            u.gkDashActive = false;
                            u.gkDashFallback = null;
                        }
                    } else {
                        u.gx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + (dx / dist) * step));
                        u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + (dy / dist) * step));
                    }
                    continue;
                }
            }

            if (u.evoRageTimer > 0) u.evoRageTimer = Math.max(0, u.evoRageTimer - dt);
            if (u.evoTailwindAllyTimer > 0) u.evoTailwindAllyTimer = Math.max(0, u.evoTailwindAllyTimer - dt);
            if (u.evoTailwindEnemyTimer > 0) u.evoTailwindEnemyTimer = Math.max(0, u.evoTailwindEnemyTimer - dt);
            const tailwindMult = (u.evoTailwindAllyTimer > 0 ? 1.35 : 1.0) * (u.evoTailwindEnemyTimer > 0 ? 0.75 : 1.0);
            const speedMult = (u.snareTimer > 0 ? 0.25 : 1.0) * (u.slowTimer > 0 ? 0.65 : 1.0) * ((isRaged(u.team, u.gx, u.gy) || u.bkPermanentRage || u.evoRageTimer > 0) ? 1.35 : 1.0) * tailwindMult;
            const lpRampMult = u.def.rampFireRate ? (1.0 + Math.min(2, u.lpRampStacks || 0) * 0.7) : 1.0;
            const atkSpeedMult = speedMult * (u.cloakTimer > 0 ? (u.def.abilitySpeedMult || 2.8) : 1.0) * lpRampMult;
            u.cooldown -= dt * atkSpeedMult;

            // Ram Rider independent Snare Bola throw at nearby enemy troops while charging!
            if (u.def.id === 'ramrider') {
                u.bolaCooldown = (u.bolaCooldown || 0) - dt;
                if (u.bolaCooldown <= 0) {
                    let bolaTarget = null;
                    let bestBolaD = 5.5;
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && enemy.def.type !== 'building') {
                            const d = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                            if (d <= bestBolaD) {
                                bestBolaD = d;
                                bolaTarget = enemy;
                            }
                        }
                    }
                    if (bolaTarget) {
                        u.bolaCooldown = 1.1;
                        sfx.playRangedShot('boomerang', u.gx);
                        this.projectiles.push({
                            kind: 'shot',
                            style: 'bola',
                            team: u.team,
                            x: u.gx,
                            y: u.gy,
                            sx: u.gx,
                            sy: u.gy,
                            targetUnit: bolaTarget,
                            tx: bolaTarget.gx,
                            ty: bolaTarget.gy,
                            speed: 17,
                            dmg: u.def.bolaDmg || 104,
                            splash: 0,
                            snareOnHit: 2.0,
                            color: '#f59e0b'
                        });
                    }
                }
            }

            // Royal Ghost spectral stealth (invisible while hovering between attacks!)
            if (u.def.stealthWhenIdle) {
                if (u.stealthDelay > 0) {
                    u.stealthDelay -= dt;
                    u.isHidden = false;
                } else {
                    u.isHidden = true;
                }
            }

            // Goblin Giant's 2 backpack Spear Goblins independently throw spears at nearby enemies!
            if (u.def.id === 'goblingiant') {
                u.spearCooldown = (u.spearCooldown || 0) - dt;
                if (u.spearCooldown <= 0) {
                    let spearTarget = null;
                    let bestSpearD = 5.5;
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden) {
                            const d = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                            if (d <= bestSpearD) { bestSpearD = d; spearTarget = enemy; }
                        }
                    }
                    if (spearTarget) {
                        u.spearCooldown = 1.7;
                        const sDmg = Math.round((u.def.spearDmg || 81) * this.getStatMultiplier(u.level || 1));
                        for (const ox of [-0.25, 0.25]) {
                            this.projectiles.push({
                                kind: 'shot',
                                style: 'spear',
                                team: u.team,
                                x: u.gx + ox,
                                y: u.gy,
                                sx: u.gx + ox,
                                sy: u.gy,
                                targetUnit: spearTarget,
                                tx: spearTarget.gx,
                                ty: spearTarget.gy,
                                speed: 16,
                                dmg: sDmg,
                                splash: 0,
                                color: '#86efac'
                            });
                        }
                    }
                }
            }

            // Witch (Skeletons) & Night Witch (Bats) periodic spawning
            if (u.def.spawnInterval) {
                u.spawnTimer -= dt;
                if (u.spawnTimer <= 0) {
                    u.spawnTimer = u.def.spawnInterval;
                    const cnt = u.def.spawnCount || 3;
                    const spawnDef = u.def.spawnUnitId === 'bat' ? BAT_UNIT_DEF : SKELETON_UNIT_DEF;
                    for (let s = 0; s < cnt; s++) {
                        const ang = (s / cnt) * Math.PI * 2;
                        const sx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + Math.cos(ang) * 0.85));
                        const sy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + Math.sin(ang) * 0.85));
                        this.spawnUnit(u.team, spawnDef, sx, sy, u.level);
                    }
                }
            }

            // Evo Hunter Snare Net root & grounding check: netted unit cannot move or attack while netted!
            if (u.evoNetTimer > 0) {
                u.evoNetTimer = Math.max(0, u.evoNetTimer - dt);
                u.isMoving = false;
                continue;
            }

            // Enemy trapped inside Evo Goblin Cage stays immobilized at cage center!
            if (u.evoTrappedBy && u.evoTrappedBy.hp > 0) {
                u.gx = u.evoTrappedBy.gx;
                u.gy = u.evoTrappedBy.gy;
                u.isMoving = false;
                continue;
            } else if (u.evoTrappedBy) {
                u.evoTrappedBy = null;
            }

            // Evo Lumberjack Ghost: stays alive ONLY while inside a friendly Rage zone; fades away quickly when leaving it!
            if (u.def && u.def.requiresRageZone) {
                if (u.evoGhostFading) {
                    u.evoGhostFadeTimer = Math.max(0, (u.evoGhostFadeTimer || 0) - dt);
                    u.isMoving = false;
                    if (u.evoGhostFadeTimer <= 0) {
                        u.hp = 0;
                        this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.2, maxRadius: 1.25, alpha: 0.9, color: '#e879f9' });
                    }
                    continue;
                }
                if (!isRaged(u.team, u.gx, u.gy)) {
                    const evoLj = getEvoDef('lumberjack') || {};
                    const fadeDur = evoLj.ghostFadeDuration || 0.55;
                    u.evoGhostFading = true;
                    u.evoGhostFadeMax = fadeDur;
                    u.evoGhostFadeTimer = fadeDur;
                    u.isMoving = false;
                    this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.15, maxRadius: 1.0, alpha: 0.85, color: '#d946ef' });
                    continue;
                }
            }

            // Evo Skarmy Ghost Skeletons: stay invisible to enemies & die immediately if friendly General Gerry is gone!
            if (u.isEvoGhostSkeleton) {
                const gerryAlive = this.units.some(g => g.team === u.team && g.hp > 0 && g.def && g.def.isSkarmyGeneral);
                if (!gerryAlive) {
                    u.hp = 0;
                    u.isHidden = false;
                    this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.15, maxRadius: 0.9, alpha: 0.85, color: '#e879f9' });
                    continue;
                }
                u.isHidden = true;
            }

            if (u.evoImmuneTimer > 0) u.evoImmuneTimer = Math.max(0, u.evoImmuneTimer - dt);

            // Evo Giant (<=50% HP): becomes enraged (+35% speed/atk) & leaves Rage puddles behind him!
            if (u.isEvolved && u.def.id === 'giant' && u.hp <= u.maxHp * 0.5) {
                const evoGi = getEvoDef('giant') || {};
                u.evoRageTimer = Math.max(u.evoRageTimer || 0, 2.2);
                u.evoGiantRageTimer = (u.evoGiantRageTimer || 0) - dt;
                if (u.evoGiantRageTimer <= 0) {
                    u.evoGiantRageTimer = evoGi.rageTrailInterval || 1.8;
                    this.rageZones.push({
                        team: u.team,
                        gx: u.gx,
                        gy: u.gy,
                        radius: evoGi.rageRadius || 2.8,
                        timer: evoGi.rageDuration || 2.0
                    });
                    this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.3, maxRadius: evoGi.rageRadius || 2.8, alpha: 0.85, color: '#d946ef' });
                }
            }

            // Evo Elite Barbarians: throws a ranged Rage Spear (5.5 tiles) leaving a Rage puddle on impact!
            if (u.isEvolved && u.def.id === 'elitebarbarians') {
                u.evoSpearCooldown = (u.evoSpearCooldown || 0) - dt;
                if (u.evoSpearCooldown <= 0) {
                    const evoEb = getEvoDef('elitebarbarians') || {};
                    const sRange = evoEb.spearRange || 5.5;
                    let spearTarget = null;
                    let bestSD = sRange;
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden) {
                            const d = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                            if (d <= bestSD) { bestSD = d; spearTarget = enemy; }
                        }
                    }
                    if (!spearTarget) {
                        for (const t of this.towers) {
                            if (!t.destroyed && t.team !== u.team) {
                                const d = Math.hypot(t.gx - u.gx, t.gy - u.gy);
                                if (d <= bestSD + t.radius) { bestSD = d; spearTarget = t; }
                            }
                        }
                    }
                    if (spearTarget) {
                        u.evoSpearCooldown = evoEb.spearCooldown || 4.5;
                        sfx.playRangedShot('spear', u.gx);
                        this.projectiles.push({
                            kind: 'shot',
                            style: 'spear',
                            team: u.team,
                            sourceUnit: u,
                            isEvolved: true,
                            isEvoRageSpear: true,
                            rageRadius: evoEb.rageRadius || 2.4,
                            rageDuration: evoEb.rageDuration || 2.5,
                            level: u.level || 1,
                            x: u.gx,
                            y: u.gy,
                            sx: u.gx,
                            sy: u.gy,
                            targetUnit: spearTarget,
                            tx: spearTarget.gx,
                            ty: spearTarget.gy,
                            speed: 17,
                            dmg: Math.round((evoEb.spearDmg || 175) * this.getStatMultiplier(u.level || 1)),
                            splash: 0,
                            stunOnHit: 0,
                            slowOnHit: 0,
                            color: '#e879f9'
                        });
                    }
                }
            }

            // Evo Electro Giant: De-Leveling Electric Pulse weakens nearby enemy troops (-10% dmg/stack, up to 3 stacks)!
            if (u.isEvolved && u.def.id === 'electrogiant') {
                u.evoPulseTimer = (u.evoPulseTimer || 0) - dt;
                if (u.evoPulseTimer <= 0) {
                    const evoEg = getEvoDef('electrogiant') || {};
                    u.evoPulseTimer = evoEg.pulseInterval || 3.0;
                    const pRad = evoEg.pulseRadius || 3.5;
                    const pDmg = Math.round((evoEg.pulseDmg || 95) * this.getStatMultiplier(u.level || 1));
                    const maxSt = evoEg.maxWeakenStacks || 3;
                    sfx.playZap(u.gx);
                    this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.35, maxRadius: pRad, alpha: 0.95, color: '#e879f9' });
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= pRad + enemy.def.radius) {
                            enemy.evoWeakenStacks = Math.min(maxSt, (enemy.evoWeakenStacks || 0) + 1);
                            this.damageEntity(enemy, pDmg, u);
                        }
                    }
                }
            }

            // Evo Golem: Crystal Quake stomp every 3.5s damaging & knocking back nearby ground enemies!
            if (u.isEvolved && u.def.id === 'golem') {
                u.evoGolemQuakeTimer = (u.evoGolemQuakeTimer || 0) - dt;
                if (u.evoGolemQuakeTimer <= 0) {
                    const evoGo = getEvoDef('golem') || {};
                    u.evoGolemQuakeTimer = evoGo.quakeInterval || 3.5;
                    const qRad = evoGo.quakeRadius || 3.0;
                    const qDmg = Math.round((evoGo.quakeDmg || 140) * this.getStatMultiplier(u.level || 1));
                    sfx.playSpellImpact('mortar_hit', u.gx);
                    this.effects.push({ type: 'explosion', gx: u.gx, gy: u.gy, radius: 0.35, maxRadius: qRad, alpha: 0.92, color: '#c026d3' });
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying && Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= qRad + enemy.def.radius) {
                            this.damageEntity(enemy, qDmg, u);
                            if (enemy.hp > 0 && enemy.def.type !== 'building' && (enemy.def.mass || 2) < 9) {
                                const ang = Math.atan2(enemy.gy - u.gy, enemy.gx - u.gx);
                                enemy.gx = Math.max(0.8, Math.min(GRID_W - 0.8, enemy.gx + Math.cos(ang) * 1.1));
                                enemy.gy = Math.max(0.8, Math.min(GRID_H - 0.8, enemy.gy + Math.sin(ang) * 1.1));
                            }
                        }
                    }
                }
            }

            // Evo Balloon: drops mini purple bombs every 2.2s while flying!
            if (u.isEvolved && u.def.id === 'balloon') {
                u.evoBalloonDropTimer = (u.evoBalloonDropTimer || 0) - dt;
                if (u.evoBalloonDropTimer <= 0) {
                    const evoBl = getEvoDef('balloon') || {};
                    u.evoBalloonDropTimer = evoBl.dropInterval || 2.2;
                    const dRad = evoBl.dropRadius || 2.0;
                    const dDmg = Math.round((evoBl.dropDmg || 195) * this.getStatMultiplier(u.level || 1));
                    sfx.playSpellImpact('mortar_hit', u.gx);
                    this.effects.push({ type: 'explosion', gx: u.gx, gy: u.gy, radius: 0.25, maxRadius: dRad, alpha: 0.92, color: '#c026d3' });
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying && Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= dRad + enemy.def.radius) {
                            this.damageEntity(enemy, dDmg, u);
                        }
                    }
                }
            }

            // Evo Goblin Giant (<50% HP): spawns a friendly Goblin every 1.8s behind him!
            if (u.isEvolved && u.def.id === 'goblingiant' && u.hp < u.maxHp * 0.5) {
                u.evoGobSpawnTimer = (u.evoGobSpawnTimer || 0) - dt;
                if (u.evoGobSpawnTimer <= 0) {
                    const evoGg = getEvoDef('goblingiant') || {};
                    u.evoGobSpawnTimer = evoGg.spawnInterval || 1.8;
                    const sy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + (u.team === 'player' ? 0.8 : -0.8)));
                    const gob = this.spawnUnit(u.team, GOBLIN_UNIT_DEF, u.gx, sy, u.level || 1);
                    if (gob) gob.deployTimer = 0.2;
                    this.effects.push({ type: 'ring', gx: u.gx, gy: sy, radius: 0.15, maxRadius: 0.9, alpha: 0.9, color: '#e879f9' });
                }
            }

            // Evo Hunter Snare Net: every 4.0s roots & grounds the nearest enemy troop (ground OR air!) for 2.5s!
            if (u.isEvolved && u.def.id === 'hunter') {
                u.evoNetCooldown = (u.evoNetCooldown || 0) - dt;
                if (u.evoNetCooldown <= 0) {
                    const evoH = getEvoDef('hunter') || {};
                    const nRange = evoH.netRange || 6.0;
                    let netTarget = null;
                    let bestND = nRange;
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && enemy.def.type !== 'building' && (enemy.evoNetTimer || 0) <= 0) {
                            const d = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                            if (d <= bestND) { bestND = d; netTarget = enemy; }
                        }
                    }
                    if (netTarget) {
                        u.evoNetCooldown = evoH.netCooldown || 4.0;
                        netTarget.evoNetTimer = Math.max(netTarget.evoNetTimer || 0, evoH.netDuration || 2.5);
                        netTarget.isGroundedByNet = Boolean(netTarget.def && netTarget.def.flying);
                        this.effects.push({ type: 'ring', gx: netTarget.gx, gy: netTarget.gy, radius: 0.2, maxRadius: 1.25, alpha: 0.95, color: '#e879f9' });
                        if (typeof this.spawnFloatingText === 'function') {
                            this.spawnFloatingText(netTarget.gx, netTarget.gy - 0.7, '🕸️ GEFESSELT!', '#f0abfc');
                        }
                    }
                }
            }

            // Evo Goblin Cage Trap: pulls nearest enemy ground troop within 3.0 tiles into the cage & pummels it!
            if (u.isEvolved && u.def.id === 'goblincage') {
                const evoCage = getEvoDef('goblincage') || {};
                if (u.evoTrappedUnit && u.evoTrappedUnit.hp <= 0) {
                    u.evoTrappedUnit.evoTrappedBy = null;
                    u.evoTrappedUnit = null;
                }
                if (!u.evoTrappedUnit) {
                    const trapRad = evoCage.trapRange || 3.0;
                    let prey = null;
                    let bestD = trapRad;
                    for (const enemy of this.units) {
                        if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying && enemy.def.type !== 'building' && !enemy.evoTrappedBy) {
                            const d = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                            if (d <= bestD) { bestD = d; prey = enemy; }
                        }
                    }
                    if (prey) {
                        u.evoTrappedUnit = prey;
                        prey.evoTrappedBy = u;
                        prey.gx = u.gx;
                        prey.gy = u.gy;
                        u.evoTrapTick = 0.25;
                        this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.25, maxRadius: 1.6, alpha: 0.95, color: '#e879f9' });
                        if (typeof this.spawnFloatingText === 'function') {
                            this.spawnFloatingText(u.gx, u.gy - 0.8, '⛓️ GEFANGEN!', '#f0abfc');
                        }
                    }
                } else {
                    u.evoTrapTick = (u.evoTrapTick || 0) - dt;
                    if (u.evoTrapTick <= 0) {
                        u.evoTrapTick = 0.5;
                        const punchDmg = Math.round(((evoCage.trapDps || 165) * 0.5) * this.getStatMultiplier(u.level || 1));
                        this.damageEntity(u.evoTrappedUnit, punchDmg, u);
                        this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.15, maxRadius: 1.0, alpha: 0.85, color: '#c026d3' });
                    }
                }
            }

            // Target Acquisition with Authentic Clash Royale Sight Range
            // NOTE: Troops only lock onto a target when they attack (hit) it for the first time (in performAttack),
            // so walking troops can still be kited or distracted by closer enemies!
            const target = this.findTarget(u);

            // Hidden Tesla hides underground if no enemy in range; Evo Tesla fires Electric Shockwave Pulse on pop-up!
            if (u.def.hiddenWhenIdle) {
                const wasHidden = u.isHidden;
                if (target) {
                    const distToT = Math.hypot(target.gx - u.gx, target.gy - u.gy) - (target.def ? target.def.radius : target.radius);
                    u.isHidden = distToT > u.def.range;
                } else {
                    u.isHidden = true;
                }
                if (wasHidden && !u.isHidden && u.isEvolved && u.def.id === 'tesla') {
                    this._triggerEvoTeslaPulse(u);
                }
            }

            // Continuous Inferno Beam check (Evo Inferno Dragon keeps its ramped heat stage for 6.0s on target switch!)
            const isInferno = u.def.id === 'infernotower' || u.def.id === 'infernodragon' || Boolean(u.def.isInferno);
            if (isInferno) {
                const isEvoInfDrag = Boolean(u.isEvolved && u.def.id === 'infernodragon');
                if (!target || target !== u.beamTarget) {
                    if (isEvoInfDrag && (u.beamTime || 0) > 0) {
                        const keepSec = (getEvoDef('infernodragon') && getEvoDef('infernodragon').chargeKeepTime) || 6.0;
                        if ((u.evoInfernoKeepTimer || 0) <= 0) {
                            u.evoInfernoKeepTimer = keepSec;
                        } else {
                            u.evoInfernoKeepTimer -= dt;
                            if (u.evoInfernoKeepTimer <= 0) u.beamTime = 0;
                        }
                    } else {
                        u.beamTime = 0;
                    }
                    u.beamTarget = target;
                } else if (isEvoInfDrag) {
                    u.evoInfernoKeepTimer = (getEvoDef('infernodragon') && getEvoDef('infernodragon').chargeKeepTime) || 6.0;
                }
            }

            if (target) {
                const targetRadius = target.def ? target.def.radius : target.radius;
                const dist = Math.hypot(target.gx - u.gx, target.gy - u.gy) - targetRadius - u.def.radius;
                const isEvoSniperReady = Boolean(u.isEvolved && u.def.id === 'musketeer' && u.sniperAmmo > 0 && Math.abs(target.gx - u.gx) <= 5.0);
                const effectiveRange = isEvoSniperReady ? 28.0 : Math.max(0.35, u.def.range - u.def.radius);
                const tooCloseForMortar = u.def.minRange && (Math.hypot(target.gx - u.gx, target.gy - u.gy) < u.def.minRange);

                // Bandit & Boss Bandit Dash Initiation (supports Boss Bandit's wider 3.0–6.0 tile dash window!)
                const dashMin = u.def.dashRangeMin || 2.5;
                const dashMax = u.def.dashRangeMax || 4.3;
                if (u.def.canDash && !u.isDashing && dist > dashMin && dist <= dashMax && u.cooldown <= 0.2) {
                    u.isDashing = true;
                    u.dashTarget = target;
                    sfx.playMeleeHit('dash', u.gx);
                }

                // Fisherman Anchor Hook Initiation (3.5–7.0 tiles: pulls ground troops to him, or pulls HIMSELF to buildings/towers!)
                if (u.def.canHook && !u.fishHookActive && (u.fishHookCooldown || 0) <= 0 && !(target.def && target.def.flying)) {
                    const hMin = u.def.hookRangeMin || 3.5;
                    const hMax = u.def.hookRangeMax || 7.0;
                    const centerDist = Math.hypot(target.gx - u.gx, target.gy - u.gy);
                    if (centerDist >= hMin && centerDist <= hMax) {
                        const isStructure = Boolean(target.kind === 'princess' || target.kind === 'king' || (target.def && target.def.type === 'building'));
                        const hdx = target.gx - u.gx;
                        const hdy = target.gy - u.gy;
                        const hlen = Math.max(0.1, Math.hypot(hdx, hdy));
                        u.fishHookActive = true;
                        u.fishHookDuration = 0.38;
                        u.fishHookTimer = 0.38;
                        u.fishHookCooldown = u.def.hookCooldown || 3.5;
                        u.fishHookTarget = target;
                        u.fishHookPullSelf = isStructure;
                        if (isStructure) {
                            const stopPad = (target.radius || (target.def ? target.def.radius : 0.6)) + u.def.radius + 0.45;
                            u.fishHookStartX = u.gx;
                            u.fishHookStartY = u.gy;
                            u.fishHookDestX = Math.max(0.8, Math.min(GRID_W - 0.8, target.gx - (hdx / hlen) * stopPad));
                            u.fishHookDestY = Math.max(0.8, Math.min(GRID_H - 0.8, target.gy - (hdy / hlen) * stopPad));
                        } else {
                            const stopPad = u.def.radius + (target.def ? target.def.radius : 0.4) + 0.35;
                            u.fishHookStartX = target.gx;
                            u.fishHookStartY = target.gy;
                            u.fishHookDestX = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + (hdx / hlen) * stopPad));
                            u.fishHookDestY = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + (hdy / hlen) * stopPad));
                        }
                        sfx.playRangedShot('boomerang', u.gx);
                        continue;
                    }
                }

                // Mega Knight Jump Initiation onto ground targets (authentic tighter Clash Royale leap range!)
                if (u.def.id === 'megaknight' && !u.isJumping && dist > 2.6 && dist <= 4.2 && u.cooldown <= 0.35) {
                    u.isJumping = true;
                    u.jumpStartX = u.gx;
                    u.jumpStartY = u.gy;
                    u.jumpTargetX = target.gx;
                    u.jumpTargetY = target.gy;
                    u.jumpProgress = 0;
                    sfx.playRangedShot('mega_leap', u.gx);
                    continue;
                }

                if (dist <= effectiveRange && !tooCloseForMortar) {
                    u.isMoving = false;
                    if (isInferno) {
                        u.beamTime += dt;
                        const stage = u.beamTime >= 4.0 ? 3 : (u.beamTime >= 2.0 ? 2 : 1);
                        sfx.playInfernoBeam(stage, u.gx);
                        this.beams.push({
                            team: u.team,
                            sx: u.gx,
                            sy: u.gy - (u.def.flying ? 0.55 : 0.9),
                            tx: target.gx,
                            ty: target.gy - (target.def && target.def.flying ? 0.45 : 0.25),
                            stage
                        });
                    }
                    if (u.cooldown <= 0 && u.def.dmg > 0) {
                        u.cooldown = u.def.hitSpeed;
                        this.performAttack(u, target);
                    }
                    continue;
                } else if (isInferno) {
                    u.beamTime = 0;
                }
            }

            // Buildings do not move
            if (u.def.type === 'building' || u.def.speed <= 0) {
                u.isMoving = false;
                continue;
            }
            u.isMoving = true;

            // Little Prince loses rapid-fire ramp whenever he moves!
            if (u.def.rampFireRate) u.lpRampStacks = 0;

            // Movement & Smooth Bridge Pathfinding (no getting stuck on riverbanks!)
            let goalX, goalY;
            if (target) {
                goalX = target.gx;
                goalY = target.gy;
            } else {
                // Default lane march toward enemy Princess Tower or King Tower
                const enemyLeft = this.towers.find(t => t.team !== u.team && t.kind === 'princess' && t.gx < 9 && !t.destroyed);
                const enemyRight = this.towers.find(t => t.team !== u.team && t.kind === 'princess' && t.gx > 9 && !t.destroyed);
                const enemyKing = this.towers.find(t => t.team !== u.team && t.kind === 'king');
                if (u.gx < GRID_W / 2) {
                    const laneT = enemyLeft || enemyKing;
                    goalX = laneT.gx;
                    goalY = laneT.gy;
                } else {
                    const laneT = enemyRight || enemyKing;
                    goalX = laneT.gx;
                    goalY = laneT.gy;
                }
            }

            // Steer ground units cleanly through the nearest bridge when crossing the river
            const needsRiverCross = !u.def.flying && !u.def.canJumpRiver && (
                (u.gy > RIVER_Y + 0.7 && goalY < RIVER_Y - 0.7) ||
                (u.gy < RIVER_Y - 0.7 && goalY > RIVER_Y + 0.7)
            );
            let moveX = goalX;
            let moveY = goalY;
            if (needsRiverCross) {
                const bridgeX = Math.abs(u.gx - BRIDGE_LEFT_X) <= Math.abs(u.gx - BRIDGE_RIGHT_X) ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
                const distToBridgeX = Math.abs(u.gx - bridgeX);
                if (distToBridgeX > 0.75) {
                    moveX = bridgeX;
                    moveY = u.gy > RIVER_Y ? (RIVER_Y + 1.35) : (RIVER_Y - 1.35);
                } else {
                    moveX = bridgeX;
                    moveY = u.gy > RIVER_Y ? (RIVER_Y - 1.45) : (RIVER_Y + 1.45);
                }
            }

            const dx = moveX - u.gx;
            const dy = moveY - u.gy;
            const d = Math.hypot(dx, dy);
            if (d > 0.05) {
                const chargeBoost = u.isCharged ? 1.55 : 1.0;
                const moveSpd = (u.isDashing ? u.def.speed * 2.8 : u.def.speed * chargeBoost) * speedMult;
                const prevX = u.gx;
                const prevY = u.gy;
                let nx = u.gx + (dx / d) * moveSpd * dt;
                let ny = u.gy + (dy / d) * moveSpd * dt;

                // Keep non-flying, non-jumping units out of water except on bridges
                if (!u.def.flying && !u.def.canJumpRiver) {
                    const onLeftBridge = Math.abs(nx - BRIDGE_LEFT_X) <= 1.25;
                    const onRightBridge = Math.abs(nx - BRIDGE_RIGHT_X) <= 1.25;
                    if (!onLeftBridge && !onRightBridge && ny > RIVER_Y - 1.0 && ny < RIVER_Y + 1.0) {
                        ny = u.gy >= RIVER_Y ? (RIVER_Y + 1.05) : (RIVER_Y - 1.05);
                        const nearestBridge = Math.abs(u.gx - BRIDGE_LEFT_X) <= Math.abs(u.gx - BRIDGE_RIGHT_X) ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
                        nx += Math.sign(nearestBridge - u.gx) * moveSpd * dt * 0.7;
                    }
                }

                u.gx = Math.max(0.6, Math.min(GRID_W - 0.6, nx));
                u.gy = Math.max(0.6, Math.min(GRID_H - 0.6, ny));

                if (u.def.canCharge && !u.isCharged) {
                    u.chargeDist = (u.chargeDist || 0) + Math.hypot(u.gx - prevX, u.gy - prevY);
                    const reqChargeDist = (u.isEvolved && u.def.id === 'prince') ? (3.0 / 1.35) : 3.0;
                    if (u.chargeDist >= reqChargeDist) {
                        u.isCharged = true;
                    }
                }
            }
        }

        // 10. Soft Unit-to-Unit Separation (prevents stacking cleanly)
        for (let i = 0; i < this.units.length; i++) {
            const a = this.units[i];
            if (a.def.type === 'building') continue;
            for (let j = i + 1; j < this.units.length; j++) {
                const b = this.units[j];
                if (b.def.type === 'building' || a.def.flying !== b.def.flying) continue;
                const dx = b.gx - a.gx;
                const dy = b.gy - a.gy;
                const dist = Math.hypot(dx, dy);
                const minDist = (a.def.radius + b.def.radius) * 0.85;
                if (dist > 0.001 && dist < minDist) {
                    const push = (minDist - dist) * 0.35;
                    const ux = dx / dist;
                    const uy = dy / dist;
                    a.gx = Math.max(0.6, Math.min(GRID_W - 0.6, a.gx - ux * push));
                    a.gy = Math.max(0.6, Math.min(GRID_H - 0.6, a.gy - uy * push));
                    b.gx = Math.max(0.6, Math.min(GRID_W - 0.6, b.gx + ux * push));
                    b.gy = Math.max(0.6, Math.min(GRID_H - 0.6, b.gy + uy * push));
                }
            }
        }

        // 11. Projectiles Update & 3D Flight Trails
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.age = (p.age || 0) + dt;

            // Spawn dynamic flight trail particles for glowing & explosive 3D shots
            p.trailTimer = (p.trailTimer || 0) - dt;
            if (p.trailTimer <= 0) {
                if (p.kind === 'fireball' && p.isRocket) {
                    p.trailTimer = 0.032;
                    this.effects.push({
                        type: 'trail',
                        gx: p.x + (Math.random() - 0.5) * 0.25,
                        gy: p.y + (Math.random() - 0.5) * 0.25,
                        radius: 0.28,
                        maxRadius: 0.78,
                        alpha: 0.85,
                        color: Math.random() < 0.45 ? '#fb923c' : '#e2e8f0'
                    });
                } else if (p.kind === 'fireball' && !p.isArrows) {
                    p.trailTimer = 0.035;
                    this.effects.push({
                        type: 'trail',
                        gx: p.x + (Math.random() - 0.5) * 0.3,
                        gy: p.y + (Math.random() - 0.5) * 0.3,
                        radius: 0.22,
                        maxRadius: 0.55,
                        alpha: 0.85,
                        color: Math.random() < 0.5 ? '#f97316' : '#fef08a'
                    });
                } else if (p.style === 'fireorb' || p.style === 'magicorb' || p.style === 'sparky') {
                    p.trailTimer = 0.04;
                    this.effects.push({
                        type: 'trail',
                        gx: p.x,
                        gy: p.y,
                        radius: 0.14,
                        maxRadius: 0.38,
                        alpha: 0.75,
                        color: p.style === 'sparky' ? '#38bdf8' : (p.style === 'fireorb' ? '#fb923c' : '#e879f9')
                    });
                }
            }

            // Evo Cannon Barrage Bomb: fast vertical sky-drop into target reticle, then purple splash explosion & knockback!
            if (p.kind === 'evo_cannon_bomb') {
                if ((p.delay || 0) > 0) {
                    p.delay = Math.max(0, p.delay - dt);
                    p.height = p.startHeight || 16.0;
                    continue;
                }
                p.elapsed = (p.elapsed || 0) + dt;
                const dur = p.fallDuration || 0.44;
                const prog = Math.min(1, p.elapsed / dur);
                const startH = p.startHeight || 16.0;
                // Gravity-accelerated fast drop straight from above
                p.height = Math.max(0, startH * (1 - prog * prog));
                if (prog >= 1) {
                    const bx = p.tx;
                    const by = p.ty;
                    const bRad = p.radius || 2.0;
                    if (p.col === 1 || p.col === 0) {
                        sfx.playSpellImpact('mortar_hit', bx);
                    }
                    this.effects.push({
                        type: 'explosion',
                        gx: bx,
                        gy: by,
                        radius: 0.25,
                        maxRadius: bRad,
                        alpha: 0.95,
                        color: '#c026d3'
                    });
                    for (const enemy of this.units) {
                        if (enemy.team !== p.team && enemy.hp > 0 && !enemy.isHidden && Math.hypot(enemy.gx - bx, enemy.gy - by) <= bRad + enemy.def.radius) {
                            this.damageEntity(enemy, p.dmg);
                            if (enemy.hp > 0 && enemy.def.type !== 'building' && (enemy.def.mass || 2) < 8) {
                                enemy.gy = Math.max(0.8, Math.min(GRID_H - 0.8, enemy.gy + (p.team === 'player' ? -0.9 : 0.9)));
                            }
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== p.team && Math.hypot(t.gx - bx, t.gy - by) <= bRad + t.radius) {
                            this.damageEntity(t, p.towerDmg);
                        }
                    }
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            // Monk Pensive Protection: deflect ALL incoming enemy projectiles & spell projectiles (Fireball, Rocket, Arrows, Goblin Barrel, Snowball, etc.) right back at the enemy!
            if (!p.reflectedByMonk) {
                const isSpellProj = p.kind === 'fireball' || p.kind === 'barrel' || p.kind === 'snowball';
                const reflectRad = isSpellProj ? 2.15 : 1.65;
                const reflectingMonk = this.units.find(u =>
                    u.team !== p.team && u.hp > 0 && u.monkReflectTimer > 0 &&
                    Math.hypot(u.gx - p.x, u.gy - p.y) <= reflectRad
                );
                if (reflectingMonk) {
                    p.reflectedByMonk = true;
                    p.team = reflectingMonk.team;
                    p.color = '#facc15';
                    p.sx = p.x;
                    p.sy = p.y;
                    p.targetUnit = null;
                    // Pick nearest standing enemy Princess Tower (or King Tower) so reflected Fireballs, Rockets, Barrels & Snowballs slam into the opponent's side!
                    let bestEnemyTower = null;
                    let bestTowerDist = Infinity;
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== p.team) {
                            const d = Math.hypot(t.gx - reflectingMonk.gx, t.gy - reflectingMonk.gy) + (t.kind === 'king' ? 6 : 0);
                            if (d < bestTowerDist) {
                                bestTowerDist = d;
                                bestEnemyTower = t;
                            }
                        }
                    }
                    if (p.target && p.target.team === p.team) {
                        p.target = bestEnemyTower || null;
                    }
                    if (bestEnemyTower) {
                        p.tx = bestEnemyTower.gx;
                        p.ty = bestEnemyTower.gy;
                    } else if (typeof p.sy === 'number') {
                        p.tx = p.sx;
                        p.ty = p.sy;
                    }
                    if (p.kind === 'pierce_arrow' || p.kind === 'hunter_pellet' || p.kind === 'fc_spark') {
                        p.vx = -(p.vx || 0);
                        p.vy = -(p.vy || 0);
                        if (p.hitIds) p.hitIds.clear();
                    }
                    sfx.playMeleeHit('dash', reflectingMonk.gx);
                    this.effects.push({
                        type: 'ring',
                        gx: reflectingMonk.gx,
                        gy: reflectingMonk.gy,
                        radius: 0.25,
                        maxRadius: isSpellProj ? 2.2 : 1.5,
                        alpha: 1,
                        color: '#fde047'
                    });
                    if (isSpellProj && typeof this.spawnFloatingText === 'function') {
                        this.spawnFloatingText(reflectingMonk.gx, reflectingMonk.gy - 0.8, 'REFLEKTIERT!', '#fde047');
                    }
                }
            }

            // Boomerang Executioner Axe (hits on outbound + return trip!)
            if (p.kind === 'boomerang') {
                p.spin = (p.spin || 0) + 18 * dt;
                const destX = p.returning && p.owner && p.owner.hp > 0 ? p.owner.gx : p.tx;
                const destY = p.returning && p.owner && p.owner.hp > 0 ? p.owner.gy : p.ty;
                const bdx = destX - p.x;
                const bdy = destY - p.y;
                const bdist = Math.hypot(bdx, bdy);
                const hitSet = p.returning ? p.returnHits : p.outHits;

                for (const u of this.units) {
                    if (u.team !== p.team && u.hp > 0 && !hitSet.has(u.uid)) {
                        if (Math.hypot(u.gx - p.x, u.gy - p.y) <= 0.72 + u.def.radius) {
                            hitSet.add(u.uid);
                            let axeDmg = p.dmg;
                            if (p.isEvolved && p.owner) {
                                const evoEx = getEvoDef('executioner') || {};
                                const distToOwner = Math.hypot(u.gx - p.owner.gx, u.gy - p.owner.gy);
                                if (distToOwner <= (evoEx.closeRange || 3.5)) {
                                    axeDmg = Math.round(p.dmg * (evoEx.closeDmgMult || 1.5));
                                    if (u.def.type !== 'building' && !u.def.flying && (u.def.mass || 2) < 9) {
                                        const kbAng = Math.atan2(u.gy - p.owner.gy, u.gx - p.owner.gx);
                                        const kb = evoEx.closeKnockback || 1.5;
                                        u.gx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + Math.cos(kbAng) * kb));
                                        u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + Math.sin(kbAng) * kb));
                                    }
                                    this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.15, maxRadius: 1.0, alpha: 0.9, color: '#e879f9' });
                                }
                            }
                            this.damageEntity(u, axeDmg);
                        }
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== p.team && !hitSet.has(t.id)) {
                        if (Math.hypot(t.gx - p.x, t.gy - p.y) <= 0.72 + t.radius) {
                            hitSet.add(t.id);
                            this.damageEntity(t, p.dmg);
                        }
                    }
                }

                if (bdist <= p.speed * dt + 0.15) {
                    if (!p.returning) {
                        p.returning = true;
                        p.tx = p.owner ? p.owner.gx : p.sx;
                        p.ty = p.owner ? p.owner.gy : p.sy;
                    } else {
                        this.projectiles.splice(i, 1);
                    }
                } else {
                    p.x += (bdx / bdist) * p.speed * dt;
                    p.y += (bdy / bdist) * p.speed * dt;
                }
                continue;
            }

            // Piercing Magic Arrow (passes straight through all units & towers in line!)
            if (p.kind === 'pierce_arrow') {
                const step = p.speed * dt;
                p.x += p.vx * step;
                p.y += p.vy * step;
                p.distLeft -= step;

                for (const u of this.units) {
                    if (u.team !== p.team && u.hp > 0 && !u.isHidden && !p.hitIds.has(u.uid)) {
                        if (Math.hypot(u.gx - p.x, u.gy - p.y) <= u.def.radius + 0.45) {
                            p.hitIds.add(u.uid);
                            this.damageEntity(u, p.dmg);
                            this.effects.push({
                                type: 'ring',
                                gx: u.gx,
                                gy: u.gy,
                                radius: 0.1,
                                maxRadius: 0.55,
                                alpha: 0.9,
                                color: '#22d3ee'
                            });
                        }
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== p.team && !p.hitIds.has(t.id)) {
                        if (Math.hypot(t.gx - p.x, t.gy - p.y) <= t.radius + 0.45) {
                            p.hitIds.add(t.id);
                            this.damageEntity(t, p.dmg);
                            this.effects.push({
                                type: 'ring',
                                gx: t.gx,
                                gy: t.gy,
                                radius: 0.12,
                                maxRadius: 0.65,
                                alpha: 0.9,
                                color: '#22d3ee'
                            });
                        }
                    }
                }

                if (p.distLeft <= 0 || p.x < 0 || p.x > GRID_W || p.y < 0 || p.y > GRID_H) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            // Non-Piercing Direct-Collision Shot (Hunter 10-Pellet Shotgun)
            if (p.kind === 'hunter_pellet') {
                const step = p.speed * dt;
                p.x += p.vx * step;
                p.y += p.vy * step;
                p.distLeft -= step;

                let hitTarget = null;
                let closestHitD = Infinity;
                const hitPad = 0.26;

                for (const u of this.units) {
                    if (u.team !== p.team && u.hp > 0 && !u.isHidden) {
                        const d = Math.hypot(u.gx - p.x, u.gy - p.y);
                        if (d <= u.def.radius + hitPad && d < closestHitD) {
                            closestHitD = d;
                            hitTarget = u;
                        }
                    }
                }
                if (!hitTarget) {
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== p.team) {
                            const d = Math.hypot(t.gx - p.x, t.gy - p.y);
                            if (d <= t.radius + hitPad && d < closestHitD) {
                                closestHitD = d;
                                hitTarget = t;
                            }
                        }
                    }
                }

                if (hitTarget) {
                    this.damageEntity(hitTarget, p.dmg);
                    this.effects.push({
                        type: 'ring',
                        gx: p.x,
                        gy: p.y,
                        radius: 0.06,
                        maxRadius: 0.35,
                        alpha: 0.85,
                        color: '#fde047'
                    });
                    this.projectiles.splice(i, 1);
                    continue;
                }

                if (p.distLeft <= 0 || p.x < 0 || p.x > GRID_W || p.y < 0 || p.y > GRID_H) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            // Piercing Firecracker Shrapnel Sparks (passes straight through all enemies in cone!)
            if (p.kind === 'fc_spark') {
                const step = p.speed * dt;
                p.x += p.vx * step;
                p.y += p.vy * step;
                p.distLeft -= step;

                for (const u of this.units) {
                    if (u.team !== p.team && u.hp > 0 && !u.isHidden && !p.hitIds.has(u.uid)) {
                        if (Math.hypot(u.gx - p.x, u.gy - p.y) <= u.def.radius + 0.38) {
                            p.hitIds.add(u.uid);
                            this.damageEntity(u, p.dmg);
                            this.effects.push({
                                type: 'ring',
                                gx: u.gx,
                                gy: u.gy,
                                radius: 0.08,
                                maxRadius: 0.45,
                                alpha: 0.85,
                                color: '#fb7185'
                            });
                        }
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== p.team && !p.hitIds.has(t.id)) {
                        if (Math.hypot(t.gx - p.x, t.gy - p.y) <= t.radius + 0.38) {
                            p.hitIds.add(t.id);
                            this.damageEntity(t, p.dmg);
                            this.effects.push({
                                type: 'ring',
                                gx: t.gx,
                                gy: t.gy,
                                radius: 0.1,
                                maxRadius: 0.55,
                                alpha: 0.85,
                                color: '#fb7185'
                            });
                        }
                    }
                }

                if (p.distLeft <= 0 || p.x < 0 || p.x > GRID_W || p.y < 0 || p.y > GRID_H) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            const tx = p.targetUnit ? p.targetUnit.gx : p.tx;
            const ty = p.targetUnit ? p.targetUnit.gy : p.ty;
            const dx = tx - p.x;
            const dy = ty - p.y;
            const dist = Math.hypot(dx, dy);

            if (dist <= p.speed * dt + 0.15) {
                if (p.kind === 'barrel') {
                    sfx.playSpellImpact('barrel', tx);
                    this.effects.push({
                        type: 'explosion',
                        gx: tx,
                        gy: ty,
                        radius: 0.3,
                        maxRadius: 1.4,
                        alpha: 0.9,
                        color: p.isDecoyBarrel ? '#c026d3' : '#22c55e'
                    });
                    const gobDef = p.isDecoyBarrel ? EVO_DECOY_GOBLIN_DEF : GOBLIN_UNIT_DEF;
                    for (let g = 0; g < 3; g++) {
                        const ang = (g / 3) * Math.PI * 2;
                        const gxPos = Math.max(0.8, Math.min(GRID_W - 0.8, tx + Math.cos(ang) * 0.75));
                        const gyPos = Math.max(0.8, Math.min(GRID_H - 0.8, ty + Math.sin(ang) * 0.75));
                        const lvl = p.level || Math.max(1, Math.round(Math.log(p.mult || 1) / Math.log(1.1) + 11));
                        const gob = this.spawnUnit(p.team, gobDef, gxPos, gyPos, lvl, { isEvolved: Boolean(p.isDecoyBarrel) });
                        if (gob) {
                            gob.deployTimer = 0;
                            gob.maxDeployTimer = 0;
                            gob.cooldown = 0;
                        }
                    }
                } else if (p.kind === 'fireball') {
                    sfx.playSpellImpact(p.isRocket ? 'rocket' : (p.isArrows ? 'arrows' : 'fireball'), tx);
                    this.effects.push({
                        type: 'explosion',
                        gx: tx,
                        gy: ty,
                        radius: 0.3,
                        maxRadius: p.radius,
                        alpha: 1,
                        color: p.isArrows ? '#38bdf8' : (p.isRocket ? '#ef4444' : (p.isEvolved ? '#c026d3' : '#f97316'))
                    });
                    for (const u of this.units) {
                        if (u.team !== p.team && Math.hypot(u.gx - tx, u.gy - ty) <= p.radius + u.def.radius) {
                            this.damageEntity(u, p.dmg);
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== p.team && Math.hypot(t.gx - tx, t.gy - ty) <= p.radius + t.radius) {
                            this.damageEntity(t, p.towerDmg);
                        }
                    }
                    // Evo Fireball: leaves a 3.0s blazing purple Meteor Crater dealing continuous burn DPS!
                    if (p.isEvolved && !p.isRocket && !p.isArrows) {
                        const evoFb = getEvoDef('fireball') || {};
                        const fbMult = this.getStatMultiplier(p.level || 1);
                        const cDur = evoFb.craterDuration || 3.0;
                        if (!Array.isArray(this.evoSparkZones)) this.evoSparkZones = [];
                        this.evoSparkZones.push({
                            team: p.team,
                            gx: tx,
                            gy: ty,
                            radius: evoFb.craterRadius || 2.6,
                            timer: cDur,
                            maxTimer: cDur,
                            tickTimer: 0.1,
                            dps: Math.round((evoFb.craterDps || 110) * fbMult),
                            towerDps: Math.round((evoFb.craterDps || 110) * 0.35 * fbMult),
                            isCrater: true
                        });
                        this.effects.push({
                            type: 'ring',
                            gx: tx,
                            gy: ty,
                            radius: 0.35,
                            maxRadius: evoFb.craterRadius || 2.6,
                            alpha: 1,
                            color: '#e879f9'
                        });
                    }
                    if (p.isRocket) {
                        this.effects.push({
                            type: 'ring',
                            gx: tx,
                            gy: ty,
                            radius: 0.4,
                            maxRadius: p.radius * 1.45,
                            alpha: 1,
                            color: '#fef08a'
                        });
                    }
                } else if (p.kind === 'snowball') {
                    sfx.playSpellImpact('frost_nova', tx);
                    const rad = p.radius || 2.5;
                    const slowDur = p.slowDuration || 2.5;
                    const kb = p.knockback || 1.4;
                    this.effects.push({
                        type: 'explosion',
                        gx: tx,
                        gy: ty,
                        radius: 0.35,
                        maxRadius: rad,
                        alpha: 0.95,
                        color: p.isEvolved ? '#e879f9' : '#bae6fd'
                    });
                    for (const u of this.units) {
                        if (u.team !== p.team && u.hp > 0 && Math.hypot(u.gx - tx, u.gy - ty) <= rad + u.def.radius) {
                            this.damageEntity(u, p.dmg);
                            u.slowTimer = Math.max(u.slowTimer || 0, slowDur);
                            if (!p.isEvolved && u.def.type !== 'building' && (u.def.mass || 2) < 8) {
                                const kdx = u.gx - tx;
                                const kdy = u.gy - ty;
                                const kdist = Math.hypot(kdx, kdy) || 0.1;
                                u.gx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + (kdx / kdist) * kb));
                                u.gy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + (kdy / kdist) * kb));
                            }
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== p.team && Math.hypot(t.gx - tx, t.gy - ty) <= rad + t.radius) {
                            this.damageEntity(t, p.towerDmg);
                            t.slowTimer = Math.max(t.slowTimer || 0, slowDur);
                        }
                    }
                    // Evo Snowball: rolls 4.5 tiles forward scooping & carrying enemy troops along with it!
                    if (p.isEvolved) {
                        const evoSb = getEvoDef('snowball') || {};
                        if (!Array.isArray(this.evoSnowballs)) this.evoSnowballs = [];
                        this.evoSnowballs.push({
                            team: p.team,
                            gx: tx,
                            gy: ty,
                            dirY: p.team === 'player' ? -1 : 1,
                            distLeft: evoSb.rollDist || 4.5,
                            speed: evoSb.rollSpeed || 9.0,
                            radius: evoSb.rollRadius || 2.4,
                            dmg: p.dmg,
                            slowDuration: evoSb.slowDuration || 3.0,
                            trailTimer: 0,
                            hitIds: new Set()
                        });
                    }
                } else if (p.splash && p.splash > 0) {
                    if (p.style === 'sparky') {
                        sfx.playSpellImpact('sparky_hit', tx);
                        this.effects.push({
                            type: 'ring',
                            gx: tx,
                            gy: ty,
                            radius: 0.3,
                            maxRadius: p.splash * 1.35,
                            alpha: 1,
                            color: p.isEvolved ? '#e879f9' : '#7dd3fc'
                        });
                        if (p.isEvolved) {
                            const evoSp = getEvoDef('sparky') || {};
                            const spMult = this.getStatMultiplier(p.level || 1);
                            const pDur = evoSp.plasmaDuration || 2.5;
                            if (!Array.isArray(this.evoSparkZones)) this.evoSparkZones = [];
                            this.evoSparkZones.push({
                                team: p.team,
                                gx: tx,
                                gy: ty,
                                radius: evoSp.plasmaRadius || 2.5,
                                timer: pDur,
                                maxTimer: pDur,
                                tickTimer: 0.1,
                                dps: Math.round((evoSp.plasmaDps || 135) * spMult),
                                towerDps: Math.round((evoSp.plasmaDps || 135) * 0.35 * spMult),
                                isPlasma: true
                            });
                        }
                    } else if (p.style === 'mortar_shell' || p.style === 'bomb') {
                        sfx.playSpellImpact('mortar_hit', tx);
                    } else if (p.style === 'iceshard') {
                        sfx.playSpellImpact('frost_nova', tx);
                    } else if (p.style === 'fireorb' || p.style === 'princess') {
                        sfx.playSpellImpact(p.isEvoFrostArrow ? 'frost_nova' : 'fireball', tx);
                        if (p.isEvoFrostArrow) {
                            const evoPr = getEvoDef('princess') || {};
                            const prMult = this.getStatMultiplier(p.level || 1);
                            const fDur = evoPr.frostDuration || 3.0;
                            if (!Array.isArray(this.evoSparkZones)) this.evoSparkZones = [];
                            this.evoSparkZones.push({
                                team: p.team,
                                gx: tx,
                                gy: ty,
                                radius: evoPr.frostRadius || 2.4,
                                timer: fDur,
                                maxTimer: fDur,
                                tickTimer: 0.1,
                                dps: Math.round((evoPr.frostDps || 52) * prMult),
                                towerDps: Math.round((evoPr.frostDps || 52) * 0.35 * prMult),
                                isFrostZone: true
                            });
                            this.effects.push({
                                type: 'ring',
                                gx: tx,
                                gy: ty,
                                radius: 0.3,
                                maxRadius: evoPr.frostRadius || 2.4,
                                alpha: 0.95,
                                color: '#7dd3fc'
                            });
                        }
                    }
                    // Firecracker splits into a 5-spark piercing shrapnel cone behind impact!
                    if (p.style === 'firecracker') {
                        sfx.playSpellImpact('firecracker_split', tx);
                        const baseAng = p.fireAng !== undefined ? p.fireAng : Math.atan2(ty - p.sy, tx - p.sx);
                        const sparkDmg = p.sparkDmg || Math.max(1, Math.round(p.dmg * 0.5));
                        if (p.isEvolved) {
                            const evoFc = getEvoDef('firecracker');
                            const fcMult = this.getStatMultiplier(p.level || 11);
                            const zRad = (evoFc && evoFc.sparkZoneRadius) || 2.2;
                            const zDur = (evoFc && evoFc.sparkZoneDuration) || 2.5;
                            const zDps = Math.round(((evoFc && evoFc.sparkZoneDps) || 112) * fcMult);
                            const zTowerDps = Math.round(((evoFc && evoFc.sparkZoneTowerDps) || 36) * fcMult);
                            if (!Array.isArray(this.evoSparkZones)) this.evoSparkZones = [];
                            // Primary impact Spark Zone + secondary cone-end Spark Zone!
                            this.evoSparkZones.push({
                                team: p.team, gx: tx, gy: ty, radius: zRad, timer: zDur, maxTimer: zDur,
                                tickTimer: 0.05, dps: zDps, towerDps: zTowerDps
                            });
                            const endX = Math.max(0.8, Math.min(GRID_W - 0.8, tx + Math.cos(baseAng) * 2.4));
                            const endY = Math.max(0.8, Math.min(GRID_H - 0.8, ty + Math.sin(baseAng) * 2.4));
                            this.evoSparkZones.push({
                                team: p.team, gx: endX, gy: endY, radius: zRad * 0.85, timer: zDur, maxTimer: zDur,
                                tickTimer: 0.1, dps: zDps, towerDps: zTowerDps
                            });
                        }
                        for (let sIdx = 0; sIdx < 5; sIdx++) {
                            const spread = ((sIdx / 4) - 0.5) * 0.68;
                            const sAng = baseAng + spread;
                            this.projectiles.push({
                                kind: 'fc_spark',
                                team: p.team,
                                isEvolved: Boolean(p.isEvolved),
                                x: tx + Math.cos(sAng) * 0.25,
                                y: ty + Math.sin(sAng) * 0.25,
                                vx: Math.cos(sAng),
                                vy: Math.sin(sAng),
                                angle: sAng,
                                speed: 18.0,
                                distLeft: 4.2,
                                dmg: sparkDmg,
                                hitIds: new Set(),
                                color: p.isEvolved ? '#e879f9' : '#fb7185'
                            });
                        }
                    }
                    this.effects.push({
                        type: 'explosion',
                        gx: tx,
                        gy: ty,
                        radius: 0.2,
                        maxRadius: p.splash,
                        alpha: 0.9,
                        color: p.isEvolved && (p.style === 'mortar_shell' || p.style === 'bomb') ? '#e879f9' : (p.style === 'iceshard' ? '#7dd3fc' : (p.style === 'sparky' ? '#38bdf8' : (p.style === 'princess' || p.style === 'firecracker' || p.style === 'spark_shrapnel' ? '#fb7185' : '#fb923c')))
                    });
                    for (const u of this.units) {
                        if (u.team !== p.team && Math.hypot(u.gx - tx, u.gy - ty) <= p.splash + u.def.radius) {
                            this.damageEntity(u, p.dmg);
                            if (p.slowOnHit) {
                                u.slowTimer = p.slowOnHit;
                            }
                        }
                    }
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== p.team && Math.hypot(t.gx - tx, t.gy - ty) <= p.splash + t.radius) {
                            this.damageEntity(t, p.dmg);
                            if (p.slowOnHit) {
                                t.slowTimer = p.slowOnHit;
                            }
                        }
                    }
                    // Evo Mortar: every shell spawns a friendly Goblin right at the impact point!
                    if (p.isEvolved && p.style === 'mortar_shell') {
                        const gxPos = Math.max(0.8, Math.min(GRID_W - 0.8, tx));
                        const gyPos = Math.max(0.8, Math.min(GRID_H - 0.8, ty));
                        const gob = this.spawnUnit(p.team, GOBLIN_UNIT_DEF, gxPos, gyPos, p.level || 1);
                        if (gob) gob.deployTimer = 0.2;
                        this.effects.push({
                            type: 'ring',
                            gx: gxPos,
                            gy: gyPos,
                            radius: 0.2,
                            maxRadius: 1.25,
                            alpha: 0.95,
                            color: '#e879f9'
                        });
                    }
                    // Evo Bomber: Bouncing Bomb bounces 2 more times forward in a straight line!
                    if (p.bouncesLeft && p.bouncesLeft > 0) {
                        const bAng = p.fireAng !== undefined ? p.fireAng : Math.atan2(ty - p.sy, tx - p.sx);
                        const bDist = p.bounceDist || 2.5;
                        const nextTx = Math.max(0.8, Math.min(GRID_W - 0.8, tx + Math.cos(bAng) * bDist));
                        const nextTy = Math.max(0.8, Math.min(GRID_H - 0.8, ty + Math.sin(bAng) * bDist));
                        this.projectiles.push({
                            kind: 'shot',
                            style: 'bomb',
                            team: p.team,
                            sourceUnit: p.sourceUnit,
                            isEvolved: true,
                            level: p.level || 1,
                            x: tx,
                            y: ty,
                            sx: tx,
                            sy: ty,
                            targetUnit: null,
                            tx: nextTx,
                            ty: nextTy,
                            fireAng: bAng,
                            bouncesLeft: p.bouncesLeft - 1,
                            bounceDist: bDist,
                            speed: 13.5,
                            dmg: p.dmg,
                            splash: p.splash,
                            stunOnHit: 0,
                            slowOnHit: 0,
                            color: '#e879f9'
                        });
                    }
                } else if (p.targetUnit) {
                    if (p.curseOnHit && p.targetUnit.def && p.targetUnit.def.type !== 'building') {
                        p.targetUnit.cursedTimer = Math.max(p.targetUnit.cursedTimer || 0, p.curseOnHit);
                        p.targetUnit.cursedByTeam = p.team;
                        p.targetUnit.cursedLevel = p.level || 1;
                    }
                    this.damageEntity(p.targetUnit, p.dmg, p.sourceUnit || null);
                    // Evo Dart Goblin: every dart leaves a toxic purple-green Poison Cloud for 2.0s!
                    if (p.isEvolved && p.style === 'dart') {
                        const evoDg = getEvoDef('dartgoblin') || {};
                        const dgMult = this.getStatMultiplier(p.level || 1);
                        const pDur = evoDg.poisonDuration || 2.0;
                        if (!Array.isArray(this.evoSparkZones)) this.evoSparkZones = [];
                        this.evoSparkZones.push({
                            team: p.team,
                            gx: p.targetUnit.gx,
                            gy: p.targetUnit.gy,
                            radius: evoDg.poisonRadius || 1.8,
                            timer: pDur,
                            maxTimer: pDur,
                            tickTimer: 0.1,
                            dps: Math.round((evoDg.poisonDps || 98) * dgMult),
                            towerDps: Math.round((evoDg.poisonDps || 98) * 0.35 * dgMult)
                        });
                    }
                    // Evo Elite Barbarians Rage Spear: drops a friendly Rage zone on impact!
                    if (p.isEvoRageSpear) {
                        sfx.playSpellImpact('rage', tx);
                        this.rageZones.push({
                            team: p.team,
                            gx: tx,
                            gy: ty,
                            radius: p.rageRadius || 2.4,
                            timer: p.rageDuration || 2.5
                        });
                        this.effects.push({ type: 'ring', gx: tx, gy: ty, radius: 0.25, maxRadius: p.rageRadius || 2.4, alpha: 0.9, color: '#d946ef' });
                    }
                    if (p.style === 'lightning') {
                        sfx.playZap(tx);
                    }
                    if (p.slowOnHit) {
                        p.targetUnit.slowTimer = p.slowOnHit;
                    }
                    if (p.snareOnHit) {
                        p.targetUnit.snareTimer = Math.max(p.targetUnit.snareTimer || 0, p.snareOnHit);
                    }
                    if (p.stunOnHit) {
                        p.targetUnit.stunTimer = p.stunOnHit;
                        p.targetUnit.lockedTarget = null;
                        if (p.targetUnit.def && p.targetUnit.def.id === 'sparky') {
                            p.targetUnit.cooldown = p.targetUnit.def.hitSpeed;
                        }
                    }
                    // Crisp impact spark/hit ring on single-target projectiles
                    this.effects.push({
                        type: 'ring',
                        gx: tx,
                        gy: ty,
                        radius: 0.08,
                        maxRadius: p.style === 'lightning' ? 0.65 : (p.style === 'bola' ? 0.7 : 0.42),
                        alpha: 0.85,
                        color: p.style === 'lightning' ? '#38bdf8' : (p.style === 'bola' ? '#f59e0b' : (p.style === 'dart' ? '#4ade80' : (p.style === 'xbow_bolt' ? '#facc15' : '#ffffff')))
                    });
                }
                this.projectiles.splice(i, 1);
            } else {
                p.x += (dx / dist) * p.speed * dt;
                p.y += (dy / dist) * p.speed * dt;
            }
        }

        for (let i = this.effects.length - 1; i >= 0; i--) {
            const ef = this.effects[i];
            if (ef.type === 'text') {
                ef.gy -= 1.2 * dt;
                ef.alpha -= 1.1 * dt;
            } else if (ef.type === 'slash' || ef.type === 'skybolt' || ef.type === 'chain_bolt') {
                ef.alpha -= 4.2 * dt;
            } else if (ef.type === 'trail') {
                ef.radius = Math.max(0.05, ef.radius + (ef.maxRadius - ef.radius) * Math.min(1, 6 * dt));
                ef.alpha -= 2.8 * dt;
            } else {
                ef.radius = Math.max(0.05, ef.radius + (ef.maxRadius - ef.radius) * Math.min(1, 8 * dt));
                ef.alpha -= 2.2 * dt;
            }
            if (ef.alpha <= 0) this.effects.splice(i, 1);
        }

        this.updateHUD();
        this.updateChampionAbilityHUD();
    },

    // Tactical Bot AI (`updateAI`, `decideBotPlay`, `pickBotMetaDeck`) is attached from `js/bot-ai.js`.

    findTarget(u) {
        const sightRange = Math.max(5.5, (u.def.range || 1.2) + 1.2);
        const buildingsOnly = u.def.targetType === 'buildings';
        const groundOnly = u.def.targetType === 'ground';
        const minR = u.def.minRange || 0;

        // Keep locked target ONLY after the unit has attacked it and while it stays alive & within attack range
        if (u.lockedTarget) {
            const lt = u.lockedTarget;
            const isDead = lt.destroyed || lt.hp <= 0 || lt.isHidden;
            if (!isDead) {
                const ltRad = lt.def ? lt.def.radius : lt.radius;
                const rawD = Math.hypot(lt.gx - u.gx, lt.gy - u.gy);
                const d = rawD - ltRad - u.def.radius;
                if (d <= u.def.range + 0.35 && rawD >= minR) {
                    return lt;
                }
            }
            // Target died, hid, or left attack range (e.g., knockback) -> unlock so unit can retarget closest enemy
            u.lockedTarget = null;
        }

        let best = null;
        let bestDist = Infinity;

        // 1. Check enemy units & buildings within sightRange (Evo Musketeer with sniper ammo scans full lane!)
        const isEvoSniper = Boolean(u.isEvolved && u.def.id === 'musketeer' && (u.sniperAmmo || 0) > 0);
        for (const other of this.units) {
            if (other.team === u.team || other.hp <= 0 || other.isHidden) continue;
            if (buildingsOnly && other.def.type !== 'building') continue;
            if (groundOnly && other.def.flying && !(other.evoNetTimer > 0)) continue;

            const rawD = Math.hypot(other.gx - u.gx, other.gy - u.gy);
            const d = rawD - other.def.radius - u.def.radius;
            if (rawD < minR) continue;
            const effectiveSight = (isEvoSniper && Math.abs(other.gx - u.gx) <= 5.0)
                ? 30
                : Math.max(sightRange, u.def.range);
            if (d <= effectiveSight && d < bestDist) {
                bestDist = d;
                best = other;
            }
        }

        // 2. Check enemy towers within sightRange (or attack range for X-Bow/Mortar/Princess)
        const towerSearchRange = Math.max(sightRange + 1.5, u.def.range + 1.0);
        for (const t of this.towers) {
            if (t.destroyed || t.team === u.team) continue;
            const rawD = Math.hypot(t.gx - u.gx, t.gy - u.gy);
            const d = rawD - t.radius - u.def.radius;
            if (rawD < minR) continue;
            if (d <= towerSearchRange && d < bestDist) {
                bestDist = d;
                best = t;
            }
        }

        return best;
    },

    performAttack(u, target) {
        if (u.def && u.def.rampFireRate) {
            u.lpRampStacks = Math.min(2, (u.lpRampStacks || 0) + 1);
        }
        // Authentic Clash Royale locking: troops lock onto a target once they attack (hit) it for the first time!
        if (target && !target.destroyed && target.hp > 0) {
            u.lockedTarget = target;
        }

        // Inferno Tower, Inferno Dragon & Mighty Miner authentic 3-stage ramping heat damage!
        if (u.def.id === 'infernotower' || u.def.id === 'infernodragon' || u.def.isInferno) {
            const rampMult = u.beamTime >= 4.0 ? 9.5 : (u.beamTime >= 2.0 ? 3.0 : 1.0);
            const primaryBeamDmg = Math.round(u.def.dmg * rampMult);
            this.damageEntity(target, primaryBeamDmg, u);
            // Evo Inferno Tower: fires a second split purple Inferno Beam at a nearby second enemy (65% power)!
            if (u.isEvolved && u.def.id === 'infernotower') {
                const evoIt = getEvoDef('infernotower') || {};
                let secondTarget = null;
                let bestD = (u.def.range || 6.0) + 0.5;
                for (const enemy of this.units) {
                    if (enemy !== target && enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden) {
                        const ed = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) - enemy.def.radius - u.def.radius;
                        if (ed <= bestD) {
                            bestD = ed;
                            secondTarget = enemy;
                        }
                    }
                }
                if (secondTarget) {
                    const splitDmg = Math.round(primaryBeamDmg * (evoIt.splitBeamMult || 0.65));
                    this.damageEntity(secondTarget, splitDmg, u);
                    this.effects.push({
                        type: 'lightning',
                        x1: u.gx,
                        y1: u.gy,
                        x2: secondTarget.gx,
                        y2: secondTarget.gy,
                        alpha: 0.92,
                        color: '#e879f9'
                    });
                }
            }
            return;
        }

        // Executioner Boomerang Axe (hits on outbound + return trip!)
        if (u.def.id === 'executioner') {
            sfx.playRangedShot('boomerang', u.gx);
            const ang = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            const throwDist = Math.max(u.def.range, Math.hypot(target.gx - u.gx, target.gy - u.gy) + 1.0);
            this.projectiles.push({
                kind: 'boomerang',
                team: u.team,
                owner: u,
                isEvolved: Boolean(u.isEvolved),
                x: u.gx,
                y: u.gy,
                sx: u.gx,
                sy: u.gy,
                tx: u.gx + Math.cos(ang) * throwDist,
                ty: u.gy + Math.sin(ang) * throwDist,
                speed: 13.5,
                dmg: u.def.dmg,
                returning: false,
                outHits: new Set(),
                returnHits: new Set(),
                spin: 0
            });
            return;
        }

        // Bowler Rolling 3D Spiked Boulder!
        if (u.def.id === 'bowler') {
            sfx.playRangedShot('boulder', u.gx);
            const ang = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            this.boulders.push({
                team: u.team,
                gx: u.gx + Math.cos(ang) * 0.5,
                gy: u.gy + Math.sin(ang) * 0.5,
                vx: Math.cos(ang),
                vy: Math.sin(ang),
                speed: 7.2,
                distLeft: 6.2,
                dmg: u.def.dmg,
                hitIds: new Set(),
                spin: 0
            });
            return;
        }

        // Magic Archer Piercing Magic Arrow (shoots straight 11 tiles!)
        if (u.def.id === 'magicarcher') {
            sfx.playRangedShot('pierce_arrow', u.gx);
            const ang = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            this.projectiles.push({
                kind: 'pierce_arrow',
                team: u.team,
                x: u.gx,
                y: u.gy,
                vx: Math.cos(ang),
                vy: Math.sin(ang),
                angle: ang,
                speed: 23,
                distLeft: u.def.pierceRange || 11.0,
                dmg: u.def.dmg,
                hitIds: new Set()
            });
            return;
        }

        // Firecracker Rocket + Recoil Pushback!
        if (u.def.id === 'firecracker') {
            sfx.playRangedShot('firecracker', u.gx);
            const ang = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            // Push Firecracker backwards away from her shot (authentic Clash Royale recoil!)
            const recoilDist = 0.85;
            const nx = u.gx - Math.cos(ang) * recoilDist;
            const ny = u.gy - Math.sin(ang) * recoilDist;
            if (ny < RIVER_Y - 1.05 || ny > RIVER_Y + 1.05 || Math.abs(nx - BRIDGE_LEFT_X) <= 1.2 || Math.abs(nx - BRIDGE_RIGHT_X) <= 1.2) {
                u.gx = Math.max(0.7, Math.min(GRID_W - 0.7, nx));
                u.gy = Math.max(0.7, Math.min(GRID_H - 0.7, ny));
            }
            this.projectiles.push({
                kind: 'shot',
                style: 'firecracker',
                team: u.team,
                isEvolved: Boolean(u.isEvolved),
                level: u.level || 11,
                x: u.gx,
                y: u.gy,
                sx: u.gx,
                sy: u.gy,
                targetUnit: target,
                tx: target.gx,
                ty: target.gy,
                fireAng: ang,
                speed: 18.0,
                dmg: u.def.dmg,
                sparkDmg: u.def.sparkDmg || Math.round(u.def.dmg * 0.5),
                splash: u.def.splash || 0.85,
                color: u.isEvolved ? '#e879f9' : '#fb7185'
            });
            return;
        }

        // Hunter 10-Pellet Non-Piercing Shotgun Spread (massive point-blank burst when all 10 hit!)
        if (u.def.id === 'hunter') {
            sfx.playRangedShot('shotgun', u.gx);
            const baseAng = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            this.effects.push({
                type: 'explosion',
                gx: u.gx + Math.cos(baseAng) * 0.45,
                gy: u.gy + Math.sin(baseAng) * 0.45,
                radius: 0.15,
                maxRadius: 0.85,
                alpha: 0.95,
                color: '#fef08a'
            });
            const pellets = u.def.pellets || 10;
            for (let pIdx = 0; pIdx < pellets; pIdx++) {
                const spreadOffset = ((pIdx / (pellets - 1)) - 0.5) * 0.88;
                const ang = baseAng + spreadOffset;
                this.projectiles.push({
                    kind: 'hunter_pellet',
                    team: u.team,
                    x: u.gx + Math.cos(baseAng) * 0.25,
                    y: u.gy + Math.sin(baseAng) * 0.25,
                    vx: Math.cos(ang),
                    vy: Math.sin(ang),
                    angle: ang,
                    speed: 20.0,
                    distLeft: u.def.range + 0.7,
                    dmg: u.def.dmg,
                    color: '#fbbf24'
                });
            }
            return;
        }

        // Spirit Kamikaze Leap (Fire Spirit explosion, Ice Spirit 1.2s Freeze Nova, Heal Spirit +400 HP Golden Heal Ring!)
        if (u.def.suicideSplash) {
            const rad = u.def.suicideSplash;
            const ex = target.gx;
            const ey = target.gy;
            const isIce = Boolean(u.def.freezeOnSuicide);
            const isHeal = Boolean(u.def.healOnSuicide);
            sfx.playSpellImpact(isIce ? 'frost_nova' : (isHeal ? 'rage' : 'fireball'), ex);
            this.effects.push({
                type: 'explosion',
                gx: ex,
                gy: ey,
                radius: 0.25,
                maxRadius: rad,
                alpha: 1,
                color: isIce ? '#7dd3fc' : (isHeal ? '#fde047' : '#f97316')
            });
            this.effects.push({
                type: 'ring',
                gx: ex,
                gy: ey,
                radius: 0.2,
                maxRadius: isHeal ? (u.def.healRadius || 3.5) : rad * 1.15,
                alpha: 0.95,
                color: isIce ? '#e0f2fe' : (isHeal ? '#facc15' : '#fef08a')
            });
            for (const enemy of this.units) {
                if (enemy.team !== u.team && enemy.hp > 0 && Math.hypot(enemy.gx - ex, enemy.gy - ey) <= rad + enemy.def.radius) {
                    this.damageEntity(enemy, u.def.dmg);
                    if (isIce && enemy.hp > 0) {
                        enemy.freezeTimer = Math.max(enemy.freezeTimer || 0, u.def.freezeOnSuicide);
                        enemy.isCharged = false;
                        enemy.chargeDist = 0;
                        enemy.isDashing = false;
                        enemy.beamTime = 0;
                        enemy.lockedTarget = null;
                        if (enemy.def && enemy.def.id === 'sparky') enemy.cooldown = enemy.def.hitSpeed;
                    }
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== u.team && Math.hypot(t.gx - ex, t.gy - ey) <= rad + t.radius) {
                    this.damageEntity(t, u.def.dmg);
                    if (isIce && !t.destroyed) {
                        t.freezeTimer = Math.max(t.freezeTimer || 0, u.def.freezeOnSuicide);
                        t.lockedTarget = null;
                    }
                }
            }
            if (isHeal) {
                const healRad = u.def.healRadius || 3.5;
                const healAmt = Math.round(u.def.healOnSuicide * this.getStatMultiplier(u.level || 1));
                let healedAny = false;
                for (const ally of this.units) {
                    if (ally !== u && ally.team === u.team && ally.hp > 0 && ally.def.type !== 'building' && Math.hypot(ally.gx - ex, ally.gy - ey) <= healRad + ally.def.radius) {
                        const prevHp = ally.hp;
                        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                        if (ally.hp > prevHp) healedAny = true;
                    }
                }
                if (healedAny) {
                    this.spawnFloatingText(ex, ey - 0.5, `+${healAmt} HP`, '#fde047');
                }
            }
            if (u.isEvolved && u.def.id === 'icespirit') {
                const evoIce = getEvoDef('icespirit') || {};
                const blasts = evoIce.blasts || 3;
                const interval = evoIce.blastInterval || 1.0;
                const bRad = evoIce.blastRadius || 2.0;
                const bFreeze = evoIce.blastFreeze || 1.0;
                if (!Array.isArray(this.evoIceBlasts)) this.evoIceBlasts = [];
                for (let b = 1; b < blasts; b++) {
                    this.evoIceBlasts.push({
                        team: u.team,
                        gx: ex,
                        gy: ey,
                        attachTarget: target,
                        timer: interval * b,
                        radius: bRad,
                        dmg: u.def.dmg,
                        freezeDuration: bFreeze
                    });
                }
            }
            if (u.isEvolved && u.def.id === 'wallbreakers' && !u._evoWbRunnerSpawned) {
                u._evoWbRunnerSpawned = true;
                this.spawnUnit(u.team, EVO_WB_RUNNER_DEF, u.gx, u.gy, u.level || 1, { isEvolved: true });
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: 0.25,
                    maxRadius: 2.0,
                    alpha: 1,
                    color: '#e879f9'
                });
            }
            u.hp = 0;
            return;
        }

        // Electro Spirit Kamikaze 9-Target Chain Lightning Leap (chains across up to 9 enemies, 0.5s stun & reset!)
        if (u.def.suicideChainTargets) {
            sfx.playZap(target.gx);
            const maxHops = u.def.suicideChainTargets || 9;
            const chainRange = u.def.suicideChainRange || 4.0;
            const hitSet = new Set();
            let cur = target;
            let prevX = u.gx;
            let prevY = u.gy - 0.3;

            for (let hop = 0; hop < maxHops && cur; hop++) {
                const key = cur.uid || cur.id;
                if (hitSet.has(key)) break;
                hitSet.add(key);

                this.effects.push({
                    type: 'chain_bolt',
                    sx: prevX,
                    sy: prevY,
                    tx: cur.gx,
                    ty: cur.gy,
                    alpha: 1,
                    color: '#38bdf8'
                });
                this.effects.push({
                    type: 'ring',
                    gx: cur.gx,
                    gy: cur.gy,
                    radius: 0.15,
                    maxRadius: 0.9,
                    alpha: 0.9,
                    color: '#7dd3fc'
                });
                this.damageEntity(cur, u.def.dmg);
                if (cur.kind === 'princess' || cur.kind === 'king') {
                    cur.cooldown = Math.max(cur.cooldown, 0.5);
                    cur.lockedTarget = null;
                } else {
                    cur.stunTimer = Math.max(cur.stunTimer || 0, u.def.stunOnHit || 0.5);
                    cur.cooldown = Math.max(cur.cooldown, 0.5);
                    cur.lockedTarget = null;
                    cur.beamTime = 0;
                    cur.isCharged = false;
                    cur.chargeDist = 0;
                    if (cur.def && cur.def.id === 'sparky') cur.cooldown = cur.def.hitSpeed;
                }

                prevX = cur.gx;
                prevY = cur.gy;
                let nextTarget = null;
                let bestD = chainRange;
                for (const cand of this.units) {
                    if (cand.team === u.team || cand.hp <= 0 || cand.isHidden) continue;
                    if (hitSet.has(cand.uid)) continue;
                    const d = Math.hypot(cand.gx - prevX, cand.gy - prevY);
                    if (d <= bestD) { bestD = d; nextTarget = cand; }
                }
                for (const t of this.towers) {
                    if (t.destroyed || t.team === u.team || hitSet.has(t.id)) continue;
                    const d = Math.hypot(t.gx - prevX, t.gy - prevY);
                    if (d <= bestD) { bestD = d; nextTarget = t; }
                }
                cur = nextTarget;
            }
            u.hp = 0;
            return;
        }

        // Electro Dragon 3-Target Chain Lightning (jumps across up to 3 nearby enemies, stunning & resetting each!)
        if (u.def.id === 'electrodragon') {
            sfx.playZap(u.gx);
            const isEvoEdrag = Boolean(u.isEvolved && u.def.id === 'electrodragon');
            const evoEdrag = isEvoEdrag ? (getEvoDef('electrodragon') || {}) : null;
            const maxHops = isEvoEdrag ? (evoEdrag.maxChainHops || 6) : (u.def.chainTargets || 3);
            const chainRange = isEvoEdrag ? (evoEdrag.chainRange || 4.2) : (u.def.chainRange || 3.8);
            const hitSet = new Set();
            const chain = [];
            let cur = target;
            let lastKey = null;
            let prevX = u.gx;
            let prevY = u.gy - 0.5;

            for (let hop = 0; hop < maxHops && cur; hop++) {
                const key = cur.uid || cur.id;
                if (!isEvoEdrag && hitSet.has(key)) break;
                hitSet.add(key);
                chain.push({ fromX: prevX, fromY: prevY, target: cur });
                prevX = cur.gx;
                prevY = cur.gy;
                lastKey = key;

                // Find next closest enemy unit or tower within chainRange
                // Evo Electro Dragon can bounce back & forth between any target other than immediately previous!
                let nextTarget = null;
                let bestD = chainRange;
                for (const other of this.units) {
                    const okKey = isEvoEdrag ? (other.uid !== lastKey) : !hitSet.has(other.uid);
                    if (other.team !== u.team && other.hp > 0 && !other.isHidden && okKey) {
                        const d = Math.hypot(other.gx - prevX, other.gy - prevY);
                        if (d <= bestD) {
                            bestD = d;
                            nextTarget = other;
                        }
                    }
                }
                for (const t of this.towers) {
                    const okKey = isEvoEdrag ? (t.id !== lastKey) : !hitSet.has(t.id);
                    if (!t.destroyed && t.team !== u.team && okKey) {
                        const d = Math.hypot(t.gx - prevX, t.gy - prevY);
                        if (d <= bestD) {
                            bestD = d;
                            nextTarget = t;
                        }
                    }
                }
                cur = nextTarget;
            }

            for (const seg of chain) {
                const tgt = seg.target;
                this.effects.push({
                    type: 'chain_bolt',
                    sx: seg.fromX,
                    sy: seg.fromY,
                    tx: tgt.gx,
                    ty: tgt.gy,
                    alpha: 1,
                    color: isEvoEdrag ? '#e879f9' : '#38bdf8'
                });
                this.effects.push({
                    type: 'ring',
                    gx: tgt.gx,
                    gy: tgt.gy,
                    radius: 0.1,
                    maxRadius: 0.75,
                    alpha: 0.9,
                    color: isEvoEdrag ? '#f0abfc' : '#7dd3fc'
                });
                this.damageEntity(tgt, u.def.dmg);
                if (tgt.kind === 'princess' || tgt.kind === 'king') {
                    tgt.cooldown = Math.max(tgt.cooldown, 0.5);
                    tgt.lockedTarget = null;
                } else {
                    tgt.stunTimer = Math.max(tgt.stunTimer || 0, u.def.stunOnHit || 0.5);
                    tgt.lockedTarget = null;
                    tgt.isCharged = false;
                    tgt.chargeDist = 0;
                    if (tgt.def && tgt.def.id === 'sparky') {
                        tgt.cooldown = tgt.def.hitSpeed;
                    }
                }
            }
            return;
        }

        if (u.def.range > 1.8) {
            const angToTarget = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            if (u.def.id === 'musketeer') {
                this.effects.push({
                    type: 'explosion',
                    gx: u.gx + Math.cos(angToTarget) * 0.55,
                    gy: u.gy + Math.sin(angToTarget) * 0.55,
                    radius: 0.12,
                    maxRadius: 0.6,
                    alpha: 0.95,
                    color: '#fef08a'
                });
            }
            const styleMap = {
                sparky: 'sparky',
                ewiz: 'lightning',
                tesla: 'lightning',
                princess: 'princess',
                archers: 'arrow',
                xbow: 'xbow_bolt',
                icewizard: 'iceshard',
                mortar: 'mortar_shell',
                speargoblins: 'spear',
                wizard: 'fireorb',
                babydragon: 'fireorb',
                witch: 'magicorb',
                musketeer: 'bullet',
                dartgoblin: 'dart',
                royalgiant: 'cannonball',
                bombtower: 'bomb',
                bomber: 'bomb'
            };
            const projStyle = styleMap[u.def.id] || 'orb';
            sfx.playRangedShot(u.def.id === 'cannon' || u.def.id === 'royalgiant' ? 'cannon' : (projStyle === 'orb' || projStyle === 'dart' || projStyle === 'bomb' ? sfx.getAttackSoundStyle(u.def.id) : projStyle), u.gx);

            // Authentic Electro Wizard Split-Attack: 2 hands of 50% dmg each (100% total on 1 target, 50% each on 2 targets!)
            let secondTarget = null;
            if (u.def.id === 'ewiz') {
                let secondDist = u.def.range + 0.5;
                for (const other of this.units) {
                    if (other !== target && other.team !== u.team && other.hp > 0 && !other.isHidden) {
                        const d2 = Math.hypot(other.gx - u.gx, other.gy - u.gy) - other.def.radius;
                        if (d2 <= secondDist) {
                            secondDist = d2;
                            secondTarget = other;
                        }
                    }
                }
            }
            const isEvoPowerArcher = Boolean(
                u.isEvolved && u.def.id === 'archers' &&
                Math.hypot(target.gx - u.gx, target.gy - u.gy) >= ((getEvoDef('archers') && getEvoDef('archers').powerMinRange) || 4.0)
            );
            const isEvoSniperShot = Boolean(u.isEvolved && u.def.id === 'musketeer' && (u.sniperAmmo || 0) > 0);
            if (isEvoSniperShot) {
                u.sniperAmmo -= 1;
                this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.15, maxRadius: 1.1, alpha: 0.95, color: '#e879f9' });
            }
            const isEvoBomber = Boolean(u.isEvolved && u.def.id === 'bomber');
            const evoBomberDef = isEvoBomber ? (getEvoDef('bomber') || {}) : null;
            const archerMult = isEvoPowerArcher ? ((getEvoDef('archers') && getEvoDef('archers').powerDmgMult) || 1.5) : 1.0;
            const sniperMult = isEvoSniperShot ? ((getEvoDef('musketeer') && getEvoDef('musketeer').sniperDmgMult) || 1.8) : 1.0;
            const primaryDmg = (u.def.id === 'ewiz' && secondTarget)
                ? Math.round(u.def.dmg * 0.5)
                : Math.round(u.def.dmg * archerMult * sniperMult);

            // Evo Royal Giant Recoil Shockwave: every cannon shot blasts & knocks back nearby ground troops!
            if (u.isEvolved && u.def.id === 'royalgiant') {
                const evoRg = getEvoDef('royalgiant') || {};
                const rgMult = this.getStatMultiplier(u.level || 1);
                const rRad = evoRg.recoilRadius || 3.2;
                const rDmg = Math.round((evoRg.recoilDmg || 120) * rgMult);
                const rKb = evoRg.recoilKnockback || 1.5;
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: 0.35,
                    maxRadius: rRad,
                    alpha: 0.98,
                    color: '#e879f9'
                });
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: 0.25,
                    maxRadius: rRad * 0.78,
                    alpha: 0.9,
                    color: '#facc15'
                });
                for (const enemy of this.units) {
                    if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying) {
                        const ed = Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy);
                        if (ed <= rRad + enemy.def.radius) {
                            this.damageEntity(enemy, rDmg, u);
                            if (enemy.hp > 0 && enemy.def.type !== 'building' && (enemy.def.mass || 2) < 8) {
                                const ang = ed > 0.05 ? Math.atan2(enemy.gy - u.gy, enemy.gx - u.gx) : angToTarget;
                                enemy.gx = Math.max(0.8, Math.min(GRID_W - 0.8, enemy.gx + Math.cos(ang) * rKb));
                                enemy.gy = Math.max(0.8, Math.min(GRID_H - 0.8, enemy.gy + Math.sin(ang) * rKb));
                            }
                        }
                    }
                }
            }

            // Evo Princess: 1st shot and every 3rd shot afterward fires Ice Arrows (slow + 3.0s Frost Zone)!
            let isEvoFrostArrow = false;
            if (u.isEvolved && u.def.id === 'princess') {
                u.evoPrincessShotCount = (u.evoPrincessShotCount || 0) + 1;
                const fEvery = (getEvoDef('princess') && getEvoDef('princess').frostEvery) || 3;
                if ((u.evoPrincessShotCount - 1) % fEvery === 0) {
                    isEvoFrostArrow = true;
                }
            }
            // Evo X-Bow: every 6th bolt is a heavy Amethyst Bolt (3x damage + 1.6-tile splash)!
            let isEvoXbowPower = false;
            let shotDmg = primaryDmg;
            let shotSplash = u.def.splash || 0;
            if (u.isEvolved && u.def.id === 'xbow') {
                const evoXb = getEvoDef('xbow') || {};
                u.evoXbowShotCount = (u.evoXbowShotCount || 0) + 1;
                if (u.evoXbowShotCount % (evoXb.powerShotEvery || 6) === 0) {
                    isEvoXbowPower = true;
                    shotDmg = Math.round(primaryDmg * (evoXb.powerShotMult || 3.0));
                    shotSplash = evoXb.powerSplash || 1.6;
                }
            }

            this.projectiles.push({
                kind: 'shot',
                style: projStyle,
                team: u.team,
                sourceUnit: u,
                isEvolved: Boolean(u.isEvolved),
                isEvoPowerShot: isEvoPowerArcher || isEvoXbowPower,
                isEvoFrostArrow,
                level: u.level || 1,
                x: u.gx,
                y: u.gy,
                sx: u.gx,
                sy: u.gy,
                targetUnit: (u.def.id === 'mortar' || isEvoBomber) ? null : target,
                tx: target.gx,
                ty: target.gy,
                fireAng: angToTarget,
                bouncesLeft: isEvoBomber ? (evoBomberDef.bounces || 2) : 0,
                bounceDist: isEvoBomber ? (evoBomberDef.bounceDist || 2.5) : 0,
                speed: u.def.id === 'xbow' || u.def.id === 'dartgoblin' ? 22 : (u.def.id === 'mortar' || u.def.id === 'bombtower' ? 10.5 : (u.def.id === 'sparky' ? 18 : (isEvoPowerArcher ? 19 : 14))),
                dmg: shotDmg,
                splash: shotSplash,
                stunOnHit: u.def.stunOnHit || 0,
                slowOnHit: isEvoFrostArrow ? 2.5 : (u.def.slowOnHit || 0),
                curseOnHit: u.def.curseDuration || 0,
                color: (isEvoPowerArcher || isEvoBomber || isEvoXbowPower || isEvoFrostArrow || (u.isEvolved && u.def.id === 'babydragon')) ? '#e879f9' : (u.def.projColor || '#fff')
            });

            // Evo Baby Dragon: Tailwind Gust speeds up nearby allies (+35%) and slows nearby enemies (-25%) for 2.5s!
            if (u.isEvolved && u.def.id === 'babydragon') {
                const evoBd = getEvoDef('babydragon') || {};
                const wRad = evoBd.windRadius || 4.5;
                const wDur = evoBd.windDuration || 2.5;
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: 0.4,
                    maxRadius: wRad,
                    alpha: 0.85,
                    color: '#c084fc'
                });
                for (const other of this.units) {
                    if (other.hp <= 0 || other.def.type === 'building') continue;
                    if (Math.hypot(other.gx - u.gx, other.gy - u.gy) <= wRad) {
                        if (other.team === u.team) {
                            other.evoTailwindAllyTimer = Math.max(other.evoTailwindAllyTimer || 0, wDur);
                        } else {
                            other.evoTailwindEnemyTimer = Math.max(other.evoTailwindEnemyTimer || 0, wDur);
                        }
                    }
                }
            }

            if (secondTarget) {
                this.projectiles.push({
                    kind: 'shot',
                    style: 'lightning',
                    team: u.team,
                    sourceUnit: u,
                    level: u.level || 1,
                    x: u.gx,
                    y: u.gy,
                    sx: u.gx,
                    sy: u.gy,
                    targetUnit: secondTarget,
                    tx: secondTarget.gx,
                    ty: secondTarget.gy,
                    speed: 18,
                    dmg: primaryDmg,
                    splash: 0,
                    stunOnHit: u.def.stunOnHit || 0,
                    slowOnHit: 0,
                    color: u.isEvolved ? '#e879f9' : '#38bdf8'
                });
            }

            // Evo Electro Wizard: Chain Lightning jumps to a 3rd enemy within 3.5 tiles + 0.6s stun!
            if (u.isEvolved && u.def.id === 'ewiz') {
                const evoEw = getEvoDef('ewiz') || {};
                const cRange = evoEw.chainRange || 3.5;
                const cStun = evoEw.chainStun || 0.6;
                const anchor = secondTarget || target;
                let thirdTarget = null;
                let bestD3 = cRange;
                for (const other of this.units) {
                    if (other !== target && other !== secondTarget && other.team !== u.team && other.hp > 0 && !other.isHidden) {
                        const d3 = Math.hypot(other.gx - anchor.gx, other.gy - anchor.gy);
                        if (d3 <= bestD3) {
                            bestD3 = d3;
                            thirdTarget = other;
                        }
                    }
                }
                if (thirdTarget) {
                    this.damageEntity(thirdTarget, primaryDmg, u);
                    thirdTarget.stunTimer = Math.max(thirdTarget.stunTimer || 0, cStun);
                    this.effects.push({
                        type: 'lightning',
                        x1: anchor.gx,
                        y1: anchor.gy,
                        x2: thirdTarget.gx,
                        y2: thirdTarget.gy,
                        alpha: 1,
                        color: '#e879f9'
                    });
                }
            }
        } else if (u.def.meleeSplashRadius) {
            const wasHiddenAmbush = Boolean(u.def.stealthWhenIdle && u.isHidden);
            if (u.def.stealthWhenIdle) {
                u.isHidden = false;
                u.stealthDelay = 1.8;
            }
            // Evo Royal Ghost: breaking invisibility summons 2 spectral Ghost Souldiers!
            if (wasHiddenAmbush && u.isEvolved && u.def.id === 'royalghost') {
                const evoRg = getEvoDef('royalghost') || {};
                const sCount = evoRg.souldierCount || 2;
                for (let s = 0; s < sCount; s++) {
                    const ox = (s === 0 ? -0.65 : 0.65);
                    const sx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + ox));
                    const souldier = this.spawnUnit(u.team, EVO_SOULDIER_DEF, sx, u.gy, u.level || 1, { isEvolved: true });
                    if (souldier) souldier.deployTimer = 0.15;
                }
                this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.25, maxRadius: 1.9, alpha: 0.95, color: '#c084fc' });
            }
            const isChargeHit = Boolean(u.def.canCharge && u.isCharged);
            const splashDmg = isChargeHit ? Math.round(u.def.dmg * 2) : u.def.dmg;
            if (isChargeHit) {
                u.isCharged = false;
                u.chargeDist = 0;
            }
            sfx.playMeleeHit(isChargeHit ? 'lance' : sfx.getAttackSoundStyle(u.def.id), u.gx);
            this.effects.push({
                type: 'ring',
                gx: u.gx,
                gy: u.gy,
                radius: 0.3,
                maxRadius: u.def.meleeSplashRadius * (isChargeHit ? 1.25 : 1.0),
                alpha: 0.95,
                color: u.isEvolved ? '#e879f9' : (u.def.id === 'royalghost' ? '#2dd4bf' : (isChargeHit ? '#facc15' : '#fb923c'))
            });
            for (const enemy of this.units) {
                if (enemy.team !== u.team && !enemy.def.flying && Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= u.def.meleeSplashRadius + enemy.def.radius) {
                    this.damageEntity(enemy, splashDmg, u);
                }
            }
            for (const t of this.towers) {
                if (!t.destroyed && t.team !== u.team && Math.hypot(t.gx - u.gx, t.gy - u.gy) <= u.def.meleeSplashRadius + t.radius) {
                    this.damageEntity(t, splashDmg, u);
                }
            }

            // Evo Valkyrie: Tornado Spin — pulls ALL enemy ground AND air troops within 4.2 tiles inward + deals Tornado damage!
            if (u.isEvolved && u.def.id === 'valkyrie') {
                const evoValk = getEvoDef('valkyrie');
                const tRad = (evoValk && evoValk.tornadoRadius) || 4.2;
                const tDmg = Math.round(((evoValk && evoValk.tornadoDmg) || 88) * this.getStatMultiplier(u.level || 11));
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: tRad,
                    maxRadius: 0.7,
                    alpha: 0.92,
                    color: '#c026d3'
                });
                for (const enemy of this.units) {
                    if (enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && enemy.def.type !== 'building') {
                        const dx = u.gx - enemy.gx;
                        const dy = u.gy - enemy.gy;
                        const d = Math.hypot(dx, dy);
                        if (d <= tRad + enemy.def.radius) {
                            if (d > 0.85) {
                                const pullStep = Math.min(1.35, d - 0.75);
                                enemy.gx = Math.max(0.8, Math.min(GRID_W - 0.8, enemy.gx + (dx / d) * pullStep));
                                enemy.gy = Math.max(0.8, Math.min(GRID_H - 0.8, enemy.gy + (dy / d) * pullStep));
                            }
                            this.damageEntity(enemy, tDmg, u);
                        }
                    }
                }
            }

            // Evo Mega Knight: Uppercut — launches even heavy enemy ground troops 3.5 tiles back toward their King Tower!
            if (u.isEvolved && u.def.id === 'megaknight' && target && target.def && target.def.type !== 'building' && !target.def.flying && target.hp > 0) {
                const evoMk = getEvoDef('megaknight');
                const kbDist = (evoMk && evoMk.uppercutKnockback) || 3.5;
                const kbStun = (evoMk && evoMk.uppercutStun) || 0.45;
                const pushDir = u.team === 'player' ? -1 : 1;
                target.gy = Math.max(1.2, Math.min(GRID_H - 1.2, target.gy + pushDir * kbDist));
                target.stunTimer = Math.max(target.stunTimer || 0, kbStun);
                target.lockedTarget = null;
                target.isCharged = false;
                target.chargeDist = 0;
                target.beamTime = 0;
                this.effects.push({
                    type: 'ring',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.25,
                    maxRadius: 1.8,
                    alpha: 1,
                    color: '#e879f9'
                });
            }
        } else {
            const isDashHit = u.def.canDash && u.isDashing;
            const isChargeHit = Boolean(u.def.canCharge && u.isCharged);
            sfx.playMeleeHit(isDashHit ? 'dash' : (isChargeHit ? 'lance' : sfx.getAttackSoundStyle(u.def.id)), u.gx);
            const isCrownTower = target.kind === 'princess' || target.kind === 'king';
            const baseMeleeDmg = (isCrownTower && u.def.towerDmg) ? u.def.towerDmg : u.def.dmg;
            const dmgToDeal = isDashHit ? (u.def.dashDmg || baseMeleeDmg * 2) : (isChargeHit ? Math.round(baseMeleeDmg * 2) : baseMeleeDmg);
            u.isDashing = false;
            u.isCharged = false;
            u.chargeDist = 0;
            let finalMeleeDmg = dmgToDeal;
            if (u.def.comboKnockback) {
                u.monkComboCount = ((u.monkComboCount || 0) + 1) % 3;
                if (u.monkComboCount === 0) {
                    // Authentic Monk 3rd Super Palm Strike: 2.5x damage + heavy 1.8-tile knockback to ANY ground unit!
                    finalMeleeDmg = Math.round(dmgToDeal * 2.5);
                    if (target.def && target.def.type !== 'building') {
                        const kDir = u.team === 'player' ? -1 : 1;
                        target.gy = Math.max(1.2, Math.min(GRID_H - 1.2, target.gy + kDir * 1.8));
                        target.lockedTarget = null;
                    }
                    this.effects.push({
                        type: 'ring',
                        gx: target.gx,
                        gy: target.gy,
                        radius: 0.25,
                        maxRadius: 1.65,
                        alpha: 1,
                        color: '#facc15'
                    });
                }
            }
            // Evo Mini P.E.K.K.A: Pancake Power boosts damage by +10% per stack (up to 5 stacks)!
            if (u.isEvolved && u.def.id === 'minipekka') {
                const evoMp = getEvoDef('minipekka') || {};
                const stacks = u.evoPancakeStacks || 0;
                if (stacks > 0) {
                    finalMeleeDmg = Math.round(finalMeleeDmg * (1 + stacks * (evoMp.dmgStackPct || 0.1)));
                }
            }
            this.damageEntity(target, finalMeleeDmg, u);

            // Evo Mini P.E.K.K.A: heals +12% Max HP & gains +1 Pancake Power stack on every hit!
            if (u.isEvolved && u.def.id === 'minipekka' && u.hp > 0) {
                const evoMp = getEvoDef('minipekka') || {};
                const healAmt = Math.round(u.maxHp * (evoMp.healPct || 0.12));
                u.hp = Math.min(u.maxHp, u.hp + healAmt);
                u.evoPancakeStacks = Math.min(evoMp.maxStacks || 5, (u.evoPancakeStacks || 0) + 1);
                this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.18, maxRadius: 1.1, alpha: 0.9, color: '#e879f9' });
            }

            // Evo Royal Hogs: crashing down from flight unleashes a purple Belly-Flop Splash!
            if (u.evoFlyingHog) {
                this._triggerEvoRoyalHogCrash(u);
            }

            // Evo Hog Rider: every hammer strike unleashes a purple Lightning Shockwave (splash dmg + 0.4s stun)!
            if (u.isEvolved && u.def.id === 'hogrider') {
                const evoHr = getEvoDef('hogrider') || {};
                const sRad = evoHr.shockRadius || 2.2;
                const sDmg = Math.round((evoHr.shockDmg || 120) * this.getStatMultiplier(u.level || 1));
                const sStun = evoHr.shockStun || 0.4;
                sfx.playZap(u.gx);
                this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.25, maxRadius: sRad, alpha: 0.95, color: '#e879f9' });
                for (const enemy of this.units) {
                    if (enemy !== target && enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && Math.hypot(enemy.gx - u.gx, enemy.gy - u.gy) <= sRad + enemy.def.radius) {
                        this.damageEntity(enemy, sDmg, u);
                        enemy.stunTimer = Math.max(enemy.stunTimer || 0, sStun);
                    }
                }
            }

            // Evo Prince: Charged Lance Hit unleashes a 2.8-tile purple Shockwave blast with knockback!
            if (isChargeHit && u.isEvolved && u.def.id === 'prince') {
                const evoPr = getEvoDef('prince') || {};
                const cRad = evoPr.coneRadius || 2.8;
                this.effects.push({ type: 'explosion', gx: target.gx, gy: target.gy, radius: 0.3, maxRadius: cRad, alpha: 0.95, color: '#c026d3' });
                for (const enemy of this.units) {
                    if (enemy !== target && enemy.team !== u.team && enemy.hp > 0 && !enemy.isHidden && !enemy.def.flying) {
                        const ed = Math.hypot(enemy.gx - target.gx, enemy.gy - target.gy);
                        if (ed <= cRad + enemy.def.radius) {
                            this.damageEntity(enemy, finalMeleeDmg, u);
                            if (enemy.hp > 0 && enemy.def.type !== 'building' && (enemy.def.mass || 2) < 9) {
                                const pushDir = u.team === 'player' ? -1 : 1;
                                enemy.gy = Math.max(1.0, Math.min(GRID_H - 1.0, enemy.gy + pushDir * 1.4));
                            }
                        }
                    }
                }
            }

            // Evo Skeletons: Multiplying Skeletons — every melee hit clones a new Evo Skeleton (up to 8 per team)!
            if (u.isEvolved && u.def.id === 'skeletons') {
                const evoSk = getEvoDef('skeletons');
                const cap = (evoSk && evoSk.maxClones) || 8;
                const activeEvoSkels = this.units.filter(x => x.team === u.team && x.hp > 0 && x.isEvolved && x.def && x.def.id === 'skeletons').length;
                if (activeEvoSkels < cap) {
                    const skCard = CARD_DEFS.find(c => c.id === 'skeletons');
                    if (skCard) {
                        const ang = Math.random() * Math.PI * 2;
                        const cx = Math.max(0.8, Math.min(GRID_W - 0.8, u.gx + Math.cos(ang) * 0.6));
                        const cy = Math.max(0.8, Math.min(GRID_H - 0.8, u.gy + Math.sin(ang) * 0.6));
                        const clone = this.spawnUnit(u.team, skCard, cx, cy, u.level || 1, { isEvolved: true });
                        if (clone) clone.deployTimer = 0.25;
                        this.effects.push({
                            type: 'ring',
                            gx: cx,
                            gy: cy,
                            radius: 0.15,
                            maxRadius: 0.9,
                            alpha: 0.95,
                            color: '#e879f9'
                        });
                    }
                }
            }

            // Evo Barbarians Battle Rage: every melee hit enrages the Barbarian for 3.0s (+35% move & attack speed)!
            if (u.isEvolved && u.def.id === 'barbarians') {
                const evoBarb = getEvoDef('barbarians') || {};
                u.evoRageTimer = Math.max(u.evoRageTimer || 0, evoBarb.rageDuration || 3.0);
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: 0.15,
                    maxRadius: 1.05,
                    alpha: 0.9,
                    color: '#e879f9'
                });
            }

            // Evo Bats Life Leech: every bite heals & overheals up to 200% max HP!
            if (u.isEvolved && u.def.id === 'bats' && u.hp > 0) {
                const evoBat = getEvoDef('bats') || {};
                const batMult = this.getStatMultiplier(u.level || 1);
                const healAmt = Math.round((evoBat.healPerHit || 55) * batMult);
                const overCap = Math.round(u.maxHp * (evoBat.overhealCap || 2.0));
                u.hp = Math.min(overCap, u.hp + healAmt);
                this.effects.push({
                    type: 'ring',
                    gx: u.gx,
                    gy: u.gy,
                    radius: 0.1,
                    maxRadius: 0.75,
                    alpha: 0.85,
                    color: '#d946ef'
                });
            }
            const slashAng = Math.atan2(target.gy - u.gy, target.gx - u.gx);
            const slashCol = (u.def.id === 'pekka' || u.def.id === 'minipekka') ? '#38bdf8'
                : (u.def.id === 'prince' || isChargeHit ? '#facc15'
                : (u.def.id === 'lumberjack' ? '#f472b6'
                : (isDashHit ? '#e2e8f0' : '#ffffff')));
            this.effects.push({
                type: 'slash',
                gx: target.gx,
                gy: target.gy,
                angle: slashAng,
                radius: Math.max(0.55, u.def.radius * 1.45),
                alpha: 0.95,
                color: slashCol
            });
            this.effects.push({
                type: 'ring',
                gx: target.gx,
                gy: target.gy,
                radius: 0.1,
                maxRadius: isDashHit || isChargeHit ? 0.95 : 0.65,
                alpha: isDashHit ? 0.55 : 0.85,
                color: slashCol
            });
        }
    },

    damageEntity(target, amount, attacker = null) {
        if (!target || amount <= 0) return;

        // Tower damage handling
        if (target.kind === 'princess' || target.kind === 'king') {
            if (target.destroyed) return;
            target.hp -= amount;
            sfx.playTowerHit(target.gx);
            if (target.kind === 'king' && !target.active) {
                target.active = true;
                sfx.playKingActivate(target.team === 'player', target.gx);
            }
            if (target.hp <= 0) {
                target.hp = 0;
                this.destroyTower(target);
            }
            return;
        }

        // Unit / Building damage handling
        if (target.hp <= 0) return;
        if (target.def && target.def.isInvulnerableGhost) return; // Evo Lumberjack Ghost is invincible until Rage expires!
        if (target.gkDashActive || target.mmBurrowActive || target.isDashing) return; // Invulnerable mid-dash or underground!
        // Evo Electro Giant De-Leveling Pulse: weakened attackers deal -10% damage per stack (up to -30%)!
        if (attacker && attacker.evoWeakenStacks > 0 && amount > 0) {
            const wMult = Math.max(0.5, 1 - attacker.evoWeakenStacks * 0.1);
            amount = Math.max(1, Math.round(amount * wMult));
        }
        // Evo Minion Horde: brief 1.2s damage immunity triggered by first incoming hit!
        if (target.evoImmuneTimer > 0) return;
        if (target.evoMinionShieldReady && amount > 0) {
            target.evoMinionShieldReady = false;
            target.evoImmuneTimer = (getEvoDef('minionhorde') && getEvoDef('minionhorde').immuneDuration) || 1.2;
            this.effects.push({ type: 'ring', gx: target.gx, gy: target.gy, radius: 0.15, maxRadius: 0.9, alpha: 0.95, color: '#e879f9' });
            return;
        }
        if (target.monkReflectTimer > 0) {
            amount = Math.max(1, Math.round(amount * 0.2));
        }
        // Evo Knight Shielded Armor: -60% damage taken while moving!
        if (target.isEvolved && target.def && target.def.id === 'knight' && target.isMoving && target.deployTimer <= 0) {
            const moveDr = EVO_DEFS.knight?.moveDamageReduction ?? 0.6;
            amount = Math.max(1, Math.round(amount * (1 - moveDr)));
        }
        target.hitFlash = 0.12;

        // Electro Giant Zap-Reflect Pack: stuns & zaps nearby attackers when hit!
        if (target.def && target.def.reflectZapDmg > 0 && attacker && attacker.hp > 0 && attacker.team !== target.team && attacker !== target) {
            const rRad = target.def.reflectRadius || 2.8;
            if (Math.hypot(attacker.gx - target.gx, attacker.gy - target.gy) <= rRad + (attacker.def ? attacker.def.radius : 0.5)) {
                sfx.playZap(target.gx);
                this.effects.push({
                    type: 'lightning',
                    x1: target.gx,
                    y1: target.gy,
                    x2: attacker.gx,
                    y2: attacker.gy,
                    alpha: 1,
                    color: '#38bdf8'
                });
                attacker.stunTimer = Math.max(attacker.stunTimer || 0, 0.5);
                this.damageEntity(attacker, target.def.reflectZapDmg, null);
            }
        }

        // Guards, Dark Prince & Evo Wizard Fiery Shield absorb excess hit damage completely (like real Clash Royale!)
        if (target.shieldHp && target.shieldHp > 0) {
            target.shieldHp -= amount;
            if (target.shieldHp <= 0) {
                target.shieldHp = 0;
                sfx.playShieldBreak(target.gx);
                this.effects.push({
                    type: 'ring',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.15,
                    maxRadius: 0.8,
                    alpha: 0.9,
                    color: target.hasEvoFireShield ? '#f0abfc' : '#e2e8f0'
                });
                // Evo Wizard Fiery Shield Break: fiery purple blast + massive knockback!
                if (target.hasEvoFireShield) {
                    target.hasEvoFireShield = false;
                    const evoW = EVO_DEFS.wizard || {};
                    const mult = this.getStatMultiplier(target.level || 1);
                    const blastDmg = Math.round((evoW.shieldBlastDmg || 245) * mult);
                    const blastRad = evoW.shieldBlastRadius || 3.0;
                    const kbDist = evoW.shieldBlastKnockback || 2.4;
                    sfx.playSpellImpact('fireball', target.gx);
                    this.effects.push({
                        type: 'explosion',
                        gx: target.gx,
                        gy: target.gy,
                        radius: 0.35,
                        maxRadius: blastRad,
                        alpha: 0.98,
                        color: '#c026d3'
                    });
                    this.effects.push({
                        type: 'ring',
                        gx: target.gx,
                        gy: target.gy,
                        radius: 0.25,
                        maxRadius: blastRad,
                        alpha: 0.95,
                        color: '#fb923c'
                    });
                    this.spawnFloatingText(target.gx, target.gy - 0.7, '🔥 FEUERSCHILD!', '#f0abfc');
                    for (const other of this.units) {
                        if (other.team !== target.team && other.hp > 0) {
                            const dist = Math.hypot(other.gx - target.gx, other.gy - target.gy);
                            if (dist <= blastRad + (other.def ? other.def.radius : 0.5)) {
                                this.damageEntity(other, blastDmg, target);
                                if (other.hp > 0 && other.def && other.def.type !== 'building') {
                                    const ang = dist > 0.05
                                        ? Math.atan2(other.gy - target.gy, other.gx - target.gx)
                                        : (target.team === 'player' ? -Math.PI / 2 : Math.PI / 2);
                                    other.gx = Math.max(0.6, Math.min(GRID_W - 0.6, other.gx + Math.cos(ang) * kbDist));
                                    other.gy = Math.max(0.6, Math.min(GRID_H - 0.6, other.gy + Math.sin(ang) * kbDist));
                                    other.stunTimer = Math.max(other.stunTimer || 0, 0.25);
                                }
                            }
                        }
                    }
                    for (const tw of this.towers) {
                        if (tw.team !== target.team && !tw.destroyed && Math.hypot(tw.gx - target.gx, tw.gy - target.gy) <= blastRad + tw.radius) {
                            this.damageEntity(tw, Math.round(blastDmg * 0.4), target);
                        }
                    }
                }
            }
            return;
        }

        // Evo Royal Hogs: taking damage while airborne crashes them down with a purple Belly-Flop Splash!
        if (target.evoFlyingHog && amount > 0) {
            this._triggerEvoRoyalHogCrash(target);
        }

        target.hp -= amount;
        if (target.hp <= 0) {
            // Evo Skeleton Army: while friendly General Gerry is alive, fallen Evo Skarmy skeletons rise as INVISIBLE invincible Ghost Skeletons until Gerry dies!
            if (target.isEvolved && target.def && target.def.id === 'skarmy' && !target.isEvoGhostSkeleton) {
                const gerryAlive = this.units.some(g => g.team === target.team && g.hp > 0 && g.def && g.def.isSkarmyGeneral);
                if (gerryAlive) {
                    target.isEvoGhostSkeleton = true;
                    target.isHidden = true;
                    target.def.isInvulnerableGhost = true;
                    target.hp = 99999;
                    target.maxHp = 99999;
                    target.lifetime = null;
                    target.maxLifetime = null;
                    this.effects.push({ type: 'ring', gx: target.gx, gy: target.gy, radius: 0.15, maxRadius: 0.9, alpha: 0.95, color: '#c084fc' });
                    return;
                }
            }
            target.hp = 0;
            sfx.playUnitDeath(target.def ? target.def.id : '', target.gx);

            // Evo Skeleton Army: when General Gerry dies, ALL friendly Ghost Skeletons vanish immediately!
            if (target.def && target.def.isSkarmyGeneral) {
                for (const u of this.units) {
                    if (u.team === target.team && u.isEvoGhostSkeleton && u.hp > 0) {
                        u.hp = 0;
                        u.isHidden = false;
                        this.effects.push({ type: 'ring', gx: u.gx, gy: u.gy, radius: 0.15, maxRadius: 0.95, alpha: 0.9, color: '#e879f9' });
                    }
                }
            }

            // Evo Tesla Death Pulse: fires a final 6.0-tile Electric Shockwave Pulse when destroyed!
            if (target.isEvolved && target.def && target.def.id === 'tesla') {
                this._triggerEvoTeslaPulse(target);
            }

            // Evo Goblin Cage Death: release trapped enemy if cage breaks
            if (target.evoTrappedUnit) {
                target.evoTrappedUnit.evoTrappedBy = null;
                target.evoTrappedUnit = null;
            }

            // Evo Witch Soul-Heal: whenever any friendly Skeleton dies, every friendly Evo Witch heals & overheals (up to 130% HP)!
            if (target.def && (target.def.id === 'skeletons' || target.def.id === 'skarmy' || target.def.id === 'skeleton_token')) {
                const evoW = getEvoDef('witch') || {};
                for (const w of this.units) {
                    if (w.hp > 0 && w.team === target.team && w.isEvolved && w.def && w.def.id === 'witch') {
                        const healAmt = Math.round((evoW.healPerSkeleton || 95) * this.getStatMultiplier(w.level || 1));
                        const overCap = Math.round(w.maxHp * (evoW.overhealCap || 1.3));
                        w.hp = Math.min(overCap, w.hp + healAmt);
                        this.effects.push({ type: 'ring', gx: w.gx, gy: w.gy, radius: 0.15, maxRadius: 1.05, alpha: 0.9, color: '#e879f9' });
                    }
                }
            }

            // Evo P.E.K.K.A Soul-Heal: heals & overheals (up to 130% max HP) on every troop kill!
            if (attacker && attacker.hp > 0 && attacker.isEvolved && attacker.def && attacker.def.id === 'pekka' && target.def && target.def.type !== 'building') {
                const evoP = EVO_DEFS.pekka || {};
                const mult = this.getStatMultiplier(attacker.level || 1);
                const baseTargetHp = target.def.hp || 200;
                let baseHeal = evoP.healSmall || 220;
                if (baseTargetHp >= 1500) baseHeal = evoP.healBig || 750;
                else if (baseTargetHp >= 550) baseHeal = evoP.healMed || 420;
                const healAmt = Math.round(baseHeal * mult);
                const overhealCap = Math.round(attacker.maxHp * (evoP.overhealCap || 1.3));
                const beforeHp = attacker.hp;
                attacker.hp = Math.min(overhealCap, attacker.hp + healAmt);
                const gained = Math.max(0, Math.round(attacker.hp - beforeHp));
                if (gained > 0) {
                    this.effects.push({
                        type: 'ring',
                        gx: attacker.gx,
                        gy: attacker.gy,
                        radius: 0.2,
                        maxRadius: 1.55,
                        alpha: 0.95,
                        color: '#d946ef'
                    });
                    this.effects.push({
                        type: 'ring',
                        gx: target.gx,
                        gy: target.gy,
                        radius: 0.15,
                        maxRadius: 0.95,
                        alpha: 0.9,
                        color: '#f0abfc'
                    });
                    this.spawnFloatingText(attacker.gx, attacker.gy - 0.9, `+${gained} 🦋`, '#e879f9');
                }
            }

            // Skeleton King Soul Collection: harvests souls of ANY fallen troop anywhere in the arena (up to 16)!
            if (target.def && target.def.type !== 'building') {
                for (const sk of this.units) {
                    if (sk.hp > 0 && sk.def && sk.def.id === 'skeletonking' && sk !== target) {
                        const maxSouls = sk.def.abilityMaxSouls || 16;
                        if ((sk.soulCount || 0) < maxSouls) {
                            sk.soulCount = (sk.soulCount || 0) + 1;
                            this.effects.push({
                                type: 'ring',
                                gx: target.gx,
                                gy: target.gy,
                                radius: 0.15,
                                maxRadius: 0.9,
                                alpha: 0.9,
                                color: '#2dd4bf'
                            });
                        }
                    }
                }
            }

            // Mother Witch Curse: cursed enemies spawn a friendly Cursed Hog on death!
            if (target.cursedTimer > 0 && target.cursedByTeam && target.def && target.def.type !== 'building' && target.def.id !== 'cursedhog') {
                const hogTeam = target.cursedByTeam;
                target.cursedTimer = 0;
                this.spawnUnit(hogTeam, CURSED_HOG_DEF, target.gx, target.gy, target.cursedLevel || 1);
                this.effects.push({
                    type: 'ring',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.15,
                    maxRadius: 1.15,
                    alpha: 0.95,
                    color: '#e879f9'
                });
            }

            // Evo Wall Breakers 2nd-Stage Runner: if barrel is destroyed before impact, explode & spawn Evo Runner!
            if (target.isEvolved && target.def && target.def.id === 'wallbreakers' && !target._evoWbRunnerSpawned) {
                target._evoWbRunnerSpawned = true;
                const evoWb = EVO_DEFS.wallbreakers || {};
                const mult = this.getStatMultiplier(target.level || 1);
                const barrelDmg = Math.round((evoWb.barrelExplosionDmg || 280) * mult);
                const barrelRad = evoWb.barrelExplosionRadius || 2.0;
                sfx.playSpellImpact('mortar_hit', target.gx);
                this.effects.push({
                    type: 'explosion',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.25,
                    maxRadius: barrelRad,
                    alpha: 0.95,
                    color: '#c026d3'
                });
                for (const other of this.units) {
                    if (other.team !== target.team && other.hp > 0 && !other.def.flying && Math.hypot(other.gx - target.gx, other.gy - target.gy) <= barrelRad + other.def.radius) {
                        this.damageEntity(other, barrelDmg, target);
                    }
                }
                for (const tw of this.towers) {
                    if (tw.team !== target.team && !tw.destroyed && Math.hypot(tw.gx - target.gx, tw.gy - target.gy) <= barrelRad + tw.radius) {
                        this.damageEntity(tw, barrelDmg, target);
                    }
                }
                this.spawnUnit(target.team, EVO_WB_RUNNER_DEF, target.gx, target.gy, target.level || 1, { isEvolved: true });
            }

            // Death Spawn Units (Golem -> 2 Golemites, Elixir Golem -> 2 Elixir Golemites -> 4 Blobs, Phoenix -> Phoenix Egg, Goblin Giant -> 2 Spear Goblins, Lavahound -> 6 Lavapups, Goblin Cage -> Goblin Brawler, Night Witch -> 2 Bats)
            if (target.def && target.def.deathSpawnId && !(target.def.deathSpawnId === 'phoenix_egg' && target.isRebornPhoenix)) {
                sfx.playCardSpawn(target.def.deathSpawnId, { team: target.team });
                const spawnDef = target.def.deathSpawnId === 'lavapup'
                    ? LAVAPUP_UNIT_DEF
                    : (target.def.deathSpawnId === 'bat'
                        ? BAT_UNIT_DEF
                        : (target.def.deathSpawnId === 'golemite'
                            ? GOLEMITE_UNIT_DEF
                            : (target.def.deathSpawnId === 'elixirgolemite'
                                ? ELIXIR_GOLEMITE_DEF
                                : (target.def.deathSpawnId === 'elixirblob'
                                    ? ELIXIR_BLOB_DEF
                                    : (target.def.deathSpawnId === 'phoenix_egg'
                                        ? PHOENIX_EGG_DEF
                                        : (target.def.deathSpawnId === 'speargoblins'
                                            ? (CARD_DEFS.find(c => c.id === 'speargoblins') || GOBLIN_UNIT_DEF)
                                            : GOBLIN_BRAWLER_DEF))))));
                const count = target.def.deathSpawnCount || 1;
                for (let k = 0; k < count; k++) {
                    const ang = (k / count) * Math.PI * 2;
                    const spread = (target.def.deathSpawnId === 'golemite' || target.def.deathSpawnId === 'elixirgolemite') ? 0.72 : (target.def.deathSpawnId === 'phoenix_egg' ? 0 : 0.6);
                    const sx = Math.max(0.8, Math.min(GRID_W - 0.8, target.gx + Math.cos(ang) * spread));
                    const sy = Math.max(0.8, Math.min(GRID_H - 0.8, target.gy + Math.sin(ang) * spread));
                    this.spawnUnit(target.team, spawnDef, sx, sy, target.level || 1);
                }
            }

            // Elixir Blob Death Reward: grants opposing team +1 Elixir (up to 4 total per Elixir Golem!)
            if (target.def && target.def.givesEnemyElixirOnDeath > 0) {
                const gain = target.def.givesEnemyElixirOnDeath;
                if (target.team === 'player') {
                    this.aiElixir = Math.min(10, (this.aiElixir || 0) + gain);
                } else {
                    this.playerElixir = Math.min(10, (this.playerElixir || 0) + gain);
                }
                if (typeof this.spawnFloatingText === 'function') {
                    this.spawnFloatingText(target.gx, target.gy - 0.5, `+${gain} Elixier`, '#e879f9');
                }
            }

            // Death Bomb / Death Damage (Golem, Golemite, Ice Golem Frost Nova, Balloon, Bomb Tower!)
            if (target.def && (target.deathBombDmg || target.def.deathBombDmg)) {
                const isIceNova = Boolean(target.def.deathSlowDuration);
                sfx.playSpellImpact(isIceNova ? 'frost_nova' : 'mortar_hit', target.gx);
                const bombRad = target.def.deathBombRadius || 2.2;
                const rawBombDmg = target.deathBombDmg || target.def.deathBombDmg;
                const golemEvoBonus = (target.isEvolved && target.def.id === 'golem') ? ((getEvoDef('golem') && getEvoDef('golem').deathBonusMult) || 1.4) : 1.0;
                const bombDmg = Math.round(rawBombDmg * golemEvoBonus);
                const hitsAir = Boolean(target.def.deathBombHitsAir);
                const hitsTowers = Boolean(target.def.deathBombHitsTowers);
                const isGolemBurst = target.def.id === 'golem' || target.def.id === 'golemite';
                this.effects.push({
                    type: 'explosion',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.3,
                    maxRadius: bombRad,
                    alpha: 0.95,
                    color: isIceNova ? '#7dd3fc' : ((target.isEvolved && isGolemBurst) ? '#c026d3' : (isGolemBurst ? '#94a3b8' : '#f97316'))
                });
                this.effects.push({
                    type: 'ring',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.25,
                    maxRadius: bombRad,
                    alpha: 0.9,
                    color: isIceNova ? '#e0f2fe' : (isGolemBurst ? '#cbd5e1' : '#fbbf24')
                });
                for (const other of this.units) {
                    if (other.team !== target.team && other.hp > 0 && (hitsAir || !other.def.flying) && Math.hypot(other.gx - target.gx, other.gy - target.gy) <= bombRad + other.def.radius) {
                        this.damageEntity(other, bombDmg);
                        if (isIceNova && other.hp > 0) {
                            other.slowTimer = Math.max(other.slowTimer || 0, target.def.deathSlowDuration);
                        }
                        if (isGolemBurst && other.hp > 0 && other.def.type !== 'building' && (other.def.mass || 2) < 7) {
                            const ang = Math.atan2(other.gy - target.gy, other.gx - target.gx);
                            other.gx = Math.max(0.8, Math.min(GRID_W - 0.8, other.gx + Math.cos(ang) * 0.75));
                            other.gy = Math.max(0.8, Math.min(GRID_H - 0.8, other.gy + Math.sin(ang) * 0.75));
                        }
                    }
                }
                if (hitsTowers) {
                    for (const t of this.towers) {
                        if (!t.destroyed && t.team !== target.team && Math.hypot(t.gx - target.gx, t.gy - target.gy) <= bombRad + t.radius) {
                            this.damageEntity(t, bombDmg);
                        }
                    }
                }
            }

            // Lumberjack Drops Rage Bottle (3.0 radius, +35% speed/attack boost + 192 drop splash damage!)
            if (target.def && target.def.dropsRageOnDeath) {
                sfx.playSpellImpact('rage', target.gx);
                const rMult = this.getStatMultiplier(target.level || 1);
                const rageDmg = Math.round(192 * rMult);
                const rageTowerDmg = Math.round(58 * rMult);
                this.rageZones.push({
                    team: target.team,
                    gx: target.gx,
                    gy: target.gy,
                    radius: 3.0,
                    timer: 6.0
                });
                this.effects.push({
                    type: 'explosion',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.3,
                    maxRadius: 3.0,
                    alpha: 0.8,
                    color: '#d946ef'
                });
                for (const other of this.units) {
                    if (other.team !== target.team && other.hp > 0 && Math.hypot(other.gx - target.gx, other.gy - target.gy) <= 3.0 + other.def.radius) {
                        this.damageEntity(other, rageDmg);
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== target.team && Math.hypot(t.gx - target.gx, t.gy - target.gy) <= 3.0 + t.radius) {
                        this.damageEntity(t, rageTowerDmg);
                    }
                }
                // Evo Lumberjack: spawns an invincible Rage Ghost that stays alive while inside ANY friendly Rage zone!
                if (target.isEvolved) {
                    const ghost = this.spawnUnit(target.team, EVO_LUMBERJACK_GHOST_DEF, target.gx, target.gy, target.level || 1, { isEvolved: true });
                    if (ghost) {
                        const evoLj = getEvoDef('lumberjack') || {};
                        ghost.lifetime = null;
                        ghost.maxLifetime = null;
                        ghost.evoGhostFading = false;
                        ghost.evoGhostFadeMax = evoLj.ghostFadeDuration || 0.55;
                        ghost.evoGhostFadeTimer = 0;
                        ghost.deployTimer = 0;
                    }
                    if (typeof this.spawnFloatingText === 'function') {
                        this.spawnFloatingText(target.gx, target.gy - 0.8, '👻 WUT-GEIST!', '#f0abfc');
                    }
                }
            }

            // Authentic Giant Skeleton Death Bomb (535 troop dmg, 1070 2x Crown Tower dmg in 3.0 radius!)
            if (target.def && target.def.id === 'giantskeleton') {
                sfx.playSpellImpact('rocket', target.gx);
                const bombMult = this.getStatMultiplier(target.level || 1);
                const troopBombDmg = Math.round(535 * bombMult);
                const towerBombDmg = Math.round(1070 * bombMult);
                this.effects.push({
                    type: 'explosion',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.3,
                    maxRadius: 3.0,
                    alpha: 1,
                    color: '#f97316'
                });
                this.effects.push({
                    type: 'ring',
                    gx: target.gx,
                    gy: target.gy,
                    radius: 0.3,
                    maxRadius: 3.0,
                    alpha: 1,
                    color: '#fde047'
                });
                for (const other of this.units) {
                    if (other.team !== target.team && other.hp > 0 && Math.hypot(other.gx - target.gx, other.gy - target.gy) <= 3.0 + other.def.radius) {
                        this.damageEntity(other, troopBombDmg);
                    }
                }
                for (const t of this.towers) {
                    if (!t.destroyed && t.team !== target.team && Math.hypot(t.gx - target.gx, t.gy - target.gy) <= 3.0 + t.radius) {
                        this.damageEntity(t, towerBombDmg);
                    }
                }
            }
        }
    },

    destroyTower(t) {
        if (t.destroyed) return;
        t.destroyed = true;
        sfx.playTowerDestroy(t.kind === 'king', t.gx);
        sfx.playCrownEarned(t.team === 'enemy');
        if (typeof this.triggerBotEmote === 'function') {
            this.triggerBotEmote(t.team === 'enemy' ? 'player_took_tower' : 'bot_took_tower');
        }

        this.effects.push({
            type: 'explosion',
            gx: t.gx,
            gy: t.gy,
            radius: 0.4,
            maxRadius: 3.0,
            alpha: 1,
            color: '#fbbf24'
        });

        const king = this.towers.find(tw => tw.team === t.team && tw.kind === 'king');
        if (king && !king.destroyed && !king.active) {
            king.active = true;
            sfx.playKingActivate(king.team === 'player', king.gx);
        }

        if (t.team === 'enemy') {
            this.playerCrowns = t.kind === 'king' ? 3 : Math.min(3, this.playerCrowns + 1);
            this.spawnFloatingText(t.gx, t.gy, "+1 👑", "#38bdf8");
            if (t.kind === 'king' || this.overtime) {
                this.endMatch('player');
            }
        } else {
            this.aiCrowns = t.kind === 'king' ? 3 : Math.min(3, this.aiCrowns + 1);
            this.spawnFloatingText(t.gx, t.gy, "+1 👑", "#f87171");
            if (t.kind === 'king' || this.overtime) {
                this.endMatch('enemy');
            }
        }
    },

    endMatch(winner, options = {}) {
        if (!this.running) return;
        this.running = false;

        if (this.matchMode === 'online_mp') {
            this.mpState.active = false;
            this.mpState.rematchMine = false;
            this.mpState.rematchOpponent = false;
            if (!options.fromRemote && this.mpState.role === 'host' && typeof this.mpState.onSendMatchEnd === 'function') {
                this.mpState.onSendMatchEnd(winner, this.playerCrowns, this.aiCrowns);
            }
        }

        const titleEl = document.getElementById('result-title');
        const subEl = document.getElementById('result-subtitle');
        const restartBtn = document.getElementById('restart-btn');
        const pName = this.playerName || '• NEON •';

        if (restartBtn) {
            if (this.matchMode === 'online_mp') {
                restartBtn.textContent = this.mpState.connected ? 'REVANCHE ANFRAGEN ⚔️' : 'NEUE LOBBY 🌐';
            } else {
                restartBtn.textContent = 'NOCHMAL SPIELEN ⚔️';
            }
        }

        document.getElementById('final-player-name').textContent = pName;
        document.getElementById('final-enemy-name').textContent = this.enemyDisplayName || 'Trainer Max';
        document.getElementById('final-player-crowns').textContent = this.playerCrowns;
        document.getElementById('final-enemy-crowns').textContent = this.aiCrowns;

        if (this.playerCrowns > 0) {
            this.passCrowns += this.playerCrowns;
        }

        const eventSummary = typeof this.recordMatchForEvents === 'function'
            ? this.recordMatchForEvents({
                winner,
                mode: this.matchMode,
                playerCrowns: this.playerCrowns,
                eventConfig: this.activeEventConfig
            })
            : null;

        let trophyDelta = 0;

        if (winner === 'player') {
            sfx.playVictory();
            if (typeof this.recordCardMasteryWin === 'function') {
                const playedIds = this._matchPlayedCardIds && this._matchPlayedCardIds.size > 0
                    ? Array.from(this._matchPlayedCardIds)
                    : (Array.isArray(this.selectedDeckIds) ? this.selectedDeckIds.filter(Boolean) : []);
                this.recordCardMasteryWin(playedIds);
            }
            titleEl.textContent = 'SIEG! 🏆';
            titleEl.className = 'font-clash text-4xl text-amber-400 mb-2';
            if (options.reason === 'disconnect') {
                subEl.textContent = `${this.enemyDisplayName} hat die Verbindung getrennt — Sieg durch Aufgabe! 👑`;
            } else if (this.matchMode === 'solo') {
                const trophyGain = 30;
                const goldGain = 45 + this.playerCrowns * 15;
                trophyDelta = trophyGain;
                this.trophies += trophyGain;
                this.gold += goldGain;
                this.kingXp += 15;
                const gotChest = this.awardVictoryChest();
                subEl.textContent = `+${trophyGain} 🏆 • +${goldGain} 🪙${gotChest ? ' • +1 Glücksbox! 🎲' : ''}`;
            } else if (this.matchMode === 'event' && this.activeEventConfig) {
                const goldGain = 50 + this.playerCrowns * 15;
                this.gold += goldGain;
                this.kingXp += 15;
                const progText = eventSummary
                    ? `Event-Sieg ${eventSummary.wins}/${eventSummary.maxWins}!${eventSummary.newlyReady ? ' 🎁 Belohnung abholbereit!' : ''}`
                    : `${this.activeEventConfig.title} gewonnen!`;
                subEl.textContent = `${progText} • +${goldGain} 🪙`;
            } else {
                subEl.textContent = `Glänzender Sieg gegen ${this.enemyDisplayName}! 👑`;
            }
            if (this.clanName) {
                this.askGeminiClanAI(`${pName} hat gerade ein Match gegen ${this.enemyDisplayName} mit ${this.playerCrowns}:${this.aiCrowns} Kronen gewonnen!`);
            }
        } else if (winner === 'enemy') {
            sfx.playDefeat();
            titleEl.textContent = 'NIEDERLAGE 💀';
            titleEl.className = 'font-clash text-4xl text-rose-500 mb-2';
            if (this.matchMode === 'solo') {
                const trophyLoss = Math.min(this.trophies, 15);
                trophyDelta = -trophyLoss;
                this.trophies = Math.max(0, this.trophies - trophyLoss);
                subEl.textContent = trophyLoss > 0 ? `-${trophyLoss} 🏆 • Versuch es gleich nochmal!` : 'Kopf hoch – nächste Runde holst du dir die Kronen!';
            } else if (this.matchMode === 'event' && this.activeEventConfig) {
                subEl.textContent = `${this.activeEventConfig.title}: Keine Trophäen verloren — versuch es gleich nochmal!`;
            } else {
                subEl.textContent = `${this.enemyDisplayName} hat diese Runde knapp gewonnen!`;
            }
            if (this.clanName) {
                this.askGeminiClanAI(`${pName} hat gerade ein Match gegen ${this.enemyDisplayName} mit ${this.playerCrowns}:${this.aiCrowns} Kronen verloren.`);
            }
        } else {
            sfx.playDraw();
            titleEl.textContent = 'UNENTSCHIEDEN ⚔️';
            titleEl.className = 'font-clash text-3xl text-sky-300 mb-2';
            subEl.textContent = 'Ein packendes Duell auf Augenhöhe!';
        }

        if (typeof this.recordBattleLogEntry === 'function') {
            const modeLabel = this.matchMode === 'event' && this.activeEventConfig
                ? `${this.activeEventConfig.icon} ${this.activeEventConfig.title}`
                : this.matchMode === 'online_mp'
                    ? '🌐 Online 1v1'
                    : this.matchMode === 'clan_friendly'
                        ? '🛡️ Testkampf'
                        : '🏆 1v1 Arena';
            const durationSec = this.matchStartTimestamp
                ? Math.max(1, Math.round((Date.now() - this.matchStartTimestamp) / 1000))
                : Math.max(1, Math.round(180 - Math.max(0, this.timeLeft)));
            this.recordBattleLogEntry({
                result: winner === 'player' ? 'win' : (winner === 'enemy' ? 'loss' : 'draw'),
                mode: this.matchMode,
                modeLabel,
                eventSlot: this.activeEventConfig ? this.activeEventConfig.slot : null,
                playerName: pName,
                playerCrowns: this.playerCrowns,
                playerDeckIds: this.currentMatchPlayerDeckIds && this.currentMatchPlayerDeckIds.length === 8
                    ? this.currentMatchPlayerDeckIds
                    : this.selectedDeckIds,
                enemyName: this.enemyDisplayName || 'Trainer Max',
                enemyLevel: this.matchEnemyLevel || 1,
                enemyCrowns: this.aiCrowns,
                enemyDeckIds: Array.isArray(this.currentMatchEnemyDeckIds) ? this.currentMatchEnemyDeckIds : [],
                trophyDelta,
                durationSec
            });
        }

        this.updateLobbyUI();
        this.syncMyProfileToCloud?.(true);
        document.getElementById('gameover-overlay').classList.remove('hidden');
    },

    spawnFloatingText(gx, gy, text, color = '#ffffff') {
        this.effects.push({
            type: 'text',
            gx,
            gy,
            text,
            color,
            alpha: 1.0
        });
    },

    updateHUD() {
        const secs = Math.max(0, Math.ceil(this.timeLeft));
        const mins = Math.floor(secs / 60);
        const rem = secs % 60;
        const timerEl = document.getElementById('timer-text');
        if (timerEl) timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;

        const pCrownsEl = document.getElementById('player-crowns');
        const eCrownsEl = document.getElementById('enemy-crowns');
        if (pCrownsEl) pCrownsEl.textContent = this.playerCrowns;
        if (eCrownsEl) eCrownsEl.textContent = this.aiCrowns;

        const doubleBanner = document.getElementById('double-elixir-banner');
        if (doubleBanner) {
            const evCfg = this.matchMode === 'event' ? this.activeEventConfig : null;
            if (evCfg && evCfg.ruleBanner) {
                if (evCfg.rampUp) {
                    const mult = (this.overtime || this.timeLeft <= 60) ? 3 : (this.timeLeft <= 120 ? 2 : 1);
                    doubleBanner.textContent = `${evCfg.icon} RAMPE • ${mult}× ELIXIER!`;
                } else {
                    doubleBanner.textContent = evCfg.ruleBanner;
                }
                doubleBanner.classList.remove('hidden');
            } else if (this.overtime || this.timeLeft <= 60) {
                doubleBanner.textContent = '⚡ 2x ELIXIER!';
                doubleBanner.classList.remove('hidden');
            } else {
                doubleBanner.classList.add('hidden');
            }
        }

        const elixirInt = Math.floor(this.playerElixir);
        const elixirCntEl = document.getElementById('elixir-count');
        const elixirFillEl = document.getElementById('elixir-fill');
        if (elixirCntEl) elixirCntEl.textContent = elixirInt;
        if (elixirFillEl) elixirFillEl.style.width = `${Math.min(100, (this.playerElixir / 10) * 100)}%`;

        const slots = document.querySelectorAll('#hand-container .card-slot');
        slots.forEach((slot, idx) => {
            const card = this.playerHand[idx];
            if (!card) return;
            if (this.playerElixir < card.cost) slot.classList.add('disabled');
            else slot.classList.remove('disabled');

            if (this.selectedCardIndex === idx) slot.classList.add('selected');
            else slot.classList.remove('selected');
        });
    },

    renderHand() {
        const container = document.getElementById('hand-container');
        if (!container) return;

        if (this.playerNext) {
            const nextIcon = document.getElementById('next-card-icon');
            const nextCost = document.getElementById('next-card-cost');
            const nextEvo = typeof this.getEvoCycleState === 'function' ? this.getEvoCycleState('player', this.playerNext.id) : null;
            if (nextIcon) nextIcon.textContent = this.playerNext.icon;
            if (nextCost) nextCost.textContent = this.playerNext.cost;
            const nextWrap = nextIcon ? nextIcon.closest('.relative') || nextIcon.parentElement : null;
            if (nextWrap) {
                if (nextEvo && nextEvo.ready) {
                    nextWrap.style.boxShadow = '0 0 10px rgba(217, 70, 239, 0.9)';
                    nextWrap.style.borderColor = '#e879f9';
                } else {
                    nextWrap.style.boxShadow = '';
                    nextWrap.style.borderColor = '';
                }
            }
        }

        container.innerHTML = this.playerHand.map((card, idx) => {
            if (!card) return '';
            const disabled = this.playerElixir < card.cost ? 'disabled' : '';
            const selected = this.selectedCardIndex === idx ? 'selected' : '';
            const evoState = typeof this.getEvoCycleState === 'function' ? this.getEvoCycleState('player', card.id) : null;
            const evoReady = Boolean(evoState && evoState.active && evoState.ready);
            const displayName = (evoReady && evoState && evoState.evoDef && evoState.evoDef.name)
                ? evoState.evoDef.name
                : (typeof this.getCardName === 'function' ? this.getCardName(card) : card.name);
            const evoDiamondsHtml = (evoState && evoState.active && evoState.cycles > 0)
                ? `<div class="absolute -top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-fuchsia-400/80 shadow z-20 pointer-events-none" data-evo-diamonds="${card.id}">${Array.from({ length: evoState.cycles }, (_, dIdx) => `<span class="evo-diamond ${dIdx < evoState.progress ? 'filled' : ''}"></span>`).join('')}</div>`
                : '';
            const evoBadgeHtml = evoReady
                ? `<span class="absolute -top-1.5 -right-1.5 px-1 py-0.2 rounded-md bg-gradient-to-r from-fuchsia-600 to-purple-600 border border-fuchsia-200 font-clash text-[8px] text-white shadow z-20 pointer-events-none">💎EVO</span>`
                : '';
            return `
                <div data-hand-idx="${idx}" data-card-id="${card.id}" ${evoReady ? 'data-evo-ready="1"' : ''} class="card-slot ${disabled} ${selected} ${evoReady ? 'cr-evo-card-ready' : ''} h-20 rounded-xl border-2 rarity-${card.rarity} flex flex-col items-center justify-between p-1 relative shadow-lg">
                    ${evoDiamondsHtml}
                    ${evoBadgeHtml}
                    <span class="absolute -top-2 -left-2 w-5 h-5 rounded-full ${evoReady ? 'bg-gradient-to-br from-fuchsia-500 to-purple-700 border-fuchsia-200' : 'bg-fuchsia-600 border-white'} border-2 font-clash text-[11px] text-white flex items-center justify-center shadow z-20">${card.cost}</span>
                    <span class="text-3xl my-auto drop-shadow relative z-10 ${evoReady ? 'evo-card-icon-glow' : ''}">${card.icon}</span>
                    <span class="text-[9px] font-black text-white truncate w-full text-center relative z-10 ${evoReady ? 'bg-fuchsia-950/90 text-fuchsia-100 border border-fuchsia-400/45' : 'bg-black/50'} rounded px-0.5">${displayName}</span>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.card-slot').forEach((el) => {
            const idx = Number(el.dataset.handIdx);
            const startCardInteraction = (clientX, clientY) => {
                const card = this.playerHand[idx];
                if (!card) return;
                sfx.unlockAudioSync();
                this.selectedArenaBuilding = null;
                this.dragStartPos = (clientX !== undefined && clientY !== undefined)
                    ? { x: clientX, y: clientY }
                    : null;

                if (this.selectedCardIndex === idx) {
                    // Keep selected if user starts dragging an already-selected card; release handler distinguishes tap vs drag
                    this.isDraggingCard = true;
                } else {
                    this.selectedCardIndex = idx;
                    this.isDraggingCard = true;
                    sfx.playCardSelect();
                    this.pointerGrid = null;
                }
                this.updateHUD();
            };

            el.addEventListener('mousedown', (e) => {
                e.preventDefault();
                startCardInteraction(e.clientX, e.clientY);
            });
            el.addEventListener('touchstart', (e) => {
                if (e.touches.length > 0) {
                    startCardInteraction(e.touches[0].clientX, e.touches[0].clientY);
                }
            }, { passive: true });
        });
    },
    });
}
