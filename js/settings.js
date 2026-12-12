import { sfx } from './audio.js';
import { APP_VERSION } from './version.js';
import { CARD_I18N_ROWS, PHRASE_I18N_ROWS } from './i18n-data.js';

const SETTINGS_STORAGE_KEY = 'crown_arena_settings_v1';
const LANG_INDEX = { de: 0, en: 1, es: 2, fr: 3, tr: 4 };
const ORIG_TEXT_MAP = new WeakMap();

// Pre-build longest-first phrase tables per language for fast, accurate full-game translation
const COMPILED_TABLES = {};
function getCompiledTable(lang) {
    if (lang === 'de' || !LANG_INDEX[lang]) return null;
    if (COMPILED_TABLES[lang]) return COMPILED_TABLES[lang];
    const col = LANG_INDEX[lang];
    const seen = new Set();
    const pairs = [];
    for (const row of [...PHRASE_I18N_ROWS, ...CARD_I18N_ROWS]) {
        const src = row[0];
        const dst = row[col];
        if (!src || !dst || src === dst || seen.has(src)) continue;
        seen.add(src);
        const isShortWord = src.length <= 8 && /^[A-Za-zÄÖÜäöüß]+$/.test(src);
        pairs.push({
            src,
            dst,
            regex: isShortWord
                ? new RegExp(`(?<![A-Za-zÄÖÜäöüß])${src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-zÄÖÜäöüß])`, 'g')
                : null
        });
    }
    pairs.sort((a, b) => b.src.length - a.src.length);
    COMPILED_TABLES[lang] = pairs;
    return pairs;
}

export function translateGameText(text, lang) {
    if (!text || lang === 'de') return text;
    const table = getCompiledTable(lang);
    if (!table) return text;
    let out = String(text);
    for (let i = 0; i < table.length; i++) {
        const entry = table[i];
        if (!out.includes(entry.src)) continue;
        if (entry.regex) {
            out = out.replace(entry.regex, entry.dst);
        } else {
            out = out.split(entry.src).join(entry.dst);
        }
    }
    return out;
}

export const SUPPORTED_LANGUAGES = [
    { code: 'de', flag: '🇩🇪', name: 'Deutsch' },
    { code: 'en', flag: '🇬🇧', name: 'English' },
    { code: 'es', flag: '🇪🇸', name: 'Español' },
    { code: 'fr', flag: '🇫🇷', name: 'Français' },
    { code: 'tr', flag: '🇹🇷', name: 'Türkçe' }
];

