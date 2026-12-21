/* =========================================================
   Personagem interativo — o Nog
   ---------------------------------------------------------
   • No início da página fica grande, ao lado do título.
   • Ao rolar, encolhe e vira um avatar redondo no canto,
     que acompanha a página inteira (clique: volta ao topo).
   • Respira, pisca, e a cabeça e os olhos seguem o ponteiro
     (os olhos chegam antes da cabeça, como numa pessoa).
   • Sem ponteiro por perto (ou no celular) ele olha em volta;
     ao rolar, olha na direção da rolagem.
   ========================================================= */
(() => {
  const el = document.querySelector('.nog');
  if (!el) return;

  const frame = el.querySelector('.nog__frame');
  const ring = el.querySelector('.nog__ring');
  const corpo = el.querySelector('.nog__corpo');
  const cabeca = el.querySelector('.nog__cabeca');
  const olhos = [...el.querySelectorAll('.nog__olho')];
  const irises = olhos.map((o) => o.querySelector('.nog__iris'));
  const lids = [...el.querySelectorAll('.nog__palpebra')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const RIG = { w: 898, h: 1122 };                  // proporção das camadas
  const FACE = { cx: 0.5, cy: 0.43, r: 0.37 };      // círculo do avatar (frações do rig)

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- medidas: posição no início e no canto ---------- */
  let vw, vh, hero, dock, eyeBox = [];
  const measure = () => {
    vw = window.innerWidth; vh = window.innerHeight;
    const wide = vw >= 1024 && vw / vh >= 1.25;
    let h = wide ? Math.min(vh * 0.9, RIG.h) : Math.min(vh * 0.4, RIG.h);
    let w = (h * RIG.w) / RIG.h;
    if (w > vw * 0.9) { w = vw * 0.9; h = (w * RIG.h) / RIG.w; }
    hero = {
      x: wide ? vw - w - Math.max(16, vw * 0.03) : (vw - w) / 2,
      y: vh - h,                                    // apoiado na borda de baixo, como um retrato
      w, h,
    };
    const D = wide ? 112 : 76, m = wide ? 24 : 16;
    dock = { cx: vw - m - D / 2, cy: vh - m - D / 2, R: D / 2 };
    frame.style.width = `${w}px`;
    frame.style.height = `${h}px`;
    eyeBox = olhos.map((o) => ({ w: o.offsetWidth, h: o.offsetHeight }));
  };

  /* ---------- rolagem → transição do início para o canto ---------- */
  let geo = { tx: 0, ty: 0, s: 1 };
  const applyDock = (p) => {
    const e = ease(p);
    const { w, h } = hero;
    const fx = FACE.cx * w, fy = FACE.cy * h, fr = FACE.r * w;   // centro e raio do rosto no frame
    const s1 = dock.R / fr;
    const s = lerp(1, s1, e);
    const tx = lerp(hero.x, dock.cx - fx * s1, e);
    const ty = lerp(hero.y, dock.cy - fy * s1, e);
    geo = { tx, ty, s };
    frame.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${s})`;
    const R = lerp(Math.hypot(w, h), fr, e);                     // recorte circular aparece aos poucos
    frame.style.clipPath = `circle(${R}px at ${fx}px ${fy}px)`;
    frame.style.setProperty('--bga', e.toFixed(3));
    ring.style.cssText = `left:${fx - fr}px;top:${fy - fr}px;width:${fr * 2}px;height:${fr * 2}px;border-width:${3 / s1}px`;
    ring.style.setProperty('--ring', clamp((e - 0.6) / 0.4, 0, 1).toFixed(3));
    el.classList.toggle('is-docked', e > 0.98);
  };

  /* ---------- ponteiro ---------- */
  const ptr = { x: 0, y: 0, t: -1e9 };
  const onPointer = (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });

  /* ---------- estado animado ---------- */
  const look = { x: 0, y: 0 };      // cabeça (lenta)
  const gaze = { x: 0, y: 0 };      // olhos (rápidos)
  let wander = { x: 0.15, y: -0.05, next: 0 };
  let scrollLook = 0, lastY = window.scrollY, dockP = 0;
  let blink = { next: 1800, start: -1, double: false };

  const blinkAmount = (now) => {
    if (blink.start < 0 && now >= blink.next) {
      blink.start = now; blink.double = Math.random() < 0.18;
    }
    if (blink.start < 0) return 0;
    const dur = 150, t = now - blink.start;
    const one = (k) => (k < 0 || k > dur ? 0 : 1 - Math.abs(k / dur * 2 - 1));   // fecha e abre
    const v = Math.max(one(t), blink.double ? one(t - dur - 70) : 0);
    if (t > (blink.double ? dur * 2 + 70 : dur)) {
      blink.start = -1;
      blink.next = now + 2200 + Math.random() * 4200;
    }
    return v;
  };

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;

    // rolagem: progresso da transição (0 = início, 1 = no canto) e "olhar" na direção dela
    const y = window.scrollY;
    const target = clamp(y / (vh * 0.55), 0, 1);
    dockP = reduce ? target : lerp(dockP, target, 1 - Math.exp(-dt * 14));
    applyDock(dockP);
    const vel = (y - lastY) / Math.max(dt, 0.001); lastY = y;
    scrollLook = lerp(scrollLook, clamp(vel / 1800, -1, 1), 1 - Math.exp(-dt * 6));

    // para onde olhar: ponteiro (se mexeu há pouco) ou olhar distraído
    const hx = geo.tx + FACE.cx * hero.w * geo.s, hy = geo.ty + FACE.cy * hero.h * geo.s;
    let tx, ty;
    if (now - ptr.t < 3500) {
      tx = clamp((ptr.x - hx) / (vw * 0.42), -1, 1);
      ty = clamp((ptr.y - hy) / (vh * 0.42), -1, 1);
    } else {
      if (now > wander.next) {
        wander = { x: (Math.random() * 2 - 1) * 0.6, y: (Math.random() * 2 - 1) * 0.35, next: now + 1800 + Math.random() * 2600 };
      }
      tx = reduce ? 0 : wander.x; ty = reduce ? 0 : wander.y;
    }
    ty = clamp(ty + scrollLook * 0.9, -1, 1);

    gaze.x = lerp(gaze.x, tx, 1 - Math.exp(-dt * 18));             // olhos chegam primeiro
    gaze.y = lerp(gaze.y, ty, 1 - Math.exp(-dt * 18));
    look.x = lerp(look.x, tx, 1 - Math.exp(-dt * 4.5));            // cabeça acompanha depois
    look.y = lerp(look.y, ty, 1 - Math.exp(-dt * 4.5));

    // respiração (3,8 s): o peito expande e a cabeça sobe junto
    const br = reduce ? 0 : Math.sin((now / 3800) * Math.PI * 2);
    corpo.style.transform = `scale(${1 + br * 0.004}, ${1 + br * 0.012})`;
    cabeca.style.transform =
      `translate(${(look.x * 1.6).toFixed(3)}%, ${(look.y * 1.2 - br * 0.45).toFixed(3)}%) ` +
      `rotate(${(look.x * 5 + look.y * look.x * -1.5).toFixed(3)}deg)`;

    // íris dentro do formato do olho
    irises.forEach((iris, i) => {
      const b = eyeBox[i];
      iris.style.setProperty('--ix', `${(gaze.x * b.w * 0.27).toFixed(2)}px`);
      iris.style.setProperty('--iy', `${(gaze.y * b.h * 0.2).toFixed(2)}px`);
    });

    // pálpebras: piscada + abaixam um pouco quando ele olha para baixo
    const lid = Math.max(blinkAmount(now), clamp(gaze.y, 0, 1) * 0.28);
    lids.forEach((l) => l.style.setProperty('--lid', lid.toFixed(3)));

    requestAnimationFrame(tick);
  };

  // no canto, clicar no avatar volta ao topo
  frame.addEventListener('click', () => {
    if (!el.classList.contains('is-docked')) return;
    if (window.lenis) window.lenis.scrollTo(0, { duration: 1.6 });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('resize', measure);
  measure();
  requestAnimationFrame(tick);
})();
