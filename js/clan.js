import { sfx } from './audio.js';
import { CARD_DEFS, GRID_W, GRID_H } from './cards.js';
import { generateLivingClanConversation, generateAutonomousClanEvent, fetchFreeLiveClanAI } from './clan-ai.js';
import { getLeaderboardRosterForClan, SEED_LEADERBOARD_CLANS } from './leaderboard.js';

export function attachClanMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
    createCustomClan() {
        const input = document.getElementById('create-clan-input');
        const raw = input ? input.value.trim() : '';
        if (raw.length < 3) {
            this.showToast('Bitte gib einen Clan-Namen mit mindestens 3 Zeichen ein!');
            return;
        }
        input.value = '';
        this.joinClan(raw, true);
    },

    getAllKnownRealPlayers() {
        const recorded = typeof this.loadRecordedRealPlayers === 'function' ? this.loadRecordedRealPlayers() : [];
        const friends = typeof this.loadFriends === 'function' ? this.loadFriends() : [];
        const cloud = Array.isArray(this.cloudPlayers) ? this.cloudPlayers : [];
        const byName = new Map();
        for (const p of [...recorded, ...friends, ...cloud]) {
            if (!p || !p.name) continue;
            byName.set(p.name.toLowerCase(), { ...p, isRealPlayer: true });
        }
        return Array.from(byName.values());
    },

    getClanRosterPreset(name, isFounder) {
        const pName = this.playerName || '• NEON •';
        const knownReal = this.getAllKnownRealPlayers();
        if (isFounder) {
            const prefix = String(name || 'Clan').replace(/[^A-Za-z0-9ÄÖÜäöüß]/g, '').slice(0, 6) || 'Clan';
            const realInClan = knownReal
                .filter(p => (p.clanName || '').toLowerCase() === String(name || '').toLowerCase() && p.name.toLowerCase() !== pName.toLowerCase())
                .map((p, idx) => ({
                    id: p.id || `cm_real_${idx}_${p.name}`,
                    name: p.name,
                    role: 'Mitglied',
                    trophies: Math.max(0, Number(p.trophies) || 0),
                    donations: 45,
                    avatar: '🟢',
                    mood: 'friendly',
                    isRealPlayer: true
                }));
            return {
                desc: `Gegründet von ${pName} • Alle sind willkommen! 👑`,
                members: [
                    { id: 'me', name: pName, role: 'Anführer', trophies: this.trophies, donations: 0, avatar: '🐔', mood: 'player', isPlayer: true },
                    ...realInClan,
                    { id: 'f_1', name: `${prefix}_Finn`, role: 'Mitglied', trophies: 460, donations: 14, avatar: '⚔️', mood: 'helpful' },
                    { id: 'f_2', name: `${prefix}_Emilia`, role: 'Mitglied', trophies: 710, donations: 28, avatar: '🪓', mood: 'friendly' }
                ]
            };
        }

        const roster = getLeaderboardRosterForClan(name, knownReal);
        return {
            desc: roster.desc,
            members: [
                ...roster.members.filter(m => m.name.toLowerCase() !== pName.toLowerCase()),
                { id: 'me', name: pName, role: 'Mitglied', trophies: this.trophies, donations: 0, avatar: '🐔', mood: 'player', isPlayer: true }
            ]
        };
    },

    syncRealPlayersIntoCurrentClan() {
        if (!this.clanName || !Array.isArray(this.clanMembers)) return;
        const pName = (this.playerName || '• NEON •').toLowerCase();
        const targetClan = this.clanName.toLowerCase();
        const knownReal = this.getAllKnownRealPlayers();
        let changed = false;

        for (const rp of knownReal) {
            if (!rp.name || rp.name.toLowerCase() === pName) continue;
            if ((rp.clanName || '').toLowerCase() !== targetClan) continue;
            const existing = this.clanMembers.find(m => m.name.toLowerCase() === rp.name.toLowerCase());
            if (existing) {
                existing.trophies = Math.max(existing.trophies || 0, Number(rp.trophies) || 0);
                existing.isRealPlayer = true;
            } else {
                this.clanMembers.push({
                    id: rp.id || `cm_real_${rp.name}`,
                    name: rp.name,
                    role: 'Mitglied',
                    trophies: Math.max(0, Number(rp.trophies) || 0),
                    donations: 60,
                    avatar: '🟢',
                    mood: 'friendly',
                    isRealPlayer: true
                });
                changed = true;
            }
        }
        if (changed) {
            this.updateLobbyUI?.();
        }
    },

    renderClanBrowser(query = '') {
        const listEl = document.getElementById('clan-browser-list');
        if (!listEl) return;
        const q = String(query || '').trim().toLowerCase();
        const knownReal = this.getAllKnownRealPlayers();

        const filtered = SEED_LEADERBOARD_CLANS.filter(c =>
            !q || c.name.toLowerCase().includes(q) || (c.desc || '').toLowerCase().includes(q)
        );

        if (filtered.length === 0) {
            listEl.innerHTML = `<div class="text-center py-6 text-xs font-bold text-slate-400">Kein Clan für „${query}“ gefunden. Gründe ihn oben selbst! 👑</div>`;
            return;
        }

        listEl.innerHTML = filtered.map(c => {
            const realFriendsHere = knownReal.filter(p => (p.clanName || '').toLowerCase() === c.name.toLowerCase());
            const safeName = c.name.replace(/'/g, "\\'");
            return `
                <div class="bg-slate-900/85 border-2 ${realFriendsHere.length > 0 ? 'border-emerald-400/75' : 'border-sky-400/40'} rounded-2xl p-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="font-clash text-sm text-white flex items-center gap-1.5 flex-wrap">
                            <span>${c.badge} ${c.name}</span>
                            <span class="text-[10px]">${c.flag}</span>
                            ${realFriendsHere.length > 0 ? `<span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400 text-emerald-300">🟢 ${realFriendsHere.length} Freund${realFriendsHere.length > 1 ? 'e' : ''} hier!</span>` : ''}
                        </div>
                        <div class="text-[10px] text-slate-300 truncate">${c.members}/50 Mitglieder • 🏆 ${c.score.toLocaleString('de-DE')} • Offen</div>
                    </div>
                    <button onclick="game.joinClan('${safeName}')" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 font-clash text-[11px] text-white border-b-4 border-emerald-700 cursor-pointer shrink-0">
                        BEITRETEN
                    </button>
                </div>
            `;
        }).join('');
    },

    getMyClanMember() {
        return (this.clanMembers || []).find(m => m.isPlayer) || { id: 'me', name: this.playerName || '• NEON •', role: 'Mitglied', trophies: this.trophies, donations: 0, avatar: '🐔', isPlayer: true };
    },

    getRoleRankWeight(role) {
        const weights = { 'Anführer': 4, 'Vize-Anführer': 3, 'Ältester': 2, 'Mitglied': 1 };
        return weights[role] || 1;
    },

    joinClan(name, isFounder = false) {
        const pName = this.playerName || '• NEON •';
        this.clanName = name;
        this.preferredDuelOpponent = null;
        this.clanWarnings = 0;
        const preset = this.getClanRosterPreset(name, isFounder);
        this.clanDesc = preset.desc;
        this.clanMembers = preset.members;

        const leader = this.clanMembers.find(m => m.role === 'Anführer') || this.clanMembers[0];
        const bots = this.clanMembers.filter(m => !m.isPlayer);
        const firstRequester = bots[1] || bots[0];
        const secondRequester = bots[2] || bots[0];

        this.clanFeed = [
            {
                id: 'sys_1',
                kind: 'chat',
                sender: 'Clan-System',
                senderRole: 'System',
                text: isFounder
                    ? `👑 Du hast den Clan „${name}“ gegründet und bist jetzt Anführer!`
                    : `🎉 ${pName} ist dem Clan „${name}“ als Mitglied beigetreten!`
            },
            {
                id: 'msg_welcome',
                kind: 'chat',
                sender: leader.name,
                senderRole: leader.role,
                text: isFounder
                    ? 'Glückwunsch zur Gründung! Teile Karten oder fordere uns zum Testkampf heraus! 👑'
                    : `Willkommen bei ${name}, ${pName}! Halt dich an die Regeln und hab Spaß! 🛡️`
            },
            ...(firstRequester ? [{
                id: 'req_init_1',
                kind: 'request',
                sender: firstRequester.name,
                cardId: 'hogrider',
                donated: 1,
                max: 4
            }] : []),
            ...(secondRequester ? [{
                id: 'req_init_2',
                kind: 'request',
                sender: secondRequester.name,
                cardId: 'knight',
                donated: 2,
                max: 4
            }] : [])
        ];

        this.startClanAutonomousLoop();
        this.lastClanQuestion = null;
        if (this.clanAutonomousWelcomeTimer) clearTimeout(this.clanAutonomousWelcomeTimer);
        this.clanAutonomousWelcomeTimer = setTimeout(() => {
            if (!this.clanName || this.isBeingKicked) return;
            this.triggerAutonomousClanChat();
        }, 7500);
        this.updateLobbyUI();
        this.renderClanFeed();
        this.syncMyProfileToCloud?.(true);
        this.fetchCloudPlayers?.(true);
        this.pollCloudClanChat?.();
        this.showToast(isFounder ? `Clan „${name}“ als Anführer gegründet! 👑` : `Du bist „${name}“ beigetreten! 🛡️`);
    },

    leaveClan(silent = false) {
        this.clanName = null;
        this.clanMembers = [];
        this.clanFeed = [];
        this.preferredDuelOpponent = null;
        this.isBeingKicked = false;
        this.clanWarnings = 0;
        this.lastClanQuestion = null;
        const chatInput = document.getElementById('clan-chat-input');
        if (chatInput) chatInput.disabled = false;
        if (this.clanActivityTimer) {
            clearInterval(this.clanActivityTimer);
            this.clanActivityTimer = null;
        }
        if (this.clanAutonomousWelcomeTimer) {
            clearTimeout(this.clanAutonomousWelcomeTimer);
            this.clanAutonomousWelcomeTimer = null;
        }
        this.updateLobbyUI();
        this.syncMyProfileToCloud?.(true);
        if (!silent) {
            this.showToast('Du hast den Clan verlassen.');
        }
    },

    closeClanKickedModal() {
        document.getElementById('clan-kicked-modal').classList.add('hidden');
    },

    triggerPlayerKickFromClan(kickerName, kickerRole, reasonText) {
        if (!this.clanName || this.isBeingKicked) return;
        const me = this.getMyClanMember();
        if (me.role === 'Anführer') return; // Leaders cannot be kicked!

        this.isBeingKicked = true;
        const pName = this.playerName || '• NEON •';
        const kickedClanName = this.clanName;
        const chatInput = document.getElementById('clan-chat-input');
        if (chatInput) chatInput.disabled = true;

        this.closeClanMembersModal();
        this.closeMemberActionModal();
        this.closeClanRequestModal();

        // Post authentic Clash Royale red system kick message in the chat while the player is still watching
        this.clanFeed.push({
            id: 'sys_player_kicked_' + Date.now(),
            kind: 'chat',
            sender: 'Clan-System',
            senderRole: 'System',
            text: `👢 ${pName} wurde von ${kickerName} (${kickerRole}) aus dem Clan geworfen!`
        });
        this.renderClanFeed();
        sfx.playError();

        // Keep the player inside the clan for 2 seconds so they read the message, then eject to Clan Selection + center popup!
        setTimeout(() => {
            this.leaveClan(true);
            this.switchTab('clan');

            document.getElementById('kicked-clan-subtitle').textContent = `Du wurdest aus „${kickedClanName}“ gekickt.`;
            document.getElementById('kicked-by-label').textContent = `Begründung von ${kickerName} (${kickerRole}):`;
            document.getElementById('kicked-reason-text').textContent = `„${reasonText || 'Zu viele Provokationen und Respektlosigkeit im Clan-Chat!'}“`;
            document.getElementById('clan-kicked-modal').classList.remove('hidden');
        }, 2000);
    },

    // --- CLAN MEMBERS LIST, PROMOTION, DEMOTION & KICKING ---
    openClanMembersModal() {
        if (!this.clanName) return;
        this.renderClanMembersModal();
        document.getElementById('clan-members-modal').classList.remove('hidden');
    },

    closeClanMembersModal() {
        document.getElementById('clan-members-modal').classList.add('hidden');
    },

    renderClanMembersModal() {
        const me = this.getMyClanMember();
        me.name = this.playerName || '• NEON •';
        me.trophies = this.trophies;

        document.getElementById('cm-clan-title').textContent = this.clanName;
        document.getElementById('cm-clan-desc').textContent = this.clanDesc || 'Aktiver Clash-Royale-Clan • Spenden & 1v1!';
        document.getElementById('cm-member-count').textContent = `${this.clanMembers.length}/50`;

        const totalDonations = this.clanMembers.reduce((sum, m) => sum + (m.donations || 0), 0);
        document.getElementById('cm-weekly-donations').textContent = totalDonations;

        // Sort by trophies descending (like authentic Clash Royale clan leaderboard!)
        const sorted = [...this.clanMembers].sort((a, b) => b.trophies - a.trophies);

        const roleColors = {
            'Anführer': 'text-amber-700 font-black',
            'Vize-Anführer': 'text-purple-700 font-black',
            'Ältester': 'text-sky-700 font-bold',
            'Mitglied': 'text-slate-600 font-bold'
        };

        const listEl = document.getElementById('cm-members-list');
        listEl.innerHTML = sorted.map((m, idx) => {
            const rankNum = idx + 1;
            const rankBadgeBg = rankNum === 1 ? 'bg-amber-400 text-amber-950' : (rankNum === 2 ? 'bg-slate-300 text-slate-800' : (rankNum === 3 ? 'bg-amber-600 text-white' : 'bg-slate-400/50 text-slate-700'));
            const cardBg = m.isPlayer
                ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 border-amber-500 shadow-md'
                : 'bg-white border-slate-300 hover:bg-slate-50';

            return `
                <div onclick="${m.isPlayer ? '' : `game.openMemberActionModal('${m.id}')`}" class="rounded-2xl border-2 ${cardBg} p-2 flex items-center justify-between gap-2 ${m.isPlayer ? '' : 'cursor-pointer active:scale-[0.99] transition'}">
                    <div class="flex items-center gap-2">
                        <div class="w-7 h-7 rounded-lg ${rankBadgeBg} border border-black/20 font-clash text-xs flex items-center justify-center shrink-0" style="text-shadow:none;">
                            ${rankNum}
                        </div>
                        <div class="w-9 h-9 rounded-xl bg-slate-800 border border-slate-500 flex items-center justify-center text-xl relative shrink-0">
                            ${m.avatar || '⚔️'}
                            <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-900 absolute -top-0.5 -left-0.5"></span>
                        </div>
                        <div>
                            <div class="font-clash text-sm text-white leading-tight flex items-center gap-1.5">
                                <span>${m.name}</span>
                                ${m.isPlayer ? `<span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-amber-500 text-amber-950" style="text-shadow:none;">DU</span>` : (m.isRealPlayer ? `<span class="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white" style="text-shadow:none;">🟢 SPIELER</span>` : '')}
                            </div>
                            <div class="text-[11px] ${roleColors[m.role] || 'text-slate-600'} leading-tight">${m.role}</div>
                        </div>
                    </div>

                    <div class="flex items-center gap-2 shrink-0">
                        <div class="flex flex-col items-center text-[10px] font-black text-sky-700">
                            <span>🃏</span>
                            <span>${m.donations || 0}</span>
                        </div>
                        <div class="bg-slate-800/90 border border-amber-400/60 rounded-xl px-2.5 py-1 flex items-center gap-1">
                            <span class="text-xs">🏆</span>
                            <span class="font-clash text-xs text-amber-300">${m.trophies.toLocaleString('de-DE')}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    openMemberActionModal(memberId) {
        const target = this.clanMembers.find(m => m.id === memberId);
        if (!target || target.isPlayer) return;
        this.selectedMemberId = memberId;

        const me = this.getMyClanMember();
        const myWeight = this.getRoleRankWeight(me.role);
        const targetWeight = this.getRoleRankWeight(target.role);

        document.getElementById('cma-avatar').textContent = target.avatar || '⚔️';
        document.getElementById('cma-name').textContent = target.name;
        document.getElementById('cma-role').textContent = `${target.role} • ${target.trophies.toLocaleString('de-DE')} 🏆`;

        const btns = [];

        // Everyone can challenge a member to a 1v1 friendly battle
        btns.push(`
            <button onclick="game.challengeSpecificMember('${target.id}')" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 border-b-4 border-blue-800 font-clash text-xs text-white cursor-pointer">
                ⚔️ ZUM TESTKAMPF HERAUSFORDERN
            </button>
        `);

        // Promotion / Demotion / Kick permissions (Authentic Clash Royale Hierarchy!)
        // Leader (4) can promote up to Vize-Anführer (3) and demote/kick anyone below.
        // Vize-Anführer (3) can promote up to Ältester (2) and demote/kick Ältester & Mitglied.
        if (myWeight >= 3 && myWeight > targetWeight) {
            if (target.role === 'Mitglied') {
                btns.push(`
                    <button onclick="game.promoteClanMember('${target.id}')" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-green-600 border-b-4 border-green-800 font-clash text-xs text-white cursor-pointer">
                        ⬆️ ZUM ÄLTESTEN BEFÖRDERN
                    </button>
                `);
            } else if (target.role === 'Ältester' && myWeight === 4) {
                btns.push(`
                    <button onclick="game.promoteClanMember('${target.id}')" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-purple-400 to-indigo-600 border-b-4 border-indigo-800 font-clash text-xs text-white cursor-pointer">
                        ⬆️ ZUM VIZE-ANFÜHRER BEFÖRDERN
                    </button>
                `);
            }

            if (target.role === 'Vize-Anführer' || target.role === 'Ältester') {
                btns.push(`
                    <button onclick="game.demoteClanMember('${target.id}')" class="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 border-b-4 border-amber-800 font-clash text-xs text-white cursor-pointer">
                        ⬇️ DEGRADIEREN
                    </button>
                `);
            }

            btns.push(`
                <button onclick="game.kickClanMember('${target.id}')" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border-b-4 border-red-900 font-clash text-xs text-white cursor-pointer">
                    👢 AUS DEM CLAN WERFEN (KICK)
                </button>
            `);
        } else {
            btns.push(`
                <div class="text-center text-[11px] font-bold text-slate-400 bg-slate-900/90 border border-white/10 rounded-xl p-2">
                    🔒 Nur Anführer & Vize-Anführer können Mitglieder befördern oder kicken. (Dein Rang: ${me.role})
                </div>
            `);
        }

        document.getElementById('cma-buttons').innerHTML = btns.join('');
        document.getElementById('clan-member-action-modal').classList.remove('hidden');
    },

    closeMemberActionModal() {
        document.getElementById('clan-member-action-modal').classList.add('hidden');
        this.selectedMemberId = null;
    },

    promoteClanMember(memberId) {
        const target = this.clanMembers.find(m => m.id === memberId);
        const me = this.getMyClanMember();
        const pName = this.playerName || '• NEON •';
        if (!target || this.getRoleRankWeight(me.role) <= this.getRoleRankWeight(target.role)) return;

        const nextRole = target.role === 'Mitglied' ? 'Ältester' : 'Vize-Anführer';
        target.role = nextRole;

        this.clanFeed.push({
            id: 'sys_promo_' + Date.now(),
            kind: 'chat',
            sender: 'Clan-System',
            senderRole: 'System',
            text: `⬆️ ${target.name} wurde von ${pName} zum ${nextRole} befördert!`
        });
        this.closeMemberActionModal();
        this.renderClanMembersModal();
        this.renderClanFeed();
        this.showToast(`${target.name} zum ${nextRole} befördert! ⬆️`);
        this.askGeminiClanAI(`${pName} (${me.role}) hat ${target.name} gerade zum ${nextRole} befördert!`);
    },

    demoteClanMember(memberId) {
        const target = this.clanMembers.find(m => m.id === memberId);
        const me = this.getMyClanMember();
        const pName = this.playerName || '• NEON •';
        if (!target || this.getRoleRankWeight(me.role) <= this.getRoleRankWeight(target.role)) return;

        const prevRole = target.role === 'Vize-Anführer' ? 'Ältester' : 'Mitglied';
        target.role = prevRole;

        this.clanFeed.push({
            id: 'sys_demo_' + Date.now(),
            kind: 'chat',
            sender: 'Clan-System',
            senderRole: 'System',
            text: `⬇️ ${target.name} wurde von ${pName} zum ${prevRole} degradiert.`
        });
        this.closeMemberActionModal();
        this.renderClanMembersModal();
        this.renderClanFeed();
        this.showToast(`${target.name} zum ${prevRole} degradiert.`);
        this.askGeminiClanAI(`${pName} (${me.role}) hat ${target.name} zum ${prevRole} degradiert.`);
    },

    kickClanMember(memberId) {
        const target = this.clanMembers.find(m => m.id === memberId);
        const me = this.getMyClanMember();
        const pName = this.playerName || '• NEON •';
        if (!target || this.getRoleRankWeight(me.role) <= this.getRoleRankWeight(target.role)) return;

        this.clanMembers = this.clanMembers.filter(m => m.id !== memberId);
        this.clanFeed.push({
            id: 'sys_kick_' + Date.now(),
            kind: 'chat',
            sender: 'Clan-System',
            senderRole: 'System',
            text: `👢 ${target.name} wurde von ${pName} (${me.role}) aus dem Clan geworfen!`
        });
        this.closeMemberActionModal();
        this.renderClanMembersModal();
        this.renderClanFeed();
        this.updateLobbyUI();
        this.showToast(`${target.name} wurde aus dem Clan gekickt! 👢`);
        this.askGeminiClanAI(`${pName} (${me.role}) hat ${target.name} soeben aus dem Clan geworfen!`);
    },

    challengeSpecificMember(memberId) {
        const target = this.clanMembers.find(m => m.id === memberId);
        const pName = this.playerName || '• NEON •';
        if (!target) return;
        this.preferredDuelOpponent = target.name;
        this.closeMemberActionModal();
        this.closeClanMembersModal();

        this.clanFeed.push({
            id: 'msg_' + Date.now(),
            kind: 'chat',
            sender: pName,
            senderRole: this.getMyClanMember().role,
            text: `@${target.name} Lust auf einen 1v1 Testkampf? ⚔️`
        });
        this.renderClanFeed();
        this.postClanFriendlyBattleRequest(target.name);
    },

    triggerAutonomousClanChat() {
        if (!this.clanName || this.isBeingKicked || !this.clanMembers || this.clanMembers.length <= 1) return null;
        const evt = generateAutonomousClanEvent(this);
        if (!evt || !Array.isArray(evt.messages) || evt.messages.length === 0) return null;

        if (evt.question) {
            this.lastClanQuestion = evt.question;
        }
        const bots = this.clanMembers.filter(m => !m.isPlayer);
        evt.messages.forEach((msg, idx) => {
            setTimeout(() => {
                if (!this.clanName || this.isBeingKicked) return;
                const matchedBot = bots.find(m => m.name === msg.sender) || bots[0];
                this.clanFeed.push({
                    id: 'msg_auto_' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 999),
                    kind: 'chat',
                    sender: matchedBot.name,
                    senderRole: matchedBot.role,
                    text: msg.text
                });
                if (this.clanFeed.length > 45) this.clanFeed.shift();
                this.renderClanFeed();
            }, idx * 1750);
        });
        return evt;
    },

    configureClanAIKey() {
        const current = (() => {
            try { return localStorage.getItem('crown_arena_gemini_key') || ''; } catch (e) { return ''; }
        })();
        const statusText = current
            ? 'Aktuell ist dein eigener Gemini-API-Key aktiv (lokal auf deinem Gerät gespeichert).'
            : 'Die freie Live-KI ist bereits automatisch aktiv (ohne Key)! Optional kannst du hier zusätzlich deinen eigenen kostenlosen Google Gemini API-Key eintragen.';
        const input = window.prompt(
            `🤖 Clan-KI Einstellungen\n\n${statusText}\n\nGemini API-Key eingeben (leer lassen + OK zum Entfernen):`,
            current
        );
        if (input === null) return; // Cancelled
        const trimmed = input.trim();
        try {
            if (trimmed) {
                localStorage.setItem('crown_arena_gemini_key', trimmed);
                this.showToast('🤖 Eigener Gemini-API-Key gespeichert! Clan-KI nutzt jetzt Gemini.');
            } else {
                localStorage.removeItem('crown_arena_gemini_key');
                this.showToast('🤖 Gemini-Key entfernt – Clan nutzt die integrierte Living-KI.');
            }
        } catch (e) {
            this.showToast('Konnte API-Key lokal nicht speichern.');
        }
    },

    startClanAutonomousLoop() {
        if (this.clanActivityTimer) clearInterval(this.clanActivityTimer);
        this.clanActivityTimer = setInterval(() => {
            if (!this.clanName || this.isBeingKicked || !this.clanMembers || this.clanMembers.length <= 1) return;
            const pName = this.playerName || '• NEON •';

            const openBotRequests = this.clanFeed.filter(
                x => x.kind === 'request' && x.sender !== pName && x.donated < x.max
            );

            if (openBotRequests.length < 3 && Math.random() < 0.45) {
                const bots = this.clanMembers.filter(m => !m.isPlayer);
                const requester = bots[Math.floor(Math.random() * bots.length)];
                const nonLegendary = CARD_DEFS.filter(c => c.rarity !== 'legendary');
                const randomCard = nonLegendary[Math.floor(Math.random() * nonLegendary.length)];

                this.clanFeed.push({
                    id: 'req_auto_' + Date.now() + '_' + Math.floor(Math.random() * 999),
                    kind: 'request',
                    sender: requester.name,
                    cardId: randomCard.id,
                    donated: 0,
                    max: 4
                });
                if (this.clanFeed.length > 45) this.clanFeed.shift();
                this.renderClanFeed();
            } else if (Math.random() < 0.72) {
                // Organic member-to-member random dialog or whole-clan question!
                this.triggerAutonomousClanChat();
            }
        }, 18000);
    },

    renderClanFeed() {
        const list = document.getElementById('clan-feed-list');
        if (!list) return;
        const pName = this.playerName || '• NEON •';

        list.innerHTML = this.clanFeed.map(item => {
            if (item.kind === 'chat') {
                if (item.sender === 'Clan-System') {
                    return `
                        <div class="rounded-xl py-1.5 px-3 bg-amber-500/20 border border-amber-400/50 text-center text-[11px] font-black text-amber-200">
                            ${item.text}
                        </div>
                    `;
                }
                const isMe = item.sender === pName;
                const memberObj = (this.clanMembers || []).find(m => m.name === item.sender);
                const roleLabel = item.senderRole || (memberObj ? memberObj.role : '');
                const isLeaderOrCo = roleLabel === 'Anführer' || roleLabel === 'Vize-Anführer';
                const isToxic = memberObj && (memberObj.mood === 'salty' || memberObj.mood === 'cocky');

                return `
                    <div class="rounded-xl p-2.5 ${isMe ? 'bg-sky-900/75 border border-sky-400/50 ml-4' : (item.isRealPlayer ? 'bg-emerald-950/75 border border-emerald-400/50 mr-4' : 'bg-slate-900/90 border border-white/10 mr-4')}">
                        <div class="flex items-center gap-1.5 mb-0.5">
                            <span class="text-[10px] font-black ${isMe ? 'text-sky-300' : (isLeaderOrCo ? 'text-amber-300' : (isToxic ? 'text-rose-400' : 'text-emerald-300'))}">${item.sender}</span>
                            ${roleLabel ? `<span class="text-[8px] font-black px-1.5 py-0.2 rounded bg-white/10 text-slate-300">${roleLabel}</span>` : ''}
                            ${item.isRealPlayer && !isMe ? `<span class="text-[8px] font-black px-1.5 py-0.2 rounded bg-emerald-500/30 border border-emerald-400/60 text-emerald-200">🟢 SPIELER</span>` : ''}
                        </div>
                        <div class="text-xs text-white leading-snug">${item.text}</div>
                    </div>
                `;
            }

            if (item.kind === 'friendly_battle') {
                const isAccepted = item.status === 'accepted';
                return `
                    <div class="rounded-2xl p-3 bg-gradient-to-r from-sky-900/95 via-blue-900/90 to-indigo-950 border-2 ${isAccepted ? 'border-emerald-400' : 'border-sky-300'} shadow-lg">
                        <div class="flex items-center justify-between gap-2">
                            <div>
                                <div class="text-[10px] font-black text-sky-200 uppercase">⚔️ TESTKAMPF-ANFRAGE</div>
                                <div class="font-clash text-sm text-white">${item.challenger} fordert den Clan heraus!</div>
                                <div class="text-[11px] font-bold ${isAccepted ? 'text-emerald-300' : 'text-amber-300'} mt-0.5">
                                    ${isAccepted ? `✅ Angenommen von ${item.opponentName}! Arena startet...` : '⏳ Wartet auf ein Clan-Mitglied...'}
                                </div>
                            </div>
                            ${isAccepted
                                ? `<span class="px-2.5 py-1.5 rounded-xl bg-emerald-500 font-clash text-xs text-white">STARTET!</span>`
                                : `<button onclick="game.cancelFriendlyBattleRequest('${item.id}')" class="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 border-b-2 border-rose-800 font-clash text-[11px] text-white cursor-pointer">Abbrechen</button>`
                            }
                        </div>
                    </div>
                `;
            }

            if (item.kind === 'request') {
                const card = CARD_DEFS.find(c => c.id === item.cardId) || CARD_DEFS[0];
                const pct = Math.min(100, Math.round((item.donated / item.max) * 100));
                const isMine = item.sender === pName;
                const done = item.donated >= item.max;
                const myProg = this.getCardProg(card.id);
                const canDonate = !isMine && !done && myProg.count > 0;

                return `
                    <div class="rounded-xl p-2.5 bg-gradient-to-r from-amber-950/90 to-slate-900 border border-amber-400/50 flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 flex-1">
                            <div class="w-10 h-10 rounded-xl border rarity-${card.rarity} flex items-center justify-center text-2xl shrink-0">
                                ${card.icon}
                            </div>
                            <div class="flex-1">
                                <div class="text-[10px] font-black text-amber-300">${item.sender} fragt an:</div>
                                <div class="font-clash text-xs text-white">${card.name} (${item.donated}/${item.max})</div>
                                <div class="w-full h-2 bg-slate-950 rounded-full overflow-hidden mt-1 border border-white/15">
                                    <div class="h-full bg-emerald-400 transition-all" style="width: ${pct}%;"></div>
                                </div>
                            </div>
                        </div>
                        ${done
                            ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-900/70 border border-emerald-400/50 font-clash text-[10px] text-emerald-300">VOLL ✓</span>`
                            : (isMine
                                ? `<span class="px-2.5 py-1 rounded-lg bg-slate-800 border border-white/15 font-clash text-[10px] text-sky-300">OFFEN</span>`
                                : `<button onclick="game.donateToClanRequest('${item.id}')" class="px-3 py-1.5 rounded-xl ${canDonate ? 'bg-emerald-500 hover:bg-emerald-400 border-b-2 border-emerald-700 text-white' : 'bg-slate-700 text-slate-400'} font-clash text-[11px] cursor-pointer shrink-0">SPENDEN<br><span class="text-[9px] text-yellow-200">+25 🪙</span></button>`)
                        }
                    </div>
                `;
            }
            return '';
        }).join('');

        list.scrollTop = list.scrollHeight;
    },

    async askGeminiClanAI(eventContext) {
        if (!this.clanName || !this.clanMembers || this.clanMembers.length <= 1) return;
        const typingEl = document.getElementById('clan-typing-indicator');
        const me = this.getMyClanMember();
        const pName = this.playerName || '• NEON •';
        me.name = pName;
        const bots = this.clanMembers.filter(m => !m.isPlayer);

        const rosterDescription = this.clanMembers
            .map(m => `- "${m.name}" (Rang: ${m.role}, Trophäen: ${m.trophies}${m.isPlayer ? ' [DAS IST DER SPIELER]' : ''})`)
            .join('\n');

        const recentHistory = this.clanFeed
            .slice(-8)
            .map(item => {
                if (item.kind === 'chat') return `${item.sender}: ${item.text}`;
                if (item.kind === 'friendly_battle') return `[Testkampf-Anfrage von ${item.challenger}]`;
                const c = CARD_DEFS.find(card => card.id === item.cardId);
                return `[Karten-Anfrage] ${item.sender} sucht ${c ? c.name : item.cardId} (${item.donated}/${item.max})`;
            })
            .join('\n');

        const deckNames = this.selectedDeckIds
            .map(id => CARD_DEFS.find(c => c.id === id)?.name || id)
            .join(', ');

        if (typingEl) typingEl.classList.remove('hidden');

        const deliverConversation = (conv) => {
            if (!this.clanName || !conv || !Array.isArray(conv.replies)) {
                if (typingEl) typingEl.classList.add('hidden');
                return;
            }
            conv.replies.forEach((rep, idx) => {
                setTimeout(() => {
                    if (!this.clanName || !rep.text) return;
                    const matchedBot = bots.find(m => m.name === rep.sender) || bots[Math.floor(Math.random() * bots.length)];
                    this.clanFeed.push({
                        id: 'msg_ai_' + Date.now() + '_' + idx,
                        kind: 'chat',
                        sender: matchedBot.name,
                        senderRole: matchedBot.role,
                        text: rep.text
                    });
                    if (this.clanFeed.length > 45) this.clanFeed.shift();
                    this.renderClanFeed();

                    if (idx === conv.replies.length - 1) {
                        if (typingEl) typingEl.classList.add('hidden');
                        if (conv.shouldKick && this.clanWarnings >= 1 && me.role !== 'Anführer') {
                            const leaderOrCo = bots.find(m => m.role === 'Anführer' || m.role === 'Vize-Anführer') || matchedBot;
                            setTimeout(() => {
                                this.triggerPlayerKickFromClan(leaderOrCo.name, leaderOrCo.role, conv.kickReason || 'Respektloses Verhalten trotz Verwarnung!');
                            }, 800);
                        }
                    }
                }, 650 + idx * 1350);
            });
        };

        const systemInstruction = `Du simulierst echte, frei sprechende Mitspieler im deutschen Clash-Royale-Clan "${this.clanName}" (Temu Royale mit 70 Karten, 3D-Arena, 3025 Turm-HP).
Hier ist die EXAKTE aktuelle Mitgliederliste inklusive Rängen & Stimmungen:
${rosterDescription}
Aktuelles Kampfdeck von ${pName}: ${deckNames}.
Aktuelle Trophäen von ${pName}: ${this.trophies}. Gold: ${this.gold}.
Aktuelle Verwarnungen von ${pName}: ${this.clanWarnings}.

STRENGE REGELN:
- Beantworte JEDE Frage von ${pName} wirklich, direkt, konkret und ehrlich — egal ob es um Clash Royale, Decks, Karten, Mathe, Schule, Essen, Fußball oder Alltag geht!
- VERBOTEN: Keine leeren Quickchat-Floskeln wie „Das sehe ich auch so“, „Jep, sehe ich genauso“, „Gute Frage“ oder „Haha fühle ich komplett“ ohne echte Antwort!
- 1 bis 2 (selten 3) verschiedene Mitglieder aus der Liste antworten locker auf Deutsch, passend zu ihrem Charakter. Sie können sich auch kurz gegenseitig necken oder eine echte Rückfrage stellen.
- Benutze NUR exakte Namen aus der Mitgliederliste als "sender".
- Nur bei schweren Beleidigungen warnPlayer=true setzen; kickPlayer=true nur wenn clanWarnings >= 1 und Spieler kein Anführer ist.`;

        const userPrompt = `Aktuelles Ereignis: ${eventContext}\n\nLetzter Clan-Verlauf:\n${recentHistory}\n\nAntworte jetzt direkt und authentisch als Clan-Mitglieder!`;

        const handleParsedLLMResult = (parsed) => {
            if (!parsed) return false;
            const replies = Array.isArray(parsed) ? parsed : (parsed.replies || []);
            if (!Array.isArray(replies) || replies.length === 0) return false;
            const wasWarned = Boolean(parsed && parsed.warnPlayer);
            const canKickNow = this.clanWarnings >= 1 && me.role !== 'Anführer';
            const shouldKick = Boolean(parsed && parsed.kickPlayer) && canKickNow;
            const kickReason = (parsed && parsed.kickReason) || 'Respektloses Verhalten trotz Verwarnung!';

            if ((wasWarned || (parsed && parsed.kickPlayer)) && !shouldKick && me.role !== 'Anführer') {
                this.clanWarnings++;
            }

            deliverConversation({ replies, shouldKick, kickReason });
            return true;
        };

        // Tier 1: Optional BYOK Gemini 2.5 Flash (if player saved their own API key)
        const apiKey = (() => {
            try { return localStorage.getItem('crown_arena_gemini_key') || ''; } catch (e) { return ''; }
        })();

        if (apiKey) {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
            const payload = {
                contents: [{ parts: [{ text: userPrompt }] }],
                systemInstruction: { parts: [{ text: systemInstruction }] },
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: "OBJECT",
                        properties: {
                            replies: {
                                type: "ARRAY",
                                items: {
                                    type: "OBJECT",
                                    properties: {
                                        sender: { type: "STRING" },
                                        text: { type: "STRING" }
                                    },
                                    required: ["sender", "text"]
                                }
                            },
                            warnPlayer: { type: "BOOLEAN" },
                            kickPlayer: { type: "BOOLEAN" },
                            kickReason: { type: "STRING" }
                        },
                        required: ["replies", "warnPlayer", "kickPlayer"]
                    }
                }
            };

            try {
                const response = await fetch(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (response && response.ok) {
                    const result = await response.json();
                    const rawJson = result?.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (rawJson && handleParsedLLMResult(JSON.parse(rawJson))) {
                        return;
                    }
                }
            } catch (err) {
                // Fall through to free zero-key Live LLM
            }
        }

        // Tier 2: Free Zero-Key Live LLM (works automatically for every player with no API key!)
        try {
            const liveRes = await fetchFreeLiveClanAI({ systemInstruction, userPrompt, bots });
            if (liveRes && handleParsedLLMResult(liveRes)) {
                return;
            }
        } catch (err) {
            // Fall back to upgraded offline Living Clan AI
        }

        // Tier 3: Instant Upgraded Offline Living Clan AI (zero quickchat phrases)
        deliverConversation(generateLivingClanConversation(this, eventContext));
    },

    sendClanChatMessage() {
        if (this.isBeingKicked) return;
        const input = document.getElementById('clan-chat-input');
        const text = input ? input.value.trim() : '';
        if (!text) return;
        input.value = '';

        const me = this.getMyClanMember();
        const pName = this.playerName || '• NEON •';
        this.clanFeed.push({
            id: 'msg_' + Date.now(),
            kind: 'chat',
            sender: pName,
            senderRole: me.role,
            text
        });
        if (this.clanFeed.length > 45) this.clanFeed.shift();
        this.renderClanFeed();
        this.publishCloudClanChatMessage?.(text);

        // Check if the player explicitly challenged or addressed a specific clan member for a 1v1 match!
        const lower = text.toLowerCase();
        const bots = (this.clanMembers || []).filter(m => !m.isPlayer);
        const mentionedMember = bots.find(b => {
            const fullLower = b.name.toLowerCase();
            const firstToken = fullLower.split(/[_\s]/)[0];
            return lower.includes(fullLower) || (firstToken.length >= 3 && lower.includes(firstToken));
        });

        if (mentionedMember && (lower.includes('spiel') || lower.includes('kampf') || lower.includes('1v1') || lower.includes('duell') || lower.includes('gegen') || lower.includes('test'))) {
            this.preferredDuelOpponent = mentionedMember.name;
        }

        this.askGeminiClanAI(`${pName} (Rang: ${me.role}) hat im Clan-Chat geschrieben: "${text}"`);
    },

    openClanRequestModal() {
        const grid = document.getElementById('clan-request-grid');
        grid.innerHTML = CARD_DEFS.map(c => {
            const prog = this.getCardProg(c.id);
            return `
                <div onclick="game.submitClanCardRequest('${c.id}')" class="cursor-pointer rounded-xl border-2 rarity-${c.rarity} p-1.5 flex flex-col items-center relative shadow-md hover:scale-105 active:scale-95 transition">
                    <span class="text-2xl my-0.5">${c.icon}</span>
                    <span class="text-[9px] font-black text-white truncate w-full text-center">${c.name}</span>
                    <span class="text-[8px] font-bold text-amber-300">Lvl ${prog.level}</span>
                </div>
            `;
        }).join('');
        document.getElementById('clan-request-modal').classList.remove('hidden');
    },

    closeClanRequestModal() {
        document.getElementById('clan-request-modal').classList.add('hidden');
    },

    submitClanCardRequest(cardId) {
        const card = CARD_DEFS.find(c => c.id === cardId);
        if (!card) return;
        this.closeClanRequestModal();

        const pName = this.playerName || '• NEON •';
        const reqId = 'my_req_' + Date.now();
        this.clanFeed.push({
            id: reqId,
            kind: 'request',
            sender: pName,
            cardId,
            donated: 0,
            max: 4
        });
        this.renderClanFeed();
        this.showToast(`Anfrage für ${card.name} gestellt – kann etwas dauern! ⏳`);
        this.askGeminiClanAI(`${pName} hat gerade im Clan eine Karten-Anfrage für "${card.name}" (${card.rarity}) gestellt.`);

        // Realistic staggered donations: slower intervals & often stops at 1–3 cards (or 0 for rare/legendary)!
        const maxPossibleDonations = card.rarity === 'legendary'
            ? (Math.random() < 0.35 ? 1 : 0)
            : (card.rarity === 'epic'
                ? Math.floor(Math.random() * 3)
                : (1 + Math.floor(Math.random() * 4))); // 1 to 4 cards realistically

        if (maxPossibleDonations === 0) {
            return;
        }

        let donatedSoFar = 0;
        const bots = (this.clanMembers || []).filter(m => !m.isPlayer);
        const donors = bots.length > 0 ? bots.map(b => b.name) : ['Clan-Mitglied'];

        const scheduleNextDonation = () => {
            if (!this.clanName || donatedSoFar >= maxPossibleDonations) return;
            const waitMs = 6000 + Math.random() * 8000;
            setTimeout(() => {
                if (!this.clanName) return;
                const item = this.clanFeed.find(x => x.id === reqId);
                if (!item || item.donated >= item.max) return;

                item.donated++;
                donatedSoFar++;
                this.getCardProg(cardId).count += 1;
                const donorName = donors[(donatedSoFar - 1) % donors.length];

                this.renderClanFeed();
                this.renderLobbyDeckBuilder();
                this.updateLobbyUI();
                this.showToast(`${donorName} hat dir 1x ${card.name} gespendet! 🃏`);

                if (donatedSoFar < maxPossibleDonations) {
                    scheduleNextDonation();
                }
            }, waitMs);
        };

        scheduleNextDonation();
    },

    donateToClanRequest(reqId) {
        const item = this.clanFeed.find(x => x.id === reqId);
        if (!item || item.donated >= item.max) return;
        const card = CARD_DEFS.find(c => c.id === item.cardId);
        const prog = this.getCardProg(item.cardId);
        if (prog.count <= 0) {
            sfx.playError();
            this.showToast(`Du hast keine doppelten ${card.name}-Karten zum Spenden!`);
            return;
        }
        prog.count -= 1;
        item.donated += 1;
        this.gold += 25;
        this.kingXp += 10;
        const me = this.getMyClanMember();
        const pName = this.playerName || '• NEON •';
        if (me) me.donations = (me.donations || 0) + 1;

        sfx.playDeploy();
        this.showToast(`+25 Gold & +10 EP für deine Spende! 🪙`);
        this.renderClanFeed();
        this.renderLobbyDeckBuilder();
        this.updateLobbyUI();

        if (Math.random() < 0.7) {
            this.askGeminiClanAI(`${pName} (${me.role}) hat gerade 1x "${card.name}" an ${item.sender} gespendet (${item.donated}/${item.max}).`);
        }
    },

    // --- AUTHENTIC CLAN FRIENDLY BATTLE REQUEST IN CHAT ---
    postClanFriendlyBattleRequest(explicitOpponentName = null) {
        if (!this.clanName) return;
        const existingOpen = this.clanFeed.find(x => x.kind === 'friendly_battle' && x.status === 'open');
        if (existingOpen) {
            this.showToast('Deine Testkampf-Anfrage ist bereits im Clan-Chat offen! ⚔️');
            return;
        }

        const bots = (this.clanMembers || []).filter(m => !m.isPlayer);
        if (bots.length === 0) {
            this.showToast('Keine anderen Mitglieder im Clan online!');
            return;
        }

        const pName = this.playerName || '• NEON •';
        const reqId = 'fb_req_' + Date.now();
        this.clanFeed.push({
            id: reqId,
            kind: 'friendly_battle',
            challenger: pName,
            status: 'open',
            opponentName: null
        });
        this.renderClanFeed();
        this.showToast('Testkampf-Anfrage in den Clan-Chat geschickt! ⚔️');

        // Pick the player you previously talked to about a match, or a random clan member!
        const targetName = explicitOpponentName || this.preferredDuelOpponent;
        const chosenOpponent = (targetName && bots.find(b => b.name === targetName))
            || bots[Math.floor(Math.random() * bots.length)];
        this.preferredDuelOpponent = null;

        const acceptDelayMs = 2600 + Math.random() * 2400;
        setTimeout(() => {
            if (!this.clanName) return;
            const reqItem = this.clanFeed.find(x => x.id === reqId);
            if (!reqItem || reqItem.status !== 'open') return;

            reqItem.status = 'accepted';
            reqItem.opponentName = `${chosenOpponent.name} (${chosenOpponent.role})`;
            this.renderClanFeed();
            sfx.playTowerDestroy();
            this.showToast(`${chosenOpponent.name} hat deinen Testkampf angenommen! ⚔️`);

            setTimeout(() => {
                if (!this.clanName) return;
                // Remove completed challenge card from feed before launching arena
                this.clanFeed = this.clanFeed.filter(x => x.id !== reqId);
                this.renderClanFeed();
                this.launchClanFriendlyMatch(reqItem.opponentName);
            }, 1300);
        }, acceptDelayMs);
    },

    cancelFriendlyBattleRequest(reqId) {
        this.clanFeed = this.clanFeed.filter(x => x.id !== reqId);
        this.renderClanFeed();
        this.showToast('Testkampf-Anfrage abgebrochen.');
    },

    async launchClanFriendlyMatch(opponentLabel) {
        await this.launchMatchWithLoading({
            mode: 'clan_friendly',
            enemyName: opponentLabel || 'Clan-Mitglied',
            enemyLevel: Math.max(1, Math.round(this.selectedDeckIds.reduce((s, id) => s + this.getCardProg(id).level, 0) / 8))
        });
    },

    // --- ONLINE 1v1 LOBBY MODAL & REAL-TIME MULTIPLAYER ---
    openMultiplayerModal() {
        if (typeof this.dismissLoadingScreen === 'function') this.dismissLoadingScreen();
        document.getElementById('multiplayer-modal').classList.remove('hidden');
    },

    closeMultiplayerModal() {
        document.getElementById('multiplayer-modal').classList.add('hidden');
    },

    async createOnlineLobby() {
        const code = String(Math.floor(1000 + Math.random() * 9000));
        this.mpState.roomCode = code;
        this.mpState.role = 'host';

        document.getElementById('mp-room-code-display').textContent = code;
        document.getElementById('mp-host-idle').classList.add('hidden');
        document.getElementById('mp-host-waiting').classList.remove('hidden');

        if (typeof this.mpState.onCreateRoom === 'function') {
            await this.mpState.onCreateRoom(code);
            this.showToast(`Online-Lobby ${this.mpState.roomCode || code} erstellt! Teile den Code mit deinem Freund.`);
        } else {
            this.showToast(`Lobby ${code} bereit!`);
        }
    },

    cancelOnlineLobby() {
        if (typeof this.mpState.onLeaveRoom === 'function') {
            this.mpState.onLeaveRoom();
        }
        this.mpState.roomCode = null;
        this.mpState.role = null;
        document.getElementById('mp-host-waiting').classList.add('hidden');
        document.getElementById('mp-host-idle').classList.remove('hidden');
    },

    _copyTextFallback(text) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).catch(() => {
                const temp = document.createElement('textarea');
                temp.value = text;
                document.body.appendChild(temp);
                temp.select();
                document.execCommand('copy');
                document.body.removeChild(temp);
            });
            return;
        }
        const temp = document.createElement('textarea');
        temp.value = text;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
    },

    copyLobbyCode() {
        if (!this.mpState.roomCode) return;
        this._copyTextFallback(this.mpState.roomCode);
        this.showToast(`Lobby-Code ${this.mpState.roomCode} kopiert! 📋`);
    },

    async shareLobbyInvite() {
        if (!this.mpState.roomCode) return;
        const inviteUrl = new URL(window.location.href);
        inviteUrl.searchParams.set('join', this.mpState.roomCode);
        const shareUrl = inviteUrl.toString();
        const shareText = `Komm in mein Temu Royale 1v1! Lobby-Code: ${this.mpState.roomCode}`;

        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'Temu Royale 1v1',
                    text: shareText,
                    url: shareUrl
                });
                return;
            } catch (e) {
                if (e && e.name === 'AbortError') return;
            }
        }
        this._copyTextFallback(shareUrl);
        this.showToast(`Einladungs-Link kopiert! 🔗 (${this.mpState.roomCode})`);
    },

    async joinOnlineLobby() {
        const input = document.getElementById('mp-join-code-input');
        const code = input ? input.value.replace(/\D/g, '').trim() : '';
        if (input) input.value = code;
        if (code.length !== 4) {
            this.showToast('Bitte gib einen 4-stelligen Lobby-Code ein!');
            return;
        }
        if (typeof this.mpState.onJoinRoom === 'function') {
            await this.mpState.onJoinRoom(code);
        } else {
            this.showToast('Online-Dienst wird verbunden...');
        }
    },

    beginOnlineMatch(opponentName, opponentLevel, transport = 'peerjs') {
        this.closeMultiplayerModal();
        document.getElementById('gameover-overlay').classList.add('hidden');
        document.getElementById('mp-host-waiting').classList.add('hidden');
        document.getElementById('mp-host-idle').classList.remove('hidden');

        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn) restartBtn.textContent = 'REVANCHE ANFRAGEN ⚔️';

        // Non-blocking audio unlock so remote match_start never stalls before user tap
        sfx.init().catch(() => {});
        sfx.stopLoadingJingle();
        sfx.stopLobbyMusic();

        document.getElementById('main-lobby').classList.add('hidden');
        document.getElementById('battle-hud-top').classList.remove('hidden');
        document.getElementById('battle-hud-bottom').classList.remove('hidden');
        this.resize();
        this.startMatch({
            mode: 'online_mp',
            enemyName: opponentName || 'Online-Gegner',
            enemyLevel: opponentLevel || 1,
            transport
        });
    },

    receiveRemoteDeploy(cardId, gx, gy, level, isEvolved = false) {
        if (!this.running || this.matchMode !== 'online_mp') return;
        const card = CARD_DEFS.find(c => c.id === cardId);
        if (!card) return;
        // Mirror coordinates horizontally and vertically so opponent's bottom half maps cleanly to our top half!
        const mirroredX = GRID_W - gx;
        const mirroredY = GRID_H - gy;
        this.deployCard('enemy', card, mirroredX, mirroredY, level || 1, Boolean(isEvolved));
    },

    receiveRemoteSync(syncData) {
        if (!this.running || this.matchMode !== 'online_mp' || !syncData) return;

        if (typeof syncData.timeLeft === 'number' && Math.abs(this.timeLeft - syncData.timeLeft) > 0.4) {
            this.timeLeft = syncData.timeLeft;
        }
        if (syncData.overtime && !this.overtime) {
            this.overtime = true;
            document.getElementById('overtime-badge')?.classList.remove('hidden');
            this.spawnFloatingText(GRID_W / 2, GRID_H / 2, 'SUDDEN DEATH!', '#f87171');
        }

        // 180-degree mirrored tower ID mapping: Host's player left == Guest's enemy right, etc.
        const mirrorMap = {
            p_left: 'e_right',
            p_right: 'e_left',
            p_king: 'e_king',
            e_left: 'p_right',
            e_right: 'p_left',
            e_king: 'p_king'
        };

        if (syncData.towers && typeof syncData.towers === 'object') {
            for (const [hostId, state] of Object.entries(syncData.towers)) {
                const guestId = mirrorMap[hostId];
                const tower = this.towers.find(t => t.id === guestId);
                if (!tower || !state) continue;
                tower.hp = Math.max(0, Math.min(tower.maxHp, state.hp));
                tower.active = Boolean(state.active);
                if (state.destroyed && !tower.destroyed) {
                    tower.destroyed = true;
                    tower.hp = 0;
                    sfx.playTowerDestroy();
                    this.effects.push({
                        type: 'explosion',
                        gx: tower.gx,
                        gy: tower.gy,
                        radius: 0.4,
                        maxRadius: 3.0,
                        alpha: 1,
                        color: '#fbbf24'
                    });
                }
            }
        }

        if (typeof syncData.guestCrowns === 'number') this.playerCrowns = syncData.guestCrowns;
        if (typeof syncData.hostCrowns === 'number') this.aiCrowns = syncData.hostCrowns;
        this.updateHUD();
    },

    receiveRemoteMatchEnd(hostWinner, hostCrowns, guestCrowns) {
        if (this.matchMode !== 'online_mp') return;
        if (typeof guestCrowns === 'number') this.playerCrowns = guestCrowns;
        if (typeof hostCrowns === 'number') this.aiCrowns = hostCrowns;
        const guestWinner = hostWinner === 'player' ? 'enemy' : hostWinner === 'enemy' ? 'player' : 'draw';
        this.endMatch(guestWinner, { fromRemote: true });
    },

    requestOnlineRematch() {
        if (!this.mpState.connected) {
            this.showToast('Gegner ist nicht mehr verbunden.');
            return;
        }
        if (this.mpState.rematchMine) return;
        this.mpState.rematchMine = true;
        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn) {
            restartBtn.textContent = this.mpState.rematchOpponent
                ? '⚡ STARTE REVANCHE...'
                : '⏳ WARTE AUF GEGNER...';
        }
        if (typeof this.mpState.onRequestRematch === 'function') {
            this.mpState.onRequestRematch();
        }
    },

    handleRemoteRematchRequest() {
        this.mpState.rematchOpponent = true;
        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn && !this.mpState.rematchMine) {
            restartBtn.textContent = 'REVANCHE ANNEHMEN ⚔️';
        }
        this.showToast(`⚔️ ${this.mpState.opponentName || 'Dein Gegner'} möchte eine Revanche!`);
    },

    handleOpponentDisconnect() {
        const oppName = this.mpState.opponentName || 'Dein Gegner';
        this.mpState.connected = false;
        this.mpState.active = false;
        this.mpState.rematchMine = false;
        this.mpState.rematchOpponent = false;
        this.showToast(`⚠️ ${oppName} hat die Verbindung getrennt.`);

        const restartBtn = document.getElementById('restart-btn');
        if (restartBtn && this.matchMode === 'online_mp') {
            restartBtn.textContent = 'NEUE LOBBY 🌐';
        }

        if (this.running && this.matchMode === 'online_mp') {
            this.endMatch('player', { fromRemote: true, reason: 'disconnect' });
        }
    },
    });
}
