import { sfx } from './audio.js';
import { CARD_DEFS, GRID_W, GRID_H } from './cards.js';
import { APP_VERSION } from './version.js';
import { Arena3DRenderer } from './renderer-3d.js';

export class ClashGame {
    constructor() {
        this.appVersion = APP_VERSION;
        const lobbyVerEl = document.getElementById('lobby-version-badge');
        if (lobbyVerEl) lobbyVerEl.textContent = APP_VERSION;
        const profileVerEl = document.getElementById('profile-version-label');
        if (profileVerEl) profileVerEl.textContent = APP_VERSION;
        const loadingVerEl = document.getElementById('loading-version-badge');
        if (loadingVerEl) loadingVerEl.textContent = APP_VERSION;

        this.canvas = document.getElementById('arena-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.wrapper = document.getElementById('arena-wrapper');
        this.canvas3d = document.getElementById('arena-3d-canvas');
        this.renderer3d = null;
        this.use3D = typeof window !== 'undefined' && typeof window.THREE !== 'undefined' && Boolean(this.canvas3d);
        const btn3d = document.getElementById('toggle-3d-btn');
        if (btn3d) btn3d.textContent = this.use3D ? '3D' : '2D';

        this.tileSize = 20;
        this.offsetX = 0;
        this.offsetY = 0;

        this.running = false;
        this.lastTime = 0;
        this.timeLeft = 180;
        this.overtime = false;

        // Lobby Resources & Customizable 8-Card Deck (Starts at 0!)
        this.playerName = '• NEON •';
        this.hasCompletedNameSetup = false;
        this.gold = 0;
        this.gems = 0;
        this.trophies = 0;
        this.claimedTrophyMilestones = [];
        this.claimedKingMilestones = [];
        this.passCrowns = 0;
        this.claimedPassTiers = [];
        this.pendingJoker = null;
        this.kingXp = 0;
        this.clanName = null;
        this.clanDesc = '';
        this.clanMembers = [];
        this.clanFeed = [];
        this.clanActivityTimer = null;
        this.preferredDuelOpponent = null;
        this.selectedMemberId = null;
        this.isBeingKicked = false;
        this.clanWarnings = 0;
        this.freeChestClaimed = false;
        this.chestSlots = [null, null, null, null];
        this.openingChest = null;
        this.inspectedCardId = null;
        this.pendingEquipCardId = null;
        this.matchEnemyLevel = 1;
        this.matchMode = 'solo'; // 'solo', 'clan_friendly', 'online_mp', 'event'
        this.enemyDisplayName = 'Trainer Max';
        this.activeEventConfig = null;
        this.eventState = null;
        this.battleLog = [];
        this.battleLogFilter = 'all';
        this.currentMatchPlayerDeckIds = [];
        this.currentMatchEnemyDeckIds = [];
        this.matchStartTimestamp = 0;
        this.emotesMuted = false;
        this._lastPlayerEmoteAt = 0;
        this._lastBotEmoteAt = 0;
        this.mpState = {
            active: false,
            connected: false,
            transport: null, // 'peerjs' or 'local'
            roomCode: null,
            role: null, // 'host' or 'guest'
            opponentName: 'Online-Gegner',
            opponentLevel: 1,
            rematchMine: false,
            rematchOpponent: false,
            syncTimer: 0,
            guestEndWaitTimer: 0,
            onCreateRoom: null,
            onJoinRoom: null,
            onSendDeploy: null,
            onSendSync: null,
            onSendMatchEnd: null,
            onRequestRematch: null,
            onLeaveRoom: null,
            onSendEmote: null
        };

        this.cardProgress = {};
        CARD_DEFS.forEach(c => {
            this.cardProgress[c.id] = { level: 1, count: 0 };
        });

        this.selectedDeckIds = ['valkyrie', 'wizard', 'hogrider', 'thelog', 'zap', 'minionhorde', 'knight', 'cannon'];
        this.activeDeckSlot = 0;
        this.deckSlots = null;

        this.playerElixir = 5;
        this.aiElixir = 5;
        this.playerCrowns = 0;
        this.aiCrowns = 0;

        this.playerDeck = [];
        this.playerHand = [];
        this.playerNext = null;
        this.selectedCardIndex = null;
        this.isDraggingCard = false;
        this.dragStartPos = null;
        this.selectedArenaBuilding = null;
        this.pointerGrid = null;

        this.aiDeck = [];
        this.aiHand = [];
        this.aiNext = null;
        this.aiTimer = 2.0;

        this.towers = [];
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

        this.loadingTimers = [];
        this.loadingDismissed = false;
        this._cleanupLoadingAudio = null;

        this.resize();
        this.bindEvents();
        this.updateLobbyUI();
        this.renderLobbyDeckBuilder();
        this.startLoadingScreen();
    }

    startLoadingScreen() {
        const screen = document.getElementById('loading-screen');
        if (!screen) return;

        const barFill = document.getElementById('loading-bar-fill');
        const percentEl = document.getElementById('loading-percent-text');
        const statusEl = document.getElementById('loading-status-text');
        const tipEl = document.getElementById('loading-tip-text');
        const soundHintEl = document.getElementById('loading-sound-hint');

        const tips = [
            'Tipp: Ab der letzten Minute beginnt das 2× Elixier – starte jetzt deinen finalen Push!',
            'Tipp: Kontere schwere Tanks wie Golem oder P.E.K.K.A. mit Schwarm-Truppen oder dem Infernoturm!',
            'Tipp: Zerstöre zuerst einen Prinzessinnenturm, um Truppen direkt auf der gegnerischen Seite zu setzen!',
            'Tipp: Spiele über 🌐 Online 1v1 mit einem 4-stelligen Lobby-Code live gegen deine Freunde!',
            'Tipp: Ziehe feindliche Truppen mit dem Tornado zusammen oder friere Türme mit Frost ein!',
            'Tipp: Jede der 60 Karten hat ihren eigenen Spawn-Sound & Spruch – teste sie im Karten-Deck!'
        ];
        if (tipEl) {
            tipEl.textContent = tips[Math.floor(Math.random() * tips.length)];
        }

        const markJingleActiveUI = () => {
            if (!soundHintEl) return;
            soundHintEl.textContent = '🎺 Royal-Jingle spielt...';
            soundHintEl.classList.remove('animate-pulse', 'bg-amber-400/20', 'border-amber-300/70', 'text-amber-200');
            soundHintEl.classList.add('bg-emerald-500/25', 'border-emerald-300/70', 'text-emerald-200');
        };

        const onJingleDone = () => {
            // Once the short loading jingle finishes AND the loading screen is gone, start the distinct Main Menu song!
            if (this.loadingDismissed && !this.running && sfx.musicEnabled && !sfx.musicPlaying) {
                sfx.startLobbyMusic();
            }
        };

        const unlockEvents = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'];
        let unlocking = false;

        const removeUnlockListeners = () => {
            unlockEvents.forEach(evt => window.removeEventListener(evt, handleGestureUnlock, true));
        };
        this._cleanupLoadingAudio = removeUnlockListeners;

        const attemptPlayJingle = async () => {
            if (this.loadingDismissed || sfx.loadingJinglePlayed || sfx.loadingFanfarePlaying || !sfx.enabled || !sfx.musicEnabled) {
                return false;
            }
            const started = await sfx.playLoadingJingle(onJingleDone);
            if (started) {
                removeUnlockListeners();
                markJingleActiveUI();
            }
            return started;
        };

        const handleGestureUnlock = () => {
            if (this.loadingDismissed || sfx.loadingJinglePlayed || unlocking) return;
            // Synchronously unlock Web Audio inside the user gesture (critical for iOS Safari!)
            sfx.unlockAudioSync();
            unlocking = true;
            attemptPlayJingle().finally(() => {
                unlocking = false;
            });
        };

        unlockEvents.forEach(evt => window.addEventListener(evt, handleGestureUnlock, true));

        // Immediately try auto-playing the loading jingle if browser autoplay allows it
        attemptPlayJingle().catch(() => {});

        const setProgress = (pct, statusText) => {
            if (this.loadingDismissed) return;
            if (barFill) barFill.style.width = `${pct}%`;
            if (percentEl) percentEl.textContent = `${pct}%`;
            if (statusEl && statusText) statusEl.textContent = statusText;
        };

        const params = new URLSearchParams(window.location.search);
        const fastTrack = (params.get('join') || '').replace(/\D/g, '').length === 4;

        // Authentic Clash Royale stepped loading rhythm (~5.45s so you can enjoy the screen & jingle!)
        const schedule = fastTrack
            ? [
                { ms: 40, pct: 50, text: 'Verbinde mit Online-Lobby...' },
                { ms: 220, pct: 100, text: 'Arena bereit! ⚔️' },
                { ms: 420, done: true }
            ]
            : [
                { ms: 80, pct: 15, text: 'Verbinde mit Arena...' },
                { ms: 650, pct: 42, text: 'Lade 60 Karten & Stimmen...' },
                { ms: 1550, pct: 50, text: 'Lade Arena-Audio & Effekte...' },
                { ms: 2600, pct: 75, text: 'Bereite Arenatürme vor...' },
                { ms: 3550, pct: 86, text: 'Synchronisiere Decks & Clan...' },
                { ms: 4400, pct: 95, text: 'Fast bereit...' },
                { ms: 5000, pct: 100, text: 'Arena bereit! ⚔️' },
                { ms: 5450, done: true }
            ];

        this.loadingTimers = schedule.map(step => setTimeout(() => {
            if (this.loadingDismissed) return;
            if (step.done) {
                this.dismissLoadingScreen();
            } else {
                setProgress(step.pct, step.text);
            }
        }, step.ms));
    }

    dismissLoadingScreen(immediate = false) {
        if (this.loadingDismissed) return;
        this.loadingDismissed = true;
        if (typeof this._cleanupLoadingAudio === 'function') {
            this._cleanupLoadingAudio();
            this._cleanupLoadingAudio = null;
        }
        if (Array.isArray(this.loadingTimers)) {
            this.loadingTimers.forEach(id => clearTimeout(id));
            this.loadingTimers = [];
        }
        const screen = document.getElementById('loading-screen');
        if (!screen) return;

        const startMenuSongIfReady = () => {
            if (!this.running && sfx.enabled && sfx.musicEnabled && !sfx.loadingFanfarePlaying && !sfx.musicPlaying && sfx.isAudioUnlocked()) {
                sfx.startLobbyMusic();
            }
        };

        if (immediate) {
            screen.classList.add('hidden');
            startMenuSongIfReady();
            return;
        }
        screen.classList.add('cr-loading-fade-out');
        setTimeout(() => {
            screen.classList.add('hidden');
            startMenuSongIfReady();
            this.maybeShowWelcomeNameModal();
        }, 460);
    }

    maybeShowWelcomeNameModal() {
        if (this.hasCompletedNameSetup || this.running) return false;
        const modal = document.getElementById('welcome-name-modal');
        if (!modal) return false;
        const input = document.getElementById('welcome-name-input');
        const err = document.getElementById('welcome-name-error');
        if (err) err.classList.add('hidden');
        if (input) {
            input.value = (this.playerName && this.playerName !== '• NEON •') ? this.playerName : '';
            setTimeout(() => {
                try { input.focus(); } catch (e) {}
            }, 60);
        }
        modal.classList.remove('hidden');
        return true;
    }

    suggestRandomPlayerName() {
        const prefixes = [
            'KronenJäger', 'BlitzKönig', 'ArenaMeister', 'GoldRitter',
            'FeuerMagier', 'DrachenLord', 'SchattenPrinz', 'TitanKrieger',
            'DonnerHeld', 'EisKönigin', 'SturmRitter', 'PhönixAce',
            'KlingenFuchs', 'KönigsWache', 'SternenRitter', 'NovaChampion'
        ];
        const pick = prefixes[Math.floor(Math.random() * prefixes.length)];
        const suffix = Math.floor(10 + Math.random() * 89);
        const generated = `${pick}${suffix}`.slice(0, 16);
        const input = document.getElementById('welcome-name-input');
        const err = document.getElementById('welcome-name-error');
        if (err) err.classList.add('hidden');
        if (input) {
            input.value = generated;
            input.focus();
        }
        return generated;
    }

    completeWelcomeNameSetup(useRandomFallback = false) {
        const input = document.getElementById('welcome-name-input');
        const err = document.getElementById('welcome-name-error');
        let raw = input ? input.value.trim() : '';
        if (useRandomFallback && raw.length < 2) {
            raw = this.suggestRandomPlayerName();
        }
        if (raw.length < 2) {
            if (err) {
                err.textContent = 'Bitte gib mindestens 2 Zeichen ein (oder tippe auf 🎲 Zufallsname).';
                err.classList.remove('hidden');
            }
            sfx.playError();
            return false;
        }
        if (err) err.classList.add('hidden');
        const oldName = this.playerName;
        this.playerName = raw.slice(0, 16);
        this.hasCompletedNameSetup = true;
        this._accountDeleted = false;

        const me = this.getMyClanMember ? this.getMyClanMember() : null;
        if (me) me.name = this.playerName;
        if (Array.isArray(this.clanFeed) && oldName && oldName !== this.playerName) {
            this.clanFeed.forEach(item => {
                if (item.sender === oldName) item.sender = this.playerName;
                if (item.challenger === oldName) item.challenger = this.playerName;
            });
        }

        const modal = document.getElementById('welcome-name-modal');
        if (modal) modal.classList.add('hidden');
        this.updateLobbyUI();
        this.syncMyProfileToCloud?.(true);
        sfx.playTowerDestroy();
        this.showToast(`Willkommen, ${this.playerName}! 👑`);
        return true;
    }

    // --- LOBBY NAVIGATION, CLAN HUB & ONLINE 1v1 MULTIPLAYER ---
    switchTab(tabName) {
        document.querySelectorAll('.tab-view').forEach(el => el.classList.add('hidden'));
        const target = document.getElementById(`tab-${tabName}`);
        if (target) target.classList.remove('hidden');

        document.querySelectorAll('.nav-tab').forEach(btn => {
            btn.classList.remove('active');
            const lbl = btn.querySelector('.nav-label');
            if (lbl) lbl.classList.add('hidden');
        });

        const activeBtn = document.getElementById(`nav-${tabName}`);
        if (activeBtn) {
            activeBtn.classList.add('active');
            const lbl = activeBtn.querySelector('.nav-label');
            if (lbl) lbl.classList.remove('hidden');
        }

        if (tabName === 'cards') {
            this.renderLobbyDeckBuilder();
        } else if (tabName === 'shop' && typeof this.renderShopTab === 'function') {
            this.renderShopTab();
        } else if (tabName === 'clan' && this.clanName) {
            this.renderClanFeed();
        } else if (tabName === 'events' && typeof this.renderEventsTab === 'function') {
            this.renderEventsTab();
        }
    }

    showToast(msg) {
        const toast = document.getElementById('lobby-toast');
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => toast.classList.add('hidden'), 2600);
    }