export const I18N_DICT = {
    de: {
        nav_shop: 'Shop',
        nav_cards: 'Karten',
        nav_battle: 'Kampf',
        nav_clan: 'Clan',
        nav_events: 'Events',
        btn_battle: 'Kämpfen',
        btn_deck: 'Deck',
        btn_online_1v1: 'Online 1v1',
        chest_slots_title: 'Truhen-Plätze',
        chest_slots_hint: 'Tippe auf eine Truhe zum Öffnen!',
        next_card: 'Nächste',
        play_again: 'NOCHMAL SPIELEN ⚔️',
        main_menu: 'ZUM HAUPTMENÜ 🏰',
        settings_title: 'EINSTELLUNGEN',
        settings_sub: 'Audio, Sprache, Grafik & Hilfe',
        sec_audio: '🔊 Audio & Lautstärke',
        lbl_music_vol: '🎵 Musik-Lautstärke',
        lbl_sfx_vol: '💥 Sound-Effekte (SFX)',
        lbl_voices: '🗣️ Karten-Stimmen',
        lbl_enemy_emotes: '💬 Gegner-Emotes',
        sec_language: '🌍 Sprache / Language',
        sec_graphics: '🎮 Grafik & Steuerung',
        lbl_3d_graphics: '🧊 3D Arena-Grafik',
        lbl_haptics: '📳 Vibration / Haptik',
        sec_help: '💡 Hilfe, Ideen & Bugs',
        btn_open_feedback: '💡 Ideen & Bugs senden / Meine Antworten',
        sec_account: '👤 Konto, Speicher & App',
        btn_open_profile: '✏️ Spielername & Backup-Code',
        btn_open_battlelog: '📜 Kampfprotokoll öffnen',
        btn_update_app: '🔄 App aktualisieren',
        feedback_title: 'IDEEN & FEEDBACK',
        feedback_sub: 'Schlag neue Features, Karten oder Fixes vor!',
        feedback_submit: 'IDEE ABSENDEN 🚀',
        my_ideas_title: '📬 MEINE IDEEN & ANTWORTEN',
        profile_title: 'SPIELERPROFIL',
        battlelog_title: 'KAMPFPROTOKOLL',
        on: 'AN',
        off: 'AUS',
        lang_changed: 'Sprache auf Deutsch geändert! 🇩🇪'
    },
    en: {
        nav_shop: 'Shop',
        nav_cards: 'Cards',
        nav_battle: 'Battle',
        nav_clan: 'Clan',
        nav_events: 'Events',
        btn_battle: 'Battle',
        btn_deck: 'Deck',
        btn_online_1v1: 'Online 1v1',
        chest_slots_title: 'Chest Slots',
        chest_slots_hint: 'Tap a chest to open!',
        next_card: 'Next',
        play_again: 'PLAY AGAIN ⚔️',
        main_menu: 'MAIN MENU 🏰',
        settings_title: 'SETTINGS',
        settings_sub: 'Audio, Language, Graphics & Help',
        sec_audio: '🔊 Audio & Volume',
        lbl_music_vol: '🎵 Music Volume',
        lbl_sfx_vol: '💥 Sound Effects (SFX)',
        lbl_voices: '🗣️ Card Voice Lines',
        lbl_enemy_emotes: '💬 Opponent Emotes',
        sec_language: '🌍 Language',
        sec_graphics: '🎮 Graphics & Controls',
        lbl_3d_graphics: '🧊 3D Arena Graphics',
        lbl_haptics: '📳 Vibration / Haptics',
        sec_help: '💡 Help, Ideas & Bugs',
        btn_open_feedback: '💡 Submit Ideas & Bugs / My Replies',
        sec_account: '👤 Account, Save & App',
        btn_open_profile: '✏️ Player Name & Backup Code',
        btn_open_battlelog: '📜 Open Battle Log',
        btn_update_app: '🔄 Update App',
        feedback_title: 'IDEAS & FEEDBACK',
        feedback_sub: 'Suggest new features, cards or bug fixes!',
        feedback_submit: 'SEND IDEA 🚀',
        my_ideas_title: '📬 MY IDEAS & REPLIES',
        profile_title: 'PLAYER PROFILE',
        battlelog_title: 'BATTLE LOG',
        on: 'ON',
        off: 'OFF',
        lang_changed: 'Language changed to English! 🇬🇧'
    },
    es: {
        nav_shop: 'Tienda',
        nav_cards: 'Cartas',
        nav_battle: 'Batalla',
        nav_clan: 'Clan',
        nav_events: 'Eventos',
        btn_battle: 'Batalla',
        btn_deck: 'Mazo',
        btn_online_1v1: '1v1 Online',
        chest_slots_title: 'Huecos de Cofres',
        chest_slots_hint: '¡Toca un cofre para abrirlo!',
        next_card: 'Sig.',
        play_again: 'JUGAR DE NUEVO ⚔️',
        main_menu: 'MENÚ PRINCIPAL 🏰',
        settings_title: 'AJUSTES',
        settings_sub: 'Audio, Idioma, Gráficos y Ayuda',
        sec_audio: '🔊 Audio y Volumen',
        lbl_music_vol: '🎵 Volumen de Música',
        lbl_sfx_vol: '💥 Efectos de Sonido',
        lbl_voices: '🗣️ Voces de Cartas',
        lbl_enemy_emotes: '💬 Emotes del Rival',
        sec_language: '🌍 Idioma / Language',
        sec_graphics: '🎮 Gráficos y Control',
        lbl_3d_graphics: '🧊 Gráficos 3D de Arena',
        lbl_haptics: '📳 Vibración / Háptica',
        sec_help: '💡 Ayuda, Ideas y Bugs',
        btn_open_feedback: '💡 Enviar Ideas y Bugs / Respuestas',
        sec_account: '👤 Cuenta y Guardado',
        btn_open_profile: '✏️ Nombre y Código de Respaldo',
        btn_open_battlelog: '📜 Abrir Registro de Batalla',
        btn_update_app: '🔄 Actualizar App',
        feedback_title: 'IDEAS Y FEEDBACK',
        feedback_sub: '¡Sugiere nuevas funciones, cartas o arreglos!',
        feedback_submit: 'ENVIAR IDEA 🚀',
        my_ideas_title: '📬 MIS IDEAS Y RESPUESTAS',
        profile_title: 'PERFIL DE JUGADOR',
        battlelog_title: 'REGISTRO DE BATALLA',
        on: 'SÍ',
        off: 'NO',
        lang_changed: '¡Idioma cambiado a Español! 🇪🇸'
    },
    fr: {
        nav_shop: 'Magasin',
        nav_cards: 'Cartes',
        nav_battle: 'Combat',
        nav_clan: 'Clan',
        nav_events: 'Évén.',
        btn_battle: 'Combattre',
        btn_deck: 'Deck',
        btn_online_1v1: '1v1 En ligne',
        chest_slots_title: 'Coffres',
        chest_slots_hint: 'Touche un coffre pour l’ouvrir !',
        next_card: 'Suiv.',
        play_again: 'REJOUER ⚔️',
        main_menu: 'MENU PRINCIPAL 🏰',
        settings_title: 'PARAMÈTRES',
        settings_sub: 'Audio, Langue, Graphismes & Aide',
        sec_audio: '🔊 Audio & Volume',
        lbl_music_vol: '🎵 Volume Musique',
        lbl_sfx_vol: '💥 Effets Sonores (SFX)',
        lbl_voices: '🗣️ Voix des Cartes',
        lbl_enemy_emotes: '💬 Emotes Adversaire',
        sec_language: '🌍 Langue / Language',
        sec_graphics: '🎮 Graphismes & Contrôles',
        lbl_3d_graphics: '🧊 Graphismes 3D Arène',
        lbl_haptics: '📳 Vibration / Haptique',
        sec_help: '💡 Aide, Idées & Bugs',
        btn_open_feedback: '💡 Envoyer Idées & Bugs / Réponses',
        sec_account: '👤 Compte & Sauvegarde',
        btn_open_profile: '✏️ Nom & Code de Sauvegarde',
        btn_open_battlelog: '📜 Ouvrir Journal de Combat',
        btn_update_app: '🔄 Mettre à jour',
        feedback_title: 'IDÉES & FEEDBACK',
        feedback_sub: 'Propose des idées, cartes ou correctifs !',
        feedback_submit: 'ENVOYER 🚀',
        my_ideas_title: '📬 MES IDÉES & RÉPONSES',
        profile_title: 'PROFIL JOUEUR',
        battlelog_title: 'JOURNAL DE COMBAT',
        on: 'OUI',
        off: 'NON',
        lang_changed: 'Langue changée en Français ! 🇫🇷'
    },
    tr: {
        nav_shop: 'Dükkan',
        nav_cards: 'Kartlar',
        nav_battle: 'Savaş',
        nav_clan: 'Klan',
        nav_events: 'Etkinlik',
        btn_battle: 'Savaş',
        btn_deck: 'Deste',
        btn_online_1v1: 'Online 1v1',
        chest_slots_title: 'Sandık Yuvaları',
        chest_slots_hint: 'Açmak için sandığa dokun!',
        next_card: 'Sıradaki',
        play_again: 'TEKRAR OYNA ⚔️',
        main_menu: 'ANA MENÜ 🏰',
        settings_title: 'AYARLAR',
        settings_sub: 'Ses, Dil, Grafik & Yardım',
        sec_audio: '🔊 Ses & Seviye',
        lbl_music_vol: '🎵 Müzik Sesi',
        lbl_sfx_vol: '💥 Ses Efektleri (SFX)',
        lbl_voices: '🗣️ Kart Sesleri',
        lbl_enemy_emotes: '💬 Rakip İfadeleri',
        sec_language: '🌍 Dil / Language',
        sec_graphics: '🎮 Grafik & Kontrol',
        lbl_3d_graphics: '🧊 3D Arena Grafikleri',
        lbl_haptics: '📳 Titreşim',
        sec_help: '💡 Yardım, Fikir & Hata',
        btn_open_feedback: '💡 Fikir & Hata Gönder / Yanıtlarım',
        sec_account: '👤 Hesap & Yedekleme',
        btn_open_profile: '✏️ Oyuncu Adı & Yedek Kodu',
        btn_open_battlelog: '📜 Savaş Günlüğü',
        btn_update_app: '🔄 Uygulamayı Güncelle',
        feedback_title: 'FİKİRLER & GERİ BİLDİRİM',
        feedback_sub: 'Yeni özellik, kart veya hata bildirimi gönder!',
        feedback_submit: 'GÖNDER 🚀',
        my_ideas_title: '📬 FİKİRLERİM & YANITLAR',
        profile_title: 'OYUNCU PROFİLİ',
        battlelog_title: 'SAVAŞ GÜNLÜĞÜ',
        on: 'AÇIK',
        off: 'KAPALI',
        lang_changed: 'Dil Türkçe olarak değiştirildi! 🇹🇷'
    }
};

