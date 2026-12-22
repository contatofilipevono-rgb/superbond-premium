/** Efeitos curtos sintetizados; nada é baixado. */
class Som {
  private ctx: AudioContext | null = null;
  private ruido: AudioBuffer | null = null;
  private continuo: { ganho: GainNode; filtro: BiquadFilterNode } | null = null;
  ligado = true;

  private abrir() {
    if (!this.ligado || typeof AudioContext === 'undefined') return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ruido = b;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
  private tom(f0: number, f1: number, dur: number, vol: number, atraso = 0, tipo: OscillatorType = 'sine') {
    const c = this.abrir(); if (!c) return;
    const t = c.currentTime + atraso, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  gota() { this.tom(620, 1500, 0.07, 0.10); this.tom(1300, 780, 0.10, 0.045, 0.05); }
  /** estalos da rosca do Catalyst V */
  rosca(estalos: number, dur: number) { for (let i = 0; i < estalos; i++) this.tom(1900, 1150, 0.018, 0.022, (i + 0.5) * dur / estalos, 'triangle'); }
  pegar() { this.tom(2300, 1500, 0.028, 0.035, 0, 'triangle'); }
  pousar() { this.tom(420, 190, 0.05, 0.06, 0, 'triangle'); }
  feito() { this.tom(784, 784, 0.22, 0.045); this.tom(1175, 1175, 0.34, 0.04, 0.09); }
  erro() { this.tom(240, 175, 0.2, 0.07, 0, 'triangle'); }
  /** ruído contínuo filtrado: ar, pó, mistura */
  fundo(tipo: 'ar' | 'mexer' | null) {
    if (!tipo) { if (this.continuo && this.ctx) this.continuo.ganho.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); return; }
    const c = this.abrir(); if (!c || !this.ruido) return;
    if (!this.continuo) {
      const s = c.createBufferSource(); s.buffer = this.ruido; s.loop = true;
      const filtro = c.createBiquadFilter(), ganho = c.createGain(); filtro.type = 'bandpass'; ganho.gain.value = 0;
      s.connect(filtro).connect(ganho).connect(c.destination); s.start(); this.continuo = { ganho, filtro };
    }
    this.continuo.filtro.frequency.value = tipo === 'ar' ? 4200 : 900;
    this.continuo.ganho.gain.setTargetAtTime(tipo === 'ar' ? 0.04 : 0.016, c.currentTime, 0.04);
  }
  alternar() { this.ligado = !this.ligado; if (!this.ligado) this.fundo(null); return this.ligado; }
}
export const som = new Som();
