/**
 * Solid Strategy Professional Audio Alerts Engine
 * Uses Web Audio API for zero-latency, dependency-free synthesizers.
 * Supports distinct tones for:
 * 1. New Signal Detection
 * 2. Breakeven Protection Activation
 * 3. Take Profit (TP) Win Hit
 * 4. Stop Loss (SL) Exit
 */

export interface AudioAlertSettings {
  masterEnabled: boolean;
  newSignalSound: boolean;
  breakevenSound: boolean;
  takeProfitSound: boolean;
  stopLossSound: boolean;
  volume: number; // 0.0 to 1.0
}

export const DEFAULT_AUDIO_SETTINGS: AudioAlertSettings = {
  masterEnabled: true,
  newSignalSound: true,
  breakevenSound: true,
  takeProfitSound: true,
  stopLossSound: true,
  volume: 0.25,
};

export const STORAGE_KEY_AUDIO_SETTINGS = 'solid_strategy_audio_settings';

export function getAudioSettings(): AudioAlertSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AUDIO_SETTINGS);
    if (!raw) return DEFAULT_AUDIO_SETTINGS;
    return { ...DEFAULT_AUDIO_SETTINGS, ...JSON.parse(raw) };
  } catch (_err) {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function saveAudioSettings(settings: AudioAlertSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_AUDIO_SETTINGS, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('audio-settings-changed', { detail: settings }));
  } catch (_err) {
    // Storage access error ignored
  }
}

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    return new AudioCtx();
  } catch (_err) {
    return null;
  }
}

/**
 * 🔔 1. New Signal Detection Tone
 * Crisp ascending bell (880Hz -> 1320Hz)
 */
export function playNewSignalSound(force = false): void {
  const settings = getAudioSettings();
  if (!force && (!settings.masterEnabled || !settings.newSignalSound)) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(settings.volume, now);
    masterGain.connect(ctx.destination);

    // Chime 1 (A5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);
    gain1.gain.setValueAtTime(0.7, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(masterGain);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Chime 2 (E6 - Higher resolution)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1320, now + 0.08);
    gain2.gain.setValueAtTime(0.85, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(masterGain);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.55);
  } catch (_err) {
    // Audio playback policy restricted
  }
}

/**
 * 🛡️ 2. Breakeven Protection Tone
 * Reassuring harmonic double pulse (660Hz -> 880Hz)
 */
export function playBreakevenSound(force = false): void {
  const settings = getAudioSettings();
  if (!force && (!settings.masterEnabled || !settings.breakevenSound)) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(settings.volume * 0.9, now);
    masterGain.connect(ctx.destination);

    // Pulse 1: 660Hz (E5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.6, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc1.connect(gain1);
    gain1.connect(masterGain);
    osc1.start(now);
    osc1.stop(now + 0.16);

    // Pulse 2: 880Hz (A5) - Solid Lock
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.8, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc2.connect(gain2);
    gain2.connect(masterGain);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.45);
  } catch (_err) {
    // Audio playback policy restricted
  }
}

/**
 * 🎯 3. Target Hit (TP) Win Sound
 * Celebratory major triad arpeggio (C5 -> E5 -> G5)
 */
export function playTakeProfitSound(force = false): void {
  const settings = getAudioSettings();
  if (!force && (!settings.masterEnabled || !settings.takeProfitSound)) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(settings.volume * 0.95, now);
    masterGain.connect(ctx.destination);

    const notes = [
      { freq: 523.25, offset: 0, dur: 0.28 },   // C5
      { freq: 659.25, offset: 0.1, dur: 0.32 }, // E5
      { freq: 783.99, offset: 0.2, dur: 0.55 }, // G5
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);
      gain.gain.setValueAtTime(0.7, now + n.offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.offset + n.dur);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + n.offset);
      osc.stop(now + n.offset + n.dur);
    });
  } catch (_err) {
    // Audio playback policy restricted
  }
}

/**
 * ⚠️ 4. Stop Loss (SL) Exit Sound
 * Gentle, low cautionary pulse (440Hz -> 330Hz)
 */
export function playStopLossSound(force = false): void {
  const settings = getAudioSettings();
  if (!force && (!settings.masterEnabled || !settings.stopLossSound)) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(settings.volume * 0.75, now);
    masterGain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.25);
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.35);
  } catch (_err) {
    // Audio playback policy restricted
  }
}