    openProfileModal() {
        const input = document.getElementById('profile-name-input');
        if (input) input.value = this.playerName || '• NEON •';
        document.getElementById('profile-import-box').classList.add('hidden');
        document.getElementById('profile-modal').classList.remove('hidden');
    }

    closeProfileModal() {
        document.getElementById('profile-modal').classList.add('hidden');
    }

    savePlayerName() {
        const input = document.getElementById('profile-name-input');
        const raw = input ? input.value.trim() : '';
        if (raw.length < 2) {
            this.showToast('Bitte gib einen Namen mit mindestens 2 Zeichen ein!');
            return;
        }
        const oldName = this.playerName;
        this.playerName = raw;
        this.hasCompletedNameSetup = true;

        // Update player's name in clan roster and feed if currently in a clan
        const me = this.getMyClanMember();
        if (me) me.name = this.playerName;
        if (Array.isArray(this.clanFeed)) {
            this.clanFeed.forEach(item => {
                if (item.sender === oldName) item.sender = this.playerName;
                if (item.challenger === oldName) item.challenger = this.playerName;
                if (typeof item.text === 'string' && oldName) {
                    item.text = item.text.split(oldName).join(this.playerName);
                }
            });
            this.renderClanFeed();
        }

        this.updateLobbyUI();
        this.syncMyProfileToCloud?.(true);
        this.closeProfileModal();
        this.showToast(`Name geändert zu „${this.playerName}“! 👑`);
    }

