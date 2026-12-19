import { sfx } from './audio.js';

const PEERJS_CDNS = [
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
];

const PEER_ROOM_PREFIX = 'crown-arena-royale-room-';

const PEER_CONFIG = {
    debug: 0,
    config: {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' },
            { urls: 'stun:stun.cloudflare.com:3478' }
        ]
    }
};

let peerJsLoadPromise = null;

function loadScriptWithTimeout(src, timeoutMs = 8000) {
    return new Promise((resolve) => {
        if (typeof window.Peer === 'function') {
            resolve(window.Peer);
            return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        let settled = false;

        const finish = (ok) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(ok && typeof window.Peer === 'function' ? window.Peer : null);
        };

        const timer = setTimeout(() => finish(false), timeoutMs);
        script.onload = () => finish(true);
        script.onerror = () => finish(false);
        document.head.appendChild(script);
    });
}

function loadPeerJS() {
    if (typeof window.Peer === 'function') {
        return Promise.resolve(window.Peer);
    }
    if (!peerJsLoadPromise) {
        peerJsLoadPromise = (async () => {
            for (const url of PEERJS_CDNS) {
                const PeerCtor = await loadScriptWithTimeout(url, 8000);
                if (PeerCtor) return PeerCtor;
            }
            return null;
        })();
    }
    return peerJsLoadPromise;
}