export function attachSettingsMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        initSettings() {
            if (this._settingsInitialized) return;
            this._settingsInitialized = true;
            this.settings = {
                language: 'de',
                musicVolume: 85,
                sfxVolume: 100,
                musicEnabled: true,
                sfxEnabled: true,
                hapticsEnabled: true
            };
            try {
                const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        if (I18N_DICT[parsed.language]) this.settings.language = parsed.language;
                        if (typeof parsed.musicVolume === 'number') this.settings.musicVolume = Math.max(0, Math.min(100, Math.round(parsed.musicVolume)));
                        if (typeof parsed.sfxVolume === 'number') this.settings.sfxVolume = Math.max(0, Math.min(100, Math.round(parsed.sfxVolume)));
                        if (typeof parsed.musicEnabled === 'boolean') this.settings.musicEnabled = parsed.musicEnabled;
                        if (typeof parsed.sfxEnabled === 'boolean') this.settings.sfxEnabled = parsed.sfxEnabled;
                        if (typeof parsed.hapticsEnabled === 'boolean') this.settings.hapticsEnabled = parsed.hapticsEnabled;
                        if (typeof parsed.emotesMuted === 'boolean') this.emotesMuted = parsed.emotesMuted;
                    }
                }
            } catch (e) {}

            // Apply loaded audio & language settings
            sfx.setMusicVolume(this.settings.musicVolume / 100);
            sfx.setSfxVolume(this.settings.sfxVolume / 100);
            sfx.musicEnabled = this.settings.musicEnabled && this.settings.musicVolume > 0;
            sfx.enabled = this.settings.sfxEnabled && this.settings.sfxVolume > 0;
            this.applyLanguage(this.settings.language, false);
        },

        saveSettings() {
            try {
                localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
                    ...this.settings,
                    emotesMuted: Boolean(this.emotesMuted)
                }));
            } catch (e) {}
        },

        t(key) {
            const lang = (this.settings && this.settings.language && I18N_DICT[this.settings.language])
                ? this.settings.language
                : 'de';
            return (I18N_DICT[lang] && I18N_DICT[lang][key]) || I18N_DICT.de[key] || key;
        },

        getCardName(cardOrName) {
            const deName = typeof cardOrName === 'string' ? cardOrName : (cardOrName && cardOrName.name ? cardOrName.name : '');
            const lang = (this.settings && this.settings.language) || 'de';
            return translateGameText(deName, lang);
        },

        translateDomTree(rootEl, lang) {
            if (!rootEl || typeof document === 'undefined') return;
            const skipIds = new Set(['hud-player-name', 'final-player-name', 'friends-my-tag', 'admin-feedback-list']);
            const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) {
                const parent = node.parentElement;
                if (!parent) continue;
                const tag = parent.tagName;
                if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT') continue;
                if (parent.hasAttribute('data-i18n')) continue;
                if (parent.id && skipIds.has(parent.id)) continue;

                const cur = node.nodeValue;
                if (!cur || !cur.trim()) continue;

                if (!ORIG_TEXT_MAP.has(node)) {
                    ORIG_TEXT_MAP.set(node, cur);
                }
                const orig = ORIG_TEXT_MAP.get(node);
                const nextVal = lang === 'de' ? orig : translateGameText(orig, lang);
                if (node.nodeValue !== nextVal) {
                    node.nodeValue = nextVal;
                }
            }
        },

        ensureI18nObserver() {
            if (this._i18nObserver || typeof MutationObserver === 'undefined') return;
            const root = document.getElementById('game-container');
            if (!root) return;
            this._i18nTranslating = false;
            this._i18nObserver = new MutationObserver((mutations) => {
                if (this._i18nTranslating) return;
                const lang = (this.settings && this.settings.language) || 'de';
                if (lang === 'de') return;
                this._i18nTranslating = true;
                try {
                    for (const m of mutations) {
                        if (m.type === 'childList') {
                            m.addedNodes.forEach(n => {
                                if (n.nodeType === Node.ELEMENT_NODE) {
                                    this.translateDomTree(n, lang);
                                } else if (n.nodeType === Node.TEXT_NODE && n.parentElement) {
                                    this.translateDomTree(n.parentElement, lang);
                                }
                            });
                        } else if (m.type === 'characterData' && m.target && m.target.parentElement) {
                            // Dynamic JS updated a text node (e.g. arena name or deck title) -> update original snapshot and translate
                            ORIG_TEXT_MAP.set(m.target, m.target.nodeValue);
                            this.translateDomTree(m.target.parentElement, lang);
                        }
                    }
                } finally {
                    this._i18nTranslating = false;
                }
            });
            this._i18nObserver.observe(root, { childList: true, subtree: true, characterData: true });
        },

        applyLanguage(langCode, showNotice = true) {
            if (!I18N_DICT[langCode]) return false;
            if (!this.settings) this.initSettings();
            this.settings.language = langCode;
            try {
                document.documentElement.lang = langCode;
            } catch (e) {}

            this.ensureI18nObserver();
            this._i18nTranslating = true;
            try {
                document.querySelectorAll('[data-i18n]').forEach(el => {
                    const key = el.getAttribute('data-i18n');
                    if (key) {
                        const translated = this.t(key);
                        if (translated) el.textContent = translated;
                    }
                });

                const root = document.getElementById('game-container');
                if (root) {
                    this.translateDomTree(root, langCode);
                }
            } finally {
                this._i18nTranslating = false;
            }

            this.saveSettings();
            this.renderSettingsUI();
            if (showNotice) {
                this.showToast(this.t('lang_changed'));
            }
            return true;
        },

        setLanguage(langCode) {
            return this.applyLanguage(langCode, true);
        },

        openSettingsModal() {
            if (!this._settingsInitialized) this.initSettings();
            this.renderSettingsUI();
            const modal = document.getElementById('settings-modal');
            if (modal) modal.classList.remove('hidden');
        },

        closeSettingsModal() {
            const modal = document.getElementById('settings-modal');
            if (modal) modal.classList.add('hidden');
        },

        setMusicVolumePercent(pct) {
            if (!this._settingsInitialized) this.initSettings();
            const val = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
            this.settings.musicVolume = val;
            this.settings.musicEnabled = val > 0;
            sfx.setMusicVolume(val / 100);
            sfx.musicEnabled = val > 0;
            if (val === 0) {
                sfx.stopLobbyMusic();
            } else if (!this.running && sfx.enabled && !sfx.musicPlaying && sfx.isAudioUnlocked()) {
                sfx.startLobbyMusic();
            }
            const lobbyMusicBtn = document.getElementById('lobby-music-btn');
            if (lobbyMusicBtn) lobbyMusicBtn.textContent = val > 0 ? '🎵' : '🔇';
            this.saveSettings();
            this.renderSettingsUI();
            return val;
        },

        setSfxVolumePercent(pct) {
            if (!this._settingsInitialized) this.initSettings();
            const val = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
            this.settings.sfxVolume = val;
            this.settings.sfxEnabled = val > 0;
            sfx.setSfxVolume(val / 100);
            sfx.enabled = val > 0;
            const soundBtn = document.getElementById('sound-btn');
            if (soundBtn) soundBtn.textContent = val > 0 ? '🔊' : '🔇';
            this.saveSettings();
            this.renderSettingsUI();
            return val;
        },

        toggleHaptics() {
            if (!this._settingsInitialized) this.initSettings();
            this.settings.hapticsEnabled = !this.settings.hapticsEnabled;
            if (this.settings.hapticsEnabled && navigator.vibrate) {
                try { navigator.vibrate(15); } catch (e) {}
            }
            this.saveSettings();
            this.renderSettingsUI();
            return this.settings.hapticsEnabled;
        },

        toggleVoiceLinesFromSettings() {
            this.toggleVoiceLines();
            this.renderSettingsUI();
        },

        toggleEmotesMuteFromSettings() {
            this.toggleEmotesMute();
            this.saveSettings();
            this.renderSettingsUI();
        },

        toggle3DFromSettings() {
            this.toggle3DGraphics();
            this.renderSettingsUI();
        },

        renderSettingsUI() {
            if (!this.settings) return;
            const onTxt = this.t('on');
            const offTxt = this.t('off');

            const musicSlider = document.getElementById('settings-music-slider');
            const musicVal = document.getElementById('settings-music-val');
            if (musicSlider) musicSlider.value = String(this.settings.musicVolume);
            if (musicVal) musicVal.textContent = `${this.settings.musicVolume}%`;

            const sfxSlider = document.getElementById('settings-sfx-slider');
            const sfxVal = document.getElementById('settings-sfx-val');
            if (sfxSlider) sfxSlider.value = String(this.settings.sfxVolume);
            if (sfxVal) sfxVal.textContent = `${this.settings.sfxVolume}%`;

            const setToggleBtn = (id, isOn) => {
                const btn = document.getElementById(id);
                if (!btn) return;
                btn.textContent = isOn ? onTxt : offTxt;
                btn.className = isOn
                    ? 'px-3 py-1 rounded-xl bg-emerald-500 border-b-2 border-emerald-700 font-clash text-[11px] text-white cursor-pointer min-w-[54px]'
                    : 'px-3 py-1 rounded-xl bg-slate-700 border-b-2 border-slate-900 font-clash text-[11px] text-slate-300 cursor-pointer min-w-[54px]';
            };

            setToggleBtn('settings-voice-btn', Boolean(sfx.voiceLinesEnabled));
            setToggleBtn('settings-emotes-btn', !this.emotesMuted);
            setToggleBtn('settings-3d-btn', Boolean(this.use3D));
            setToggleBtn('settings-haptics-btn', Boolean(this.settings.hapticsEnabled));

            const langGrid = document.getElementById('settings-lang-grid');
            if (langGrid) {
                langGrid.innerHTML = SUPPORTED_LANGUAGES.map(l => {
                    const active = l.code === this.settings.language;
                    const cls = active
                        ? 'bg-amber-400 text-amber-950 border-yellow-200 font-clash shadow'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10 font-bold';
                    return `
                        <button type="button" id="settings-lang-${l.code}" onclick="game.setLanguage('${l.code}')" class="py-1.5 px-2 rounded-xl border text-[11px] cursor-pointer transition flex items-center justify-center gap-1 ${cls}" style="${active ? 'text-shadow:none;' : ''}">
                            <span>${l.flag}</span><span>${l.name}</span>
                        </button>
                    `;
                }).join('');
            }

            const verEl = document.getElementById('settings-version-info');
            if (verEl) {
                verEl.textContent = `Temu Royale ${APP_VERSION} • 80 Karten`;
            }
        }
    });
}