    toggleImportBox() {
        document.getElementById('profile-import-box').classList.toggle('hidden');
    }

    exportSaveCode() {
        if (typeof window.__getSerializedSave === 'function') {
            const code = window.__getSerializedSave();
            const temp = document.createElement('textarea');
            temp.value = code;
            document.body.appendChild(temp);
            temp.select();
            document.execCommand('copy');
            document.body.removeChild(temp);
            this.showToast('Spielstand-Code kopiert! 📋');
        }
    }

    importSaveCode() {
        const input = document.getElementById('profile-import-input');
        const raw = input ? input.value.trim() : '';
        if (!raw) return;
        if (typeof window.__applyRawSave === 'function' && window.__applyRawSave(raw)) {
            input.value = '';
            this.closeProfileModal();
            this.showToast('Spielstand erfolgreich geladen! 🎉');
        } else {
            sfx.playError();
            this.showToast('Ungültiger Spielstand-Code!');
        }
    }

    forceReloadApp() {
        const url = new URL(window.location.href);
        url.searchParams.set('r', String(Date.now()));
        window.location.replace(url.toString());
    }

    toggleLobbyMusic() {
        sfx.unlockAudioSync();
        sfx.musicEnabled = !sfx.musicEnabled;
        const btn = document.getElementById('lobby-music-btn');
        if (btn) btn.textContent = sfx.musicEnabled ? '🎵' : '🔇';
        if (sfx.musicEnabled) {
            sfx.startLobbyMusic();
            this.showToast('Hauptmenü-Musik an 🎵');
        } else {
            sfx.stopLoadingJingle();
            sfx.stopLobbyMusic();
            this.showToast('Hauptmenü-Musik aus 🔇');
        }
    }

