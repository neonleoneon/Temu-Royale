import { ClashGame } from './game-core.js';
import { attachClanMethods } from './clan.js';
import { attachLeaderboardMethods } from './leaderboard.js';
import { attachFriendMethods } from './friends.js';
import { attachCloudSyncMethods } from './cloud-sync.js';
import { attachEventsMethods } from './events.js';
import { attachBattleLogMethods } from './battle-log.js';
import { attachEmoteMethods } from './emotes.js';
import { attachFeedbackMethods } from './feedback.js';
import { attachPlayerChatMethods } from './chat.js';
import { attachSettingsMethods } from './settings.js';
import { attachKingsJourneyMethods } from './kings-journey.js';
import { attachProgressionMethods } from './progression.js';
import { attachBattleMethods } from './battle.js';
import { attachBotAIMethods } from './bot-ai.js';
import { attachRendererMethods } from './renderer.js';
import { setupCloudAndMultiplayer } from './persistence.js';

attachClanMethods(ClashGame);
attachLeaderboardMethods(ClashGame);
attachFriendMethods(ClashGame);
attachCloudSyncMethods(ClashGame);
attachEventsMethods(ClashGame);
attachBattleLogMethods(ClashGame);
attachEmoteMethods(ClashGame);
attachFeedbackMethods(ClashGame);
attachPlayerChatMethods(ClashGame);
attachSettingsMethods(ClashGame);
attachKingsJourneyMethods(ClashGame);
attachProgressionMethods(ClashGame);
attachBattleMethods(ClashGame);
attachBotAIMethods(ClashGame);
attachRendererMethods(ClashGame);

try {
    setupCloudAndMultiplayer();
} catch (err) {
    console.error('Init fallback:', err);
    if (!window.game) {
        window.game = new ClashGame();
    }
}

if (window.game && typeof window.game.initSettings === 'function') {
    window.game.initSettings();
}
if (window.game && typeof window.game.checkIncomingFriendInviteFromUrl === 'function') {
    window.game.checkIncomingFriendInviteFromUrl();
}
if (window.game && typeof window.game.initCloudSync === 'function') {
    window.game.initCloudSync();
}
