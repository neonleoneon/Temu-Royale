# Temu Royale — Agent Instructions

> **MANDATORY RULES FOR ALL SESSIONS:**  
> 1. Before finishing any task or pushing changes to `main`, **always update this `AGENTS.md` file** with the latest project status, architecture changes, new files/modules, test coverage, and next-step notes so the next chat starts with accurate, up-to-date context.  
> 2. **Always commit and push directly to `main`** once the automated test suite passes — the user does **not** want to manually review files or approve pushes.  
> 3. **Always bump `APP_VERSION`** in `js/version.js` (and the `?v=` query strings in `index.html`) on every user-facing change so the in-game version badge updates and mobile/iPhone Home Screen shortcuts bypass stale cache.  
> 4. **Always verify GitHub Actions & GitHub Pages deployment after pushing**: check `gh run list --limit 6` until both `Automated Browser & Module Tests` and `pages-build-deployment` show `completed` / `success` for the pushed commit, and explicitly tell the user the new version number is live and ready to test.

---

## 1. Project Overview
- **Repository**: `https://github.com/neonleoneon/Temu-Royale` (branch: `main`, formerly `Crown-Arena`)
- **Live Site (GitHub Pages)**: `https://neonleoneon.github.io/Temu-Royale/`
- **What it is**: **Temu Royale** — a German-UI PWA web clone of *Clash Royale* featuring 70 cards (troops, spells, and buildings), 6 unique 3D WebGL arena themes, dual controls (drag & drop + tap-to-deploy), 2× elixir, Sudden Death overtime, trophy-scaled bot ("Trainer Max"), 9 illustrated SVG Chests + Daily Card Deals + Card Mastery, 30-tier Pass Royale, 18-milestone Trophy Road, editable profile, multi-layer client persistence, Clan system with Living Clan AI & Firebase live chat, Friends, Events, Battle Log, Emotes, 5-language localization, Admin Control Center, and zero-setup Online 1v1 Multiplayer over PeerJS WebRTC.
- **Tech Stack & Hard Constraints**:
  - **Zero-build static site** (GitHub Pages–ready — no bundler, no `package.json`/`node_modules` required to run the app).
  - Vanilla HTML/CSS/JS using **native ES Modules** (`<script type="module" src="js/main.js">`) + PWA `manifest.json` & `icons/`.
  - External CDNs: Tailwind CSS, Tone.js (SFX & lobby music), Three.js r128 (Real 3D WebGL match renderer), Google Fonts (`Lilita One`, `Nunito`), PeerJS 1.5.4 (lazy-loaded on demand with jsDelivr -> unpkg fallback).
  - Keep all user-facing UI text in **German** (with live 5-language support).
  - Preserve `window.game` because HTML templates use inline `onclick="game.method(...)"` handlers.
  - Preserve save keys (`crown_arena_royale_save_v1`, `crown_arena_royale_save_v2`, IndexedDB `CrownArenaRoyaleDB`) and Firebase URL so existing player saves never break.

---

## 2. Architecture & File Map

