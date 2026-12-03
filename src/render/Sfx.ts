import { Gem } from '../core/types';

/**
 * Geçici sentez sesler (Web Audio). Gerçek ses kayıtları geldiğinde bunların yerine geçecek.
 * Taşın türüne göre perde ve parlaklık değişir; böylece her mineral biraz farklı "tıklar".
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  /** Tarayıcılar sesi ilk kullanıcı etkileşiminden sonra açar. */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  private noise(duration: number): AudioBufferSourceNode | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  private ok(): boolean {
    return !!this.ctx && !!this.master && !this.muted;
  }

  /** Taşın taşa / ahşaba oturma sesi. */
  land(gem: Gem | null, strength = 1): void {
    if (!this.ok()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const freq = 900 + (gem ?? 0) * 160;
    const src = this.noise(0.09)!;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(t);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.08);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.25 * strength, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(og).connect(this.master!);
    o.start(t);
    o.stop(t + 0.12);
  }

  tick(): void {
    if (!this.ok()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = this.noise(0.03)!;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const g = ctx.createGain();
    g.gain.value = 0.12;
    src.connect(hp).connect(g).connect(this.master!);
    src.start(t);
  }

  /** Taşların çatlayıp kırılması; zincir arttıkça perde yükselir. */
  shatter(count: number, chain: number): void {
    if (!this.ok()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = this.noise(0.35)!;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800 + chain * 300;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.25 + count * 0.03, 0.6), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(hp).connect(g).connect(this.master!);
    src.start(t);

    // Kristal çınlaması
    const base = 660 * Math.pow(2, (chain - 1) / 4);
    for (const [mul, delay] of [[1, 0], [1.5, 0.05], [2, 0.1]] as const) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = base * mul;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0, t + delay);
      og.gain.linearRampToValueAtTime(0.06, t + delay + 0.01);
      og.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.6);
      o.connect(og).connect(this.master!);
      o.start(t + delay);
      o.stop(t + delay + 0.65);
    }
  }

  /** Derin, uğultulu büyü sesi (Cadı Gözü, seviye atlama). */
  magic(): void {
    if (!this.ok()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    for (const f of [110, 164.8, 220]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 1.5, t + 1.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(300, t);
      lp.frequency.linearRampToValueAtTime(1800, t + 1.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
      o.connect(lp).connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 1.5);
    }
  }

  gameOver(): void {
    if (!this.ok()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = this.noise(1.2)!;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, t);
    lp.frequency.exponentialRampToValueAtTime(200, t + 1.2);
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(lp).connect(g).connect(this.master!);
    src.start(t);
  }
}

export const sfx = new Sfx();
