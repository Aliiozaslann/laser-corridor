/* =========================================================
   LASER CORRIDOR — 2D mobil uyumlu arcade
   Mantıksal çözünürlük: yükseklik 800, genişlik ekrana göre 360–560
   ========================================================= */
(() => {
  'use strict';

  // ---------- Sabitler ----------
  const H = 800;
  const CT = 120;            // koridor tavanı
  const CB = 742;            // koridor zemini
  const PX = 66;             // oyuncunun yatay konumu
  const PMAX = 540;          // maks. dikey hız
  const ACC = 3600;          // dikey ivme
  const DAMP = 9;            // bırakınca yavaşlama
  const STAND_H = 38;        // hitbox yüksekliği (ayakta)
  const DUCK_H = 18;         // hitbox yüksekliği (eğilmiş)
  const HB_W = 20;           // hitbox genişliği
  const BEAM_R = 4;          // lazer çarpışma yarıçapı
  const DUCK_Y = CB - 28;    // eğilme lazeri yüksekliği
  const NEAR = 11;           // yakın sıyrılma eşiği
  const NEAR_FOCUS = 19;     // "CLOSE Odaklı" ekstrasında eşik

  // ---------- NITRO ayarları (denge için buradan değiştirin) ----------
  const NITRO_MULT = 1.6;          // nitro aktifken koridor hız çarpanı
  const NITRO_RAMP = 6;            // hızlanma / yavaşlama yumuşaklığı (1/sn)
  const NITRO_DRAIN = 0.42;        // saniyede harcanan enerji (dolu bar ≈ 2.4 sn)
  const NITRO_FILL = 0.065;        // saniyede kendiliğinden dolum (boştan dolu ≈ 15 sn)
  const NITRO_FILL_FAST = 2;       // "Nitro Hızlı Dolum" ekstrasında dolum çarpanı
  const NITRO_CLOSE_GAIN = 0.12;   // her CLOSE sıyrılmasında eklenen enerji
  const NITRO_MIN_START = 0.12;    // nitroyu başlatmak için gereken min. enerji
  const NITRO_SCORE_MULT = 1.5;    // nitro sırasında mesafe puanı çarpanı
  const NITRO_START = 0.5;         // her koşunun başlangıç enerjisi

  // ---------- AŞAMA / CHECKPOINT ayarları ----------
  const STAGE_STEP = 500;          // aşama aralığı (0 – 500 – 1000 – 1500 ...)
  const STAGE_TICKS = 4;           // üst çubukta aynı anda görünen eşik sayısı
  const PTS_DIST = 40;             // 1 puan = 40 birim mesafe (score = scoreDist / 40 + bonus)
  const CP_SAFE_TIME = 0.7;        // checkpoint'ten dönüşte çarpışmasız güvenlik süresi (sn)
  const CP_ENTRY_GAP = 160;        // checkpoint'ten dönüşte ilk engele eklenen boş giriş koridoru (birim)

  // ---------- HIZ / ZORLUK eğrisi ----------
  const DIFF_DIST = 26000;         // zorluğun 1.0'a ulaştığı mesafe
  const SPEED_BASE = 230;          // başlangıç koridor hızı
  const SPEED_GAIN = 190;          // zorluk 1.0'da eklenen hız
  const CALM_KNEE = 0.6;           // "Sakin Başlangıç": bu zorluğa kadar eğri yumuşatılır
  const CALM_MIN = 0.65;           // "Sakin Başlangıç": başlangıçtaki eğim çarpanı
  const BREATH_KINDS = ['tunnel', 'doubleGate', 'flashBars', 'piston'];  // sonrasında kısa nefes payı
  const BEST_MIN = 50;             // rekor çizgisi / NEW BEST için min. BEST değeri
  const TOUCH_LEARN_T = 6;         // dokunmatik bölge geri bildiriminin belirgin olduğu ilk saniyeler

  // ---------- ALTIN (yolda toplanan) ayarları ----------
  const GOLD_INTERVAL = 5;         // ~her 5 sn'de bir altın fırsatı (oyun süresi)
  const GOLD_JITTER = 0.8;         // aralığa eklenen rastgele sapma (± sn) -> 4.2 – 5.8 sn
  const GOLD_RISKY = 0.7;          // altının desen içindeki riskli noktaya (lazere yakın) konma olasılığı
  const GOLD_VALUE = 10;           // her altının değeri
  const GOLD_R = 9;                // altın yarıçapı (çizim)
  const GOLD_PICK = 9;             // toplama toleransı (hitbox'a uzaklık)

  // ---------- KALKAN (yolda toplanan, otomatik giyilir) ayarları ----------
  const SHIELD_TIME = 5;           // kalkan süresi (sn) — üst bar bu sürede boşalır
  const SHIELD_FIRST = 9;          // koşu başında ilk kalkan öğesine kadar süre (sn)
  const SHIELD_INTERVAL = 18;      // sonraki kalkan öğeleri arası süre (sn)
  const SHIELD_JITTER = 4;         // ± sapma (sn)
  const SHIELD_GRACE = 0.6;        // kalkan kırılınca çarpışmasız toparlanma süresi (sn)

  // ---------- MARKET / KOSTÜMLER (fiyatlar) ----------
  const SKINS = [
    { id: 'classic', name: 'VARSAYILAN', price: 0, note: 'Mavi neon pilot zırhı' },
    { id: 'neon', name: 'SİBER / NEON', price: 150, note: 'Pembe-mor siber parıltı, neon iz' },
    { id: 'noel', name: 'NOEL KOSTÜMÜ', price: 500, note: 'Ponponlu şapka, pelerin, kar parıltısı' },  // Noel: 500 altın
    { id: 'champ', name: 'ALTIN / ŞAMPİYON', price: 1000, note: 'Altın zırh, taç ve şampiyon pırıltısı' },
  ];

  // ---------- Tek satırlık ekstralar ----------
  const EXTRAS = [
    ['checkpoint', '500\'LÜK AŞAMA KAYDI'],          // checkpoint: yanınca son 500'lük aşamadan devam
    ['calmStart', 'SAKİN BAŞLANGIÇ TEMPOSU'],
    ['vibrate', 'TİTREŞİM (MOBİL)'],
    ['fastNitro', 'NITRO HIZLI DOLUM'],
    ['wideHitbox', 'GENİŞ HITBOX TOLERANSI'],
    ['noDrone', 'ARKA PLAN UĞULTUSU KAPALI'],
    ['hiContrast', 'YÜKSEK KONTRAST LAZERLER'],
    ['closeFocus', 'CLOSE ODAKLI'],
  ];
  const EXTRA_DEFAULTS = { checkpoint: true, vibrate: true };
  let extras = {};
  try { extras = JSON.parse(localStorage.getItem('lc_extras') || '{}') || {}; } catch (e) { extras = {}; }
  for (const k in EXTRA_DEFAULTS) if (typeof extras[k] !== 'boolean') extras[k] = EXTRA_DEFAULTS[k];

  const COL = {
    red: '255,40,95',
    pink: '255,60,200',
    amber: '255,186,50',
    orange: '255,128,40',
    violet: '185,90,255',
    cyan: '70,240,255',
  };

  // ---------- DOM ----------
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    hud: $('hud'), score: $('score'), hudBest: $('hudBest'),
    title: $('title'), titleBest: $('titleBest'), play: $('playBtn'),
    over: $('over'), overScore: $('overScore'), overBest: $('overBest'), newBest: $('newBest'),
    retry: $('retryBtn'), menu: $('menuBtn'),
    pause: $('pause'), resume: $('resumeBtn'),
    sound: $('soundBtn'), nitro: $('nitroBtn'), extras: $('extras'),
    stageBar: $('stageBar'), stageFill: $('stageFill'), stageTicks: $('stageTicks'), stageNext: $('stageNext'),
    zero: $('zeroBtn'), overStage: $('overStage'),
    hudGold: $('hudGold'), titleGold: $('titleGold'), overGold: $('overGold'),
    shop: $('shop'), shopBtn: $('shopBtn'), shopClose: $('shopClose'), shopGold: $('shopGold'),
    skinList: $('skinList'), shopMsg: $('shopMsg'),
    options: $('options'), optionsBtn: $('optionsBtn'), optionsClose: $('optionsClose'),
    shieldBar: $('shieldBar'), shieldFill: $('shieldFill'), shieldTime: $('shieldTime'),
  };
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.body.classList.add('touch');
  // Dokunmatik tuş takımı (1. yerleşim): dokunmatik cihazda açık. Masaüstünde denemek için ?pad=1
  // >>> AYAR: ▲/▼ üst üste istenirse PAD_STACK = true (veya adres sonuna ?stack=1) <<<
  const QS = location.search;
  const padMode = isTouch || /[?&]pad=1\b/.test(QS);
  const PAD_STACK = /[?&]stack=1\b/.test(QS);
  const ctrlLayer = $('controls'), btnUp = $('btnUp'), btnDown = $('btnDown');
  if (padMode) document.body.classList.add('pad');
  if (PAD_STACK) document.body.classList.add('pad-stack');
  let ctrlStrip = false;      // dikey ekran: kontroller oyunun altındaki ayrı şeritte

  // ---------- Yardımcılar ----------
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = k => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- Durum ----------
  let W = 400, scale = 1, dpr = 1;
  let state = 'title';       // title | intro | play | dead
  let paused = false;
  let time = 0, stateT = 0, deadT = 0;
  let scroll = 0, speed = 170, dist = 0, diff = 0;
  let score = 0, bonus = 0, shownScore = -1, streak = 0, streakT = 0, level = 0;
  let best = +(localStorage.getItem('lc_best') || 0);
  let newBestRun = false, overShown = false, retryReady = false;
  let patterns = [], particles = [], popups = [], trail = [], dust = [];
  let spawnCursor = 0, lastGy = (CT + CB) / 2, lastAmp = 0, lastKind = '', firstPattern = true;
  let shake = 0, flash = 0, flashCol = '255,255,255', timeScale = 1;
  let vignette = null, ceilGrad = null, floorGrad = null, bgGrad = null, nitroEdge = null;
  let nitro = NITRO_START, nitroAmt = 0, nitroOn = false, nitroLock = false, nitroUiE = -1, scoreDist = 0;
  // aşama / checkpoint
  let cpReached = 0;          // bu koşuda geçilen en yüksek aşama (aktif checkpoint)
  let safeT = 0;              // checkpoint dönüşü güvenlik süresi
  let runT = 0;               // koşu başından beri geçen süre (dokunmatik öğretici geri bildirim)
  let bestBeaten = false;     // bu koşuda BEST geçildi mi
  let stageWinStart = -1;     // üst çubuğun gösterdiği pencerenin başlangıcı
  let ripples = [];           // dokunma halkaları
  // altın / market / kalkan
  let items = [], coinFx = [];        // yoldaki öğeler: { type: 'gold' | 'shield', x, y }
  let goldClock = 0, goldNext = GOLD_INTERVAL, goldPending = false;
  let shieldClock = 0, shieldNext = SHIELD_FIRST, shieldPending = false;
  let gold = Math.max(0, parseInt(localStorage.getItem('lc_gold'), 10) || 0);
  let runGold = 0, coinChain = 0, coinChainT = 0;
  let shopData = { owned: ['classic'], skin: 'classic' };
  try {
    const sd = JSON.parse(localStorage.getItem('lc_shop') || '{}') || {};
    if (Array.isArray(sd.owned)) shopData.owned = sd.owned.filter(id => SKINS.some(s => s.id === id));
    if (!shopData.owned.includes('classic')) shopData.owned.unshift('classic');
    if (typeof sd.skin === 'string' && shopData.owned.includes(sd.skin)) shopData.skin = sd.skin;
  } catch (e) { /* varsayılanlar */ }
  let menuPanel = null;       // ana menüde açık alt ekran: 'shop' | 'options' | null
  let shieldT = 0;            // kalan kalkan süresi (sn)
  let shieldBreakT = 0;       // kırılma animasyonu
  let shieldFadeT = 0;        // sönme animasyonu
  function saveGold() { try { localStorage.setItem('lc_gold', String(gold)); } catch (e) { /* yok say */ } }
  function saveShop() { try { localStorage.setItem('lc_shop', JSON.stringify(shopData)); } catch (e) { /* yok say */ } }

  const cpEnabled = () => extras.checkpoint !== false;
  const stageOf = s => Math.floor(Math.max(0, s) / STAGE_STEP) * STAGE_STEP;
  // Zorluk eğrisi: mesafe -> 0..1 ("Sakin Başlangıç" açıkken ilk kısım yumuşatılır)
  function diffAt(d) {
    const raw = Math.min(1, d / DIFF_DIST);
    if (!extras.calmStart || raw >= CALM_KNEE) return raw;
    return raw * (CALM_MIN + (1 - CALM_MIN) * raw / CALM_KNEE);
  }
  // dar (telefon) ekranlarda görüş mesafesi kısa olduğundan hız orantılı düşer
  const speedAt = d => (SPEED_BASE + SPEED_GAIN * d) * clamp(W / 480, 0.84, 1.05);
  // Hafif dokunsal geri bildirim (Titreşim ekstrası + destekleyen cihaz)
  function buzz(p) {
    if (!extras.vibrate || !isTouch || !navigator.vibrate) return;
    try { navigator.vibrate(p); } catch (e) { /* yok say */ }
  }

  const player = { x: PX, y: CB - 200, vy: 0, duck: 0, sx: 1, sy: 1, tilt: 0, prevDir: 0, thrustT: 0 };
  const keys = { up: false, down: false, nitro: false };
  const touch = { up: false, down: false, nitro: false };
  let lastDir = 0;

  // ---------- Boyutlandırma ----------
  const cssPx = (el, name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
  function resize() {
    // çentik / sistem çubukları: body'nin env(safe-area-inset-*) dolgusu kadar alanı kullanma
    // (body = position:fixed, 100dvh -> WebView'de adres/sistem çubuğu değişse de doğru yükseklik)
    const body = document.body;
    const cs = getComputedStyle(body);
    const px = v => parseFloat(v) || 0;
    const bw = body.clientWidth || window.innerWidth, bh = body.clientHeight || window.innerHeight;
    const vw = Math.max(200, bw - px(cs.paddingLeft) - px(cs.paddingRight));
    const vh = Math.max(200, bh - px(cs.paddingTop) - px(cs.paddingBottom));
    // Dikey ekranda dokunmatik tuşlar oyuncunun üstüne binmesin: alta ayrı şerit ayır.
    // Yatay ekranda yan boşluklar yeterli -> şerit yok, tuşlar köşelerde.
    ctrlStrip = padMode && vh >= vw;
    let ctrlH = 0;
    if (ctrlStrip) {
      const root = document.documentElement;
      const btn = cssPx(root, '--pad-btn'), gap = cssPx(root, '--pad-gap');
      const nit = cssPx(root, '--nitro-size'), bot = cssPx(root, '--pad-bottom');
      const need = Math.max(PAD_STACK ? btn * 2 + gap : btn, nit) + bot * 2;
      ctrlH = Math.round(Math.min(vh * 0.4, Math.max(cssPx(root, '--ctrl-h'), need)));
    }
    const gh = vh - ctrlH;
    W = Math.round(clamp(H * vw / gh, 360, 560));
    scale = Math.min(vw / W, gh / H);
    const cw = W * scale, ch = H * scale;
    stage.style.width = cw + 'px';
    stage.style.height = ch + 'px';
    stage.style.marginBottom = ctrlH + 'px';
    stage.style.setProperty('--s', scale.toFixed(4));
    document.documentElement.style.setProperty('--s', scale.toFixed(4));
    stage.classList.toggle('framed', !ctrlStrip && (vw - cw > 24 || vh - ch > 24));
    body.classList.toggle('strip', ctrlStrip);
    layoutControls(ctrlH, px(cs.paddingLeft), px(cs.paddingTop), vw, vh);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);

    bgGrad = ctx.createLinearGradient(0, CT, 0, CB);
    bgGrad.addColorStop(0, '#070a1c');
    bgGrad.addColorStop(0.5, '#0a0d24');
    bgGrad.addColorStop(1, '#060816');
    ceilGrad = ctx.createLinearGradient(0, 0, 0, CT);
    ceilGrad.addColorStop(0, '#020309');
    ceilGrad.addColorStop(1, '#0c1430');
    floorGrad = ctx.createLinearGradient(0, CB, 0, H);
    floorGrad.addColorStop(0, '#0c1430');
    floorGrad.addColorStop(1, '#020309');
    vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.75);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
    nitroEdge = ctx.createLinearGradient(0, 0, W, 0);
    nitroEdge.addColorStop(0, 'rgba(255,150,40,0.38)');
    nitroEdge.addColorStop(0.18, 'rgba(255,150,40,0)');
    nitroEdge.addColorStop(0.82, 'rgba(70,240,255,0)');
    nitroEdge.addColorStop(1, 'rgba(70,240,255,0.3)');

    if (!dust.length) {
      for (let i = 0; i < 55; i++) dust.push({ x: rnd(0, 560), y: rnd(CT, CB), z: Math.random(), tw: rnd(0, 6) });
    }
  }
  // Kontrol katmanını (position: fixed) yerleştir
  function layoutControls(ctrlH, padL, padT, vw, vh) {
    const r = stage.getBoundingClientRect();
    let x = r.left, y = r.top, w = r.width, h = r.height;          // masaüstü: oyun alanının üstü
    if (ctrlStrip) { y = r.bottom; h = ctrlH; }                      // dikey: oyunun hemen altı
    else if (padMode) { x = padL; y = padT; w = vw; h = vh; }        // yatay: tüm güvenli alan
    const st = ctrlLayer.style;
    st.left = x + 'px'; st.top = y + 'px'; st.width = w + 'px'; st.height = h + 'px';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => { setTimeout(resize, 120); setTimeout(resize, 450); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  resize();

  // =========================================================
  //  DESEN (LAZER ENGEL) ÜRETİCİ
  // =========================================================
  function beam(ox1, y1, ox2, y2, o = {}) {
    return {
      ox1, y1, ox2, y2,
      color: o.color || COL.red,
      warn: !!o.warn,
      active: !o.warn,
      m1: !!o.m1, m2: !!o.m2,
      ax: 0, ay: 0, bx: 0, by: 0, wp: 0, flashT: 0,
    };
  }

  function gateBeams(ox, gy, g, o = {}) {
    const c = o.color || COL.red;
    return [
      beam(ox, CT, ox, gy - g / 2, { color: c, warn: o.warn, m2: o.my }),
      beam(ox, gy + g / 2, ox, CB, { color: c, warn: o.warn, m1: o.my }),
    ];
  }

  const validRange = g => [CT + g / 2 + 10, CB - g / 2 - 10];
  const reachFor = dx => 0.5 * PMAX * dx / Math.max(speed, 1) - 10;

  function chooseGy(g, dx, amp = 0, fromGy = lastGy, fromAmp = lastAmp) {
    const [lo, hi] = validRange(g);
    const lo2 = lo + amp, hi2 = hi - amp;
    const r = Math.max(30, reachFor(dx) - amp - fromAmp);
    let gy = rnd(lo2, hi2);
    gy = clamp(gy, fromGy - r, fromGy + r);
    return clamp(gy, lo2, hi2);
  }

  const gapSize = d => lerp(205, 128, d) + rnd(-8, 22);

  const KINDS = [
    // ad, ağırlık, min zorluk
    ['gate', 3, 0],
    ['funnel', 2, 0.03],
    ['warnGate', 2.2, 0.06],
    ['flashBars', 2, 0.12],
    ['mover', 2.4, 0.16],
    ['duck', 1.4, 0.2],
    ['doubleGate', 2, 0.28],
    ['tunnel', 2, 0.36],
    ['piston', 1.6, 0.45],
  ];

  function chooseKind(d) {
    if (firstPattern) { firstPattern = false; return 'gate'; }
    const pool = KINDS.filter(k => d >= k[2] && !(k[0] === lastKind && k[0] !== 'gate'));
    let tot = 0;
    pool.forEach(k => (tot += k[1]));
    let r = Math.random() * tot;
    for (const k of pool) { r -= k[1]; if (r <= 0) return k[0]; }
    return 'gate';
  }

  function build(kind, d, dx, first) {
    const p = { kind, w: 0, pad: 0, beams: [], move: null, exitGy: lastGy, exitAmp: 0, trigX: 0, label: null, entryGy: null, spots: null };
    switch (kind) {
      case 'gate': {
        const g = first ? 240 : gapSize(d);
        const gy = chooseGy(g, dx);
        const warn = !first && d > 0.5 && Math.random() < 0.3; // giriş kapısı her zaman sabit
        p.beams = gateBeams(0, gy, g, { warn });
        p.trigX = PX + 40 + speed * 0.35;
        p.exitGy = gy;
        p.spots = [[0, gy + (Math.random() < 0.5 ? -1 : 1) * (g / 2 - 26)]];   // kapı kenarına yakın
        break;
      }
      case 'warnGate': {
        const g = gapSize(d);
        const gy = chooseGy(g, dx);
        p.beams = gateBeams(0, gy, g, { warn: true });
        p.trigX = PX + 40 + speed * lerp(0.45, 0.3, d);
        p.exitGy = gy;
        p.spots = [[0, gy + (Math.random() < 0.5 ? -1 : 1) * (g / 2 - 26)]];
        break;
      }
      case 'funnel': {
        const g = gapSize(d) + 6;
        const L = rnd(150, 230);
        if (Math.random() < 0.6) { // daralan huni
          const gy = chooseGy(g, dx + L * 0.8);
          p.beams = [
            beam(0, CT, L, gy - g / 2, { color: COL.pink }),
            beam(0, CB, L, gy + g / 2, { color: COL.pink }),
          ];
          p.exitGy = gy;
        } else {                   // açılan huni
          const gy = chooseGy(g, dx);
          p.beams = [
            beam(0, gy - g / 2, L, CT, { color: COL.pink }),
            beam(0, gy + g / 2, L, CB, { color: COL.pink }),
          ];
          p.exitGy = gy;
        }
        p.w = L;
        break;
      }
      case 'flashBars': {
        // Uzun yatay lazerler: önce kesikli uyarı, oyuncunun üstüne gelince aktifleşir.
        const L = rnd(330, 430);
        const band = lerp(170, 118, d) + rnd(0, 20);
        const gy = chooseGy(band, dx);
        const ys = [];
        const top = gy - band / 2, bot = gy + band / 2;
        let y = top;
        while (y > CT + 24) { ys.push(y); y -= rnd(85, 130); }
        y = bot;
        while (y < CB - 24) { ys.push(y); y += rnd(85, 130); }
        ys.forEach(yy => p.beams.push(beam(0, yy, L, yy, { color: COL.red, warn: true })));
        p.trigX = PX - rnd(30, 70);
        p.w = L;
        p.exitGy = gy;
        p.spots = [[L * 0.5, gy + (Math.random() < 0.5 ? -1 : 1) * (band / 2 - 30)]];
        break;
      }
      case 'mover': {
        const g = gapSize(d) + 12;
        const [lo, hi] = validRange(g);
        const amp = Math.min(lerp(50, 125, d) * rnd(0.8, 1.1), (hi - lo) / 2 - 6);
        const omega = Math.min(2.6, 185 / amp) * rnd(0.7, 1);
        const gy = chooseGy(g, dx, amp);
        p.move = { axis: 'y', amp, w: omega, ph: rnd(0, Math.PI * 2) };
        p.beams = gateBeams(0, gy, g, { my: true, color: COL.orange });
        p.exitGy = gy;
        p.exitAmp = amp;
        break;
      }
      case 'piston': {
        const g = gapSize(d) + 6;
        const gy = chooseGy(g, dx);
        const amp = lerp(40, 80, d);
        p.move = { axis: 'x', amp, w: rnd(1.8, 2.8), ph: rnd(0, Math.PI * 2) };
        p.beams = gateBeams(0, gy, g, { color: COL.orange });
        p.pad = amp;
        p.exitGy = gy;
        break;
      }
      case 'doubleGate': {
        const g = gapSize(d) + 8;
        const sep = rnd(140, 200);
        const gy1 = chooseGy(g, dx);
        const gy2 = chooseGy(g, sep, 0, gy1, 0);
        const warn2 = d > 0.55 && Math.random() < 0.5;
        p.beams = [...gateBeams(0, gy1, g), ...gateBeams(sep, gy2, g, { warn: warn2 })];
        p.trigX = PX + 40 + speed * 0.3 - sep;
        p.w = sep;
        p.exitGy = gy2;
        p.entryGy = gy1;
        p.spots = [[sep / 2, (gy1 + gy2) / 2], [sep, gy2 + (Math.random() < 0.5 ? -1 : 1) * (g / 2 - 28)]];
        break;
      }
      case 'tunnel': {
        // Kombine geçit: giriş kapısı + kayan koridor + çıkış kapısı
        const g = lerp(165, 125, d);
        const gy1 = chooseGy(g, dx);
        const [lo, hi] = validRange(g);
        let gy2 = rnd(lo, hi);
        if (Math.abs(gy2 - gy1) < 80) gy2 = gy1 + (gy1 < (lo + hi) / 2 ? 1 : -1) * rnd(90, 180);
        gy2 = clamp(gy2, lo, hi);
        const L1 = rnd(70, 130);
        const s = Math.max(80, Math.abs(gy2 - gy1) * speed / (0.42 * PMAX));
        const L2 = rnd(60, 110);
        const L = L1 + s + L2;
        const warn = d > 0.6 && Math.random() < 0.5;
        const c = COL.pink;
        const pts = [[0, gy1], [L1, gy1], [L1 + s, gy2], [L, gy2]];
        for (let i = 0; i < 3; i++) {
          const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
          p.beams.push(beam(x1, y1 - g / 2, x2, y2 - g / 2, { color: c, warn }));
          p.beams.push(beam(x1, y1 + g / 2, x2, y2 + g / 2, { color: c, warn }));
        }
        p.beams.push(...gateBeams(0, gy1, g, { color: c, warn }));
        p.beams.push(...gateBeams(L, gy2, g, { color: c, warn }));
        p.trigX = PX + 40 + speed * 0.4;
        p.w = L;
        p.exitGy = gy2;
        p.entryGy = gy1;
        p.spots = [[L1 + s / 2, (gy1 + gy2) / 2]];   // kayan tünel ortası
        break;
      }
      case 'duck': {
        // Zemine in + eğil: alçak lazer tavanı
        const L = rnd(150, 220);
        p.beams = [
          beam(0, CT, 0, DUCK_Y, { color: COL.violet }),
          beam(0, DUCK_Y, L, DUCK_Y, { color: COL.violet }),
        ];
        p.w = L;
        p.label = 'DUCK';
        p.exitGy = CB - 30;
        p.entryGy = CB - 30;
        p.spots = [[L * rnd(0.45, 0.75), CB - 9]];   // lazer tavanın altında: eğilerek alınır
        break;
      }
    }
    p.hasWarn = p.beams.some(b => b.warn);
    return p;
  }

  function spawnNext() {
    const d = state === 'title' ? 0.35 : diff;
    const first = firstPattern;
    const kind = chooseKind(d);
    let gap = speed * lerp(1.3, 0.85, d) + rnd(0, 70);
    if (kind === 'duck') gap = Math.max(gap, ((CB - 30 - lastGy + lastAmp) / (0.5 * PMAX)) * speed + 70);
    if (lastKind === 'duck') gap += 30;
    // yoğun desenlerden sonra ekranı okuyup tepki verebilmek için kısa nefes payı
    if (BREATH_KINDS.includes(lastKind)) gap += lerp(40, 70, d);
    const p = build(kind, d, gap, first);
    const gapStart = spawnCursor;
    p.x = spawnCursor + gap + p.pad;
    p.t = 0;
    p.passed = false;
    p.minD = 1e9;
    p.warned = false;
    p.zapped = false;
    p.dying = null;
    patterns.push(p);
    if (state === 'play' || state === 'intro') spawnGold(p, first, gapStart, gap);
    spawnCursor = p.x + p.w + p.pad;
    lastGy = p.exitGy;
    lastAmp = p.exitAmp;
    lastKind = kind;
  }

  // Öğe üretimi (zamanlayıcıyla): ~5 sn'de bir TEK altın, ~18 sn'de bir kalkan.
  // Altın çoğunlukla desen içinde lazere yakın riskli noktaya, aksi halde boşlukta
  // rotadan sapmayı gerektiren yüksekliğe konur. Kalkan boşlukta rota üzerine konur.
  function spawnGold(p, first, gapStart, gap) {
    if (first) return;
    const fromY = lastGy, toY = p.entryGy !== null ? p.entryGy : p.exitGy;
    const routeY = t => lerp(fromY, toY, t * t * (3 - 2 * t));
    let gapUsed = false;
    if (shieldPending && gap > 120) {
      items.push({ type: 'shield', x: gapStart + gap * 0.5, y: clamp(routeY(0.5), CT + 40, CB - 30), ph: rnd(0, 6) });
      shieldPending = false;
      gapUsed = true;
    }
    if (!goldPending) return;
    if (p.spots && (gapUsed || Math.random() < GOLD_RISKY)) {
      const [ox, y] = p.spots[Math.floor(Math.random() * p.spots.length)];
      items.push({ type: 'gold', x: p.x + ox, y, ph: rnd(0, 6) });
      goldPending = false;
    } else if (!gapUsed && gap > 110) {
      const y0 = routeY(0.5);
      const off = rnd(70, 130) * (y0 > (CT + CB) / 2 ? -1 : 1);
      items.push({ type: 'gold', x: gapStart + gap * 0.5, y: clamp(y0 + off, CT + 34, CB - 24), ph: rnd(0, 6) });
      goldPending = false;
    }
  }

  // =========================================================
  //  ÇARPIŞMA
  // =========================================================
  const cross = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  function segX(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1 = cross(cx, cy, dx, dy, ax, ay), d2 = cross(cx, cy, dx, dy, bx, by);
    const d3 = cross(ax, ay, bx, by, cx, cy), d4 = cross(ax, ay, bx, by, dx, dy);
    return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0);
  }
  function pointSegDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(ax + t * dx - px, ay + t * dy - py);
  }
  function pointRectDist(px, py, r) {
    const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
    const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
    return Math.hypot(dx, dy);
  }
  function segRectDist(ax, ay, bx, by, r) {
    if (pointRectDist(ax, ay, r) === 0 || pointRectDist(bx, by, r) === 0) return 0;
    const x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
    if (segX(ax, ay, bx, by, x0, y0, x1, y0) || segX(ax, ay, bx, by, x1, y0, x1, y1) ||
        segX(ax, ay, bx, by, x1, y1, x0, y1) || segX(ax, ay, bx, by, x0, y1, x0, y0)) return 0;
    return Math.min(
      pointSegDist(x0, y0, ax, ay, bx, by), pointSegDist(x1, y0, ax, ay, bx, by),
      pointSegDist(x1, y1, ax, ay, bx, by), pointSegDist(x0, y1, ax, ay, bx, by),
      pointRectDist(ax, ay, r), pointRectDist(bx, by, r)
    );
  }
  function hitbox() {
    // "Geniş Hitbox Toleransı": çarpışma alanı %20 daha küçük
    const k = extras.wideHitbox ? 0.8 : 1;
    const sh = STAND_H * k, dh = DUCK_H * k, w = HB_W * k;
    const h = sh - (sh - dh) * player.duck;
    return { x: player.x - w / 2, y: player.y - h, w, h };
  }

  // =========================================================
  //  PARÇACIKLAR & YAZILAR
  // =========================================================
  function emit(x, y, n, o = {}) {
    for (let i = 0; i < n && particles.length < 700; i++) {
      const a = o.angle !== undefined ? o.angle + rnd(-(o.spread || Math.PI), o.spread || Math.PI) : rnd(0, Math.PI * 2);
      const v = rnd(o.vmin || 40, o.vmax || 220);
      const life = rnd(o.lmin || 0.25, o.lmax || 0.7);
      particles.push({
        x, y, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v + (o.vy || 0),
        life, max: life, color: o.color || COL.cyan, size: rnd(o.smin || 1.5, o.smax || 3.5),
        drag: o.drag !== undefined ? o.drag : 2.5, grav: o.grav || 0, world: o.world !== false,
      });
    }
  }
  function popup(x, y, text, color = COL.cyan, size = 20) {
    popups.push({ x, y, text, color, size, life: 0.9, max: 0.9 });
  }

  // =========================================================
  //  OYUN AKIŞI
  // =========================================================
  // startScore > 0 ise checkpoint'ten başlar: puan, mesafe ve zorluk aynı noktaya senkronlanır
  function resetRun(startScore = 0) {
    const s0 = stageOf(startScore);
    bonus = 0; streak = 0; streakT = 0;
    scoreDist = s0 * PTS_DIST;          // score = scoreDist / PTS_DIST  -> tam olarak s0
    dist = s0 * PTS_DIST;               // zorluk eğrisi aynı mesafeden devam eder
    score = s0; shownScore = -1;
    diff = diffAt(dist);
    speed = speedAt(diff);
    level = Math.floor(diff * 5);       // checkpoint'te sahte "SPEED UP" çıkmasın
    cpReached = s0;
    safeT = s0 > 0 ? CP_SAFE_TIME : 0;
    runT = 0;
    bestBeaten = best < BEST_MIN || s0 > best;
    ui.hudBest.classList.toggle('beat', false);
    stageWinStart = -1;
    ripples = [];
    nitro = NITRO_START; nitroAmt = 0; nitroOn = false; nitroLock = false;
    items = []; coinFx = []; runGold = 0; coinChain = 0; coinChainT = 0;
    goldClock = 0; goldNext = GOLD_INTERVAL + rnd(-GOLD_JITTER, GOLD_JITTER); goldPending = false;
    shieldClock = 0; shieldNext = SHIELD_FIRST; shieldPending = false;
    shieldT = 0; shieldBreakT = 0; shieldFadeT = 0;
    updateShieldUI();
    newBestRun = false;
    player.y = (CT + CB) / 2 + 30;
    player.vy = 0; player.duck = 0; player.sx = 1; player.sy = 1; player.tilt = 0; player.prevDir = 0;
    trail = [];
    popups = [];
    lastGy = player.y - STAND_H / 2;
    lastAmp = 0;
    lastKind = '';
    firstPattern = true;                // ilk desen her zaman geniş, sabit giriş kapısı
    spawnCursor = W - 120 + (s0 > 0 ? CP_ENTRY_GAP : 0);
    timeScale = 1;
    updateStageUI(true);
  }

  function startGame() {
    if (state !== 'title' || menuPanel) return;
    Sfx.unlock();
    Sfx.resume();
    Sfx.click();
    Sfx.start();
    ui.title.classList.add('leaving');
    setTimeout(() => { ui.title.classList.remove('show'); }, 50);
    patterns.forEach(p => (p.dying = 0.45));
    resetRun();
    player.x = -40;
    state = 'intro';
    stateT = 0;
    ui.hud.classList.add('show');
    Sfx.startDrone();
  }

  // fromZero: "0'DAN BAŞLA" — aksi halde aktif aşamadan (checkpoint) devam
  function retry(fromZero = false) {
    if (state !== 'dead' || !retryReady) return;
    Sfx.unlock();
    Sfx.resume();
    Sfx.click();
    ui.over.classList.remove('show');
    // aktif lazer / çakışma kalıntılarını temizle (sönerken çarpışma yok)
    patterns.forEach(p => (p.dying = Math.min(p.dying === null ? 0.25 : p.dying, 0.25)));
    particles = [];
    const from = !fromZero && cpEnabled() ? cpReached : 0;
    resetRun(from);
    player.x = PX;
    state = 'play';
    stateT = 0;
    flash = 0.35; flashCol = from > 0 ? COL.amber : COL.cyan;
    emit(player.x, player.y - 20, 30, { color: COL.cyan, vmax: 260 });
    if (from > 0) popup(W / 2, CT + 70, `CHECKPOINT ${from}`, COL.amber, 24);
    ui.hud.classList.add('show');
    Sfx.start();
    Sfx.startDrone();
  }

  function toMenu() {
    if (state !== 'dead') return;
    Sfx.click();
    ui.over.classList.remove('show');
    ui.hud.classList.remove('show');
    ui.title.classList.remove('leaving');
    ui.title.classList.add('show');
    ui.titleBest.textContent = best;
    updateGoldUI();
    state = 'title';
    stateT = 0;
    firstPattern = false;
  }

  function die() {
    if (state !== 'play') return;
    state = 'dead';
    deadT = 0;
    overShown = false;
    retryReady = false;
    shake = 18;
    flash = 0.9; flashCol = '255,80,120';
    timeScale = 0.2;
    const cy = player.y - 20;
    emit(player.x, cy, 70, { color: COL.cyan, vmin: 80, vmax: 520, lmin: 0.4, lmax: 1.2, smin: 2, smax: 5, drag: 1.6 });
    emit(player.x, cy, 50, { color: COL.red, vmin: 60, vmax: 420, lmin: 0.3, lmax: 0.9, drag: 2 });
    emit(player.x, cy, 25, { color: '255,255,255', vmin: 100, vmax: 600, lmin: 0.15, lmax: 0.4, smin: 1, smax: 2.5 });
    Sfx.crash();
    Sfx.stopDrone();
    saveGold();
    nitroOn = false;
    Sfx.nitro(false);
    buzz([45, 30, 70]);
    if (score > best) {
      best = score;
      newBestRun = true;
      localStorage.setItem('lc_best', best);
    }
  }

  function showOver() {
    overShown = true;
    ui.overScore.textContent = score;
    ui.overBest.textContent = best;
    ui.newBest.classList.toggle('on', newBestRun);
    ui.overGold.innerHTML = `<i class="coin-ico"></i>+${runGold} ALTIN &nbsp;·&nbsp; TOPLAM ${gold}`;
    // aktif aşamadan devam / 0'dan başla seçenekleri
    const cp = cpEnabled() ? cpReached : 0;
    ui.retry.querySelector('span').textContent = cp > 0 ? `${cp}'DEN DEVAM ET` : 'RETRY';
    ui.retry.classList.toggle('cp', cp > 0);
    ui.zero.classList.toggle('on', cp > 0);
    ui.overStage.textContent = cp > 0 ? `◆ AKTİF AŞAMA ${cp}` : (cpEnabled() ? `◇ SONRAKİ AŞAMA ${STAGE_STEP}` : '');
    ui.overStage.classList.toggle('on', cpEnabled());
    ui.retry.classList.add('wait');
    ui.zero.classList.add('wait');
    // animasyonu yeniden başlat
    void ui.retry.offsetWidth;
    ui.over.classList.add('show');
    ui.hud.classList.remove('show');
  }

  function setPaused(v) {
    if (v && state !== 'play' && state !== 'intro') return;
    if (v === paused) return;
    paused = v;
    // girdileri ve nitro'yu temiz bırak, sesi askıya al (takılı kalan ton olmasın)
    releaseInputs();
    nitroOn = false; nitroAmt = 0;
    ui.nitro.classList.remove('on');
    if (v) { Sfx.nitro(false); Sfx.suspend(); } else { Sfx.resume(); }
    ui.pause.classList.toggle('show', v);
    if (!v) last = performance.now();
  }

  function nearMiss(p) {
    streak = streakT > 0 ? streak + 1 : 1;
    const focus = !!extras.closeFocus;
    streakT = focus ? 3 : 2.2;
    const pts = (focus ? 8 : 5) * Math.min(streak, focus ? 8 : 5);
    if (state === 'play') nitro = Math.min(1, nitro + NITRO_CLOSE_GAIN);
    bonus += pts;
    const txt = streak > 1 ? `CLOSE x${streak}  +${pts}` : `CLOSE  +${pts}`;
    popup(player.x + 30, player.y - 60, txt, COL.amber, 18 + Math.min(streak, 5) * 1.5);
    emit(player.x, player.y - 20, 14, { color: COL.amber, vmin: 60, vmax: 200, lmin: 0.2, lmax: 0.5 });
    Sfx.near(streak);
    ui.score.classList.remove('pop');
    void ui.score.offsetWidth;
    ui.score.classList.add('pop');
  }

  // =========================================================
  //  ALTIN
  // =========================================================
  function updateGoldUI() {
    ui.hudGold.textContent = gold;
    ui.titleGold.textContent = gold;
    ui.shopGold.textContent = gold;
  }
  function collectCoin(c) {
    gold += GOLD_VALUE; runGold += GOLD_VALUE;
    coinChain = coinChainT > 0 ? coinChain + 1 : 1;
    coinChainT = 0.6;
    saveGold();
    emit(c.x, c.y, 9, { color: COL.amber, vmin: 50, vmax: 190, lmin: 0.15, lmax: 0.4, smin: 1.2, smax: 3 });
    emit(c.x, c.y, 4, { color: '255,255,230', vmin: 30, vmax: 120, lmin: 0.1, lmax: 0.25, smin: 1, smax: 2 });
    coinFx.push({ x: c.x, y: c.y, t: 0, col: '255,210,90' });
    if (coinFx.length > 12) coinFx.shift();
    popup(c.x + 10, c.y - 18, `+${GOLD_VALUE}`, COL.amber, 18);
    Sfx.coin(coinChain);
    ui.hudGold.textContent = gold;
    ui.hudGold.classList.remove('pop');
    void ui.hudGold.offsetWidth;
    ui.hudGold.classList.add('pop');
  }
  // Yoldaki öğeler: zamanlayıcılar, akış ve toplama
  function updateItems(dt, sdx) {
    if (coinChainT > 0) coinChainT -= dt;
    const playing = state === 'play';
    if (playing) {
      goldClock += dt;
      if (goldClock >= goldNext) {
        goldClock -= goldNext;
        goldNext = GOLD_INTERVAL + rnd(-GOLD_JITTER, GOLD_JITTER);
        goldPending = true;
      }
      // kalkan zamanlayıcısı kalkan aktifken ve yolda zaten bir kalkan varken bekler
      if (shieldT <= 0 && !shieldPending && !items.some(it => it.type === 'shield')) {
        shieldClock += dt;
        if (shieldClock >= shieldNext) {
          shieldClock = 0;
          shieldNext = SHIELD_INTERVAL + rnd(-SHIELD_JITTER, SHIELD_JITTER);
          shieldPending = true;
        }
      }
    }
    const hb = playing ? hitbox() : null;
    if (hb) { hb.w += sdx; } // hızlı akışta öğeyi atlamamak için süpürülen alan
    for (let i = items.length - 1; i >= 0; i--) {
      const c = items[i];
      c.x -= sdx;
      if (c.x < -24) { items.splice(i, 1); continue; }
      const pick = c.type === 'shield' ? GOLD_PICK + 4 : GOLD_PICK;
      if (hb && pointRectDist(c.x, c.y, hb) < pick) {
        items.splice(i, 1);
        if (c.type === 'shield') pickShield(c); else collectCoin(c);
      }
    }
    for (let i = coinFx.length - 1; i >= 0; i--) {
      const f = coinFx[i];
      f.t += dt; f.x -= sdx;
      if (f.t > 0.35) coinFx.splice(i, 1);
    }
  }

  // =========================================================
  //  KALKAN — yolda toplanır, hiçbir tuşa basmadan otomatik giyilir.
  //  Kural: 5 sn aktif; bu sürede ilk lazer darbesini emip kırılır
  //  (çarpan lazer yok olur + 0.6 sn güvenli toparlanma). Darbe almazsa
  //  üstteki bar sıfıra indiğinde kendiliğinden söner.
  // =========================================================
  function updateShieldUI() {
    const on = shieldT > 0;
    if (ui.shieldBar.classList.contains('on') !== on) ui.shieldBar.classList.toggle('on', on);
    if (on) {
      ui.shieldFill.style.width = (shieldT / SHIELD_TIME * 100).toFixed(1) + '%';
      ui.shieldTime.textContent = shieldT.toFixed(1) + 's';
      ui.shieldBar.classList.toggle('low', shieldT < 1.2);
    }
  }
  function pickShield(c) {
    shieldT = SHIELD_TIME;              // otomatik giyilir
    shieldBreakT = 0; shieldFadeT = 0;
    const hh = 46 * (1 - 0.48 * player.duck);
    emit(player.x, player.y - hh / 2, 26, { color: COL.cyan, vmin: 120, vmax: 280, lmin: 0.2, lmax: 0.45 });
    coinFx.push({ x: c.x, y: c.y, t: 0, col: COL.cyan });
    popup(W / 2, CT + 150, 'KALKAN AKTİF · 1 DARBE KORUR', COL.cyan, 20);
    flash = Math.max(flash, 0.14); flashCol = COL.cyan;
    Sfx.shieldOn();
    buzz(15);
    updateShieldUI();
  }
  function shieldAbsorb(p, b) {
    shieldT = 0;
    shieldBreakT = 0.5;
    safeT = Math.max(safeT, SHIELD_GRACE);   // kısa güvenli toparlanma
    p.dying = 0.3;                            // çarpan lazer deseni dağılır
    for (const q of p.beams) {
      for (let k = 0; k < 5; k++) {
        const t = Math.random();
        emit(lerp(q.ax, q.bx, t), lerp(q.ay, q.by, t), 2, { color: q.color, vmin: 60, vmax: 260, lmin: 0.2, lmax: 0.5 });
      }
    }
    const hh = 46 * (1 - 0.48 * player.duck);
    emit(player.x, player.y - hh / 2, 40, { color: COL.cyan, vmin: 140, vmax: 420, lmin: 0.25, lmax: 0.6, smin: 2, smax: 4.5, drag: 2 });
    emit(player.x, player.y - hh / 2, 14, { color: '255,255,255', vmin: 100, vmax: 360, lmin: 0.12, lmax: 0.3 });
    popup(W / 2, CT + 120, 'KALKAN KIRILDI!', COL.cyan, 22);
    shake = Math.max(shake, 10);
    flash = Math.max(flash, 0.35); flashCol = COL.cyan;
    timeScale = Math.min(timeScale, 0.45);
    Sfx.shieldBreak();
    buzz([20, 30, 20]);
    updateShieldUI();
  }
  function updateShield(dt) {
    if (shieldBreakT > 0) shieldBreakT = Math.max(0, shieldBreakT - dt);
    if (shieldFadeT > 0) shieldFadeT = Math.max(0, shieldFadeT - dt);
    if (state !== 'play') return;
    if (shieldT > 0) {
      shieldT -= dt;
      if (shieldT <= 0) {
        shieldT = 0;
        shieldFadeT = 0.4;
        const hh = 46 * (1 - 0.48 * player.duck);
        emit(player.x, player.y - hh / 2, 16, { color: COL.cyan, vmin: 40, vmax: 140, lmin: 0.2, lmax: 0.45 });
        Sfx.shieldOff();
        updateShieldUI();
      } else {
        updateShieldUI();
      }
    }
  }

  // =========================================================
  //  GÜNCELLEME
  // =========================================================
  function inputDir() {
    const up = keys.up || touch.up, down = keys.down || touch.down;
    if (up && down) return lastDir;
    if (up) return -1;
    if (down) return 1;
    return 0;
  }

  function updatePlayer(dt) {
    const P = player;
    if (state === 'intro') {
      const k = clamp(stateT / 0.7, 0, 1);
      P.x = lerp(-40, PX, 1 - Math.pow(1 - k, 3));
      if (k >= 1) { state = 'play'; stateT = 0; }
    }
    const dir = inputDir();
    if (dir === -1 && P.prevDir !== -1) {
      P.vy = Math.min(P.vy, -330);
      P.sy = 1.28; P.sx = 0.8;
      Sfx.jump();
      emit(P.x, P.y, 8, { color: COL.cyan, angle: Math.PI / 2, spread: 0.6, vmin: 80, vmax: 220, lmin: 0.15, lmax: 0.35 });
    }
    if (dir === 1 && P.prevDir !== 1) {
      P.vy = Math.max(P.vy, 240);
      P.sy = 0.8; P.sx = 1.2;
      Sfx.duck();
    }
    P.prevDir = dir;

    if (dir === -1) P.vy = Math.max(P.vy - ACC * dt, -PMAX);
    else if (dir === 1) P.vy = Math.min(P.vy + ACC * dt, PMAX);
    else P.vy *= Math.exp(-DAMP * dt);

    P.y += P.vy * dt;
    const minY = CT + STAND_H + 6;
    if (P.y > CB) {
      if (P.vy > 260) {
        P.sy = 0.72; P.sx = 1.25;
        emit(P.x, CB, 10, { color: '140,200,255', angle: -Math.PI / 2, spread: 1.2, vmin: 40, vmax: 160, lmin: 0.2, lmax: 0.4 });
      }
      P.y = CB; P.vy = 0;
    }
    if (P.y < minY) {
      if (P.vy < -260) { P.sy = 0.8; P.sx = 1.15; }
      P.y = minY; P.vy = 0;
    }

    P.duck += ((dir === 1 ? 1 : 0) - P.duck) * Math.min(1, dt * 24);
    P.sx += (1 - P.sx) * Math.min(1, dt * 10);
    P.sy += (1 - P.sy) * Math.min(1, dt * 10);
    P.tilt += (clamp(P.vy / PMAX * 0.3, -0.3, 0.3) - P.tilt) * Math.min(1, dt * 10);

    // itici alev
    P.thrustT -= dt;
    if (P.thrustT <= 0) {
      P.thrustT = dir === -1 ? 0.012 : 0.05;
      const strong = dir === -1;
      emit(P.x - 4, P.y - 2, 1, {
        color: strong ? '120,250,255' : '60,160,255', angle: Math.PI * 0.6, spread: 0.35,
        vmin: strong ? 160 : 60, vmax: strong ? 300 : 120, lmin: 0.12, lmax: strong ? 0.35 : 0.22, smin: 1.5, smax: strong ? 4 : 2.5,
      });
    }
    // nitro arka alevi: geriye doğru yoğun, sıcak itici
    if (nitroAmt > 0.05) {
      const n = nitroAmt > 0.6 ? 3 : 1;
      const hh = 46 * (1 - 0.48 * P.duck);
      emit(P.x - 14, P.y - hh * 0.45 + rnd(-6, 6), n, {
        color: Math.random() < 0.35 ? '255,250,220' : '255,150,40', angle: Math.PI, spread: 0.22,
        vmin: 260, vmax: 520, lmin: 0.1, lmax: 0.3, smin: 2, smax: 5, drag: 3,
      });
    }
    // Noel kostümü: ponpondan dökülen küçük kar parıltıları (nitroda yoğunlaşır)
    if (shopData.skin === 'champ' && Math.random() < 0.1 + 0.4 * nitroAmt) {
      emit(P.x + rnd(-12, 12), P.y - rnd(0, 40), 1, { color: '255,220,110', vmin: 20, vmax: 80, lmin: 0.2, lmax: 0.5, smin: 1, smax: 2.2 });
    }
    if (shopData.skin === 'noel' && Math.random() < 0.12 + 0.5 * nitroAmt) {
      const hh = 46 * (1 - 0.48 * P.duck);
      emit(P.x - 14 - 12 * nitroAmt, P.y - hh - 14, 1, {
        color: '255,255,255', angle: Math.PI * 0.85, spread: 0.5, vmin: 30, vmax: 110 + 200 * nitroAmt,
        lmin: 0.25, lmax: 0.6, smin: 1, smax: 2.2, grav: 60,
      });
    }
    if (P.duck > 0.6 && P.y >= CB - 1 && Math.random() < 0.5) {
      emit(P.x - 10, CB - 1, 1, { color: '185,120,255', angle: Math.PI, spread: 0.3, vmin: 80, vmax: 200, lmin: 0.1, lmax: 0.3, smin: 1, smax: 2.5 });
    }
  }

  function updatePatterns(gdt, sdx) {
    const playing = state === 'play';
    const hb = playing ? hitbox() : null;
    for (let i = patterns.length - 1; i >= 0; i--) {
      const p = patterns[i];
      p.x -= sdx;
      p.t += gdt;
      if (p.dying !== null) {
        p.dying -= gdt;
        if (p.dying <= 0) { patterns.splice(i, 1); continue; }
      }
      let ox = 0, oy = 0;
      if (p.move) {
        const v = p.move.amp * Math.sin(p.move.w * p.t + p.move.ph);
        if (p.move.axis === 'x') ox = v; else oy = v;
      }
      if (p.hasWarn && !p.warned && p.x < W) {
        p.warned = true;
        if (playing) Sfx.warn();
      }
      for (const b of p.beams) {
        b.ax = p.x + b.ox1 + ox; b.bx = p.x + b.ox2 + ox;
        b.ay = b.y1 + (b.m1 ? oy : 0); b.by = b.y2 + (b.m2 ? oy : 0);
        if (b.warn && !b.active) {
          b.wp = clamp(1 - (p.x - p.trigX) / Math.max(1, W + 10 - p.trigX), 0, 1);
          if (p.x <= p.trigX) {
            b.active = true;
            b.flashT = 0.3;
            for (let k = 0; k < 6; k++) {
              const t = Math.random();
              emit(lerp(b.ax, b.bx, t), lerp(b.ay, b.by, t), 2, { color: b.color, vmin: 40, vmax: 200, lmin: 0.15, lmax: 0.4 });
            }
            if (!p.zapped) {
              p.zapped = true;
              if (playing && p.x < W) { Sfx.zap(); shake = Math.max(shake, 3); }
            }
          }
        }
        if (b.flashT > 0) b.flashT -= gdt;
        // duvar kıvılcımları
        if (b.active && Math.random() < 0.06) {
          const ex = Math.random() < 0.5;
          const x = ex ? b.ax : b.bx, y = ex ? b.ay : b.by;
          if (x > -10 && x < W + 10) emit(x, y, 1, { color: b.color, vmin: 30, vmax: 140, lmin: 0.1, lmax: 0.35, smin: 1, smax: 2.5 });
        }
      }

      // çarpışma & yakın sıyrılma
      // checkpoint dönüşündeki güvenlik payında (safeT) çarpışma yok
      if (playing && p.dying === null && safeT <= 0) {
        for (const b of p.beams) {
          if (!b.active) continue;
          if (Math.min(b.ax, b.bx) - 40 > hb.x + hb.w || Math.max(b.ax, b.bx) + 40 < hb.x) continue;
          const dd = segRectDist(b.ax, b.ay, b.bx, b.by, hb) - BEAM_R;
          if (dd < 0) {
            // KALKAN kuralı: kalkan aktifken ilk lazer darbesi emilir, kalkan kırılır,
            // çarpan lazer deseni yok olur ve kısa bir güvenli toparlanma süresi verilir.
            if (shieldT > 0) { shieldAbsorb(p, b); break; }
            die(); return;
          }
          if (dd < p.minD) p.minD = dd;
        }
        if (p.dying === null && !p.passed && p.x + p.w + p.pad < PX - HB_W) {
          p.passed = true;
          if (p.minD < (extras.closeFocus ? NEAR_FOCUS : NEAR)) nearMiss(p);
        }
      }
      if (p.x + p.w + p.pad + 80 < 0) patterns.splice(i, 1);
    }
  }

  // NITRO: basılı tutunca hızlanma, enerji kendiliğinden dolar.
  // Gerçek dt ile çalışır (ağır çekimden etkilenmez); dt döngüde 0.05 ile sınırlı.
  function updateNitro(dt) {
    const held = keys.nitro || touch.nitro;
    if (!held) nitroLock = false;
    if (state === 'play') {
      if (nitroOn) {
        if (!held || nitro <= 0) {
          nitroOn = false;
          if (nitro <= 0) { nitroLock = true; Sfx.nitroEmpty(); }
        }
      } else if (held && !nitroLock && nitro >= NITRO_MIN_START) {
        nitroOn = true;
        Sfx.nitroBoost();
        buzz(12);
        flash = Math.max(flash, 0.14); flashCol = COL.orange;
        shake = Math.max(shake, 4);
        emit(player.x - 10, player.y - 18, 16, { color: '255,170,60', angle: Math.PI, spread: 0.5, vmin: 200, vmax: 480, lmin: 0.15, lmax: 0.4 });
      }
      if (nitroOn) nitro = Math.max(0, nitro - NITRO_DRAIN * dt);
      else nitro = Math.min(1, nitro + NITRO_FILL * (extras.fastNitro ? NITRO_FILL_FAST : 1) * dt);
    } else {
      nitroOn = false;
    }
    nitroAmt += ((nitroOn ? 1 : 0) - nitroAmt) * Math.min(1, dt * NITRO_RAMP);
    if (nitroAmt < 0.001) nitroAmt = 0;
    if (nitroOn) shake = Math.max(shake, 1.3 * nitroAmt);
    Sfx.nitro(nitroOn);

    const e = Math.round(nitro * 60) / 60;
    if (e !== nitroUiE) {
      nitroUiE = e;
      ui.nitro.style.setProperty('--e', e.toFixed(3));
      ui.nitro.classList.toggle('ready', nitro >= NITRO_MIN_START);
    }
    if (ui.nitro.classList.contains('on') !== nitroOn) ui.nitro.classList.toggle('on', nitroOn);
  }

  function update(dt) {
    time += dt;
    stateT += dt;

    if (state === 'dead') {
      deadT += dt;
      if (!overShown && deadT > 0.15) showOver();
      if (!retryReady && deadT >= 0.5) { retryReady = true; ui.retry.classList.remove('wait'); ui.zero.classList.remove('wait'); }
    }

    timeScale += (1 - timeScale) * Math.min(1, dt * (state === 'dead' ? 1.5 : 4));
    const gdt = dt * timeScale;

    if (state === 'play' || state === 'intro') {
      runT += dt;
      if (safeT > 0 && state === 'play') safeT = Math.max(0, safeT - dt);
      diff = diffAt(dist);
      speed = speedAt(diff);
      const lv = Math.floor(diff * 5);
      if (lv > level && state === 'play') {
        level = lv;
        popup(W / 2, CT + 70, lv >= 5 ? 'MAX SPEED' : 'SPEED UP', COL.pink, 26);
        Sfx.speedUp();
        flash = 0.15; flashCol = COL.pink;
      }
    } else if (state === 'title') {
      speed += (170 - speed) * Math.min(1, dt * 2);
    } else if (state === 'dead') {
      speed *= Math.exp(-2.5 * gdt);
    }

    updateNitro(dt);
    const sdx = speed * (1 + (NITRO_MULT - 1) * nitroAmt) * gdt;
    scroll += sdx;
    if (state === 'play') {
      dist += sdx;
      scoreDist += sdx * (nitroOn ? NITRO_SCORE_MULT : 1);
    }
    spawnCursor -= sdx;
    while (spawnCursor < W + 420) spawnNext();

    if (state === 'play' || state === 'intro') updatePlayer(gdt);
    updateShield(dt);
    updatePatterns(gdt, sdx);
    updateItems(dt, sdx);

    // iz
    if (state === 'play' || state === 'intro') {
      for (const t of trail) t.x -= sdx;
      const h = STAND_H - (STAND_H - DUCK_H) * player.duck;
      trail.push({ x: player.x, y: player.y - h * 0.5 });
      if (trail.length > 20) trail.shift();
    } else if (trail.length) {
      trail.shift();
    }

    // parçacıklar
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= gdt;
      if (q.life <= 0) { particles.splice(i, 1); continue; }
      const dr = Math.exp(-q.drag * gdt);
      q.vx *= dr; q.vy = q.vy * dr + q.grav * gdt;
      q.x += q.vx * gdt - (q.world ? sdx : 0);
      q.y += q.vy * gdt;
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const q = popups[i];
      q.life -= dt;
      q.y -= 40 * dt;
      if (q.life <= 0) popups.splice(i, 1);
    }
    for (const d of dust) {
      d.x -= sdx * (0.15 + d.z * 0.7);
      if (d.x < -5) { d.x = W + rnd(0, 40); d.y = rnd(CT + 5, CB - 5); d.z = Math.random(); }
    }

    if (streakT > 0) streakT -= dt;
    shake = Math.max(0, shake - dt * 45);
    flash = Math.max(0, flash - dt * 2.4);

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].t += dt;
      if (ripples[i].t > 0.45) ripples.splice(i, 1);
    }
    if (ui.nitro.classList.contains('learn') !== (padMode && state === 'play' && runT < TOUCH_LEARN_T)) {
      ui.nitro.classList.toggle('learn');
      document.body.classList.toggle('learn', ui.nitro.classList.contains('learn'));
    }

    score = Math.floor(scoreDist / PTS_DIST) + bonus;
    if (state === 'play') {
      // aşama eşiği geçildi -> aktif checkpoint
      const stg = stageOf(score);
      if (stg > cpReached) {
        cpReached = stg;
        popup(W / 2, CT + 96, cpEnabled() ? `CHECKPOINT ${stg}` : `STAGE ${stg}`, COL.amber, 24);
        Sfx.checkpoint();
        buzz([18, 40, 18]);
        flash = Math.max(flash, 0.18); flashCol = COL.amber;
        ui.stageBar.classList.remove('flash');
        void ui.stageBar.offsetWidth;
        ui.stageBar.classList.add('flash');
      }
      // kendi rekorunu geçti
      if (!bestBeaten && score > best) {
        bestBeaten = true;
        popup(W / 2, CT + 140, 'NEW BEST', '255,224,102', 26);
        Sfx.newBest();
        buzz(25);
        flash = Math.max(flash, 0.2); flashCol = '255,224,102';
        ui.hudBest.classList.add('beat');
      }
    }
    if (score !== shownScore && state !== 'title') {
      shownScore = score;
      ui.score.textContent = score;
      ui.hudBest.textContent = 'BEST ' + Math.max(best, score);
      updateStageUI(false);
    }
  }

  // Üst aşama çubuğu: 0 – 500 – 1000 – 1500, ilerledikçe pencere kayar (500 – 1000 – 1500 – 2000 ...)
  function updateStageUI(force) {
    const idx = Math.floor(Math.max(0, score) / STAGE_STEP);
    const start = Math.max(0, idx - 1) * STAGE_STEP;
    const span = STAGE_STEP * (STAGE_TICKS - 1);
    const active = cpEnabled() ? cpReached : -1;
    if (force || start !== stageWinStart) {
      stageWinStart = start;
      let html = '';
      for (let i = 0; i < STAGE_TICKS; i++) {
        html += `<div class="tick" style="left:${(i / (STAGE_TICKS - 1)) * 100}%"><i></i><span>${start + i * STAGE_STEP}</span></div>`;
      }
      ui.stageTicks.innerHTML = html;
    }
    ui.stageFill.style.width = (clamp((score - start) / span, 0, 1) * 100).toFixed(2) + '%';
    const ticks = ui.stageTicks.children;
    for (let i = 0; i < ticks.length; i++) {
      const v = start + i * STAGE_STEP;
      ticks[i].classList.toggle('passed', score >= v);
      ticks[i].classList.toggle('cp', v === active && v > 0);
    }
    const next = (idx + 1) * STAGE_STEP;
    ui.stageNext.textContent = `${next}'E ${next - score}`;
  }

  // =========================================================
  //  ÇİZİM
  // =========================================================
  function seg(ax, ay, bx, by) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  function drawBackground() {
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, CT, W, CB - CT);

    // uzak ızgara
    const gs = 44, go = (scroll * 0.22) % gs;
    ctx.strokeStyle = 'rgba(70,110,255,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -go; x < W; x += gs) { ctx.moveTo(x, CT); ctx.lineTo(x, CB); }
    for (let y = CT + ((CB - CT) % gs) / 2; y < CB; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // orta katman paneller (paralaks)
    const pw = 160, off = scroll * 0.45;
    const k0 = Math.floor(off / pw);
    ctx.globalAlpha = extras.hiContrast ? 0.4 : 1; // yüksek kontrastta arka plan sönük
    for (let k = k0 - 1; k <= k0 + Math.ceil(W / pw) + 1; k++) {
      const x = k * pw - off;
      const ph = 120 + hash(k) * 260;
      const py = CT + 24 + hash(k + 99) * (CB - CT - 48 - ph);
      ctx.fillStyle = 'rgba(16,24,58,0.55)';
      ctx.fillRect(x + 12, py, pw - 44, ph);
      ctx.fillStyle = `rgba(90,150,255,${0.08 + 0.08 * hash(k + 7)})`;
      ctx.fillRect(x + 12, py, pw - 44, 2);
      ctx.fillRect(x + 12, py + ph - 2, pw - 44, 2);
      if (hash(k + 3) > 0.5) {
        const blink = 0.5 + 0.5 * Math.sin(time * 2 + k);
        ctx.fillStyle = `rgba(255,60,140,${0.08 + 0.12 * blink})`;
        ctx.fillRect(x + 20, py + 10, 3, ph - 20);
      }
    }

    // toz parçacıkları
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = extras.hiContrast ? 0.5 : 1;
    for (const d of dust) {
      const a = (0.15 + d.z * 0.45) * (0.6 + 0.4 * Math.sin(time * 3 + d.tw));
      ctx.fillStyle = `rgba(120,200,255,${a})`;
      const s = 1 + d.z * 1.8;
      ctx.fillRect(d.x, d.y, s, s);
    }
    ctx.globalAlpha = 1;
    // hız çizgileri
    if ((state === 'play' && diff > 0.15) || nitroAmt > 0.05) {
      const n = Math.floor(diff * 8 + nitroAmt * 14);
      ctx.strokeStyle = `rgba(150,220,255,${0.05 + diff * 0.08 + nitroAmt * 0.12})`;
      ctx.lineWidth = 1 + nitroAmt;
      for (let i = 0; i < n; i++) {
        const y = CT + hash(i * 13 + Math.floor(time * 3)) * (CB - CT);
        const x = W - ((time * speed * (2.2 + nitroAmt) + i * 97) % (W + 200));
        seg(x, y, x + 60 + diff * 80 + nitroAmt * 120, y);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawWalls() {
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, W, CT);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, CB, W, H - CB);

    // panel çizgileri
    const o = scroll % 32;
    ctx.fillStyle = 'rgba(120,200,255,0.16)';
    for (let x = -o; x < W; x += 32) {
      ctx.fillRect(x, CT - 12, 2, 7);
      ctx.fillRect(x, CB + 5, 2, 7);
    }
    const o2 = scroll % 128;
    for (let x = -o2; x < W + 128; x += 128) {
      ctx.fillStyle = 'rgba(30,50,100,0.6)';
      ctx.fillRect(x, CT - 26, 60, 8);
      ctx.fillRect(x + 40, CB + 18, 60, 8);
      const k = Math.floor((x + scroll) / 128);
      const on = Math.sin(time * 4 + k * 1.7) > 0.3;
      ctx.fillStyle = on ? 'rgba(80,240,255,0.9)' : 'rgba(80,240,255,0.2)';
      ctx.fillRect(x + 4, CT - 24, 4, 4);
      ctx.fillStyle = on ? 'rgba(255,60,130,0.9)' : 'rgba(255,60,130,0.2)';
      ctx.fillRect(x + 44, CB + 20, 4, 4);
    }

    // neon kenar
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'butt';
    for (const [w, a] of [[10, 0.07], [4, 0.2], [1.5, 0.75]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = `rgba(${COL.cyan},${a})`;
      seg(0, CT, W, CT);
      seg(0, CB, W, CB);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawLaser(b, alpha) {
    const fl = 0.86 + 0.14 * Math.sin(time * 45 + b.ax * 0.07 + b.ay * 0.03);
    const a = alpha * fl;
    const c = b.color;
    const boost = b.flashT > 0 ? b.flashT / 0.3 : 0;
    const hc = extras.hiContrast; // daha az pus, daha kalın ve doygun çekirdek
    ctx.strokeStyle = `rgba(${c},${(hc ? 0.03 : 0.07) * a + 0.15 * boost})`; ctx.lineWidth = 28 + boost * 20; seg(b.ax, b.ay, b.bx, b.by);
    ctx.strokeStyle = `rgba(${c},${(hc ? 0.22 : 0.17) * a})`; ctx.lineWidth = hc ? 11 : 14; seg(b.ax, b.ay, b.bx, b.by);
    ctx.strokeStyle = `rgba(${c},${(hc ? 0.95 : 0.65) * a})`; ctx.lineWidth = hc ? 7 : 6.5; seg(b.ax, b.ay, b.bx, b.by);
    ctx.strokeStyle = `rgba(255,255,255,${(hc ? 1 : 0.92) * a})`; ctx.lineWidth = hc ? 3.2 : 2.4; seg(b.ax, b.ay, b.bx, b.by);
  }

  function drawWarn(b, alpha) {
    const p = b.wp;
    const pulse = 0.5 + 0.5 * Math.sin(time * (12 + p * 26));
    const hc = extras.hiContrast;
    // uyarı: soluk, kesikli ve ince — aktif (dolu, beyaz çekirdekli) lazerden net ayrılır
    const wc = hc ? '255,240,90' : '255,222,130';
    ctx.setLineDash(hc ? [14, 6] : [8, 10]);
    ctx.lineDashOffset = -time * 70;
    ctx.strokeStyle = `rgba(${wc},${(0.06 + 0.12 * pulse) * alpha})`;
    ctx.lineWidth = 6 + p * 5;
    seg(b.ax, b.ay, b.bx, b.by);
    ctx.strokeStyle = `rgba(${wc},${(hc ? 0.75 + 0.25 * pulse : 0.4 + 0.5 * pulse) * alpha})`;
    ctx.lineWidth = (hc ? 2.4 : 1.4) + p * 1.8;
    seg(b.ax, b.ay, b.bx, b.by);
    ctx.setLineDash([]);
  }

  function drawNode(x, y, color, active, alpha) {
    if (x < -20 || x > W + 20) return;
    const onWall = Math.abs(y - CT) < 1 || Math.abs(y - CB) < 1;
    if (onWall) {
      const dirY = Math.abs(y - CT) < 1 ? -1 : 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(22,28,52,${alpha})`;
      ctx.fillRect(x - 11, dirY < 0 ? y - 12 : y, 22, 12);
      ctx.fillStyle = `rgba(${color},${(active ? 0.9 : 0.35) * alpha})`;
      ctx.fillRect(x - 7, dirY < 0 ? y - 3 : y, 14, 3);
      ctx.globalCompositeOperation = 'lighter';
    } else {
      ctx.fillStyle = `rgba(${color},${(active ? 0.35 : 0.15) * alpha})`;
      ctx.beginPath(); ctx.arc(x, y, active ? 9 : 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${(active ? 0.9 : 0.4) * alpha})`;
      ctx.beginPath(); ctx.arc(x, y, active ? 3.2 : 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPatterns() {
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    for (const p of patterns) {
      if (p.x - p.pad > W + 40 || p.x + p.w + p.pad < -40) continue;
      const alpha = p.dying !== null ? clamp(p.dying / 0.45, 0, 1) : 1;
      // piston rayı
      if (p.move && p.move.axis === 'x') {
        ctx.fillStyle = `rgba(${COL.orange},${0.12 * alpha})`;
        ctx.fillRect(p.x - p.move.amp, CT - 4, p.move.amp * 2, 3);
        ctx.fillRect(p.x - p.move.amp, CB + 1, p.move.amp * 2, 3);
      }
      if (extras.hiContrast) {
        // koyu dış hat: lazeri arka plandan keskin ayırır
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = `rgba(0,0,0,${0.7 * alpha})`;
        ctx.lineWidth = 13;
        for (const b of p.beams) if (b.active || b.ax < W + 30 || b.bx < W + 30) seg(b.ax, b.ay, b.bx, b.by);
        ctx.globalCompositeOperation = 'lighter';
      }
      for (const b of p.beams) {
        if (b.active) drawLaser(b, alpha);
        else if (b.ax < W + 30 || b.bx < W + 30) drawWarn(b, alpha);
      }
      for (const b of p.beams) {
        const c = b.active ? b.color : COL.amber;
        drawNode(b.ax, b.ay, c, b.active, alpha);
        drawNode(b.bx, b.by, c, b.active, alpha);
      }
      if (p.label && state !== 'title') {
        const x = p.x + p.w / 2;
        if (x > -60 && x < W + 60) {
          const pulse = 0.6 + 0.4 * Math.sin(time * 8);
          ctx.font = '900 16px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = `rgba(${COL.violet},${0.9 * pulse * alpha})`;
          ctx.fillText('▼ ' + p.label, x, DUCK_Y - 22);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawTrail() {
    if (trail.length < 2) return;
    const trailCol = skinLook(shopData.skin).trail;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.strokeStyle = `rgba(${trailCol},${t * 0.35})`;
      ctx.lineWidth = 2 + t * 12;
      seg(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
      if (nitroAmt > 0.02) {
        ctx.strokeStyle = `rgba(255,150,40,${t * 0.45 * nitroAmt})`;
        ctx.lineWidth = 4 + t * 22 * nitroAmt;
        seg(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Rekor çizgisi: BEST'e yaklaşırken önden gelen altın kesikli çizgi
  function drawBestLine() {
    if (state !== 'play' || bestBeaten || best < BEST_MIN) return;
    const sf = scoreDist / PTS_DIST + bonus;
    const x = player.x + (best - sf) * PTS_DIST;
    if (x > W + 10 || x < player.x) return;
    const a = clamp((W + 10 - x) / 120, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = time * 40;
    ctx.strokeStyle = `rgba(255,224,102,${0.12 * a})`;
    ctx.lineWidth = 9;
    seg(x, CT, x, CB);
    ctx.strokeStyle = `rgba(255,224,102,${0.6 * a})`;
    ctx.lineWidth = 2;
    seg(x, CT, x, CB);
    ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = 'italic 900 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,232,140,${0.9 * a})`;
    ctx.fillText('BEST ' + best, x, CT + 18);
  }

  // Dokunmatik bölge geri bildirimi: ilk saniyelerde basılan yarı belirgin, sonra çok hafif kenar şeridi
  function drawTouchZones() {
    if (state !== 'play' && state !== 'intro') return;
    const learn = clamp(1 - (runT - TOUCH_LEARN_T) / 2, 0, 1);
    const mid = H / 2;
    if (!padMode && (touch.up || touch.down)) {   // tuş takımında geri bildirim tuşların kendisinde
      const up = touch.up;
      const c = up ? COL.cyan : COL.violet;
      const y0 = up ? CT : mid, y1 = up ? mid : CB;
      if (learn > 0) {
        ctx.fillStyle = `rgba(${c},${0.05 * learn})`;
        ctx.fillRect(0, y0, W, y1 - y0);
      }
      ctx.fillStyle = `rgba(${c},${0.18 + 0.22 * learn})`;
      ctx.fillRect(0, y0, 3, y1 - y0);
      ctx.fillRect(W - 3, y0, 3, y1 - y0);
    }
    ctx.lineWidth = 2;
    for (const r of ripples) {
      const k = r.t / 0.45;
      ctx.strokeStyle = `rgba(${r.c},${(1 - k) * (0.18 + 0.22 * learn)})`;
      ctx.beginPath(); ctx.arc(r.x, r.y, 10 + 46 * k, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Kostüm paletleri (market)
  const SKIN_LOOK = {
    classic: { aura: COL.cyan, stroke: COL.cyan, b0: '#1a3550', b1: '#0a1626', v0: '#36e6ff', v1: '#e8ffff', chest: '255,60,140', nozzle: COL.cyan, trail: COL.cyan },
    neon: { aura: COL.pink, stroke: '255,110,220', b0: '#3a1646', b1: '#16082a', v0: '#ff7ad9', v1: '#fff0fb', chest: COL.cyan, nozzle: COL.pink, trail: COL.pink },
    champ: { aura: '255,200,60', stroke: '255,236,150', b0: '#f4c542', b1: '#8a5a06', v0: '#2a1a00', v1: '#6b4a10', chest: '255,255,255', nozzle: '255,220,120', trail: '255,200,60' },
    noel: { aura: '255,90,90', stroke: '255,236,236', b0: '#e0283f', b1: '#7c0d1f', v0: '#9fe8ff', v1: '#ffffff', chest: null, nozzle: '255,220,220', trail: '255,80,90' },
  };
  const skinLook = id => SKIN_LOOK[id] || SKIN_LOOK.classic;

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // Karakter gövdesi (yerel koordinat: ayak ortası 0,0; gövde -h..0).
  // m: { vy, nitro, duck, t } — Noel şapkası / pelerini bu hareketlere göre canlanır.
  function drawCharacter(c, skinId, w, h, m) {
    const L = skinLook(skinId);
    const noel = skinId === 'noel';
    const t = m.t;
    const vyk = clamp(m.vy / PMAX, -1, 1);

    // aura
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, -h / 2, 2, 0, -h / 2, 46);
    g.addColorStop(0, `rgba(${L.aura},0.35)`);
    g.addColorStop(1, `rgba(${L.aura},0)`);
    c.fillStyle = g;
    c.fillRect(-50, -h / 2 - 50, 100, 100);
    c.globalCompositeOperation = 'source-over';

    // Noel pelerini: gövdenin arkasında, geriye doğru dalgalanır (nitro / hızla uzar)
    if (noel) {
      const len = 16 + 16 * m.nitro + 6 * Math.abs(vyk) + 3 * Math.sin(t * 7);
      const wv = Math.sin(t * (9 + 10 * m.nitro)) * (3 + 4 * m.nitro);
      const top = -h + 8, bot = -h * 0.12;
      c.beginPath();
      c.moveTo(-w / 2 + 6, top);
      c.quadraticCurveTo(-w / 2 - len * 0.5, top + vyk * 6 - 2, -w / 2 - len, top + (bot - top) * 0.35 + wv + vyk * 8);
      c.quadraticCurveTo(-w / 2 - len * 0.9 - wv * 0.5, bot - 4 + vyk * 6, -w / 2 - len * 0.55, bot + wv * 0.6);
      c.lineTo(-w / 2 + 4, bot);
      c.closePath();
      const cg = c.createLinearGradient(-w / 2 - len, 0, -w / 2, 0);
      cg.addColorStop(0, '#6e0a19');
      cg.addColorStop(1, '#c81d33');
      c.fillStyle = cg;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(255,245,245,0.9)';
      c.beginPath();
      c.moveTo(-w / 2 - len * 0.55, bot + wv * 0.6);
      c.lineTo(-w / 2 + 4, bot);
      c.stroke();
    }

    // gövde
    rr(c, -w / 2, -h, w, h, 9);
    const bg = c.createLinearGradient(0, -h, 0, 0);
    bg.addColorStop(0, L.b0);
    bg.addColorStop(1, L.b1);
    c.fillStyle = bg;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = `rgba(${L.stroke},0.95)`;
    c.stroke();

    if (noel) {
      // kemer + altın toka
      const by = -h * 0.44;
      c.fillStyle = '#1a0a0e';
      c.fillRect(-w / 2 + 1, by - 2.5, w - 2, 5);
      c.strokeStyle = '#ffd34d';
      c.lineWidth = 1.6;
      c.strokeRect(-3.5, by - 3.5, 7, 7);
      // alt kürk şerit
      rr(c, -w / 2 - 1, -6.5, w + 2, 6.5, 3.2);
      c.fillStyle = '#fff6f6';
      c.fill();
    }

    // vizör
    const vh = Math.max(5, h * 0.22);
    rr(c, -w / 2 + 5, -h + 6, w - 7, vh, 4);
    const vg = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    vg.addColorStop(0, L.v0);
    vg.addColorStop(1, L.v1);
    c.fillStyle = vg;
    c.fill();

    c.globalCompositeOperation = 'lighter';
    if (L.chest) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 8);
      c.fillStyle = `rgba(${L.chest},${0.6 * pulse})`;
      c.beginPath(); c.arc(0, -h * 0.4, 3.2, 0, Math.PI * 2); c.fill();
    }
    // jet nozulları
    c.fillStyle = `rgba(${L.nozzle},0.8)`;
    c.fillRect(-w / 2 + 3, -3, 6, 3);
    c.fillRect(w / 2 - 9, -3, 6, 3);
    c.globalCompositeOperation = 'source-over';

    if (skinId === 'champ') {
      // Şampiyon tacı: hareket ve nitroda hafifçe sallanır, mücevherler parlar
      const base = -h - 1;
      const tilt = -0.12 * m.nitro + vyk * 0.08 + Math.sin(t * 4) * 0.03;
      c.save();
      c.translate(0, base);
      c.rotate(tilt);
      const cw = w * 0.8;
      c.beginPath();
      c.moveTo(-cw / 2, 0);
      c.lineTo(-cw / 2, -11);
      c.lineTo(-cw / 4, -5);
      c.lineTo(0, -14);
      c.lineTo(cw / 4, -5);
      c.lineTo(cw / 2, -11);
      c.lineTo(cw / 2, 0);
      c.closePath();
      const kg = c.createLinearGradient(0, -14, 0, 0);
      kg.addColorStop(0, '#fff3b0');
      kg.addColorStop(1, '#d99a12');
      c.fillStyle = kg;
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = '#7a4c00';
      c.stroke();
      c.globalCompositeOperation = 'lighter';
      const gl = 0.6 + 0.4 * Math.sin(t * 7);
      c.fillStyle = `rgba(255,60,110,${gl})`;
      c.beginPath(); c.arc(0, -4, 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = `rgba(70,240,255,${gl})`;
      c.beginPath(); c.arc(-cw / 2, -12, 1.8, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(cw / 2, -12, 1.8, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.restore();
    }

    if (noel) {
      // Noel şapkası: ucu yukarı/aşağı harekette gecikerek sallanır,
      // nitroda ve eğilirken geriye yatar; ponpon salınır.
      const base = -h - 1;
      const bend = 9 + 12 * m.nitro + 6 * m.duck;
      const sway = Math.sin(t * (6 + 8 * m.nitro)) * (1.5 + 2.5 * m.nitro);
      const tipX = -w * 0.2 - bend + sway;
      const tipY = base - 20 + 8 * m.duck + vyk * -7 + Math.abs(sway) * 0.4;
      c.beginPath();
      c.moveTo(-w / 2 + 1, base);
      c.quadraticCurveTo(-w * 0.05, base - 26 + 6 * m.duck, tipX, tipY);
      c.quadraticCurveTo(w * 0.15, base - 14, w / 2 - 1, base);
      c.closePath();
      const hg = c.createLinearGradient(0, base - 24, 0, base);
      hg.addColorStop(0, '#ff4a5e');
      hg.addColorStop(1, '#b3122a');
      c.fillStyle = hg;
      c.fill();
      // kürk bant
      rr(c, -w / 2 - 2, base - 3, w + 4, 7, 3.5);
      c.fillStyle = '#fff6f6';
      c.fill();
      // ponpon
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath(); c.arc(tipX, tipY, 7.5, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(tipX, tipY, 4.6, 0, Math.PI * 2); c.fill();
    }
  }

  function drawPlayer() {
    if (state === 'dead' || state === 'title') return;
    const P = player;
    const hh = 46 * (1 - 0.48 * P.duck);
    const cy = P.y - hh / 2;
    // checkpoint / kalkan toparlanma güvenlik halkası
    if (safeT > 0) {
      const k = clamp(safeT / CP_SAFE_TIME, 0, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${COL.amber},${0.25 + 0.45 * k * (0.6 + 0.4 * Math.sin(time * 30))})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(P.x, cy, 30 + 6 * (1 - k), 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    const bob = inputDir() === 0 && P.y < CB - 1 ? Math.sin(time * 5) * 1.5 : 0;
    const h = 46 * (1 - 0.48 * P.duck) * P.sy;
    const w = 30 * (1 + 0.22 * P.duck) * P.sx;
    ctx.save();
    ctx.translate(P.x, P.y + bob);
    ctx.rotate(P.tilt);
    drawCharacter(ctx, shopData.skin, w, h, { vy: P.vy, nitro: nitroAmt, duck: P.duck, t: time });
    ctx.restore();
    drawShield(P.x, cy);
  }

  // Kalkan halkası + 5.0 sn geri sayım yayı ve sayacı
  function drawShield(x, y) {
    if (shieldT <= 0 && shieldBreakT <= 0 && shieldFadeT <= 0) return;
    ctx.globalCompositeOperation = 'lighter';
    if (shieldT > 0) {
      const k = shieldT / SHIELD_TIME;
      const blink = shieldT < 1.2 ? (Math.sin(time * 28) > 0 ? 1 : 0.35) : 1;
      const R = 35 + Math.sin(time * 6) * 1.5;
      const fg = ctx.createRadialGradient(x, y, R * 0.4, x, y, R + 4);
      fg.addColorStop(0, `rgba(${COL.cyan},0)`);
      fg.addColorStop(1, `rgba(${COL.cyan},${0.22 * blink})`);
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(x, y, R + 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(${COL.cyan},${0.18 * blink})`;
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(200,250,255,${0.75 * blink})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
      // dönen enerji parçaları
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(${COL.cyan},${0.7 * blink})`;
      for (let i = 0; i < 6; i++) {
        const a = time * 2.4 + i * Math.PI / 3;
        ctx.beginPath(); ctx.arc(x, y, R - 5, a, a + 0.45); ctx.stroke();
      }
      // geri sayım yayı (kalan süre)
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * blink})`;
      ctx.beginPath(); ctx.arc(x, y, R + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    if (shieldBreakT > 0) {
      // kırılma: dışa açılan parçalı halka
      const k = 1 - shieldBreakT / 0.5;
      const R = 36 + 40 * k;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.strokeStyle = `rgba(${COL.cyan},${1 - k})`;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + k * 0.6;
        ctx.beginPath(); ctx.arc(x, y, R, a, a + 0.5); ctx.stroke();
      }
    }
    if (shieldFadeT > 0) {
      const k = shieldFadeT / 0.4;
      ctx.strokeStyle = `rgba(${COL.cyan},${0.6 * k})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 35 + 10 * (1 - k), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Yoldaki altınlar: dönen, parlayan küçük sikkeler
  // Kalkan öğesi: dönen enerji halkası + kalkan amblemi
  function drawShieldItem(c) {
    const y = c.y + Math.sin(time * 3 + c.ph) * 3;
    const pulse = 0.7 + 0.3 * Math.sin(time * 6);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(c.x, y, 2, c.x, y, 30);
    g.addColorStop(0, `rgba(${COL.cyan},${0.35 * pulse})`);
    g.addColorStop(1, `rgba(${COL.cyan},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(c.x, y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${COL.cyan},0.85)`;
    for (let i = 0; i < 3; i++) {
      const a = time * 3 + i * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.arc(c.x, y, 16, a, a + 1.4); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // amblem
    ctx.beginPath();
    ctx.moveTo(c.x, y - 10);
    ctx.lineTo(c.x + 8, y - 6);
    ctx.lineTo(c.x + 7, y + 3);
    ctx.quadraticCurveTo(c.x + 4, y + 9, c.x, y + 11);
    ctx.quadraticCurveTo(c.x - 4, y + 9, c.x - 7, y + 3);
    ctx.lineTo(c.x - 8, y - 6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(20,70,100,0.9)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#bffaff';
    ctx.stroke();
    ctx.fillStyle = `rgba(200,252,255,${pulse})`;
    ctx.fillRect(c.x - 1, y - 5, 2, 10);
    ctx.fillRect(c.x - 4, y - 1, 8, 2);
  }

  function drawItems() {
    if (!items.length && !coinFx.length) return;
    for (const c of items) {
      if (c.x < -30 || c.x > W + 30) continue;
      if (c.type === 'shield') { drawShieldItem(c); continue; }
      const y = c.y + Math.sin(time * 4 + c.ph) * 2;
      const sx = Math.abs(Math.cos(time * 3.2 + c.ph)) * 0.75 + 0.25;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,190,50,0.16)';
      ctx.beginPath(); ctx.arc(c.x, y, GOLD_R * 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#c98a12';
      ctx.beginPath(); ctx.ellipse(c.x, y, GOLD_R * sx, GOLD_R, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.ellipse(c.x, y, GOLD_R * sx * 0.72, GOLD_R * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,230,0.9)';
      ctx.fillRect(c.x - 0.8 * sx - 1, y - GOLD_R * 0.5, 2 * sx, GOLD_R * 0.7);
      // ara sıra parıltı
      const tw = Math.sin(time * 5 + c.ph * 3);
      if (tw > 0.85) {
        const s = (tw - 0.85) / 0.15 * 5;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(c.x + 3 - s, y - 4, s * 2, 1.2);
        ctx.fillRect(c.x + 3 - 0.6, y - 4 - s, 1.2, s * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 2;
    for (const f of coinFx) {
      const k = f.t / 0.35;
      ctx.strokeStyle = `rgba(${f.col},${0.8 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, 6 + 16 * k, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawParticles() {
    ctx.globalCompositeOperation = 'lighter';
    for (const q of particles) {
      const a = q.life / q.max;
      ctx.fillStyle = `rgba(${q.color},${a})`;
      const s = q.size * (0.4 + 0.6 * a);
      ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawPopups() {
    ctx.textAlign = 'center';
    for (const q of popups) {
      const a = clamp(q.life / q.max * 1.5, 0, 1);
      const sc = 1 + Math.max(0, (q.life - q.max + 0.12)) * 3;
      ctx.font = `italic 900 ${Math.round(q.size * sc)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = `rgba(${q.color},${a * 0.45})`;
      ctx.fillText(q.text, q.x + 1.5, q.y + 1.5);
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillText(q.text, q.x, q.y);
    }
  }

  function drawHints() {
    if (state !== 'play' && state !== 'intro') return;
    const t = state === 'intro' ? 0 : stateT;
    if (t > 3.2 || dist > 900) return;
    const a = clamp(1 - (t - 2.4) / 0.8, 0, 1) * (state === 'intro' ? clamp(stateT / 0.5, 0, 1) : 1);
    const mid = H / 2;
    ctx.textAlign = 'center';
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    if (padMode) {
      ctx.fillStyle = `rgba(200,250,255,${0.85 * a})`;
      ctx.fillText('SOL ALT  ▲  BASILI TUT — YÜKSEL', W / 2, mid - 20);
      ctx.fillStyle = `rgba(225,200,255,${0.85 * a})`;
      ctx.fillText('SOL ALT  ▼  BASILI TUT — İN / EĞİL', W / 2, mid + 14);
      ctx.fillStyle = `rgba(255,210,150,${0.9 * a})`;
      ctx.fillText('SAĞ ALT  NITRO — BASILI TUT', W / 2, mid + 48);
    } else if (isTouch) {
      ctx.fillStyle = `rgba(${COL.cyan},${0.05 * a})`;
      ctx.fillRect(0, CT, W, mid - CT);
      ctx.fillStyle = `rgba(${COL.violet},${0.05 * a})`;
      ctx.fillRect(0, mid, W, CB - mid);
      ctx.strokeStyle = `rgba(255,255,255,${0.15 * a})`;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1;
      seg(0, mid, W, mid);
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(200,250,255,${0.85 * a})`;
      ctx.fillText('▲  BASILI TUT — YÜKSEL', W / 2 + 20, mid - 50);
      ctx.fillStyle = `rgba(225,200,255,${0.85 * a})`;
      ctx.fillText('▼  BASILI TUT — İN / EĞİL', W / 2 + 20, mid + 60);
      ctx.textAlign = 'right';
      ctx.fillStyle = `rgba(255,210,150,${0.9 * a})`;
      ctx.fillText('NITRO: BASILI TUT ↘', W - 100, H - 40);
    } else {
      ctx.fillStyle = `rgba(200,250,255,${0.85 * a})`;
      ctx.fillText('W / ↑ / SPACE  —  YÜKSEL', W / 2 + 20, mid - 20);
      ctx.fillStyle = `rgba(225,200,255,${0.85 * a})`;
      ctx.fillText('S / ↓  —  İN / EĞİL', W / 2 + 20, mid + 14);
      ctx.fillStyle = `rgba(255,210,150,${0.85 * a})`;
      ctx.fillText('SHIFT / D / →  —  NITRO', W / 2 + 20, mid + 48);
    }
  }

  // Zemin şeridindeki NITRO enerji barı
  function drawNitroBar() {
    if (state !== 'play' && state !== 'intro' && state !== 'dead') return;
    const x = 16, y = H - 22, w = Math.min(190, W * 0.42), h = 8;
    const ready = nitro >= NITRO_MIN_START;
    ctx.textAlign = 'left';
    ctx.font = 'italic 900 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = nitroOn ? '#fff' : ready ? 'rgba(255,215,160,0.85)' : 'rgba(255,215,160,0.35)';
    ctx.fillText(nitroOn ? `NITRO  x${NITRO_SCORE_MULT}` : 'NITRO', x, y - 6);
    ctx.fillStyle = 'rgba(255,170,60,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const fw = w * nitro;
    if (nitroOn || ready) {
      ctx.fillStyle = `rgba(255,150,40,${nitroOn ? 0.35 : 0.18})`;
      ctx.fillRect(x - 2, y - 3, fw + 4, h + 6);
    }
    ctx.fillStyle = nitroOn ? 'rgba(255,240,200,0.95)' : 'rgba(255,160,50,0.85)';
    ctx.fillRect(x, y, fw, h);
    ctx.globalCompositeOperation = 'source-over';
    // min. başlatma eşiği işareti
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + w * NITRO_MIN_START, y - 2, 1.5, h + 4);
  }

  function render() {
    const k = dpr * scale;
    let sx = 0, sy = 0;
    if (shake > 0) { sx = rnd(-shake, shake) * 0.5; sy = rnd(-shake, shake) * 0.5; }
    ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
    ctx.fillStyle = '#04050c';
    ctx.fillRect(-20, -20, W + 40, H + 40);

    drawBackground();
    drawTouchZones();
    drawTrail();
    drawPatterns();
    drawWalls();
    // duvara gömülü emitörler duvarların üstünde kalsın diye düğümleri tekrar çiz
    ctx.globalCompositeOperation = 'lighter';
    for (const p of patterns) {
      if (p.x - p.pad > W + 40 || p.x + p.w + p.pad < -40) continue;
      const alpha = p.dying !== null ? clamp(p.dying / 0.45, 0, 1) : 1;
      for (const b of p.beams) {
        const c = b.active ? b.color : COL.amber;
        if (Math.abs(b.ay - CT) < 1 || Math.abs(b.ay - CB) < 1) drawNode(b.ax, b.ay, c, b.active, alpha);
        if (Math.abs(b.by - CT) < 1 || Math.abs(b.by - CB) < 1) drawNode(b.bx, b.by, c, b.active, alpha);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    drawBestLine();
    drawItems();
    drawPlayer();
    drawParticles();
    drawPopups();
    drawHints();

    drawNitroBar();

    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
    if (nitroAmt > 0.01) {
      ctx.globalAlpha = nitroAmt * (0.75 + 0.25 * Math.sin(time * 30));
      ctx.fillStyle = nitroEdge;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (flash > 0) {
      ctx.fillStyle = `rgba(${flashCol},${Math.min(0.6, flash * 0.5)})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  // =========================================================
  //  GİRDİ
  // =========================================================
  const UP_KEYS = ['KeyW', 'ArrowUp', 'Space'];
  const DOWN_KEYS = ['KeyS', 'ArrowDown'];
  const NITRO_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyD', 'ArrowRight'];

  window.addEventListener('keydown', e => {
    const k = e.code;
    if (UP_KEYS.includes(k) || DOWN_KEYS.includes(k) || NITRO_KEYS.includes(k) || k === 'Enter') e.preventDefault();
    if (NITRO_KEYS.includes(k)) keys.nitro = true; // her durumda kaydet; sadece oyunda etki eder
    Sfx.unlock();
    if (menuPanel) {
      if ((k === 'Escape' || k === 'Backspace') && !e.repeat) closePanel();
      return;
    }
    if (paused) {
      if (k === 'Space' || k === 'Enter' || k === 'KeyP' || k === 'Escape') setPaused(false);
      return;
    }
    if (state === 'title' && (k === 'Space' || k === 'Enter') && !e.repeat) { startGame(); return; }
    if (state === 'dead') {
      if ((k === 'Space' || k === 'Enter') && !e.repeat) retry(false);
      else if (k === 'KeyR' && !e.repeat) retry(true);   // R: 0'dan başla
      return;
    }
    if (UP_KEYS.includes(k)) { keys.up = true; if (!e.repeat) lastDir = -1; }
    if (DOWN_KEYS.includes(k)) { keys.down = true; if (!e.repeat) lastDir = 1; }
    if ((k === 'KeyP' || k === 'Escape') && (state === 'play' || state === 'intro')) setPaused(true);
    if (k === 'KeyM') toggleSound();
  });
  window.addEventListener('keyup', e => {
    if (UP_KEYS.includes(e.code)) keys.up = false;
    if (DOWN_KEYS.includes(e.code)) keys.down = false;
    if (NITRO_KEYS.includes(e.code)) keys.nitro = NITRO_KEYS.some(c => c !== e.code && heldCodes.has(c));
    heldCodes.delete(e.code);
  });
  // Aynı anda birden fazla nitro tuşu basılıysa birini bırakınca nitro kesilmesin
  const heldCodes = new Set();
  window.addEventListener('keydown', e => { if (NITRO_KEYS.includes(e.code)) heldCodes.add(e.code); });
  // Odak kaybı / sekme değişimi: tüm tuşları, dokunuşları ve nitro'yu bırak; sesi askıya al
  function releaseInputs() {
    keys.up = keys.down = keys.nitro = false;
    heldCodes.clear();
    padTouches.clear();
    touches.clear(); lastPointer = null;
    syncInput();
  }
  window.addEventListener('blur', () => {
    releaseInputs();
    if (state === 'play' || state === 'intro') setPaused(true);
    else { Sfx.nitro(false); }
  });
  // Ekran kilidi / uygulama arka plana (WebView, Capacitor/Cordova 'pause'), sayfa dondurma
  const hardRelease = () => {
    releaseInputs();
    if (state === 'play' || state === 'intro') setPaused(true);
    Sfx.nitro(false);
  };
  window.addEventListener('pagehide', hardRelease);
  document.addEventListener('pause', hardRelease);
  document.addEventListener('freeze', hardRelease);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseInputs();
      if (state === 'play' || state === 'intro') setPaused(true);
      Sfx.nitro(false);
      Sfx.suspend();
    } else {
      last = performance.now();
      if (!paused) Sfx.resume();
    }
  });

  // Dokunmatik / fare: ekranın üst yarısı yukarı, alt yarısı aşağı
  const touches = new Map();
  let lastPointer = null;
  // (Tuş takımı açıkken bu bölge girişi yalnızca fare için çalışır; dokunuşlar tuşlara aittir.)
  let zoneDir = 0;            // bölge girişinin yönü: -1 yukarı, 1 aşağı, 0 yok
  function updateTouch() {
    zoneDir = 0;
    if (touches.size) {
      let y = touches.get(lastPointer);
      if (y === undefined) y = [...touches.values()].pop();
      const r = stage.getBoundingClientRect();
      const ly = (y - r.top) / r.height * H;
      zoneDir = ly < H / 2 ? -1 : 1;
    }
    syncInput();
  }
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    if (paused) return;
    Sfx.unlock();
    if (state !== 'play' && state !== 'intro') return;
    if (padMode && e.pointerType === 'touch') return;
    e.preventDefault();
    touches.set(e.pointerId, e.clientY);
    lastPointer = e.pointerId;
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* yok say */ }
    updateTouch();
    // dokunma noktasında sade halka (bölge hissi)
    const r = stage.getBoundingClientRect();
    ripples.push({
      x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H,
      t: 0, c: touch.up ? COL.cyan : COL.violet,
    });
    if (ripples.length > 6) ripples.shift();
  });
  stage.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, e.clientY);
    if (e.pointerId === lastPointer) updateTouch();
  });
  const endPointer = e => {
    if (!touches.has(e.pointerId)) return;
    touches.delete(e.pointerId);
    if (lastPointer === e.pointerId) lastPointer = touches.size ? [...touches.keys()].pop() : null;
    updateTouch();
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('touchmove', e => {
    if (menuPanel && e.target.closest && e.target.closest('.shop-scroll, .extras')) return; // market / seçenek listesi kaydırılabilir
    e.preventDefault();
  }, { passive: false });

  // =========================================================
  //  DOKUNMATİK TUŞ TAKIMI (1. yerleşim): sol alt ▲/▼, sağ alt NITRO
  //  - Her parmak kendi kimliğiyle izlenir (multi-touch): sol el ▲/▼, sağ el NITRO aynı anda.
  //  - Parmak ▲'dan ▼'ye kayarsa yön değişir; tuştan dışarı kayarsa o parmak hiçbir şeye basmaz.
  //  - touchend/touchcancel + belge düzeyinde e.touches mutabakatı: takılı kalan tuş olmaz.
  // =========================================================
  const PAD_SLOP = 14;        // >>> AYAR: parmağın tuş dışına taşma toleransı (px)
  const NITRO_SLOP = 1.35;    // >>> AYAR: NITRO tuşunda kayma toleransı (yarıçap çarpanı)
  const padTouches = new Map();   // id -> { group: 'dpad' | 'nitro', zone: 'up' | 'down' | 'nitro' | null }
  let ctrlOn = false;             // tuşlar görünür ve etkin mi (intro/play, duraklatılmamış)

  // Klavye + bölge + tuş takımı girdilerini tek yerde birleştir
  function syncInput() {
    let dir = 0, nit = false;
    for (const t of padTouches.values()) {    // en son basılan yön kazanır
      if (t.zone === 'up') dir = -1;
      else if (t.zone === 'down') dir = 1;
      else if (t.zone === 'nitro') nit = true;
    }
    if (!dir) dir = zoneDir;
    touch.up = dir === -1;
    touch.down = dir === 1;
    touch.nitro = nit;
    btnUp.classList.toggle('on', touch.up);
    btnDown.classList.toggle('on', touch.down);
    ui.nitro.classList.toggle('held', nit);   // basma geri bildirimi ('on' = nitro gerçekten yanıyor, oyun mantığı yönetir)
  }
  function inRect(el, x, y, slop) {
    const r = el.getBoundingClientRect();
    return x >= r.left - slop && x <= r.right + slop && y >= r.top - slop && y <= r.bottom + slop;
  }
  function zoneAt(group, x, y) {
    if (group === 'nitro') {
      const r = ui.nitro.getBoundingClientRect();
      const rad = r.width / 2 * NITRO_SLOP;
      return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) <= rad ? 'nitro' : null;
    }
    const half = cssPx(document.documentElement, '--pad-gap') / 2;
    if (inRect(btnUp, x, y, Math.min(PAD_SLOP, half)) ) return 'up';
    if (inRect(btnDown, x, y, Math.min(PAD_SLOP, half))) return 'down';
    if (inRect(btnUp, x, y, PAD_SLOP)) return 'up';
    if (inRect(btnDown, x, y, PAD_SLOP)) return 'down';
    return null;
  }
  function padPress(id, group, x, y) {
    if (!ctrlOn) return;
    Sfx.unlock();
    padTouches.delete(id);    // yeniden ekle -> sıralamada en sona (en son basılan)
    const zone = zoneAt(group, x, y) || (group === 'nitro' ? 'nitro' : null);
    padTouches.set(id, { group, zone });
    if (zone === 'up') lastDir = -1;
    else if (zone === 'down') lastDir = 1;
    syncInput();
  }
  function padMove(id, x, y) {
    const t = padTouches.get(id);
    if (!t) return;
    const z = zoneAt(t.group, x, y);
    if (z === t.zone) return;
    t.zone = z;
    if (z === 'up' || z === 'down') {
      padTouches.delete(id); padTouches.set(id, t);  // yön değişti -> en son basılan bu
      lastDir = z === 'up' ? -1 : 1;
    }
    syncInput();
  }
  function padRelease(id) {
    if (padTouches.delete(id)) syncInput();
  }
  function releasePad() {
    if (!padTouches.size) return;
    padTouches.clear();
    syncInput();
  }

  // --- Dokunma olayları (touchstart / touchmove / touchend / touchcancel) ---
  function bindTouch(el, group) {
    el.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) padPress('t' + t.identifier, group, t.clientX, t.clientY);
    }, { passive: false });
    el.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) padMove('t' + t.identifier, t.clientX, t.clientY);
    }, { passive: false });
    const end = e => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) padRelease('t' + t.identifier);
    };
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
    // --- Fare / kalem (masaüstünde ?pad=1 ile denemek için); dokunuşlar yukarıda ---
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      padPress('p' + e.pointerId, group, e.clientX, e.clientY);
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* yok say */ }
    });
    el.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') padMove('p' + e.pointerId, e.clientX, e.clientY); });
    const pend = e => { if (e.pointerType !== 'touch') padRelease('p' + e.pointerId); };
    el.addEventListener('pointerup', pend);
    el.addEventListener('pointercancel', pend);
    el.addEventListener('lostpointercapture', pend);
  }
  bindTouch($('dpad'), 'dpad');
  bindTouch(ui.nitro, 'nitro');
  // Güvenlik ağı: kaybolan touchend olursa, belgedeki gerçek aktif dokunuş listesiyle eşitle
  const reconcile = e => {
    if (!padTouches.size) return;
    const live = new Set();
    for (const t of e.touches) live.add('t' + t.identifier);
    let changed = false;
    for (const id of [...padTouches.keys()]) {
      if (id[0] === 't' && !live.has(id) && !(e.type === 'touchstart' && [...e.changedTouches].some(t => 't' + t.identifier === id))) {
        padTouches.delete(id); changed = true;
      }
    }
    if (changed) syncInput();
  };
  document.addEventListener('touchstart', reconcile, { capture: true, passive: true });
  document.addEventListener('touchend', reconcile, { capture: true, passive: true });
  document.addEventListener('touchcancel', reconcile, { capture: true, passive: true });

  // Tuşları yalnızca oyun aktifken göster; gizlenirken basılı her şeyi bırak
  function updateCtrlVisibility() {
    const want = (state === 'play' || state === 'intro') && !paused;
    if (want === ctrlOn) return;
    ctrlOn = want;
    document.body.classList.toggle('ctrl-on', want);
    if (!want) releasePad();
  }

  // Tek satırlık ekstralar (giriş ekranı)
  function applyExtras() {
    Sfx.setDroneAllowed(!extras.noDrone);
  }
  EXTRAS.forEach(([key, label]) => {
    const row = document.createElement('button');
    row.className = 'extra-row' + (extras[key] ? ' on' : '');
    row.setAttribute('aria-pressed', extras[key] ? 'true' : 'false');
    row.innerHTML = `<span>${label}</span><span class="sw"></span>`;
    row.addEventListener('click', () => {
      extras[key] = !extras[key];
      row.classList.toggle('on', extras[key]);
      row.setAttribute('aria-pressed', extras[key] ? 'true' : 'false');
      try { localStorage.setItem('lc_extras', JSON.stringify(extras)); } catch (e) { /* yok say */ }
      applyExtras();
      Sfx.unlock();
      Sfx.click();
      row.blur();
    });
    ui.extras.appendChild(row);
  });
  applyExtras();

  // =========================================================
  //  MARKET (kostümler alt alta satırlar halinde) & SEÇENEKLER
  // =========================================================
  const previews = [];
  let shopMsgT = 0;
  function shopMessage(txt, bad) {
    ui.shopMsg.textContent = txt;
    ui.shopMsg.classList.toggle('bad', !!bad);
    ui.shopMsg.classList.add('on');
    clearTimeout(shopMsgT);
    shopMsgT = setTimeout(() => ui.shopMsg.classList.remove('on'), 2200);
  }
  function denyBtn(btn) {
    Sfx.denied();
    btn.classList.remove('shake');
    void btn.offsetWidth;
    btn.classList.add('shake');
  }
  function renderShop() {
    updateGoldUI();
    SKINS.forEach((sk, i) => {
      const row = ui.skinList.children[i];
      const btn = row.querySelector('button');
      const owned = shopData.owned.includes(sk.id);
      const eq = shopData.skin === sk.id;
      const poor = !owned && gold < sk.price;
      row.classList.toggle('owned', owned);
      row.classList.toggle('eq', eq);
      row.querySelector('.price').innerHTML = owned
        ? (sk.price ? 'SAHİPSİN' : 'ÜCRETSİZ')
        : `<i class="coin-ico"></i>${sk.price} ALTIN`;
      btn.className = 'shop-buy' + (eq ? ' eq' : owned ? ' own' : poor ? ' poor' : ' buy');
      btn.setAttribute('aria-disabled', eq || poor ? 'true' : 'false');
      if (eq) btn.innerHTML = '✔ KUŞANILDI';
      else if (owned) btn.innerHTML = 'KUŞAN';
      else if (poor) btn.innerHTML = `SATIN AL<small>YETERSİZ · ${sk.price - gold} EKSİK</small>`;
      else btn.innerHTML = 'SATIN AL';
    });
  }
  function onSkinClick(sk, btn) {
    Sfx.unlock();
    const owned = shopData.owned.includes(sk.id);
    if (shopData.skin === sk.id) { Sfx.click(); return; }
    if (owned) {
      shopData.skin = sk.id;
      saveShop();
      Sfx.click();
      shopMessage(`${sk.name} KUŞANILDI`);
    } else if (gold >= sk.price) {
      gold -= sk.price;
      saveGold();
      shopData.owned.push(sk.id);
      shopData.skin = sk.id;
      saveShop();
      Sfx.buy();
      shopMessage(`${sk.name} SATIN ALINDI · KUŞANILDI`);
    } else {
      denyBtn(btn);
      shopMessage(`YETERSİZ ALTIN — ${sk.price - gold} ALTIN DAHA GEREKLİ`, true);
      return;
    }
    renderShop();
  }
  // satırları bir kez oluştur
  SKINS.forEach(sk => {
    const row = document.createElement('div');
    row.className = 'skin-row';
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 136;
    const info = document.createElement('div');
    info.className = 'info';
    info.innerHTML = `<div class="nm">${sk.name}</div><div class="ds">${sk.note}</div><div class="price"></div>`;
    const btn = document.createElement('button');
    btn.addEventListener('click', () => { onSkinClick(sk, btn); btn.blur(); });
    row.append(cv, info, btn);
    ui.skinList.appendChild(row);
    previews.push({ cv, c: cv.getContext('2d'), id: sk.id });
  });
  function drawPreviews() {
    for (const pv of previews) {
      const c = pv.c;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, pv.cv.width, pv.cv.height);
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.translate(38, 63 + Math.sin(time * 3) * 1.5);
      c.scale(0.85, 0.85);
      const nit = 0.5 + 0.5 * Math.sin(time * 1.3);
      drawCharacter(c, pv.id, 30, 46, { vy: Math.sin(time * 2) * 200, nitro: nit, duck: 0, t: time });
    }
  }
  // Ana menü alt ekranları: 'shop' | 'options' | null
  function openPanel(name) {
    if (state !== 'title' || menuPanel) return;
    Sfx.unlock();
    Sfx.click();
    menuPanel = name;
    if (name === 'shop') { ui.shopMsg.classList.remove('on'); renderShop(); }
    ui.title.classList.remove('show');
    (name === 'shop' ? ui.shop : ui.options).classList.add('show');
  }
  function closePanel() {
    if (!menuPanel) return;
    Sfx.click();
    (menuPanel === 'shop' ? ui.shop : ui.options).classList.remove('show');
    menuPanel = null;
    ui.title.classList.add('show');
    updateGoldUI();
  }
  ui.shopBtn.addEventListener('click', () => { openPanel('shop'); ui.shopBtn.blur(); });
  ui.optionsBtn.addEventListener('click', () => { openPanel('options'); ui.optionsBtn.blur(); });
  ui.shopClose.addEventListener('click', () => { closePanel(); ui.shopClose.blur(); });
  ui.optionsClose.addEventListener('click', () => { closePanel(); ui.optionsClose.blur(); });

  // Butonlar
  ui.play.addEventListener('click', startGame);
  ui.retry.addEventListener('click', () => retry(false));
  ui.zero.addEventListener('click', () => retry(true));
  ui.menu.addEventListener('click', toMenu);
  ui.resume.addEventListener('click', () => { setPaused(false); Sfx.click(); });
  function toggleSound() {
    const on = Sfx.toggle();
    ui.sound.classList.toggle('muted', !on);
    if (on) {
      Sfx.click();
      if (state === 'play' || state === 'intro') Sfx.startDrone();
    } else {
      Sfx.stopDrone();
    }
  }
  ui.sound.addEventListener('click', e => { e.stopPropagation(); toggleSound(); ui.sound.blur(); });
  ui.sound.classList.toggle('muted', !Sfx.enabled);
  // Butonlar klavye odağını tutmasın (Space tekrar tıklamasın)
  document.querySelectorAll('button').forEach(b => b.addEventListener('mouseup', () => b.blur()));

  // =========================================================
  //  DÖNGÜ
  // =========================================================
  ui.titleBest.textContent = best;
  ui.hudBest.textContent = 'BEST ' + best;
  updateGoldUI();
  updateShieldUI();
  spawnCursor = W * 0.3;
  firstPattern = false;

  let last = performance.now();
  let frameErr = 0;
  function frame(now) {
    requestAnimationFrame(frame);   // önce planla: tek karelik hata döngüyü durdurmasın
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;          // NaN / negatif koruması
    if (dt > 0.05) dt = 0.05;       // üst sınır: sekme dönüşü / takılmada sıçrama yok
    try {
      updateCtrlVisibility();
      if (!paused) update(dt);
      render();
      if (menuPanel === 'shop') drawPreviews();
    } catch (err) {
      if (frameErr++ < 3) console.warn('[LASER CORRIDOR] kare atlandı:', err);
    }
  }
  requestAnimationFrame(frame);
})();
