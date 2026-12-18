// --- CLASH ROYALE–STYLE FRIEND SYSTEM (Freunde, Einladungslinks, Profile & 1v1 Testkämpfe) ---
// Lets real players send 1-tap Friend Invite links (?friend=...) or Friend Codes,
// view each other's full profiles & 8-card decks, send Online 1v1 Testkampf requests,
// and automatically appear together inside the same Clan & on the Bestenlisten!

import { sfx } from './audio.js';
import { CARD_DEFS } from './cards.js';
import { getArenaInfo, computePlayerTag } from './leaderboard.js';

const FRIENDS_STORAGE_KEY = 'crown_arena_friends_v1';

function encodeFriendPayload(obj) {
    try {
        const json = JSON.stringify(obj);
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        bytes.forEach(b => { bin += String.fromCharCode(b); });
        return 'CR-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) {
        return '';
    }
}

export function decodeFriendPayload(rawInput) {
    if (!rawInput || typeof rawInput !== 'string') return null;
    let token = rawInput.trim();
    // Extract ?friend= parameter if a full URL was pasted
    const urlMatch = token.match(/[?&]friend=([A-Za-z0-9_-]+)/);
    if (urlMatch) token = urlMatch[1];
    if (token.startsWith('CR-')) token = token.slice(3);

    try {
        const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
        const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
        const bin = atob(b64 + pad);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const json = new TextDecoder().decode(bytes);
        const data = JSON.parse(json);
        if (!data || typeof data.n !== 'string' || !data.n.trim()) return null;
        return {
            id: 'friend_' + data.n.trim().toLowerCase().replace(/[^a-z0-9]/g, '_'),
            name: data.n.trim().slice(0, 24),
            tag: typeof data.g === 'string' && data.g ? data.g : computePlayerTag(data.n),
            trophies: Math.max(0, Number(data.t) || 0),
            bestTrophies: Math.max(Number(data.t) || 0, Number(data.b) || 0),
            wins: Math.max(0, Number(data.w) || 0),
            kingLevel: Math.max(1, Math.min(15, Number(data.l) || 1)),
            clanName: typeof data.c === 'string' && data.c.trim() ? data.c.trim().slice(0, 32) : 'Kein Clan',
            deckIds: Array.isArray(data.d) ? data.d.slice(0, 8) : [],
            isRealPlayer: true,
            addedAt: Date.now()
        };
    } catch (e) {
        return null;
    }
}