    toggleVoiceLines() {
        sfx.unlockAudioSync();
        sfx.voiceLinesEnabled = !sfx.voiceLinesEnabled;
        const btn = document.getElementById('profile-voice-btn');
        if (btn) btn.textContent = sfx.voiceLinesEnabled ? '🗣️ Stimmen: AN' : '🔇 Stimmen: AUS';
        this.showToast(sfx.voiceLinesEnabled ? 'Karten-Stimmen aktiviert 🗣️' : 'Karten-Stimmen deaktiviert 🔇');
    }

    async previewCardSound(cardId = null) {
        const id = cardId || this.inspectedCardId;
        if (!id) return;
        sfx.unlockAudioSync();
        await sfx.init();
        sfx.playCardSpawn(id, { team: 'player', preview: true });
    }

    buyShopChest(name, cost, currency, tier = 'lucky') {
        if (currency === 'free') {
            if (this.freeChestClaimed) {
                this.showToast('Gratis-Truhe wurde bereits abgeholt!');
                return;
            }
            this.freeChestClaimed = true;
            if (typeof this.renderShopTab === 'function') this.renderShopTab();
            this.updateLobbyUI();
            this.triggerChestModal({ name: name || 'Holz-Truhe', icon: '🎁', tier: 'free' });
            return;
        }
        if (currency === 'gold') {
            if (this.gold < cost) {
                this.showToast(`Nicht genug Gold (${cost.toLocaleString('de-DE')} 🪙 benötigt)!`);
                return;
            }
            this.gold -= cost;
            this.updateLobbyUI();
            this.triggerChestModal({ name, icon: '🎁', tier });
            return;
        }
        if (currency === 'gems') {
            if (this.gems < cost) {
                this.showToast(`Nicht genug Juwelen (${cost.toLocaleString('de-DE')} 💎 benötigt)!`);
                return;
            }
            this.gems -= cost;
            this.updateLobbyUI();
            this.triggerChestModal({ name, icon: '👑', tier });
        }
    }

