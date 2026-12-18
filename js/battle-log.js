import { sfx } from './audio.js';
import { CARD_DEFS } from './cards.js';

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatRelativeTimeDe(ts) {
    const diffSec = Math.max(0, Math.floor((Date.now() - (ts || Date.now())) / 1000));
    if (diffSec < 45) return 'Gerade eben';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `vor ${mins} Min.`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `vor ${hours} Std.`;
    const days = Math.floor(hours / 24);
    return `vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}`;
}

function formatDuration(sec) {
    const s = Math.max(1, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
}

export function attachBattleLogMethods(ClashGame) {
    Object.assign(ClashGame.prototype, {
        ensureBattleLog() {
            if (!Array.isArray(this.battleLog)) {
                this.battleLog = [];
            }
            if (!this.battleLogFilter) {
                this.battleLogFilter = 'all';
            }
            return this.battleLog;
        },

        recordBattleLogEntry(entry) {
            const log = this.ensureBattleLog();
            const normalized = {
                id: entry.id || `bl_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
                timestamp: entry.timestamp || Date.now(),
                result: entry.result || 'draw',
                mode: entry.mode || 'solo',
                modeLabel: entry.modeLabel || '1v1 Arena',
                eventSlot: entry.eventSlot || null,
                playerName: entry.playerName || this.playerName || '• NEON •',
                playerCrowns: Number(entry.playerCrowns) || 0,
                playerDeckIds: Array.isArray(entry.playerDeckIds) ? entry.playerDeckIds.slice(0, 8) : this.selectedDeckIds.slice(0, 8),
                enemyName: entry.enemyName || 'Trainer Max',
                enemyLevel: Number(entry.enemyLevel) || 1,
                enemyCrowns: Number(entry.enemyCrowns) || 0,
                enemyDeckIds: Array.isArray(entry.enemyDeckIds) ? entry.enemyDeckIds.slice(0, 8) : [],
                trophyDelta: Number(entry.trophyDelta) || 0,
                durationSec: Number(entry.durationSec) || 0
            };
            log.unshift(normalized);
            if (log.length > 30) {
                log.length = 30;
            }
            return normalized;
        },

        getBattleLogStats() {
            const log = this.ensureBattleLog();
            let wins = 0;
            let losses = 0;
            let draws = 0;
            let totalCrowns = 0;
            for (const entry of log) {
                if (entry.result === 'win') wins += 1;
                else if (entry.result === 'loss') losses += 1;
                else draws += 1;
                totalCrowns += Number(entry.playerCrowns) || 0;
            }
            let streak = 0;
            for (const entry of log) {
                if (entry.result === 'win') streak += 1;
                else break;
            }
            const total = log.length;
            const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
            return { total, wins, losses, draws, winRate, streak, totalCrowns };
        },

        openBattleLogModal() {
            this.ensureBattleLog();
            this.renderBattleLogModal();
            const modal = document.getElementById('battle-log-modal');
            if (modal) modal.classList.remove('hidden');
        },

        closeBattleLogModal() {
            const modal = document.getElementById('battle-log-modal');
            if (modal) modal.classList.add('hidden');
        },

        setBattleLogFilter(filter) {
            this.battleLogFilter = filter || 'all';
            this.renderBattleLogModal();
        },

        copyBattleLogDeck(entryId) {
            const log = this.ensureBattleLog();
            const entry = log.find(e => e.id === entryId);
            if (!entry || !Array.isArray(entry.enemyDeckIds) || entry.enemyDeckIds.length !== 8) {
                sfx.playError();
                this.showToast('Gegner-Deck nicht vollständig verfügbar.');
                return false;
            }
            const valid = entry.enemyDeckIds.filter(id => CARD_DEFS.some(c => c.id === id));
            if (valid.length !== 8) {
                sfx.playError();
                return false;
            }
            this.selectedDeckIds = [...valid];
            this.renderLobbyDeckBuilder();
            this.updateLobbyUI();
            sfx.playTowerDestroy();
            this.showToast(`Deck von ${entry.enemyName} kopiert! 📋`);
            return true;
        },

        async rematchFromBattleLog(entryId) {
            const log = this.ensureBattleLog();
            const entry = log.find(e => e.id === entryId);
            if (!entry) return;
            this.closeBattleLogModal();

            if (entry.mode === 'event' && entry.eventSlot && typeof this.startEventMatch === 'function') {
                await this.startEventMatch(entry.eventSlot);
                return;
            }
            if (entry.mode === 'online_mp') {
                this.openMultiplayerModal();
                return;
            }

            await this.launchMatchWithLoading({
                mode: entry.mode === 'clan_friendly' ? 'clan_friendly' : 'solo',
                enemyName: entry.enemyName,
                enemyLevel: entry.enemyLevel,
                enemyDeckIds: entry.enemyDeckIds && entry.enemyDeckIds.length === 8 ? entry.enemyDeckIds : undefined
            });
        },

        renderBattleLogModal() {
            const log = this.ensureBattleLog();
            const stats = this.getBattleLogStats();

            const statsEl = document.getElementById('battle-log-stats');
            if (statsEl) {
                statsEl.innerHTML = `
                    <div class="bg-slate-950/75 border border-white/10 rounded-xl p-1.5 text-center">
                        <div class="font-clash text-sm text-white">${stats.total}</div>
                        <div class="text-[9px] font-bold text-slate-400">Kämpfe</div>
                    </div>
                    <div class="bg-slate-950/75 border border-emerald-400/30 rounded-xl p-1.5 text-center">
                        <div class="font-clash text-sm text-emerald-300">${stats.wins}S / ${stats.losses}N</div>
                        <div class="text-[9px] font-bold text-slate-400">${stats.winRate}% Siege</div>
                    </div>
                    <div class="bg-slate-950/75 border border-amber-400/30 rounded-xl p-1.5 text-center">
                        <div class="font-clash text-sm text-amber-300">🔥 ${stats.streak}</div>
                        <div class="text-[9px] font-bold text-slate-400">Serie</div>
                    </div>
                    <div class="bg-slate-950/75 border border-sky-400/30 rounded-xl p-1.5 text-center">
                        <div class="font-clash text-sm text-sky-300">👑 ${stats.totalCrowns}</div>
                        <div class="text-[9px] font-bold text-slate-400">Kronen</div>
                    </div>
                `;
            }

            const filters = ['all', 'win', 'loss', 'event', 'online_mp'];
            for (const f of filters) {
                const btn = document.getElementById(`bl-filter-${f}`);
                if (!btn) continue;
                const active = this.battleLogFilter === f;
                btn.className = active
                    ? 'px-2.5 py-1 rounded-full bg-amber-400 text-amber-950 font-clash text-[10px] border border-yellow-200 cursor-pointer shrink-0'
                    : 'px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 font-bold text-[10px] border border-white/10 cursor-pointer shrink-0';
            }

            const listEl = document.getElementById('battle-log-list');
            if (!listEl) return;

            const filtered = log.filter(entry => {
                if (this.battleLogFilter === 'win') return entry.result === 'win';
                if (this.battleLogFilter === 'loss') return entry.result === 'loss';
                if (this.battleLogFilter === 'event') return entry.mode === 'event';
                if (this.battleLogFilter === 'online_mp') return entry.mode === 'online_mp';
                return true;
            });

            if (filtered.length === 0) {
                listEl.innerHTML = `
                    <div class="rounded-2xl bg-slate-900/75 border border-white/10 p-6 text-center mt-4">
                        <div class="text-4xl mb-2">📜</div>
                        <div class="font-clash text-base text-white mb-1">${log.length === 0 ? 'Noch keine Kämpfe aufgezeichnet' : 'Keine Kämpfe in diesem Filter'}</div>
                        <p class="text-xs text-slate-400">${log.length === 0 ? 'Spiele dein erstes Arena-Match oder Event — alle Ergebnisse & Decks erscheinen automatisch hier!' : 'Wähle oben einen anderen Filter aus.'}</p>
                    </div>
                `;
                return;
            }

            const renderMiniDeck = (deckIds) => {
                if (!Array.isArray(deckIds) || deckIds.length === 0) {
                    return `<div class="text-[10px] text-slate-500 italic">Deck nicht aufgezeichnet</div>`;
                }
                return `
                    <div class="grid grid-cols-8 gap-1">
                        ${deckIds.map(id => {
                            const c = CARD_DEFS.find(card => card.id === id);
                            if (!c) return `<div class="h-8 rounded-md bg-slate-800 border border-white/10"></div>`;
                            return `
                                <div title="${escapeHtml(c.name)} (${c.cost} Elixier)" class="h-8 rounded-md border rarity-${c.rarity} flex flex-col items-center justify-center relative bg-slate-900/80">
                                    <span class="text-sm leading-none">${c.icon}</span>
                                    <span class="text-[7px] font-black text-fuchsia-200 leading-none mt-0.5">${c.cost}</span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
            };

            listEl.innerHTML = filtered.map(entry => {
                const isWin = entry.result === 'win';
                const isLoss = entry.result === 'loss';
                const borderCls = isWin ? 'border-emerald-400/70' : (isLoss ? 'border-rose-500/70' : 'border-sky-400/70');
                const headerBg = isWin
                    ? 'from-emerald-700/80 to-emerald-950/90'
                    : (isLoss ? 'from-rose-800/80 to-rose-950/90' : 'from-sky-700/80 to-slate-900/90');
                const resultBadge = isWin ? '🏆 SIEG' : (isLoss ? '💀 NIEDERLAGE' : '⚔️ UNENTSCHIEDEN');
                const trophyBadge = entry.trophyDelta !== 0
                    ? `<span class="px-1.5 py-0.5 rounded-full text-[9px] font-clash ${entry.trophyDelta > 0 ? 'bg-amber-400 text-amber-950' : 'bg-rose-950 text-rose-200 border border-rose-400/40'}">${entry.trophyDelta > 0 ? '+' : ''}${entry.trophyDelta} 🏆</span>`
                    : '';

                const canCopyDeck = Array.isArray(entry.enemyDeckIds) && entry.enemyDeckIds.length === 8;

                return `
                    <div class="rounded-2xl bg-slate-900/90 border-2 ${borderCls} overflow-hidden shadow-lg">
                        <div class="bg-gradient-to-r ${headerBg} px-3 py-1.5 flex items-center justify-between gap-2 border-b border-white/10">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="font-clash text-xs text-white shrink-0">${resultBadge}</span>
                                <span class="text-[10px] font-black text-white/85 bg-black/35 px-2 py-0.5 rounded-full truncate">${escapeHtml(entry.modeLabel)}</span>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                ${trophyBadge}
                                <span class="text-[9px] font-bold text-slate-200/80">${formatRelativeTimeDe(entry.timestamp)}</span>
                            </div>
                        </div>

                        <div class="p-2.5 flex flex-col gap-2">
                            <!-- Score Row -->
                            <div class="flex items-center justify-between bg-slate-950/70 rounded-xl px-2.5 py-1.5 border border-white/10">
                                <div class="min-w-0 flex-1">
                                    <div class="font-clash text-xs text-sky-300 truncate">${escapeHtml(entry.playerName)}</div>
                                    <div class="text-[9px] text-slate-400 font-bold">Du</div>
                                </div>
                                <div class="px-3 text-center shrink-0">
                                    <div class="font-clash text-lg text-amber-300 leading-none">
                                        <span>${entry.playerCrowns}</span>
                                        <span class="text-slate-500 mx-1">–</span>
                                        <span>${entry.enemyCrowns}</span>
                                    </div>
                                    <div class="text-[8px] font-bold text-slate-400 mt-0.5">⏱️ ${formatDuration(entry.durationSec)}</div>
                                </div>
                                <div class="min-w-0 flex-1 text-right">
                                    <div class="font-clash text-xs text-rose-300 truncate">${escapeHtml(entry.enemyName)}</div>
                                    <div class="text-[9px] text-slate-400 font-bold">Lvl ${entry.enemyLevel}</div>
                                </div>
                            </div>

                            <!-- Decks -->
                            <div>
                                <div class="text-[9px] font-black text-sky-300 uppercase mb-1">Dein Deck</div>
                                ${renderMiniDeck(entry.playerDeckIds)}
                            </div>
                            <div>
                                <div class="text-[9px] font-black text-rose-300 uppercase mb-1">Gegner-Deck (${escapeHtml(entry.enemyName)})</div>
                                ${renderMiniDeck(entry.enemyDeckIds)}
                            </div>

                            <!-- Actions -->
                            <div class="flex gap-1.5 pt-0.5">
                                ${canCopyDeck ? `
                                    <button onclick="game.copyBattleLogDeck('${entry.id}')" class="flex-1 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 border-b-2 border-sky-800 font-clash text-[10px] text-white cursor-pointer">
                                        📋 Gegner-Deck kopieren
                                    </button>
                                ` : ''}
                                <button onclick="game.rematchFromBattleLog('${entry.id}')" class="flex-1 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-2 border-amber-600 font-clash text-[10px] text-amber-950 cursor-pointer" style="text-shadow:none;">
                                    ⚔️ Revanche
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }
    });
}