export function attachFriendMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        loadFriends() {
            try {
                const raw = localStorage.getItem(FRIENDS_STORAGE_KEY);
                if (!raw) return [];
                const arr = JSON.parse(raw);
                return Array.isArray(arr) ? arr : [];
            } catch (e) {
                return [];
            }
        },

        saveFriends(list) {
            try {
                localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify((list || []).slice(0, 50)));
            } catch (e) {}
        },

        getMyFriendCode() {
            const pName = this.playerName || '• NEON •';
            const kingLvl = this.getKingLevel ? this.getKingLevel() : 1;
            const payload = {
                n: pName,
                g: computePlayerTag(pName),
                t: Math.max(0, this.trophies || 0),
                b: Math.max(this.trophies || 0, this.bestTrophies || 0),
                w: Math.max(0, this.totalWins || Math.floor((this.trophies || 0) / 30)),
                l: kingLvl,
                c: this.clanName || 'Kein Clan',
                d: (this.selectedDeckIds || []).slice(0, 8)
            };
            return encodeFriendPayload(payload);
        },

        getMyFriendInviteUrl() {
            const code = this.getMyFriendCode();
            const base = (typeof window !== 'undefined' && window.location)
                ? `${window.location.origin}${window.location.pathname}`
                : 'https://neonleoneon.github.io/Crown-Arena/';
            return `${base}?friend=${encodeURIComponent(code)}`;
        },

        async shareFriendInviteLink() {
            const url = this.getMyFriendInviteUrl();
            const pName = this.playerName || '• NEON •';
            const shareText = `Werde mein Freund in Temu Royale! 👑⚔️ Tippe auf den Link, um ${pName} als Freund hinzuzufügen:`;
            sfx.playChime?.('G5', '32n', -14);

            if (typeof navigator !== 'undefined' && navigator.share) {
                try {
                    await navigator.share({ title: 'Temu Royale – Freundschaftsanfrage', text: shareText, url });
                    this.showToast('🔗 Freundschafts-Einladung geteilt!');
                    return;
                } catch (e) {
                    // User cancelled or share unavailable -> fall back to clipboard
                }
            }
            this.copyFriendInviteLink();
        },

        copyFriendInviteLink() {
            const url = this.getMyFriendInviteUrl();
            sfx.playChime?.('G5', '32n', -14);
            if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(url)
                    .then(() => this.showToast('📋 Freundschafts-Link kopiert! Schick ihn deinem Freund!'))
                    .catch(() => window.prompt('Kopiere diesen Freundschafts-Link:', url));
            } else {
                window.prompt('Kopiere diesen Freundschafts-Link:', url);
            }
        },

        upsertFriend(friendProfile, silent = false) {
            if (!friendProfile || !friendProfile.name) return null;
            const pName = (this.playerName || '• NEON •').toLowerCase();
            if (friendProfile.name.toLowerCase() === pName) {
                if (!silent) this.showToast('Das ist dein eigener Freundes-Code! 😄');
                return null;
            }

            const list = this.loadFriends();
            const idx = list.findIndex(f => f.name.toLowerCase() === friendProfile.name.toLowerCase());
            const entry = {
                ...friendProfile,
                id: 'friend_' + friendProfile.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
                isRealPlayer: true,
                updatedAt: Date.now()
            };
            if (idx >= 0) {
                list[idx] = { ...list[idx], ...entry };
            } else {
                list.unshift(entry);
            }
            this.saveFriends(list);

            // Also record this real friend on the Bestenlisten (🟢 SPIELER)!
            if (typeof this.recordRealPlayerOnLeaderboard === 'function') {
                this.recordRealPlayerOnLeaderboard(entry, silent);
            }

            // If friend is in our current Clan, refresh our Clan roster so they immediately appear in it!
            if (this.clanName && entry.clanName && entry.clanName.toLowerCase() === this.clanName.toLowerCase()) {
                this.syncRealPlayersIntoCurrentClan?.();
            }

            this.renderFriendsModal?.();
            return entry;
        },

        removeFriend(friendId) {
            const list = this.loadFriends();
            const target = list.find(f => f.id === friendId);
            const filtered = list.filter(f => f.id !== friendId);
            this.saveFriends(filtered);
            sfx.playChime?.('E4', '32n', -14);
            if (target) this.showToast(`${target.name} wurde aus deiner Freundesliste entfernt.`);
            this.renderFriendsModal();
        },

        addFriendFromCodeInput() {
            const input = document.getElementById('friend-code-input');
            const raw = input ? input.value.trim() : '';
            if (!raw) {
                this.showToast('Bitte füge einen Freundschafts-Link oder Code (CR-...) ein!');
                return;
            }
            const decoded = decodeFriendPayload(raw);
            if (!decoded) {
                sfx.playError?.();
                this.showToast('❌ Ungültiger Freundes-Link oder Code!');
                return;
            }
            if (input) input.value = '';
            this.openIncomingFriendRequestModal(decoded);
        },

        checkIncomingFriendInviteFromUrl() {
            if (typeof window === 'undefined' || !window.location || !window.location.search) return;
            const params = new URLSearchParams(window.location.search);
            const friendParam = params.get('friend');
            if (!friendParam) return;

            const decoded = decodeFriendPayload(friendParam);
            // Clean URL so refreshing doesn't re-trigger the popup
            try {
                const cleanUrl = window.location.pathname + window.location.hash;
                window.history.replaceState({}, document.title, cleanUrl);
            } catch (e) {}

            if (decoded) {
                this.openIncomingFriendRequestModal(decoded);
            }
        },

        openIncomingFriendRequestModal(friendData) {
            if (!friendData || !friendData.name) return;
            this._pendingFriendRequest = friendData;
            const modal = document.getElementById('friend-invite-modal');
            const body = document.getElementById('friend-invite-body');
            if (!modal || !body) return;

            const arena = getArenaInfo(friendData.trophies);
            const deckCards = (friendData.deckIds || []).map(id => CARD_DEFS.find(c => c.id === id)).filter(Boolean).slice(0, 8);

            body.innerHTML = `
                <div class="w-14 h-14 mx-auto mb-2 rounded-2xl bg-emerald-500/25 border-2 border-emerald-400 flex items-center justify-center text-3xl shadow-lg">🤝</div>
                <div class="font-clash text-xl text-emerald-300 leading-tight mb-0.5">FREUNDSCHAFTSANFRAGE!</div>
                <div class="text-xs font-bold text-slate-300 mb-3">Möchtest du diesen echten Spieler als Freund hinzufügen?</div>
                <div class="bg-slate-950/90 border border-white/15 rounded-2xl p-3 mb-3 text-left">
                    <div class="flex items-center justify-between gap-2">
                        <div>
                            <div class="font-clash text-base text-white flex items-center gap-1.5">
                                <span>${friendData.name}</span>
                                <span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400 text-emerald-300">🟢 SPIELER</span>
                            </div>
                            <div class="text-[10px] font-mono text-sky-300">${friendData.tag} • König-Lvl ${friendData.kingLevel}</div>
                            <div class="text-[10px] font-bold text-amber-200 mt-0.5">🛡️ ${friendData.clanName} • ${arena.icon} ${arena.name}</div>
                        </div>
                        <div class="bg-black/50 border border-amber-400/50 rounded-xl px-2.5 py-1 text-center shrink-0">
                            <div class="font-clash text-sm text-amber-300">🏆 ${friendData.trophies}</div>
                        </div>
                    </div>
                    ${deckCards.length > 0 ? `
                        <div class="grid grid-cols-8 gap-1 mt-2.5 pt-2 border-t border-white/10">
                            ${deckCards.map(c => `<div class="rounded-lg bg-slate-900 border border-white/15 py-1 text-center text-sm" title="${c.name}">${c.icon}</div>`).join('')}
                        </div>
                    ` : ''}
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <button onclick="game.declineIncomingFriendRequest()" class="py-2.5 rounded-2xl bg-slate-700 hover:bg-slate-600 border-b-4 border-slate-900 font-clash text-xs text-white cursor-pointer">
                        ❌ Ablehnen
                    </button>
                    <button onclick="game.acceptIncomingFriendRequest()" class="py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 font-clash text-xs text-white cursor-pointer">
                        ✅ Annehmen
                    </button>
                </div>
            `;
            modal.classList.remove('hidden');
        },

        acceptIncomingFriendRequest() {
            const req = this._pendingFriendRequest;
            const modal = document.getElementById('friend-invite-modal');
            if (modal) modal.classList.add('hidden');
            this._pendingFriendRequest = null;
            if (!req) return;

            const saved = this.upsertFriend(req, false);
            if (saved) {
                sfx.playChime?.('C6', '16n', -10);
                this.showToast(`🎉 ${saved.name} ist jetzt dein Freund! Ihr seht euch auch auf der Bestenliste & im Clan!`);
            }
        },

        declineIncomingFriendRequest() {
            this._pendingFriendRequest = null;
            const modal = document.getElementById('friend-invite-modal');
            if (modal) modal.classList.add('hidden');
            sfx.playChime?.('E4', '32n', -14);
        },

        openFriendsModal() {
            const modal = document.getElementById('friends-modal');
            if (modal) modal.classList.remove('hidden');
            sfx.playChime?.('G5', '32n', -14);
            this.renderFriendsModal();
        },

        closeFriendsModal() {
            const modal = document.getElementById('friends-modal');
            if (modal) modal.classList.add('hidden');
            sfx.playChime?.('G5', '32n', -14);
        },

        openFriendProfile(friendId) {
            const friend = this.loadFriends().find(f => f.id === friendId);
            if (!friend) return;
            // Ensure friend is present in leaderboard list and open the authentic Clash Royale Profile Inspector!
            if (typeof this.recordRealPlayerOnLeaderboard === 'function') {
                this.recordRealPlayerOnLeaderboard(friend, true);
            }
            const fullList = this.buildLeaderboardPlayers ? this.buildLeaderboardPlayers('global') : [];
            this._lastLeaderboardPlayers = fullList;
            const match = fullList.find(p => p.name.toLowerCase() === friend.name.toLowerCase());
            if (match && typeof this.openLeaderboardPlayerModal === 'function') {
                this.openLeaderboardPlayerModal(match.id);
            }
        },

        challengeFriendOnline(friendId) {
            const friend = this.loadFriends().find(f => f.id === friendId);
            this.closeFriendsModal();
            if (typeof this.openMultiplayerModal === 'function') {
                this.openMultiplayerModal();
            }
            if (typeof this.hostOnlineRoom === 'function') {
                this.hostOnlineRoom();
            }
            if (friend) {
                this.showToast(`🌐 Online 1v1 Lobby erstellt! Schick ${friend.name} jetzt den Einladungslink!`);
            }
        },

        challengeFriendDeck(friendId) {
            const friend = this.loadFriends().find(f => f.id === friendId);
            if (!friend) return;
            this.closeFriendsModal();
            this.launchMatchWithLoading({
                mode: 'clan_friendly',
                enemyName: `${friend.name} (Freund)`,
                enemyLevel: Math.max(1, Math.min(15, friend.kingLevel || 9)),
                enemyDeckIds: Array.isArray(friend.deckIds) && friend.deckIds.length === 8 ? friend.deckIds : undefined
            });
            this.showToast(`⚔️ Testkampf gegen das Deck von ${friend.name} gestartet!`);
        },

        renderFriendsModal() {
            const listEl = document.getElementById('friends-list');
            const countEl = document.getElementById('friends-count-badge');
            const myTagEl = document.getElementById('friends-my-tag');
            if (!listEl) return;

            const pName = this.playerName || '• NEON •';
            if (myTagEl) myTagEl.textContent = `${pName} • ${computePlayerTag(pName)}`;

            const friends = this.loadFriends().sort((a, b) => (b.trophies || 0) - (a.trophies || 0));
            if (countEl) countEl.textContent = `${friends.length} Freund${friends.length === 1 ? '' : 'e'}`;

            if (friends.length === 0) {
                listEl.innerHTML = `
                    <div class="rounded-2xl p-5 bg-slate-900/80 border border-white/10 text-center">
                        <div class="text-3xl mb-1.5">👥</div>
                        <div class="font-clash text-sm text-white mb-1">Noch keine Freunde hinzugefügt</div>
                        <div class="text-[11px] font-bold text-slate-400 leading-relaxed">
                            Tippe oben auf <span class="text-emerald-300">🔗 Einladung teilen</span> und schick den Link deinem Freund per WhatsApp oder iMessage! Sobald er ihn öffnet, seid ihr befreundet, könnt euch gegenseitig zum 1v1 herausfordern & im selben Clan spielen!
                        </div>
                    </div>
                `;
                return;
            }

            listEl.innerHTML = friends.map(f => {
                const arena = getArenaInfo(f.trophies);
                const sameClan = this.clanName && f.clanName && f.clanName.toLowerCase() === this.clanName.toLowerCase();
                const hasOtherClan = f.clanName && f.clanName !== 'Kein Clan' && !sameClan;
                const safeClan = (f.clanName || '').replace(/'/g, "\\'");
                return `
                    <div class="rounded-2xl p-2.5 bg-slate-900/90 border ${sameClan ? 'border-emerald-400/70' : 'border-white/15'} flex flex-col gap-2">
                        <div class="flex items-center justify-between gap-2">
                            <div class="min-w-0">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="font-clash text-sm text-white truncate">${f.name}</span>
                                    <span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 text-emerald-300">🟢 FREUND</span>
                                    ${sameClan ? `<span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400 text-sky-200">🛡️ SELBES CLAN</span>` : ''}
                                </div>
                                <div class="text-[10px] font-bold text-slate-300 truncate mt-0.5">
                                    🛡️ ${f.clanName || 'Kein Clan'} • ${arena.icon} ${arena.name}
                                </div>
                            </div>
                            <div class="flex items-center gap-1 bg-black/50 border border-amber-400/40 rounded-xl px-2 py-1 shrink-0">
                                <span class="text-xs">🏆</span>
                                <span class="font-clash text-xs text-amber-300">${f.trophies || 0}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button onclick="game.openFriendProfile('${f.id}')" class="flex-1 py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 font-clash text-[10px] text-sky-200 cursor-pointer">
                                👤 Profil & Deck
                            </button>
                            <button onclick="game.challengeFriendOnline('${f.id}')" class="flex-1 py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-2 border-emerald-800 font-clash text-[10px] text-white cursor-pointer">
                                🌐 1v1 Einladen
                            </button>
                            <button onclick="game.challengeFriendDeck('${f.id}')" class="py-1.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 border-b-2 border-amber-700 font-clash text-[10px] text-amber-950 cursor-pointer" title="Sofort-Testkampf gegen das Deck deines Freundes">
                                ⚔️
                            </button>
                            ${hasOtherClan ? `<button onclick="game.closeFriendsModal(); game.joinClanFromLeaderboard('${safeClan}')" class="py-1.5 px-2 rounded-xl bg-sky-600 hover:bg-sky-500 border-b-2 border-sky-800 font-clash text-[10px] text-white cursor-pointer" title="Clan ${f.clanName} beitreten">🛡️</button>` : ''}
                            <button onclick="game.removeFriend('${f.id}')" class="py-1.5 px-2 rounded-xl bg-rose-900/70 hover:bg-rose-700 border border-rose-500/40 font-clash text-[10px] text-rose-200 cursor-pointer" title="Freund entfernen">
                                🗑️
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    });
}
