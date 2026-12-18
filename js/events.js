import { sfx } from './audio.js';
import { CARD_DEFS } from './cards.js';
import { renderChestSvg } from './chests.js';

function getIsoWeekInfo(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return { year: d.getUTCFullYear(), week: weekNo };
}

function formatRemaining(ms) {
    const totalSec = Math.max(60, Math.floor(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    if (days > 0) return `${days}T ${hours}Std`;
    if (hours > 0) return `${hours}Std ${mins}Min`;
    return `${mins}Min`;
}

export function getEventPeriodInfo(now = new Date()) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dayKey = `${y}-${m}-${d}`;
    const dayNum = Math.floor(Date.UTC(y, now.getMonth(), now.getDate()) / 86400000);

    const iso = getIsoWeekInfo(now);
    const weekKey = `${iso.year}-W${String(iso.week).padStart(2, '0')}`;
    const weekNum = iso.year * 53 + iso.week;

    const monthKey = `${y}-${m}`;
    const monthNum = y * 12 + now.getMonth();

    const endOfDay = new Date(y, now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const dow = now.getDay() === 0 ? 7 : now.getDay();
    const daysUntilNextMonday = 8 - dow;
    const endOfWeek = new Date(y, now.getMonth(), now.getDate() + daysUntilNextMonday, 0, 0, 0);
    const endOfMonth = new Date(y, now.getMonth() + 1, 1, 0, 0, 0);

    return {
        dayKey,
        weekKey,
        monthKey,
        dayNum,
        weekNum,
        monthNum,
        dailyRemaining: formatRemaining(endOfDay - now),
        weeklyRemaining: formatRemaining(endOfWeek - now),
        specialRemaining: formatRemaining(endOfMonth - now)
    };
}

const DAILY_EVENT_POOL = [
    {
        id: 'daily_3x_elixir',
        title: '3× Elixier-Chaos',
        icon: '⚡',
        ruleBadge: '3× ELIXIER',
        desc: 'Dreifache Elixier-Regeneration vom ersten Moment an — starte pausenlose Mega-Pushes!',
        gradient: 'from-fuchsia-800 via-purple-900 to-indigo-950',
        border: 'border-fuchsia-400',
        accentText: 'text-fuchsia-200',
        rules: { elixirMultiplier: 3, startElixir: 6, ruleBanner: '⚡ 3× ELIXIER-CHAOS!' }
    },
    {
        id: 'daily_sudden_death',
        title: 'Sudden Death Blitz',
        icon: '💀',
        ruleBadge: 'SUDDEN DEATH',
        desc: 'Der allererste zerstörte Turm gewinnt sofort! Mit 2× Elixier von Beginn an.',
        gradient: 'from-rose-800 via-red-900 to-slate-950',
        border: 'border-rose-400',
        accentText: 'text-rose-200',
        rules: { suddenDeath: true, elixirMultiplier: 2, startElixir: 6, ruleBanner: '💀 SUDDEN DEATH • 2× ELIXIER!' }
    },
    {
        id: 'daily_mirror_duel',
        title: 'Spiegel-Duell',
        icon: '🪞',
        ruleBadge: 'SPIEGEL-DECK',
        desc: 'Du und dein Gegner erhaltet exakt dasselbe zufällige 8-Karten-Deck. Reiner Skill entscheidet!',
        gradient: 'from-sky-800 via-blue-900 to-slate-950',
        border: 'border-sky-400',
        accentText: 'text-sky-200',
        rules: { mirrorDeck: true, startElixir: 5, ruleBanner: '🪞 SPIEGEL-DUELL!' }
    },
    {
        id: 'daily_ramp_up',
        title: 'Elixier-Rampe',
        icon: '🚀',
        ruleBadge: '1× → 2× → 3×',
        desc: 'Jede Minute steigt das Tempo: erst 1×, dann 2× und im Finale rasante 3× Elixier!',
        gradient: 'from-amber-700 via-orange-900 to-slate-950',
        border: 'border-amber-400',
        accentText: 'text-amber-200',
        rules: { rampUp: true, startElixir: 5, ruleBanner: '🚀 ELIXIER-RAMPE!' }
    }
];

const WEEKLY_EVENT_POOL = [
    {
        id: 'weekly_7x_elixir',
        title: '7× Elixier-Wahnsinn',
        icon: '🔥',
        ruleBadge: '7× ELIXIER',
        desc: 'Absolutes Elixier-Inferno! Setze ganze Armeen gleichzeitig und erobere epische Wochen-Belohnungen.',
        gradient: 'from-orange-700 via-red-900 to-purple-950',
        border: 'border-amber-300',
        accentText: 'text-amber-200',
        rules: { elixirMultiplier: 7, startElixir: 8, ruleBanner: '🔥 7× ELIXIER-WAHNSINN!' }
    },
    {
        id: 'weekly_3x_sudden_death',
        title: 'Blitz-Sudden-Death Pokal',
        icon: '⚔️',
        ruleBadge: '3× + SUDDEN DEATH',
        desc: '3× Elixier & sofortiges Sudden Death — ein Fehler kostet das Match, ein Push bringt den Sieg!',
        gradient: 'from-violet-800 via-fuchsia-900 to-slate-950',
        border: 'border-pink-400',
        accentText: 'text-pink-200',
        rules: { suddenDeath: true, elixirMultiplier: 3, startElixir: 7, ruleBanner: '⚡ 3× SUDDEN DEATH!' }
    },
    {
        id: 'weekly_mirror_2x',
        title: 'Mega-Spiegel-Turnier',
        icon: '🎭',
        ruleBadge: 'SPIEGEL + 2×',
        desc: 'Identische Zufallsdecks bei konstantem 2× Elixier. Gewinne 5 Matches für die Legendäre Königs-Box!',
        gradient: 'from-cyan-800 via-indigo-900 to-slate-950',
        border: 'border-cyan-300',
        accentText: 'text-cyan-200',
        rules: { mirrorDeck: true, elixirMultiplier: 2, startElixir: 6, ruleBanner: '🎭 SPIEGEL • 2× ELIXIER!' }
    }
];

const SPECIAL_EVENT_POOL = [
    {
        id: 'special_royal_cup',
        title: 'Königlicher Kronen-Cup',
        icon: '👑',
        ruleBadge: 'SAISON-SPEZIAL',
        desc: 'Das große Monats-Event mit 3× Elixier, 8 Start-Elixier und riesigem Saison-Jackpot!',
        gradient: 'from-amber-600 via-yellow-800 to-indigo-950',
        border: 'border-yellow-300',
        accentText: 'text-yellow-100',
        rules: { elixirMultiplier: 3, startElixir: 8, ruleBanner: '👑 KÖNIGLICHER CUP • 3×!' }
    },
    {
        id: 'special_chaos_ramp',
        title: 'Titanen-Rampe Spezial',
        icon: '🏆',
        ruleBadge: 'SAISON-SPEZIAL',
        desc: 'Starte mit 7 Elixier in der beschleunigten Elixier-Rampe und hol dir 6 exklusive Saison-Belohnungen!',
        gradient: 'from-emerald-700 via-teal-900 to-slate-950',
        border: 'border-emerald-300',
        accentText: 'text-emerald-100',
        rules: { rampUp: true, startElixir: 7, ruleBanner: '🏆 TITANEN-RAMPE!' }
    }
];

const DAILY_MILESTONES = [
    { wins: 1, icon: '🪙', label: '+750 Gold', type: 'gold', amount: 750 },
    { wins: 2, icon: '💎', label: '+40 Juwelen', type: 'gems', amount: 40 },
    { wins: 3, icon: '🎁', label: 'Riesen-Truhe', type: 'chest', tier: 'giant', chestName: 'Riesen-Truhe' }
];

const WEEKLY_MILESTONES = [
    { wins: 1, icon: '🪙', label: '+1.200 Gold', type: 'gold', amount: 1200 },
    { wins: 2, icon: '🃏', label: '+80 Karten', type: 'cards', amount: 80 },
    { wins: 3, icon: '💎', label: '+90 Juwelen', type: 'gems', amount: 90 },
    { wins: 4, icon: '🎁', label: 'Blitz-Truhe', type: 'chest', tier: 'lightning', chestName: 'Blitz-Truhe' },
    { wins: 5, icon: '🎁', label: 'Mega-Blitz', type: 'chest', tier: 'mega_lightning', chestName: 'Mega-Blitz-Truhe' }
];

const SPECIAL_MILESTONES = [
    { wins: 1, icon: '🪙', label: '+1.500 Gold', type: 'gold', amount: 1500 },
    { wins: 2, icon: '💎', label: '+75 Juwelen', type: 'gems', amount: 75 },
    { wins: 3, icon: '🃏', label: '+150 Karten', type: 'cards', amount: 150 },
    { wins: 4, icon: '🎁', label: 'Epische Truhe', type: 'chest', tier: 'epic', chestName: 'Epische Truhe' },
    { wins: 5, icon: '💰', label: '+3.500🪙 +150💎', type: 'gold_gems', gold: 3500, gems: 150 },
    { wins: 6, icon: '👑', label: 'Königs-Truhe', type: 'chest', tier: 'legendary_king', chestName: 'Legendäre Königs-Truhe' }
];

export function attachEventsMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        ensureEventState() {
            const p = getEventPeriodInfo();
            if (!this.eventState || typeof this.eventState !== 'object') {
                this.eventState = {};
            }
            if (!this.eventState.progress || typeof this.eventState.progress !== 'object') {
                this.eventState.progress = {};
            }
            if (!this.eventState.dailyQuests || this.eventState.dailyQuests.dayKey !== p.dayKey) {
                this.eventState.dailyQuests = {
                    dayKey: p.dayKey,
                    matchesPlayed: 0,
                    crownsEarned: 0,
                    eventWins: 0,
                    claimed: []
                };
            }
            if (!Array.isArray(this.eventState.dailyQuests.claimed)) {
                this.eventState.dailyQuests.claimed = [];
            }
            return this.eventState;
        },

        getEventProgressEntry(periodId) {
            const st = this.ensureEventState();
            if (!st.progress[periodId]) {
                st.progress[periodId] = { wins: 0, played: 0, claimedWins: [] };
            }
            if (!Array.isArray(st.progress[periodId].claimedWins)) {
                st.progress[periodId].claimedWins = [];
            }
            return st.progress[periodId];
        },

        getActiveEvents() {
            const p = getEventPeriodInfo();
            this.ensureEventState();

            const dailyBase = DAILY_EVENT_POOL[Math.abs(p.dayNum) % DAILY_EVENT_POOL.length];
            const weeklyBase = WEEKLY_EVENT_POOL[Math.abs(p.weekNum) % WEEKLY_EVENT_POOL.length];
            const specialBase = SPECIAL_EVENT_POOL[Math.abs(p.monthNum) % SPECIAL_EVENT_POOL.length];

            const build = (slot, slotLabel, remaining, base, periodKey, milestones) => {
                const periodId = `${slot}:${periodKey}`;
                const prog = this.getEventProgressEntry(periodId);
                return {
                    slot,
                    slotLabel,
                    remaining,
                    periodId,
                    ...base,
                    milestones,
                    wins: prog.wins,
                    played: prog.played,
                    claimedWins: prog.claimedWins,
                    maxWins: milestones[milestones.length - 1].wins
                };
            };

            return [
                build('daily', 'TÄGLICHES EVENT', p.dailyRemaining, dailyBase, p.dayKey, DAILY_MILESTONES),
                build('weekly', 'WÖCHENTLICHE CHALLENGE', p.weeklyRemaining, weeklyBase, p.weekKey, WEEKLY_MILESTONES),
                build('special', 'SAISON-SPEZIAL-EVENT', p.specialRemaining, specialBase, p.monthKey, SPECIAL_MILESTONES)
            ];
        },

        getDailyQuests() {
            const dq = this.ensureEventState().dailyQuests;
            return [
                {
                    id: 'play_1',
                    icon: '⚔️',
                    title: 'Spiele 1 Kampf',
                    progress: Math.min(1, dq.matchesPlayed || 0),
                    target: 1,
                    rewardLabel: '+450 🪙',
                    reward: { type: 'gold', amount: 450 },
                    claimed: dq.claimed.includes('play_1')
                },
                {
                    id: 'crowns_3',
                    icon: '👑',
                    title: 'Sammle 3 Kronen',
                    progress: Math.min(3, dq.crownsEarned || 0),
                    target: 3,
                    rewardLabel: '+750 🪙 & +25 💎',
                    reward: { type: 'gold_gems', gold: 750, gems: 25 },
                    claimed: dq.claimed.includes('crowns_3')
                },
                {
                    id: 'event_win_1',
                    icon: '🎯',
                    title: 'Gewinne 1 Event-Kampf',
                    progress: Math.min(1, dq.eventWins || 0),
                    target: 1,
                    rewardLabel: 'Gold-Truhe',
                    reward: { type: 'chest', tier: 'gold_lucky', chestName: 'Gold-Truhe' },
                    claimed: dq.claimed.includes('event_win_1')
                }
            ];
        },

        getUnclaimedEventsCount() {
            let count = 0;
            for (const q of this.getDailyQuests()) {
                if (q.progress >= q.target && !q.claimed) count += 1;
            }
            for (const ev of this.getActiveEvents()) {
                for (const ms of ev.milestones) {
                    if (ev.wins >= ms.wins && !ev.claimedWins.includes(ms.wins)) count += 1;
                }
            }
            return count;
        },

        recordMatchForEvents({ winner, mode, playerCrowns, eventConfig }) {
            const st = this.ensureEventState();
            const dq = st.dailyQuests;
            dq.matchesPlayed = (dq.matchesPlayed || 0) + 1;
            dq.crownsEarned = (dq.crownsEarned || 0) + Math.max(0, playerCrowns || 0);

            let eventSummary = null;
            if (mode === 'event' && eventConfig && eventConfig.periodId) {
                const prog = this.getEventProgressEntry(eventConfig.periodId);
                prog.played += 1;
                if (winner === 'player') {
                    prog.wins += 1;
                    dq.eventWins = (dq.eventWins || 0) + 1;
                    const maxWins = eventConfig.maxWins || 3;
                    const newlyReady = (eventConfig.milestones || []).some(
                        m => m.wins === prog.wins && !prog.claimedWins.includes(m.wins)
                    );
                    eventSummary = {
                        wins: prog.wins,
                        maxWins,
                        newlyReady
                    };
                }
            }
            this.renderEventsTab();
            return eventSummary;
        },

        grantEventReward(reward) {
            if (!reward) return;
            if (reward.type === 'gold') {
                this.gold += reward.amount;
                this.kingXp += 12;
                sfx.playTowerDestroy();
                this.showToast(`+${reward.amount.toLocaleString('de-DE')} Gold erhalten! 🪙`);
            } else if (reward.type === 'gems') {
                this.gems += reward.amount;
                this.kingXp += 15;
                sfx.playTowerDestroy();
                this.showToast(`+${reward.amount} Juwelen erhalten! 💎`);
            } else if (reward.type === 'gold_gems') {
                this.gold += reward.gold;
                this.gems += reward.gems;
                this.kingXp += 15;
                sfx.playTowerDestroy();
                this.showToast(`+${reward.gold} Gold & +${reward.gems} Juwelen erhalten! 🎉`);
            } else if (reward.type === 'cards') {
                const card = CARD_DEFS[Math.floor(Math.random() * CARD_DEFS.length)];
                this.getCardProg(card.id).count += reward.amount;
                this.kingXp += 18;
                sfx.playTowerDestroy();
                this.showToast(`+${reward.amount}x ${card.name} erhalten! ${card.icon}`);
                this.renderLobbyDeckBuilder();
            } else if (reward.type === 'chest') {
                this.kingXp += 20;
                this.triggerChestModal({
                    name: reward.chestName || 'Event-Lucky-Box',
                    icon: reward.tier === 'legendary_king' ? '👑' : (reward.tier === 'magic' ? '🔮' : '✨'),
                    tier: reward.tier || 'lucky'
                });
            }
        },

        claimDailyQuest(questId) {
            const dq = this.ensureEventState().dailyQuests;
            const quest = this.getDailyQuests().find(q => q.id === questId);
            if (!quest || quest.claimed || quest.progress < quest.target) {
                sfx.playError();
                return false;
            }
            dq.claimed.push(questId);
            this.grantEventReward(quest.reward);
            this.renderEventsTab();
            this.updateLobbyUI();
            return true;
        },

        claimEventMilestone(eventSlot, winsRequired) {
            const ev = this.getActiveEvents().find(e => e.slot === eventSlot);
            if (!ev) return false;
            const ms = ev.milestones.find(m => m.wins === winsRequired);
            if (!ms) return false;
            const prog = this.getEventProgressEntry(ev.periodId);
            if (prog.wins < winsRequired || prog.claimedWins.includes(winsRequired)) {
                sfx.playError();
                return false;
            }
            prog.claimedWins.push(winsRequired);
            this.grantEventReward(ms);
            this.renderEventsTab();
            this.updateLobbyUI();
            return true;
        },

        async startEventMatch(eventSlot) {
            const ev = this.getActiveEvents().find(e => e.slot === eventSlot);
            if (!ev) return;
            if (!(ev.rules && ev.rules.mirrorDeck) && typeof this.ensureCompleteDeckOrWarn === 'function' && !this.ensureCompleteDeckOrWarn()) {
                return;
            }

            sfx.unlockAudioSync();
            await sfx.init();
            sfx.stopLoadingJingle();
            sfx.stopLobbyMusic();

            document.getElementById('main-lobby').classList.add('hidden');
            document.getElementById('battle-hud-top').classList.remove('hidden');
            document.getElementById('battle-hud-bottom').classList.remove('hidden');
            this.resize();

            const eventConfig = {
                slot: ev.slot,
                slotLabel: ev.slotLabel,
                id: ev.id,
                periodId: ev.periodId,
                title: ev.title,
                icon: ev.icon,
                ruleBadge: ev.ruleBadge,
                maxWins: ev.maxWins,
                milestones: ev.milestones,
                ...ev.rules
            };

            const enemyNames = {
                daily: 'Event-Herausforderer',
                weekly: 'Wochen-Champion',
                special: 'Saison-König'
            };

            await this.launchMatchWithLoading({
                mode: 'event',
                enemyName: enemyNames[ev.slot] || 'Event-Meister',
                eventConfig
            });
        },

        renderEventsTab() {
            const container = document.getElementById('events-dynamic-content');
            if (!container) return;

            const quests = this.getDailyQuests();
            const events = this.getActiveEvents();
            const p = getEventPeriodInfo();

            const questsHtml = quests.map(q => {
                const ready = q.progress >= q.target && !q.claimed;
                const pct = Math.round((q.progress / q.target) * 100);
                const questVisual = q.reward && q.reward.type === 'chest'
                    ? renderChestSvg(q.reward.tier, 'w-7 h-7')
                    : q.icon;
                return `
                    <div class="rounded-xl bg-slate-900/85 border ${ready ? 'border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.28)]' : 'border-white/10'} p-2.5 flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0 flex-1">
                            <div class="w-9 h-9 rounded-xl bg-slate-800 border border-white/15 flex items-center justify-center text-lg shrink-0">${questVisual}</div>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center justify-between gap-1">
                                    <span class="font-clash text-xs text-white truncate">${q.title}</span>
                                    <span class="text-[10px] font-black text-amber-300 shrink-0">${q.rewardLabel}</span>
                                </div>
                                <div class="w-full h-2 bg-slate-950 rounded-full overflow-hidden mt-1 border border-white/10">
                                    <div class="h-full ${q.claimed ? 'bg-slate-500' : 'bg-gradient-to-r from-emerald-400 to-sky-400'} transition-all" style="width:${pct}%"></div>
                                </div>
                                <div class="text-[9px] font-bold text-slate-400 mt-0.5">${q.progress} / ${q.target}</div>
                            </div>
                        </div>
                        ${q.claimed
                            ? `<span class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-400 font-clash text-[10px] shrink-0">✓ FERTIG</span>`
                            : ready
                                ? `<button onclick="game.claimDailyQuest('${q.id}')" class="px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-emerald-400 to-green-600 border-b-2 border-green-800 font-clash text-[10px] text-white cursor-pointer shrink-0 animate-pulse">ABHOLEN 🎁</button>`
                                : `<span class="px-2 py-1 rounded-lg bg-slate-800/80 text-slate-300 font-bold text-[10px] shrink-0">${q.progress}/${q.target}</span>`
                        }
                    </div>
                `;
            }).join('');

            const eventsHtml = events.map(ev => {
                const winPct = Math.min(100, Math.round((ev.wins / ev.maxWins) * 100));
                const milestonesHtml = ev.milestones.map(ms => {
                    const claimed = ev.claimedWins.includes(ms.wins);
                    const claimable = ev.wins >= ms.wins && !claimed;
                    const cls = claimed
                        ? 'bg-slate-900/70 border-slate-600 opacity-60'
                        : claimable
                            ? 'bg-emerald-600/40 border-emerald-300 animate-pulse cursor-pointer hover:bg-emerald-500/50'
                            : 'bg-slate-950/65 border-white/15';
                    const action = claimable ? `onclick="game.claimEventMilestone('${ev.slot}', ${ms.wins})"` : '';
                    const msVisual = ms.type === 'chest'
                        ? renderChestSvg(ms.tier, 'w-7 h-7')
                        : `<span class="text-lg leading-tight">${ms.icon}</span>`;
                    return `
                        <div ${action} class="rounded-xl border ${cls} p-1.5 flex flex-col items-center justify-between text-center min-w-[66px] flex-1">
                            <span class="text-[9px] font-clash ${claimable ? 'text-emerald-200' : 'text-slate-300'}">${ms.wins} ${ms.wins === 1 ? 'Sieg' : 'Siege'}</span>
                            <div class="my-0.5 flex items-center justify-center">${msVisual}</div>
                            <span class="text-[8px] font-black text-white leading-tight">${claimed ? '✓ Geholt' : (claimable ? 'ABHOLEN!' : ms.label)}</span>
                        </div>
                    `;
                }).join('');

                return `
                    <div class="bg-gradient-to-br ${ev.gradient} border-2 ${ev.border} rounded-2xl p-3.5 shadow-xl">
                        <div class="flex items-start justify-between gap-2 mb-1.5">
                            <div class="flex items-center gap-2 min-w-0">
                                <div class="w-11 h-11 rounded-2xl bg-black/35 border-2 border-white/25 flex items-center justify-center text-2xl shrink-0 shadow">${ev.icon}</div>
                                <div class="min-w-0">
                                    <div class="text-[9px] font-black tracking-wider uppercase ${ev.accentText}">${ev.slotLabel} • ⏱️ ${ev.remaining}</div>
                                    <div class="font-clash text-base text-white leading-tight truncate">${ev.title}</div>
                                </div>
                            </div>
                            <span class="bg-black/45 border border-white/25 text-amber-200 font-clash text-[10px] px-2 py-0.5 rounded-full shrink-0">${ev.ruleBadge}</span>
                        </div>

                        <p class="text-[11px] text-slate-100/90 leading-snug mb-2.5">${ev.desc}</p>

                        <!-- Progress Bar -->
                        <div class="mb-2">
                            <div class="flex items-center justify-between text-[10px] font-black mb-1">
                                <span class="text-white/90">Event-Fortschritt</span>
                                <span class="text-amber-300">🏆 ${ev.wins} / ${ev.maxWins} Siege</span>
                            </div>
                            <div class="w-full h-2.5 bg-black/50 rounded-full overflow-hidden border border-white/15">
                                <div class="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all" style="width:${winPct}%"></div>
                            </div>
                        </div>

                        <!-- Special Rewards Track -->
                        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2.5">
                            ${milestonesHtml}
                        </div>

                        <button onclick="game.startEventMatch('${ev.slot}')" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 hover:from-amber-200 hover:to-orange-400 border-b-4 border-orange-700 font-clash text-sm text-amber-950 cursor-pointer active:translate-y-0.5 shadow" style="text-shadow:none;">
                            EVENT SPIELEN ${ev.icon}
                        </button>
                    </div>
                `;
            }).join('');

            container.innerHTML = `
                <!-- Daily Quests Section -->
                <div class="bg-slate-900/75 border border-sky-400/40 rounded-2xl p-3 mb-3 shadow-lg">
                    <div class="flex items-center justify-between mb-2">
                        <div class="font-clash text-sm text-sky-300">📋 TAGESAUFGABEN</div>
                        <span class="text-[10px] font-bold text-slate-300">⏱️ Reset in ${p.dailyRemaining}</span>
                    </div>
                    <div class="flex flex-col gap-1.5">
                        ${questsHtml}
                    </div>
                </div>

                <!-- Daily / Weekly / Special Rotating Events -->
                <div class="flex flex-col gap-3 mb-3">
                    ${eventsHtml}
                </div>
            `;
        }
    });
}