    // --- ARENA COORDINATES, 3D TOGGLE & RESIZING ---
    ensure3DRenderer() {
        if (this.renderer3d) return this.renderer3d.ready;
        if (!this.canvas3d || typeof window === 'undefined' || !window.THREE) {
            this.use3D = false;
            return false;
        }
        this.renderer3d = new Arena3DRenderer(this.canvas3d);
        if (!this.renderer3d.ready) {
            this.use3D = false;
            this.canvas3d.classList.add('hidden');
            const btn3d = document.getElementById('toggle-3d-btn');
            if (btn3d) btn3d.textContent = '2D';
            return false;
        }
        const rect = this.wrapper.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            this.renderer3d.resize(rect.width, rect.height);
        }
        return true;
    }

    toggle3DGraphics() {
        if (!this.ensure3DRenderer()) {
            this.showToast('3D WebGL auf diesem Gerät nicht verfügbar');
            return;
        }
        this.use3D = !this.use3D;
        if (this.canvas3d) {
            this.canvas3d.classList.toggle('hidden', !this.use3D);
        }
        const btn3d = document.getElementById('toggle-3d-btn');
        if (btn3d) btn3d.textContent = this.use3D ? '3D' : '2D';
        this.resize();
        if (this.running) this.render();
    }

    resize() {
        const rect = this.wrapper.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const scaleX = rect.width / GRID_W;
        const scaleY = rect.height / GRID_H;
        this.tileSize = Math.min(scaleX, scaleY);
        this.offsetX = (rect.width - GRID_W * this.tileSize) / 2;
        this.offsetY = (rect.height - GRID_H * this.tileSize) / 2;

        if (this.renderer3d && this.renderer3d.ready) {
            this.renderer3d.resize(rect.width, rect.height);
        }
    }

    screenToGrid(sx, sy) {
        if (this.use3D && this.renderer3d && this.renderer3d.ready) {
            const hit = this.renderer3d.screenToGrid(sx, sy);
            if (hit) return hit;
        }
        const rect = this.canvas.getBoundingClientRect();
        const x = sx - rect.left - this.offsetX;
        const y = sy - rect.top - this.offsetY;
        return {
            gx: x / this.tileSize,
            gy: y / this.tileSize
        };
    }

    bindEvents() {
        window.addEventListener('resize', () => this.resize());

        const unlockLobbyAudio = () => {
            sfx.unlockAudioSync();
            if (this.loadingDismissed && !this.running && sfx.enabled && sfx.musicEnabled && !sfx.musicPlaying && !sfx.loadingFanfarePlaying) {
                sfx.startLobbyMusic();
            }
        };
        const lobbyEl = document.getElementById('main-lobby');
        ['pointerdown', 'touchstart', 'click'].forEach(evt => {
            lobbyEl.addEventListener(evt, unlockLobbyAudio, { passive: true });
        });

        document.getElementById('sound-btn').addEventListener('click', () => {
            sfx.unlockAudioSync();
            sfx.enabled = !sfx.enabled;
            document.getElementById('sound-btn').textContent = sfx.enabled ? '🔊' : '🔇';
            if (!sfx.enabled) {
                sfx.stopLoadingJingle();
                sfx.stopLobbyMusic();
            }
        });

        document.getElementById('start-btn')?.addEventListener('click', () => {
            if (typeof this.launchMatchWithLoading === 'function') {
                this.launchMatchWithLoading({ mode: 'solo' });
                return;
            }
            if (typeof this.ensureCompleteDeckOrWarn === 'function' && !this.ensureCompleteDeckOrWarn()) return;
            sfx.unlockAudioSync();
            sfx.init().then(() => {
                sfx.stopLoadingJingle();
                sfx.stopLobbyMusic();
                document.getElementById('main-lobby').classList.add('hidden');
                document.getElementById('battle-hud-top').classList.remove('hidden');
                document.getElementById('battle-hud-bottom').classList.remove('hidden');
                this.resize();
                this.startMatch({ mode: 'solo' });
            });
        });

        document.getElementById('restart-btn')?.addEventListener('click', () => {
            if (this.matchMode === 'online_mp') {
                if (this.mpState.connected) {
                    this.requestOnlineRematch();
                    return;
                }
                document.getElementById('gameover-overlay').classList.add('hidden');
                document.getElementById('battle-hud-top').classList.add('hidden');
                document.getElementById('battle-hud-bottom').classList.add('hidden');
                document.getElementById('main-lobby').classList.remove('hidden');
                sfx.startLobbyMusic();
                this.openMultiplayerModal();
                return;
            }
            document.getElementById('gameover-overlay').classList.add('hidden');
            const rematchOpts = {
                mode: this.matchMode,
                enemyName: this.matchMode === 'solo' ? undefined : this.enemyDisplayName,
                enemyLevel: this.matchEnemyLevel,
                eventConfig: this.matchMode === 'event' ? this.activeEventConfig : null
            };
            if (typeof this.launchMatchWithLoading === 'function') {
                this.launchMatchWithLoading(rematchOpts);
            } else {
                this.startMatch(rematchOpts);
            }
        });

        document.getElementById('return-lobby-btn')?.addEventListener('click', () => {
            if (typeof this.clearEmoteBubbles === 'function') this.clearEmoteBubbles();
            if (this.matchMode === 'online_mp' && typeof this.mpState.onLeaveRoom === 'function') {
                this.mpState.onLeaveRoom();
            }
            const restartBtn = document.getElementById('restart-btn');
            if (restartBtn) restartBtn.textContent = 'NOCHMAL SPIELEN ⚔️';
            document.getElementById('gameover-overlay').classList.add('hidden');
            document.getElementById('battle-hud-top').classList.add('hidden');
            document.getElementById('battle-hud-bottom').classList.add('hidden');
            document.getElementById('main-lobby').classList.remove('hidden');
            sfx.startLobbyMusic();
            this.updateLobbyUI();
            this.renderLobbyDeckBuilder();
        });

        const isPointInsideArena = (clientX, clientY) => {
            if (!this.wrapper) return true;
            const ar = this.wrapper.getBoundingClientRect();
            return clientX >= ar.left && clientX <= ar.right && clientY >= ar.top && clientY <= ar.bottom - 4;
        };

        const handleMove = (clientX, clientY) => {
            if (!this.running || this.selectedCardIndex === null) {
                this.pointerGrid = null;
                return;
            }
            if (!isPointInsideArena(clientX, clientY)) {
                this.pointerGrid = null;
                return;
            }
            const pos = this.screenToGrid(clientX, clientY);
            if (!pos || pos.gy > GRID_H - 0.05 || pos.gy < 0 || pos.gx < -0.5 || pos.gx > GRID_W + 0.5) {
                this.pointerGrid = null;
                return;
            }
            this.pointerGrid = pos;
        };

        const handleDeploy = (clientX, clientY) => {
            if (!this.running) return;
            if (!isPointInsideArena(clientX, clientY)) {
                this.pointerGrid = null;
                return;
            }
            const pos = this.screenToGrid(clientX, clientY);
            if (this.selectedCardIndex !== null) {
                this.tryPlayPlayerCard(this.selectedCardIndex, pos.gx, pos.gy);
                return;
            }
            // Tap on a placed building on the arena to view its exact firing range ring!
            let clickedBuilding = null;
            let bestD = 1.4;
            for (const u of this.units) {
                if (u.def.type === 'building' && u.def.range > 0 && u.hp > 0) {
                    const d = Math.hypot(u.gx - pos.gx, u.gy - pos.gy);
                    if (d <= Math.max(1.1, u.def.radius + 0.35) && d < bestD) {
                        bestD = d;
                        clickedBuilding = u;
                    }
                }
            }
            this.selectedArenaBuilding = clickedBuilding;
        };

        // Mouse & Touch Hover / Drag Preview on Canvas & Global Release
        this.canvas.addEventListener('mousemove', (e) => handleMove(e.clientX, e.clientY));
        this.canvas.addEventListener('mouseleave', () => {
            if (!this.isDraggingCard) this.pointerGrid = null;
        });
        this.canvas.addEventListener('mousedown', (e) => handleDeploy(e.clientX, e.clientY));

        window.addEventListener('mousemove', (e) => {
            if (this.isDraggingCard && this.running && this.selectedCardIndex !== null) {
                handleMove(e.clientX, e.clientY);
            }
        });

        const finishCardDrag = (clientX, clientY) => {
            this.isDraggingCard = false;
            const dragDist = (this.dragStartPos && typeof clientX === 'number')
                ? Math.hypot(clientX - this.dragStartPos.x, clientY - this.dragStartPos.y)
                : 99;
            this.dragStartPos = null;
            // If user dragged onto the arena, deploy immediately on release; if they dragged back over the deck, cancel cleanly!
            if (typeof clientX === 'number' && dragDist > 16) {
                const insideArena = isPointInsideArena(clientX, clientY);
                const pos = insideArena ? this.screenToGrid(clientX, clientY) : null;
                if (insideArena && pos && pos.gy <= GRID_H - 0.1 && pos.gy >= 0) {
                    this.tryPlayPlayerCard(this.selectedCardIndex, pos.gx, pos.gy);
                } else {
                    this.pointerGrid = null;
                    this.selectedCardIndex = null;
                    this.renderHand();
                }
            }
        };

        window.addEventListener('mouseup', (e) => {
            if (this.isDraggingCard && this.running && this.selectedCardIndex !== null) {
                finishCardDrag(e.clientX, e.clientY);
            }
        });

        window.addEventListener('touchmove', (e) => {
            if (this.isDraggingCard && this.running && this.selectedCardIndex !== null && e.touches.length > 0) {
                handleMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchend', (e) => {
            if (this.isDraggingCard && this.running && this.selectedCardIndex !== null) {
                const touch = e.changedTouches && e.changedTouches[0];
                finishCardDrag(touch ? touch.clientX : null, touch ? touch.clientY : null);
            }
        });

        window.addEventListener('touchcancel', () => {
            if (this.isDraggingCard) {
                this.isDraggingCard = false;
                this.dragStartPos = null;
                this.pointerGrid = null;
                this.selectedCardIndex = null;
                this.renderHand();
            }
        });

        this.canvas.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                handleMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        this.canvas.addEventListener('touchstart', (e) => {
            if (e.touches.length > 0 && !this.isDraggingCard) {
                handleMove(e.touches[0].clientX, e.touches[0].clientY);
                handleDeploy(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });
    }
}
