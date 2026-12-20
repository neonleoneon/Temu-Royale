// --- PER-CARD BESPOKE SPAWN SFX, FORMANT VOCALIZATIONS & VOICE LINES (ALL 60 CARDS + TOKENS) ---

// Helper to schedule tiny delayed sound cues cleanly without overlapping errors
function cue(ms, fn) {
    if (ms <= 0) {
        try { fn(); } catch (e) {}
        return;
    }
    setTimeout(() => {
        try { fn(); } catch (e) {}
    }, ms);
}

// Helper for legendary shimmer intro sting
function playLegendarySting(sfx, root = 'D6', fifth = 'A6', high = 'D7') {
    sfx.playChime([root, fifth], '16n', -14);
    cue(70, () => sfx.playChime(high, '8n', -15));
}

export const CARD_AUDIO_PROFILES = {
    // ================= BUILDINGS (6) =================
    cannon: {
        attackStyle: 'cannon',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playTimpani('G2', '16n', -9);
            sfx.playMetal('C3', '32n', -15);
            cue(95, () => {
                sfx.playTimpani('D2', '8n', -8);
                sfx.playMetal('G2', '16n', -14);
            });
        }
    },
    tesla: {
        attackStyle: 'lightning',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playMetal('E3', '32n', -16);
            cue(65, () => sfx.playZapTone(['E5', 'B5'], '32n', -13));
            cue(150, () => sfx.playZapTone(['G#5', 'E6'], '16n', -14));
        }
    },
    infernotower: {
        attackStyle: 'fireorb',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playTimpani('E2', '8n', -8);
            sfx.playWhoosh('8n', 900, -11);
            cue(110, () => {
                sfx.playBrass(['E3', 'B3'], '8n', -14);
                sfx.playWhoosh('4n', 1600, -13);
            });
        }
    },
    goblincage: {
        attackStyle: 'club',
        voiceLine: 'Lass mich raus!',
        voicePitch: 0.9,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playMetal('A3', '16n', -10);
            cue(55, () => sfx.playMetal('E3', '16n', -11));
            cue(120, () => {
                sfx.playTimpani('F2', '16n', -10);
                sfx.playFormantGrunt({ f0: 155, f1: 580, f2: 1200, dur: 0.22, pitchEnd: 125 });
            });
        }
    },
    xbow: {
        attackStyle: 'xbow_bolt',
        voiceLine: null,
        playSpawn(sfx) {
            const ticks = ['C4', 'D4', 'E4', 'G4'];
            ticks.forEach((n, idx) => {
                cue(idx * 65, () => {
                    sfx.playMetal(n, '32n', -16);
                    sfx.playSnare('32n', -19);
                });
            });
            cue(280, () => sfx.playTimpani('C2', '16n', -10));
        }
    },
    mortar: {
        attackStyle: 'mortar_shell',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playTimpani('C2', '8n', -7);
            sfx.playMetal('F2', '16n', -13);
            cue(130, () => {
                sfx.playMetal('C3', '32n', -14);
                sfx.playBrownNoise('16n', -14);
            });
        }
    },

    // ================= SPELLS (8) =================
    goblinbarrel: {
        attackStyle: 'claws',
        voiceLine: 'Juhu!',
        voicePitch: 1.55,
        voiceRate: 1.28,
        playSpawn(sfx) {
            sfx.playTimpani('A2', '16n', -10);
            sfx.playPitchSlide(280, 740, 0.28, 'triangle', -12);
            cue(110, () => sfx.playFormantGrunt({ f0: 440, f1: 750, f2: 2200, dur: 0.2, pitchEnd: 620 }));
        }
    },
    rocket: {
        attackStyle: 'cannon',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playBrownNoise('4n', -8);
            sfx.playWhoosh('4n', 1400, -10);
            sfx.playPitchSlide(180, 920, 0.42, 'sawtooth', -15);
        }
    },
    arrows: {
        attackStyle: 'arrow',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 2600, -11);
            cue(55, () => sfx.playSynth(['E5', 'B5'], '32n', -15));
            cue(115, () => sfx.playWhoosh('8n', 3100, -12));
        }
    },
    thelog: {
        attackStyle: 'club',
        voiceLine: null,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'A5', 'E6', 'A6');
            cue(50, () => {
                sfx.playTimpani('D2', '8n', -6);
                sfx.playBrownNoise('4n', -10);
            });
            cue(180, () => sfx.playTimpani('C2', '8n', -9));
        }
    },
    zap: {
        attackStyle: 'lightning',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playZapTone(['E6', 'B6'], '32n', -9);
            sfx.playWhoosh('32n', 4200, -11);
            cue(45, () => sfx.playZapTone(['A5', 'D#6'], '16n', -11));
        }
    },
    fireball: {
        attackStyle: 'fireorb',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playWhoosh('4n', 1100, -9);
            sfx.playPitchSlide(420, 140, 0.3, 'sawtooth', -15);
            sfx.playBrownNoise('8n', -11);
        }
    },
    poison: {
        attackStyle: 'magicorb',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playChime(['F#5', 'C6'], '32n', -13);
            sfx.playWhoosh('4n', 2100, -11);
            cue(110, () => sfx.playSynth(['D3', 'G#3'], '8n', -14));
            cue(220, () => sfx.playChime('G#5', '32n', -17));
        }
    },
    graveyard: {
        attackStyle: 'claws',
        voiceLine: null,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'D5', 'F5', 'A5');
            sfx.playChime(['D4', 'A4'], '2n', -11);
            cue(120, () => sfx.playWhoosh('4n', 750, -13));
            cue(240, () => sfx.playMetal('B4', '32n', -17));
        }
    },

    // ================= TROOPS (35) =================
    hogrider: {
        attackStyle: 'club',
        voiceLine: 'Schweinereiter!',
        voicePitch: 1.15,
        voiceRate: 1.18,
        playSpawn(sfx) {
            // Iconic rising battle-cry + hog squeal + war hammer clang
            sfx.playFormantGrunt({ f0: 210, f1: 520, f2: 1050, dur: 0.24, pitchEnd: 340 });
            cue(95, () => sfx.playMetal('G4', '32n', -14));
            cue(170, () => {
                sfx.playBrass(['G4', 'D5'], '8n', -12);
                sfx.playFormantGrunt({ f0: 360, f1: 720, f2: 1950, dur: 0.16, pitchEnd: 480 });
            });
        }
    },
    pekka: {
        attackStyle: 'heavy_blade',
        voiceLine: 'Schmetterling!',
        voicePitch: 0.52,
        voiceRate: 0.85,
        playSpawn(sfx) {
            // Robotic sub-bass chord + towering iron armor clang
            sfx.playTimpani('C1', '4n', -5);
            sfx.playMetal('C2', '8n', -10);
            sfx.playBrass(['C2', 'G2', 'C3'], '4n', -11);
            cue(150, () => {
                sfx.playMetal('G2', '8n', -11);
                sfx.playFormantGrunt({ f0: 82, f1: 380, f2: 920, dur: 0.34, pitchEnd: 74 });
            });
        }
    },
    golem: {
        attackStyle: 'club',
        voiceLine: 'Steinhart!',
        voicePitch: 0.48,
        voiceRate: 0.78,
        playSpawn(sfx) {
            sfx.playTimpani('A1', '4n', -5);
            sfx.playBrownNoise('4n', -8);
            cue(140, () => {
                sfx.playTimpani('G1', '4n', -6);
                sfx.playFormantGrunt({ f0: 68, f1: 300, f2: 740, dur: 0.38, pitchEnd: 56 });
            });
        }
    },
    princess: {
        attackStyle: 'princess',
        voiceLine: 'Volltreffer!',
        voicePitch: 1.38,
        voiceRate: 1.12,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'E6', 'B6', 'E7');
            cue(85, () => sfx.playPitchSlide(620, 980, 0.14, 'sine', -13));
            cue(150, () => sfx.playFormantGrunt({ f0: 390, f1: 780, f2: 2150, dur: 0.16, pitchEnd: 460 }));
        }
    },
    ewiz: {
        attackStyle: 'lightning',
        voiceLine: 'Elektrizität!',
        voicePitch: 1.12,
        voiceRate: 1.2,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'E6', 'G#6', 'B6');
            sfx.playZapTone(['B5', 'F#6'], '32n', -10);
            cue(85, () => sfx.playZapTone(['E6', 'B6'], '16n', -10));
            cue(160, () => sfx.playFormantGrunt({ f0: 270, f1: 620, f2: 1950, dur: 0.18, pitchEnd: 330 }));
        }
    },
    prince: {
        attackStyle: 'lance',
        voiceLine: 'Attacke!',
        voicePitch: 0.92,
        voiceRate: 1.12,
        playSpawn(sfx) {
            // Royal cavalry trumpet charge!
            sfx.playBrass('G4', '32n', -12);
            cue(75, () => sfx.playBrass('C5', '32n', -11));
            cue(150, () => sfx.playBrass('E5', '32n', -11));
            cue(225, () => {
                sfx.playBrass(['C5', 'G5'], '8n', -10);
                sfx.playTimpani('C2', '16n', -10);
            });
        }
    },
    witch: {
        attackStyle: 'magicorb',
        voiceLine: 'Erhebt euch!',
        voicePitch: 1.26,
        voiceRate: 1.02,
        playSpawn(sfx) {
            sfx.playChime(['F#5', 'A5', 'C6'], '8n', -13);
            cue(70, () => sfx.playFormantGrunt({ f0: 340, f1: 700, f2: 2100, dur: 0.12, pitchEnd: 420 }));
            cue(180, () => sfx.playFormantGrunt({ f0: 360, f1: 680, f2: 2050, dur: 0.12, pitchEnd: 450 }));
            cue(290, () => sfx.playFormantGrunt({ f0: 390, f1: 720, f2: 2200, dur: 0.16, pitchEnd: 310 }));
        }
    },
    speargoblins: {
        attackStyle: 'spear',
        voiceLine: 'Hehehe!',
        voicePitch: 1.62,
        voiceRate: 1.32,
        playSpawn(sfx) {
            sfx.playFormantGrunt({ f0: 460, f1: 780, f2: 2300, dur: 0.09, pitchEnd: 540 });
            cue(85, () => sfx.playFormantGrunt({ f0: 510, f1: 820, f2: 2400, dur: 0.09, pitchEnd: 590 }));
            cue(170, () => sfx.playFormantGrunt({ f0: 480, f1: 800, f2: 2350, dur: 0.11, pitchEnd: 420 }));
        }
    },
    valkyrie: {
        attackStyle: 'axe',
        voiceLine: 'Auf in den Kampf!',
        voicePitch: 1.18,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 1500, -11);
            sfx.playMetal('A3', '16n', -13);
            cue(90, () => sfx.playFormantGrunt({ f0: 295, f1: 760, f2: 1650, dur: 0.24, pitchEnd: 340 }));
        }
    },
    wizard: {
        attackStyle: 'fireorb',
        voiceLine: 'Feuer!',
        voicePitch: 0.96,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 1350, -10);
            sfx.playChime(['D5', 'A5'], '16n', -14);
            cue(80, () => sfx.playBrass(['D4', 'F#4', 'A4'], '8n', -13));
            cue(140, () => sfx.playFormantGrunt({ f0: 215, f1: 680, f2: 1450, dur: 0.2, pitchEnd: 255 }));
        }
    },
    minionhorde: {
        attackStyle: 'claws',
        voiceLine: 'Attacke!',
        voicePitch: 1.65,
        voiceRate: 1.35,
        playSpawn(sfx) {
            for (let i = 0; i < 4; i++) {
                cue(i * 55, () => {
                    sfx.playWhoosh('32n', 1800 + i * 220, -15);
                    sfx.playPitchSlide(520 + i * 70, 780 + i * 60, 0.08, 'triangle', -16);
                });
            }
        }
    },
    knight: {
        attackStyle: 'sword',
        voiceLine: 'Für die Krone!',
        voicePitch: 0.9,
        voiceRate: 1.08,
        playSpawn(sfx) {
            // Broadsword unsheathe + noble cheer
            sfx.playMetal('E4', '16n', -12);
            sfx.playWhoosh('32n', 2800, -14);
            cue(95, () => sfx.playFormantGrunt({ f0: 185, f1: 640, f2: 1320, dur: 0.2, pitchEnd: 225 }));
        }
    },
    archers: {
        attackStyle: 'arrow',
        voiceLine: 'Bereit!',
        voicePitch: 1.35,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playPitchSlide(440, 680, 0.1, 'triangle', -13);
            cue(75, () => sfx.playPitchSlide(480, 740, 0.1, 'triangle', -13));
            cue(140, () => sfx.playFormantGrunt({ f0: 360, f1: 740, f2: 2050, dur: 0.14, pitchEnd: 410 }));
        }
    },
    giant: {
        attackStyle: 'club',
        voiceLine: 'Zermalmen!',
        voicePitch: 0.58,
        voiceRate: 0.84,
        playSpawn(sfx) {
            sfx.playTimpani('D2', '8n', -7);
            cue(110, () => sfx.playFormantGrunt({ f0: 108, f1: 420, f2: 960, dur: 0.28, pitchEnd: 88 }));
            cue(180, () => sfx.playTimpani('C2', '8n', -8));
        }
    },
    minipekka: {
        attackStyle: 'heavy_blade',
        voiceLine: 'Pfannkuchen!',
        voicePitch: 1.5,
        voiceRate: 1.2,
        playSpawn(sfx) {
            // Iconic cute metallic robot 2-syllable beep + sword ding
            sfx.playMetal('D5', '32n', -13);
            sfx.playSynth(['A4', 'E5'], '32n', -12);
            cue(110, () => {
                sfx.playMetal('A5', '16n', -13);
                sfx.playFormantGrunt({ f0: 320, f1: 680, f2: 1850, dur: 0.18, pitchEnd: 430 });
            });
        }
    },
    skarmy: {
        attackStyle: 'sword',
        voiceLine: 'Klapper!',
        voicePitch: 1.56,
        voiceRate: 1.32,
        playSpawn(sfx) {
            // Xylophone bone-rattle cascade!
            const bones = ['E5', 'G5', 'B5', 'D6', 'A5', 'F#5'];
            bones.forEach((n, idx) => {
                cue(idx * 38, () => sfx.playChime(n, '32n', -16));
            });
            cue(120, () => sfx.playSnare('32n', -17));
        }
    },
    musketeer: {
        attackStyle: 'bullet',
        voiceLine: 'Ziel erfasst!',
        voicePitch: 1.25,
        voiceRate: 1.1,
        playSpawn(sfx) {
            sfx.playMetal('G4', '32n', -14);
            cue(70, () => sfx.playMetal('C5', '32n', -13));
            cue(140, () => sfx.playSnare('32n', -16));
        }
    },
    babydragon: {
        attackStyle: 'fireorb',
        voiceLine: 'Rawr!',
        voicePitch: 1.45,
        voiceRate: 1.2,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 900, -12);
            cue(80, () => sfx.playFormantGrunt({ f0: 360, f1: 720, f2: 1750, dur: 0.2, pitchEnd: 240 }));
            cue(160, () => sfx.playWhoosh('16n', 1800, -14));
        }
    },
    lavahound: {
        attackStyle: 'fireorb',
        voiceLine: 'Grrrr!',
        voicePitch: 0.5,
        voiceRate: 0.76,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'D5', 'A5', 'D6');
            sfx.playTimpani('D1', '4n', -6);
            sfx.playBrownNoise('4n', -9);
            cue(110, () => sfx.playFormantGrunt({ f0: 76, f1: 350, f2: 820, dur: 0.36, pitchEnd: 62 }));
        }
    },
    infernodragon: {
        attackStyle: 'fireorb',
        voiceLine: 'Brennt!',
        voicePitch: 0.82,
        voiceRate: 1.05,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'F5', 'C6', 'F6');
            sfx.playMetal('D4', '32n', -14);
            cue(70, () => sfx.playWhoosh('4n', 1750, -11));
            cue(140, () => sfx.playPitchSlide(240, 560, 0.22, 'sawtooth', -15));
        }
    },
    balloon: {
        attackStyle: 'cannon',
        voiceLine: 'Bomben los!',
        voicePitch: 1.32,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playWhoosh('4n', 800, -10);
            sfx.playTimpani('E2', '16n', -11);
            cue(140, () => sfx.playMetal('A3', '32n', -16));
        }
    },
    megaminion: {
        attackStyle: 'claws',
        voiceLine: 'Wrooaa!',
        voicePitch: 0.72,
        voiceRate: 0.94,
        playSpawn(sfx) {
            sfx.playMetal('D3', '16n', -12);
            sfx.playWhoosh('8n', 1100, -12);
            cue(110, () => sfx.playFormantGrunt({ f0: 145, f1: 480, f2: 1120, dur: 0.24, pitchEnd: 110 }));
        }
    },
    sparky: {
        attackStyle: 'sparky',
        voiceLine: 'Hochspannung!',
        voicePitch: 0.85,
        voiceRate: 1.0,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'G5', 'D6', 'G6');
            sfx.playPitchSlide(160, 1180, 0.42, 'sawtooth', -13);
            cue(260, () => sfx.playZapTone(['G5', 'D6'], '16n', -11));
        }
    },
    executioner: {
        attackStyle: 'boomerang',
        voiceLine: 'Aus dem Weg!',
        voicePitch: 0.68,
        voiceRate: 0.95,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 1650, -11);
            cue(95, () => sfx.playWhoosh('8n', 2100, -12));
            cue(130, () => sfx.playFormantGrunt({ f0: 132, f1: 460, f2: 1080, dur: 0.24, pitchEnd: 105 }));
        }
    },
    miner: {
        attackStyle: 'sword',
        voiceLine: 'Ab nach unten!',
        voicePitch: 1.08,
        voiceRate: 1.15,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'C6', 'G6', 'C7');
            sfx.playMetal('B4', '32n', -12);
            cue(90, () => sfx.playBrownNoise('4n', -10));
            cue(180, () => sfx.playTimpani('G2', '16n', -11));
        }
    },
    giantskeleton: {
        attackStyle: 'club',
        voiceLine: 'Bumm!',
        voicePitch: 0.62,
        voiceRate: 0.9,
        playSpawn(sfx) {
            sfx.playTimpani('E2', '8n', -8);
            sfx.playChime(['B4', 'F5'], '16n', -15);
            cue(120, () => sfx.playWhoosh('8n', 3400, -14)); // Fuse sizzle!
            cue(160, () => sfx.playFormantGrunt({ f0: 120, f1: 440, f2: 980, dur: 0.26, pitchEnd: 92 }));
        }
    },
    icewizard: {
        attackStyle: 'iceshard',
        voiceLine: 'Eiskalt!',
        voicePitch: 0.88,
        voiceRate: 1.0,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'A5', 'E6', 'A6');
            sfx.playChime(['C6', 'E6', 'G6', 'B6'], '8n', -11);
            sfx.playWhoosh('8n', 3800, -12);
            cue(130, () => sfx.playFormantGrunt({ f0: 180, f1: 520, f2: 1550, dur: 0.2, pitchEnd: 155 }));
        }
    },
    bowler: {
        attackStyle: 'boulder',
        voiceLine: 'Bowling!',
        voicePitch: 0.64,
        voiceRate: 0.92,
        playSpawn(sfx) {
            sfx.playTimpani('F2', '8n', -7);
            cue(110, () => sfx.playTimpani('C2', '8n', -9));
            cue(150, () => sfx.playFormantGrunt({ f0: 118, f1: 450, f2: 920, dur: 0.24, pitchEnd: 158 }));
        }
    },
    lumberjack: {
        attackStyle: 'axe',
        voiceLine: 'Holz fällt!',
        voicePitch: 1.05,
        voiceRate: 1.22,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'F5', 'C6', 'F6');
            // Cork pop + enthusiastic chop!
            sfx.playPitchSlide(260, 880, 0.09, 'sine', -10);
            cue(105, () => sfx.playMetal('D4', '32n', -13));
            cue(155, () => sfx.playFormantGrunt({ f0: 235, f1: 720, f2: 1550, dur: 0.2, pitchEnd: 310 }));
        }
    },
    bandit: {
        attackStyle: 'dash',
        voiceLine: 'Zu langsam!',
        voicePitch: 1.32,
        voiceRate: 1.2,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'E6', 'G6', 'B6');
            // Cheeky stealth whistle!
            sfx.playPitchSlide(720, 1240, 0.14, 'sine', -12);
            cue(150, () => sfx.playPitchSlide(1240, 960, 0.12, 'sine', -13));
        }
    },
    hunter: {
        attackStyle: 'shotgun',
        voiceLine: 'Volle Ladung!',
        voicePitch: 0.76,
        voiceRate: 1.02,
        playSpawn(sfx) {
            // Shotgun pump CHK-CHK!
            sfx.playMetal('D4', '32n', -12);
            sfx.playSnare('32n', -14);
            cue(110, () => {
                sfx.playMetal('G4', '32n', -12);
                sfx.playSnare('32n', -14);
            });
            cue(180, () => sfx.playFormantGrunt({ f0: 152, f1: 540, f2: 1180, dur: 0.2, pitchEnd: 135 }));
        }
    },
    guards: {
        attackStyle: 'sword',
        voiceLine: 'Schildwall!',
        voicePitch: 1.12,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playMetal('F4', '32n', -12);
            cue(70, () => sfx.playMetal('A4', '32n', -12));
            cue(140, () => sfx.playMetal('C5', '16n', -11));
        }
    },
    megaknight: {
        attackStyle: 'club',
        voiceLine: 'Platz da!',
        voicePitch: 0.56,
        voiceRate: 0.9,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'C5', 'G5', 'C6');
            sfx.playTimpani('C1', '4n', -4);
            sfx.playBrownNoise('4n', -7);
            sfx.playMetal('C2', '8n', -10);
            cue(120, () => sfx.playFormantGrunt({ f0: 95, f1: 420, f2: 960, dur: 0.3, pitchEnd: 135 }));
        }
    },
    magicarcher: {
        attackStyle: 'pierce_arrow',
        voiceLine: 'Durchbohrt!',
        voicePitch: 1.02,
        voiceRate: 1.05,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'F#6', 'B6', 'F#7');
            sfx.playChime(['B5', 'D#6', 'F#6'], '16n', -13);
            cue(110, () => sfx.playPitchSlide(520, 1420, 0.16, 'sine', -13));
        }
    },
    firecracker: {
        attackStyle: 'firecracker',
        voiceLine: 'Knallbumm!',
        voicePitch: 1.48,
        voiceRate: 1.26,
        playSpawn(sfx) {
            sfx.playWhoosh('16n', 3600, -13);
            cue(75, () => sfx.playPitchSlide(620, 1280, 0.14, 'triangle', -13));
            cue(175, () => sfx.playSnare('32n', -12));
        }
    },

    // ================= 11 NEW CARDS (v1.0.7 — 60 TOTAL) =================
    freeze: {
        attackStyle: 'iceshard',
        voiceLine: 'Eingefroren!',
        voicePitch: 1.15,
        voiceRate: 1.0,
        playSpawn(sfx) {
            sfx.playChime(['C6', 'E6', 'G6', 'B6'], '4n', -10);
            sfx.playWhoosh('4n', 4200, -11);
            cue(120, () => sfx.playChime(['G6', 'B6', 'D7'], '4n', -11));
        }
    },
    tornado: {
        attackStyle: 'magicorb',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playWhoosh('4n', 900, -9);
            sfx.playPitchSlide(220, 740, 0.45, 'sine', -12);
            cue(180, () => sfx.playWhoosh('4n', 1900, -10));
            cue(360, () => sfx.playPitchSlide(740, 260, 0.35, 'triangle', -13));
        }
    },
    lightning: {
        attackStyle: 'lightning',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playTimpani('C1', '4n', -5);
            sfx.playZapTone(['E6', 'B6'], '16n', -8);
            cue(130, () => sfx.playZapTone(['G#6', 'E7'], '16n', -9));
            cue(260, () => {
                sfx.playBrownNoise('4n', -7);
                sfx.playZapTone(['C6', 'G6'], '8n', -8);
            });
        }
    },
    darkprince: {
        attackStyle: 'club',
        voiceLine: 'Für die Finsternis!',
        voicePitch: 0.72,
        voiceRate: 1.05,
        playSpawn(sfx) {
            sfx.playBrass('D4', '32n', -11);
            cue(75, () => sfx.playBrass('F4', '32n', -10));
            cue(150, () => {
                sfx.playBrass(['D4', 'A4', 'D5'], '8n', -9);
                sfx.playMetal('C3', '16n', -11);
            });
        }
    },
    electrodragon: {
        attackStyle: 'lightning',
        voiceLine: 'Bzzzt!',
        voicePitch: 1.25,
        voiceRate: 1.18,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 1100, -12);
            sfx.playZapTone(['A5', 'E6'], '16n', -10);
            cue(120, () => sfx.playFormantGrunt({ f0: 290, f1: 680, f2: 1850, dur: 0.2, pitchEnd: 380 }));
        }
    },
    ramrider: {
        attackStyle: 'club',
        voiceLine: 'Volle Fahrt!',
        voicePitch: 1.22,
        voiceRate: 1.16,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'A5', 'E6', 'A6');
            sfx.playTimpani('E2', '16n', -8);
            cue(90, () => sfx.playFormantGrunt({ f0: 260, f1: 720, f2: 1650, dur: 0.22, pitchEnd: 350 }));
            cue(180, () => sfx.playBrass(['E4', 'B4'], '8n', -12));
        }
    },
    nightwitch: {
        attackStyle: 'axe',
        voiceLine: 'Fliegt, meine Lieben!',
        voicePitch: 1.14,
        voiceRate: 1.04,
        playSpawn(sfx) {
            playLegendarySting(sfx, 'D5', 'F5', 'A5');
            sfx.playChime(['A5', 'C6', 'E6'], '8n', -12);
            cue(110, () => sfx.playPitchSlide(780, 1280, 0.1, 'triangle', -14));
            cue(180, () => sfx.playFormantGrunt({ f0: 310, f1: 660, f2: 1950, dur: 0.2, pitchEnd: 250 }));
        }
    },
    dartgoblin: {
        attackStyle: 'arrow',
        voiceLine: 'Pffft-pffft!',
        voicePitch: 1.55,
        voiceRate: 1.35,
        playSpawn(sfx) {
            sfx.playTimpani('G2', '32n', -11);
            cue(65, () => sfx.playTimpani('D3', '32n', -11));
            cue(130, () => sfx.playPitchSlide(520, 1180, 0.08, 'triangle', -13));
            cue(200, () => sfx.playFormantGrunt({ f0: 470, f1: 820, f2: 2300, dur: 0.12, pitchEnd: 560 }));
        }
    },
    royalgiant: {
        attackStyle: 'cannon',
        voiceLine: 'Feuer frei!',
        voicePitch: 0.62,
        voiceRate: 0.88,
        playSpawn(sfx) {
            sfx.playTimpani('C2', '8n', -6);
            sfx.playMetal('G2', '16n', -11);
            cue(120, () => sfx.playFormantGrunt({ f0: 112, f1: 430, f2: 960, dur: 0.28, pitchEnd: 92 }));
            cue(200, () => sfx.playBrass(['C3', 'G3'], '8n', -11));
        }
    },
    firespirit: {
        attackStyle: 'fireorb',
        voiceLine: 'Huiii!',
        voicePitch: 1.75,
        voiceRate: 1.35,
        playSpawn(sfx) {
            sfx.playWhoosh('16n', 2200, -12);
            sfx.playPitchSlide(540, 1340, 0.14, 'sine', -12);
        }
    },
    bombtower: {
        attackStyle: 'mortar_shell',
        voiceLine: 'Achtung, Bombe!',
        voicePitch: 1.1,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playTimpani('D2', '8n', -7);
            sfx.playMetal('A3', '16n', -13);
            cue(120, () => sfx.playWhoosh('8n', 3300, -13)); // Burning fuse!
        }
    },

    // ================= SUB-UNITS / TOKENS =================
    goblin: {
        attackStyle: 'claws',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playFormantGrunt({ f0: 490, f1: 800, f2: 2350, dur: 0.1, pitchEnd: 590 });
        }
    },
    skeleton_token: {
        attackStyle: 'sword',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playChime('D6', '32n', -19);
        }
    },
    bat: {
        attackStyle: 'claws',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playPitchSlide(920, 1480, 0.08, 'sine', -17);
        }
    },
    lavapup: {
        attackStyle: 'fireorb',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 1400, -12);
            cue(60, () => sfx.playPitchSlide(540, 860, 0.11, 'triangle', -15));
            cue(130, () => sfx.playPitchSlide(620, 940, 0.11, 'triangle', -15));
        }
    },
    goblinbrawler: {
        attackStyle: 'club',
        voiceLine: 'Jetzt gehts los!',
        voicePitch: 0.84,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playMetal('C3', '16n', -10);
            sfx.playTimpani('D2', '8n', -8);
            cue(90, () => sfx.playFormantGrunt({ f0: 145, f1: 560, f2: 1200, dur: 0.25, pitchEnd: 190 }));
        }
    },
    miner_emerge: {
        attackStyle: 'sword',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playBrownNoise('16n', -12);
            sfx.playMetal('E5', '32n', -13);
        }
    },
    golemite: {
        attackStyle: 'heavy_slam',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playTimpani('G1', '8n', -7);
            sfx.playBrownNoise('16n', -11);
        }
    },
    skeletons: {
        attackStyle: 'dagger',
        voiceLine: null,
        playSpawn(sfx) {
            ['E5', 'G5', 'B5'].forEach((n, idx) => {
                cue(idx * 45, () => sfx.playMetal(n, '32n', -15));
            });
        }
    },
    icespirit: {
        attackStyle: 'ice',
        voiceLine: 'Brrr!',
        voicePitch: 1.55,
        voiceRate: 1.25,
        playSpawn(sfx) {
            sfx.playChime('C6', '16n', -11);
            cue(65, () => sfx.playChime('G6', '16n', -12));
        }
    },
    electrospirit: {
        attackStyle: 'lightning',
        voiceLine: 'Bzzz!',
        voicePitch: 1.5,
        voiceRate: 1.3,
        playSpawn(sfx) {
            sfx.playZap();
            cue(60, () => sfx.playSynth('E5', '32n', -14));
        }
    },
    healspirit: {
        attackStyle: 'magic',
        voiceLine: 'Heilung!',
        voicePitch: 1.45,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playChime('G5', '16n', -11);
            cue(60, () => sfx.playChime('B5', '16n', -11));
            cue(120, () => sfx.playChime('D6', '8n', -10));
        }
    },
    barbarians: {
        attackStyle: 'sword',
        voiceLine: 'Haaah! Angriff!',
        voicePitch: 0.88,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playMetal('D4', '16n', -12);
            cue(60, () => sfx.playFormantGrunt({ f0: 135, f1: 520, f2: 1100, dur: 0.2, pitchEnd: 110 }));
        }
    },
    bomber: {
        attackStyle: 'bomb',
        voiceLine: 'Bumm!',
        voicePitch: 1.35,
        voiceRate: 1.2,
        playSpawn(sfx) {
            sfx.playMetal('G5', '32n', -14);
            cue(70, () => sfx.playTimpani('G2', '16n', -10));
        }
    },
    icegolem: {
        attackStyle: 'ice',
        voiceLine: 'Eis... kalt!',
        voicePitch: 0.72,
        voiceRate: 0.9,
        playSpawn(sfx) {
            sfx.playTimpani('C2', '8n', -8);
            cue(65, () => sfx.playChime('E6', '16n', -12));
        }
    },
    wallbreakers: {
        attackStyle: 'bomb',
        voiceLine: 'Mach Platz!',
        voicePitch: 1.42,
        voiceRate: 1.28,
        playSpawn(sfx) {
            sfx.playMetal('A5', '32n', -14);
            cue(55, () => sfx.playMetal('C6', '32n', -14));
        }
    },
    royalghost: {
        attackStyle: 'sword',
        voiceLine: 'Buuuh...',
        voicePitch: 0.75,
        voiceRate: 0.85,
        playSpawn(sfx) {
            sfx.playChime('A4', '4n', -12);
            cue(90, () => sfx.playChime('E5', '4n', -13));
        }
    },
    goblingiant: {
        attackStyle: 'heavy_slam',
        voiceLine: 'Kobold-Riese!',
        voicePitch: 0.82,
        voiceRate: 1.0,
        playSpawn(sfx) {
            sfx.playTimpani('F1', '8n', -7);
            cue(70, () => sfx.playFormantGrunt({ f0: 120, f1: 480, f2: 1050, dur: 0.24, pitchEnd: 95 }));
        }
    },
    elitebarbarians: {
        attackStyle: 'sword',
        voiceLine: 'Angriff!',
        voicePitch: 0.82,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playBrass(['C3', 'G3'], '16n', -8);
            cue(65, () => sfx.playMetal('E4', '16n', -9));
            cue(130, () => sfx.playFormantGrunt({ f0: 145, f1: 580, f2: 1180, dur: 0.22, pitchEnd: 120 }));
        }
    },
    royalhogs: {
        attackStyle: 'claws',
        voiceLine: 'Oink oink!',
        voicePitch: 1.38,
        voiceRate: 1.25,
        playSpawn(sfx) {
            sfx.playFormantGrunt({ f0: 320, f1: 720, f2: 1650, dur: 0.14, pitchEnd: 460 });
            cue(95, () => sfx.playFormantGrunt({ f0: 350, f1: 750, f2: 1700, dur: 0.14, pitchEnd: 510 }));
        }
    },
    snowball: {
        attackStyle: 'ice',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 1800, -10);
            cue(90, () => sfx.playChime('F5', '16n', -12));
        }
    },
    bats: {
        attackStyle: 'claws',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playPitchSlide(1200, 2100, 0.12, 'triangle', -16);
            cue(75, () => sfx.playPitchSlide(1400, 2400, 0.12, 'triangle', -16));
        }
    },
    rage: {
        attackStyle: 'magic',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playChime('D4', '8n', -10);
            cue(60, () => sfx.playChime('A4', '8n', -9));
            cue(120, () => sfx.playBrass(['D4', 'F#4', 'A4'], '8n', -11));
        }
    },
    flyingmachine: {
        attackStyle: 'cannon',
        voiceLine: null,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 950, -12);
            cue(80, () => sfx.playMetal('G3', '32n', -14));
            cue(140, () => sfx.playMetal('B3', '32n', -14));
        }
    },
    electrogiant: {
        attackStyle: 'zap',
        voiceLine: 'Hochspannung!',
        voicePitch: 0.72,
        voiceRate: 0.95,
        playSpawn(sfx) {
            sfx.playTimpani('D1', '8n', -6);
            cue(75, () => sfx.playZapBolt(-8));
            cue(170, () => sfx.playBrass(['D2', 'A2'], '8n', -10));
        }
    },
    motherwitch: {
        attackStyle: 'magic',
        voiceLine: 'Verflucht!',
        voicePitch: 1.15,
        voiceRate: 1.05,
        playSpawn(sfx) {
            sfx.playChime('E5', '16n', -10);
            cue(75, () => sfx.playChime('B4', '8n', -11));
            cue(150, () => sfx.playFormantGrunt({ f0: 360, f1: 720, f2: 1850, dur: 0.18, pitchEnd: 460 }));
        }
    },
    goldenknight: {
        attackStyle: 'sword',
        voiceLine: 'Goldener Ritter!',
        voicePitch: 1.08,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playBrass(['G3', 'B3', 'D4'], '8n', -7);
            cue(85, () => sfx.playChime('G5', '8n', -9));
            cue(155, () => sfx.playMetal('D5', '16n', -10));
        }
    },
    archerqueen: {
        attackStyle: 'arrow',
        voiceLine: 'Für die Krone!',
        voicePitch: 1.25,
        voiceRate: 1.08,
        playSpawn(sfx) {
            sfx.playBrass(['E4', 'G#4', 'B4'], '8n', -8);
            cue(90, () => sfx.playChime('E5', '8n', -9));
            cue(150, () => sfx.playWhoosh('16n', 2200, -11));
        }
    },
    skeletonking: {
        attackStyle: 'heavy',
        voiceLine: 'Erhebt euch!',
        voicePitch: 0.72,
        voiceRate: 0.92,
        playSpawn(sfx) {
            sfx.playBrass(['D2', 'F2', 'A2'], '4n', -6);
            cue(95, () => sfx.playRattle(1100, '16n', -8));
            cue(165, () => sfx.playChime('D4', '8n', -10));
        }
    },
    mightyminer: {
        attackStyle: 'heavy',
        voiceLine: 'Mächtiger Bergmann!',
        voicePitch: 0.85,
        voiceRate: 1.0,
        playSpawn(sfx) {
            sfx.playBoom('E2', '8n', -7);
            cue(75, () => sfx.playMetal('A3', '16n', -8));
            cue(150, () => sfx.playBrass(['A3', 'C#4', 'E4'], '8n', -8));
        }
    },
    monk: {
        attackStyle: 'sword',
        voiceLine: 'Innere Ruhe!',
        voicePitch: 0.82,
        voiceRate: 0.9,
        playSpawn(sfx) {
            sfx.playChime('C4', '4n', -6);
            cue(95, () => sfx.playChime('G4', '4n', -7));
            cue(180, () => sfx.playChime('C5', '8n', -9));
        }
    },
    littleprince: {
        attackStyle: 'arrow',
        voiceLine: 'Wächterin, zu mir!',
        voicePitch: 1.38,
        voiceRate: 1.15,
        playSpawn(sfx) {
            sfx.playBrass(['C4', 'E4', 'G4'], '8n', -8);
            cue(80, () => sfx.playChime('C5', '16n', -9));
            cue(145, () => sfx.playWhoosh('16n', 2100, -11));
        }
    },
    guardian: {
        attackStyle: 'lance',
        voiceLine: 'Beschützt den Prinzen!',
        voicePitch: 1.12,
        voiceRate: 1.05,
        playSpawn(sfx) {
            sfx.playMetal('G4', '8n', -7);
            cue(75, () => sfx.playBrass(['G3', 'B3', 'D4'], '8n', -7));
        }
    },
    goblinstein: {
        attackStyle: 'lightning',
        voiceLine: 'Es lebt! Hochspannung!',
        voicePitch: 1.28,
        voiceRate: 1.18,
        playSpawn(sfx) {
            sfx.playZapTone(['E5', 'B5'], '16n', -9);
            cue(75, () => sfx.playBoom('D2', '8n', -7));
            cue(150, () => sfx.playZapTone(['G5', 'D6'], '16n', -9));
        }
    },
    goblinstein_monster: {
        attackStyle: 'club',
        voiceLine: 'Grrrraaaah!',
        voicePitch: 0.55,
        voiceRate: 0.82,
        playSpawn(sfx) {
            sfx.playTimpani('G1', '4n', -5);
            cue(95, () => sfx.playFormantGrunt({ f0: 76, f1: 310, f2: 780, dur: 0.34, pitchEnd: 62 }));
        }
    },
    bossbandit: {
        attackStyle: 'dash',
        voiceLine: 'Aus dem Weg!',
        voicePitch: 1.16,
        voiceRate: 1.16,
        playSpawn(sfx) {
            sfx.playWhoosh('16n', 2200, -9);
            cue(70, () => sfx.playMetal('B4', '16n', -8));
            cue(140, () => sfx.playBrass(['D4', 'F#4', 'A4'], '8n', -8));
        }
    },
    barbarianking: {
        attackStyle: 'heavy',
        voiceLine: 'Für den Barbarenkönig!',
        voicePitch: 0.72,
        voiceRate: 0.92,
        playSpawn(sfx) {
            sfx.playTimpani('C2', '4n', -4);
            cue(70, () => sfx.playBrass(['C3', 'G3', 'C4'], '4n', -6));
            cue(165, () => sfx.playFormantGrunt({ f0: 92, f1: 360, f2: 880, dur: 0.36, pitchEnd: 78 }));
        }
    },
    elixirgolem: {
        attackStyle: 'club',
        voiceLine: 'Elixier!',
        voicePitch: 0.68,
        voiceRate: 0.85,
        playSpawn(sfx) {
            sfx.playBoom('G2', '8n', -7);
            cue(70, () => sfx.playPitchSlide(260, 520, 0.16, 'sine', -10));
        }
    },
    elixirgolemite: {
        attackStyle: 'club',
        playSpawn(sfx) {
            sfx.playPitchSlide(340, 620, 0.12, 'sine', -12);
        }
    },
    elixirblob: {
        attackStyle: 'club',
        playSpawn(sfx) {
            sfx.playPitchSlide(480, 780, 0.09, 'sine', -14);
        }
    },
    fisherman: {
        attackStyle: 'heavy',
        voiceLine: 'Fisch-Klatsche!',
        voicePitch: 0.92,
        voiceRate: 1.05,
        playSpawn(sfx) {
            sfx.playWhoosh('16n', 1800, -9);
            cue(75, () => sfx.playMetal('D4', '16n', -8));
            cue(145, () => sfx.playBrass(['E4', 'G4', 'B4'], '8n', -8));
        }
    },
    phoenix: {
        attackStyle: 'fire',
        voiceLine: 'Aus der Asche!',
        voicePitch: 1.32,
        voiceRate: 1.12,
        playSpawn(sfx) {
            sfx.playWhoosh('8n', 2600, -7);
            cue(65, () => sfx.playChime('E5', '8n', -7));
            cue(140, () => sfx.playChime('B5', '8n', -8));
        }
    },
    phoenix_egg: {
        attackStyle: 'fire',
        playSpawn(sfx) {
            sfx.playChime('A4', '16n', -10);
        }
    },
    evo_wb_runner: {
        attackStyle: 'bomb',
        playSpawn(sfx) {
            sfx.playWhoosh('16n', 2400, -9);
            cue(45, () => sfx.playChime('E5', '32n', -10));
        }
    },
    evo_decoy_goblin: {
        attackStyle: 'dagger',
        playSpawn(sfx) {
            sfx.playSynth('E5', '32n', -11);
            cue(45, () => sfx.playSynth('A5', '32n', -12));
        }
    },
    evo_lumberjack_ghost: {
        attackStyle: 'axe',
        playSpawn(sfx) {
            sfx.playChime('D5', '16n', -9);
            cue(60, () => sfx.playWhoosh('16n', 2200, -10));
        }
    },
    evo_souldier: {
        attackStyle: 'sword',
        playSpawn(sfx) {
            sfx.playChime('E5', '16n', -10);
            cue(45, () => sfx.playWhoosh('16n', 2400, -12));
        }
    },
    evo_general_gerry: {
        attackStyle: 'sword',
        playSpawn(sfx) {
            sfx.playBrass('C4', '8n', -8);
            cue(70, () => sfx.playChime('G5', '16n', -9));
        }
    }
};

export function getCardAttackSoundStyle(cardId) {
    const profile = CARD_AUDIO_PROFILES[cardId];
    return (profile && profile.attackStyle) || 'sword';
}

export function playCardSpawnAudio(sfx, cardId, options = {}) {
    if (!sfx || !sfx.enabled) return false;
    const profile = CARD_AUDIO_PROFILES[cardId];
    if (!profile) {
        sfx.playDeploy();
        return false;
    }

    const isEnemy = options.team === 'enemy';
    const throttleMs = options.preview ? 80 : 65;
    if (!sfx._canPlay(`spawn_${cardId}_${isEnemy ? 'e' : 'p'}`, throttleMs)) {
        return true;
    }

    if (sfx.initialized) {
        try {
            profile.playSpawn(sfx, options);
        } catch (e) {}
    }

    // Play character voice line for player cards, card previews, or enemy legendaries
    if (profile.voiceLine && (options.preview || !isEnemy || options.allowEnemyVoice)) {
        sfx.speakVoiceLine(profile.voiceLine, {
            pitch: profile.voicePitch ?? 1.0,
            rate: profile.voiceRate ?? 1.1,
            volume: isEnemy ? 0.55 : 0.82,
            force: Boolean(options.preview)
        });
    }

    return true;
}
