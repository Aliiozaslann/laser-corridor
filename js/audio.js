/* LASER CORRIDOR — Web Audio ile sentezlenen ses efektleri (harici dosya yok) */
const Sfx = (() => {
  'use strict';
  let ctx = null, master = null, noiseBuf = null, drone = null, nitroNode = null;
  let droneAllowed = true;
  let enabled = localStorage.getItem('lc_sound') !== '0';
  const VOL = 0.55;
  const lastPlay = {};

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? VOL : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    master.connect(comp);
    comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  const ok = () => ctx && enabled && ctx.state === 'running';

  function throttle(name, gap) {
    const now = performance.now();
    if (lastPlay[name] && now - lastPlay[name] < gap * 1000) return false;
    lastPlay[name] = now;
    return true;
  }

  function tone(type, f0, f1, dur, vol, delay = 0, attack = 0.004) {
    if (!ok()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, ftype, f0, f1, delay = 0, q = 1) {
    if (!ok()) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = ftype;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  function fadeStop(node, t = 0.25) {
    const now = ctx.currentTime;
    node.g.gain.cancelScheduledValues(now);
    node.g.gain.setValueAtTime(Math.max(0.0001, node.g.gain.value), now);
    node.g.gain.exponentialRampToValueAtTime(0.0001, now + t);
    node.nodes.forEach(n => n.stop(now + t + 0.05));
  }

  // NITRO motoru: sürekli, keskin, yüksek perdeli motor sesi
  function nitro(on) {
    if (on) {
      if (!ctx || nitroNode || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.12);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 180;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(3200, t + 0.4); lp.Q.value = 5;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(90, t); o1.frequency.exponentialRampToValueAtTime(165, t + 0.35);
      o2.type = 'square'; o2.frequency.setValueAtTime(181, t); o2.frequency.exponentialRampToValueAtTime(331, t + 0.35);
      const wob = ctx.createOscillator(), wobG = ctx.createGain();
      wob.frequency.value = 22; wobG.gain.value = 6;
      wob.connect(wobG); wobG.connect(o1.frequency);
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf; ns.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 2400; nf.Q.value = 0.8;
      const ng = ctx.createGain(); ng.gain.value = 0.5;
      ns.connect(nf); nf.connect(ng); ng.connect(hp);
      o1.connect(hp); o2.connect(hp);
      hp.connect(lp); lp.connect(g); g.connect(master);
      o1.start(t); o2.start(t); wob.start(t); ns.start(t);
      nitroNode = { g, nodes: [o1, o2, wob, ns] };
    } else if (nitroNode && ctx) {
      fadeStop(nitroNode, 0.25);
      nitroNode = null;
    }
  }

  return {
    unlock: init,
    nitro,
    // Nitro ateşleme "whoosh"u
    nitroBoost() {
      noise(0.45, 0.22, 'bandpass', 600, 5000, 0, 1.5);
      tone('sawtooth', 120, 480, 0.3, 0.06);
    },
    // Enerji bitti
    nitroEmpty() {
      tone('square', 420, 140, 0.16, 0.06);
    },
    // "Arka Plan Uğultusu Kapalı" ekstrası
    setDroneAllowed(v) {
      droneAllowed = v;
      if (!v) this.stopDrone();
    },
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      localStorage.setItem('lc_sound', enabled ? '1' : '0');
      init();
      if (master) master.gain.setTargetAtTime(enabled ? VOL : 0, ctx.currentTime, 0.02);
      return enabled;
    },

    // Yukarı / zıplama: yükselen çift blip
    jump() {
      if (!throttle('jump', 0.07)) return;
      tone('square', 300, 760, 0.12, 0.09);
      tone('sine', 600, 1300, 0.1, 0.07, 0.01);
    },
    // Aşağı / eğilme: alçalan yumuşak ton
    duck() {
      if (!throttle('duck', 0.07)) return;
      tone('triangle', 520, 150, 0.15, 0.16);
      noise(0.08, 0.05, 'lowpass', 1200, 300);
    },
    // Lazer uyarısı: kısa çift bip
    warn() {
      if (!throttle('warn', 0.15)) return;
      tone('square', 1480, 1480, 0.06, 0.06);
      tone('square', 1480, 1480, 0.06, 0.06, 0.11);
    },
    // Lazer aktifleşmesi: elektrik "zap"
    zap() {
      if (!throttle('zap', 0.08)) return;
      noise(0.22, 0.16, 'bandpass', 4200, 700, 0, 3);
      tone('sawtooth', 1100, 90, 0.22, 0.07);
      tone('square', 60, 45, 0.18, 0.05);
    },
    // Yakın sıyrılma / bonus puan: parlak çan
    near(streak = 1) {
      if (!throttle('near', 0.06)) return;
      const k = Math.min(streak - 1, 6);
      const base = 880 * Math.pow(1.06, k);
      tone('sine', base, base, 0.12, 0.12);
      tone('sine', base * 1.5, base * 1.5, 0.18, 0.1, 0.07);
      tone('triangle', base * 2, base * 2.02, 0.2, 0.04, 0.07);
    },
    // Çarpışma: patlama + düşük gümbürtü
    crash() {
      noise(0.7, 0.5, 'lowpass', 3500, 80, 0, 0.7);
      noise(0.25, 0.25, 'highpass', 6000, 2000, 0, 0.7);
      tone('sine', 160, 35, 0.6, 0.45);
      tone('sawtooth', 420, 40, 0.35, 0.09);
    },
    click() {
      tone('sine', 700, 1100, 0.07, 0.1);
    },
    start() {
      [523, 659, 784, 1046].forEach((f, i) => tone('square', f, f, 0.09, 0.05, i * 0.06));
      noise(0.5, 0.08, 'bandpass', 400, 4000, 0, 2);
    },
    // Aşama (checkpoint) eşiği geçildi: kısa, yumuşak yükselen arpej
    checkpoint() {
      if (!throttle('checkpoint', 0.3)) return;
      [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 0.16, 0.09, i * 0.07));
      tone('sine', 1760, 1760, 0.3, 0.035, 0.21);
    },
    // Altın toplama: kısa, parlak iki notalı "çın" (art arda toplamada perde hafifçe yükselir)
    coin(chain = 1) {
      if (!throttle('coin', 0.035)) return;
      const k = Math.pow(1.03, Math.min(chain - 1, 10));
      tone('square', 988 * k, 988 * k, 0.06, 0.045);
      tone('square', 1319 * k, 1319 * k, 0.14, 0.045, 0.055);
      tone('sine', 2637 * k, 2637 * k, 0.12, 0.03, 0.055);
    },
    // Market: satın alma başarılı
    buy() {
      [659, 988, 1319, 1760].forEach((f, i) => tone('triangle', f, f, 0.12, 0.08, i * 0.055));
      tone('sine', 2637, 2637, 0.25, 0.03, 0.22);
    },
    // Yetersiz altın / kalkan yok
    denied() {
      if (!throttle('denied', 0.12)) return;
      tone('square', 220, 160, 0.12, 0.06);
      tone('square', 180, 120, 0.14, 0.05, 0.1);
    },
    // Kalkan açıldı: yükselen enerji uğultusu
    shieldOn() {
      tone('sine', 300, 1200, 0.35, 0.1);
      tone('triangle', 600, 2000, 0.3, 0.05, 0.05);
      noise(0.35, 0.06, 'bandpass', 800, 4000, 0, 4);
    },
    // Kalkan darbeyi emip kırıldı: cam kırılması + güm
    shieldBreak() {
      noise(0.35, 0.3, 'highpass', 7000, 2500, 0, 0.8);
      noise(0.5, 0.18, 'bandpass', 3000, 400, 0.02, 2);
      tone('sine', 900, 120, 0.4, 0.14);
      tone('triangle', 1800, 600, 0.2, 0.06, 0.03);
    },
    // Kalkan süresi doldu: alçalan sönme
    shieldOff() {
      tone('sine', 1100, 260, 0.35, 0.07);
      noise(0.25, 0.04, 'bandpass', 3000, 600, 0, 3);
    },
    // Kendi rekorunu geçti
    newBest() {
      if (!throttle('newBest', 0.5)) return;
      [784, 988, 1175, 1568].forEach((f, i) => tone('square', f, f, 0.1, 0.04, i * 0.065));
    },
    // Sekme değişimi / duraklatma: sesi askıya al, takılı ton kalmasın
    suspend() {
      if (ctx && ctx.state === 'running') { try { ctx.suspend().catch(() => {}); } catch (e) { /* yok say */ } }
    },
    resume() {
      if (ctx && ctx.state === 'suspended') { try { ctx.resume().catch(() => {}); } catch (e) { /* yok say */ } }
    },
    speedUp() {
      tone('sawtooth', 220, 880, 0.35, 0.05);
      tone('square', 440, 1760, 0.3, 0.03, 0.05);
    },
    startDrone() {
      if (!ctx || drone || !droneAllowed) return;
      const t = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 1.2);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      f.Q.value = 6;
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 0.25;
      lfoG.gain.value = 120;
      lfo.connect(lfoG);
      lfoG.connect(f.frequency);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.value = 55;
      o2.type = 'sawtooth'; o2.frequency.value = 55.6;
      o1.connect(f); o2.connect(f);
      f.connect(g);
      g.connect(master);
      o1.start(); o2.start(); lfo.start();
      drone = { g, nodes: [o1, o2, lfo] };
    },
    stopDrone() {
      if (!ctx || !drone) return;
      fadeStop(drone, 0.4);
      drone = null;
    },
  };
})();
