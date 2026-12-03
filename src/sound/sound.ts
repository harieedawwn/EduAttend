// UI sounds: real recorded paper/card Foley on a low, soft wooden body (Kenney CC0, mixed in tools/sfx/mix.py).
// Character the user chose: "thẻ giấy đặt lên bàn gỗ trầm". No pitched knocks, no woodblock/drum ring.
// Files live in public/sfx/<name>.mp3 (~4 KB each). Decoded once at the first gesture; played with
// AudioBufferSourceNode (lowest latency). Rules: sounds only on committed actions (not scroll, typing,
// tab switches); 40 ms minimum gap per sound; playbackRate rotates ±3 % so repeats never sound identical.

export type SoundName = 'tap' | 'select' | 'toggle' | 'undo' | 'commit' | 'scanOk' | 'scanErr';
export const SOUND_NAMES: SoundName[] = ['tap', 'select', 'toggle', 'undo', 'commit', 'scanOk', 'scanErr'];
type Loader = (file: string) => Promise<ArrayBuffer>;

const RATES = [0.97, 1, 1.03];
const defaultLoader: Loader = (file) => fetch(`${import.meta.env?.BASE_URL ?? './'}sfx/${file}.mp3`).then((r) => r.arrayBuffer());

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private raw = new Map<string, Promise<ArrayBuffer>>();
  private bufs = new Map<string, AudioBuffer>();
  private last: Record<string, number> = {};
  private turn = 0;
  muted = false;
  volume = 0.8;
  /** which recorded variant each sound uses, e.g. { tap: 'tap-a' } */
  // Chosen by the manager 2026-12-03 (user delegated the pick), reasons in docs/DESIGN.md#sound
  pick: Record<SoundName, string> = { tap: 'tap-b', select: 'select-a', toggle: 'toggle-a', undo: 'undo-a', commit: 'commit-a', scanOk: 'scanOk-b', scanErr: 'scanErr-a' };

  constructor(private load: Loader = defaultLoader) {}

  /** Call once at startup: prefetches files, starts audio on the first pointer/key gesture. */
  install(prefs?: Partial<Pick<Sound, 'muted' | 'volume' | 'pick'>>) {
    Object.assign(this, prefs ?? {});
    for (const f of Object.values(this.pick)) this.prefetch(f);
    const wake = () => { this.ensure(); removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); };
    addEventListener('pointerdown', wake, true);
    addEventListener('keydown', wake, true);
    document.addEventListener('visibilitychange', () => { if (this.ctx) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); });
  }

  private prefetch(file: string) {
    if (!this.raw.has(file)) this.raw.set(file, this.load(file).catch(() => new ArrayBuffer(0)));
    return this.raw.get(file)!;
  }

  private ensure(): AudioContext | null {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      for (const f of Object.values(this.pick)) void this.decode(f);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private async decode(file: string) {
    if (this.bufs.has(file) || !this.ctx) return;
    const data = await this.prefetch(file);
    if (!data.byteLength) return;
    try { this.bufs.set(file, await this.ctx.decodeAudioData(data.slice(0))); } catch { /* unsupported: stay silent */ }
  }

  /** Play a named sound, or a specific variant file ('tap-b') for auditions. */
  play(name: SoundName | string) {
    if (this.muted) return;
    const file = (this.pick as Record<string, string>)[name] ?? name;
    const now = performance.now();
    if (now - (this.last[file] ?? 0) < 40) return;
    this.last[file] = now;
    const c = this.ensure();
    if (!c || !this.master) return;
    const b = this.bufs.get(file);
    if (!b) { void this.decode(file); return; }
    const src = c.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = RATES[this.turn++ % RATES.length];
    src.connect(this.master);
    src.start();
  }

  setMuted(m: boolean) { this.muted = m; }
  setVolume(v: number) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setPick(name: SoundName, file: string) { this.pick[name] = file; void this.decode(file); }
  preload(files: string[]) { for (const f of files) { this.prefetch(f); if (this.ctx) void this.decode(f); } }
}

export const sound = new Sound();
