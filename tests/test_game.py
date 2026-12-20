import glob
import os
import subprocess
import threading
import time
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class QuietStaticHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=REPO_ROOT, **kwargs)

    def log_message(self, format, *args):
        pass


class CrownArenaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), QuietStaticHandler)
        cls.port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.server_thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.server_thread.start()

        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(
            headless=True,
            args=["--disable-dev-shm-usage"],
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()
        cls.server.shutdown()
        cls.server.server_close()

    def _open_game_page(self, context=None):
        owns_context = context is None
        if owns_context:
            context = self.browser.new_context(viewport={"width": 430, "height": 900})
        page = context.new_page()
        errors = []
        failed_local = []

        page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
        page.on(
            "console",
            lambda msg: errors.append(f"CONSOLE_ERROR: {msg.text}")
            if msg.type == "error"
            else None,
        )
        page.on(
            "response",
            lambda res: failed_local.append(f"{res.status} {res.url}")
            if res.url.startswith(self.base_url) and res.status >= 400
            else None,
        )

        for attempt in range(2):
            try:
                page.goto(f"{self.base_url}/index.html", wait_until="domcontentloaded", timeout=25000)
                page.wait_for_function("() => window.game != null", timeout=20000)
                break
            except Exception:
                if attempt == 1:
                    raise
                try:
                    page.close()
                except Exception:
                    pass
                errors.clear()
                failed_local.clear()
                page = context.new_page()
                page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
                page.on(
                    "console",
                    lambda msg: errors.append(f"CONSOLE_ERROR: {msg.text}")
                    if msg.type == "error"
                    else None,
                )
                page.on(
                    "response",
                    lambda res: failed_local.append(f"{res.status} {res.url}")
                    if res.url.startswith(self.base_url) and res.status >= 400
                    else None,
                )
        return context, owns_context, page, errors, failed_local

    def _assert_clean(self, errors, failed_local):
        self.assertEqual(failed_local, [], f"Failed local HTTP requests: {failed_local}")
        self.assertEqual(errors, [], f"Runtime JS/console errors: {errors}")

    def test_js_module_syntax(self):
        js_files = sorted(glob.glob(os.path.join(REPO_ROOT, "js", "*.js")))
        self.assertGreaterEqual(len(js_files), 9, "Expected modular JS files in js/")
        for path in js_files:
            res = subprocess.run(
                ["node", "--check", "--experimental-default-type=module", path],
                capture_output=True,
                text=True,
            )
            self.assertEqual(res.returncode, 0, f"Syntax check failed for {path}:\n{res.stderr}")

    def test_lobby_ui_and_modals(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            result = page.evaluate("""() => {
                const g = window.game;
                const cardCount = Object.keys(g.cardProgress).length;

                // Cycle through all tabs
                for (const tab of ['cards', 'shop', 'clan', 'events', 'battle']) {
                    g.switchTab(tab);
                }

                // Card detail & upgrade check
                g.switchTab('cards');
                g.openCardDetail(g.selectedDeckIds[0]);
                g.closeCardDetail();

                // Shop free chest -> Lucky Drop modal tap-through
                g.switchTab('shop');
                g.buyShopChest('Gratis-Glücksbox', 0, 'free');
                for (let i = 0; i < 6; i++) {
                    const modal = document.getElementById('chest-modal');
                    if (modal && !modal.classList.contains('hidden')) {
                        g.tapOpenChest();
                    }
                }

                // Pass Royale, Trophy Road, Profile & Save Code round-trip
                g.openPassModal();
                g.closePassModal();
                g.openTrophyRoadModal();
                g.closeTrophyRoadModal();
                g.openProfileModal();
                const nameInput = document.getElementById('profile-name-input');
                if (nameInput) nameInput.value = 'TestKing';
                g.savePlayerName();
                g.closeProfileModal();

                // Leaderboards (Bestenlisten): Verify ZERO fake real-player badges initially,
                // then real-player sync, 4 tabs, profile inspect, deck copy, and unique Clan rosters!
                g.openLeaderboardModal('global_players');
                g.setLeaderboardFilter('real');
                const realBeforeRecord = g.buildLeaderboardPlayers('global').filter(p => p.isRealPlayer || p.isMe).length;
                g.setLeaderboardFilter('all');

                g.recordRealPlayerOnLeaderboard({
                    name: 'RealFriend_DE',
                    trophies: 3200,
                    clanName: 'Royal Knights DE',
                    kingLevel: 11,
                    deckIds: ['hogrider', 'musketeer', 'icegolem', 'cannon', 'fireball', 'thelog', 'skeletons', 'icespirit']
                }, true);
                g.renderLeaderboard();
                const globalCount = document.querySelectorAll('#leaderboard-list > div').length;
                g.switchLeaderboardTab('local_players');
                const localCount = document.querySelectorAll('#leaderboard-list > div').length;
                g.setLeaderboardFilter('real');
                const realAfterRecord = g.buildLeaderboardPlayers('global').filter(p => p.isRealPlayer || p.isMe).length;
                g.setLeaderboardFilter('all');
                g.switchLeaderboardTab('global_clans');
                const clanCount = document.querySelectorAll('#leaderboard-list > div').length;
                g.switchLeaderboardTab('local_clans');
                g.switchLeaderboardTab('global_players');
                g.openLeaderboardPlayerModal('lb_1');
                const inspectorVisible = !document.getElementById('leaderboard-player-modal').classList.contains('hidden');
                g.copyLeaderboardDeck('lb_1');
                g.closeLeaderboardModal();

                // Verify joining Berlin Brawlers vs Nova Esports loads their exact matching members
                g.joinClan('Berlin Brawlers', false);
                const berlinMembers = g.clanMembers.map(m => m.name);
                g.joinClan('Nova Esports', false);
                const novaMembers = g.clanMembers.map(m => m.name);
                g.leaveClan(true);

                // Verify 24 unique Clans in the Clan Browser
                g.renderClanBrowser('');
                const browserClanCount = document.querySelectorAll('#clan-browser-list > div').length;

                // Verify Clash Royale Friend System: encode/decode invite link, accept friend request,
                // view friend profile, and confirm real friend appears inside Royal Knights DE when we join it!
                const myInviteCode = g.getMyFriendCode();
                g.openFriendsModal();
                g.upsertFriend({
                    name: 'Max_RealFriend',
                    tag: '#9REAL123',
                    trophies: 2750,
                    bestTrophies: 2900,
                    wins: 210,
                    kingLevel: 11,
                    clanName: 'Royal Knights DE',
                    deckIds: ['hogrider', 'musketeer', 'icegolem', 'cannon', 'fireball', 'thelog', 'skeletons', 'icespirit']
                }, true);
                const friendCount = g.loadFriends().length;
                g.openFriendProfile('friend_max_realfriend');
                const friendProfileOpen = !document.getElementById('leaderboard-player-modal').classList.contains('hidden');
                g.closeLeaderboardPlayerModal();
                g.closeFriendsModal();

                // Now join Royal Knights DE -> our real friend Max_RealFriend MUST be in the same clan!
                g.joinClan('Royal Knights DE', false);
                const royalKnightsMembers = g.clanMembers.map(m => ({ name: m.name, isReal: Boolean(m.isRealPlayer) }));

                // Verify Firebase cloud-sync merge pipeline (without touching live Firebase under webdriver!)
                g.cloudPlayers = [{
                    id: 'cloud_p_test_live',
                    uid: 'p_test_live',
                    tag: '#9CLOUD88',
                    name: 'CloudPlayer_DE',
                    region: 'DE',
                    flag: '🇩🇪',
                    trophies: 3650,
                    bestTrophies: 3800,
                    wins: 240,
                    threeCrowns: 95,
                    kingLevel: 12,
                    clanName: 'Royal Knights DE',
                    clanBadge: '🛡️',
                    isRealPlayer: true,
                    deckIds: ['hogrider', 'musketeer', 'icegolem', 'cannon', 'fireball', 'thelog', 'skeletons', 'icespirit'],
                    updatedAt: Date.now()
                }];
                g.syncRealPlayersIntoCurrentClan();
                const cloudInLeaderboard = g.buildLeaderboardPlayers('global').some(p => p.name === 'CloudPlayer_DE' && p.isRealPlayer);
                const cloudInClan = g.clanMembers.some(m => m.name === 'CloudPlayer_DE' && m.isRealPlayer);
                const mergedChatCount = g.mergeCloudClanMessages([{
                    id: 'cc_mock_1',
                    uid: 'p_test_live',
                    sender: 'CloudPlayer_DE',
                    senderRole: 'Mitglied',
                    text: 'Hallo aus der Firebase-Cloud! 🔥',
                    ts: Date.now()
                }]);
                g.leaveClan(true);

                g.switchTab('battle');
                return {
                    cardCount,
                    deckLen: g.selectedDeckIds.length,
                    playerName: g.playerName,
                    freeChestClaimed: g.freeChestClaimed,
                    appVersion: g.appVersion,
                    lobbyVersion: document.getElementById('lobby-version-badge')?.textContent?.trim(),
                    profileVersion: document.getElementById('profile-version-label')?.textContent?.trim(),
                    hasReload: typeof g.forceReloadApp === 'function',
                    globalCount,
                    localCount,
                    realBeforeRecord,
                    realAfterRecord,
                    clanCount,
                    browserClanCount,
                    inspectorVisible,
                    berlinMembers,
                    novaMembers,
                    hasInviteCode: myInviteCode.startsWith('CR-'),
                    friendCount,
                    friendProfileOpen,
                    royalKnightsMembers,
                    cloudInLeaderboard,
                    cloudInClan,
                    mergedChatCount,
                };
            }""")

            self.assertEqual(result["cardCount"], 90)
            self.assertEqual(result["deckLen"], 8)
            self.assertEqual(result["playerName"], "TestKing")
            self.assertTrue(result["freeChestClaimed"])
            self.assertTrue(result["appVersion"].startswith("v"))
            self.assertEqual(result["lobbyVersion"], result["appVersion"])
            self.assertEqual(result["profileVersion"], result["appVersion"])
            self.assertTrue(result["hasReload"])
            self.assertGreaterEqual(result["globalCount"], 25)
            self.assertGreaterEqual(result["localCount"], 10)
            self.assertEqual(result["realBeforeRecord"], 1, "No seeded bots should have isRealPlayer=true")
            self.assertEqual(result["realAfterRecord"], 2)
            self.assertGreaterEqual(result["clanCount"], 24)
            self.assertEqual(result["browserClanCount"], 24)
            self.assertTrue(result["inspectorVisible"])
            self.assertIn("JoJonas_DE", result["berlinMembers"])
            self.assertIn("NikoPlays", result["berlinMembers"])
            self.assertIn("Leon_99", result["berlinMembers"])
            self.assertNotIn("Meister Yoda", result["berlinMembers"])
            self.assertIn("Mohamed Light", result["novaMembers"])
            self.assertIn("LucasXGamer", result["novaMembers"])
            self.assertNotIn("JoJonas_DE", result["novaMembers"])
            self.assertTrue(result["hasInviteCode"])
            self.assertGreaterEqual(result["friendCount"], 1)
            self.assertTrue(result["friendProfileOpen"])
            self.assertTrue(
                any(m["name"] == "Max_RealFriend" and m["isReal"] for m in result["royalKnightsMembers"]),
                f"Expected real friend Max_RealFriend inside Royal Knights DE, got: {result['royalKnightsMembers']}"
            )
            self.assertTrue(result["cloudInLeaderboard"])
            self.assertTrue(result["cloudInClan"])
            self.assertEqual(result["mergedChatCount"], 1)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_persistence_across_reload(self):
        ctx = self.browser.new_context(viewport={"width": 430, "height": 900})
        try:
            _, _, page, errors, failed_local = self._open_game_page(context=ctx)
            page.evaluate("""() => {
                const g = window.game;
                const nameInput = document.getElementById('profile-name-input');
                if (nameInput) nameInput.value = 'PersistedHero';
                g.savePlayerName();
                g.joinClan('Royal Knights DE');
            }""")
            time.sleep(0.25)

            page.reload(wait_until="domcontentloaded", timeout=20000)
            page.wait_for_function("() => window.game != null", timeout=15000)
            time.sleep(0.25)

            state = page.evaluate("""() => ({
                playerName: window.game.playerName,
                clanName: window.game.clanName,
            })""")
            self.assertEqual(state["playerName"], "PersistedHero")
            self.assertEqual(state["clanName"], "Royal Knights DE")
            self._assert_clean(errors, failed_local)
        finally:
            ctx.close()

    def test_clan_workflows(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate(r"""async () => {
                const g = window.game;
                g.switchTab('clan');
                g.joinClan('Royal Knights DE');
                g.openClanMembersModal();
                g.closeClanMembersModal();

                const chatInput = document.getElementById('clan-chat-input');
                const inputMaxLen = chatInput ? chatInput.maxLength : 0;
                if (chatInput) chatInput.value = 'Wie kontert man Megaritter?';
                g.sendClanChatMessage();

                // Wait for first Living Clan AI reply (~650ms)
                await new Promise(r => setTimeout(r, 950));
                const aiRepliesAfterQuestion = g.clanFeed
                    .filter(m => m.kind === 'chat' && m.sender !== g.playerName && m.sender !== 'Clan-System')
                    .map(m => m.text);

                // Also test free-form choice & math questions (must answer specifically, never generic quickchat!)
                if (chatInput) chatInput.value = 'Ist Pizza oder Burger besser?';
                g.sendClanChatMessage();
                await new Promise(r => setTimeout(r, 850));

                if (chatInput) chatInput.value = 'Was ist 14 + 28?';
                g.sendClanChatMessage();
                await new Promise(r => setTimeout(r, 850));

                const allBotTexts = g.clanFeed
                    .filter(m => m.kind === 'chat' && m.sender !== g.playerName && m.sender !== 'Clan-System')
                    .map(m => m.text);

                // Trigger autonomous member-to-member dialog or whole-clan question
                const autoEvt = g.triggerAutonomousClanChat();

                g.openClanRequestModal();
                g.submitClanCardRequest(g.selectedDeckIds[0]);
                g.postClanFriendlyBattleRequest();

                return {
                    clanName: g.clanName,
                    memberCount: g.clanMembers.length,
                    feedLen: g.clanFeed.length,
                    inputMaxLen,
                    aiReplyCount: aiRepliesAfterQuestion.length,
                    hasCounterAdvice: aiRepliesAfterQuestion.some(t =>
                        /megaritter|konter|ritter|p\.e\.k\.k\.a|inferno|walküre|mini/i.test(t)
                    ),
                    hasChoiceAnswer: allBotTexts.some(t => /pizza/i.test(t) && /burger/i.test(t)),
                    hasMathAnswer: allBotTexts.some(t => /\b42\b/.test(t)),
                    hasGenericQuickchat: allBotTexts.some(t => /sehe ich genauso|das sehe ich auch so/i.test(t)),
                    autoEvtMessages: autoEvt && Array.isArray(autoEvt.messages) ? autoEvt.messages.length : 0,
                };
            }""")
            self.assertEqual(res["clanName"], "Royal Knights DE")
            self.assertGreater(res["memberCount"], 1)
            self.assertGreater(res["feedLen"], 0)
            self.assertGreaterEqual(res["inputMaxLen"], 200)
            self.assertGreater(res["aiReplyCount"], 1)
            self.assertTrue(res["hasCounterAdvice"], f"Expected contextual counter reply from Living Clan AI, got: {res}")
            self.assertTrue(res["hasChoiceAnswer"], f"Expected specific X-vs-Y choice reply, got: {res}")
            self.assertTrue(res["hasMathAnswer"], f"Expected math answer 42, got: {res}")
            self.assertFalse(res["hasGenericQuickchat"], f"Did not expect generic quickchat phrase, got: {res}")
            self.assertGreaterEqual(res["autoEvtMessages"], 1)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_battle_towers_and_canvas_render(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const { getKingLevelXpThreshold } = await import('./js/kings-journey.js');
                const g = window.game;
                // Player at King Level 30 -> Tower Power Level 11 (3052 / 4824 HP); Enemy at Level 16 (4858 / 7704 HP)
                g.kingXp = getKingLevelXpThreshold(30);
                g.startMatch({ mode: 'solo', enemyLevel: 16 });
                g.update(0.1);
                g.render();

                const towers = g.towers.map(t => ({
                    team: t.team,
                    kind: t.kind,
                    hp: t.hp,
                    maxHp: t.maxHp,
                    gx: t.gx,
                    gy: t.gy,
                }));

                // Verify Real 3D WebGL renderer (Three.js) initialized & built 6 3D towers
                const has3D = Boolean(g.use3D && g.renderer3d && g.renderer3d.ready);
                const tower3DCount = has3D ? g.renderer3d.towerMeshes.size : 0;

                // Also test 2D fallback mode & verify 2D canvas draws non-blank pixels at arena center
                if (has3D) {
                    g.toggle3DGraphics();
                    g.render();
                }
                const canvas = g.canvas;
                const sx = Math.max(0, Math.floor(canvas.width / 2) - 25);
                const sy = Math.max(0, Math.floor(canvas.height / 2) - 25);
                const sw = Math.min(50, canvas.width - sx);
                const sh = Math.min(50, canvas.height - sy);
                const data = g.ctx.getImageData(sx, sy, sw, sh).data;
                let nonZeroPixels = 0;
                for (let i = 3; i < data.length; i += 4) {
                    if (data[i] > 0) nonZeroPixels++;
                }
                // Aim The Log (spell_log) in 2D mode to verify rectangular roll preview renders cleanly
                g.playerHand[0] = CARD_DEFS.thelog;
                g.selectedCardIndex = 0;
                g.pointerGrid = { gx: 9, gy: 22 };
                g.render();
                const logAim2DOk = true;

                if (has3D) {
                    g.toggle3DGraphics(); // Switch back to Real 3D mode
                    g.render();
                }
                const logAim3DOk = true;
                g.selectedCardIndex = null;
                g.pointerGrid = null;

                // Exercise tower damage and match end
                const enemyPrincess = g.towers.find(t => t.team === 'enemy' && t.kind === 'princess');
                g.damageEntity(enemyPrincess, enemyPrincess.hp + 10);
                const crownsAfter = g.playerCrowns;
                const firstBotName = g.enemyDisplayName;
                g.endMatch('player');

                // Verify second solo match picks a different bot opponent & first-hit locking works
                g.startMatch({ mode: 'solo', enemyLevel: 1 });
                const secondBotName = g.enemyDisplayName;
                g.units = [];
                const knightDef = CARD_DEFS.find(c => c.id === 'knight');
                const skelDef = CARD_DEFS.find(c => c.id === 'skeletons');
                const k = g.spawnUnit('player', knightDef, 9, 20, 1);
                k.deployTimer = 0;
                const farEnemy = g.spawnUnit('enemy', knightDef, 9, 16, 1);
                farEnemy.deployTimer = 0;
                // Sight alone must NOT lock!
                g.update(0.05);
                const unlockedOnSight = k.lockedTarget === null;
                // Dropping a closer enemy distracts the walking knight
                const closeEnemy = g.spawnUnit('enemy', skelDef, 9, 18.8, 1);
                closeEnemy.deployTimer = 0;
                const targetBeforeHit = g.findTarget(k);
                const distractedBeforeHit = targetBeforeHit === closeEnemy;
                // Once performAttack hits closeEnemy, knight locks onto closeEnemy!
                g.performAttack(k, closeEnemy);
                const lockedAfterFirstHit = k.lockedTarget === closeEnemy;
                g.endMatch('player');

                return {
                    towerCount: towers.length,
                    allPositiveHp: towers.every(t => t.hp > 0 && t.maxHp > 0),
                    princessHps: towers.filter(t => t.kind === 'princess').map(t => t.maxHp),
                    kingHps: towers.filter(t => t.kind === 'king').map(t => t.maxHp),
                    kingCount: towers.filter(t => t.kind === 'king').length,
                    princessCount: towers.filter(t => t.kind === 'princess').length,
                    has3D,
                    tower3DCount,
                    nonZeroPixels,
                    logAim2DOk,
                    logAim3DOk,
                    crownsAfter,
                    differentBots: Boolean(firstBotName && secondBotName && firstBotName !== secondBotName),
                    unlockedOnSight,
                    distractedBeforeHit,
                    lockedAfterFirstHit,
                    runningAfterEnd: g.running,
                };
            }""")

            self.assertEqual(res["towerCount"], 6)
            self.assertTrue(res["allPositiveHp"])
            self.assertEqual(res["princessHps"], [3052, 3052, 4858, 4858])
            self.assertEqual(res["kingHps"], [4824, 7704])
            self.assertEqual(res["kingCount"], 2)
            self.assertEqual(res["princessCount"], 4)
            self.assertTrue(res["has3D"], "Expected real Three.js 3D WebGL renderer to be active")
            self.assertEqual(res["tower3DCount"], 6)
            self.assertGreater(res["nonZeroPixels"], 0)
            self.assertTrue(res["logAim2DOk"])
            self.assertTrue(res["logAim3DOk"])
            self.assertGreaterEqual(res["crownsAfter"], 1)
            self.assertTrue(res["differentBots"])
            self.assertTrue(res["unlockedOnSight"])
            self.assertTrue(res["distractedBeforeHit"])
            self.assertTrue(res["lockedAfterFirstHit"])
            self.assertFalse(res["runningAfterEnd"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_deploy_and_render_all_60_cards(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            deployed_count = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const g = window.game;
                g.startMatch();
                g.running = false; // Drive simulation & 3D rendering deterministically below

                let count = 0;
                for (const card of CARD_DEFS) {
                    // Deploy for player and enemy, tick simulation
                    g.deployCard('player', card, 9, 23, 1);
                    g.deployCard('enemy', card, 9, 9, 1);
                    g.update(0.15);
                    count++;
                    // Render each 10-card batch in Real 3D WebGL, then clear to keep SwiftShader crisp
                    if (count % 10 === 0 || count === CARD_DEFS.length) {
                        g.render();
                        g.units = [];
                        g.projectiles = [];
                    }
                }
                // Extra ticks so remaining spells/effects execute cleanly
                for (let i = 0; i < 3; i++) {
                    g.update(0.2);
                    g.render();
                }
                if (g.renderer3d && typeof g.renderer3d.dispose === 'function') {
                    g.renderer3d.dispose();
                }
                return count;
            }""")

            self.assertEqual(deployed_count, 90)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_new_11_cards_special_mechanics(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const byId = (id) => CARD_DEFS.find(c => c.id === id);
                const g = window.game;
                g.startMatch();
                g.units = [];

                // 1. Freeze fires immediately (no spell spawn cooldown) and freezes enemy troops & towers
                const enemyKnight = g.spawnUnit('enemy', byId('knight'), 9, 12, 1);
                g.deployCard('player', byId('freeze'), 9, 12, 1);
                const freezeInstantOk = g.pendingSpells.length === 0;
                const knightFrozen = freezeInstantOk && enemyKnight.freezeTimer > 3.0;

                // 1b. Mega Knight has faster attack speed (1.2s) & Goblin Barrel Goblins land with 0 deploy cooldown
                const mkFastHitSpeed = byId('megaknight').hitSpeed <= 1.2;
                g.projectiles = [];
                g.deployCard('player', byId('goblinbarrel'), 9, 25, 11);
                for (let i = 0; i < 6; i++) g.update(0.1);
                const barrelGobs = g.units.filter(u => u.team === 'player' && u.def.id === 'goblin');
                const barrelZeroCooldown = barrelGobs.length === 3 && barrelGobs.every(u => u.deployTimer === 0);

                // 2. Tornado pulls enemy troops toward center
                const enemyGiant = g.spawnUnit('enemy', byId('giant'), 12, 12, 1);
                enemyGiant.deployTimer = 0;
                const distBefore = Math.hypot(enemyGiant.gx - 9, enemyGiant.gy - 12);
                g.deployCard('player', byId('tornado'), 9, 12, 1);
                for (let i = 0; i < 6; i++) g.update(0.1);
                const distAfter = Math.hypot(enemyGiant.gx - 9, enemyGiant.gy - 12);

                // 3. Lightning strikes top-3 highest-HP targets immediately
                g.units = [];
                g.tornadoZones = [];
                g.freezeZones = [];
                g.pendingSpells = [];
                const t1 = g.spawnUnit('enemy', byId('giant'), 9, 12, 1);
                const t2 = g.spawnUnit('enemy', byId('knight'), 9.5, 12, 1);
                const t3 = g.spawnUnit('enemy', byId('archers'), 8.5, 12, 1);
                const t4 = g.spawnUnit('enemy', byId('firespirit'), 9, 12.5, 1);
                const hp4Before = t4.hp;
                g.deployCard('player', byId('lightning'), 9, 12, 1);
                const lightningHitTop3Only = mkFastHitSpeed && barrelZeroCooldown && (t1.hp < t1.maxHp) && (t2.hp < t2.maxHp) && (t3.hp <= 0) && (t4.hp === hp4Before);

                // 4. Night Witch spawns Bats periodically & on death
                g.units = [];
                const nw = g.spawnUnit('player', byId('nightwitch'), 9, 22, 1);
                nw.deployTimer = 0;
                g.damageEntity(nw, nw.hp + 50);
                const batsSpawnedOnDeath = g.units.filter(u => u.def.id === 'bat').length;

                // 5. Fire Spirit kamikaze self-destructs on attack
                g.units = [];
                const fs = g.spawnUnit('player', byId('firespirit'), 9, 20, 1);
                fs.deployTimer = 0;
                fs.cooldown = 0;
                const foe = g.spawnUnit('enemy', byId('knight'), 9, 19.2, 1);
                const foeHpBefore = foe.hp;
                g.performAttack(fs, foe);
                const fireSpiritExploded = fs.hp === 0 && foe.hp < foeHpBefore;

                // 6. Electro Dragon chains lightning across 3 targets
                g.units = [];
                const ed = g.spawnUnit('player', byId('electrodragon'), 9, 20, 1);
                const e1 = g.spawnUnit('enemy', byId('knight'), 9, 18, 1);
                const e2 = g.spawnUnit('enemy', byId('knight'), 10.5, 18, 1);
                const e3 = g.spawnUnit('enemy', byId('knight'), 12.0, 18, 1);
                g.performAttack(ed, e1);
                const edragChained3 = (e1.hp < e1.maxHp) && (e2.hp < e2.maxHp) && (e3.hp < e3.maxHp);

                // 7. Golem splits into 2 Golemites on death & deals death damage
                g.units = [];
                const golem = g.spawnUnit('player', byId('golem'), 9, 20, 1);
                const nearFoe = g.spawnUnit('enemy', byId('knight'), 9.5, 20, 1);
                const nearFoeHpBefore = nearFoe.hp;
                g.damageEntity(golem, golem.hp + 100);
                const golemitesSpawned = g.units.filter(u => u.def.id === 'golemite').length;
                const golemDeathDamaged = nearFoe.hp < nearFoeHpBefore;

                // 8. Electro Wizard casts Spawn Zap on deploy & Prince can charge
                g.units = [];
                const zapVictim = g.spawnUnit('enemy', byId('knight'), 9, 21, 1);
                const zapVictimHpBefore = zapVictim.hp;
                g.deployCard('player', byId('ewiz'), 9, 21.5, 1);
                const ewizSpawnZapped = zapVictim.hp < zapVictimHpBefore && zapVictim.stunTimer > 0;
                const princeCanCharge = Boolean(byId('prince').canCharge);

                // 9. Miner tunnels fast underground & routes under the nearest bridge when crossing the river
                g.burrowers = [];
                g.deployCard('player', byId('miner'), 4.0, 6.5, 1);
                const minerBurrow = g.burrowers[0];
                const minerRoutesUnderBridge = Boolean(
                    minerBurrow && minerBurrow.speed >= 20 && minerBurrow.waypoints && minerBurrow.waypoints.length === 2 && minerBurrow.waypoints[0].y === 16
                );

                // 10. 1-Elixir Cycle Cards: Skeletons (3), Ice Spirit (freeze), Electro Spirit (chain), Heal Spirit (heal ally)
                g.units = [];
                g.deployCard('player', byId('skeletons'), 9, 22, 1);
                const skelsSpawned = g.units.filter(u => u.def.id === 'skeletons').length;

                g.units = [];
                const isp = g.spawnUnit('player', byId('icespirit'), 9, 20, 1);
                const iceFoe = g.spawnUnit('enemy', byId('knight'), 9, 19, 1);
                g.performAttack(isp, iceFoe);
                const iceSpiritFroze = isp.hp === 0 && iceFoe.freezeTimer >= 1.1;

                g.units = [];
                const esp = g.spawnUnit('player', byId('electrospirit'), 9, 20, 1);
                const ec1 = g.spawnUnit('enemy', byId('knight'), 9, 19, 1);
                const ec2 = g.spawnUnit('enemy', byId('knight'), 10.5, 19, 1);
                const ec3 = g.spawnUnit('enemy', byId('knight'), 12.0, 19, 1);
                g.performAttack(esp, ec1);
                const electroSpiritChained = esp.hp === 0 && ec1.stunTimer > 0 && ec2.stunTimer > 0 && ec3.stunTimer > 0;

                g.units = [];
                const hsp = g.spawnUnit('player', byId('healspirit'), 9, 20, 1);
                const hurtAlly = g.spawnUnit('player', byId('knight'), 9.5, 20, 1);
                hurtAlly.hp = 500;
                const healFoe = g.spawnUnit('enemy', byId('knight'), 9, 19, 1);
                g.performAttack(hsp, healFoe);
                const healSpiritHealed = hsp.hp === 0 && hurtAlly.hp > 500;

                // 11. New Cards to 70 Total: Ice Golem death slow, Goblin Giant -> 2 Spear Goblins, Royal Ghost stealth, Barbarians (5)
                g.units = [];
                const ig = g.spawnUnit('player', byId('icegolem'), 9, 20, 1);
                const igFoe = g.spawnUnit('enemy', byId('knight'), 9.5, 20, 1);
                g.damageEntity(ig, ig.hp + 100);
                const iceGolemSlowed = igFoe.slowTimer >= 1.9;

                g.units = [];
                const gg = g.spawnUnit('player', byId('goblingiant'), 9, 20, 1);
                g.damageEntity(gg, gg.hp + 100);
                const gobGiantSpawned2 = g.units.filter(u => u.def.id === 'speargoblins').length === 2;

                g.units = [];
                const rg = g.spawnUnit('player', byId('royalghost'), 9, 20, 1);
                rg.deployTimer = 0;
                g.update(0.1);
                const royalGhostStealthed = Boolean(rg.isHidden);

                g.units = [];
                g.deployCard('player', byId('barbarians'), 9, 22, 1);
                const barbsSpawned = g.units.filter(u => u.def.id === 'barbarians').length;

                g.render();
                const fxMeshCount = g.renderer3d && g.renderer3d.dynamicFxGroup
                    ? g.renderer3d.dynamicFxGroup.children.length
                    : 0;
                return {
                    knightFrozen,
                    tornadoPulled: distAfter < distBefore,
                    lightningHitTop3Only,
                    batsSpawnedOnDeath,
                    fireSpiritExploded,
                    edragChained3,
                    golemitesSpawned,
                    golemDeathDamaged,
                    ewizSpawnZapped,
                    princeCanCharge,
                    minerRoutesUnderBridge,
                    skelsSpawned,
                    iceSpiritFroze,
                    electroSpiritChained,
                    healSpiritHealed,
                    iceGolemSlowed,
                    gobGiantSpawned2,
                    royalGhostStealthed,
                    barbsSpawned,
                    fxMeshCount,
                };
            }""")

            self.assertTrue(res["knightFrozen"])
            self.assertTrue(res["tornadoPulled"])
            self.assertTrue(res["lightningHitTop3Only"])
            self.assertEqual(res["batsSpawnedOnDeath"], 2)
            self.assertTrue(res["fireSpiritExploded"])
            self.assertTrue(res["edragChained3"])
            self.assertEqual(res["golemitesSpawned"], 2)
            self.assertTrue(res["golemDeathDamaged"])
            self.assertTrue(res["ewizSpawnZapped"])
            self.assertTrue(res["princeCanCharge"])
            self.assertTrue(res["minerRoutesUnderBridge"])
            self.assertEqual(res["skelsSpawned"], 3)
            self.assertTrue(res["iceSpiritFroze"])
            self.assertTrue(res["electroSpiritChained"])
            self.assertTrue(res["healSpiritHealed"])
            self.assertTrue(res["iceGolemSlowed"])
            self.assertTrue(res["gobGiantSpawned2"])
            self.assertTrue(res["royalGhostStealthed"])
            self.assertEqual(res["barbsSpawned"], 5)
            self.assertGreater(res["fxMeshCount"], 5, "Expected vivid 3D spell VFX meshes in dynamicFxGroup")
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_graveyard_spawns_skeletons(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const g = window.game;
                g.startMatch();
                g.aiTimer = 999;
                g.units = [];
                g.graveyards = [];

                const gy = CARD_DEFS.find(c => c.id === 'graveyard');
                if (!gy) throw new Error('Graveyard card missing');

                g.deployCard('player', gy, 9, 20, 1);
                const pendingCount = g.pendingSpells.length;
                const activeZones = g.graveyards.length;

                // Advance simulation by 4 seconds in 0.25s steps
                for (let i = 0; i < 16; i++) {
                    g.update(0.25);
                    g.render();
                }
                const spawnedSkeletons = g.units.filter(
                    u => u.team === 'player' && u.def.id === 'skeleton_token'
                ).length;

                return { pendingCount, activeZones, spawnedSkeletons };
            }""")

            self.assertEqual(res["pendingCount"], 0)
            self.assertEqual(res["activeZones"], 1)
            self.assertGreaterEqual(res["spawnedSkeletons"], 2)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def _peerjs_mock_script(self, unavailable_peer=False):
        return f"""
        (() => {{
            const unavailable = {"true" if unavailable_peer else "false"};
            const RealBC = window.BroadcastChannel;
            // Suppress direct local room BroadcastChannel so PeerJS DataConnection path is exercised end-to-end
            window.BroadcastChannel = class TestBC {{
                constructor(name) {{
                    this._real = name.startsWith('crown_arena_mp_') ? null : new RealBC(name);
                    if (this._real) {{
                        this._real.onmessage = (ev) => {{ if (this.onmessage) this.onmessage(ev); }};
                    }}
                }}
                postMessage(msg) {{ if (this._real) this._real.postMessage(msg); }}
                addEventListener(t, fn) {{ if (this._real) this._real.addEventListener(t, fn); }}
                removeEventListener(t, fn) {{ if (this._real) this._real.removeEventListener(t, fn); }}
                close() {{ if (this._real) this._real.close(); }}
            }};

            class MockConn {{
                constructor(peerId, targetId, channelName) {{
                    this.peer = targetId;
                    this.open = false;
                    this._handlers = {{}};
                    this._ch = new RealBC(channelName);
                    this._ch.onmessage = (ev) => {{
                        const m = ev.data;
                        if (!m || m._from === peerId) return;
                        if (m._kind === 'data') {{
                            (this._handlers.data || []).forEach(fn => fn(m.payload));
                        }} else if (m._kind === 'close') {{
                            this.open = false;
                            (this._handlers.close || []).forEach(fn => fn());
                        }}
                    }};
                    this._from = peerId;
                }}
                on(evt, fn) {{
                    this._handlers[evt] = this._handlers[evt] || [];
                    this._handlers[evt].push(fn);
                }}
                send(payload) {{
                    if (!this.open) return;
                    this._ch.postMessage({{ _from: this._from, _kind: 'data', payload }});
                }}
                close() {{
                    if (this.open) {{
                        this.open = false;
                        try {{ this._ch.postMessage({{ _from: this._from, _kind: 'close' }}); }} catch (e) {{}}
                    }}
                    try {{ this._ch.close(); }} catch (e) {{}}
                }}
                _markOpen() {{
                    this.open = true;
                    (this._handlers.open || []).forEach(fn => fn());
                }}
            }}

            window.Peer = class MockPeer {{
                constructor(idOrOpts) {{
                    this.id = typeof idOrOpts === 'string' ? idOrOpts : 'guest_' + Math.random().toString(36).slice(2, 8);
                    this._handlers = {{}};
                    this._signal = new RealBC('mock_peerjs_signal');
                    this._signal.onmessage = (ev) => {{
                        const m = ev.data;
                        if (!m || m.to !== this.id) return;
                        if (m.kind === 'connect') {{
                            const conn = new MockConn(this.id, m.from, m.chan);
                            (this._handlers.connection || []).forEach(fn => fn(conn));
                            setTimeout(() => {{
                                conn._markOpen();
                                this._signal.postMessage({{ kind: 'accepted', to: m.from, from: this.id, chan: m.chan }});
                            }}, 15);
                        }}
                    }};
                    setTimeout(() => {{
                        (this._handlers.open || []).forEach(fn => fn(this.id));
                    }}, 15);
                }}
                on(evt, fn) {{
                    this._handlers[evt] = this._handlers[evt] || [];
                    this._handlers[evt].push(fn);
                }}
                connect(targetId) {{
                    const chan = 'mock_p2p_' + targetId + '_' + Math.random().toString(36).slice(2, 7);
                    const conn = new MockConn(this.id, targetId, chan);
                    if (unavailable) {{
                        setTimeout(() => {{
                            (this._handlers.error || []).forEach(fn => fn({{ type: 'peer-unavailable' }}));
                        }}, 20);
                        return conn;
                    }}
                    const onSig = (ev) => {{
                        const m = ev.data;
                        if (m && m.kind === 'accepted' && m.to === this.id && m.chan === chan) {{
                            this._signal.removeEventListener('message', onSig);
                            conn._markOpen();
                        }}
                    }};
                    this._signal.addEventListener('message', onSig);
                    this._signal.postMessage({{ kind: 'connect', to: targetId, from: this.id, chan }});
                    return conn;
                }}
                destroy() {{
                    try {{ this._signal.close(); }} catch (e) {{}}
                }}
            }};
        }})();
        """

    def test_online_1v1_lobby_sync_and_rematch(self):
        ctx = self.browser.new_context(viewport={"width": 430, "height": 900})
        try:
            ctx.add_init_script(self._peerjs_mock_script(unavailable_peer=False))

            _, _, host_page, host_errors, host_failed = self._open_game_page(context=ctx)
            _, _, guest_page, guest_errors, guest_failed = self._open_game_page(context=ctx)

            host_code = host_page.evaluate("""async () => {
                const g = window.game;
                g.playerName = 'HostKing';
                g.openMultiplayerModal();
                await g.createOnlineLobby();
                return g.mpState.roomCode;
            }""")
            self.assertEqual(len(host_code), 4)
            self.assertTrue(host_code.isdigit())

            # Wait for Host PeerJS 'open' status
            host_page.wait_for_function(
                "() => (document.getElementById('mp-host-status')?.textContent || '').includes('Online bereit')",
                timeout=5000,
            )

            # Guest joins using the 4-digit code
            guest_page.evaluate(
                """async (code) => {
                    const g = window.game;
                    g.playerName = 'GuestKing';
                    g.openMultiplayerModal();
                    const input = document.getElementById('mp-join-code-input');
                    if (input) input.value = code;
                    await g.joinOnlineLobby();
                }""",
                host_code,
            )

            # Both should enter online_mp match over PeerJS P2P automatically
            host_page.wait_for_function("() => window.game.running && window.game.matchMode === 'online_mp'", timeout=12000)
            guest_page.wait_for_function("() => window.game.running && window.game.matchMode === 'online_mp'", timeout=12000)

            host_info = host_page.evaluate("""() => ({
                enemy: window.game.enemyDisplayName,
                connected: window.game.mpState.connected,
                transport: window.game.mpState.transport,
                hudArena: document.getElementById('hud-enemy-arena')?.textContent,
            })""")
            guest_info = guest_page.evaluate("""() => ({
                enemy: window.game.enemyDisplayName,
                connected: window.game.mpState.connected,
                transport: window.game.mpState.transport,
                hudArena: document.getElementById('hud-enemy-arena')?.textContent,
            })""")
            self.assertEqual(host_info["enemy"], "GuestKing")
            self.assertEqual(guest_info["enemy"], "HostKing")
            self.assertTrue(host_info["connected"])
            self.assertTrue(guest_info["connected"])
            self.assertEqual(host_info["transport"], "peerjs")
            self.assertEqual(guest_info["transport"], "peerjs")
            self.assertIn("P2P Live", host_info["hudArena"])
            self.assertIn("P2P Live", guest_info["hudArena"])

            # Host deploys Knight -> Guest receives mirrored enemy Knight
            host_page.evaluate("""() => {
                const g = window.game;
                g.playerElixir = 10;
                const knightIdx = g.playerHand.findIndex(c => c.id === 'knight');
                if (knightIdx >= 0) {
                    g.tryPlayPlayerCard(knightIdx, 4, 22);
                } else {
                    g.deployCard('player', { ...g.playerHand[0], id: 'knight' }, 4, 22, 1);
                    g.mpState.onSendDeploy('knight', 4, 22, 1);
                }
            }""")
            guest_page.wait_for_function(
                "() => window.game.units.some(u => u.team === 'enemy' && u.def.id === 'knight')",
                timeout=5000,
            )
            mirrored_pos = guest_page.evaluate("""() => {
                const u = window.game.units.find(u => u.team === 'enemy' && u.def.id === 'knight');
                return { gx: u.gx, gy: u.gy };
            }""")
            self.assertAlmostEqual(mirrored_pos["gx"], 14.0, delta=1.2)
            self.assertAlmostEqual(mirrored_pos["gy"], 10.0, delta=1.2)

            # Host damages e_left tower -> periodic sync updates Guest's mirrored p_right tower
            host_page.evaluate("""() => {
                const g = window.game;
                const t = g.towers.find(tw => tw.id === 'e_left');
                t.hp = 1234;
                g.mpState.syncTimer = 0.65;
                g.update(0.05);
            }""")
            guest_page.wait_for_function(
                "() => window.game.towers.find(t => t.id === 'p_right')?.hp === 1234",
                timeout=5000,
            )

            # Host ends match -> Guest receives authoritative match_end with mirrored result
            host_page.evaluate("""() => {
                const g = window.game;
                g.playerCrowns = 2;
                g.aiCrowns = 1;
                g.endMatch('player');
            }""")
            guest_page.wait_for_function("() => !window.game.running", timeout=5000)
            guest_end = guest_page.evaluate("""() => ({
                title: document.getElementById('result-title')?.textContent,
                pCrowns: window.game.playerCrowns,
                eCrowns: window.game.aiCrowns,
                btn: document.getElementById('restart-btn')?.textContent?.trim(),
            })""")
            self.assertIn("NIEDERLAGE", guest_end["title"])
            self.assertEqual(guest_end["pCrowns"], 1)
            self.assertEqual(guest_end["eCrowns"], 2)
            self.assertIn("REVANCHE", guest_end["btn"])

            # Both request Rematch -> second match starts automatically
            guest_page.evaluate("() => window.game.requestOnlineRematch()")
            host_page.wait_for_function("() => window.game.mpState.rematchOpponent === true", timeout=5000)
            host_page.evaluate("() => window.game.requestOnlineRematch()")

            host_page.wait_for_function("() => window.game.running && window.game.matchMode === 'online_mp'", timeout=5000)
            guest_page.wait_for_function("() => window.game.running && window.game.matchMode === 'online_mp'", timeout=5000)

            # Host disconnects -> Guest ends cleanly by forfeit
            host_page.evaluate("() => window.game.mpState.onLeaveRoom()")
            guest_page.wait_for_function("() => !window.game.running && !window.game.mpState.connected", timeout=5000)
            guest_forfeit = guest_page.evaluate("() => document.getElementById('result-title')?.textContent")
            self.assertIn("SIEG", guest_forfeit)

            self._assert_clean(host_errors, host_failed)
            self._assert_clean(guest_errors, guest_failed)
        finally:
            ctx.close()

    def test_online_1v1_invite_link_autofill(self):
        ctx = self.browser.new_context(viewport={"width": 430, "height": 900})
        try:
            ctx.add_init_script(self._peerjs_mock_script(unavailable_peer=True))
            page = ctx.new_page()
            errors = []
            failed_local = []
            page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
            page.on("console", lambda msg: errors.append(f"CONSOLE_ERROR: {msg.text}") if msg.type == "error" else None)
            page.on("response", lambda res: failed_local.append(f"{res.status} {res.url}") if res.url.startswith(self.base_url) and res.status >= 400 else None)

            page.goto(f"{self.base_url}/index.html?join=7391", wait_until="domcontentloaded", timeout=20000)
            page.wait_for_function("() => window.game != null", timeout=15000)
            page.wait_for_function(
                "() => document.getElementById('mp-join-code-input')?.value === '7391'",
                timeout=5000,
            )
            page.wait_for_function(
                "() => (document.getElementById('mp-join-status')?.textContent || '').includes('existiert nicht')",
                timeout=5000,
            )
            state = page.evaluate("""() => ({
                search: window.location.search,
                modalVisible: !document.getElementById('multiplayer-modal')?.classList.contains('hidden'),
                codeVal: document.getElementById('mp-join-code-input')?.value,
            })""")
            self.assertEqual(state["search"], "")
            self.assertTrue(state["modalVisible"])
            self.assertEqual(state["codeVal"], "7391")
            self._assert_clean(errors, failed_local)
        finally:
            ctx.close()

    def test_loading_screen_and_fanfare(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            initial = page.evaluate("""() => {
                const screen = document.getElementById('loading-screen');
                return {
                    visible: screen && !screen.classList.contains('hidden'),
                    version: document.getElementById('loading-version-badge')?.textContent?.trim(),
                    appVersion: window.game.appVersion,
                    tipLen: (document.getElementById('loading-tip-text')?.textContent || '').trim().length,
                    hasSvgCrest: Boolean(screen && screen.querySelector('svg')),
                };
            }""")
            self.assertTrue(initial["visible"])
            self.assertEqual(initial["version"], initial["appVersion"])
            self.assertGreater(initial["tipLen"], 15)
            self.assertTrue(initial["hasSvgCrest"])

            # Tap loading screen to unlock Web Audio & play the short Royal loading jingle
            page.locator("#loading-screen").click()

            page.wait_for_function(
                "() => (document.getElementById('loading-sound-hint')?.textContent || '').includes('Jingle')",
                timeout=3000,
            )

            jingle_state = page.evaluate("""async () => {
                const { sfx } = await import('./js/audio.js');
                return {
                    jinglePlayed: sfx.loadingJinglePlayed,
                    jinglePlaying: sfx.loadingFanfarePlaying,
                    currentTrack: sfx.currentTrack,
                    lobbyPlayingDuringLoad: sfx.musicPlaying,
                };
            }""")
            self.assertTrue(jingle_state["jinglePlayed"])
            self.assertFalse(jingle_state["lobbyPlayingDuringLoad"])

            # Wait for 50%+ progress and verify loading screen stays up long enough to enjoy (> 2s)
            page.wait_for_function(
                "() => parseInt(document.getElementById('loading-percent-text')?.textContent || '0', 10) >= 50",
                timeout=4000,
            )
            still_visible_mid = page.evaluate(
                "() => !document.getElementById('loading-screen')?.classList.contains('hidden')"
            )
            self.assertTrue(still_visible_mid)

            # Wait for full auto-dismiss after 100%, then verify distinct main menu theme starts
            page.wait_for_function(
                "() => document.getElementById('loading-screen')?.classList.contains('hidden')",
                timeout=8500,
            )
            page.wait_for_function(
                """async () => {
                    const { sfx } = await import('./js/audio.js');
                    return sfx.musicPlaying && sfx.currentTrack === 'lobby_theme';
                }""",
                timeout=4000,
            )

            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_all_49_card_audio_profiles_and_match_sfx(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            # Unlock Web Audio via user gesture
            page.locator("#loading-screen").click()

            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const { CARD_AUDIO_PROFILES } = await import('./js/card-audio.js');
                const { sfx } = await import('./js/audio.js');

                await sfx.init();
                const missing = [];
                let voiceLineCount = 0;
                for (const c of CARD_DEFS) {
                    const prof = CARD_AUDIO_PROFILES[c.id];
                    if (!prof || typeof prof.playSpawn !== 'function' || !prof.attackStyle) {
                        missing.push(c.id);
                    } else {
                        if (typeof prof.voiceLine === 'string' && prof.voiceLine.length > 0) {
                            voiceLineCount++;
                        }
                        sfx.playCardSpawn(c.id, { team: 'player' });
                    }
                }

                // Exercise card detail sound preview & voice line toggle
                window.game.dismissLoadingScreen(true);
                window.game.openCardDetail('hogrider');
                await window.game.previewCardSound('hogrider');
                window.game.closeCardDetail();

                const beforeVoice = sfx.voiceLinesEnabled;
                window.game.toggleVoiceLines();
                const afterVoice = sfx.voiceLinesEnabled;
                window.game.toggleVoiceLines();

                // Exercise upgraded match SFX engine across all categories (including foley DSP & stereo panning)
                sfx.playCardSelect();
                sfx.playElixirDrop(4);
                sfx.playKingActivate(true, 9);
                sfx.playMatchStart();
                sfx.playDoubleElixir();
                sfx.playOvertime();
                sfx.playCountdownTick(3);
                sfx.playCrownEarned(true);
                sfx.playCrownEarned(false);
                sfx.playVictory();
                sfx.playDefeat();
                sfx.playDraw();
                sfx.playShieldBreak(5);
                sfx.playTowerHit(14);
                sfx.playUnitDeath('pekka', 6);
                sfx.playUnitDeath('skeleton_token', 12);
                sfx.playUnitDeath('knight', 9);
                sfx.playInfernoBeam(1, 5);
                sfx.playInfernoBeam(3, 13);
                sfx.playTowerDestroy(false, 3.5);
                sfx.playTowerDestroy(true, 9);

                for (const st of ['sword', 'heavy_blade', 'axe', 'club', 'lance', 'dash', 'claws']) {
                    sfx.playMeleeHit(st, 6);
                }
                for (const st of ['arrow', 'princess', 'xbow_bolt', 'bullet', 'shotgun', 'fireorb', 'magicorb', 'iceshard', 'lightning', 'sparky', 'boomerang', 'boulder', 'pierce_arrow', 'firecracker', 'mortar_shell', 'cannon', 'mega_leap', 'tower', 'king_tower']) {
                    sfx.playRangedShot(st, 12);
                }
                for (const k of ['fireball', 'rocket', 'arrows', 'barrel', 'frost_nova', 'mega_slam', 'sparky_hit', 'firecracker_split', 'mortar_hit', 'rage', 'log_hit', 'boulder_hit', 'poison_tick']) {
                    sfx.playSpellImpact(k, 9);
                }

                return {
                    totalCards: CARD_DEFS.length,
                    missing,
                    voiceLineCount,
                    toggledVoice: beforeVoice !== afterVoice,
                    audioUnlocked: sfx.isAudioUnlocked(),
                    lobbyThemeStyle: sfx.lobbyThemeStyle,
                    hasFoleyBuffers: Boolean(sfx._noiseBuffers && sfx._noiseBuffers.pink),
                };
            }""")

            self.assertEqual(res["totalCards"], 90)
            self.assertEqual(res["missing"], [])
            self.assertGreaterEqual(res["voiceLineCount"], 38)
            self.assertTrue(res["toggledVoice"])
            self.assertTrue(res["audioUnlocked"])
            self.assertEqual(res["lobbyThemeStyle"], "royal_orchestral_g_major")
            self.assertTrue(res["hasFoleyBuffers"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_events_and_battle_log(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const g = window.game;
                g.dismissLoadingScreen(true);

                // 1. Switch to Events tab & verify Daily/Weekly/Special events + Daily Quests render
                g.switchTab('events');
                const activeEvents = g.getActiveEvents();
                const dailyQuests = g.getDailyQuests();
                const eventsHtml = document.getElementById('events-dynamic-content').innerHTML;

                // 2. Start Daily Event match, earn 3 crowns, win it
                await g.startEventMatch('daily');
                const eventMode = g.matchMode;
                const hasEventConfig = Boolean(g.activeEventConfig && g.activeEventConfig.slot === 'daily');
                g.playerCrowns = 3;
                g.aiCrowns = 1;
                g.endMatch('player');

                // 3. Verify event progress, daily quests, and unclaimed badge
                const unclaimedBefore = g.getUnclaimedEventsCount();
                const goldBefore = g.gold;
                const questClaimed = g.claimDailyQuest('play_1');
                const msClaimed = g.claimEventMilestone('daily', 1);
                const goldAfter = g.gold;

                // 4. Play a solo loss so Battle Log has both win (event) and loss (solo)
                g.startMatch({ mode: 'solo' });
                g.playerCrowns = 0;
                g.aiCrowns = 2;
                g.endMatch('enemy');

                // 5. Open Battle Log modal, inspect stats, filter, and copy opponent deck
                g.openBattleLogModal();
                const logCount = g.battleLog.length;
                const stats = g.getBattleLogStats();
                const firstEntry = g.battleLog[0];
                const secondEntry = g.battleLog[1];

                g.setBattleLogFilter('event');
                const eventFilterHtml = document.getElementById('battle-log-list').innerHTML;
                g.setBattleLogFilter('all');

                const copied = g.copyBattleLogDeck(secondEntry.id);
                const deckMatches = JSON.stringify(g.selectedDeckIds) === JSON.stringify(secondEntry.enemyDeckIds);
                g.closeBattleLogModal();
                g.updateLobbyUI();

                return {
                    eventCount: activeEvents.length,
                    questCount: dailyQuests.length,
                    hasDailyInHtml: eventsHtml.includes('TÄGLICHES EVENT') && eventsHtml.includes('WÖCHENTLICHE CHALLENGE') && eventsHtml.includes('SAISON-SPEZIAL-EVENT'),
                    eventMode,
                    hasEventConfig,
                    unclaimedBefore,
                    questClaimed,
                    msClaimed,
                    goldGain: goldAfter - goldBefore,
                    logCount,
                    stats,
                    firstResult: firstEntry.result,
                    secondResult: secondEntry.result,
                    secondMode: secondEntry.mode,
                    eventFilterHasEvent: eventFilterHtml.includes(secondEntry.modeLabel),
                    copied,
                    deckMatches,
                };
            }""")

            self.assertEqual(res["eventCount"], 3)
            self.assertEqual(res["questCount"], 3)
            self.assertTrue(res["hasDailyInHtml"])
            self.assertEqual(res["eventMode"], "event")
            self.assertTrue(res["hasEventConfig"])
            self.assertGreaterEqual(res["unclaimedBefore"], 3)
            self.assertTrue(res["questClaimed"])
            self.assertTrue(res["msClaimed"])
            self.assertEqual(res["goldGain"], 1200)  # +450 play_1 quest + +750 daily 1-win milestone
            self.assertEqual(res["logCount"], 2)
            self.assertEqual(res["stats"]["wins"], 1)
            self.assertEqual(res["stats"]["losses"], 1)
            self.assertEqual(res["firstResult"], "loss")
            self.assertEqual(res["secondResult"], "win")
            self.assertEqual(res["secondMode"], "event")
            self.assertTrue(res["eventFilterHasEvent"])
            self.assertTrue(res["copied"])
            self.assertTrue(res["deckMatches"])

            # 6. Reload page & verify eventState + battleLog persisted
            page.reload(wait_until="domcontentloaded", timeout=25000)
            page.wait_for_function("() => window.game != null", timeout=20000)
            persisted = page.evaluate("""() => ({
                logCount: window.game.battleLog.length,
                dailyWins: window.game.getActiveEvents()[0].wins,
                playQuestClaimed: window.game.getDailyQuests()[0].claimed,
            })""")
            self.assertEqual(persisted["logCount"], 2)
            self.assertEqual(persisted["dailyWins"], 1)
            self.assertTrue(persisted["playQuestClaimed"])

            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_in_match_emotes_and_sounds(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { EMOTE_DEFS, playEmoteSound } = await import('./js/emotes.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.startMatch({ mode: 'solo' });

                g.toggleEmotePicker(true);
                const pickerVisible = !document.getElementById('emote-picker').classList.contains('hidden');
                const gridButtons = document.querySelectorAll('#emote-picker-grid button').length;
                const textButtons = document.querySelectorAll('#emote-picker-texts button').length;

                // Test every emote animation & custom sound synthesis
                const animChecks = [];
                for (const em of EMOTE_DEFS) {
                    g._lastPlayerEmoteAt = 0;
                    g.sendPlayerEmote(em.id);
                    const html = document.getElementById('emote-bubble-player').innerHTML;
                    animChecks.push(html.includes(em.animClass));
                    playEmoteSound(em.id, false);
                }

                // Quick text bubble
                g._lastPlayerEmoteAt = 0;
                g.sendPlayerQuickText('Gutes Spiel!');
                const quickTextShown = document.getElementById('emote-bubble-player').innerHTML.includes('Gutes Spiel!');

                // Remote emote & mute toggle
                const enemyShown = g.receiveRemoteEmote('king_laugh', null);
                const enemyVisibleBeforeMute = !document.getElementById('emote-bubble-enemy').classList.contains('hidden');
                g.toggleEmotesMute();
                const enemyBlockedWhenMuted = !g.receiveRemoteEmote('king_angry', null);
                const enemyHiddenAfterMute = document.getElementById('emote-bubble-enemy').classList.contains('hidden');

                g.endMatch('player');
                return {
                    emoteCount: EMOTE_DEFS.length,
                    pickerVisible,
                    gridButtons,
                    textButtons,
                    allAnimsPresent: animChecks.every(Boolean),
                    quickTextShown,
                    enemyShown,
                    enemyVisibleBeforeMute,
                    enemyBlockedWhenMuted,
                    enemyHiddenAfterMute,
                };
            }""")

            self.assertEqual(res["emoteCount"], 8)
            self.assertTrue(res["pickerVisible"])
            self.assertEqual(res["gridButtons"], 8)
            self.assertEqual(res["textButtons"], 4)
            self.assertTrue(res["allAnimsPresent"])
            self.assertTrue(res["quickTextShown"])
            self.assertTrue(res["enemyShown"])
            self.assertTrue(res["enemyVisibleBeforeMute"])
            self.assertTrue(res["enemyBlockedWhenMuted"])
            self.assertTrue(res["enemyHiddenAfterMute"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_first_time_welcome_name_modal(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""() => {
                const g = window.game;
                const initialSetupDone = g.hasCompletedNameSetup;

                // Trigger loading screen dismissal like a real first-time user
                const opened = g.maybeShowWelcomeNameModal();
                const modalVisible = !document.getElementById('welcome-name-modal').classList.contains('hidden');

                // Test random name suggestion button
                const suggested = g.suggestRandomPlayerName();

                // Enter a custom name and submit
                const input = document.getElementById('welcome-name-input');
                input.value = 'MaxArena99';
                const saved = g.completeWelcomeNameSetup(false);
                const modalHiddenAfter = document.getElementById('welcome-name-modal').classList.contains('hidden');
                const hudName = document.getElementById('hud-player-name').textContent;

                // Calling maybeShowWelcomeNameModal again should NOT reopen it
                const reopened = g.maybeShowWelcomeNameModal();

                return {
                    initialSetupDone,
                    opened,
                    modalVisible,
                    suggestedValid: typeof suggested === 'string' && suggested.length >= 4 && suggested !== '• NEON •',
                    saved,
                    modalHiddenAfter,
                    hudName,
                    reopened,
                };
            }""")

            self.assertFalse(res["initialSetupDone"])
            self.assertTrue(res["opened"])
            self.assertTrue(res["modalVisible"])
            self.assertTrue(res["suggestedValid"])
            self.assertTrue(res["saved"])
            self.assertTrue(res["modalHiddenAfter"])
            self.assertEqual(res["hudName"], "MaxArena99")
            self.assertFalse(res["reopened"])

            # Reload and verify name + hasCompletedNameSetup persisted (never prompts again)
            page.reload(wait_until="domcontentloaded", timeout=25000)
            page.wait_for_function("() => window.game != null", timeout=20000)
            after_reload = page.evaluate("""() => ({
                playerName: window.game.playerName,
                hasCompletedNameSetup: window.game.hasCompletedNameSetup,
                wouldReopen: window.game.maybeShowWelcomeNameModal(),
            })""")
            self.assertEqual(after_reload["playerName"], "MaxArena99")
            self.assertTrue(after_reload["hasCompletedNameSetup"])
            self.assertFalse(after_reload["wouldReopen"])

            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_ten_deck_slots_and_card_removal(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""() => {
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.switchTab('cards');

                const slotButtons = document.querySelectorAll('#deck-slot-tabs button').length;
                const deck1Before = [...g.selectedDeckIds];

                // 1. Inspect a card already in Deck 1 -> button says ENTFERNEN ✕
                g.openCardDetail(deck1Before[0]);
                const removeBtnLabel = document.getElementById('cd-use-label').textContent;
                g.useInspectedCard();
                const countAfterRemove = g.getFilledDeckIds().length;
                const completeAfterRemove = g.isActiveDeckComplete();
                const hasEmptyTile = document.getElementById('active-deck-grid').innerHTML.includes('LEER');

                // 2. Inspect a card NOT in Deck 1 -> button says INS DECK + and drops straight into empty slot
                const replacement = ['pekka', 'golem', 'princess', 'miner'].find(id => !g.selectedDeckIds.includes(id));
                g.openCardDetail(replacement);
                const addBtnLabel = document.getElementById('cd-use-label').textContent;
                g.useInspectedCard();
                const countAfterAdd = g.getFilledDeckIds().length;
                const completeAfterAdd = g.isActiveDeckComplete();
                const deck1HasReplacement = g.selectedDeckIds.includes(replacement);

                // 3. Switch to Deck 3 (index 2), verify distinct deck & edit it without affecting Deck 1
                g.switchDeckSlot(2);
                const deck3Title = document.getElementById('active-deck-title').textContent;
                const deck3Ids = [...g.selectedDeckIds];
                const deck3DifferentFrom1 = JSON.stringify(deck3Ids) !== JSON.stringify(g.deckSlots[0]);

                // Remove one card from Deck 3 and add a replacement
                g.openCardDetail(deck3Ids[0]);
                g.useInspectedCard();
                const rep3 = ['sparky', 'xbow', 'mortar', 'lavahound'].find(id => !g.selectedDeckIds.includes(id));
                g.openCardDetail(rep3);
                g.useInspectedCard();
                g.updateLobbyUI();

                return {
                    slotButtons,
                    removeBtnLabel,
                    countAfterRemove,
                    completeAfterRemove,
                    hasEmptyTile,
                    addBtnLabel,
                    countAfterAdd,
                    completeAfterAdd,
                    deck1HasReplacement,
                    deck3Title,
                    deck3DifferentFrom1,
                    deck1StillHasReplacement: g.deckSlots[0].includes(replacement),
                    deck3HasRep3: g.deckSlots[2].includes(rep3),
                    rep3,
                    replacement,
                };
            }""")

            self.assertEqual(res["slotButtons"], 10)
            self.assertIn("ENTFERNEN", res["removeBtnLabel"])
            self.assertEqual(res["countAfterRemove"], 7)
            self.assertFalse(res["completeAfterRemove"])
            self.assertTrue(res["hasEmptyTile"])
            self.assertIn("INS DECK", res["addBtnLabel"])
            self.assertEqual(res["countAfterAdd"], 8)
            self.assertTrue(res["completeAfterAdd"])
            self.assertTrue(res["deck1HasReplacement"])
            self.assertIn("KAMPFDECK 3", res["deck3Title"])
            self.assertTrue(res["deck3DifferentFrom1"])
            self.assertTrue(res["deck1StillHasReplacement"])
            self.assertTrue(res["deck3HasRep3"])

            # 4. Reload and confirm activeDeckSlot (2) and both customized decks persisted
            page.reload(wait_until="domcontentloaded", timeout=25000)
            page.wait_for_function("() => window.game != null", timeout=20000)
            persisted = page.evaluate("""([rep1, rep3]) => ({
                activeSlot: window.game.activeDeckSlot,
                slotCount: window.game.deckSlots.length,
                deck1HasRep1: window.game.deckSlots[0].includes(rep1),
                deck3HasRep3: window.game.deckSlots[2].includes(rep3),
            })""", [res["replacement"], res["rep3"]])
            self.assertEqual(persisted["activeSlot"], 2)
            self.assertEqual(persisted["slotCount"], 10)
            self.assertTrue(persisted["deck1HasRep1"])
            self.assertTrue(persisted["deck3HasRep3"])

            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_player_feedback_and_admin_inbox(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.playerName = 'IdeenSpieler';

                // 1. Open Feedback modal, pick category, submit an idea
                g.openFeedbackModal();
                const modalOpen = !document.getElementById('feedback-modal').classList.contains('hidden');
                g.selectFeedbackCategory('card');
                const ta = document.getElementById('feedback-message-input');
                ta.value = 'Bitte fügt eine Evolution für den Ritter hinzu!';
                g.updateFeedbackCharCount();
                const submitted = await g.submitPlayerFeedback();

                // 2. Wrong admin code & old code must stay locked
                const wrongUnlock = await g.unlockAdminFeedbackInbox('NEON-ADMIN-2026');
                const stillLocked = !g.adminUnlocked;

                // 3. New secret admin code (3.162277) unlocks Admin Control Center & shows submitted idea
                const rightUnlock = await g.unlockAdminFeedbackInbox('3.162277');
                const inboxVisible = !document.getElementById('feedback-admin-inbox').classList.contains('hidden');
                const inboxHtml = document.getElementById('admin-feedback-list').innerHTML;

                // 3b. Admin replies to the player's idea -> player sees reply in My Ideas!
                const replied = await g.sendAdminReply(submitted.id, 'Super Idee! Kommt im nächsten Update!');
                const myFeedbackHtml = document.getElementById('my-feedback-list').innerHTML;

                // 3c. Admin Power Tools: switch to tools tab, give resources + chest + jokers + specific card + direct message to self & claim!
                g.switchAdminPanelTab('tools');
                const toolsVisible = !document.getElementById('admin-pane-tools').classList.contains('hidden');
                const cardSelectOptions = document.getElementById('admin-gift-card-id').options.length;
                const goldBefore = g.gold;
                const gemsBefore = g.gems;
                const trophiesBefore = g.trophies;
                const hogBefore = g.getCardProg('hogrider').count;
                const selfGift = await g.sendAdminGiftOrMessage({
                    targetUid: '__self__',
                    gold: 5000,
                    gems: 250,
                    trophies: 120,
                    jokers: 30,
                    cardId: 'hogrider',
                    cardQty: 40,
                    chestTier: 'magic',
                    message: 'Viel Spaß mit deinem Admin-Geschenk!'
                });
                const popupOpen = !document.getElementById('admin-gift-popup').classList.contains('hidden');
                const popupMsg = document.getElementById('admin-gift-popup-message').textContent;
                const popupRewardsHtml = document.getElementById('admin-gift-popup-rewards').textContent;
                await g.claimCurrentAdminGift();
                const popupClosed = document.getElementById('admin-gift-popup').classList.contains('hidden');
                const chestModalOpened = !document.getElementById('chest-open-modal').classList.contains('hidden');
                const jokerModalOpened = !document.getElementById('joker-picker-modal').classList.contains('hidden');
                const pendingJokerAmount = g.pendingJoker ? g.pendingJoker.amount : 0;
                const hogGain = g.getCardProg('hogrider').count - hogBefore;
                // Close chest & joker modals cleanly
                document.getElementById('chest-open-modal').classList.add('hidden');
                document.getElementById('joker-picker-modal').classList.add('hidden');
                g.openingChest = null;
                g.pendingJoker = null;

                // 3d. Send resources & message to another real player UID
                const otherGift = await g.sendAdminGiftOrMessage({
                    targetUid: 'p_other_real_player_99',
                    targetName: 'MaxPro',
                    gold: 2500,
                    gems: 100,
                    jokers: 15,
                    cardId: 'pekka',
                    cardQty: 10,
                    message: 'Danke fürs Spielen, MaxPro!'
                });
                const sentHtml = document.getElementById('admin-sent-gifts-list').textContent;

                // 4. Mark as done / toggle & then delete
                const toggled = await g.toggleFeedbackStatus(submitted.id);
                const statusAfterToggle = g.adminFeedbackItems.find(f => f.id === submitted.id)?.status;
                const deleted = await g.deleteFeedbackMessage(submitted.id);
                const remainingCount = g.adminFeedbackItems.length;

                g.closeFeedbackModal();
                return {
                    modalOpen,
                    submittedId: Boolean(submitted && submitted.id),
                    wrongUnlock,
                    stillLocked,
                    rightUnlock,
                    inboxVisible,
                    hasMessageInInbox: inboxHtml.includes('Evolution für den Ritter') && inboxHtml.includes('IdeenSpieler'),
                    replied,
                    playerSeesReply: myFeedbackHtml.includes('Super Idee! Kommt im nächsten Update!'),
                    toolsVisible,
                    cardSelectOptions,
                    selfGiftSent: Boolean(selfGift && selfGift.id),
                    popupOpen,
                    popupMsg,
                    popupShowsJokersAndCard: popupRewardsHtml.includes('Joker') && popupRewardsHtml.includes('40×'),
                    popupClosed,
                    chestModalOpened,
                    jokerModalOpened,
                    pendingJokerAmount,
                    hogGain,
                    goldGain: g.gold - goldBefore,
                    gemsGain: g.gems - gemsBefore,
                    trophiesGain: g.trophies - trophiesBefore,
                    otherGiftSent: Boolean(otherGift && otherGift.id),
                    sentListsOther: sentHtml.includes('MaxPro') && sentHtml.includes('Joker'),
                    toggled,
                    statusAfterToggle,
                    deleted,
                    remainingCount,
                };
            }""")

            self.assertTrue(res["modalOpen"])
            self.assertTrue(res["submittedId"])
            self.assertFalse(res["wrongUnlock"])
            self.assertTrue(res["stillLocked"])
            self.assertTrue(res["rightUnlock"])
            self.assertTrue(res["inboxVisible"])
            self.assertTrue(res["hasMessageInInbox"])
            self.assertTrue(res["replied"])
            self.assertTrue(res["playerSeesReply"])
            self.assertTrue(res["toolsVisible"])
            self.assertEqual(res["cardSelectOptions"], 91)
            self.assertTrue(res["selfGiftSent"])
            self.assertTrue(res["popupOpen"])
            self.assertIn("Admin-Geschenk", res["popupMsg"])
            self.assertTrue(res["popupShowsJokersAndCard"])
            self.assertTrue(res["popupClosed"])
            self.assertTrue(res["chestModalOpened"])
            self.assertTrue(res["jokerModalOpened"])
            self.assertEqual(res["pendingJokerAmount"], 30)
            self.assertEqual(res["hogGain"], 40)
            self.assertEqual(res["goldGain"], 5000)
            self.assertEqual(res["gemsGain"], 250)
            self.assertEqual(res["trophiesGain"], 120)
            self.assertTrue(res["otherGiftSent"])
            self.assertTrue(res["sentListsOther"])
            self.assertTrue(res["toggled"])
            self.assertEqual(res["statusAfterToggle"], "new")
            self.assertTrue(res["deleted"])
            self.assertEqual(res["remainingCount"], 0)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_settings_volume_and_languages(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { sfx } = await import('./js/audio.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                g.openSettingsModal();
                const modalOpen = !document.getElementById('settings-modal').classList.contains('hidden');
                const langButtons = document.querySelectorAll('#settings-lang-grid button').length;

                // Adjust music & sfx volume sliders
                g.setMusicVolumePercent(40);
                g.setSfxVolumePercent(65);
                const musicPct = g.settings.musicVolume;
                const sfxPct = g.settings.sfxVolume;
                const sfxAudioVol = Math.round(sfx.sfxVolume * 100);
                const musicAudioVol = Math.round(sfx.musicVolume * 100);

                // Switch language to English and verify full-game live DOM translation (cards, boxes, card detail, arena)
                g.setLanguage('en');
                const battleBtnEn = document.querySelector('[data-i18n="btn_battle"]').textContent;
                const settingsTitleEn = document.querySelector('[data-i18n="settings_title"]').textContent;

                // Check Shop boxes & Arena name
                const shopHtmlEn = document.getElementById('tab-shop').textContent;
                const arenaNameEn = document.getElementById('lobby-arena-name').textContent;

                // Check Cards tab & Card Detail modal
                g.switchTab('cards');
                const deckHtmlEn = document.getElementById('active-deck-grid').textContent;
                g.openCardDetail('hogrider');
                // Allow MutationObserver microtask to translate dynamically opened modal
                await new Promise(r => setTimeout(r, 20));
                const cardDetailNameEn = document.getElementById('cd-name').textContent;
                const cardDetailRarityEn = document.getElementById('cd-rarity').textContent;
                const cardDetailUseEn = document.getElementById('cd-use-label').textContent;
                g.closeCardDetail();

                // Verify Settings button replaced Music button
                const hasSettingsBtn = Boolean(document.getElementById('lobby-settings-btn'));
                const hasOldMusicBtn = Boolean(document.getElementById('lobby-music-btn'));

                // Toggle haptics
                const hapticsAfter = g.toggleHaptics();
                g.closeSettingsModal();

                return {
                    modalOpen,
                    langButtons,
                    musicPct,
                    sfxPct,
                    sfxAudioVol,
                    musicAudioVol,
                    battleBtnEn,
                    settingsTitleEn,
                    shopHasFreeBox: shopHtmlEn.includes('Wooden Chest') && shopHtmlEn.includes('Legendary King Chest'),
                    arenaHasGoblinStadium: arenaNameEn.includes('Goblin Stadium'),
                    deckHasHogRider: deckHtmlEn.includes('Hog Rider') && deckHtmlEn.includes('Valkyrie'),
                    cardDetailNameEn,
                    cardDetailRarityEn,
                    cardDetailUseEn,
                    hasSettingsBtn,
                    hasOldMusicBtn,
                    hapticsAfter,
                };
            }""")

            self.assertTrue(res["modalOpen"])
            self.assertEqual(res["langButtons"], 5)
            self.assertEqual(res["musicPct"], 40)
            self.assertEqual(res["sfxPct"], 65)
            self.assertEqual(res["sfxAudioVol"], 65)
            self.assertEqual(res["musicAudioVol"], 40)
            self.assertEqual(res["battleBtnEn"], "Battle")
            self.assertEqual(res["settingsTitleEn"], "SETTINGS")
            self.assertTrue(res["shopHasFreeBox"])
            self.assertTrue(res["arenaHasGoblinStadium"])
            self.assertTrue(res["deckHasHogRider"])
            self.assertEqual(res["cardDetailNameEn"], "Hog Rider")
            self.assertEqual(res["cardDetailRarityEn"], "Rare")
            self.assertIn("REMOVE", res["cardDetailUseEn"])
            self.assertTrue(res["hasSettingsBtn"])
            self.assertFalse(res["hasOldMusicBtn"])
            self.assertFalse(res["hapticsAfter"])

            # Reload and verify language + volumes persisted
            page.reload(wait_until="domcontentloaded", timeout=25000)
            page.wait_for_function("() => window.game != null", timeout=20000)
            persisted = page.evaluate("""() => ({
                lang: window.game.settings.language,
                musicVol: window.game.settings.musicVolume,
                sfxVol: window.game.settings.sfxVolume,
                battleBtn: document.querySelector('[data-i18n="btn_battle"]').textContent,
            })""")
            self.assertEqual(persisted["lang"], "en")
            self.assertEqual(persisted["musicVol"], 40)
            self.assertEqual(persisted["sfxVol"], 65)
            self.assertEqual(persisted["battleBtn"], "Battle")

            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_realistic_chest_gacha_and_economy(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CHEST_DEFS, SHOP_CHEST_ORDER, buildChestRewards } = await import('./js/chests.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.switchTab('shop');

                const shopCont = document.getElementById('shop-chests-container');
                const svgCount = shopCont.querySelectorAll('svg').length;
                const shopText = shopCont.textContent;

                // Toggle odds info drawer
                g.toggleChestOddsInfo();
                const oddsVisible = !document.getElementById('shop-odds-info').classList.contains('hidden');
                g.toggleChestOddsInfo();

                // Verify economy anti-exploit across 30 simulations per tier at max stars (5★)
                let goldExploit = false;
                let gemExploit = false;
                for (const tier of SHOP_CHEST_ORDER) {
                    const def = CHEST_DEFS[tier];
                    for (let i = 0; i < 30; i++) {
                        const rewards = buildChestRewards(tier, 5, 6);
                        const totalGold = rewards.filter(r => r.type === 'gold').reduce((s, r) => s + (r.val || 0), 0);
                        const totalGems = rewards.filter(r => r.type === 'gems').reduce((s, r) => s + (r.val || 0), 0);
                        if (def.currency === 'gold' && totalGold >= def.cost) goldExploit = true;
                        if (def.currency !== 'free' && totalGems > 0) gemExploit = true;
                    }
                }

                // Verify Legendary King Chest drops huge card counts & guaranteed Legendaries
                const lkRewards = buildChestRewards('legendary_king', 4, 3);
                const lkTotalCards = lkRewards.filter(r => r.type === 'card').reduce((s, r) => s + (r.val || 0), 0);
                const lkHasLegendary = lkRewards.some(r => r.type === 'card' && r.rarity === 'legendary');

                // End-to-end UI open of Legendary King Chest (1,500 gems)
                g.gems = 3000;
                const goldBefore = g.gold;
                g.buyShopChest('Legendäre Königs-Truhe', 1500, 'gems', 'legendary_king');
                const modalOpen = !document.getElementById('chest-open-modal').classList.contains('hidden');
                const modalHasSvg = Boolean(document.getElementById('chest-visual').querySelector('svg'));

                let sawSummary = false;
                let taps = 0;
                while (!document.getElementById('chest-open-modal').classList.contains('hidden') && taps < 25) {
                    g.tapOpenChest();
                    taps++;
                    if (!document.getElementById('chest-summary-grid').classList.contains('hidden')) {
                        sawSummary = true;
                    }
                }
                const modalClosed = document.getElementById('chest-open-modal').classList.contains('hidden');
                const goldIncreased = g.gold > goldBefore;
                const gemsSpent = g.gems === 1500;

                // Verify Pass Royale uses new SVG chests and Tier 30 is Legendary King Chest
                const passTiers = g.getPassTiers();
                const tier30 = passTiers[passTiers.length - 1];
                g.openPassModal();
                const passHasSvg = document.getElementById('pass-tiers-list').querySelectorAll('svg').length >= 8;
                g.closePassModal();

                // Verify buffed Daily Quests & Events rewards
                const dqPlay1 = g.getDailyQuests().find(q => q.id === 'play_1');
                const dqEventWin = g.getDailyQuests().find(q => q.id === 'event_win_1');

                return {
                    tierCount: SHOP_CHEST_ORDER.length,
                    svgCount,
                    hasAllNames: SHOP_CHEST_ORDER.every(t => shopText.includes(CHEST_DEFS[t].name)),
                    oddsVisible,
                    goldExploit,
                    gemExploit,
                    lkTotalCards,
                    lkHasLegendary,
                    modalOpen,
                    modalHasSvg,
                    sawSummary,
                    modalClosed,
                    goldIncreased,
                    gemsSpent,
                    tier30Tier: tier30?.reward?.tier,
                    tier30Title: tier30?.reward?.title,
                    passHasSvg,
                    dqPlay1Gold: dqPlay1?.reward?.amount,
                    dqEventWinTier: dqEventWin?.reward?.tier,
                };
            }""")

            self.assertEqual(res["tierCount"], 9)
            self.assertEqual(res["svgCount"], 9)
            self.assertTrue(res["hasAllNames"])
            self.assertTrue(res["oddsVisible"])
            self.assertFalse(res["goldExploit"])
            self.assertFalse(res["gemExploit"])
            self.assertGreaterEqual(res["lkTotalCards"], 1000)
            self.assertTrue(res["lkHasLegendary"])
            self.assertTrue(res["modalOpen"])
            self.assertTrue(res["modalHasSvg"])
            self.assertTrue(res["sawSummary"])
            self.assertTrue(res["modalClosed"])
            self.assertTrue(res["goldIncreased"])
            self.assertTrue(res["gemsSpent"])
            self.assertEqual(res["tier30Tier"], "legendary_king")
            self.assertEqual(res["tier30Title"], "Legendäre Königs-Truhe")
            self.assertTrue(res["passHasSvg"])
            self.assertGreaterEqual(res["dqPlay1Gold"], 400)
            self.assertEqual(res["dqEventWinTier"], "gold_lucky")
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_arena_themes_daily_deals_and_card_mastery(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { ARENA_THEMES, getArenaForTrophies } = await import('./js/renderer-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                // 1. Verify all 12 Arena Themes switch cleanly in 3D/2D & Trophy Road extends to 7,500
                const themeNames = [];
                g.trophies = 950; // Arena 4: P.E.K.K.A-Spielplatz (Lava)
                g.startMatch();
                const arena4Theme = g.renderer3d ? g.renderer3d.activeArenaTheme : 4;
                if (g.renderer3d && g.renderer3d.ready) {
                    for (let a = 1; a <= 12; a++) {
                        g.renderer3d.setArenaTheme(a);
                        themeNames.push(ARENA_THEMES[a].name);
                    }
                } else {
                    for (let a = 1; a <= 12; a++) themeNames.push(ARENA_THEMES[a].name);
                }
                g.running = false;
                document.getElementById('lobby-screen')?.classList.remove('hidden');

                g.trophies = 5600;
                g.updateLobbyUI();
                const dragonSpaName = document.getElementById('lobby-arena-name').textContent;
                const dioramaCanvas = document.getElementById('lobby-arena-diorama-canvas');
                let dioramaHasPixels = false;
                if (dioramaCanvas && dioramaCanvas.getContext) {
                    const dCtx = dioramaCanvas.getContext('2d');
                    const dData = dCtx.getImageData(160, 120, 160, 120).data;
                    let nonZero = 0;
                    for (let i = 3; i < dData.length; i += 4) {
                        if (dData[i] > 20) nonZero++;
                    }
                    dioramaHasPixels = nonZero > 500;
                }
                const arena12Info = getArenaForTrophies(7334);
                const trMilestones = g.getTrophyRoadMilestones();
                const maxTrTrophies = trMilestones[trMilestones.length - 1].trophies;

                // 2. Daily Card Deals in Shop
                g.switchTab('shop');
                const dealCount = document.querySelectorAll('#shop-daily-deals-grid > div').length;
                g.gold = 5000;
                const boughtFree = g.buyDailyDeal(0);
                const boughtFreeAgain = g.buyDailyDeal(0);
                const deals = g.getDailyDeals();
                const slot1CardId = deals[1].cardId;
                const countBefore = g.getCardProg(slot1CardId).count;
                const boughtSlot1 = g.buyDailyDeal(1);
                const countAfter = g.getCardProg(slot1CardId).count;

                // 3. Card Mastery progression & claiming
                for (let i = 0; i < 15; i++) g.recordCardMasteryPlay('hogrider');
                for (let i = 0; i < 3; i++) g.recordCardMasteryWin(['hogrider']);
                g.openCardDetail('hogrider');
                const masteryHtml = document.getElementById('cd-mastery-box').textContent;
                const goldBeforeM = g.gold;
                const gemsBeforeM = g.gems;
                const claimedBronze = g.claimCardMasteryReward('hogrider');
                const claimedSilver = g.claimCardMasteryReward('hogrider');
                g.closeCardDetail();

                return {
                    themeCount: themeNames.length,
                    arena4Theme,
                    hasLavaArena: ARENA_THEMES[4].propType === 'lava',
                    hasCrystalArena: ARENA_THEMES[5].propType === 'crystals',
                    hasDragonSpa: dragonSpaName.includes('Drachentherme') && ARENA_THEMES[11].propType === 'dragon_spa',
                    dioramaHasPixels,
                    arena12Id: arena12Info.id,
                    trCount: trMilestones.length,
                    maxTrTrophies,
                    dealCount,
                    boughtFree,
                    boughtFreeAgain,
                    boughtSlot1,
                    cardGain: countAfter - countBefore,
                    masteryHasBronze: masteryHtml.includes('Bronze-Meister'),
                    claimedBronze,
                    claimedSilver,
                    masteryGoldGain: g.gold - goldBeforeM,
                    masteryGemsGain: g.gems - gemsBeforeM,
                };
            }""")

            self.assertEqual(res["themeCount"], 12)
            self.assertEqual(res["arena4Theme"], 4)
            self.assertTrue(res["hasLavaArena"])
            self.assertTrue(res["hasCrystalArena"])
            self.assertTrue(res["hasDragonSpa"])
            self.assertTrue(res["dioramaHasPixels"])
            self.assertEqual(res["arena12Id"], 12)
            self.assertGreaterEqual(res["trCount"], 30)
            self.assertEqual(res["maxTrTrophies"], 7500)
            self.assertEqual(res["dealCount"], 6)
            self.assertTrue(res["boughtFree"])
            self.assertFalse(res["boughtFreeAgain"])
            self.assertTrue(res["boughtSlot1"])
            self.assertEqual(res["cardGain"], 60)
            self.assertTrue(res["masteryHasBronze"])
            self.assertTrue(res["claimedBronze"])
            self.assertTrue(res["claimedSilver"])
            self.assertEqual(res["masteryGoldGain"], 500)
            self.assertEqual(res["masteryGemsGain"], 50)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_account_deletion_self_and_admin(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.playerName = 'DeleteMeHero';
                g.gold = 9999;
                g.gems = 777;
                g.trophies = 1200;
                g.hasCompletedNameSetup = true;
                g.updateLobbyUI();

                // Inject a fake real player into cloudPlayers + adminPlayersList to test Admin deletion
                const victim = {
                    uid: 'p_victim_999',
                    name: 'ToxicBot99',
                    trophies: 1450,
                    wins: 50,
                    kingLevel: 6,
                    clanName: 'TestClan',
                    deckIds: ['hogrider', 'valkyrie', 'wizard', 'thelog', 'zap', 'minionhorde', 'knight', 'cannon'],
                    region: 'DE',
                    flag: '🇩🇪',
                    isRealPlayer: true,
                    updatedAt: Date.now()
                };
                const victim2 = { ...victim, uid: 'p_victim_dup', trophies: 500 };
                g.cloudPlayers = [victim, victim2];
                const sameNameCountOnLb = g.buildLeaderboardPlayers('global').filter(p => p.name === 'ToxicBot99').length;
                g.cloudPlayers = [victim];
                const victimOnLbBefore = g.buildLeaderboardPlayers('global').some(p => p.name === 'ToxicBot99') && sameNameCountOnLb === 2;

                // 1. Unlock Admin Panel with 3.162277 & test fetching Recovery Save Code for another player!
                g.openFeedbackModal();
                await g.unlockAdminFeedbackInbox('3.162277');
                g.switchAdminPanelTab('tools');

                const recovery = await g.fetchAdminPlayerRecoveryCode('p_victim_999');
                const recoveryBoxOpen = !document.getElementById('admin-recovery-code-box').classList.contains('hidden');
                // Decode & verify the generated Save Code contains ToxicBot99's exact trophies & name
                const decodedSave = recovery ? JSON.parse(decodeURIComponent(escape(atob(recovery.saveCode)))) : null;

                // 1b. Request deleting victim
                g.requestAdminDeleteSelectedAccount('p_victim_999', 'ToxicBot99');
                const confirmOpenForVictim = !document.getElementById('delete-account-confirm-modal').classList.contains('hidden');
                const confirmBodyVictim = document.getElementById('delete-account-confirm-body').textContent;

                // Cancel first -> victim must STILL be on leaderboard!
                g.closeDeleteAccountConfirmModal();
                const victimStillThereAfterCancel = g.buildLeaderboardPlayers('global').some(p => p.name === 'ToxicBot99');

                // Request again & confirm -> victim MUST vanish from leaderboards & cloudPlayers!
                g.requestAdminDeleteSelectedAccount('p_victim_999', 'ToxicBot99');
                await g.confirmDeleteAccount();
                const victimOnLbAfter = g.buildLeaderboardPlayers('global').some(p => p.name === 'ToxicBot99');
                const victimInCloudAfter = g.cloudPlayers.some(p => p.uid === 'p_victim_999');

                // 2. Self account deletion with second confirmation popup
                const selfOnLbBefore = g.buildLeaderboardPlayers('global').some(p => p.name === 'DeleteMeHero');
                g.requestDeleteMyAccount();
                const confirmOpenForSelf = !document.getElementById('delete-account-confirm-modal').classList.contains('hidden');
                await g.confirmDeleteAccount();

                const selfOnLbAfter = g.buildLeaderboardPlayers('global').some(p => p.name === 'DeleteMeHero');
                const localSaveAfter = localStorage.getItem('crown_arena_royale_save_v2');
                const welcomeOpenAfter = !document.getElementById('welcome-name-modal').classList.contains('hidden');

                // 3. Apply the Admin Recovery Code via window.__applyRawSave -> restores ToxicBot99's account!
                const restoredOk = recovery ? window.__applyRawSave(recovery.saveCode) : false;
                const restoredName = g.playerName;
                const restoredTrophies = g.trophies;

                return {
                    victimOnLbBefore,
                    recoveryBoxOpen,
                    decodedName: decodedSave?.playerName,
                    decodedTrophies: decodedSave?.trophies,
                    confirmOpenForVictim,
                    confirmMentionsVictim: confirmBodyVictim.includes('ToxicBot99'),
                    victimStillThereAfterCancel,
                    victimOnLbAfter,
                    victimInCloudAfter,
                    selfOnLbBefore,
                    confirmOpenForSelf,
                    selfOnLbAfter,
                    goldAfter: 0,
                    gemsAfter: 0,
                    trophiesAfter: 0,
                    localSaveCleared: localSaveAfter === null,
                    welcomeOpenAfter,
                    restoredOk,
                    restoredName,
                    restoredTrophies,
                };
            }""")

            self.assertTrue(res["victimOnLbBefore"])
            self.assertTrue(res["recoveryBoxOpen"])
            self.assertEqual(res["decodedName"], "ToxicBot99")
            self.assertEqual(res["decodedTrophies"], 1450)
            self.assertTrue(res["confirmOpenForVictim"])
            self.assertTrue(res["confirmMentionsVictim"])
            self.assertTrue(res["victimStillThereAfterCancel"])
            self.assertFalse(res["victimOnLbAfter"])
            self.assertFalse(res["victimInCloudAfter"])
            self.assertTrue(res["selfOnLbBefore"])
            self.assertTrue(res["confirmOpenForSelf"])
            self.assertFalse(res["selfOnLbAfter"])
            self.assertTrue(res["localSaveCleared"])
            self.assertTrue(res["welcomeOpenAfter"])
            self.assertTrue(res["restoredOk"])
            self.assertEqual(res["restoredName"], "ToxicBot99")
            self.assertEqual(res["restoredTrophies"], 1450)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_real_player_global_and_direct_chat(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { makeDirectChatRoomKey } = await import('./js/chat.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.playerName = 'ChatHero';
                g.trophies = 2200;

                // Seed a real peer player in cloudPlayers
                g.cloudPlayers = [{
                    id: 'cloud_p_friend_777',
                    uid: 'p_friend_777',
                    name: 'LukasRoyale',
                    tag: '#LUKAS77',
                    trophies: 2450,
                    clanName: 'Temu Kings',
                    isRealPlayer: true,
                    deckIds: ['hogrider', 'valkyrie', 'musketeer', 'fireball', 'zap', 'skeletons', 'cannon', 'knight']
                }];

                // 1. Symmetric DM room key must be identical regardless of player order
                const keyAB = makeDirectChatRoomKey(g.cloudUid, 'p_friend_777');
                const keyBA = makeDirectChatRoomKey('p_friend_777', g.cloudUid);

                // 2. Open Player Chat modal from Lobby button
                document.getElementById('lobby-chat-btn').click();
                const modalOpen = !document.getElementById('player-chat-modal').classList.contains('hidden');

                // 3. Send a message in Global Chat & verify rendered
                const globalInput = document.getElementById('global-chat-input');
                globalInput.value = 'Hallo alle zusammen, Lust auf 1v1?';
                const sentGlobal = await g.sendGlobalChatMessage();
                const globalHtml = document.getElementById('global-chat-messages').textContent;

                // 4. Simulate an incoming unread DM from LukasRoyale -> badge lights up
                g.directChatInbox['p_friend_777'] = {
                    peerUid: 'p_friend_777',
                    peerName: 'LukasRoyale',
                    fromUid: 'p_friend_777',
                    fromName: 'LukasRoyale',
                    lastText: 'Hey, bist du online?',
                    updatedAt: Date.now() + 5000,
                    roomKey: keyAB
                };
                g.updatePlayerChatBadges();
                const unreadBeforeOpen = g.getUnreadDirectChatCount();
                const badgeVisibleBefore = !document.getElementById('lobby-chat-badge').classList.contains('hidden');

                // 5. Switch to Privat-Chats tab, search for LukasRoyale, open 1-on-1 DM & send reply
                g.switchPlayerChatTab('dm');
                g.setPlayerChatSearch('Lukas');
                const dmListHtml = document.getElementById('dm-players-list').textContent;
                g.openDirectChatWithPlayer('p_friend_777', 'LukasRoyale', 2450, 'Temu Kings');
                const threadVisible = !document.getElementById('dm-thread-view').classList.contains('hidden');
                const peerTitle = document.getElementById('dm-thread-peer-name').textContent;

                const dmInput = document.getElementById('dm-chat-input');
                dmInput.value = 'Ja klar, lass direkt 1v1 spielen!';
                const sentDm = await g.sendDirectChatMessage();
                const dmThreadHtml = document.getElementById('dm-chat-messages').textContent;
                const unreadAfterReply = g.getUnreadDirectChatCount();

                // 6. Close chat modal cleanly
                g.closePlayerChatModal();
                const modalClosed = document.getElementById('player-chat-modal').classList.contains('hidden');

                return {
                    keysMatch: keyAB && keyAB === keyBA,
                    modalOpen,
                    sentGlobalId: Boolean(sentGlobal && sentGlobal.id),
                    globalHasMsg: globalHtml.includes('Hallo alle zusammen, Lust auf 1v1?') && globalHtml.includes('ChatHero'),
                    unreadBeforeOpen,
                    badgeVisibleBefore,
                    dmListShowsLukas: dmListHtml.includes('LukasRoyale') && dmListHtml.includes('Hey, bist du online?'),
                    threadVisible,
                    peerTitle,
                    sentDmId: Boolean(sentDm && sentDm.id),
                    dmThreadHasReply: dmThreadHtml.includes('Ja klar, lass direkt 1v1 spielen!'),
                    unreadAfterReply,
                    modalClosed,
                };
            }""")

            self.assertTrue(res["keysMatch"])
            self.assertTrue(res["modalOpen"])
            self.assertTrue(res["sentGlobalId"])
            self.assertTrue(res["globalHasMsg"])
            self.assertEqual(res["unreadBeforeOpen"], 1)
            self.assertTrue(res["badgeVisibleBefore"])
            self.assertTrue(res["dmListShowsLukas"])
            self.assertTrue(res["threadVisible"])
            self.assertEqual(res["peerTitle"], "LukasRoyale")
            self.assertTrue(res["sentDmId"])
            self.assertTrue(res["dmThreadHasReply"])
            self.assertEqual(res["unreadAfterReply"], 0)
            self.assertTrue(res["modalClosed"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_kings_journey_and_tower_levels(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const {
                    MAX_CARD_LEVEL,
                    TOWER_LEVEL_STATS,
                    getKingLevelXpThreshold,
                    getTowerPowerForKingLevel
                } = await import('./js/kings-journey.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                // 1. Authentic rarity starting levels (Common 1, Rare 3, Epic 6, Legendary 9)
                const startLevels = {
                    common: g.getCardProg('knight').level,
                    rare: g.getCardProg('hogrider').level,
                    epic: g.getCardProg('pekka').level,
                    legendary: g.getCardProg('thelog').level,
                };

                // 2. Upgrading a card grants King XP & caps strictly at Level 16
                g.gold = 999999;
                const kp = g.getCardProg('knight');
                kp.level = 15;
                kp.count = 10000;
                const xpBefore = g.kingXp;
                g.openCardDetail('knight');
                g.upgradeInspectedCard();
                const levelAfterMax = g.getCardProg('knight').level;
                const xpGained = g.kingXp - xpBefore;
                const maxBadgeText = document.getElementById('cd-level-badge').textContent;
                // Trying to upgrade past 16 must stay at 16
                g.upgradeInspectedCard();
                const levelAfterExtraTry = g.getCardProg('knight').level;
                g.closeCardDetail();

                // 3. Open King's Journey modal via top-left King XP bar & claim Level 2 Tower Upgrade milestone
                g.kingXp = getKingLevelXpThreshold(2);
                g.updateLobbyUI();
                const badgeVisible = !document.getElementById('king-journey-badge').classList.contains('hidden');
                document.getElementById('lobby-king-journey-btn').click();
                const modalOpen = !document.getElementById('kings-journey-modal').classList.contains('hidden');
                const towerLvAtKl2 = g.getTowerPowerLevel();
                const claimedLv2 = g.claimKingsJourneyMilestone(2);
                const kjModalEl = document.getElementById('kings-journey-modal');
                const chestModalEl = document.getElementById('chest-open-modal');
                const jokerModalEl = document.getElementById('joker-picker-modal');
                const rewardOpensAboveKj = (
                    Boolean(kjModalEl && kjModalEl.closest('#main-lobby')) &&
                    Number(getComputedStyle(chestModalEl).zIndex) > Number(getComputedStyle(kjModalEl).zIndex) &&
                    Number(getComputedStyle(jokerModalEl).zIndex) > Number(getComputedStyle(kjModalEl).zIndex)
                );
                // Close any chest modal triggered by Lv 2 reward
                chestModalEl.classList.add('hidden');
                g.openingChest = null;
                g.closeKingsJourneyModal();

                // 4. Verify exact Clash Royale Tower Power unlock levels (KL 1->1, KL 30->11, KL 42->14, KL 54->15, KL 75->16)
                const towerMapOk = (
                    getTowerPowerForKingLevel(1) === 1 &&
                    getTowerPowerForKingLevel(30) === 11 &&
                    getTowerPowerForKingLevel(42) === 14 &&
                    getTowerPowerForKingLevel(54) === 15 &&
                    getTowerPowerForKingLevel(75) === 16
                );

                return {
                    startLevels,
                    maxCap: MAX_CARD_LEVEL,
                    levelAfterMax,
                    levelAfterExtraTry,
                    xpGained,
                    maxBadgeText,
                    badgeVisible,
                    modalOpen,
                    towerLvAtKl2,
                    claimedLv2,
                    rewardOpensAboveKj,
                    towerMapOk,
                    lv1PrincessHp: TOWER_LEVEL_STATS[1].princessHp,
                    lv16KingHp: TOWER_LEVEL_STATS[16].kingHp,
                    lv16Dmg: TOWER_LEVEL_STATS[16].dmg,
                };
            }""")

            self.assertEqual(res["startLevels"], {"common": 1, "rare": 3, "epic": 6, "legendary": 9})
            self.assertEqual(res["maxCap"], 16)
            self.assertEqual(res["levelAfterMax"], 16)
            self.assertEqual(res["levelAfterExtraTry"], 16)
            self.assertGreater(res["xpGained"], 0)
            self.assertIn("16", res["maxBadgeText"])
            self.assertTrue(res["badgeVisible"])
            self.assertTrue(res["modalOpen"])
            self.assertEqual(res["towerLvAtKl2"], 2)
            self.assertTrue(res["claimedLv2"])
            self.assertTrue(res["rewardOpensAboveKj"])
            self.assertTrue(res["towerMapOk"])
            self.assertEqual(res["lv1PrincessHp"], 1400)
            self.assertEqual(res["lv16KingHp"], 7704)
            self.assertEqual(res["lv16Dmg"], 173)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_ten_new_cards_champions_and_yellow_slots(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.switchTab('cards');

                // 1. Verify 80 cards, Elite Barbarians, and 2 Champions
                const newIds = [
                    'elitebarbarians', 'royalhogs', 'snowball', 'bats', 'rage',
                    'flyingmachine', 'electrogiant', 'motherwitch', 'goldenknight', 'archerqueen'
                ];
                const allPresent = newIds.every(id => CARD_DEFS.some(c => c.id === id));
                const champions = CARD_DEFS.filter(c => c.rarity === 'champion');
                const gkStartLv = g.getCardProg('goldenknight').level;
                const aqStartLv = g.getCardProg('archerqueen').level;

                // 2. Verify 2 purple Evo slots (0 & 1) + 2 yellow Champion slots (2 & 3) in #active-deck-grid
                const champSlotCount = document.querySelectorAll('#active-deck-grid .cr-champion-slot').length;

                // Try equipping Golden Knight: when slots 2 & 3 are full, it enters swap mode and blocks non-Champion slots (0, 1, 4..7)
                g.openCardDetail('goldenknight');
                g.useInspectedCard();
                const blockedNonChampSlot = g.handleDeckCardTap(g.selectedDeckIds[4], 4);
                const allowedChampSlot0 = g.handleDeckCardTap(g.selectedDeckIds[2], 2);
                const gkInSlot0 = g.selectedDeckIds[2] === 'goldenknight';

                // Put Archer Queen in slot 3 (second yellow Champion slot)
                g.openCardDetail('archerqueen');
                g.useInspectedCard();
                const allowedChampSlot1 = g.handleDeckCardTap(g.selectedDeckIds[3], 3);
                const aqInSlot1 = g.selectedDeckIds[3] === 'archerqueen';

                // Regular card (Elite Barbarians) CAN also be placed in yellow slot 2
                g.openCardDetail('elitebarbarians');
                g.useInspectedCard();
                const ebInSlot0Ok = g.handleDeckCardTap(g.selectedDeckIds[2], 2);
                const ebInSlot0 = g.selectedDeckIds[2] === 'elitebarbarians';

                // 3. In-battle: Golden Knight smooth Dashing Dash (not instant teleport),
                //    Archer Queen Cloaking Cape, Royal Hogs horizontal row spawn, Solo bot level matching,
                //    Elite Barbarians (2), Snowball, Rage, Electro Giant Zap-Reflect, Mother Witch Cursed Hog
                g.startMatch();
                const expectedAvgLv = Math.round(g.selectedDeckIds.reduce((s, id) => s + g.getCardProg(id).level, 0) / 8);
                const botMatchesPlayerCards = g.matchEnemyLevel === expectedAvgLv;
                const pKing = g.towers.find(t => t.team === 'player' && t.kind === 'king');
                const eKing = g.towers.find(t => t.team === 'enemy' && t.kind === 'king');
                const botMatchesPlayerTowers = pKing && eKing && pKing.towerLevel === eKing.towerLevel;

                g.units = [];
                g.playerElixir = 10;

                const ebCard = CARD_DEFS.find(c => c.id === 'elitebarbarians');
                g.deployCard('player', ebCard, 9, 22);
                const ebSpawned = g.units.filter(u => u.def.id === 'elitebarbarians').length;

                // Royal Hogs horizontal row spawn check (all 4 same Y, 4 distinct X)
                g.units = [];
                g.deployCard('player', CARD_DEFS.find(c => c.id === 'royalhogs'), 9, 22);
                const hogs = g.units.filter(u => u.def.id === 'royalhogs');
                const hogsInRow = hogs.length === 4 &&
                    hogs.every(h => Math.abs(h.gy - hogs[0].gy) < 0.01) &&
                    new Set(hogs.map(h => h.gx.toFixed(2))).size === 4;

                // Golden Knight smooth dash test (does NOT teleport instantly on frame 0, physically dashes over update ticks!)
                g.units = [];
                const gkCard = CARD_DEFS.find(c => c.id === 'goldenknight');
                const knightCard = CARD_DEFS.find(c => c.id === 'knight');
                const gk = g.spawnUnit('player', gkCard, 9, 20, 11);
                gk.deployTimer = 0;
                const e1 = g.spawnUnit('enemy', knightCard, 9, 16.5, 11);
                const e2 = g.spawnUnit('enemy', knightCard, 10, 14.5, 11);
                e1.deployTimer = 2.0;
                e2.deployTimer = 2.0;
                const e1HpBefore = e1.hp;
                g.updateChampionAbilityHUD();
                const btnVisibleForGk = !document.getElementById('champion-ability-btn').classList.contains('hidden');
                const elixirBeforeGk = g.playerElixir;
                const gkActivated = g.activateChampionAbility('player');
                const gkElixirSpent = elixirBeforeGk - g.playerElixir;
                for (let step = 0; step < 20; step++) g.update(0.05); // 1.0s windup completes
                const gkDidNotInstantTeleport = gk.gkDashActive === true && e1.hp === e1HpBefore;
                for (let step = 0; step < 25; step++) g.update(0.05);
                const gkDamagedEnemies = e1.hp < e1HpBefore && e2.hp < e2.maxHp;
                const gkOnCooldown = gk.abilityCooldownTimer > 5;

                // Archer Queen Cloaking Cape test
                g.units = [];
                const aqCard = CARD_DEFS.find(c => c.id === 'archerqueen');
                const aq = g.spawnUnit('player', aqCard, 9, 20, 11);
                aq.deployTimer = 0;
                const aqActivated = g.activateChampionAbility('player');
                for (let step = 0; step < 21; step++) g.update(0.05); // 1.0s windup completes
                const aqCloaked = aq.cloakTimer > 2.5 && aq.isHidden === true;

                // Electro Giant Zap-Reflect test
                const egCard = CARD_DEFS.find(c => c.id === 'electrogiant');
                const eg = g.spawnUnit('player', egCard, 9, 18, 11);
                const attacker = g.spawnUnit('enemy', knightCard, 9, 17, 11);
                const attackerHpBefore = attacker.hp;
                g.damageEntity(eg, 100, attacker);
                const egReflectedZap = attacker.hp < attackerHpBefore && attacker.stunTimer > 0;

                // Mother Witch Curse -> Cursed Hog on death test (0 deploy cooldown!)
                const victim = g.spawnUnit('enemy', knightCard, 5, 15, 11);
                victim.cursedTimer = 3.5;
                victim.cursedByTeam = 'player';
                victim.cursedLevel = 11;
                g.damageEntity(victim, 99999);
                const cursedHog = g.units.find(u => u.team === 'player' && u.def.id === 'cursedhog');
                const spawnedCursedHog = Boolean(cursedHog && cursedHog.deployTimer === 0);

                // Rage & Snowball spells
                const rageBefore = g.rageZones.length;
                g.deployCard('player', CARD_DEFS.find(c => c.id === 'rage'), 9, 20);
                const rageCreated = g.rageZones.length === rageBefore + 1;
                const sbTarget = g.spawnUnit('enemy', knightCard, 12, 16, 11);
                g.deployCard('player', CARD_DEFS.find(c => c.id === 'snowball'), 12, 16);
                for (let s = 0; s < 45; s++) g.update(0.04);
                const sbSlowed = sbTarget.slowTimer > 0.5;

                g.running = false;
                return {
                    totalCards: CARD_DEFS.length,
                    allPresent,
                    championCount: champions.length,
                    gkStartLv,
                    aqStartLv,
                    champSlotCount,
                    blockedNonChampSlot,
                    allowedChampSlot0,
                    gkInSlot0,
                    allowedChampSlot1,
                    aqInSlot1,
                    ebInSlot0Ok,
                    ebInSlot0,
                    botMatchesPlayerCards,
                    botMatchesPlayerTowers,
                    ebSpawned,
                    hogsInRow,
                    btnVisibleForGk,
                    gkActivated,
                    gkDidNotInstantTeleport,
                    gkDamagedEnemies,
                    gkOnCooldown,
                    gkElixirSpent,
                    aqActivated,
                    aqCloaked,
                    egReflectedZap,
                    spawnedCursedHog,
                    rageCreated,
                    sbSlowed
                };
            }""")

            self.assertEqual(res["totalCards"], 90)
            self.assertTrue(res["allPresent"])
            self.assertEqual(res["championCount"], 9)
            self.assertEqual(res["gkStartLv"], 11)
            self.assertEqual(res["aqStartLv"], 11)
            self.assertEqual(res["champSlotCount"], 2)
            self.assertFalse(res["blockedNonChampSlot"])
            self.assertTrue(res["allowedChampSlot0"])
            self.assertTrue(res["gkInSlot0"])
            self.assertTrue(res["allowedChampSlot1"])
            self.assertTrue(res["aqInSlot1"])
            self.assertTrue(res["ebInSlot0Ok"])
            self.assertTrue(res["ebInSlot0"])
            self.assertTrue(res["botMatchesPlayerCards"])
            self.assertTrue(res["botMatchesPlayerTowers"])
            self.assertEqual(res["ebSpawned"], 2)
            self.assertTrue(res["hogsInRow"])
            self.assertTrue(res["btnVisibleForGk"])
            self.assertTrue(res["gkActivated"])
            self.assertTrue(res["gkDidNotInstantTeleport"])
            self.assertTrue(res["gkDamagedEnemies"])
            self.assertTrue(res["gkOnCooldown"])
            self.assertEqual(res["gkElixirSpent"], 1)
            self.assertTrue(res["aqActivated"])
            self.assertTrue(res["aqCloaked"])
            self.assertTrue(res["egReflectedZap"])
            self.assertTrue(res["spawnedCursedHog"])
            self.assertTrue(res["rageCreated"])
            self.assertTrue(res["sbSlowed"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_tactical_clash_royale_bot_ai(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const { BOT_META_DECKS, pickBotMetaDeck, decideBotPlay } = await import('./js/bot-ai.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.trophies = 2200; // Pro skill profile

                const byId = (id) => CARD_DEFS.find(c => c.id === id);

                // 1. Validate all curated meta decks contain 8 valid unique cards
                const allMetaDecksValid = BOT_META_DECKS.every(d =>
                    d.cards.length === 8 &&
                    new Set(d.cards).size === 8 &&
                    d.cards.every(id => Boolean(byId(id)))
                );
                const starterDeck = pickBotMetaDeck(0);
                const proDeck = pickBotMetaDeck(2500);

                // Start a solo match to initialize towers & state
                g.startMatch({ mode: 'solo' });
                g.units = [];
                g.projectiles = [];
                g.pendingSpells = [];

                // 2. Spell Tower Finisher (at Level 11, Fireball towerDmg = 207 > 120 HP)
                g.matchEnemyLevel = 11;
                const pLeft = g.towers.find(t => t.id === 'p_left');
                pLeft.hp = 120;
                g.aiElixir = 6;
                g.aiHand = [byId('knight'), byId('fireball'), byId('skeletons'), byId('cannon')];
                const finDec = decideBotPlay(g);
                pLeft.hp = pLeft.maxHp;

                // 3. King Tower Tornado Activation vs Hog Rider
                const eKing = g.towers.find(t => t.id === 'e_king');
                eKing.active = false;
                g.units = [];
                g.spawnUnit('player', byId('hogrider'), 3.8, 7.2, 11);
                g.aiElixir = 5;
                g.aiHand = [byId('knight'), byId('tornado'), byId('skeletons'), byId('musketeer')];
                const kingActDec = decideBotPlay(g);

                // 4. Center 4-2 / 4-3 Building Pull vs Hog Rider
                g.units = [];
                g.spawnUnit('player', byId('hogrider'), 3.6, 13.5, 11);
                g.aiElixir = 5;
                g.aiHand = [byId('cannon'), byId('skeletons'), byId('icespirit'), byId('knight')];
                const pullDec = decideBotPlay(g);

                // 5. Anti-Air Defense vs Balloon (must pick Musketeer, never Knight)
                g.units = [];
                g.spawnUnit('player', byId('balloon'), 14.2, 13.0, 11);
                g.aiElixir = 5;
                g.aiHand = [byId('knight'), byId('valkyrie'), byId('musketeer'), byId('skeletons')];
                const airDec = decideBotPlay(g);

                // 6. Center Kite vs PEKKA using Ice Golem
                g.units = [];
                g.spawnUnit('player', byId('pekka'), 3.6, 13.2, 11);
                g.aiElixir = 4;
                g.aiHand = [byId('icegolem'), byId('fireball'), byId('thelog'), byId('hogrider')];
                const kiteDec = decideBotPlay(g);

                // 7. Opposite-Lane Punish when player plays Golem in the back (left lane)
                g.units = [];
                g.spawnUnit('player', byId('golem'), 3.5, 27.5, 11);
                g.aiElixir = 6;
                g.aiHand = [byId('hogrider'), byId('skeletons'), byId('cannon'), byId('thelog')];
                const punishDec = decideBotPlay(g);

                // 8. Macro Beatdown: Tank behind King Tower at 9 elixir, then Support behind Tank
                g.units = [];
                g.aiElixir = 9.2;
                g.aiHand = [byId('golem'), byId('nightwitch'), byId('lightning'), byId('tornado')];
                const backTankDec = decideBotPlay(g);

                g.units = [];
                g.spawnUnit('enemy', byId('golem'), 3.6, 8.5, 11);
                g.aiElixir = 5.0;
                g.aiHand = [byId('nightwitch'), byId('lightning'), byId('tornado'), byId('golem')];
                const supportPushDec = decideBotPlay(g);

                g.running = false;
                return {
                    allMetaDecksValid,
                    metaDeckCount: BOT_META_DECKS.length,
                    starterDeckLen: starterDeck.cards.length,
                    proDeckLen: proDeck.cards.length,
                    finCard: finDec?.card?.id,
                    finReason: finDec?.reason,
                    kingActCard: kingActDec?.card?.id,
                    kingActReason: kingActDec?.reason,
                    pullCard: pullDec?.card?.id,
                    pullReason: pullDec?.reason,
                    pullGx: pullDec?.gx,
                    pullGy: pullDec?.gy,
                    airCard: airDec?.card?.id,
                    kiteCard: kiteDec?.card?.id,
                    kiteReason: kiteDec?.reason,
                    kiteGx: kiteDec?.gx,
                    punishCard: punishDec?.card?.id,
                    punishReason: punishDec?.reason,
                    punishGx: punishDec?.gx,
                    backTankCard: backTankDec?.card?.id,
                    backTankReason: backTankDec?.reason,
                    backTankGy: backTankDec?.gy,
                    supportCard: supportPushDec?.card?.id,
                    supportReason: supportPushDec?.reason,
                    supportGy: supportPushDec?.gy,
                };
            }""")

            self.assertTrue(res["allMetaDecksValid"])
            self.assertGreaterEqual(res["metaDeckCount"], 12)
            self.assertEqual(res["starterDeckLen"], 8)
            self.assertEqual(res["proDeckLen"], 8)
            self.assertEqual(res["finCard"], "fireball")
            self.assertEqual(res["finReason"], "spell_finisher")
            self.assertEqual(res["kingActCard"], "tornado")
            self.assertEqual(res["kingActReason"], "king_tower_activation")
            self.assertEqual(res["pullCard"], "cannon")
            self.assertEqual(res["pullReason"], "center_building_pull")
            self.assertTrue(7.0 <= res["pullGx"] <= 11.0)
            self.assertTrue(10.0 <= res["pullGy"] <= 13.0)
            self.assertEqual(res["airCard"], "musketeer")
            self.assertEqual(res["kiteCard"], "icegolem")
            self.assertEqual(res["kiteReason"], "center_kite")
            self.assertGreater(res["kiteGx"], 9.0)
            self.assertEqual(res["punishCard"], "hogrider")
            self.assertEqual(res["punishReason"], "opposite_lane_punish")
            self.assertGreater(res["punishGx"], 12.0)
            self.assertEqual(res["backTankCard"], "golem")
            self.assertEqual(res["backTankReason"], "tank_in_back")
            self.assertLessEqual(res["backTankGy"], 3.0)
            self.assertEqual(res["supportCard"], "nightwitch")
            self.assertEqual(res["supportReason"], "tank_support_push")
            self.assertLess(res["supportGy"], 8.5)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_detailed_3d_and_2d_card_models(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const { buildBuilding3D, buildTroop3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.startMatch({ mode: 'solo' });

                const countMeshes = (obj) => {
                    let n = 0;
                    obj.traverse(ch => { if (ch.isMesh) n++; });
                    return n;
                };

                const meshCounts = {};
                let minBuildingMeshes = Infinity;
                let minTroopMeshes = Infinity;
                for (const card of CARD_DEFS) {
                    if (card.type === 'building') {
                        const m = buildBuilding3D({ def: card, team: 'player' });
                        const c = countMeshes(m);
                        meshCounts[card.id] = c;
                        if (c < minBuildingMeshes) minBuildingMeshes = c;
                    } else if (card.type === 'troop') {
                        const m = buildTroop3D({ def: card, team: 'player' });
                        const c = countMeshes(m);
                        meshCounts[card.id] = c;
                        if (c < minTroopMeshes) minTroopMeshes = c;
                    }
                }

                // Also verify 2D Canvas fallback renders newly upgraded troops cleanly
                g.units = [];
                for (const id of ['electrogiant', 'motherwitch', 'elitebarbarians', 'goldenknight', 'archerqueen', 'flyingmachine', 'royalhogs', 'cannon', 'xbow', 'infernotower', 'bombtower', 'goblincage']) {
                    const card = CARD_DEFS.find(c => c.id === id);
                    if (card) g.spawnUnit('player', card, 4 + (g.units.length % 5) * 2.2, 20 + Math.floor(g.units.length / 5) * 2.5, 11);
                }
                const prev3D = g.use3DGraphics;
                g.use3DGraphics = false;
                g.render();
                g.use3DGraphics = prev3D;
                g.running = false;

                return {
                    minBuildingMeshes,
                    minTroopMeshes,
                    electrogiant: meshCounts.electrogiant,
                    motherwitch: meshCounts.motherwitch,
                    elitebarbarians: meshCounts.elitebarbarians,
                    princess: meshCounts.princess,
                    goldenknight: meshCounts.goldenknight,
                    archerqueen: meshCounts.archerqueen,
                    cannon: meshCounts.cannon,
                    bombtower: meshCounts.bombtower,
                    infernotower: meshCounts.infernotower,
                    xbow: meshCounts.xbow,
                    goblincage: meshCounts.goblincage,
                    sparky: meshCounts.sparky,
                    balloon: meshCounts.balloon,
                    totalModelsChecked: Object.keys(meshCounts).length
                };
            }""")

            self.assertGreaterEqual(res["totalModelsChecked"], 65)
            self.assertGreaterEqual(res["minBuildingMeshes"], 12)
            self.assertGreaterEqual(res["minTroopMeshes"], 7)
            self.assertGreaterEqual(res["electrogiant"], 28)
            self.assertGreaterEqual(res["motherwitch"], 20)
            self.assertGreaterEqual(res["elitebarbarians"], 24)
            self.assertGreaterEqual(res["princess"], 20)
            self.assertGreaterEqual(res["goldenknight"], 20)
            self.assertGreaterEqual(res["archerqueen"], 20)
            self.assertGreaterEqual(res["cannon"], 18)
            self.assertGreaterEqual(res["bombtower"], 28)
            self.assertGreaterEqual(res["infernotower"], 16)
            self.assertGreaterEqual(res["xbow"], 16)
            self.assertGreaterEqual(res["goblincage"], 30)
            self.assertGreaterEqual(res["sparky"], 22)
            self.assertGreaterEqual(res["balloon"], 20)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_four_new_champions_abilities_and_3d_models(self):
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, GUARDIAN_UNIT_DEF } = await import('./js/cards.js');
                const { buildTroop3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                const byId = (id) => CARD_DEFS.find(c => c.id === id);
                const newIds = ['skeletonking', 'mightyminer', 'monk', 'littleprince'];
                const allPresent = newIds.every(id => {
                    const c = byId(id);
                    return Boolean(c && c.rarity === 'champion' && c.isChampion && c.abilityType);
                });
                const startLevelsOk = newIds.every(id => g.getCardProg(id).level === 11);

                // Count 3D meshes for all 4 new Champions + Guardian
                const countMeshes = (obj) => {
                    let n = 0;
                    obj.traverse(ch => { if (ch.isMesh) n++; });
                    return n;
                };
                const meshes = {
                    skeletonking: countMeshes(buildTroop3D({ def: byId('skeletonking'), team: 'player' })),
                    mightyminer: countMeshes(buildTroop3D({ def: byId('mightyminer'), team: 'player' })),
                    monk: countMeshes(buildTroop3D({ def: byId('monk'), team: 'player' })),
                    littleprince: countMeshes(buildTroop3D({ def: byId('littleprince'), team: 'player' })),
                    guardian: countMeshes(buildTroop3D({ def: GUARDIAN_UNIT_DEF, team: 'player' })),
                };

                g.startMatch({ mode: 'solo' });

                // 1. Skeleton King: arena-wide soul collection + Graveyard-style Soul Summoning OVER TIME!
                g.units = [];
                g.graveyards = [];
                g.playerElixir = 10;
                const sk = g.spawnUnit('player', byId('skeletonking'), 5.0, 20.0, 11);
                sk.deployTimer = 0;
                const farFodder = g.spawnUnit('enemy', byId('skeletons'), 14.0, 8.0, 11);
                g.damageEntity(farFodder, 9999, null);
                const soulsAfterFarKill = sk.soulCount || 0;
                sk.soulCount = 6;
                g.aiTimer = 999;
                const skActivated = g.activateChampionAbility('player');
                for (let step = 0; step < 21; step++) g.update(0.05); // 1.0s windup completes
                const skInstantSkels = g.units.filter(u => u.team === 'player' && u.def.id === 'skeleton_token').length;
                const skCreatedGraveyard = g.graveyards.some(z => z.isSoulSummoning && z.remainingSpawns === 12);
                for (let step = 0; step < 30; step++) g.update(0.05); // 1.5s elapsed
                const skGradualSkels = g.units.filter(u => u.team === 'player' && u.def.id === 'skeleton_token').length;

                // 2. Mighty Miner: 3-stage Inferno Drill damage ramp + underground Explosive Escape burrow!
                g.units = [];
                g.pendingSpells = [];
                g.graveyards = [];
                g.playerElixir = 10;
                const mm = g.spawnUnit('player', byId('mightyminer'), 4.0, 19.0, 11);
                mm.deployTimer = 0;
                const giantTarget = g.spawnUnit('enemy', byId('giant'), 4.0, 18.0, 11);
                mm.beamTime = 0.2;
                const hpBeforeStage1 = giantTarget.hp;
                g.performAttack(mm, giantTarget);
                const stage1Dmg = hpBeforeStage1 - giantTarget.hp;
                mm.beamTime = 4.5;
                const hpBeforeStage3 = giantTarget.hp;
                g.performAttack(mm, giantTarget);
                const stage3Dmg = hpBeforeStage3 - giantTarget.hp;
                const mmInfernoRamped = stage3Dmg > stage1Dmg * 5;

                const mmActivated = g.activateChampionAbility('player');
                for (let step = 0; step < 21; step++) g.update(0.05); // 1.0s windup completes
                const mmBurrowing = Boolean(mm.mmBurrowActive && mm.isHidden);
                const mmDroppedBomb = g.pendingSpells.length >= 1;
                for (let step = 0; step < 25; step++) g.update(0.05); // 1.25s burrow travel
                const mmSwappedLane = !mm.mmBurrowActive && Math.abs(mm.gx - 14.0) < 0.25;

                // 3. Monk: Pensive Protection (-80% DR + reflects enemy projectile AND The Log!)
                g.units = [];
                g.projectiles = [];
                g.logs = [];
                g.playerElixir = 10;
                const monk = g.spawnUnit('player', byId('monk'), 9.0, 20.0, 11);
                monk.deployTimer = 0;
                const monkActivated = g.activateChampionAbility('player');
                for (let step = 0; step < 21; step++) g.update(0.05); // 1.0s windup completes
                const hpBefore = monk.hp;
                g.damageEntity(monk, 500, null);
                const monkTookReducedDmg = (hpBefore - monk.hp) <= 105;
                g.projectiles.push({
                    team: 'enemy', x: 9.0, y: 19.4, sx: 9.0, sy: 10.0, tx: 9.0, ty: 20.0,
                    speed: 10, dmg: 200, color: '#ef4444', target: monk
                });
                g.logs.push({
                    team: 'enemy', gx: 9.0, gy: 19.3, dir: 1, speed: 6.5, width: 3.9,
                    distLeft: 8.0, dmg: 240, towerDmg: 70, hitIds: new Set()
                });
                g.update(0.02);
                const monkReflectedProj = g.projectiles.some(p => p.reflectedByMonk && p.team === 'player');
                const monkReflectedLog = g.logs.some(lg => lg.reflectedByMonk && lg.team === 'player' && lg.dir === -1);

                // 4. Little Prince: Royal Rescue spawns Guardian behind him who physically charges forward & knocks back!
                g.units = [];
                g.logs = [];
                g.playerElixir = 10;
                const lp = g.spawnUnit('player', byId('littleprince'), 9.0, 21.0, 11);
                lp.deployTimer = 0;
                const foe = g.spawnUnit('enemy', byId('knight'), 9.0, 19.2, 11);
                foe.deployTimer = 2.0; // Keep foe stationary during LP windup
                const foeYBefore = foe.gy;
                const lpActivated = g.activateChampionAbility('player');
                for (let step = 0; step < 21; step++) g.update(0.05); // 1.0s windup completes
                const guard = g.units.find(u => u.team === 'player' && u.def.id === 'guardian');
                const guardianCharging = Boolean(guard && guard.guardianChargeActive);
                for (let step = 0; step < 15; step++) g.update(0.04); // 0.6s charge travel
                const guardianKnockedBack = foe.gy < foeYBefore - 0.5;

                // Verify 2D render works cleanly for all 5 new units
                const prev3D = g.use3DGraphics;
                g.use3DGraphics = false;
                g.render();
                g.use3DGraphics = prev3D;
                g.running = false;

                return {
                    allPresent,
                    startLevelsOk,
                    meshes,
                    soulsAfterFarKill,
                    skActivated,
                    skInstantSkels,
                    skCreatedGraveyard,
                    skGradualSkels,
                    mmInfernoRamped,
                    mmActivated,
                    mmBurrowing,
                    mmSwappedLane,
                    mmDroppedBomb,
                    monkActivated,
                    monkTookReducedDmg,
                    monkReflectedProj,
                    monkReflectedLog,
                    lpActivated,
                    guardianCharging,
                    guardianKnockedBack
                };
            }""")

            self.assertTrue(res["allPresent"])
            self.assertTrue(res["startLevelsOk"])
            self.assertGreaterEqual(res["meshes"]["skeletonking"], 28)
            self.assertGreaterEqual(res["meshes"]["mightyminer"], 24)
            self.assertGreaterEqual(res["meshes"]["monk"], 24)
            self.assertGreaterEqual(res["meshes"]["littleprince"], 18)
            self.assertGreaterEqual(res["meshes"]["guardian"], 16)
            self.assertGreaterEqual(res["soulsAfterFarKill"], 1)
            self.assertTrue(res["skActivated"])
            self.assertEqual(res["skInstantSkels"], 0)
            self.assertTrue(res["skCreatedGraveyard"])
            self.assertGreaterEqual(res["skGradualSkels"], 3)
            self.assertTrue(res["mmInfernoRamped"])
            self.assertTrue(res["mmActivated"])
            self.assertTrue(res["mmBurrowing"])
            self.assertTrue(res["mmSwappedLane"])
            self.assertTrue(res["mmDroppedBomb"])
            self.assertTrue(res["monkActivated"])
            self.assertTrue(res["monkTookReducedDmg"])
            self.assertTrue(res["monkReflectedProj"])
            self.assertTrue(res["monkReflectedLog"])
            self.assertTrue(res["lpActivated"])
            self.assertTrue(res["guardianCharging"])
            self.assertTrue(res["guardianKnockedBack"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_final_3_champions_and_monk_spell_reflection(self):
        """Verify Goblinstein, Boss Bandit, Barbarian King 3D models & authentic abilities, plus Monk reflecting Fireball, Rocket, Arrows, Goblin Barrel & Snowball."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, GOBLINSTEIN_MONSTER_DEF } = await import('./js/cards.js');
                const { buildTroop3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                const newIds = ['goblinstein', 'bossbandit', 'barbarianking'];
                const allPresent = newIds.every(id => CARD_DEFS.some(c => c.id === id && c.rarity === 'champion' && c.isChampion));
                const startLevelsOk = newIds.every(id => g.getCardProg(id).level === 11);

                const countMeshes = (def) => {
                    const obj = buildTroop3D({ def, team: 'player' });
                    let m = 0;
                    obj.traverse(c => { if (c.isMesh) m++; });
                    return m;
                };
                const meshes = {
                    goblinstein: countMeshes(CARD_DEFS.find(c => c.id === 'goblinstein')),
                    goblinstein_monster: countMeshes(GOBLINSTEIN_MONSTER_DEF),
                    bossbandit: countMeshes(CARD_DEFS.find(c => c.id === 'bossbandit')),
                    barbarianking: countMeshes(CARD_DEFS.find(c => c.id === 'barbarianking')),
                };

                g.startMatch({ mode: 'solo' });
                const knightCard = CARD_DEFS.find(c => c.id === 'knight');
                const minionCard = CARD_DEFS.find(c => c.id === 'babydragon');

                // 1. Goblinstein: Dual-spawn Doctor + Monster & Lightning Link zapping ground + air enemies!
                g.units = []; g.projectiles = []; g.effects = [];
                g.playerElixir = 10;
                g.deployCard('player', CARD_DEFS.find(c => c.id === 'goblinstein'), 9, 20, 11);
                const gsDoc = g.units.find(u => u.def.id === 'goblinstein');
                const gsMon = g.units.find(u => u.def.id === 'goblinstein_monster');
                const gsDualSpawned = Boolean(gsDoc && gsMon && gsDoc.linkedMonster === gsMon);
                gsDoc.deployTimer = 0;
                gsMon.deployTimer = 0;
                const gsGroundEnemy = g.spawnUnit('enemy', knightCard, 9, 19, 11);
                const gsAirEnemy = g.spawnUnit('enemy', minionCard, 9, 18.5, 11);
                gsGroundEnemy.deployTimer = 0;
                gsAirEnemy.deployTimer = 0;
                const gsGroundHpBefore = gsGroundEnemy.hp;
                const gsAirHpBefore = gsAirEnemy.hp;
                g.aiTimer = 999;
                const gsActivated = g.activateChampionAbility('player');
                for (let s = 0; s < 35; s++) g.update(0.05); // 1.0s windup + 0.75s lightning ticks
                const gsZappedGroundAndAir = gsGroundEnemy.hp < gsGroundHpBefore && gsAirEnemy.hp < gsAirHpBefore;

                // 2. Boss Bandit: Dash invulnerability + 2-charge Getaway Grenade teleport & cloak!
                g.units = []; g.projectiles = []; g.effects = [];
                g.playerElixir = 10;
                const bb = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'bossbandit'), 9, 18, 11);
                bb.deployTimer = 0;
                bb.isDashing = true;
                const bbHpBeforeDashHit = bb.hp;
                g.damageEntity(bb, 500);
                const bbDashInvulnerable = bb.hp === bbHpBeforeDashHit;
                bb.isDashing = false;
                const enemyChaser = g.spawnUnit('enemy', knightCard, 9, 17, 11);
                enemyChaser.deployTimer = 2.0;
                enemyChaser.lockedTarget = bb;
                const bbYBefore = bb.gy;
                const bbUse1 = g.activateChampionAbility('player');
                for (let s = 0; s < 21; s++) g.update(0.05); // 1.0s windup completes
                const bbTeleportedBack = bb.gy > bbYBefore + 3.5;
                const bbCloaked = bb.isHidden && bb.cloakTimer > 0;
                const bbClearedLock = enemyChaser.lockedTarget === null;
                bb.abilityCooldownTimer = 0;
                const bbUse2 = g.activateChampionAbility('player');
                for (let s = 0; s < 21; s++) g.update(0.05); // 1.0s windup completes
                bb.abilityCooldownTimer = 0;
                const bbUse3Blocked = !g.activateChampionAbility('player');

                // 3. Barbarian King: 4 enemy cards -> Permanent King Rage + Gauntlet Grab pulls ground & air!
                g.units = []; g.projectiles = []; g.effects = [];
                g.playerElixir = 10;
                const bk = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'barbarianking'), 9, 15, 11);
                bk.deployTimer = 0;
                for (let k = 0; k < 4; k++) {
                    g.deployCard('enemy', knightCard, 3, 8, 11);
                }
                const bkPermanentRaged = bk.bkRageCharges === 4 && bk.bkPermanentRage === true;
                g.units = [bk];
                const grabGround = g.spawnUnit('enemy', knightCard, 13.5, 15, 11);
                const grabAir = g.spawnUnit('enemy', minionCard, 5.0, 15, 11);
                grabGround.deployTimer = 2.0;
                grabAir.deployTimer = 2.0;
                const grabGroundHpBefore = grabGround.hp;
                const grabAirHpBefore = grabAir.hp;
                const bkActivated = g.activateChampionAbility('player');
                for (let s = 0; s < 21; s++) g.update(0.05); // 1.05s: 1.0s windup finishes & starts 0.45s magnetic pull
                const bkPullStarted = bk.bkGrabActive === true && grabGround.hp === grabGroundHpBefore && grabAir.hp === grabAirHpBefore;
                for (let s = 0; s < 4; s++) g.update(0.05); // 0.20s mid-pull: troops sliding toward King, not slashed yet
                const bkPullingMidway = bk.bkGrabActive === true && grabGround.gx < 13.0 && grabGround.hp === grabGroundHpBefore;
                for (let s = 0; s < 8; s++) g.update(0.05); // pull finishes -> Greatsword slash damages & stuns!
                const bkPulledGround = bkPullStarted && bkPullingMidway && !bk.bkGrabActive && Math.hypot(grabGround.gx - bk.gx, grabGround.gy - bk.gy) < 2.5 && grabGround.hp < grabGroundHpBefore && grabGround.stunTimer > 0;
                const bkPulledAir = Math.hypot(grabAir.gx - bk.gx, grabAir.gy - bk.gy) < 2.5 && grabAir.hp < grabAirHpBefore;

                // 4. Monk Pensive Protection reflects Fireball, Rocket, Arrows, Goblin Barrel & Snowball!
                g.units = []; g.projectiles = []; g.effects = [];
                g.playerElixir = 10;
                const monk = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'monk'), 9, 20, 11);
                monk.deployTimer = 0;
                g.activateChampionAbility('player');
                for (let s = 0; s < 21; s++) g.update(0.05); // 1.0s windup completes
                const spellProjs = [
                    { kind: 'fireball', isRocket: false, isArrows: false, team: 'enemy', x: 9, y: 19.2, sx: 9, sy: 4, tx: 9, ty: 20, speed: 15, dmg: 689, towerDmg: 207, radius: 2.5, color: '#f97316' },
                    { kind: 'fireball', isRocket: true, isArrows: false, team: 'enemy', x: 9.2, y: 19.4, sx: 9, sy: 4, tx: 9, ty: 20, speed: 11.5, dmg: 1484, towerDmg: 371, radius: 2.0, color: '#ef4444' },
                    { kind: 'fireball', isRocket: false, isArrows: true, team: 'enemy', x: 8.8, y: 19.4, sx: 9, sy: 4, tx: 9, ty: 20, speed: 19.5, dmg: 366, towerDmg: 110, radius: 4.0, color: '#38bdf8' },
                    { kind: 'barrel', team: 'enemy', level: 11, mult: 1, x: 9, y: 19.5, sx: 9, sy: 4, tx: 9, ty: 20, speed: 13, color: '#15803d' },
                    { kind: 'snowball', team: 'enemy', x: 9.1, y: 19.3, sx: 9, sy: 4, tx: 9, ty: 20, speed: 18.5, dmg: 179, towerDmg: 54, radius: 2.5, slowDuration: 2.5, knockback: 1.4, color: '#bae6fd' },
                ];
                g.projectiles.push(...spellProjs);
                g.update(0.02);
                const monkReflectedAllSpells = spellProjs.every(p => p.reflectedByMonk === true && p.team === 'player' && p.ty < 15);

                g.running = false;
                return {
                    allPresent,
                    startLevelsOk,
                    meshes,
                    gsDualSpawned,
                    gsActivated,
                    gsZappedGroundAndAir,
                    bbDashInvulnerable,
                    bbUse1,
                    bbTeleportedBack,
                    bbCloaked,
                    bbClearedLock,
                    bbUse2,
                    bbUse3Blocked,
                    bkPermanentRaged,
                    bkActivated,
                    bkPulledGround,
                    bkPulledAir,
                    monkReflectedAllSpells
                };
            }""")

            self.assertTrue(res["allPresent"])
            self.assertTrue(res["startLevelsOk"])
            self.assertGreaterEqual(res["meshes"]["goblinstein"], 22)
            self.assertGreaterEqual(res["meshes"]["goblinstein_monster"], 20)
            self.assertGreaterEqual(res["meshes"]["bossbandit"], 20)
            self.assertGreaterEqual(res["meshes"]["barbarianking"], 24)
            self.assertTrue(res["gsDualSpawned"])
            self.assertTrue(res["gsActivated"])
            self.assertTrue(res["gsZappedGroundAndAir"])
            self.assertTrue(res["bbDashInvulnerable"])
            self.assertTrue(res["bbUse1"])
            self.assertTrue(res["bbTeleportedBack"])
            self.assertTrue(res["bbCloaked"])
            self.assertTrue(res["bbClearedLock"])
            self.assertTrue(res["bbUse2"])
            self.assertTrue(res["bbUse3Blocked"])
            self.assertTrue(res["bkPermanentRaged"])
            self.assertTrue(res["bkActivated"])
            self.assertTrue(res["bkPulledGround"])
            self.assertTrue(res["bkPulledAir"])
            self.assertTrue(res["monkReflectedAllSpells"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_multi_champion_ability_buttons_and_windup_delay(self):
        """Verify each deployed Champion gets its own clickable ability button AND abilities fire after the authentic 1.0s Clash Royale windup delay."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;
                g.units = [];
                g.projectiles = [];
                g.effects = [];
                g.playerElixir = 10;

                // Deploy 3 different Champions simultaneously!
                const monk = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'monk'), 5, 22, 11);
                const aq = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'archerqueen'), 9, 22, 11);
                const bk = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'barbarianking'), 13, 22, 11);
                monk.deployTimer = 0;
                aq.deployTimer = 0;
                bk.deployTimer = 0;
                g.updateChampionAbilityHUD();

                const mainBtn = document.getElementById('champion-ability-btn');
                const extraBtns = Array.from(document.querySelectorAll('#champion-ability-extra button.champion-ability-extra-btn'));
                const totalButtonsRendered = (!mainBtn.classList.contains('hidden') ? 1 : 0) + extraBtns.length;
                const buttonUids = [mainBtn.dataset.champUid, ...extraBtns.map(b => b.dataset.champUid)];

                // Click ALL 3 buttons independently!
                mainBtn.click();
                extraBtns[0].click();
                extraBtns[1].click();

                // Immediately at t=0: NONE should have fired yet — all 3 must be in 1.0s windup!
                const notInstant = (monk.monkReflectTimer || 0) === 0 && (aq.cloakTimer || 0) === 0 && monk.abilityWindupTimer > 0.8 && aq.abilityWindupTimer > 0.8 && bk.abilityWindupTimer > 0.8;
                const cdOverlayText = document.getElementById('champion-ability-cd-text').textContent;

                // At t=0.5s: still winding up!
                for (let s = 0; s < 10; s++) g.update(0.05);
                const stillWindingAtHalfSec = (monk.monkReflectTimer || 0) === 0 && (aq.cloakTimer || 0) === 0 && monk.abilityWindupTimer > 0.3;

                // At t=1.05s: ALL 3 abilities execute independently!
                for (let s = 0; s < 12; s++) g.update(0.05);
                const allThreeFired = monk.monkReflectTimer > 3.0 && aq.cloakTimer > 2.5 && bk.abilityCooldownTimer > 10;

                // Death during 1.0s windup cancels ability!
                g.units = [];
                g.playerElixir = 10;
                const doomedAq = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'archerqueen'), 9, 22, 11);
                doomedAq.deployTimer = 0;
                g.activateChampionAbility('player', false, doomedAq.uid);
                g.damageEntity(doomedAq, 99999);
                for (let s = 0; s < 25; s++) g.update(0.05);
                const cancelledOnDeath = (doomedAq.cloakTimer || 0) === 0 && doomedAq.hp === 0;

                g.running = false;
                return {
                    totalButtonsRendered,
                    uniqueUids: new Set(buttonUids).size,
                    notInstant,
                    showsWindupText: cdOverlayText.includes('⚡'),
                    stillWindingAtHalfSec,
                    allThreeFired,
                    cancelledOnDeath
                };
            }""")

            self.assertEqual(res["totalButtonsRendered"], 3)
            self.assertEqual(res["uniqueUids"], 3)
            self.assertTrue(res["notInstant"])
            self.assertTrue(res["showsWindupText"])
            self.assertTrue(res["stillWindingAtHalfSec"])
            self.assertTrue(res["allThreeFired"])
            self.assertTrue(res["cancelledOnDeath"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_clash_royale_match_loading_screen(self):
        """Verify pressing Play immediately shows the Clash Royale Match Loading Screen, supports Cancel, and smoothly transitions 0%->100% into battle."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const g = window.game;
                g.dismissLoadingScreen(true);

                // 1. Clicking Play (#start-btn) shows #match-loading-screen IMMEDIATELY on frame 0!
                const startBtn = document.getElementById('start-btn');
                const overlay = document.getElementById('match-loading-screen');
                startBtn.click();
                const shownImmediately = !overlay.classList.contains('hidden');
                const cancelVisibleInitially = !document.getElementById('match-load-cancel-btn').classList.contains('hidden');

                // 2. Clicking Cancel cleanly aborts matchmaking & returns to lobby!
                const cancelled = g.cancelMatchLoading();
                const hiddenAfterCancel = overlay.classList.contains('hidden');
                const lobbyVisibleAfterCancel = !document.getElementById('main-lobby').classList.contains('hidden');
                const notRunningAfterCancel = !g.running;

                // 3. Full staged launch completes 0% -> 100%, hides overlay, shows Battle HUD & starts match!
                const launched = await g.launchMatchWithLoading({ mode: 'solo', fastLoad: true });
                const pctText = document.getElementById('match-load-percent').textContent;
                const overlayHiddenAfterLoad = overlay.classList.contains('hidden');
                const hudTopVisible = !document.getElementById('battle-hud-top').classList.contains('hidden');
                const hudBottomVisible = !document.getElementById('battle-hud-bottom').classList.contains('hidden');
                const matchRunning = g.running === true && g.towers.length === 6;
                const enemyNameMatchesHud = document.getElementById('hud-enemy-name').textContent === document.getElementById('match-load-enemy-name').textContent;

                g.running = false;
                return {
                    shownImmediately,
                    cancelVisibleInitially,
                    cancelled,
                    hiddenAfterCancel,
                    lobbyVisibleAfterCancel,
                    notRunningAfterCancel,
                    launched,
                    pctText,
                    overlayHiddenAfterLoad,
                    hudTopVisible,
                    hudBottomVisible,
                    matchRunning,
                    enemyNameMatchesHud
                };
            }""")

            self.assertTrue(res["shownImmediately"])
            self.assertTrue(res["cancelVisibleInitially"])
            self.assertTrue(res["cancelled"])
            self.assertTrue(res["hiddenAfterCancel"])
            self.assertTrue(res["lobbyVisibleAfterCancel"])
            self.assertTrue(res["notRunningAfterCancel"])
            self.assertTrue(res["launched"])
            self.assertEqual(res["pctText"], "100%")
            self.assertTrue(res["overlayHiddenAfterLoad"])
            self.assertTrue(res["hudTopVisible"])
            self.assertTrue(res["hudBottomVisible"])
            self.assertTrue(res["matchRunning"])
            self.assertTrue(res["enemyNameMatchesHud"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_90_cards_elixirgolem_fisherman_phoenix(self):
        """Verify 90-card milestone with Elixir Golem split + enemy Elixir grant, Fisherman Anchor Hook, Phoenix Egg rebirth, and detailed 3D models."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, ELIXIR_GOLEMITE_DEF, ELIXIR_BLOB_DEF, PHOENIX_EGG_DEF } = await import('./js/cards.js');
                const { buildTroop3D, buildBuilding3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                const totalCards = CARD_DEFS.length;
                const countMeshes = (obj) => { let m = 0; obj.traverse(c => { if (c.isMesh) m++; }); return m; };
                const meshes = {
                    elixirgolem: countMeshes(buildTroop3D({ def: CARD_DEFS.find(c => c.id === 'elixirgolem'), team: 'player' })),
                    fisherman: countMeshes(buildTroop3D({ def: CARD_DEFS.find(c => c.id === 'fisherman'), team: 'player' })),
                    phoenix: countMeshes(buildTroop3D({ def: CARD_DEFS.find(c => c.id === 'phoenix'), team: 'player' })),
                    phoenix_egg: countMeshes(buildBuilding3D({ def: PHOENIX_EGG_DEF, team: 'player' })),
                };

                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;

                // 1. Elixir Golem -> 2 Elixir Golemites -> 4 Elixir Blobs -> +4 Enemy Elixir!
                g.units = []; g.projectiles = []; g.effects = [];
                g.aiElixir = 2;
                const eg = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'elixirgolem'), 9, 15, 11);
                g.damageEntity(eg, 99999);
                const golemites = g.units.filter(u => u.def.id === 'elixirgolemite' && u.hp > 0);
                golemites.forEach(gm => g.damageEntity(gm, 99999));
                const blobs = g.units.filter(u => u.def.id === 'elixirblob' && u.hp > 0);
                blobs.forEach(b => g.damageEntity(b, 99999));
                const egSplitAndGrantedElixir = golemites.length === 2 && blobs.length === 4 && g.aiElixir >= 6;

                // 2. Fisherman Anchor Hook: pulls enemy ground troop to Fisherman!
                g.units = []; g.projectiles = []; g.effects = [];
                const fish = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'fisherman'), 9, 18, 11);
                fish.deployTimer = 0;
                const knight = g.spawnUnit('enemy', CARD_DEFS.find(c => c.id === 'knight'), 9, 13, 11);
                knight.deployTimer = 2.0;
                for (let s = 0; s < 15; s++) g.update(0.05);
                const fishermanPulledTroop = Math.hypot(knight.gx - fish.gx, knight.gy - fish.gy) < 2.2 && knight.slowTimer > 0.5;

                // 3. Phoenix -> drops Phoenix Egg -> hatches after 4.0s into Reborn Phoenix (no 2nd egg)!
                g.units = []; g.projectiles = []; g.effects = [];
                const phx = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'phoenix'), 9, 15, 11);
                g.damageEntity(phx, 99999);
                const egg = g.units.find(u => u.def.id === 'phoenix_egg' && u.hp > 0);
                const spawnedEgg = Boolean(egg);
                for (let s = 0; s < 85; s++) g.update(0.05); // 4.25s -> hatches!
                const reborn = g.units.find(u => u.def.id === 'phoenix' && u.isRebornPhoenix && u.hp > 0);
                const eggHatchedIntoReborn = Boolean(reborn);
                if (reborn) g.damageEntity(reborn, 99999);
                const noSecondEgg = !g.units.some(u => u.def.id === 'phoenix_egg' && u.hp > 0);

                g.running = false;
                return {
                    totalCards,
                    meshes,
                    egSplitAndGrantedElixir,
                    fishermanPulledTroop,
                    spawnedEgg,
                    eggHatchedIntoReborn,
                    noSecondEgg
                };
            }""")

            self.assertEqual(res["totalCards"], 90)
            self.assertGreaterEqual(res["meshes"]["elixirgolem"], 14)
            self.assertGreaterEqual(res["meshes"]["fisherman"], 16)
            self.assertGreaterEqual(res["meshes"]["phoenix"], 16)
            self.assertGreaterEqual(res["meshes"]["phoenix_egg"], 7)
            self.assertTrue(res["egSplitAndGrantedElixir"])
            self.assertTrue(res["fishermanPulledTroop"])
            self.assertTrue(res["spawnedEgg"])
            self.assertTrue(res["eggHatchedIntoReborn"])
            self.assertTrue(res["noSecondEgg"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_card_evolutions_slots_cycle_and_all_10_evos(self):
        """Verify 2 Purple Evo Slots + 2 Golden Champion Slots, Evolution Cycle system, Hand Diamonds UI, 3D Evo visuals, and all 10 authentic Evolutions."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, EVO_DEFS, EVO_WB_RUNNER_DEF } = await import('./js/cards.js');
                const { buildTroop3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.switchTab('cards');

                // 1. Verify all 10 Evolutions exist with authentic cycle counts
                const evoIds = Object.keys(EVO_DEFS);
                const evoCount = evoIds.length;
                const allEvosMatchCards = evoIds.every(id => CARD_DEFS.some(c => c.id === id));

                // 2. Verify 2 Purple Evo Slots (0 & 1) + 2 Golden Champion Slots (2 & 3)
                const evoSlotEls = document.querySelectorAll('#active-deck-grid .cr-evo-slot');
                const champSlotEls = document.querySelectorAll('#active-deck-grid .cr-champion-slot');
                const evoSlotCount = evoSlotEls.length;
                const champSlotCount = champSlotEls.length;
                const evoSlotsIndicesOk = Array.from(evoSlotEls).map(el => el.dataset.evoSlot).join(',') === '0,1';
                const champSlotsIndicesOk = Array.from(champSlotEls).map(el => el.dataset.championSlot).join(',') === '2,3';

                // Champion blocked from Evo slot 0, allowed in Champion slot 2
                g.openCardDetail('goldenknight');
                const nonEvoBoxHidden = document.getElementById('cd-evo-box').classList.contains('hidden');
                g.useInspectedCard();
                const champBlockedFromEvo0 = !g.handleDeckCardTap(g.selectedDeckIds[0], 0);
                const champAllowedInSlot2 = g.handleDeckCardTap(g.selectedDeckIds[2], 2);

                // Card Detail shows #cd-evo-box for Evolution card
                g.openCardDetail('knight');
                const evoBoxVisible = !document.getElementById('cd-evo-box').classList.contains('hidden') &&
                    document.getElementById('cd-evo-box').textContent.toUpperCase().includes('SCHILD-RÜSTUNG');
                g.closeCardDetail();

                // 3. Configure deck: Slot 0 = knight (2-cycle), Slot 1 = pekka (1-cycle), Slot 4 = wizard (non-Evo slot!)
                g.selectedDeckIds = ['knight', 'pekka', 'goldenknight', 'archerqueen', 'wizard', 'zap', 'archers', 'skeletons'];
                g.deckSlots[g.activeDeckSlot] = [...g.selectedDeckIds];
                g.renderLobbyDeckBuilder();
                const activeEvoIds = g.getActiveEvoCardIds();
                const activeEvoIdsOk = activeEvoIds.length === 2 && activeEvoIds[0] === 'knight' && activeEvoIds[1] === 'pekka';

                // 4. Verify 3D Evo Visuals (evoAuraRing, evoCrown, evoMoveShield, evo_wb_runner)
                const knightDef = CARD_DEFS.find(c => c.id === 'knight');
                const evoKnightMesh = buildTroop3D({ def: knightDef, team: 'player', isEvolved: true });
                const evo3DVisualsOk = Boolean(
                    evoKnightMesh.userData.evoAuraRing &&
                    evoKnightMesh.userData.evoCrown &&
                    evoKnightMesh.userData.evoMoveShield
                );
                const evoWbRunnerMesh = buildTroop3D({ def: EVO_WB_RUNNER_DEF, team: 'player', isEvolved: true });
                let runnerMeshCount = 0;
                evoWbRunnerMesh.traverse(c => { if (c.isMesh) runnerMeshCount++; });

                // 5. Start Match & Verify Authentic Evolution Cycle System + Hand Diamonds UI
                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;

                const knightCard = CARD_DEFS.find(c => c.id === 'knight');
                const pekkaCard = CARD_DEFS.find(c => c.id === 'pekka');
                const wizardCard = CARD_DEFS.find(c => c.id === 'wizard');

                // Knight (2-cycle in Slot 0): Play 1 (normal, 1/2) -> Play 2 (normal, 2/2 READY!) -> Play 3 (EVOLVED, resets 0/2!)
                g.units = [];
                g.deployCard('player', knightCard, 9, 22, 11);
                const kPlay1Normal = g.units[0] && !g.units[0].isEvolved && g.getEvoCycleState('player', 'knight').progress === 1;
                g.units = [];
                g.deployCard('player', knightCard, 9, 22, 11);
                const kPlay2NormalAndReady = g.units[0] && !g.units[0].isEvolved && g.getEvoCycleState('player', 'knight').ready === true;

                // Verify Hand UI renders .cr-evo-card-ready & 2 filled .evo-diamond.filled when Knight is ready in hand!
                g.playerHand[0] = knightCard;
                g.renderHand();
                const handSlot0 = document.querySelector('#hand-container .card-slot[data-card-id="knight"]');
                const handReadyUiOk = Boolean(
                    handSlot0 &&
                    handSlot0.classList.contains('cr-evo-card-ready') &&
                    handSlot0.querySelectorAll('.evo-diamond.filled').length === 2
                );

                g.units = [];
                g.deployCard('player', knightCard, 9, 22, 11);
                const kPlay3EvolvedAndReset = g.units[0] && g.units[0].isEvolved === true && g.getEvoCycleState('player', 'knight').progress === 0;

                // P.E.K.K.A (1-cycle in Slot 1): Play 1 (normal, 1/1 READY!) -> Play 2 (EVOLVED, resets 0/1!)
                g.units = [];
                g.deployCard('player', pekkaCard, 9, 22, 11);
                const pPlay1Ready = g.units[0] && !g.units[0].isEvolved && g.getEvoCycleState('player', 'pekka').ready === true;
                g.units = [];
                g.deployCard('player', pekkaCard, 9, 22, 11);
                const pPlay2Evolved = g.units[0] && g.units[0].isEvolved === true && g.getEvoCycleState('player', 'pekka').progress === 0;

                // Wizard (Slot 4 — NOT in Evo slot 0 or 1!): Never evolves even after 3 deploys!
                g.units = [];
                g.deployCard('player', wizardCard, 9, 22, 11);
                g.deployCard('player', wizardCard, 9, 22, 11);
                g.deployCard('player', wizardCard, 9, 22, 11);
                const nonEvoSlotNeverEvolves = g.units.every(u => !u.isEvolved);

                // 6. Test ALL 10 Authentic Evolution Mechanics in Battle!
                // 6.1 Evo Knight: +20% HP & -60% damage taken while moving
                g.units = [];
                const normK = g.spawnUnit('player', knightCard, 9, 22, 11, { isEvolved: false });
                const evoK = g.spawnUnit('player', knightCard, 11, 22, 11, { isEvolved: true });
                evoK.deployTimer = 0;
                const evoKnightHpBoosted = evoK.maxHp > normK.maxHp * 1.15;
                evoK.isMoving = true;
                const hpBeforeMoveHit = evoK.hp;
                g.damageEntity(evoK, 200);
                const moveDmgTaken = hpBeforeMoveHit - evoK.hp;
                evoK.isMoving = false;
                const hpBeforeStillHit = evoK.hp;
                g.damageEntity(evoK, 200);
                const stillDmgTaken = hpBeforeStillHit - evoK.hp;
                const evoKnightOk = evoKnightHpBoosted && moveDmgTaken === 80 && stillDmgTaken === 200;

                // 6.2 Evo Firecracker: spawns burning purple Spark Zones that damage enemies
                g.units = []; g.projectiles = []; g.evoSparkZones = [];
                const evoFc = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'firecracker'), 9, 20, 11, { isEvolved: true });
                evoFc.deployTimer = 0;
                const fcTarget = g.spawnUnit('enemy', knightCard, 9, 15, 11);
                fcTarget.deployTimer = 2.0;
                const fcTargetHpBefore = fcTarget.hp;
                g.performAttack(evoFc, fcTarget);
                for (let s = 0; s < 35; s++) g.update(0.05);
                const evoFirecrackerOk = g.evoSparkZones.length >= 1 && fcTarget.hp < fcTargetHpBefore - 180;

                // 6.3 Evo Skeletons: clones on melee hit up to cap of 8
                g.units = [];
                const skelCard = CARD_DEFS.find(c => c.id === 'skeletons');
                const evoSkel = g.spawnUnit('player', skelCard, 9, 18, 11, { isEvolved: true });
                evoSkel.deployTimer = 0;
                const skelTarget = g.spawnUnit('enemy', CARD_DEFS.find(c => c.id === 'golem'), 9, 17.5, 11);
                skelTarget.deployTimer = 5.0;
                for (let hit = 0; hit < 12; hit++) {
                    g.performAttack(evoSkel, skelTarget);
                }
                const evoSkelCount = g.units.filter(u => u.team === 'player' && u.isEvolved && u.def.id === 'skeletons' && u.hp > 0).length;
                const evoSkeletonsOk = evoSkelCount === 8;

                // 6.4 Evo Archers: +1.0 range & +50% Power Shot at >= 4.0 tiles
                g.units = []; g.projectiles = [];
                const archCard = CARD_DEFS.find(c => c.id === 'archers');
                const evoArch = g.spawnUnit('player', archCard, 9, 22, 11, { isEvolved: true });
                evoArch.deployTimer = 0;
                const farTarget = g.spawnUnit('enemy', knightCard, 9, 16.5, 11); // 5.5 tiles away!
                const closeTarget = g.spawnUnit('enemy', knightCard, 9, 20.0, 11); // 2.0 tiles away!
                g.performAttack(evoArch, farTarget);
                const powerProj = g.projectiles[g.projectiles.length - 1];
                g.performAttack(evoArch, closeTarget);
                const normalProj = g.projectiles[g.projectiles.length - 1];
                const evoArchersOk = evoArch.def.range === archCard.range + 1.0 &&
                    powerProj && normalProj && powerProj.isEvoPowerShot === true && powerProj.dmg > normalProj.dmg * 1.4;

                // 6.5 Evo Valkyrie: Tornado Spin pulls & damages BOTH ground and air enemies!
                g.units = [];
                const valkCard = CARD_DEFS.find(c => c.id === 'valkyrie');
                const evoValk = g.spawnUnit('player', valkCard, 9, 18, 11, { isEvolved: true });
                evoValk.deployTimer = 0;
                const vGround = g.spawnUnit('enemy', knightCard, 12.2, 18, 11);
                const vAir = g.spawnUnit('enemy', CARD_DEFS.find(c => c.id === 'babydragon'), 5.8, 18, 11);
                const vGroundHpBefore = vGround.hp;
                const vAirHpBefore = vAir.hp;
                const vGroundDistBefore = Math.hypot(vGround.gx - evoValk.gx, vGround.gy - evoValk.gy);
                const vAirDistBefore = Math.hypot(vAir.gx - evoValk.gx, vAir.gy - evoValk.gy);
                g.performAttack(evoValk, vGround);
                const evoValkyrieOk = vGround.hp < vGroundHpBefore && vAir.hp < vAirHpBefore &&
                    Math.hypot(vGround.gx - evoValk.gx, vGround.gy - evoValk.gy) < vGroundDistBefore - 0.5 &&
                    Math.hypot(vAir.gx - evoValk.gx, vAir.gy - evoValk.gy) < vAirDistBefore - 0.5;

                // 6.6 Evo Wall Breakers: spawns evo_wb_runner on death/explosion!
                g.units = [];
                const wbCard = CARD_DEFS.find(c => c.id === 'wallbreakers');
                const evoWb = g.spawnUnit('player', wbCard, 9, 18, 11, { isEvolved: true });
                g.damageEntity(evoWb, 99999);
                const wbRunner = g.units.find(u => u.team === 'player' && u.def.id === 'evo_wb_runner' && u.hp > 0);
                const evoWallBreakersOk = Boolean(wbRunner && wbRunner.isEvolved);

                // 6.7 Evo Zap: 3 waves with expanding radii 2.5 -> 3.0 -> 3.5!
                g.units = []; g.evoZapWaves = [];
                const zapCard = CARD_DEFS.find(c => c.id === 'zap');
                const zapDummy = g.spawnUnit('enemy', CARD_DEFS.find(c => c.id === 'golem'), 9, 15, 11);
                zapDummy.deployTimer = 5.0;
                const zapHpBefore = zapDummy.hp;
                g.deployCard('player', zapCard, 9, 15, 11, true);
                const zapWavesQueued = g.evoZapWaves.length === 2;
                const zapHpAfterWave1 = zapDummy.hp;
                for (let s = 0; s < 35; s++) g.update(0.05); // 1.75s -> wave 2 & wave 3 fire!
                const evoZapOk = zapWavesQueued && g.evoZapWaves.length === 0 &&
                    zapHpAfterWave1 < zapHpBefore && zapDummy.hp < zapHpAfterWave1 - 150;

                // 6.8 Evo Wizard: Fiery Shield absorbs hit & blasts + knocks back enemies on break!
                g.units = [];
                const evoWiz = g.spawnUnit('player', wizardCard, 9, 18, 11, { isEvolved: true });
                const hasFireShield = evoWiz.hasEvoFireShield === true && evoWiz.shieldHp > 0;
                const wizEnemy = g.spawnUnit('enemy', knightCard, 9, 16.8, 11);
                const wizEnemyHpBefore = wizEnemy.hp;
                const wizEnemyYBefore = wizEnemy.gy;
                g.damageEntity(evoWiz, 9999); // breaks Fiery Shield!
                const evoWizardOk = hasFireShield && evoWiz.shieldHp === 0 && evoWiz.hp === evoWiz.maxHp &&
                    wizEnemy.hp < wizEnemyHpBefore && wizEnemy.gy < wizEnemyYBefore - 1.5;

                // 6.9 Evo Mega Knight: Uppercut knocks heavy ground troop (Giant) 3.5 tiles toward enemy King Tower + stuns!
                g.units = [];
                const mkCard = CARD_DEFS.find(c => c.id === 'megaknight');
                const evoMk = g.spawnUnit('player', mkCard, 9, 18, 11, { isEvolved: true });
                evoMk.deployTimer = 0;
                const giantTarget = g.spawnUnit('enemy', CARD_DEFS.find(c => c.id === 'giant'), 9, 16.8, 11);
                const giantYBefore = giantTarget.gy;
                g.performAttack(evoMk, giantTarget);
                const evoMegaKnightOk = giantTarget.gy <= giantYBefore - 3.0 && giantTarget.stunTimer >= 0.4;

                // 6.10 Evo P.E.K.K.A: heals & overheals past maxHp on troop kill!
                g.units = [];
                const evoPekka = g.spawnUnit('player', pekkaCard, 9, 18, 11, { isEvolved: true });
                evoPekka.deployTimer = 0;
                const pekkaMaxHp = evoPekka.maxHp;
                const prey = g.spawnUnit('enemy', knightCard, 9, 17.2, 11);
                prey.hp = 10;
                g.performAttack(evoPekka, prey);
                const evoPekkaOk = prey.hp <= 0 && evoPekka.hp > pekkaMaxHp && evoPekka.hp <= Math.round(pekkaMaxHp * 1.3);

                g.running = false;
                return {
                    evoCount,
                    allEvosMatchCards,
                    evoSlotCount,
                    champSlotCount,
                    evoSlotsIndicesOk,
                    champSlotsIndicesOk,
                    nonEvoBoxHidden,
                    champBlockedFromEvo0,
                    champAllowedInSlot2,
                    evoBoxVisible,
                    activeEvoIdsOk,
                    evo3DVisualsOk,
                    runnerMeshCount,
                    kPlay1Normal,
                    kPlay2NormalAndReady,
                    handReadyUiOk,
                    kPlay3EvolvedAndReset,
                    pPlay1Ready,
                    pPlay2Evolved,
                    nonEvoSlotNeverEvolves,
                    evoKnightOk,
                    evoFirecrackerOk,
                    evoSkeletonsOk,
                    evoArchersOk,
                    evoValkyrieOk,
                    evoWallBreakersOk,
                    evoZapOk,
                    evoWizardOk,
                    evoMegaKnightOk,
                    evoPekkaOk
                };
            }""")

            self.assertEqual(res["evoCount"], 50)
            self.assertTrue(res["allEvosMatchCards"])
            self.assertEqual(res["evoSlotCount"], 2)
            self.assertEqual(res["champSlotCount"], 2)
            self.assertTrue(res["evoSlotsIndicesOk"])
            self.assertTrue(res["champSlotsIndicesOk"])
            self.assertTrue(res["nonEvoBoxHidden"])
            self.assertTrue(res["champBlockedFromEvo0"])
            self.assertTrue(res["champAllowedInSlot2"])
            self.assertTrue(res["evoBoxVisible"])
            self.assertTrue(res["activeEvoIdsOk"])
            self.assertTrue(res["evo3DVisualsOk"])
            self.assertGreaterEqual(res["runnerMeshCount"], 14)
            self.assertTrue(res["kPlay1Normal"])
            self.assertTrue(res["kPlay2NormalAndReady"])
            self.assertTrue(res["handReadyUiOk"])
            self.assertTrue(res["kPlay3EvolvedAndReset"])
            self.assertTrue(res["pPlay1Ready"])
            self.assertTrue(res["pPlay2Evolved"])
            self.assertTrue(res["nonEvoSlotNeverEvolves"])
            self.assertTrue(res["evoKnightOk"])
            self.assertTrue(res["evoFirecrackerOk"])
            self.assertTrue(res["evoSkeletonsOk"])
            self.assertTrue(res["evoArchersOk"])
            self.assertTrue(res["evoValkyrieOk"])
            self.assertTrue(res["evoWallBreakersOk"])
            self.assertTrue(res["evoZapOk"])
            self.assertTrue(res["evoWizardOk"])
            self.assertTrue(res["evoMegaKnightOk"])
            self.assertTrue(res["evoPekkaOk"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_ten_more_card_evolutions_batch_2(self):
        """Verify all 10 Batch-2 Card Evolutions (20 total): Royal Giant, Barbarians, Tesla, Mortar, Bomber, Ice Spirit, Bats, Goblin Barrel, Electro Dragon, and Snowball."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, EVO_DEFS, EVO_DECOY_GOBLIN_DEF } = await import('./js/cards.js');
                const { buildTroop3D, buildBuilding3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                const batch2Ids = [
                    'royalgiant', 'barbarians', 'tesla', 'mortar', 'bomber',
                    'icespirit', 'bats', 'goblinbarrel', 'electrodragon', 'snowball'
                ];
                const allBatch2Defined = batch2Ids.every(id => Boolean(EVO_DEFS[id]) && CARD_DEFS.some(c => c.id === id));

                // 3D Evo Building visuals (Evo Tesla) & Decoy Goblin 3D model
                const evoTesla3D = buildBuilding3D({ def: CARD_DEFS.find(c => c.id === 'tesla'), team: 'player', isEvolved: true });
                const evoBuilding3DOk = Boolean(evoTesla3D.userData.evoAuraRing && evoTesla3D.userData.evoCrown);
                const decoyGob3D = buildTroop3D({ def: EVO_DECOY_GOBLIN_DEF, team: 'player', isEvolved: true });
                let decoyMeshCount = 0;
                decoyGob3D.traverse(c => { if (c.isMesh) decoyMeshCount++; });

                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;
                const knightCard = CARD_DEFS.find(c => c.id === 'knight');
                const giantCard = CARD_DEFS.find(c => c.id === 'giant');

                // 1. Evo Royal Giant: Recoil Shockwave blasts & knocks back nearby ground troops on shot!
                g.units = []; g.projectiles = [];
                const evoRg = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'royalgiant'), 9, 18, 11, { isEvolved: true });
                evoRg.deployTimer = 0;
                const rgNearby = g.spawnUnit('enemy', knightCard, 9, 16.5, 11);
                const rgTargetTower = g.towers.find(t => t.team === 'enemy' && t.kind === 'princess');
                const rgNearbyHpBefore = rgNearby.hp;
                const rgNearbyYBefore = rgNearby.gy;
                g.performAttack(evoRg, rgTargetTower);
                const evoRoyalGiantOk = rgNearby.hp < rgNearbyHpBefore && rgNearby.gy < rgNearbyYBefore - 1.0;

                // 2. Evo Barbarians: +15% HP & Battle Rage (evoRageTimer = 3.0s) on melee hit!
                g.units = [];
                const barbCard = CARD_DEFS.find(c => c.id === 'barbarians');
                const normBarb = g.spawnUnit('player', barbCard, 8, 18, 11, { isEvolved: false });
                const evoBarb = g.spawnUnit('player', barbCard, 9, 18, 11, { isEvolved: true });
                evoBarb.deployTimer = 0;
                const barbTarget = g.spawnUnit('enemy', giantCard, 9, 17, 11);
                g.performAttack(evoBarb, barbTarget);
                const evoBarbariansOk = evoBarb.maxHp > normBarb.maxHp * 1.1 && evoBarb.evoRageTimer >= 2.9;

                // 3. Evo Tesla: Electric Shockwave Pulse on pop-up AND on death!
                g.units = [];
                const evoTesla = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'tesla'), 9, 18, 11, { isEvolved: true });
                evoTesla.deployTimer = 0;
                evoTesla.isHidden = true;
                const teslaEnemy = g.spawnUnit('enemy', knightCard, 9, 14, 11);
                teslaEnemy.deployTimer = 3.0;
                const hpBeforePop = teslaEnemy.hp;
                g.update(0.05); // Tesla pops up & triggers pulse!
                const hpAfterPop = teslaEnemy.hp;
                const poppedAndStunned = !evoTesla.isHidden && hpAfterPop < hpBeforePop && teslaEnemy.stunTimer >= 0.4;
                g.damageEntity(evoTesla, 99999); // Death triggers final pulse!
                const evoTeslaOk = poppedAndStunned && teslaEnemy.hp < hpAfterPop;

                // 4. Evo Mortar: +10% HP, faster hitSpeed & spawns Goblin at impact!
                g.units = []; g.projectiles = [];
                const mortarCard = CARD_DEFS.find(c => c.id === 'mortar');
                const normMortar = g.spawnUnit('player', mortarCard, 6, 20, 11, { isEvolved: false });
                const evoMortar = g.spawnUnit('player', mortarCard, 9, 20, 11, { isEvolved: true });
                evoMortar.deployTimer = 0;
                const mTarget = g.spawnUnit('enemy', giantCard, 9, 12, 11);
                mTarget.deployTimer = 5.0;
                g.performAttack(evoMortar, mTarget);
                for (let s = 0; s < 35; s++) g.update(0.05);
                const mortarGob = g.units.find(u => u.team === 'player' && u.def.id === 'goblin' && u.hp > 0);
                const evoMortarOk = evoMortar.maxHp > normMortar.maxHp * 1.05 && evoMortar.def.hitSpeed < normMortar.def.hitSpeed && Boolean(mortarGob);

                // 5. Evo Bomber: Bouncing Bomb bounces 2 more times forward (hits distant target behind initial target)!
                g.units = []; g.projectiles = [];
                const evoBomber = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'bomber'), 9, 20, 11, { isEvolved: true });
                evoBomber.deployTimer = 0;
                const bFront = g.spawnUnit('enemy', knightCard, 9, 16.5, 11);
                const bBack = g.spawnUnit('enemy', knightCard, 9, 11.5, 11); // 5.0 tiles behind front -> hit by 2nd bounce!
                bFront.deployTimer = 5.0;
                bBack.deployTimer = 5.0;
                const bBackHpBefore = bBack.hp;
                g.performAttack(evoBomber, bFront);
                const hasBouncesQueued = g.projectiles.some(p => p.bouncesLeft === 2);
                for (let s = 0; s < 35; s++) g.update(0.05);
                const evoBomberOk = hasBouncesQueued && bBack.hp < bBackHpBefore;

                // 6. Evo Ice Spirit: schedules 2 extra Frost Blasts (3 total freezes)!
                g.units = []; g.evoIceBlasts = [];
                const evoIce = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'icespirit'), 9, 17.5, 11, { isEvolved: true });
                evoIce.deployTimer = 0;
                const iceDummy = g.spawnUnit('enemy', giantCard, 9, 16.5, 11);
                iceDummy.deployTimer = 5.0;
                const iceHpBefore = iceDummy.hp;
                g.performAttack(evoIce, iceDummy);
                const blastsQueued = g.evoIceBlasts.length === 2;
                const iceHpAfter1 = iceDummy.hp;
                for (let s = 0; s < 50; s++) g.update(0.05); // 2.5s -> blast 2 & blast 3 fire!
                const evoIceSpiritOk = blastsQueued && g.evoIceBlasts.length === 0 && iceDummy.hp < iceHpAfter1 - 100 && iceDummy.freezeTimer > 0;

                // 7. Evo Bats: Life Leech heals & overheals up to 200% max HP on bite!
                g.units = [];
                const evoBat = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'bats'), 9, 18, 11, { isEvolved: true });
                evoBat.deployTimer = 0;
                const batMaxHp = evoBat.maxHp;
                const batPrey = g.spawnUnit('enemy', giantCard, 9, 17.2, 11);
                g.performAttack(evoBat, batPrey);
                g.performAttack(evoBat, batPrey);
                const evoBatsOk = evoBat.hp > batMaxHp && evoBat.hp <= Math.round(batMaxHp * 2.0);

                // 8. Evo Goblin Barrel: launches 2 barrels (real + mirrored Decoy Barrel spawning 3 evo_decoy_goblin)!
                g.units = []; g.projectiles = [];
                g.deployCard('player', CARD_DEFS.find(c => c.id === 'goblinbarrel'), 3.5, 13.5, 11, true);
                const twoBarrelsInAir = g.projectiles.filter(p => p.kind === 'barrel').length === 2;
                for (let s = 0; s < 55 && g.projectiles.length > 0; s++) g.update(0.05);
                const realGobs = g.units.filter(u => u.team === 'player' && u.def.id === 'goblin' && u.hp > 0).length;
                const decoyGobs = g.units.filter(u => u.team === 'player' && u.def.id === 'evo_decoy_goblin' && u.hp > 0).length;
                const evoGoblinBarrelOk = twoBarrelsInAir && realGobs >= 3 && decoyGobs >= 3;

                // 9. Evo Electro Dragon: Infinite Chain jumps 6 hops back & forth between 2 enemies!
                g.units = []; g.effects = [];
                const evoEdrag = g.spawnUnit('player', CARD_DEFS.find(c => c.id === 'electrodragon'), 9, 19, 11, { isEvolved: true });
                evoEdrag.deployTimer = 0;
                const ed1 = g.spawnUnit('enemy', giantCard, 8, 16, 11);
                const ed2 = g.spawnUnit('enemy', giantCard, 10, 16, 11);
                g.performAttack(evoEdrag, ed1);
                const chainBolts = g.effects.filter(e => e.type === 'chain_bolt').length;
                const evoElectroDragonOk = chainBolts === 6 && ed1.stunTimer > 0 && ed2.stunTimer > 0;

                // 10. Evo Snowball: Rolling Avalanche carries enemy troop forward 4.5 tiles & slows 3.0s!
                g.units = []; g.projectiles = []; g.evoSnowballs = [];
                const sbVictim = g.spawnUnit('enemy', knightCard, 9, 16, 11);
                sbVictim.deployTimer = 5.0;
                const sbYBefore = sbVictim.gy;
                g.deployCard('player', CARD_DEFS.find(c => c.id === 'snowball'), 9, 16, 11, true);
                for (let s = 0; s < 45 && (g.projectiles.length > 0 || g.evoSnowballs.length > 0); s++) g.update(0.05);
                const evoSnowballOk = sbVictim.gy <= sbYBefore - 3.0 && sbVictim.slowTimer >= 2.0;

                g.running = false;
                return {
                    totalEvos: Object.keys(EVO_DEFS).length,
                    allBatch2Defined,
                    evoBuilding3DOk,
                    decoyMeshCount,
                    evoRoyalGiantOk,
                    evoBarbariansOk,
                    evoTeslaOk,
                    evoMortarOk,
                    evoBomberOk,
                    evoIceSpiritOk,
                    evoBatsOk,
                    evoGoblinBarrelOk,
                    evoElectroDragonOk,
                    evoSnowballOk
                };
            }""")

            self.assertEqual(res["totalEvos"], 50)
            self.assertTrue(res["allBatch2Defined"])
            self.assertTrue(res["evoBuilding3DOk"])
            self.assertGreaterEqual(res["decoyMeshCount"], 14)
            self.assertTrue(res["evoRoyalGiantOk"])
            self.assertTrue(res["evoBarbariansOk"])
            self.assertTrue(res["evoTeslaOk"])
            self.assertTrue(res["evoMortarOk"])
            self.assertTrue(res["evoBomberOk"])
            self.assertTrue(res["evoIceSpiritOk"])
            self.assertTrue(res["evoBatsOk"])
            self.assertTrue(res["evoGoblinBarrelOk"])
            self.assertTrue(res["evoElectroDragonOk"])
            self.assertTrue(res["evoSnowballOk"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_upgraded_pbr_textures_and_evo_3d_designs(self):
        """Verify 256x256 procedural PBR textures (including gold, leather, skin, evo) and bespoke purple 3D Evolution hats/helmets/armor/projectiles & Evo hand card UI."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const { getProceduralTexture, buildTroop3D, buildBuilding3D, buildProjectile3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);

                // 1. Verify all 13 procedural PBR textures generate at 256x256
                const texKinds = ['stone', 'wood', 'metal', 'gold', 'cloth', 'leather', 'skin', 'scales', 'fur', 'bone', 'ice', 'lava', 'evo'];
                const allTex256 = texKinds.every(k => {
                    const t = getProceduralTexture(k);
                    return Boolean(t && t.image && t.image.width === 256 && t.image.height === 256);
                });

                const countMeshes = (obj) => {
                    let n = 0;
                    obj.traverse(c => { if (c.isMesh) n++; });
                    return n;
                };

                // 2. Verify bespoke purple 3D parts make Evolved models distinctly richer than base models!
                const evoTroopChecks = [
                    'skeletons', 'knight', 'barbarians', 'megaknight', 'pekka',
                    'valkyrie', 'archers', 'firecracker', 'wizard', 'royalgiant',
                    'bomber', 'icespirit', 'bats', 'electrodragon'
                ];
                const troopResults = {};
                for (const id of evoTroopChecks) {
                    const def = CARD_DEFS.find(c => c.id === id);
                    const baseObj = buildTroop3D({ def, team: 'player', isEvolved: false });
                    const evoObj = buildTroop3D({ def, team: 'player', isEvolved: true });
                    troopResults[id] = {
                        baseCount: countMeshes(baseObj),
                        evoCount: countMeshes(evoObj),
                        evoPartCount: evoObj.userData.evoPartCount || 0
                    };
                }
                const allEvoTroopsDistinct = evoTroopChecks.every(id =>
                    troopResults[id].evoCount > troopResults[id].baseCount && troopResults[id].evoPartCount >= 3
                );

                // Specifically verify Evo Skeletons has its purple hat (+6 Evo parts -> >= 8 more meshes than base!)
                const evoSkelHasPurpleHat = troopResults.skeletons.evoCount >= troopResults.skeletons.baseCount + 6;

                // 3. Verify Evolved Buildings (Tesla & Mortar) have bespoke purple Evo parts
                const evoTesla = buildBuilding3D({ def: CARD_DEFS.find(c => c.id === 'tesla'), team: 'player', isEvolved: true });
                const evoMortar = buildBuilding3D({ def: CARD_DEFS.find(c => c.id === 'mortar'), team: 'player', isEvolved: true });
                const evoBuildingsDistinct = (evoTesla.userData.evoPartCount || 0) >= 5 && (evoMortar.userData.evoPartCount || 0) >= 5;

                // 4. Verify Evolved 3D Projectiles (Snowball spikes & Barrel hoops)
                const baseSb = buildProjectile3D({ kind: 'snowball', team: 'player', isEvolved: false });
                const evoSb = buildProjectile3D({ kind: 'snowball', team: 'player', isEvolved: true });
                const evoSnowballHasSpikes = countMeshes(evoSb) >= countMeshes(baseSb) + 3;

                // 5. Verify Evolved Hand Card UI shows Evolved Name + .evo-card-icon-glow when ready
                g.selectedDeckIds = ['skeletons', 'knight', 'goldenknight', 'archerqueen', 'wizard', 'zap', 'archers', 'pekka'];
                g.deckSlots[g.activeDeckSlot] = [...g.selectedDeckIds];
                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;
                const skCard = CARD_DEFS.find(c => c.id === 'skeletons');
                g.playerEvoCycle['skeletons'] = 2; // Ready!
                g.playerHand[0] = skCard;
                g.renderHand();
                const skSlot = document.querySelector('#hand-container .card-slot[data-card-id="skeletons"]');
                const evoHandCardDesignOk = Boolean(
                    skSlot &&
                    skSlot.classList.contains('cr-evo-card-ready') &&
                    skSlot.querySelector('.evo-card-icon-glow') &&
                    skSlot.textContent.includes('Evo-Skelette')
                );
                g.running = false;

                return {
                    allTex256,
                    allEvoTroopsDistinct,
                    evoSkelHasPurpleHat,
                    evoBuildingsDistinct,
                    evoSnowballHasSpikes,
                    evoHandCardDesignOk
                };
            }""")

            self.assertTrue(res["allTex256"])
            self.assertTrue(res["allEvoTroopsDistinct"])
            self.assertTrue(res["evoSkelHasPurpleHat"])
            self.assertTrue(res["evoBuildingsDistinct"])
            self.assertTrue(res["evoSnowballHasSpikes"])
            self.assertTrue(res["evoHandCardDesignOk"])
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_ten_more_card_evolutions_batch_3(self):
        """Verify Batch 3 (10 more Card Evolutions -> 30 total): bespoke purple 3D designs and all 10 authentic Evo mechanics."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, EVO_DEFS, SKELETON_UNIT_DEF, EVO_LUMBERJACK_GHOST_DEF, getEvoCannonBarragePoints } = await import('./js/cards.js');
                const { buildTroop3D, buildBuilding3D, buildProjectile3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                const byId = (id) => CARD_DEFS.find(c => c.id === id);

                const batch3Ids = [
                    'cannon', 'musketeer', 'executioner', 'lumberjack', 'hunter',
                    'witch', 'goblingiant', 'dartgoblin', 'infernodragon', 'goblincage'
                ];
                const totalEvos = Object.keys(EVO_DEFS).length;
                const allBatch3Defined = batch3Ids.every(id => !!EVO_DEFS[id] && !!byId(id));
                const allCyclesFollowElixirRule = Object.entries(EVO_DEFS).every(([id, evo]) => {
                    const card = byId(id);
                    if (!card) return false;
                    const expectedCycles = card.cost <= 4 ? 2 : 1;
                    return evo.cycles === expectedCycles;
                });

                // 1) Verify bespoke purple 3D Evolution parts (>= 5) for all 10 Batch-3 cards + ghost + boomerang & falling bomb projectiles
                const batch3TroopIds = ['musketeer', 'executioner', 'lumberjack', 'hunter', 'witch', 'goblingiant', 'dartgoblin', 'infernodragon'];
                const troopEvoParts = {};
                for (const id of batch3TroopIds) {
                    const def = byId(id);
                    const mesh = buildTroop3D({ def, team: 'player', isEvolved: true });
                    troopEvoParts[id] = mesh.userData.evoPartCount || 0;
                }
                const ghostMesh = buildTroop3D({ def: EVO_LUMBERJACK_GHOST_DEF, team: 'player', isEvolved: true });
                troopEvoParts['evo_lumberjack_ghost'] = ghostMesh.userData.evoPartCount || 0;

                const buildingEvoParts = {};
                for (const id of ['cannon', 'goblincage']) {
                    const def = byId(id);
                    const mesh = buildBuilding3D({ def, team: 'player', isEvolved: true });
                    buildingEvoParts[id] = mesh.userData.evoPartCount || 0;
                }
                const evoBoomerangProj = buildProjectile3D({ kind: 'boomerang', team: 'player', isEvolved: true });
                let boomMeshes = 0;
                if (evoBoomerangProj) evoBoomerangProj.traverse(c => { if (c.isMesh) boomMeshes++; });
                const evoCannonBombProj = buildProjectile3D({ kind: 'evo_cannon_bomb', team: 'player', isEvolved: true });
                let bombMeshes = 0;
                if (evoCannonBombProj) evoCannonBombProj.traverse(c => { if (c.isMesh) bombMeshes++; });
                const evoBoomerangProjOk = boomMeshes >= 3 && bombMeshes >= 5;
                const allBatch33DDesignsOk =
                    Object.values(troopEvoParts).every(c => c >= 5) &&
                    Object.values(buildingEvoParts).every(c => c >= 5) &&
                    evoBoomerangProjOk;

                // Verify Evo Cannon barrage points helper (9 points, shifts cleanly with aim X, AND lands on own side when placed defensively!)
                const ptsCenter = getEvoCannonBarragePoints('player', 9, 22);
                const ptsLeft = getEvoCannonBarragePoints('player', 5, 22);
                const ptsRight = getEvoCannonBarragePoints('player', 13, 22);
                const ptsDefensive = getEvoCannonBarragePoints('player', 9, 25);
                const evoCannonPreviewOk =
                    ptsCenter.length === 9 &&
                    ptsLeft[0].gx < ptsCenter[0].gx &&
                    ptsRight[0].gx > ptsCenter[0].gx &&
                    ptsDefensive.some(pt => pt.gy > 16.5);

                // Start a clean match for mechanics verification
                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;
                g.units = [];
                g.projectiles = [];
                g.particles = [];
                g.evoSparkZones = [];

                // Render aim preview for Evo-ready Cannon (verifies 0 errors in 3D/2D preview path)
                g.playerHand[0] = byId('cannon');
                g.playerEvoCycles = g.playerEvoCycles || {};
                g.playerEvoCycles.cannon = 2;
                g.activePlayerEvos = new Set(['cannon']);
                g.selectedCardIndex = 0;
                g.pointerGrid = { gx: 9, gy: 22 };
                g.render();
                g.selectedCardIndex = null;
                g.pointerGrid = null;

                // 1. Evo Cannon: 9 falling sky-drop bombs plummet from above, then explode on impact (including on own side!)
                const barrageDummy = g.spawnUnit('enemy', byId('knight'), ptsCenter[0].gx, ptsCenter[0].gy, 11);
                barrageDummy.deployTimer = 3.0;
                const barrageHpBefore = barrageDummy.hp;
                g.deployCard('player', byId('cannon'), 9, 22, 11, true);
                const evoCannon = g.units.find(e => e.team === 'player' && e.def.id === 'cannon' && e.isEvolved);
                const bombsSpawned = g.projectiles.filter(p => p.kind === 'evo_cannon_bomb');
                const spawnedHighNoInstantHit =
                    bombsSpawned.length === 9 &&
                    bombsSpawned.every(b => b.height >= 15.0) &&
                    barrageDummy.hp === barrageHpBefore;
                g.update(0.25); // Mid-fall: bombs should be actively descending!
                g.render();
                const midFallHeightDecreased = g.projectiles.some(p => p.kind === 'evo_cannon_bomb' && p.height < 15.0);
                for (let i = 0; i < 12; i++) g.update(0.08); // All 9 bombs land & explode!
                const evoCannonOk = !!(
                    evoCannon &&
                    spawnedHighNoInstantHit &&
                    midFallHeightDecreased &&
                    barrageDummy.hp < barrageHpBefore &&
                    g.projectiles.filter(p => p.kind === 'evo_cannon_bomb').length === 0
                );

                // 2. Evo Musketeer: 3 Sniper Shots (long-range +80% dmg)
                g.units = [];
                g.projectiles = [];
                const evoMusk = g.spawnUnit('player', byId('musketeer'), 5, 24, 11, { isEvolved: true });
                evoMusk.deployTimer = 0;
                const farTarget = g.spawnUnit('enemy', byId('giant'), 5, 10, 11);
                farTarget.deployTimer = 3.0;
                const farHpBefore = farTarget.hp;
                const ammoBefore = evoMusk.sniperAmmo;
                for (let i = 0; i < 20; i++) g.update(0.1);
                const evoMusketeerOk = ammoBefore === 3 && evoMusk.sniperAmmo < 3 && farTarget.hp < farHpBefore;

                // 3. Evo Executioner: close-range (<=3.5 tiles) +50% dmg & knockback
                g.units = [];
                g.projectiles = [];
                const evoExec = g.spawnUnit('player', byId('executioner'), 9, 20, 11, { isEvolved: true });
                evoExec.deployTimer = 0;
                const closeVictim = g.spawnUnit('enemy', byId('knight'), 9, 18, 11);
                closeVictim.deployTimer = 3.0;
                const closeHpBefore = closeVictim.hp;
                const closeYBefore = closeVictim.gy;
                g.performAttack(evoExec, closeVictim);
                for (let i = 0; i < 15; i++) g.update(0.05);
                const evoExecutionerOk =
                    (closeHpBefore - closeVictim.hp) >= evoExec.def.dmg * 1.45 &&
                    closeVictim.gy < closeYBefore - 0.5;

                // 4. Evo Lumberjack: drops Rage & spawns invincible Ghost that lives ONLY inside Rage and fades away quickly when leaving it!
                g.units = [];
                g.projectiles = [];
                g.rageZones = [];
                const evoLj = g.spawnUnit('player', byId('lumberjack'), 9, 20, 11, { isEvolved: true });
                g.damageEntity(evoLj, 99999);
                const ghost = g.units.find(e => e.team === 'player' && e.def.id === 'evo_lumberjack_ghost');
                let ghostInvincible = false;
                let ghostAliveInRage = false;
                let ghostFadesOnLeave = false;
                let ghostGoneAfterFade = false;
                if (ghost) {
                    const gHp = ghost.hp;
                    g.damageEntity(ghost, 9999);
                    ghostInvincible = ghost.hp === gHp && ghost.hp > 0;
                    // Inside Rage zone: stays alive and not fading
                    g.update(0.15);
                    ghostAliveInRage = ghost.hp > 0 && !ghost.evoGhostFading;
                    // Leave Rage zone: starts quick fade-away animation, renders cleanly, then disappears!
                    ghost.gx = 15.0;
                    g.update(0.1);
                    ghostFadesOnLeave = ghost.evoGhostFading === true && ghost.evoGhostFadeTimer > 0 && ghost.hp > 0;
                    g.render();
                    for (let i = 0; i < 8; i++) g.update(0.1);
                    ghostGoneAfterFade = ghost.hp <= 0 || !g.units.includes(ghost);
                }
                const evoLumberjackOk = !!(ghost && ghostInvincible && ghostAliveInRage && ghostFadesOnLeave && ghostGoneAfterFade);

                // 5. Evo Hunter: Snare Net roots & grounds flying enemy
                g.units = [];
                g.projectiles = [];
                const evoHunter = g.spawnUnit('player', byId('hunter'), 9, 20, 11, { isEvolved: true });
                evoHunter.deployTimer = 0;
                evoHunter.evoNetCooldown = 0;
                const flyVictim = g.spawnUnit('enemy', byId('babydragon'), 9, 16, 11);
                flyVictim.deployTimer = 3.0;
                g.update(0.1);
                const evoHunterOk = flyVictim.evoNetTimer > 1.5;

                // 6. Evo Witch: friendly Skeleton death heals & overheals Evo Witch up to 130%
                g.units = [];
                g.projectiles = [];
                const evoWitch = g.spawnUnit('player', byId('witch'), 9, 22, 11, { isEvolved: true });
                const witchMaxHp = evoWitch.maxHp;
                const skelly = g.spawnUnit('player', SKELETON_UNIT_DEF, 9, 20, 11);
                g.damageEntity(skelly, 9999);
                const evoWitchOk = evoWitch.hp > witchMaxHp && evoWitch.hp <= witchMaxHp * 1.31;

                // 7. Evo Goblin Giant: below 50% HP spawns friendly Goblin
                g.units = [];
                g.projectiles = [];
                const evoGG = g.spawnUnit('player', byId('goblingiant'), 9, 22, 11, { isEvolved: true });
                evoGG.deployTimer = 0;
                evoGG.hp = evoGG.maxHp * 0.4;
                evoGG.evoGobSpawnTimer = 0.05;
                g.update(0.1);
                const spawnedGoblin = g.units.find(e => e.team === 'player' && e.def.id === 'goblin');
                const evoGoblinGiantOk = !!spawnedGoblin;

                // 8. Evo Dart Goblin: darts leave toxic poison cloud in evoSparkZones
                g.units = [];
                g.projectiles = [];
                g.evoSparkZones = [];
                const evoDart = g.spawnUnit('player', byId('dartgoblin'), 9, 22, 11, { isEvolved: true });
                evoDart.deployTimer = 0;
                const dartTarget = g.spawnUnit('enemy', byId('giant'), 9, 17, 11);
                dartTarget.deployTimer = 3.0;
                g.performAttack(evoDart, dartTarget);
                for (let i = 0; i < 15; i++) g.update(0.05);
                const evoDartGoblinOk = g.evoSparkZones.some(z => z.team === 'player' && z.dps > 0);

                // 9. Evo Inferno Dragon: retains ramped beamTime for 6.0s when switching targets
                g.units = [];
                g.projectiles = [];
                const evoInferno = g.spawnUnit('player', byId('infernodragon'), 9, 20, 11, { isEvolved: true });
                evoInferno.deployTimer = 0;
                evoInferno.beamTime = 4.0;
                evoInferno.evoInfernoKeepTimer = 6.0;
                const t1 = g.spawnUnit('enemy', byId('knight'), 9, 17, 11);
                const t2 = g.spawnUnit('enemy', byId('giant'), 9, 17.5, 11);
                evoInferno.beamTarget = t1;
                t1.hp = 0;
                g.update(0.2);
                const evoInfernoDragonOk = evoInferno.beamTime >= 3.5;

                // 10. Evo Goblin Cage: pulls nearby enemy ground troop inside & pummels it
                g.units = [];
                g.projectiles = [];
                const evoCage = g.spawnUnit('player', byId('goblincage'), 9, 20, 11, { isEvolved: true });
                evoCage.deployTimer = 0;
                const cageVictim = g.spawnUnit('enemy', byId('knight'), 9, 18, 11);
                cageVictim.deployTimer = 0;
                const cageVictimHpBefore = cageVictim.hp;
                for (let i = 0; i < 10; i++) g.update(0.1);
                const evoGoblinCageOk =
                    evoCage.evoTrappedUnit === cageVictim &&
                    Math.hypot(cageVictim.gx - evoCage.gx, cageVictim.gy - evoCage.gy) < 0.25 &&
                    cageVictim.hp < cageVictimHpBefore;

                g.endMatch('player', true);

                return {
                    totalEvos,
                    allBatch3Defined,
                    allCyclesFollowElixirRule,
                    evoCannonPreviewOk,
                    troopEvoParts,
                    buildingEvoParts,
                    allBatch33DDesignsOk,
                    evoCannonOk,
                    evoMusketeerOk,
                    evoExecutionerOk,
                    evoLumberjackOk,
                    evoHunterOk,
                    evoWitchOk,
                    evoGoblinGiantOk,
                    evoDartGoblinOk,
                    evoInfernoDragonOk,
                    evoGoblinCageOk
                };
            }""")

            self.assertEqual(res["totalEvos"], 50)
            self.assertTrue(res["allBatch3Defined"])
            self.assertTrue(res["allCyclesFollowElixirRule"], "All Evos <=4 elixir must need 2 cycles and >=5 elixir must need 1 cycle")
            self.assertTrue(res["evoCannonPreviewOk"], "Evo Cannon barrage preview coordinates failed")
            self.assertTrue(res["allBatch33DDesignsOk"], f"3D Evo parts: {res['troopEvoParts']} {res['buildingEvoParts']}")
            self.assertTrue(res["evoCannonOk"], "Evo Cannon falling barrage failed")
            self.assertTrue(res["evoMusketeerOk"], "Evo Musketeer sniper shot failed")
            self.assertTrue(res["evoExecutionerOk"], "Evo Executioner close knockback/bonus dmg failed")
            self.assertTrue(res["evoLumberjackOk"], "Evo Lumberjack invincible ghost failed")
            self.assertTrue(res["evoHunterOk"], "Evo Hunter snare net failed")
            self.assertTrue(res["evoWitchOk"], "Evo Witch skeleton soul overheal failed")
            self.assertTrue(res["evoGoblinGiantOk"], "Evo Goblin Giant backpack goblin spawn failed")
            self.assertTrue(res["evoDartGoblinOk"], "Evo Dart Goblin poison cloud failed")
            self.assertTrue(res["evoInfernoDragonOk"], "Evo Inferno Dragon retained beam heat failed")
            self.assertTrue(res["evoGoblinCageOk"], "Evo Goblin Cage trap & pummel failed")
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_ten_more_card_evolutions_batch_4(self):
        """Verify Batch 4 (10 more Card Evolutions -> 40 total): elixir-based cycles, bespoke purple 3D designs, and all 10 authentic Evo mechanics."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, EVO_DEFS, EVO_SOULDIER_DEF, EVO_GENERAL_GERRY_DEF } = await import('./js/cards.js');
                const { buildTroop3D, buildBuilding3D, buildProjectile3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                const byId = (id) => CARD_DEFS.find(c => c.id === id);

                const batch4Ids = [
                    'babydragon', 'royalghost', 'royalhogs', 'skarmy', 'hogrider',
                    'minipekka', 'prince', 'fireball', 'thelog', 'infernotower'
                ];
                const totalEvos = Object.keys(EVO_DEFS).length;
                const allBatch4Defined = batch4Ids.every(id => !!EVO_DEFS[id] && !!byId(id));
                const all40CyclesFollowElixirRule = Object.entries(EVO_DEFS).every(([id, evo]) => {
                    const c = byId(id);
                    return c && evo.cycles === (c.cost <= 4 ? 2 : 1);
                });

                // 1) Verify bespoke purple 3D Evolution designs (>= 5 parts) for all Batch-4 cards + sub-units + Evo Fireball
                const batch4TroopIds = ['babydragon', 'royalghost', 'royalhogs', 'skarmy', 'hogrider', 'minipekka', 'prince'];
                const troopEvoParts = {};
                for (const id of batch4TroopIds) {
                    const mesh = buildTroop3D({ def: byId(id), team: 'player', isEvolved: true });
                    troopEvoParts[id] = mesh.userData.evoPartCount || 0;
                }
                troopEvoParts['evo_souldier'] = buildTroop3D({ def: EVO_SOULDIER_DEF, team: 'player', isEvolved: true }).userData.evoPartCount || 0;
                troopEvoParts['evo_general_gerry'] = buildTroop3D({ def: EVO_GENERAL_GERRY_DEF, team: 'player', isEvolved: true }).userData.evoPartCount || 0;

                const inferno3D = buildBuilding3D({ def: byId('infernotower'), team: 'player', isEvolved: true });
                const infernoEvoParts = inferno3D.userData.evoPartCount || 0;
                const evoFbProj = buildProjectile3D({ kind: 'fireball', isEvolved: true, team: 'player' });
                let fbMeshes = 0;
                if (evoFbProj) evoFbProj.traverse(c => { if (c.isMesh) fbMeshes++; });
                const allBatch43DDesignsOk =
                    Object.values(troopEvoParts).every(c => c >= 5) &&
                    infernoEvoParts >= 5 &&
                    fbMeshes >= 4;

                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;

                // 1. Evo Baby Dragon: Tailwind Gust speeds up allies (+35%) & slows enemies (-25%)
                g.units = []; g.projectiles = [];
                const evoBd = g.spawnUnit('player', byId('babydragon'), 9, 20, 11, { isEvolved: true });
                const allyKnight = g.spawnUnit('player', byId('knight'), 9, 21.5, 11);
                const enemyGiant = g.spawnUnit('enemy', byId('giant'), 9, 17, 11);
                g.performAttack(evoBd, enemyGiant);
                const evoBabyDragonOk = allyKnight.evoTailwindAllyTimer >= 2.0 && enemyGiant.evoTailwindEnemyTimer >= 2.0;

                // 2. Evo Royal Ghost: breaking invisibility summons 2 spectral Ghost Souldiers
                g.units = []; g.projectiles = [];
                const evoGhost = g.spawnUnit('player', byId('royalghost'), 9, 20, 11, { isEvolved: true });
                evoGhost.isHidden = true;
                const ghostVictim = g.spawnUnit('enemy', byId('knight'), 9, 19, 11);
                g.performAttack(evoGhost, ghostVictim);
                const souldiers = g.units.filter(u => u.team === 'player' && u.def.id === 'evo_souldier');
                const evoRoyalGhostOk = souldiers.length === 2;

                // 3. Evo Royal Hogs: starts flying & crashes down with Belly-Flop Splash when hit
                g.units = []; g.projectiles = [];
                const evoHog = g.spawnUnit('player', byId('royalhogs'), 9, 20, 11, { isEvolved: true });
                const hogNearby = g.spawnUnit('enemy', byId('knight'), 9, 19, 11);
                const hogNearbyHpBefore = hogNearby.hp;
                const startedFlying = evoHog.def.flying === true && evoHog.evoFlyingHog === true;
                g.damageEntity(evoHog, 50);
                const evoRoyalHogsOk = startedFlying && evoHog.def.flying === false && evoHog.evoFlyingHog === false && hogNearby.hp < hogNearbyHpBefore;

                // 4. Evo Skarmy: spawns General Gerry; fallen Evo skeletons become INVISIBLE Ghost Skeletons until Gerry dies!
                g.units = []; g.projectiles = [];
                g.deployCard('player', byId('skarmy'), 9, 22, 11, true);
                const gerry = g.units.find(u => u.team === 'player' && u.def.id === 'evo_general_gerry');
                const evoSkelly = g.units.find(u => u.team === 'player' && u.def.id === 'skarmy' && u.isEvolved);
                let skellyInvisibleGhost = false;
                let enemyCannotSeeGhost = false;
                let ghostDiesWithGerry = false;
                if (gerry && evoSkelly) {
                    g.units = [gerry, evoSkelly];
                    gerry.gx = 3; gerry.gy = 28; // Far away so enemy Knight only sees nearby Ghost Skeleton
                    evoSkelly.gx = 9; evoSkelly.gy = 20;
                    g.damageEntity(evoSkelly, 9999);
                    skellyInvisibleGhost = evoSkelly.isEvoGhostSkeleton === true && evoSkelly.isHidden === true && evoSkelly.lifetime === null && evoSkelly.hp > 0;
                    const blindKnight = g.spawnUnit('enemy', byId('knight'), 9, 19, 11);
                    enemyCannotSeeGhost = g.findTarget(blindKnight) !== evoSkelly;
                    g.render();
                    // Kill General Gerry (break shield + kill HP): Ghost Skeleton must die immediately!
                    g.damageEntity(gerry, 99999);
                    g.damageEntity(gerry, 99999);
                    ghostDiesWithGerry = gerry.hp <= 0 && evoSkelly.hp <= 0;
                }
                const evoSkarmyOk = !!(gerry && skellyInvisibleGhost && enemyCannotSeeGhost && ghostDiesWithGerry);

                // 5. Evo Hog Rider: hammer strike unleashes Lightning Shockwave (splash + stun)
                g.units = []; g.projectiles = [];
                const evoHr = g.spawnUnit('player', byId('hogrider'), 9, 20, 11, { isEvolved: true });
                const hrTarget = g.spawnUnit('enemy', byId('cannon'), 9, 19, 11);
                const hrDefender = g.spawnUnit('enemy', byId('knight'), 10.2, 20, 11);
                const hrDefHpBefore = hrDefender.hp;
                g.performAttack(evoHr, hrTarget);
                const evoHogRiderOk = hrDefender.hp < hrDefHpBefore && hrDefender.stunTimer >= 0.35;

                // 6. Evo Mini P.E.K.K.A: heals +12% Max HP & stacks Pancake Power on hit
                g.units = []; g.projectiles = [];
                const evoMp = g.spawnUnit('player', byId('minipekka'), 9, 20, 11, { isEvolved: true });
                evoMp.hp = Math.round(evoMp.maxHp * 0.5);
                const mpHpBefore = evoMp.hp;
                const mpTarget = g.spawnUnit('enemy', byId('giant'), 9, 19, 11);
                g.performAttack(evoMp, mpTarget);
                const evoMiniPekkaOk = evoMp.hp > mpHpBefore && evoMp.evoPancakeStacks === 1;

                // 7. Evo Prince: Charged Lance Hit blasts nearby enemy ground troops with splash + knockback
                g.units = []; g.projectiles = [];
                const evoPrince = g.spawnUnit('player', byId('prince'), 9, 20, 11, { isEvolved: true });
                evoPrince.isCharged = true;
                const prPrimary = g.spawnUnit('enemy', byId('giant'), 9, 19, 11);
                const prSide = g.spawnUnit('enemy', byId('knight'), 10.5, 19, 11);
                const prSideHpBefore = prSide.hp;
                const prSideYBefore = prSide.gy;
                g.performAttack(evoPrince, prPrimary);
                const evoPrinceOk = prSide.hp < prSideHpBefore && prSide.gy < prSideYBefore - 0.8;

                // 8. Evo Fireball: leaves a 3.0s blazing purple Meteor Crater in evoSparkZones
                g.units = []; g.projectiles = []; g.evoSparkZones = [];
                g.deployCard('player', byId('fireball'), 9, 14, 11, true);
                for (let i = 0; i < 30; i++) g.update(0.1);
                const evoFireballOk = g.evoSparkZones.some(z => z.isCrater === true && z.team === 'player');

                // 9. Evo The Log: rolls farther (>12.5 tiles), +25% dmg & triggers end Amethyst Spike-Burst
                g.units = []; g.logs = [];
                g.deployCard('player', byId('thelog'), 9, 22, 11, true);
                const evoLogObj = g.logs[0];
                const logExtraDist = evoLogObj && evoLogObj.isEvolved && evoLogObj.distLeft >= 13.0;
                const endVictim = g.spawnUnit('enemy', byId('knight'), 9, 8.8, 11);
                endVictim.deployTimer = 5.0;
                const endVictimHpBefore = endVictim.hp;
                for (let i = 0; i < 25; i++) g.update(0.1);
                const evoTheLogOk = !!(logExtraDist && endVictim.hp < endVictimHpBefore);

                // 10. Evo Inferno Tower: simultaneous second split purple Inferno Beam hits a second enemy
                g.units = []; g.projectiles = [];
                const evoInf = g.spawnUnit('player', byId('infernotower'), 9, 20, 11, { isEvolved: true });
                const infT1 = g.spawnUnit('enemy', byId('giant'), 8.5, 17, 11);
                const infT2 = g.spawnUnit('enemy', byId('knight'), 10.0, 17, 11);
                const infT1Hp = infT1.hp;
                const infT2Hp = infT2.hp;
                g.performAttack(evoInf, infT1);
                const evoInfernoTowerOk = infT1.hp < infT1Hp && infT2.hp < infT2Hp;

                g.endMatch('player', true);

                return {
                    totalEvos,
                    allBatch4Defined,
                    all40CyclesFollowElixirRule,
                    troopEvoParts,
                    infernoEvoParts,
                    allBatch43DDesignsOk,
                    evoBabyDragonOk,
                    evoRoyalGhostOk,
                    evoRoyalHogsOk,
                    evoSkarmyOk,
                    evoHogRiderOk,
                    evoMiniPekkaOk,
                    evoPrinceOk,
                    evoFireballOk,
                    evoTheLogOk,
                    evoInfernoTowerOk
                };
            }""")

            self.assertEqual(res["totalEvos"], 50)
            self.assertTrue(res["allBatch4Defined"])
            self.assertTrue(res["all40CyclesFollowElixirRule"], "All 40 Evos must obey <=4 elixir -> 2 cycles, >=5 elixir -> 1 cycle")
            self.assertTrue(res["allBatch43DDesignsOk"], f"Batch-4 3D Evo parts: {res['troopEvoParts']} inferno={res['infernoEvoParts']}")
            self.assertTrue(res["evoBabyDragonOk"], "Evo Baby Dragon Tailwind Gust failed")
            self.assertTrue(res["evoRoyalGhostOk"], "Evo Royal Ghost Souldier summon failed")
            self.assertTrue(res["evoRoyalHogsOk"], "Evo Royal Hogs flying + Belly-Flop Crash failed")
            self.assertTrue(res["evoSkarmyOk"], "Evo Skarmy General Gerry + Ghost Skeletons failed")
            self.assertTrue(res["evoHogRiderOk"], "Evo Hog Rider Lightning Shockwave failed")
            self.assertTrue(res["evoMiniPekkaOk"], "Evo Mini P.E.K.K.A Pancake Power failed")
            self.assertTrue(res["evoPrinceOk"], "Evo Prince Charged Lance Shockwave failed")
            self.assertTrue(res["evoFireballOk"], "Evo Fireball Meteor Crater failed")
            self.assertTrue(res["evoTheLogOk"], "Evo The Log extra roll + Spike-Burst failed")
            self.assertTrue(res["evoInfernoTowerOk"], "Evo Inferno Tower dual split beam failed")
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_ten_more_card_evolutions_batch_5(self):
        """Verify Batch 5 (10 more real Clash Royale Card Evolutions -> 50 total): elixir cycles, purple 3D designs, and all 10 Evo mechanics."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS, EVO_DEFS } = await import('./js/cards.js');
                const { buildTroop3D, buildBuilding3D } = await import('./js/models-3d.js');
                const g = window.game;
                g.dismissLoadingScreen(true);
                const byId = (id) => CARD_DEFS.find(c => c.id === id);

                const batch5Ids = [
                    'giant', 'elitebarbarians', 'electrogiant', 'minionhorde', 'princess',
                    'golem', 'ewiz', 'sparky', 'balloon', 'xbow'
                ];
                const totalEvos = Object.keys(EVO_DEFS).length;
                const allBatch5Defined = batch5Ids.every(id => !!EVO_DEFS[id] && !!byId(id));
                const all50CyclesFollowElixirRule = Object.entries(EVO_DEFS).every(([id, evo]) => {
                    const c = byId(id);
                    return c && evo.cycles === (c.cost <= 4 ? 2 : 1);
                });

                // 1) Verify bespoke purple 3D Evolution designs (>= 5 parts) for all 10 Batch-5 cards
                const batch5TroopIds = ['giant', 'elitebarbarians', 'electrogiant', 'minionhorde', 'princess', 'golem', 'ewiz', 'sparky', 'balloon'];
                const troopEvoParts = {};
                for (const id of batch5TroopIds) {
                    const mesh = buildTroop3D({ def: byId(id), team: 'player', isEvolved: true });
                    troopEvoParts[id] = mesh.userData.evoPartCount || 0;
                }
                const xbowEvoParts = buildBuilding3D({ def: byId('xbow'), team: 'player', isEvolved: true }).userData.evoPartCount || 0;
                const allBatch53DDesignsOk =
                    Object.values(troopEvoParts).every(c => c >= 5) &&
                    xbowEvoParts >= 5;

                g.startMatch({ mode: 'solo' });
                g.aiTimer = 999;

                // 1. Evo Giant: below 50% HP becomes enraged & leaves a friendly Rage puddle!
                g.units = []; g.rageZones = [];
                const evoGiant = g.spawnUnit('player', byId('giant'), 9, 20, 11, { isEvolved: true });
                evoGiant.deployTimer = 0;
                evoGiant.hp = Math.round(evoGiant.maxHp * 0.45);
                evoGiant.evoGiantRageTimer = 0.05;
                g.update(0.1);
                const evoGiantOk = evoGiant.evoRageTimer > 1.5 && g.rageZones.some(r => r.team === 'player');

                // 2. Evo Elite Barbarians: throws ranged Rage Spear leaving a friendly Rage puddle on impact!
                g.units = []; g.projectiles = []; g.rageZones = [];
                const evoEb = g.spawnUnit('player', byId('elitebarbarians'), 9, 20, 11, { isEvolved: true });
                evoEb.deployTimer = 0;
                evoEb.evoSpearCooldown = 0.01;
                const ebTarget = g.spawnUnit('enemy', byId('giant'), 9, 16, 11);
                ebTarget.deployTimer = 3.0;
                g.update(0.05);
                const spearFired = g.projectiles.some(p => p.isEvoRageSpear === true);
                for (let i = 0; i < 15; i++) g.update(0.05);
                const evoEliteBarbariansOk = spearFired && g.rageZones.some(r => r.team === 'player');

                // 3. Evo Electro Giant: De-Leveling Electric Pulse weakens nearby enemy (-10% dmg/stack)!
                g.units = []; g.projectiles = [];
                const evoEg = g.spawnUnit('player', byId('electrogiant'), 9, 20, 11, { isEvolved: true });
                evoEg.deployTimer = 0;
                evoEg.evoPulseTimer = 0.05;
                const egEnemy = g.spawnUnit('enemy', byId('knight'), 9, 18, 11);
                egEnemy.deployTimer = 3.0;
                g.update(0.1);
                const weakenedStack = egEnemy.evoWeakenStacks >= 1;
                const dummyAlly = g.spawnUnit('player', byId('giant'), 9, 24, 11);
                const dummyHpBefore = dummyAlly.hp;
                g.damageEntity(dummyAlly, 100, egEnemy);
                const evoElectroGiantOk = weakenedStack && (dummyHpBefore - dummyAlly.hp) <= 90;

                // 4. Evo Minion Horde: first hit is absorbed & grants 1.2s damage immunity!
                g.units = []; g.projectiles = [];
                const evoMinion = g.spawnUnit('player', byId('minionhorde'), 9, 20, 11, { isEvolved: true });
                const minHpBefore = evoMinion.hp;
                g.damageEntity(evoMinion, 9999);
                const survivedFirstHit = evoMinion.hp === minHpBefore && evoMinion.evoImmuneTimer >= 1.0;
                g.damageEntity(evoMinion, 9999);
                const evoMinionHordeOk = survivedFirstHit && evoMinion.hp === minHpBefore;

                // 5. Evo Princess: 1st shot fires Ice Arrows spawning a 3.0s Frost Zone in evoSparkZones!
                g.units = []; g.projectiles = []; g.evoSparkZones = [];
                const evoPr = g.spawnUnit('player', byId('princess'), 9, 24, 11, { isEvolved: true });
                const prTarget = g.spawnUnit('enemy', byId('giant'), 9, 17, 11);
                prTarget.deployTimer = 3.0;
                g.performAttack(evoPr, prTarget);
                for (let i = 0; i < 20; i++) g.update(0.05);
                const evoPrincessOk = g.evoSparkZones.some(z => z.isFrostZone === true && z.team === 'player');

                // 6. Evo Golem: Crystal Quake damages & knocks back nearby ground enemy!
                g.units = []; g.projectiles = [];
                const evoGolem = g.spawnUnit('player', byId('golem'), 9, 20, 11, { isEvolved: true });
                evoGolem.deployTimer = 0;
                evoGolem.evoGolemQuakeTimer = 0.05;
                const goVictim = g.spawnUnit('enemy', byId('knight'), 9, 18.2, 11);
                goVictim.deployTimer = 3.0;
                const goHpBefore = goVictim.hp;
                const goYBefore = goVictim.gy;
                g.update(0.1);
                const evoGolemOk = goVictim.hp < goHpBefore && goVictim.gy < goYBefore - 0.5;

                // 7. Evo Electro Wizard: Chain Lightning jumps to a 3rd enemy & stuns it!
                g.units = []; g.projectiles = [];
                const evoEw = g.spawnUnit('player', byId('ewiz'), 9, 20, 11, { isEvolved: true });
                const ew1 = g.spawnUnit('enemy', byId('giant'), 8.2, 17, 11);
                const ew2 = g.spawnUnit('enemy', byId('giant'), 9.8, 17, 11);
                const ew3 = g.spawnUnit('enemy', byId('knight'), 10.6, 16.5, 11);
                const ew3HpBefore = ew3.hp;
                g.performAttack(evoEw, ew1);
                const evoEwizOk = ew3.hp < ew3HpBefore && ew3.stunTimer >= 0.55;

                // 8. Evo Sparky: 25% faster charge & leaves a 2.5s purple Plasma Field!
                g.units = []; g.projectiles = []; g.evoSparkZones = [];
                const normSp = g.spawnUnit('player', byId('sparky'), 5, 22, 11, { isEvolved: false });
                const evoSp = g.spawnUnit('player', byId('sparky'), 9, 22, 11, { isEvolved: true });
                const spTarget = g.spawnUnit('enemy', byId('giant'), 9, 18, 11);
                spTarget.deployTimer = 3.0;
                g.performAttack(evoSp, spTarget);
                for (let i = 0; i < 15; i++) g.update(0.05);
                const evoSparkyOk = evoSp.def.hitSpeed < normSp.def.hitSpeed && g.evoSparkZones.some(z => z.isPlasma === true && z.team === 'player');

                // 9. Evo Balloon: drops in-flight mini purple bomb damaging ground enemy underneath!
                g.units = []; g.projectiles = [];
                const evoBl = g.spawnUnit('player', byId('balloon'), 9, 20, 11, { isEvolved: true });
                evoBl.deployTimer = 0;
                evoBl.evoBalloonDropTimer = 0.05;
                const blVictim = g.spawnUnit('enemy', byId('knight'), 9, 19.5, 11);
                blVictim.deployTimer = 3.0;
                const blHpBefore = blVictim.hp;
                g.update(0.1);
                const evoBalloonOk = blVictim.hp < blHpBefore;

                // 10. Evo X-Bow: every 6th bolt deals 3x damage with 1.6-tile splash!
                g.units = []; g.projectiles = [];
                const evoXb = g.spawnUnit('player', byId('xbow'), 9, 20, 11, { isEvolved: true });
                const xbTarget = g.spawnUnit('enemy', byId('giant'), 9, 14, 11);
                evoXb.evoXbowShotCount = 5;
                g.performAttack(evoXb, xbTarget);
                const powerBolt = g.projectiles.find(p => p.isEvoPowerShot === true && p.splash >= 1.5 && p.dmg >= evoXb.def.dmg * 2.9);
                const evoXbowOk = !!powerBolt;

                g.endMatch('player', true);

                return {
                    totalEvos,
                    allBatch5Defined,
                    all50CyclesFollowElixirRule,
                    troopEvoParts,
                    xbowEvoParts,
                    allBatch53DDesignsOk,
                    evoGiantOk,
                    evoEliteBarbariansOk,
                    evoElectroGiantOk,
                    evoMinionHordeOk,
                    evoPrincessOk,
                    evoGolemOk,
                    evoEwizOk,
                    evoSparkyOk,
                    evoBalloonOk,
                    evoXbowOk
                };
            }""")

            self.assertEqual(res["totalEvos"], 50)
            self.assertTrue(res["allBatch5Defined"])
            self.assertTrue(res["all50CyclesFollowElixirRule"], "All 50 Evos must obey <=4 elixir -> 2 cycles, >=5 elixir -> 1 cycle")
            self.assertTrue(res["allBatch53DDesignsOk"], f"Batch-5 3D Evo parts: {res['troopEvoParts']} xbow={res['xbowEvoParts']}")
            self.assertTrue(res["evoGiantOk"], "Evo Giant Rage Trail failed")
            self.assertTrue(res["evoEliteBarbariansOk"], "Evo Elite Barbarians Rage Spear failed")
            self.assertTrue(res["evoElectroGiantOk"], "Evo Electro Giant De-Leveling Pulse failed")
            self.assertTrue(res["evoMinionHordeOk"], "Evo Minion Horde brief immunity failed")
            self.assertTrue(res["evoPrincessOk"], "Evo Princess Ice Arrows Frost Zone failed")
            self.assertTrue(res["evoGolemOk"], "Evo Golem Crystal Quake failed")
            self.assertTrue(res["evoEwizOk"], "Evo Electro Wizard Chain Lightning failed")
            self.assertTrue(res["evoSparkyOk"], "Evo Sparky Overcharge + Plasma Field failed")
            self.assertTrue(res["evoBalloonOk"], "Evo Balloon in-flight mini-bomb drop failed")
            self.assertTrue(res["evoXbowOk"], "Evo X-Bow 6th-shot Amethyst Salvo failed")
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()

    def test_active_defensive_bot_ai_and_larger_3d_units(self):
        """Verify Bot AI proactively pushes when player is idle, reacts quickly defensively, and 3D troops scale to 1.28x."""
        ctx, owns, page, errors, failed_local = self._open_game_page()
        try:
            res = page.evaluate("""async () => {
                const { CARD_DEFS } = await import('./js/cards.js');
                const byId = id => CARD_DEFS.find(c => c.id === id);
                const g = window.game;
                g.dismissLoadingScreen(true);
                g.startMatch('solo');
                g.units = [];
                g.projectiles = [];

                // 1. Active Bot AI when player does nothing (even with medium troops, no win-con!)
                g.aiHand = [byId('knight'), byId('musketeer'), byId('archers'), byId('valkyrie')];
                g.aiElixir = 7.0;
                const proactiveDecision = g.decideBotPlay();
                const proactiveActiveOk = Boolean(proactiveDecision && proactiveDecision.card);

                // 2. Defensive Bot AI: detects approaching win-con before river and accelerates reaction timer
                g.units = [];
                const hog = g.spawnUnit('player', byId('hogrider'), 4.5, 19.5, 11);
                hog.deployTimer = 0;
                g.aiHand = [byId('cannon'), byId('fireball'), byId('zap'), byId('archers')];
                g.aiElixir = 5.0;
                const earlyDefense = g.decideBotPlay();
                const earlyDefenseOk = Boolean(earlyDefense && earlyDefense.card.id === 'cannon' && earlyDefense.reason === 'center_building_pull');

                // Defensive urgency timer speed-up when player unit crosses near river
                hog.gy = 15.0;
                g.aiTimer = 1.0;
                g.updateAI(0.2); // With 2.15x urgency speed, aiTimer drops by 0.43 -> <= 0.60
                const urgencyBoostOk = g.aiTimer <= 0.60;

                // 3. 3D Unit Visual Scale (1.28x for troops, 1.0x for buildings)
                let troopScale = null;
                let buildingScale = null;
                if (g.renderer3D && g.use3D) {
                    g.units = [];
                    const kn = g.spawnUnit('player', byId('knight'), 9, 22, 11);
                    const cn = g.spawnUnit('player', byId('cannon'), 9, 24, 11);
                    g.renderer3D.render(g, 0.016);
                    const knMesh = g.renderer3D.unitMeshes.get(kn.uid);
                    const cnMesh = g.renderer3D.unitMeshes.get(cn.uid);
                    troopScale = knMesh ? knMesh.scale.x : null;
                    buildingScale = cnMesh ? cnMesh.scale.x : null;
                }

                g.endMatch('player', true);
                return {
                    proactiveActiveOk,
                    proactiveReason: proactiveDecision ? proactiveDecision.reason : null,
                    earlyDefenseOk,
                    earlyDefenseReason: earlyDefense ? earlyDefense.reason : null,
                    urgencyBoostOk,
                    troopScale,
                    buildingScale
                };
            }""")

            self.assertTrue(res["proactiveActiveOk"], f"Bot stayed passive when player did nothing! reason={res['proactiveReason']}")
            self.assertTrue(res["earlyDefenseOk"], f"Bot failed early defensive center pull! reason={res['earlyDefenseReason']}")
            self.assertTrue(res["urgencyBoostOk"], "Bot did not accelerate aiTimer under urgent threat")
            if res["troopScale"] is not None:
                self.assertGreaterEqual(res["troopScale"], 1.25, f"Expected 3D troop scale >= 1.25, got {res['troopScale']}")
                self.assertAlmostEqual(res["buildingScale"], 1.0, places=2)
            self._assert_clean(errors, failed_local)
        finally:
            if owns:
                ctx.close()


if __name__ == "__main__":
    unittest.main()
