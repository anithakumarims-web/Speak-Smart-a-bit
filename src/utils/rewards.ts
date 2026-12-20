import confetti from 'canvas-confetti';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playChime(
  kind: 'correct' | 'combo' | 'sectionComplete' | 'victory' | 'gentle',
  enabled = true
) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const sequences: Record<typeof kind, number[]> = {
    correct: [523.25, 659.25], // C5 -> E5
    combo: [587.33, 739.99, 880], // D5 -> F#5 -> A5
    sectionComplete: [523.25, 659.25, 783.99], // C5 -> E5 -> G5
    victory: [523.25, 659.25, 783.99, 1046.5], // C5 -> E5 -> G5 -> C6
    gentle: [392.0, 440.0],
  };

  const freqs = sequences[kind];
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'victory' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.085);

    gain.gain.setValueAtTime(0.0001, now + i * 0.085);
    gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.085 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.085);
    osc.stop(now + i * 0.085 + 0.3);
  });
}

export function fireCelebration(tier: 'high' | 'medium' | 'combo') {
  if (typeof window === 'undefined') return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  const colors = ['#5B21B6', '#7C3AED', '#7E22CE', '#059669'];

  if (tier === 'combo') {
    confetti({
      particleCount: 28,
      spread: 52,
      origin: { y: 0.72 },
      colors,
      scalar: 0.85,
      ticks: 110,
    });
    return;
  }

  if (tier === 'medium') {
    confetti({
      particleCount: 65,
      spread: 75,
      origin: { y: 0.62 },
      colors,
    });
    return;
  }

  // Grand appreciation burst
  confetti({
    particleCount: 95,
    angle: 60,
    spread: 62,
    origin: { x: 0.05, y: 0.65 },
    colors,
  });
  confetti({
    particleCount: 95,
    angle: 120,
    spread: 62,
    origin: { x: 0.95, y: 0.65 },
    colors,
  });
}

export function computeBadgeAndPraise(score: number, peakCombo: number) {
  if (score >= 90) {
    return {
      badgeTitle: 'Grandmaster Lexicographer',
      appreciationHeadline: 'Exceptional verbal command',
      appreciationMessage:
        peakCombo >= 4
          ? `Outstanding poise across grammar, nuance, and structure — with a ${peakCombo}-question winning streak!`
          : 'Rare precision across tenses, syntax, voice, and comprehension. Your command of language stood out today.',
    };
  }
  if (score >= 78) {
    return {
      badgeTitle: 'Rhetoric Virtuoso',
      appreciationHeadline: 'Sharp, confident performance',
      appreciationMessage:
        'You caught subtle grammatical distinctions that trip up most test-takers. One more round puts you in the top tier.',
    };
  }
  if (score >= 62) {
    return {
      badgeTitle: 'Sharp Grammarian',
      appreciationHeadline: 'Strong momentum and insight',
      appreciationMessage:
        'Your core fundamentals are clicking cleanly. Review the highlighted explanations below to claim an extra 15+ points fast.',
    };
  }
  if (score >= 45) {
    return {
      badgeTitle: 'Rising Wordsmith',
      appreciationHeadline: 'Solid foundation in motion',
      appreciationMessage:
        'Every attempt sharpens your instinct for sentence rhythm. Focus on your lowest section first — quick wins await tomorrow.',
    };
  }
  return {
    badgeTitle: 'Curious Challenger',
    appreciationHeadline: 'Strong start on your daily habit',
    appreciationMessage:
      'Showing up is half the mastery. Walk through each explanation card below — seeing the pattern once locks it in.',
  };
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
