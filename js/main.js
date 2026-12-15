/* The Work Behind Every Build — scroll choreography
   One rAF-driven loop reads the scroll position and updates: the living drawing, the page colour,
   the pinned opening (hero → approach), the case study, the film frame and the parallax layers. */
(() => {
  'use strict';

  /* ── Edit these ─────────────────────────────────────────────── */
  const VIDEO_SRC = '';          // e.g. 'assets/videos/behind-the-build.mp4' — leave empty until the film exists
  const VIDEO_POSTER = '';       // optional poster image path

  // Work-sample collections. Add a real file to `file` (PDF or image) and it will open in the preview.
  const collections = {
    coordination: {
      number: '01', title: 'Project Coordination', label: 'PROJECT COORDINATION',
      image: 'assets/images/site-story.webp', alt: 'Residential renovation site with framing and a coordinator checking the work',      
documents: [
  { title: 'Project overview/dashboard', file: 'assets/documents/01_Project_Overview_Dashboard - Working View.pdf' },
  { title: 'Project tracker', file: 'assets/documents/02_Project_Tracker - Working View.pdf' },
  { title: 'Project schedule', file: 'assets/documents/03_Project_Schedule - Working View.pdf' },
  { title: 'Daily site report', file: 'assets/documents/04_Daily_Site_Report.pdf' },
  { title: 'Action item register', file: 'assets/documents/05_Action_Item_Register - Working View.pdf' }
]
    },
    procurement: {
      number: '02', title: 'Procurement & Materials', label: 'PROCUREMENT & MATERIALS',
      image: 'assets/images/procurement-cover.webp', alt: 'Timber, tile and finish samples selected for a renovation',      
documents: [
  { title: 'Material request', file: 'assets/documents/06_Material_Request.pdf' },
  { title: 'Supplier comparison sheet', file: 'assets/documents/07_Supplier_Comparison_Sheet - Working View.pdf' },
  { title: 'Purchase order', file: 'assets/documents/08_Purchase_Order.pdf' },
  { title: 'Procurement register', file: 'assets/documents/09_Procurement_Register - Working View.pdf' },
  { title: 'Material delivery tracker', file: 'assets/documents/10_Material_Delivery_Tracker - Working View.pdf' }
]
    },
    documentation: {
      number: '03', title: 'Project Documentation', label: 'PROJECT DOCUMENTATION',
      image: 'assets/images/materials-detail.webp', alt: 'Construction plans and tools laid out beside residential renovation work',
documents: [
  { title: 'Meeting minutes', file: 'assets/documents/11_Meeting_Minutes.pdf' },
  { title: 'Email correspondence', file: 'assets/documents/12_Email_Correspondence.pdf' },
  { title: 'Document register', file: 'assets/documents/13_Document_Register - Working View.pdf' },
  { title: 'Coordination records', file: 'assets/documents/14_Coordination_Records.pdf' },
  { title: 'Client progress update email', file: 'assets/documents/15_Client_Progress_Update_Email.pdf' }
]
    },
    reporting: {
      number: '04', title: 'Reporting & Administration', label: 'REPORTING & ADMINISTRATION',
      image: 'assets/images/documentation-cover.webp', alt: 'Renovation interior showing work in progress and finished areas',
documents: [
  { title: 'Project status report', file: 'assets/documents/16_Project_Status_Report.pdf' },
  { title: 'Budget tracker', file: 'assets/documents/17_Budget_Tracker - Working View.pdf' },
  { title: 'Cost summary', file: 'assets/documents/18_Cost_Summary.pdf' },
  { title: 'Weekly executive briefing', file: 'assets/documents/19_Weekly_Executive_Briefing.pdf' },
  { title: 'Expense report or administrative SOP/checklist', file: 'assets/documents/20_Expense_Report_and_Admin_Checklist - Working View.pdf' }
]
    }
  };
  /* ───────────────────────────────────────────────────────────── */

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (u, a, b) => clamp((u - a) / (b - a));
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const D = window.Drawings;
  const NS = 'http://www.w3.org/2000/svg';

  const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = rmQuery.matches;
  const q = (v) => (reduced ? (v > 0.5 ? 1 : 0) : v);          // reduced motion: states switch, nothing glides
  rmQuery.addEventListener?.('change', (e) => { reduced = e.matches; document.documentElement.classList.toggle('is-reduced', reduced); requestTick(); });
  document.documentElement.classList.toggle('is-reduced', reduced);

  let vw = innerWidth, vh = innerHeight, y = scrollY;
  const mobile = () => vw <= 820;

  /* ── SVG helpers ─────────────────────────────────────────────── */
  function mk(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (parent) parent.appendChild(e);
    return e;
  }
  function drawable(parent, paths, attrs) {
    const g = mk('g', attrs, parent);
    const els = paths.map((p) => {
      const d = typeof p === 'string' ? { d: p, w: 1, o: 1 } : p;
      return mk('path', { d: d.d, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1.01, 'stroke-width': d.w, 'stroke-opacity': d.o }, g);
    });
    return { g, els, draw: 0, alpha: 0 };
  }
  function setDraw(grp, p, stagger = 0.7) {
    const n = grp.els.length;
    grp.els.forEach((el, i) => {
      const local = clamp(p * (1 + stagger) - (i / n) * stagger);
      el.style.strokeDashoffset = local <= 0 ? 1.01 : (1 - local).toFixed(4);
    });
  }

  /* ── The living drawing (fixed background) ───────────────────── */
  const planSvg = $('#plan-svg');
  const bg = {};
  if (planSvg && D) {
    bg.axes = drawable(planSvg, D.axes);
    bg.bubbles = mk('g', {}, planSvg);
    D.bubbles.forEach((b) => {
      mk('circle', { cx: b.x, cy: b.y, r: 14 }, bg.bubbles);
      const t = mk('text', { x: b.x, y: b.y }, bg.bubbles); t.textContent = b.t;
    });
    bg.elev1 = drawable(planSvg, D.elevation, { transform: 'translate(0 -20)' });
    bg.plan = drawable(planSvg, D.plan);
    bg.detail = drawable(planSvg, D.detail);
    bg.plan2 = drawable(planSvg, D.plan, { transform: 'translate(150 40) scale(.92)' });
    bg.elev2 = drawable(planSvg, D.elevation, { transform: 'translate(-300 -10)' });
    // On narrow screens show the centre of the drawing, where everything is composed
    const setView = () => planSvg.setAttribute('viewBox', mobile() ? '330 0 940 900' : '0 0 1600 900');
    setView(); addEventListener('resize', setView);
  }

  /* ── Wireframes traced over photographs ──────────────────────── */
  function buildWire(svgEl, data, W, H) {
    if (!svgEl) return null;
    return drawable(svgEl, data.map((pts, i) => ({ d: D.toPath(pts, W, H), w: 1, o: 1 })));
  }
  const heroWire = buildWire($('#hero-wire'), D.heroWire, 1672, 941);
  const caseWire = buildWire($('#case-wire'), D.caseWire, 1024, 1536);

  /* ── Elements ────────────────────────────────────────────────── */
  const header = $('#site-header');
  const rail = $('.rail');
  const progressLine = $('.scroll-progress span');
  const opening = $('#opening'), stage = $('#opening-stage');
  const heroMedia = $('#hero-media'), heroFrame = $('.hero-frame'), heroEl = $('.hero'), approachEl = $('.approach');
  const win = $('#story-window'), storyScan = $('#story-scan'), storyFrame = $('#story-frame'), storyCover = $('#story-cover');
  const storyTint = $('#story-tint'), thread = $('#story-thread'), storyBar = $('#story-bar'), storyCount = $('#story-count');
  const pins = $$('.pin'), beats = $$('.beat');
  const about = $('#about'), work = $('#work'), project = $('#project'), video = $('#video'), contact = $('#contact');
  const caseStage = $('#case-stage'), caseFrame = $('#case-frame'), clauses = $$('.clause'), caseSteps = $$('.case-steps i'), caseSentence = $('#case-sentence');
  const filmStage = $('#film-stage'), filmFrame = $('#film-frame'), filmImg = $('#film-img');

  /* The four pins and the thread that connects them (percent of the photograph) */
  const PIN_XY = [[67.5, 50], [36, 87], [82, 78], [46, 44]];
  const BEAT_AT = [0.34, 0.48, 0.62, 0.76, 0.88];
  const px = (p) => [p[0] * 1672 / 100, p[1] * 941 / 100];
  const threadSegs = [];
  if (thread) {
    const link = (a, b, bend) => {
      const [x0, y0] = px(a), [x1, y1] = px(b);
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0;
      return `M${x0.toFixed(0)} ${y0.toFixed(0)}Q${(mx - dy * bend).toFixed(0)} ${(my + dx * bend).toFixed(0)} ${x1.toFixed(0)} ${y1.toFixed(0)}`;
    };
    const ds = [link(PIN_XY[0], PIN_XY[1], .16), link(PIN_XY[1], PIN_XY[2], -.14), link(PIN_XY[2], PIN_XY[3], .18), link(PIN_XY[3], PIN_XY[0], -.2)];
    ds.forEach((d) => {
      const glow = mk('path', { d, pathLength: 1, class: 'glow', 'stroke-dasharray': 1, 'stroke-dashoffset': 1.01 }, thread);
      const line = mk('path', { d, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1.01 }, thread);
      threadSegs.push([glow, line]);
    });
  }

  /* ── Measurements ────────────────────────────────────────────── */
  const geo = {};
  function measure() {
    vw = innerWidth; vh = innerHeight;
    Object.entries({ opening, about, work, project, video, contact }).forEach(([k, el]) => {
      const r = el.getBoundingClientRect();
      geo[k] = { top: r.top + scrollY, h: r.height, bottom: r.bottom + scrollY };
    });
  }

  /* ── Page colour ─────────────────────────────────────────────── */
  const THEMES = { dark: { bg: [23, 44, 61], line: [168, 194, 182, .3] }, light: { bg: [245, 243, 238], line: [23, 44, 61, .14] } };
  let themeSections = [];
  function themeAt(yy) {
    if (!themeSections.length) return 1;
    let t = themeSections[0].dark;
    for (let i = 1; i < themeSections.length; i++) {
      const b = themeSections[i].top;
      const k = smooth((yy - (b - vh * 0.35)) / (vh * 0.5));
      t = lerp(t, themeSections[i].dark, k);
    }
    return t;
  }
  let lastBg = '';
  function applyTheme() {
    const t = themeAt(y + vh * 0.5);
    const a = THEMES.dark, b = THEMES.light;
    const mix = (i) => Math.round(lerp(b.bg[i], a.bg[i], t));
    const bgc = `rgb(${mix(0)},${mix(1)},${mix(2)})`;
    if (bgc !== lastBg) {
      lastBg = bgc;
      const root = document.documentElement.style;
      root.setProperty('--bg', bgc);
      root.setProperty('--line', `rgba(${Math.round(lerp(b.line[0], a.line[0], t))},${Math.round(lerp(b.line[1], a.line[1], t))},${Math.round(lerp(b.line[2], a.line[2], t))},${lerp(b.line[3], a.line[3], t).toFixed(3)})`);
    }
    const hdrLight = themeAt(y + 40) < 0.5;
    header.classList.toggle('on-light', hdrLight && !header.classList.contains('menu-open'));
    rail?.classList.toggle('on-light', t < 0.5);
  }

  /* ── Drawing targets ─────────────────────────────────────────── */
  const loadStart = performance.now();
  let u = 0;                                            // opening progress
  function drawingTargets() {
    const g = geo; if (!g.opening) return;
    const loadT = easeOut((performance.now() - loadStart) / 2600);
    const T = {
      axes: { draw: loadT, alpha: 1 },
      elev1: { draw: seg(u, .04, .2), alpha: 1 - seg(u, .21, .3) },
      plan: { draw: seg(u, .2, .5), alpha: (u > .2 ? 1 : 0) * (1 - seg(y, g.about.top - vh * .55, g.about.top + vh * .1)) },
      detail: { draw: clamp((y + vh * .85 - g.about.top) / (vh * 1.5)), alpha: (1 - seg(y, g.project.top - vh * .7, g.project.top - vh * .1)) * .75 },
      plan2: { draw: clamp((y + vh * .8 - g.project.top) / (vh * 1.4)), alpha: 1 - seg(y, g.video.top - vh * .3, g.video.top + vh * .2) },
      elev2: { draw: clamp((y + vh * .9 - g.contact.top) / (vh * 1.1)), alpha: .7 }
    };
    return T;
  }
  function updateDrawing(instant) {
    const T = drawingTargets(); if (!T) return false;
    let moving = false;
    Object.keys(T).forEach((k) => {
      const grp = bg[k]; if (!grp) return;
      const tgtDraw = q(T[k].draw), tgtAlpha = q(T[k].alpha);
      if (instant || reduced) { grp.draw = tgtDraw; grp.alpha = tgtAlpha; }
      else {
        grp.draw = lerp(grp.draw, tgtDraw, .1); grp.alpha = lerp(grp.alpha, tgtAlpha, .1);
        if (Math.abs(grp.draw - tgtDraw) > .002 || Math.abs(grp.alpha - tgtAlpha) > .002) moving = true; else { grp.draw = tgtDraw; grp.alpha = tgtAlpha; }
      }
      grp.g.style.opacity = grp.alpha.toFixed(3);
      grp.g.style.display = grp.alpha < .004 ? 'none' : '';
      if (grp.draw !== grp._d) { setDraw(grp, grp.draw); grp._d = grp.draw; }
    });
    if (bg.bubbles) bg.bubbles.style.opacity = (bg.axes.alpha * seg(bg.axes.draw, .5, 1) * .9).toFixed(3);
    return moving;
  }

  /* ── OPENING: hero → approach ────────────────────────────────── */
  let panX = .5, lastActive = -2;
  function updateOpening() {
    if (!geo.opening) return false;
    const range = geo.opening.h - vh;
    u = clamp((y - geo.opening.top) / range);
    if (u >= 1 || u <= 0 && y < geo.opening.top - vh) { /* off-screen: nothing to do */ }

    const sw = stage.clientWidth, sh = stage.clientHeight;
    const wl = win.offsetLeft, wt = win.offsetTop, ww = win.offsetWidth, wh = win.offsetHeight;

    // 1. the hero photograph shrinks into the story window, tracing the house in wireframe
    const k = q(easeOut(seg(u, .03, .19)));
    heroMedia.style.clipPath = k > 0 ? `inset(${(wt * k).toFixed(1)}px ${((sw - wl - ww) * k).toFixed(1)}px ${((sh - wt - wh) * k).toFixed(1)}px ${(wl * k).toFixed(1)}px)` : 'none';
    // the photograph itself scales and travels so the whole composition lands inside the window
    const fw0 = heroFrame.offsetWidth, fh0 = heroFrame.offsetHeight;
    const c0x = heroFrame.offsetLeft + fw0 / 2, c0y = heroFrame.offsetTop + fh0 / 2;
    const sT = ww / fw0;
    heroFrame.style.setProperty('--zoom', lerp(reduced ? 1 : 1.07, sT, k).toFixed(4));
    heroFrame.style.setProperty('--tx', `${(k * (wl + ww / 2 - c0x)).toFixed(1)}px`);
    heroFrame.style.setProperty('--ty', `${(k * (wt + wh / 2 - c0y)).toFixed(1)}px`);
    heroMedia.style.setProperty('--wash', (1 - k).toFixed(3));
    if (heroWire) {
      const wp = q(seg(u, .08, .19));
      setDraw(heroWire, wp, .6);
      heroMedia.style.setProperty('--wire', clamp(wp * 4).toFixed(2));
    }
    const heroOp = 1 - seg(u, 0, .07);
    heroEl.style.setProperty('--hero-op', heroOp.toFixed(3));
    heroEl.style.visibility = heroOp < .02 ? 'hidden' : 'visible';

    // 2. the renovation-site photograph is scanned in over it
    const r = q(easeOut(seg(u, .19, .28)));
    storyScan.style.setProperty('--r', r.toFixed(4));
    heroMedia.style.visibility = r >= 1 ? 'hidden' : 'visible';
    win.style.setProperty('--meta', seg(u, .27, .32).toFixed(3));
    storyTint.style.opacity = lerp(.62, .08, easeOut(seg(u, .27, .7))).toFixed(3);
    storyTint.style.setProperty('--shade', (seg(u, .2, .27) * (1 - seg(u, .32, .37))).toFixed(3));

    // 3. headline, then four beats
    const titleOp = seg(u, .235, .3) * (1 - seg(u, .325, .355));
    approachEl.style.setProperty('--title-op', titleOp.toFixed(3));
    let active = -1;
    BEAT_AT.forEach((b, i) => { if (u >= b) active = i; });
    if (active !== lastActive) {
      lastActive = active;
      beats.forEach((el, i) => { el.classList.toggle('is-active', i === active); el.classList.toggle('is-past', i < active); });
      storyCount.textContent = `${String(clamp(active + 1, 1, 4)).padStart(2, '0')} — 04`;
    }
    pins.forEach((pin, i) => {
      const on = u >= BEAT_AT[i] - .004;
      pin.classList.toggle('is-on', on);
      pin.classList.toggle('is-now', active === i);
    });
    threadSegs.forEach(([glow, line], i) => {
      const p = q(easeOut(seg(u, BEAT_AT[i + 1] ?? .88, (BEAT_AT[i + 1] ?? .88) + .07)));
      const off = p <= 0 ? 1.01 : (1 - p);
      glow.style.strokeDashoffset = off; line.style.strokeDashoffset = off;
    });
    storyBar.style.transform = `scaleX(${seg(u, BEAT_AT[0], 1).toFixed(3)})`;
    approachEl.style.setProperty('--tail-op', seg(u, .9, .94).toFixed(2));

    // layered photographs
    stage.style.setProperty('--ia', q(easeOut(seg(u, .62, .7))).toFixed(3));
    stage.style.setProperty('--ib', q(easeOut(seg(u, .76, .84))).toFixed(3));

    // on narrow screens the photograph is wider than its window: pan to the pin being discussed
    const fw = storyFrame.offsetWidth, cw = storyCover.clientWidth;
    let ax = .5;
    if (fw > cw + 2) {
      const idx = active < 0 ? 0 : Math.min(active, 3);
      const pxp = PIN_XY[idx][0] / 100 * fw;
      const left = clamp(cw / 2 - pxp, cw - fw, 0);
      ax = left / (cw - fw);
    }
    panX = reduced ? ax : lerp(panX, ax, .08);
    storyFrame.style.setProperty('--ax', panX.toFixed(4));
    return Math.abs(panX - ax) > .002;
  }

  /* ── FEATURED PROJECT ────────────────────────────────────────── */
  const CASE_KEYS = [
    { x: 50, y: 50, z: 1 },
    { x: 84, y: 49, z: 1.55 },  // the window
    { x: 62, y: 15, z: 1.5 },   // chimney and roof line
    { x: 58, y: 84, z: 1.5 },   // path and steps
    { x: 22, y: 38, z: 1.55 },  // timber verandah
    { x: 24, y: 57, z: 1.55 }   // the living space
  ];
  let caseIn = false, caseIdx = -2;
  function updateCase() {
    const r = project.getBoundingClientRect();
    const range = r.height - vh;
    const cu = clamp(-r.top / range);
    if (!caseIn && r.top < vh * .45) {
      caseIn = true;
      $$('.case-content .case-project-name, .case-content h2 .ln, .case-content .case-sentence, .case-content .case-link').forEach((el, i) => setTimeout(() => el.classList.add('is-in'), reduced ? 0 : i * 140));
    }
    if (r.bottom < -50 || r.top > vh + 50) return;
    const wp = q(seg(cu, .02, .45));
    if (caseWire) { setDraw(caseWire, wp, .6); caseStage.style.setProperty('--wire', clamp(wp * 4).toFixed(2)); }
    // clause timeline
    const idx = cu < .08 ? -1 : clamp(Math.floor((cu - .08) / .184), 0, 4);
    if (idx !== caseIdx) {
      caseIdx = idx;
      clauses.forEach((c, i) => c.classList.toggle('is-on', i === idx));
      caseSteps.forEach((s, i) => s.classList.toggle('is-on', i <= idx));
    }
    // camera: glide between focus points while the text advances
    const t = (cu - .08) / .184;
    const i = clamp(Math.floor(t), -1, 4);
    const f = i < 0 ? 0 : smooth((t - i) / .55);
    const a = CASE_KEYS[clamp(i, 0, 5)], b = CASE_KEYS[clamp(i + 1, 0, 5)];
    const pos = i < 0 ? CASE_KEYS[0] : { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: lerp(a.z, b.z, f) };
    const cam = reduced ? CASE_KEYS[Math.max(idx + 1, 0)] : pos;
    const lim = (cam.z - 1) * 50;
    caseFrame.style.setProperty('--zoom', cam.z.toFixed(3));
    caseFrame.style.setProperty('--tx', `${clamp(-cam.z * (cam.x - 50), -lim, lim).toFixed(2)}%`);
    caseFrame.style.setProperty('--ty', `${clamp(-cam.z * (cam.y - 50), -lim, lim).toFixed(2)}%`);
  }

  /* ── FILM ────────────────────────────────────────────────────── */
  function updateFilm() {
    const r = video.getBoundingClientRect();
    if (r.bottom < -50 || r.top > vh + 50) return;
    const fu = clamp(-r.top / (r.height - vh));
    const e = q(easeOut(seg(fu, 0, .5)));
    const t0 = vh * (mobile() ? .36 : .29), x0 = mobile() ? 22 : vw * .1;
    filmFrame.style.setProperty('--fi-t', `${(t0 * (1 - e)).toFixed(1)}px`);
    filmFrame.style.setProperty('--fi-x', `${(x0 * (1 - e)).toFixed(1)}px`);
    filmImg.style.setProperty('--zoom', (reduced ? 1 : lerp(1.2, 1, e)).toFixed(3));
    filmStage.style.setProperty('--copy', q(seg(fu, .3, .5)).toFixed(3));
  }

  /* ── Scans, parallax, progress, chapter rail ─────────────────── */
  const scans = $$('[data-scan]');
  const parallax = $$('[data-parallax]');
  function updateScans() {
    scans.forEach((el) => {
      const done = el._done; if (done) return;
      const r = el.getBoundingClientRect();
      const v = q(easeOut((vh * .94 - r.top) / (Math.min(r.height, vh) * .75)));
      if (v > (el._v || 0)) { el._v = v; el.style.setProperty('--r', v.toFixed(4)); if (v >= 1) el._done = true; }
    });
  }
  function updateParallax() {
    if (reduced) return;
    parallax.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const prev = el._py || 0;
      const base = r.top + r.height / 2 - prev;
      const py = (base - vh / 2) * parseFloat(el.dataset.parallax) * (mobile() ? .5 : 1);
      el._py = py; el.style.setProperty('--py', `${py.toFixed(1)}px`);
    });
  }
  const chapterLinks = $$('.rail a');
  let lastChapter = '';
  function updateChrome() {
    const total = document.documentElement.scrollHeight - vh;
    progressLine.style.transform = `scaleX(${total > 0 ? clamp(y / total).toFixed(4) : 0})`;
    header.classList.toggle('is-scrolled', y > 45);
    const c = y + vh * .5;
    let chapter = 'opening';
    if (c >= geo.contact.top) chapter = 'contact';
    else if (c >= geo.video.top) chapter = 'video';
    else if (c >= geo.project.top) chapter = 'project';
    else if (c >= geo.work.top) chapter = 'work';
    else if (c >= geo.about.top) chapter = 'about';
    else if (u > .22) chapter = 'story';
    if (chapter !== lastChapter) {
      lastChapter = chapter;
      chapterLinks.forEach((a) => { const on = a.dataset.chapter === chapter; a.classList.toggle('is-current', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
    }
  }

  /* ── Main loop ───────────────────────────────────────────────── */
  let ticking = false;
  function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  function tick() {
    ticking = false;
    y = scrollY;
    if (!geo.opening) measure();
    let again = false;
    again = updateOpening() || again;
    updateCase(); updateFilm(); updateScans(); updateParallax();
    applyTheme();
    again = updateDrawing(false) || again;
    updateChrome();
    if (performance.now() - loadStart < 2700) again = true;
    if (again) requestTick();
  }
  function refresh() {
    measure();
    themeSections = $$('[data-theme]').filter((el) => el.tagName !== 'FOOTER').map((el) => ({ top: el.getBoundingClientRect().top + scrollY, dark: el.dataset.theme === 'dark' ? 1 : 0 })).sort((a, b) => a.top - b.top);
    caseIdx = -2; lastActive = -2;
    requestTick();
  }
  addEventListener('scroll', requestTick, { passive: true });
  addEventListener('resize', () => { clearTimeout(refresh._t); refresh._t = setTimeout(refresh, 120); requestTick(); }, { passive: true });
  addEventListener('load', refresh);
  document.fonts?.ready.then(refresh);
  refresh();

  /* ── Reveals ─────────────────────────────────────────────────── */
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 90}ms`; io.observe(el); });
  } else $$('.reveal').forEach((el) => el.classList.add('is-in'));

  /* ── Navigation ──────────────────────────────────────────────── */
  const menuToggle = $('.menu-toggle'), nav = $('#primary-nav');
  function setMenu(open) {
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    nav.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    document.documentElement.classList.toggle('dialog-open', open);
    applyTheme();
  }
  menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) setMenu(false); });

  function targetY(hash) {
    if (!hash || hash === '#top') return 0;
    if (hash === '#story') return geo.opening.top + .3 * (geo.opening.h - vh);
    const el = $(hash); if (!el) return null;
    return el.getBoundingClientRect().top + scrollY + (hash === '#about' ? 0 : 0);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('data-video-open')) return;
    const yy = targetY(a.getAttribute('href'));
    if (yy === null) return;
    e.preventDefault();
    setMenu(false);
    scrollTo({ top: yy, behavior: reduced ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.getAttribute('href'));
  });

  /* ── Archive dialog ──────────────────────────────────────────── */
  const dlg = $('#archive-dialog'), shell = $('.ad-shell', dlg);
  const el = (id) => document.getElementById(id);
  let current = null, docIndex = 0, opener = null;
  const pad = (n) => String(n).padStart(2, '0');

  function showList() {
    shell.dataset.view = 'list';
    el('ad-list-view').hidden = false; el('ad-preview-view').hidden = true; el('ad-back').hidden = true;
    el('ad-eyebrow').textContent = `COLLECTION ${current.number}`;
  }
  function renderPreview(i) {
    const doc = current.documents[i]; docIndex = i;
    shell.dataset.view = 'preview';
    el('ad-list-view').hidden = true; el('ad-preview-view').hidden = false; el('ad-back').hidden = false;
    el('ad-eyebrow').textContent = current.label;
    el('ad-pv-eyebrow').textContent = `DOCUMENT ${pad(i + 1)} / ${pad(current.documents.length)}`;
    el('ad-pv-title').textContent = doc.title;
    const sheet = el('ad-sheet'); sheet.replaceChildren();
    if (doc.file) {
      if (/\.(png|jpe?g|webp|gif|avif)$/i.test(doc.file)) { const im = document.createElement('img'); im.src = doc.file; im.alt = doc.title; sheet.append(im); }
      else { const f = document.createElement('iframe'); f.src = doc.file; f.title = doc.title; sheet.append(f); }
    } else {
      const ph = document.createElement('div'); ph.className = 'ph';
      ph.innerHTML = '<span class="ph-glyph" aria-hidden="true">▤</span><h4></h4><p>This portfolio item is a clearly marked placeholder. Add the prepared demonstration file before presenting its contents.</p><span class="fiction-label">Fictional training and portfolio demonstration material.</span>';
      $('h4', ph).textContent = 'Preview awaiting a real document';
      sheet.append(ph);
    }
    const pv = el('ad-preview-view'); pv.style.animation = 'none'; void pv.offsetWidth; pv.style.animation = '';
    el('ad-next').focus({ preventScroll: true });
  }
  function openCollection(key, trigger) {
    current = collections[key]; if (!current) return;
    opener = trigger;
    el('ad-image').src = current.image; el('ad-image').alt = current.alt;
    el('ad-image').style.animation = 'none'; void el('ad-image').offsetWidth; el('ad-image').style.animation = '';
    el('ad-num').textContent = current.number; el('ad-caption').textContent = current.label;
    el('ad-title').textContent = current.title;
    el('ad-count').textContent = `${pad(current.documents.length)} ITEMS`;
    const list = el('ad-index'); list.replaceChildren();
    current.documents.forEach((doc, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = doc.title; b.addEventListener('click', () => renderPreview(i));
      li.append(b); list.append(li);
    });
    showList();
    document.documentElement.classList.add('dialog-open');
    dlg.showModal();
    $('button', list)?.focus({ preventScroll: true });
  }
  $$('.arc').forEach((b) => b.addEventListener('click', () => openCollection(b.dataset.collection, b)));
  el('ad-close').addEventListener('click', () => dlg.close());
  el('ad-back').addEventListener('click', () => { showList(); $$('#ad-index button')[docIndex]?.focus({ preventScroll: true }); });
  el('ad-prev').addEventListener('click', () => renderPreview((docIndex + current.documents.length - 1) % current.documents.length));
  el('ad-next').addEventListener('click', () => renderPreview((docIndex + 1) % current.documents.length));
  dlg.addEventListener('keydown', (e) => {
    if (shell.dataset.view !== 'preview') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); el('ad-next').click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); el('ad-prev').click(); }
  });
  dlg.addEventListener('close', () => { document.documentElement.classList.remove('dialog-open'); opener?.focus({ preventScroll: true }); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  /* ── Video dialog ────────────────────────────────────────────── */
  const vdlg = $('#video-dialog'), vslot = $('#video-slot');
  let vplayer = null;
  $$('[data-video-open]').forEach((c) => c.addEventListener('click', (e) => {
    e.preventDefault();
    if (VIDEO_SRC && !vplayer) {
      vplayer = document.createElement('video');
      vplayer.controls = true; vplayer.playsInline = true; vplayer.preload = 'metadata';
      if (VIDEO_POSTER) vplayer.poster = VIDEO_POSTER;
      vplayer.src = VIDEO_SRC; vplayer.setAttribute('aria-label', 'Behind the Build: The Work That Keeps Things Moving');
      vslot.replaceChildren(vplayer);
    }
    document.documentElement.classList.add('dialog-open');
    vdlg.showModal();
  }));
  $('[data-close-video]').addEventListener('click', () => vdlg.close());
  vdlg.addEventListener('close', () => { vplayer?.pause(); document.documentElement.classList.remove('dialog-open'); });
  vdlg.addEventListener('click', (e) => { if (e.target === vdlg) vdlg.close(); });

  $('#copyright-year').textContent = new Date().getFullYear();
})();