| File | Responsibility |
| :--- | :--- |
| `index.html` | HTML shell, PWA manifest/icon/fullscreen meta tags, Temu Royale loading screen (`#loading-screen`), layered `#arena-3d-canvas` + `#arena-canvas`, 3D/2D toggle, battle HUD, lobby tabs & modals; loads `styles/main.css?v=...` and `js/main.js?v=...` |
| `manifest.json` | PWA Web App Manifest (`Temu Royale`, standalone fullscreen mode, custom icons `icons/icon-192.png` & `icons/icon-512.png`) |
| `icons/` | Custom cropped Temu Royale app icons (`icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `favicon.png`) |
| `styles/main.css` | Custom animations, loading screen sunburst/glossy blue progress bar styles, rarity styles, 3D Lucky Box styles, layout rules |
| `js/version.js` | Single `APP_VERSION` constant displayed on loading screen, lobby & Profile modal |
| `js/main.js` | ES module entrypoint: attaches prototype modules onto `ClashGame` and boots `setupCloudAndMultiplayer()` |
| `js/audio.js` | `CanvasRenderingContext2D.roundRect` polyfill, `SoundFX` class (iOS/desktop synchronous audio unlock, master limiter + hall reverb + dynamics compressor, short C-major loading jingle, Clash Royale–style G-major/E-minor orchestral main menu theme with pizzicato strings, woodwind lead, French horns & celesta, native Web Audio DSP foley engine with stereo lane panning, pitch jitter & crowd cheer, formant vocalizer, optional German `speechSynthesis` voice lines), exported `sfx` singleton |
| `js/card-audio.js` | `CARD_AUDIO_PROFILES`, `playCardSpawnAudio()`, `getCardAttackSoundStyle()`: bespoke spawn SFX, formant vocalizations, weapon attack styles, and German character voice lines for all 70 cards + sub-units/events |
| `js/cards.js` | All 70 `CARD_DEFS`, sub-unit defs (`GOBLIN_UNIT_DEF`, `SKELETON_UNIT_DEF`, `LAVAPUP_UNIT_DEF`, `GOBLIN_BRAWLER_DEF`, `BAT_UNIT_DEF`, `GOLEMITE_UNIT_DEF`, `SPEAR_GOBLIN_UNIT_DEF`), arena grid constants (`GRID_W`, `GRID_H`, `RIVER_Y`, `BRIDGE_LEFT_X`, `BRIDGE_RIGHT_X`) |
| `js/game-core.js` | `ClashGame` class: constructor, `Arena3DRenderer` lifecycle & `toggle3DGraphics()`, raycasted `screenToGrid()`, startup loading screen (`startLoadingScreen`/`dismissLoadingScreen` with multi-event iOS/desktop unlock & ~5.45s pacing), version badge sync, `forceReloadApp()`, `toggleVoiceLines()`, `previewCardSound()`, tab switching, toast, profile/save-code UI, shop, music toggle, resize/coord helpers, `bindEvents` |
| `js/clan-ai.js` | Living Clan AI brain (`generateLivingClanConversation`, `generateAutonomousClanEvent`): multi-personality German Clash Royale clanmates supporting direct `@name` addressing, real 8-card deck analysis, 70-card stats & counter Q&A, personal smalltalk, whole-clan questions with follow-up reactions, and random 2–3 message member-to-member dialogs |
| `js/clan.js` | `attachClanMethods(ClashGame)`: clan join/create/leave/kick, roster & rank modals, autonomous loop (`triggerAutonomousClanChat`), `askGeminiClanAI()` with optional BYOK Gemini 2.5 Flash (`configureClanAIKey`), chat, card requests/donations, friendly battles, Online 1v1 lobby/sync/rematch UI hooks |
| `js/leaderboard.js` | `attachLeaderboardMethods(ClashGame)`: Clash Royale–style Bestenlisten (Global/Local Players & 24 unique Clans), season countdown, search & real-player/clan filters, Online 1v1 & BroadcastChannel real-player sync, sticky "Dein Rang" bar, Player Profile Inspector modal with 8-card meta decks, `copyLeaderboardDeck()`, `challengeLeaderboardPlayer()`, `getLeaderboardRosterForClan()`, and one-tap clan joining |
| `js/friends.js` | `attachFriendMethods(ClashGame)`: Clash Royale–style Friend System (`👥 Freunde`), 1-tap Friend Invite links (`?friend=CR-...`) & pasteable Friend Codes, incoming Friend Request accept/decline modal, friend profile & 8-card deck inspection, Online 1v1 Testkampf invites (`🌐 1v1 Einladen`), offline deck duels (`⚔️`), and automatic same-clan & leaderboard sync |
| `js/events.js` | `attachEventsMethods(ClashGame)`: Rotating **Daily / Weekly / Season-Special Events** (`3× Elixier-Chaos`, `7× Elixier-Wahnsinn`, `Sudden Death`, `Spiegel-Duell`, `Elixier-Rampe`, `Königlicher Kronen-Cup`), **Daily Quests (Tagesaufgaben)**, live countdown timers, win-milestone reward tracks (Gold, Gems, Cards, Magic/Gold/Legendary King Lucky Boxes), and event battle launcher |
| `js/battle-log.js` | `attachBattleLogMethods(ClashGame)`: Clash Royale–style **Kampfprotokoll (Battle Log)** recording the last 30 matches across Solo, Events, Clan Friendly, and Online 1v1 with summary stats (Win Rate, Win Streak, Total Crowns), filters, both 8-card decks, 1-tap opponent deck copy (`copyBattleLogDeck()`), and instant rematch (`rematchFromBattleLog()`) |
| `js/emotes.js` | `attachEmoteMethods(ClashGame)`, `EMOTE_DEFS`, `playEmoteSound()`: 8 animated Clash Royale–style in-match emotes (`Heheheha!`, `Weinen`, `Top!`, `Wütend`, `Gähnen`, `Augenrollen`, `Hog-Schrei`, `Gutes Spiel`), 4 quick-chat bubbles, bespoke procedural Web Audio emote sounds, mute toggle, contextual bot reactions, and live Online 1v1 sync |
| `js/feedback.js` | `attachFeedbackMethods(ClashGame)`: Player **Ideen & Feedback** modal submitting real-player ideas/bugs/card suggestions to Firebase Realtime Database (`/feedback/<id>.json`), **`📬 Meine Ideen & Antworten`** player reply tracker, plus a secret Admin-Code–gated **Admin-Zentrale** (`3.162277`: inbox, replies, resource/chest/joker/card gifting, recovery save codes & account deletion) |
| `js/chat.js` | `attachPlayerChatMethods(ClashGame)`, `makeDirectChatRoomKey()`: Dedicated **`💬 Spieler-Chat`** modal with live **🌍 Globaler Chat** (`/globalChat/<msgId>.json`) and **💌 Privat-Chats (1-zu-1 DMs)** (`/directChats/<roomKey>/<msgId>.json` + `/directInbox/<uid>/<peerUid>.json`), unread badge polling, quick-chat chips, real-player search, Leaderboard Inspector DM shortcut & Admin moderation |
| `js/settings.js` | `attachSettingsMethods(ClashGame)`, `SUPPORTED_LANGUAGES`, `I18N_DICT`, `translateGameText()`: Full **Settings (`⚙️ Einstellungen`)** modal with independent Music & SFX volume sliders, Card Voices / Opponent Emotes / 3D Graphics / Haptics toggles, live 5-language full-game DOM translator (`MutationObserver` + `WeakMap` original-text cache), Feedback/Ideas shortcut, Profile/Battle Log/Update shortcuts, persisted in `localStorage` |
| `js/i18n-data.js` | `CARD_I18N_ROWS`, `PHRASE_I18N_ROWS`: Complete 5-language (`DE`, `EN`, `ES`, `FR`, `TR`) translation tables covering all 70 card names, all chests/Lucky Boxes, arenas, rarities, troop types, stats, Shop, Deck Builder, Pass Royale, Trophy Road, Events, Quests, Battle Log, Clan, Friends, Leaderboards, Emotes, Battle HUD, and Profile/Feedback modals |
| `js/cloud-sync.js` | `attachCloudSyncMethods(ClashGame)`: zero-dependency Firebase Realtime Database REST sync (`crown-arena-royale-default-rtdb.europe-west1.firebasedatabase.app`) syncing all real players (`/players/<uid>.json`) into Bestenlisten, shared Clans & Friend profiles, live cross-device Clan Chat (`/clans/<key>/chat.json`), incoming Admin Gifts (`/adminGifts/<uid>.json`), and Direct Chat unread inbox (`/directInbox/<uid>.json`); automatically no-ops under `navigator.webdriver` so CI never pollutes live data |
| `js/chests.js` | Realistic Clash Royale–style Chest & Gacha engine (`CHEST_DEFS`, `SHOP_CHEST_ORDER`, `getChestUpgradeChance`, `buildChestRewards`, `renderChestSvg`): 9 distinct chest tiers (Wooden, Silver, Golden, Giant, Epic, Magic, Lightning, Mega Lightning, Legendary King), custom illustrated SVG treasure chest graphics, diminishing 1★→5★ probabilities, hard anti-exploit Gold/Gem bounds, and multi-stack card drops up to 1,300+ cards for late-game upgrades |
| `js/kings-journey.js` | Authentic Clash Royale **Königsreise (King's Journey)** & Tower Power engine (`MAX_CARD_LEVEL = 16`, `MAX_KING_LEVEL = 75`, `RARITY_START_LEVEL`, exact `TOWER_LEVEL_STATS` for Levels 1–16, `TOWER_UNLOCK_KING_LEVELS` at KL 2/4/6/8/10/14/18/22/26/30/34/38/42/54/75, `attachKingsJourneyMethods`): scrollable 75-level reward road modal (`#kings-journey-modal`) with Gold, Gems, Jokers, Chests, and King/Princess Tower level upgrades |
| `js/progression.js` | `attachProgressionMethods(ClashGame)`: Daily Card Deals + Dynamic 9-chest Shop + Drop Odds drawer, custom SVG chest slots, multi-stack Chest Opening sequence & Summary Grid, 3-tier Card Mastery, 30-tier Pass Royale, 18-milestone Trophy Road, Joker picker, card upgrades (capped at Level 16 with Tournament-Standard Level 11 stat calibration & authentic King XP), 10-slot deck builder with card removal/fast-add, `updateLobbyUI` |
| `js/battle.js` | `attachBattleMethods(ClashGame)`: `startMatch`, `initTowers` (authentic Level 1–16 Solo Tower scaling & Level 11 Tournament Standard PvP/Events), deploy validation, `deployCard`/`spawnUnit`, simulation `loop` & `update` (including Event rules for 3×/7× Elixir, Ramp-Up, Sudden Death & Mirror Decks, Host-to-Guest sync, Freeze/Tornado zones, Charge, Snare Bolas & spatial match-flow/foley SFX), targeting, combat/damage, `endMatch` (recording Event/Quest/Mastery progress, Battle Log & Firebase sync), HUD & hand rendering |
| `js/bot-ai.js` | `attachBotAIMethods(ClashGame)`, `BOT_META_DECKS`, `pickBotMetaDeck()`, `getBotSkillProfile()`, `decideBotPlay()`: Tactical Clash Royale Bot AI with 15 curated meta decks scaled by trophy range, trophy-scaled skill curve, 4-3/4-2 center building pulls, kiting heavy melee to center, Tank & Spank support assassination, Tornado King Tower activation, anti-air/swarm/tank-killer counter matrix, spell value & tower finishers, opposite-lane punish, beatdown tank-in-back + tank/support layering, counterpushing, anti-spell split cycling & smart Champion ability timing |
| `js/models-3d.js` | Procedural Three.js 3D model factory (`buildTower3D`, `buildBuilding3D`, `buildTroop3D`, `buildProjectile3D`) with shared geometry/material caches for Princess/King Towers, all 70 cards + tokens, and 3D projectiles |
| `js/renderer-3d.js` | `Arena3DRenderer` class & `ARENA_THEMES`: real-time Three.js WebGL 3D match renderer with 6 unique trophy-arena themes (including lava moat, desert bones & floating crystals), directional shadows, articulated animations, parabolic 3D projectiles, 3D spells & raycasting |
| `js/renderer.js` | `attachRendererMethods(ClashGame)`: drives `Arena3DRenderer` + `render3DHudOverlay()` (projected HP bars, shields, deploy clocks, placement rings & floating text) with themed 2D Canvas fallback |
| `js/multiplayer.js` | `setupMultiplayer(game)`: zero-setup PeerJS WebRTC P2P 1v1 lobby engine (4-digit room codes, `?join=XXXX` invite links, STUN config, mirrored deploys, live emote sync, periodic tower/clock sync, authoritative match-end, live rematch, keep-alive & disconnect handling, plus `BroadcastChannel` local fallback and real-player Leaderboard capture) |
| `js/persistence.js` | `setupCloudAndMultiplayer()`: `localStorage`, `sessionStorage`, `IndexedDB`, `window.name` save persistence (including `deckSlots`, `activeDeckSlot`, `claimedKingMilestones`, `eventState`, `dailyShopState`, `cardMastery`, `battleLog`, `hasCompletedNameSetup`); delegates multiplayer to `js/multiplayer.js` |
| `tests/test_game.py` | Automated Playwright (headless Chromium) + Node ESM syntax test suite (32 tests) |
| `.github/workflows/test.yml` | GitHub Actions CI workflow running `tests/test_game.py` on every push & PR to `main` |

---

## 3. How to Start a New Session
1. Pull/check `git status` and read this `AGENTS.md`.
2. Run the automated test suite to verify a clean baseline before editing:
   ```bash
   python3 -m unittest discover -s tests -v
   ```
3. Make changes in the appropriate module under `js/` or `styles/` (or `index.html`).
4. Bump `APP_VERSION` in `js/version.js` and the `?v=` query params in `index.html`.
5. Add or update tests in `tests/test_game.py` for any new feature or bug fix.
6. Re-run `python3 -m unittest discover -s tests -v` and confirm all tests pass with **0 console/page/HTTP errors**.
7. **Update `AGENTS.md`** (Current Status, Architecture if changed, and Open / Next Items).
8. Commit and push directly to `main`.
9. Wait/verify via `gh run list --limit 6` that both `Automated Browser & Module Tests` and `pages-build-deployment` succeed for the pushed commit, then notify the user with the live version number.

---

## 4. Current Status (Last Updated: 2026-12-19 — `v1.0.58`)
- **Completed**:
  - All core systems (`v1.0.0`–`v1.0.57`, including 90 cards, Authentic Clash Royale Match Loading Screen with staged 3D/audio pre-warming, all 9 live Clash Royale Champions with authentic mechanics & detailed 3D/2D models, Barbarian King smooth pull→slash, Multi-Champion ability buttons + 1.0s activation delay, Monk full spell projectile reflection, Tactical Clash Royale Bot AI with 15 meta decks, 12 Arenas & 31-milestone Trophy Road up to 7,500 🏆, 1:1 Clash Royale menu redesign + 3D Isometric Arena Diorama, King's Journey + Max Lv. 16 Cards + Exact Tower Levels 1–16) live and verified.
  - **Card Evolutions (`Karten-Evolutionen`) — 2 Evo Slots + 2 Champion Slots + 10 Evolutions (`v1.0.58`, `js/cards.js`, `js/progression.js`, `js/battle.js`, `js/models-3d.js`, `js/renderer-3d.js`, `js/renderer.js`, `js/multiplayer.js`, `js/clan.js`, `js/bot-ai.js`, `js/card-audio.js`, `js/i18n-data.js`, `styles/main.css`, `index.html`, `tests/test_game.py`)**:
    - **Pre-Rework Clash Royale Top-Row Deck Layout**: Top row of the 4×2 battle deck now features **2 Purple Evolution Slots (Slots 0 & 1)** AND **2 Golden Champion Slots (Slots 2 & 3)**, with Slots 4–7 as standard slots (`ensureDeckSlots()` enforces Champion placement in Slots 2–3 and auto-migrates legacy decks cleanly; Mirror Deck & bot decks aligned).
    - **Authentic Evolution Cycle System & Hand UI**: Only Evolution cards placed in **Evo Slots 0 & 1** charge cycles (1-cycle or 2-cycle). Battle hand displays royal-purple **Cycle Diamonds** above active Evo cards, pulses with `.cr-evo-card-ready` + `💎EVO` badge when ready, highlights the Next Card preview when Evo-ready, syncs `isEvolved` over Online 1v1 WebRTC, and resets cleanly after each Evolved deployment.
    - **10 Authentic Clash Royale Evolutions (`EVO_DEFS`)**:
      1. **🛡️ Evo-Ritter (`knight`, 2 Cycles)**: `+20%` HP & **`-60%` damage taken while moving** with a shimmering 3D purple shield dome.
      2. **🎆 Evo-Feuerwerkerin (`firecracker`, 2 Cycles)**: `+10%` HP; rockets & sparks leave burning purple **Spark Zones** (`evoSparkZones`, `2.5s` DoT + slow in 3D & 2D).
      3. **💀 Evo-Skelette (`skeletons`, 2 Cycles)**: Clones 1 Evolved Skeleton per melee hit up to a cap of **8** per team.
      4. **🏹 Evo-Bogenschützen (`archers`, 2 Cycles)**: **`+1.0` range** & purple **Power Shot (`+50%` damage)** against targets at `4.0–6.0` tiles.
      5. **🌪️ Evo-Walküre (`valkyrie`, 2 Cycles)**: `+10%` HP; every axe swing creates a `4.2`-tile purple **Tornado Spin** pulling & damaging both ground and air troops.
      6. **💣 Evo-Mauerbrecher (`wallbreakers`, 2 Cycles)**: `+35%` HP armored purple barrels that explode on impact or death and spawn fast 2nd-stage **Evo Wall Breaker Runners (`evo_wb_runner`)** for a second explosion!
      7. **⚡ Evo-Knall (`zap`, 2 Cycles)**: **Triple Strike** — 3 lightning waves `0.75s` apart with expanding radii (`2.5 → 3.0 → 3.5`), stunning `0.5s` each time!
      8. **🔥 Evo-Magier (`wizard`, 1 Cycle)**: Spawns with a **Fiery Shield** (`440` scaled Shield HP) that explodes on break (`3.0` rad) and knocks enemies `2.4` tiles back!
      9. **🥊 Evo-Megaritter (`megaknight`, 1 Cycle)**: **Uppercut** launches enemy ground troops (even heavy tanks!) **`3.5` tiles** back toward their King Tower + `0.45s` stun!
      10. **🦋 Evo-P.E.K.K.A (`pekka`, 1 Cycle)**: **Soul-Heal** heals & **overheals up to `130%` max HP** (with purple overheal bar & butterfly VFX) on every troop kill!
    - **3D & 2D Evolution Visuals + Card Detail Info**: Every evolved troop sports a pulsing purple 3D ground aura ring, floating spinning Evolution Crystal diamond, `💎` HUD badge, and dedicated purple Evolution showcase box (`#cd-evo-box`) in Card Detail modal.
    - Verified with **32/32** automated Playwright + Node ESM syntax tests passing.

---

## 5. Open / Next Items
- **More Card Evolutions (`Weitere Evolutionen`)**: Expand beyond the first 10 Evolutions (e.g., Royal Giant, Barbarians, Mortar, Fireball/Ice Spirit, Tesla, Battle Ram, Bomber, Goblin Giant).
- **Draft Mode (`Auswahl-Duell`)**: Pick-1-of-2 draft battles (solo & Online 1v1).
- **Online 1v1 Multiplayer enhancements (optional)**: Optional TURN relay or Firebase Realtime DB fallback if players hit strict cellular/school NAT firewalls.
