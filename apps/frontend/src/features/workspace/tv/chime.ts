/** Two short notes made in the browser; no audio file and nothing downloaded. */
const NOTES = { alert: [880, 660], recovery: [660, 880] } as const;

export type ChimeKind = keyof typeof NOTES;

let context: AudioContext | null = null;

/** False when the browser has no audio or refuses to play without a gesture. */
export async function chime(kind: ChimeKind, volume: number): Promise<boolean> {
  if (typeof AudioContext === 'undefined') return false;
  try {
    context ??= new AudioContext();
    // Without a gesture, resuming never settles in some browsers.
    await Promise.race([
      context.resume(),
      new Promise<void>((done) => {
        setTimeout(done, 200);
      }),
    ]);
    if (context.state !== 'running') return false;
    NOTES[kind].forEach((frequency, index) => play(context!, frequency, volume, index * 0.18));
    return true;
  } catch {
    return false;
  }
}

function play(audio: AudioContext, frequency: number, volume: number, delay: number) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime + delay;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(Math.max(0.0001, volume * 0.4), start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.16);
}
