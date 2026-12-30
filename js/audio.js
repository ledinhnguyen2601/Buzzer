// Synthesized Web Audio cues (no external audio files).

let audioCtx = null;
let muted = false;

function getAudioContextClass() {
  if (typeof window === "undefined") {
    return null;
  }
  return window.AudioContext || window.webkitAudioContext || null;
}

export function unlockAudio() {
  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) {
    return false;
  }
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx.state !== "closed";
}

export function setMuted(nextMuted) {
  muted = Boolean(nextMuted);
}

export function isMuted() {
  return muted;
}

function playTone({ frequency, endFrequency = frequency, duration = 0.14, gainLevel = 0.18, type = "sine", delay = 0 }) {
  if (muted || !audioCtx || audioCtx.state !== "running") {
    return;
  }

  const now = audioCtx.currentTime + delay;
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (endFrequency !== frequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), now + duration);
  }

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.onended = () => {
    oscillator.disconnect();
    gainNode.disconnect();
  };

  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

export function playOpenCue() {
  if (muted || !audioCtx) {
    return;
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().then(() => {
      playTone({ frequency: 660, endFrequency: 990, duration: 0.11, gainLevel: 0.16, type: "triangle", delay: 0 });
      playTone({ frequency: 990, endFrequency: 1320, duration: 0.12, gainLevel: 0.14, type: "triangle", delay: 0.1 });
    }).catch(() => {});
    return;
  }
  playTone({ frequency: 660, endFrequency: 990, duration: 0.11, gainLevel: 0.16, type: "triangle", delay: 0 });
  playTone({ frequency: 990, endFrequency: 1320, duration: 0.12, gainLevel: 0.14, type: "triangle", delay: 0.1 });
}

export function playBuzzCue() {
  if (muted || !audioCtx) {
    return;
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().then(() => {
      playTone({ frequency: 1180, endFrequency: 1040, duration: 0.22, gainLevel: 0.22, type: "sine", delay: 0 });
      playTone({ frequency: 1760, endFrequency: 1560, duration: 0.14, gainLevel: 0.08, type: "triangle", delay: 0 });
    }).catch(() => {});
    return;
  }
  playTone({ frequency: 1180, endFrequency: 1040, duration: 0.22, gainLevel: 0.22, type: "sine", delay: 0 });
  playTone({ frequency: 1760, endFrequency: 1560, duration: 0.14, gainLevel: 0.08, type: "triangle", delay: 0 });
}

export function playTestCue() {
  unlockAudio();
  if (!audioCtx) {
    return false;
  }
  const previousMuted = muted;
  muted = false;
  playOpenCue();
  window.setTimeout(() => {
    playBuzzCue();
    muted = previousMuted;
  }, 280);
  return true;
}
