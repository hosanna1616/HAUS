// Scroll-driven animation for the home page. Returns a cleanup function.
// Film beats (in frames of the 125-frame sequence): grind explode 0-25, powder lands + kettle 25-52,
// pour 52-89, drip and crane down to the pool 89-124.
const FA = 25, FB = 52, FP = 89;
const POUR_DUR = 2.4;
const WALL = { s1: '#ECE1D5', s2: '#EADBCC', s3: '#E2D2BF', s4: '#F1E7DD' };

export function startStory({ Lenis, FRAME_COUNT, loadOrder, nearestLoaded, connectionTier }) {
  const $ = id => document.getElementById(id);
  const root = $('story');
  if (!root) return () => {};
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (v, a, b) => clamp((v - a) / (b - a));
  const eo = t => 1 - Math.pow(1 - t, 3);
  const eio = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tier = connectionTier(navigator.connection);
  const useVideo = !RM && tier === 'full';
  const off = new AbortController(), on = { signal: off.signal };
  const timers = [];
  let alive = true, raf = 0, dirty = true, dF = -1;

  // ---------- film frames: started after the page itself has loaded ----------
  const frames = new Array(FRAME_COUNT).fill(null);
  let coarseLeft = Math.ceil(FRAME_COUNT / 16) + 1, ready = false;
  function loadFrames() {
    if (RM || !alive) return;
    const set = innerWidth <= 820 || tier !== 'full' ? 'sm' : 'lg';
    const queue = loadOrder(FRAME_COUNT, tier === 'lite' ? 4 : tier === 'slow' ? 2 : 1);
    const next = () => {
      if (!alive || !queue.length) return;
      const i = queue.shift(), img = new Image();
      img.decoding = 'async';
      const done = ok => {
        if (ok) frames[i] = img;
        if (--coarseLeft === 0) ready = frames.filter(Boolean).length > 4;
        dirty = true; next();
      };
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = `/media/film/${set}/${String(i).padStart(3, '0')}.webp`;
    };
    const lanes = tier === 'full' ? 6 : 2;
    for (let n = 0; n < lanes; n++) next();
  }

  const loop1 = $('loop1'), loop3 = $('loop3');
  function loadVideos() {
    if (!useVideo || !alive) return;
    const w = innerWidth <= 820 ? 960 : 1280;
    loop1.src = `/media/hero-loop-${w}.mp4`;
    loop3.src = `/media/sip-loop-${w}.mp4`;
    loop1.play().catch(() => {});
    loop1.addEventListener('playing', () => { dirty = true; }, on);
  }
  const startMedia = () => { loadVideos(); loadFrames(); };
  if (document.readyState === 'complete') startMedia();
  else window.addEventListener('load', startMedia, { ...on, once: true });

  // ---------- geometry ----------
  let W = innerWidth, H = innerHeight, MOB = false, DPR = 1;
  const FOCUS = { s1: .5, s2: .64, s3: .5, s4: .5 };
  function rect(key) {
    let r;
    if (!MOB) {
      const z = key === 's4' ? 1.12 : 1, s = Math.max(W / 1920, H / 1080) * z, w = 1920 * s, h = 1080 * s;
      r = { x: clamp(W * .5 - w / 2, W - w, 0), y: (H - h) / 2, w, h };
    } else {
      const h = Math.max(H * .58, W * 1.2 * 9 / 16), w = h * 16 / 9;
      r = { x: clamp(W * .5 - FOCUS[key] * w, W - w, 0), y: H - h, w, h };
    }
    const k = .014;
    return { x: r.x - r.w * k, y: r.y - r.h * k, w: r.w * (1 + 2 * k), h: r.h * (1 + 2 * k) };
  }
  const place = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', right: 'auto', bottom: 'auto', maxWidth: 'none' });
  const cf = $('cf'), xf = cf.getContext('2d', { willReadFrequently: true });
  const R = {};
  function layout() {
    if (!root.isConnected) return;
    W = innerWidth; H = innerHeight; MOB = W <= 820 || W / H < 1; DPR = Math.min(devicePixelRatio || 1, 1.5);
    cf.width = Math.round(W * DPR); cf.height = Math.round(H * DPR);
    for (const k of ['s1', 's2', 's3', 's4']) R[k] = rect(k);
    R.f = R.s1;
    place($('still1'), R.s1); place(loop1, R.s1); place($('still2'), R.s2); place($('still3'), R.s3); place(loop3, R.s3); place($('shopimg'), R.s4);
    $('film').style.background = MOB ? WALL.s2 : '';
    [['s1', 'fd1'], ['f', 'fdf'], ['s3', 'fd3']].forEach(([k, fd]) => {
      const f = $(fd); f.style.display = MOB ? 'block' : 'none';
      const c = WALL[k === 'f' ? 's2' : k];
      if (MOB) Object.assign(f.style, { top: (R[k].y - 2) + 'px', height: (R[k].h * .3) + 'px', background: `linear-gradient(${c}, ${c}00)` });
    });
    $('shop').style.background = MOB ? WALL.s4 : '';
    const wd = $('word'); place(wd, R.s1);
    wd.querySelector('.w1').style.cssText = `font-size:${R.s1.w * .162}px;top:${R.s1.h * .3}px`;
    wd.querySelector('.w2').style.cssText = `font-size:${R.s1.w * .132}px;top:${R.s1.h * .515}px`;
    positionText();
    dirty = true; dF = -1;
  }

  // ---------- text positions (1440x900 frame units on desktop; stacked on phones) ----------
  const set = (el, o) => Object.assign(el.style, o);
  const U = v => `calc(${v} * var(--u))`, M = v => `calc(${v} * var(--m))`;
  function positionText() {
    const [f1, f2, f3, f4] = ['f1', 'f2', 'f3', 'f4'].map($);
    const q = (f, s) => f.querySelector(s);
    if (!MOB) {
      for (const f of [f1, f2, f3, f4]) set(f, { left: '50%', top: '50%', width: U(1440), height: U(900), transform: 'translate(-50%,-50%)' });
      set(q(f1, '.crumb'), { left: U(93), top: U(296) });
      set(q(f1, '.calm'), { left: U(90), top: U(334), fontSize: U(150), transform: 'scaleX(.86)' });
      set(q(f1, '.mill'), { left: U(1020), top: U(334), fontSize: U(150), transform: 'scaleX(.8)' });
      set(q(f1, '.copy'), { left: U(93), top: U(512) });
      set(q(f1, '.cta'), { left: U(93), top: U(640) });
      set(q(f1, '.slide'), { left: U(1168), top: U(552) });
      set(q(f2, '.crumb'), { left: U(97), top: U(150) });
      set(q(f2, '.pourw'), { left: U(96), top: U(186), fontSize: U(130), transform: 'scaleX(.86)' });
      set(q(f2, '.matcha'), { left: U(94), top: U(288), fontSize: U(205), transform: 'scaleX(.82)' });
      set(q(f2, '.arrow'), { left: U(492), top: U(232), width: U(150), height: U(40) });
      set(q(f2, '.copy'), { left: U(97), top: U(522), width: U(260) });
      set(q(f2, '.cta'), { left: U(97), top: U(624) });
      set(q(f2, '.slide'), { left: U(1168), top: U(468) });
      set(q(f3, '.crumb'), { left: U(97), top: U(228) });
      set(q(f3, '.sip1'), { left: U(98), top: U(262), fontSize: U(158), transform: 'scaleX(.9)' });
      set(q(f3, '.sip2'), { left: U(98), top: U(500), fontSize: U(158), transform: 'scaleX(.9)' });
      set(q(f4, '.crumb'), { left: U(67), top: U(112) });
      set(q(f4, '.head'), { left: '50%', top: U(78), fontSize: U(80), transform: 'translateX(-50%) scaleX(.84)' });
      set(q(f4, '.swoosh'), { left: U(500), top: U(80), width: U(560), height: U(230) });
      set(q(f4, '.shopnow'), { left: '50%', top: U(282), marginLeft: U(-80), width: U(160), justifyContent: 'center' });
      set(q(f4, '.cards'), { top: '0' });
      set(q(f4, '.c1'), { left: U(46), top: U(392), width: U(244) });
      set(q(f4, '.c2'), { left: U(300), top: U(462), width: U(244) });
      set(q(f4, '.c3'), { left: U(898), top: U(446), width: U(244) });
      set(q(f4, '.c4'), { left: U(1150), top: U(384), width: U(244) });
    } else {
      for (const f of [f1, f2, f3, f4]) set(f, { left: '0', top: '0', width: '100%', height: '100%', transform: 'none' });
      const t0 = 84;
      set(q(f1, '.crumb'), { left: M(20), top: t0 + 'px' });
      set(q(f1, '.calm'), { left: M(18), top: `${t0 + 26}px`, fontSize: M(72), transform: 'scaleX(.86)' });
      set(q(f1, '.mill'), { left: M(18), top: `calc(${t0 + 26}px + ${M(66)})`, fontSize: M(72), transform: 'scaleX(.86)' });
      set(q(f1, '.copy'), { left: M(20), top: `calc(${t0 + 40}px + ${M(132)})` });
      set(q(f1, '.cta'), { left: M(20), top: `calc(${t0 + 52}px + ${M(212)})` });
      set(q(f2, '.crumb'), { left: M(20), top: t0 + 'px' });
      set(q(f2, '.pourw'), { left: M(18), top: `${t0 + 26}px`, fontSize: M(64), transform: 'scaleX(.86)' });
      set(q(f2, '.matcha'), { left: M(16), top: `calc(${t0 + 26}px + ${M(52)})`, fontSize: M(94), transform: 'scaleX(.82)' });
      set(q(f2, '.arrow'), { left: M(250), top: `calc(${t0 + 26}px + ${M(26)})`, width: M(90), height: M(24) });
      set(q(f2, '.copy'), { left: M(20), top: `calc(${t0 + 40}px + ${M(140)})`, width: M(220) });
      set(q(f2, '.cta'), { left: M(20), top: `calc(${t0 + 52}px + ${M(208)})` });
      set(q(f3, '.crumb'), { left: M(20), top: t0 + 'px' });
      set(q(f3, '.sip1'), { left: M(18), top: `${t0 + 26}px`, fontSize: M(96), transform: 'scaleX(.9)' });
      set(q(f3, '.sip2'), { left: M(18), top: `calc(100% - ${M(150)})`, fontSize: M(96), transform: 'scaleX(.9)' });
      set(q(f4, '.crumb'), { left: M(20), top: t0 + 'px' });
      set(q(f4, '.head'), { left: '50%', top: `${t0 + 30}px`, fontSize: M(46), transform: 'translateX(-50%) scaleX(.9)' });
      set(q(f4, '.swoosh'), { left: `calc(50% - ${M(130)})`, top: `${t0 + 28}px`, width: M(300), height: M(124) });
      set(q(f4, '.shopnow'), { left: '50%', top: `calc(${t0 + 40}px + ${M(100)})`, marginLeft: M(-70), width: M(140), justifyContent: 'center' });
      set(q(f4, '.cards'), { top: `calc(${t0 + 60}px + ${M(150)})` });
      for (const c of f4.querySelectorAll('.card')) c.style.width = 'calc(118 * var(--k))';
    }
  }

  function draw(img) {
    const r = R.f;
    xf.setTransform(DPR, 0, 0, DPR, 0, 0); xf.clearRect(0, 0, W, H);
    xf.drawImage(img, r.x, r.y, r.w, r.h);
  }
  // phones: the wall above the film takes the colour of the frame's own top edge
  function wallFromFilm() {
    const y = Math.max(0, Math.round((R.f.y + R.f.h * .07) * DPR)), ew = Math.max(1, Math.round(cf.width * .1));
    let r = 0, g = 0, b = 0, n = 0;
    for (const x of [0, cf.width - ew]) {
      const d = xf.getImageData(x, y, ew, 2).data;
      for (let i = 0; i < d.length; i += 8) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    }
    const rgb = `${r / n | 0},${g / n | 0},${b / n | 0}`;
    $('film').style.background = `rgb(${rgb})`; $('fdf').style.background = `linear-gradient(rgb(${rgb}), rgba(${rgb},0))`;
  }

  // ---------- scroll ----------
  const lenis = RM ? null : new Lenis({ duration: 1.25, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, autoRaf: false });
  root.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#s"]');
    if (!a) return;
    e.preventDefault();
    const t = $(a.getAttribute('href').slice(1));
    // the shop is revealed part way through section 3, so go past its top
    const y = t.getBoundingClientRect().top + window.scrollY + (t.id === 's3' && a.classList.contains('pill') ? innerHeight * .55 : 0);
    lenis ? lenis.scrollTo(y, { duration: 1.6 }) : window.scrollTo(0, y);
  }, on);

  let tPour = 0, last = performance.now(), shopIn = false, entranceDone = false;
  timers.push(setTimeout(() => { entranceDone = true; }, 2300));
  const OUT = [...root.querySelectorAll('#f1 > *, #f2 > *, #f3 > *')];
  function blurOut() {
    if (!entranceDone) return;
    const a = MOB ? 22 : H * 80 / 900 * .9 - Math.max(70, H * .13) * .35, b = MOB ? 74 : H * 80 / 900 * .9 + Math.max(70, H * .13);
    const tops = OUT.map(el => el.getBoundingClientRect().top);
    OUT.forEach((el, i) => { const o = seg(tops[i], a, b);
      el.style.opacity = o > .999 ? '' : o; el.style.filter = o > .999 ? '' : `blur(${(1 - o) * 9}px)`; });
  }

  function tick(now) {
    // React removes the page from the screen just before it runs our cleanup
    if (!root.isConnected) return;
    if (!alive) return;
    if (innerWidth !== W || innerHeight !== H) layout(); // some phones change size without a resize event
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (lenis) lenis.raf(now);
    blurOut();
    const sy = window.scrollY, E = H * .45, S = H * .55; // the real position: correct for wheel, touch and jumps
    const p1 = clamp(sy / E), live = ready, fLast = FRAME_COUNT - 1;
    const idle = p1 < .004 || !live;
    const playing = useVideo && loop1.readyState > 2;
    loop1.style.opacity = idle && playing ? 1 : 0;
    $('still1').style.opacity = $('fd1').style.opacity = idle ? 1 : 0;
    if (idle) { if (playing && loop1.paused) loop1.play().catch(() => {}); } else if (!loop1.paused) loop1.pause();
    const s2Top = H + E - sy, arrive = clamp(1 - s2Top / H);
    const s3Top = 2 * H + E - sy, q = clamp(1 - s3Top / H), p3 = clamp(-s3Top / S);
    tPour = clamp(tPour + (arrive > .985 ? dt / POUR_DUR : -dt / .9));
    const fPour = arrive < .985 && tPour === 0 ? lerp(FA, FB, eio(arrive)) : FB + tPour * (FP - FB);
    const fF = arrive <= 0 ? p1 * FA : q > 0 ? lerp(fPour, fLast, eio(q)) : fPour;
    const docked3 = live && q > .995;
    const showFilm = live && !idle && !docked3;
    cf.style.opacity = $('fdf').style.opacity = showFilm ? 1 : 0;
    $('still2').style.opacity = live ? 0 : 1;
    if (showFilm) {
      const i = nearestLoaded(frames, Math.round(clamp(fF, 0, fLast)));
      if (i >= 0 && (dirty || i !== dF)) { draw(frames[i]); dF = i; if (MOB) wallFromFilm(); }
    }
    const ew = eo(seg(p1, .3, 1));
    const wd = $('word'); wd.style.transform = `translateY(${(1 - ew) * H * .55}px)`; wd.style.opacity = seg(p1, .3, .62);
    const sipOn = docked3 || !live;
    $('still3').style.opacity = sipOn ? 1 : 0;
    loop3.style.opacity = sipOn && loop3.readyState > 2 ? 1 : 0;
    $('sipwrap').style.background = MOB && sipOn ? WALL.s3 : '';
    $('fd3').style.opacity = sipOn ? 1 : 0;
    const vis3 = s3Top < H && s3Top > -(H + S);
    if (useVideo && loop3.src && sipOn && vis3 && p3 < .98) { if (loop3.paused) loop3.play().catch(() => {}); }
    else if (!loop3.paused) loop3.pause();
    const dz = eio(seg(p3, .12, .78));
    const sw = $('sipwrap'); sw.style.opacity = 1 - dz * .999; sw.style.filter = dz > .001 && !MOB ? `blur(${dz * 9}px)` : 'none';
    $('f3').style.marginTop = (-seg(p3, 0, .6) * H * .3) + 'px';
    const sh = $('shop'); sh.style.opacity = dz;
    const si = $('shopimg');
    si.style.filter = dz < .999 && !MOB ? `blur(${(1 - dz) * 10}px)` : 'none'; si.style.transform = `scale(${1 + (1 - dz) * .04})`;
    if (!shopIn && p3 > .55) { shopIn = true; sh.classList.add('in', 'live'); }
    else if (shopIn && p3 < .35) { shopIn = false; sh.classList.remove('in', 'live'); }
    dirty = false;
    raf = requestAnimationFrame(tick);
  }

  // ---------- start ----------
  layout();
  window.addEventListener('resize', layout, on);
  root.querySelectorAll('#f1 .rv').forEach((el, i) => { el.style.transitionDelay = (.15 + i * .08) + 's'; });
  raf = requestAnimationFrame(() => { root.classList.add('go'); raf = requestAnimationFrame(tick); });
  if (RM) { root.classList.add('go'); $('shop').classList.add('in'); }

  return () => {
    alive = false; off.abort(); cancelAnimationFrame(raf); timers.forEach(clearTimeout); lenis?.destroy();
    loop1.pause(); loop3.pause();
  };
}