export function setupMultiplayer(game) {
    let activePeer = null;
    let activeConn = null;
    let activeChannel = null;
    let activeUnsub = null;
    let keepAliveTimer = null;
    let joinTimeoutTimer = null;
    let peerConnectDelayTimer = null;
    const processedEventIds = new Set();
    const peerId = 'p_' + Math.random().toString(36).slice(2, 10);

    const getMyName = () => game.playerName || '• NEON •';
    const getMyKingLevel = () => 1 + Math.floor((game.kingXp || 0) / 100);

    const setHostStatus = (text, colorClass = 'text-emerald-300') => {
        const el = document.getElementById('mp-host-status');
        if (!el) return;
        el.textContent = text;
        el.className = `text-xs font-bold mb-2 ${colorClass}`;
    };

    const setJoinStatus = (text, visible = true, colorClass = 'text-sky-300') => {
        const el = document.getElementById('mp-join-status');
        if (!el) return;
        el.textContent = text;
        el.className = `${visible ? '' : 'hidden '}mt-2 text-center text-xs font-bold ${colorClass}`;
    };

    const stopTimers = () => {
        if (keepAliveTimer) {
            clearInterval(keepAliveTimer);
            keepAliveTimer = null;
        }
        if (joinTimeoutTimer) {
            clearTimeout(joinTimeoutTimer);
            joinTimeoutTimer = null;
        }
        if (peerConnectDelayTimer) {
            clearTimeout(peerConnectDelayTimer);
            peerConnectDelayTimer = null;
        }
    };

    const cleanupConnection = () => {
        stopTimers();
        if (activeConn) {
            try { activeConn.close(); } catch (e) {}
            activeConn = null;
        }
        if (activePeer) {
            try { activePeer.destroy(); } catch (e) {}
            activePeer = null;
        }
        if (activeChannel) {
            try { activeChannel.close(); } catch (e) {}
            activeChannel = null;
        }
        if (activeUnsub) {
            try { activeUnsub(); } catch (e) {}
            activeUnsub = null;
        }
        processedEventIds.clear();
    };

    const sendTransportMessage = (payload) => {
        const msg = { ...payload, senderId: peerId };
        if (activeConn && activeConn.open) {
            try {
                activeConn.send(msg);
            } catch (e) {}
        }
        if (activeChannel && game.mpState.transport !== 'peerjs') {
            try {
                activeChannel.postMessage(msg);
            } catch (e) {}
        }
    };

    const startKeepAlive = () => {
        if (keepAliveTimer) clearInterval(keepAliveTimer);
        keepAliveTimer = setInterval(() => {
            if (activeConn && activeConn.open) {
                try {
                    activeConn.send({ type: 'ping', senderId: peerId, t: Date.now() });
                } catch (e) {}
            }
        }, 3000);
    };

    const startMatchFromHandshake = (opponentName, opponentLevel, transport) => {
        stopTimers();
        game.mpState.active = true;
        game.mpState.connected = true;
        game.mpState.transport = transport;
        game.mpState.opponentName = opponentName || 'Online-Gegner';
        game.mpState.opponentLevel = opponentLevel || 1;
        game.mpState.rematchMine = false;
        game.mpState.rematchOpponent = false;
        processedEventIds.clear();
        setJoinStatus('', false);
        if (transport === 'peerjs') startKeepAlive();
        game.beginOnlineMatch(game.mpState.opponentName, game.mpState.opponentLevel, transport);
    };

    const handleIncomingMessage = (msg, transport) => {
        if (!msg || msg.senderId === peerId) return;

        if (msg.type === 'ping') {
            sendTransportMessage({ type: 'pong', t: msg.t });
            return;
        }
        if (msg.type === 'pong') return;

        if (msg.type === 'hello' && game.mpState.role === 'host' && !game.mpState.connected) {
            const guestName = msg.name || 'Online-Gegner';
            const guestLevel = msg.level || 1;
            if (typeof game.recordRealPlayerOnLeaderboard === 'function') {
                game.recordRealPlayerOnLeaderboard({
                    name: guestName,
                    kingLevel: guestLevel,
                    trophies: msg.trophies || 0,
                    clanName: msg.clanName || 'Kein Clan',
                    deckIds: msg.deckIds || []
                });
            }
            game.mpState.transport = transport;
            sendTransportMessage({
                type: 'match_start',
                hostName: getMyName(),
                hostLevel: getMyKingLevel(),
                hostTrophies: game.trophies || 0,
                hostClan: game.clanName || 'Kein Clan',
                hostDeck: game.selectedDeckIds || [],
                matchId: Date.now()
            });
            game.showToast(`${guestName} ist deiner Lobby beigetreten! ⚔️`);
            startMatchFromHandshake(guestName, guestLevel, transport);
            return;
        }

        if (msg.type === 'match_start' && game.mpState.role === 'guest') {
            const hostName = msg.hostName || game.mpState.opponentName || 'Online-Gegner';
            const hostLevel = msg.hostLevel || game.mpState.opponentLevel || 1;
            if (typeof game.recordRealPlayerOnLeaderboard === 'function') {
                game.recordRealPlayerOnLeaderboard({
                    name: hostName,
                    kingLevel: hostLevel,
                    trophies: msg.hostTrophies || 0,
                    clanName: msg.hostClan || 'Kein Clan',
                    deckIds: msg.hostDeck || []
                });
            }
            if (!game.mpState.connected) {
                game.showToast(`Verbunden mit ${hostName}! ⚔️`);
            }
            startMatchFromHandshake(hostName, hostLevel, transport);
            return;
        }

        if (msg.type === 'deploy' && game.mpState.active) {
            if (msg.eventId && processedEventIds.has(msg.eventId)) return;
            if (msg.eventId) processedEventIds.add(msg.eventId);
            game.receiveRemoteDeploy(msg.cardId, msg.gx, msg.gy, msg.level, Boolean(msg.isEvolved));
            return;
        }

        if (msg.type === 'emote' && typeof game.receiveRemoteEmote === 'function') {
            if (msg.eventId && processedEventIds.has(msg.eventId)) return;
            if (msg.eventId) processedEventIds.add(msg.eventId);
            game.receiveRemoteEmote(msg.emoteId || null, msg.text || null);
            return;
        }

        if (msg.type === 'champion_ability' && typeof game.activateChampionAbility === 'function') {
            game.activateChampionAbility('enemy', true, msg.champCardId || null);
            return;
        }

        if (msg.type === 'sync' && game.mpState.active && game.mpState.role === 'guest') {
            game.receiveRemoteSync(msg);
            return;
        }

        if (msg.type === 'match_end' && game.mpState.role === 'guest') {
            game.receiveRemoteMatchEnd(msg.hostWinner, msg.hostCrowns, msg.guestCrowns);
            return;
        }

        if (msg.type === 'rematch_request') {
            game.handleRemoteRematchRequest();
            if (game.mpState.role === 'host' && game.mpState.rematchMine && game.mpState.rematchOpponent) {
                sendTransportMessage({
                    type: 'match_start',
                    hostName: getMyName(),
                    hostLevel: getMyKingLevel(),
                    matchId: Date.now()
                });
                startMatchFromHandshake(game.mpState.opponentName, game.mpState.opponentLevel, game.mpState.transport || transport);
            }
            return;
        }

        if (msg.type === 'leave') {
            game.handleOpponentDisconnect();
            cleanupConnection();
        }
    };

    const setupLocalChannel = (code) => {
        if (typeof BroadcastChannel === 'undefined') return null;
        const ch = new BroadcastChannel('crown_arena_mp_' + code);
        ch.onmessage = (ev) => handleIncomingMessage(ev.data, 'local');
        return ch;
    };

    const attachPeerConnection = (conn) => {
        activeConn = conn;
        conn.on('data', (data) => handleIncomingMessage(data, 'peerjs'));
        conn.on('close', () => {
            if (game.mpState.connected) {
                game.handleOpponentDisconnect();
            }
            if (activeConn === conn) activeConn = null;
        });
        conn.on('error', () => {
            if (game.mpState.connected) {
                game.handleOpponentDisconnect();
            }
        });
    };

    const openHostPeer = async (code, retriesLeft = 3) => {
        const PeerCtor = await loadPeerJS();
        if (game.mpState.role !== 'host' || game.mpState.roomCode !== code) return;

        if (!PeerCtor) {
            setHostStatus('⚠️ Online-Server nicht erreichbar (nur lokaler Modus)', 'text-amber-300');
            return;
        }

        if (activePeer) {
            try { activePeer.destroy(); } catch (e) {}
            activePeer = null;
        }

        let peer;
        try {
            peer = new PeerCtor(PEER_ROOM_PREFIX + code, PEER_CONFIG);
        } catch (e) {
            setHostStatus('⚠️ PeerJS konnte nicht gestartet werden', 'text-amber-300');
            return;
        }

        activePeer = peer;

        peer.on('open', () => {
            if (activePeer !== peer) return;
            setHostStatus('🟢 Online bereit — warte auf Freund...', 'text-emerald-300 animate-pulse');
        });

        peer.on('connection', (conn) => {
            if (activePeer !== peer) {
                try { conn.close(); } catch (e) {}
                return;
            }
            if (game.mpState.connected || activeConn) {
                try { conn.close(); } catch (e) {}
                return;
            }
            attachPeerConnection(conn);
            conn.on('open', () => {
                setHostStatus('⚡ Freund verbunden! Starte Match...', 'text-sky-300');
            });
        });

        peer.on('error', (err) => {
            if (activePeer !== peer) return;
            const errType = err && err.type ? err.type : '';
            if (errType === 'unavailable-id' && retriesLeft > 0 && !game.mpState.connected) {
                const newCode = String(Math.floor(1000 + Math.random() * 9000));
                game.mpState.roomCode = newCode;
                const displayEl = document.getElementById('mp-room-code-display');
                if (displayEl) displayEl.textContent = newCode;
                if (activeChannel) {
                    try { activeChannel.close(); } catch (e) {}
                }
                activeChannel = setupLocalChannel(newCode);
                openHostPeer(newCode, retriesLeft - 1);
                return;
            }
            if (!game.mpState.connected) {
                setHostStatus('⚠️ Verbindungsfehler — bitte Lobby neu öffnen', 'text-amber-300');
            }
        });
    };

    // --- Optional Firebase Firestore Fallback (only when __firebase_config is injected) ---
    const initFirebaseMultiplayer = async () => {
        if (typeof __firebase_config === 'undefined') return null;
        try {
            const appMod = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js');
            const authMod = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
            const fsMod = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
            const firebaseConfig = JSON.parse(__firebase_config);
            const app = appMod.initializeApp(firebaseConfig);
            const auth = authMod.getAuth(app);
            const db = fsMod.getFirestore(app);
            const appId = typeof __app_id !== 'undefined' ? __app_id : 'crown-arena-royale';
            if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                await authMod.signInWithCustomToken(auth, __initial_auth_token);
            } else {
                await authMod.signInAnonymously(auth);
            }
            if (!auth.currentUser) return null;
            return { db, fsMod, appId };
        } catch (err) {
            return null;
        }
    };
    const fbPromise = initFirebaseMultiplayer();

    // --- PUBLIC HOOKS ON game.mpState ---
    game.mpState.onCreateRoom = async (code) => {
        cleanupConnection();
        game.mpState.active = false;
        game.mpState.connected = false;
        game.mpState.transport = null;
        game.mpState.roomCode = code;
        game.mpState.role = 'host';
        game.mpState.rematchMine = false;
        game.mpState.rematchOpponent = false;

        setHostStatus('🔄 Verbinde mit Online-Server...', 'text-sky-300 animate-pulse');
        activeChannel = setupLocalChannel(code);

        // Start PeerJS WebRTC Host room (zero-setup internet multiplayer)
        openHostPeer(code, 3);
    };

    game.mpState.onJoinRoom = async (code) => {
        cleanupConnection();
        game.mpState.active = false;
        game.mpState.connected = false;
        game.mpState.transport = null;
        game.mpState.roomCode = code;
        game.mpState.role = 'guest';
        game.mpState.rematchMine = false;
        game.mpState.rematchOpponent = false;

        setJoinStatus(`⏳ Suche Lobby ${code}...`, true, 'text-sky-300 animate-pulse');

        // 1. Try instant local tab connection first (same browser / dev testing)
        activeChannel = setupLocalChannel(code);
        if (activeChannel) {
            activeChannel.postMessage({
                type: 'hello',
                senderId: peerId,
                name: getMyName(),
                level: getMyKingLevel(),
                trophies: game.trophies || 0,
                clanName: game.clanName || 'Kein Clan',
                deckIds: game.selectedDeckIds || []
            });
        }

        // 2. Connect over the internet via PeerJS WebRTC after brief local check
        peerConnectDelayTimer = setTimeout(async () => {
            if (game.mpState.connected || game.mpState.role !== 'guest' || game.mpState.roomCode !== code) return;

            const PeerCtor = await loadPeerJS();
            if (game.mpState.connected || game.mpState.role !== 'guest' || game.mpState.roomCode !== code) return;

            if (!PeerCtor) {
                setJoinStatus('⚠️ Online-Server nicht erreichbar. Prüfe deine Internetverbindung.', true, 'text-rose-400');
                sfx.playError();
                return;
            }

            setJoinStatus(`🌐 Verbinde mit Lobby ${code}...`, true, 'text-sky-300 animate-pulse');

            let peer;
            try {
                peer = new PeerCtor(PEER_CONFIG);
            } catch (e) {
                setJoinStatus('⚠️ Verbindung konnte nicht gestartet werden.', true, 'text-rose-400');
                sfx.playError();
                return;
            }
            activePeer = peer;

            const failJoin = (message) => {
                if (game.mpState.connected) return;
                stopTimers();
                setJoinStatus(message, true, 'text-rose-400');
                sfx.playError();
                game.showToast(message);
                if (activePeer === peer) {
                    try { peer.destroy(); } catch (e) {}
                    activePeer = null;
                }
            };

            joinTimeoutTimer = setTimeout(() => {
                failJoin(`Lobby ${code} nicht gefunden oder antwortet nicht!`);
            }, 12000);

            peer.on('open', () => {
                if (activePeer !== peer || game.mpState.connected) return;
                const conn = peer.connect(PEER_ROOM_PREFIX + code, {
                    reliable: true,
                    metadata: { name: getMyName(), level: getMyKingLevel() }
                });
                attachPeerConnection(conn);

                conn.on('open', () => {
                    if (activeConn !== conn) return;
                    setJoinStatus('⚡ Verbunden! Starte Match...', true, 'text-emerald-300 animate-pulse');
                    conn.send({
                        type: 'hello',
                        senderId: peerId,
                        name: getMyName(),
                        level: getMyKingLevel(),
                        trophies: game.trophies || 0,
                        clanName: game.clanName || 'Kein Clan',
                        deckIds: game.selectedDeckIds || []
                    });
                });
            });

            peer.on('error', (err) => {
                if (activePeer !== peer || game.mpState.connected) return;
                const errType = err && err.type ? err.type : '';
                if (errType === 'peer-unavailable') {
                    failJoin(`Lobby-Code ${code} existiert nicht! Prüfe den Code.`);
                } else {
                    failJoin('Online-Verbindung fehlgeschlagen. Bitte erneut versuchen.');
                }
            });
        }, 180);
    };

    game.mpState.onSendDeploy = (cardId, gx, gy, level, isEvolved = false) => {
        if (!game.mpState.active) return;
        const eventId = peerId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        processedEventIds.add(eventId);
        sendTransportMessage({
            type: 'deploy',
            eventId,
            cardId,
            gx,
            gy,
            level,
            isEvolved: Boolean(isEvolved)
        });
    };

    game.mpState.onSendEmote = (emoteId, text) => {
        if (!game.mpState.connected) return;
        const eventId = peerId + '_em_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        processedEventIds.add(eventId);
        sendTransportMessage({
            type: 'emote',
            eventId,
            emoteId: emoteId || null,
            text: text || null
        });
    };

    game.mpState.onSendSync = (snapshot) => {
        if (!game.mpState.active || game.mpState.role !== 'host') return;
        sendTransportMessage({
            type: 'sync',
            ...snapshot
        });
    };

    game.mpState.onSendMatchEnd = (hostWinner, hostCrowns, guestCrowns) => {
        if (game.mpState.role !== 'host' || !game.mpState.connected) return;
        sendTransportMessage({
            type: 'match_end',
            hostWinner,
            hostCrowns,
            guestCrowns
        });
    };

    game.mpState.onRequestRematch = () => {
        if (!game.mpState.connected) return;
        if (game.mpState.role === 'host' && game.mpState.rematchMine && game.mpState.rematchOpponent) {
            sendTransportMessage({
                type: 'match_start',
                hostName: getMyName(),
                hostLevel: getMyKingLevel(),
                matchId: Date.now()
            });
            startMatchFromHandshake(game.mpState.opponentName, game.mpState.opponentLevel, game.mpState.transport || 'peerjs');
            return;
        }
        sendTransportMessage({ type: 'rematch_request' });
    };

    game.mpState.onLeaveRoom = async () => {
        const code = game.mpState.roomCode;
        const wasHost = game.mpState.role === 'host';
        sendTransportMessage({ type: 'leave' });
        cleanupConnection();
        game.mpState.active = false;
        game.mpState.connected = false;
        game.mpState.transport = null;
        game.mpState.roomCode = null;
        game.mpState.role = null;
        game.mpState.rematchMine = false;
        game.mpState.rematchOpponent = false;
        setJoinStatus('', false);

        if (code && wasHost) {
            const fb = await fbPromise;
            if (fb) {
                try {
                    const { db, fsMod, appId } = fb;
                    const roomRef = fsMod.doc(db, 'artifacts', appId, 'public', 'data', 'mp_rooms', code);
                    await fsMod.deleteDoc(roomRef);
                } catch (e) {}
            }
        }
    };

    // Cleanly close PeerJS connection on page unload
    window.addEventListener('beforeunload', () => {
        if (game.mpState.connected || game.mpState.roomCode) {
            sendTransportMessage({ type: 'leave' });
            cleanupConnection();
        }
    });

    // Support direct invite link: ?join=4829
    try {
        const params = new URLSearchParams(window.location.search);
        const joinParam = (params.get('join') || '').replace(/\D/g, '').slice(0, 4);
        if (joinParam.length === 4) {
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('join');
            window.history.replaceState({}, '', cleanUrl.toString());
            setTimeout(() => {
                game.openMultiplayerModal();
                const input = document.getElementById('mp-join-code-input');
                if (input) input.value = joinParam;
                game.joinOnlineLobby();
            }, 250);
        }
    } catch (e) {}
}
