/* =========================================================
   Personagem interativo — o Nog
   ---------------------------------------------------------
   • No início da página fica grande, ao lado do título.
   • Ao rolar, voa num arco até o botão redondo do menu e
     toma o lugar do castor (que encolhe e some). Pousa com
     um quique. Rolando de volta, ele faz o caminho inverso.
   • Respira, pisca, e a cabeça e os olhos seguem o ponteiro
     (os olhos chegam antes da cabeça, como numa pessoa).
     Durante o voo ele olha para onde está indo.
   • Sem ponteiro por perto (ou no celular) ele olha em volta.
   • No menu, o clique continua sendo do botão (abre o menu /
     volta ao topo) — o personagem só reage ao hover.
   ========================================================= */
(() => {
  const el = document.querySelector('.nog');
  const brand = document.querySelector('.nav__brand');
  if (!el || !brand) return;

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
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- medidas da posição no início ---------- */
  let vw, vh, hero, eyeBox = [];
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
    frame.style.width = `${w}px`;
    frame.style.height = `${h}px`;
    eyeBox = olhos.map((o) => ({ w: o.offsetWidth, h: o.offsetHeight }));
  };

  /* ---------- voo do início até o botão do menu ---------- */
  // q: 0 = no início, 1 = pousado no menu. Retorna o centro do rosto na tela.
  let geo = { cx: 0, cy: 0, s: 1 };
  const place = (q, bounce, hoverK) => {
    const { w, h } = hero;
    const fx = FACE.cx * w, fy = FACE.cy * h, fr = FACE.r * w;  // rosto dentro do frame

    // destino: o centro do botão do castor (ele anda entre os estados do menu)
    const b = brand.getBoundingClientRect();
    const end = { x: b.left + b.width / 2, y: b.top + b.height / 2, R: b.width / 2 * 1.04 };
    const start = { x: hero.x + fx, y: hero.y + fy };

    // arco: ponto de controle acima do meio do caminho → ele "sobe e entra" no botão
    const e = reduce ? q : easeInOut(q);
    const c = { x: lerp(start.x, end.x, 0.55), y: Math.min(start.y, end.y) - (reduce ? 0 : vh * 0.12) };
    const u = 1 - e;
    const px = u * u * start.x + 2 * u * e * c.x + e * e * end.x;
    const py = u * u * start.y + 2 * u * e * c.y + e * e * end.y;

    // encolhe mais cedo do que anda (parece que ele "decola"), o recorte redondo forma no começo
    const s1 = end.R / fr;
    const sk = reduce ? q : easeOut(clamp(q / 0.85, 0, 1));
    let s = lerp(1, s1, sk) * (1 + bounce) * (1 + hoverK * 0.1);
    const rot = reduce ? 0 : Math.sin(q * Math.PI) * -11 + hoverK * -8;   // inclina na direção do voo

    frame.style.transformOrigin = `${fx}px ${fy}px`;
    frame.style.transform = `translate3d(${px - fx}px, ${py - fy}px, 0) rotate(${rot}deg) scale(${s})`;
    const cr = lerp(Math.hypot(w, h), fr, easeOut(clamp(q / 0.6, 0, 1)));
    frame.style.clipPath = `circle(${cr}px at ${fx}px ${fy}px)`;
    frame.style.setProperty('--bga', smooth(clamp((q - 0.25) / 0.6, 0, 1)).toFixed(3));
    ring.style.cssText = `left:${fx - fr}px;top:${fy - fr}px;width:${fr * 2}px;height:${fr * 2}px;border-width:${2.5 / s1}px`;
    ring.style.setProperty('--ring', clamp((q - 0.75) / 0.25, 0, 1).toFixed(3));

    // o castor cede o lugar quando ele chega
    brand.classList.toggle('nog-on', q > 0.9);
    el.classList.toggle('is-docked', q > 0.98);
    geo = { cx: px, cy: py, s, end };
  };

  /* ---------- ponteiro e hover no botão do menu ---------- */
  const ptr = { x: 0, y: 0, t: -1e9 };
  const onPointer = (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  let hovering = false;
  brand.addEventListener('pointerenter', () => (hovering = true));
  brand.addEventListener('pointerleave', () => (hovering = false));

  /* ---------- estado animado ---------- */
  const look = { x: 0, y: 0 };      // cabeça (lenta)
  const gaze = { x: 0, y: 0 };      // olhos (rápidos)
  let wander = { x: 0.15, y: -0.05, next: 0 };
  let scrollLook = 0, lastY = window.scrollY;
  const spring = { q: clamp(window.scrollY / (window.innerHeight * 0.6), 0, 1), v: 0 };
  let landed = spring.q > 0.98, landT = -1, hoverK = 0;
  let blink = { next: 1800, start: -1, double: false };

  const blinkAmount = (now) => {
    if (blink.start < 0 && now >= blink.next) { blink.start = now; blink.double = Math.random() < 0.18; }
    if (blink.start < 0) return 0;
    const dur = 150, t = now - blink.start;
    const one = (k) => (k < 0 || k > dur ? 0 : 1 - Math.abs((k / dur) * 2 - 1));   // fecha e abre
    const v = Math.max(one(t), blink.double ? one(t - dur - 70) : 0);
    if (t > (blink.double ? dur * 2 + 70 : dur)) { blink.start = -1; blink.next = now + 2200 + Math.random() * 4200; }
    return v;
  };

  let last = performance.now();
  const tick = (now) => {
    // tempo real: aparelho lento não vira câmera lenta (teto só para quadros travados)
    const dt = Math.min(0.25, (now - last) / 1000); last = now;

    // rolagem → alvo do voo; mola amortecida (sem trancos, e desfaz o caminho ao voltar)
    const y = window.scrollY;
    const target = clamp(y / (vh * 0.6), 0, 1);
    if (reduce) { spring.q = target; spring.v = 0; }
    else {
      const k = 90, c = 2 * Math.sqrt(k);                       // criticamente amortecida
      // subpassos de 1/120 s: estável mesmo quando um quadro demora
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        spring.v += (k * (target - spring.q) - c * spring.v) * h;
        spring.q = clamp(spring.q + spring.v * h, 0, 1);
      }
    }
    const q = spring.q;

    // pouso: quique amortecido quando chega ao botão
    if (!landed && q > 0.985) { landed = true; landT = now; }
    if (landed && q < 0.9) landed = false;
    const lt = landT < 0 ? 99 : (now - landT) / 1000;
    const bounce = reduce || lt > 1 ? 0 : Math.exp(-lt * 7) * Math.sin(lt * 26) * 0.22;
    hoverK = lerp(hoverK, hovering && q > 0.98 ? 1 : 0, 1 - Math.exp(-dt * 12));

    place(q, bounce, hoverK);

    const vel = (y - lastY) / Math.max(dt, 0.001); lastY = y;
    scrollLook = lerp(scrollLook, clamp(vel / 1800, -1, 1), 1 - Math.exp(-dt * 6));

    // para onde olhar: durante o voo, o destino; depois, o ponteiro ou um olhar distraído
    let tx, ty;
    const flying = q > 0.04 && q < 0.96;
    if (flying && !reduce) {
      tx = clamp((geo.end.x - geo.cx) / (vw * 0.3), -1, 1);
      ty = clamp((geo.end.y - geo.cy) / (vh * 0.3), -1, 1);
    } else if (now - ptr.t < 3500) {
      tx = clamp((ptr.x - geo.cx) / (vw * 0.42), -1, 1);
      ty = clamp((ptr.y - geo.cy) / (vh * 0.42), -1, 1);
    } else {
      if (now > wander.next) {
        wander = { x: (Math.random() * 2 - 1) * 0.6, y: (Math.random() * 2 - 1) * 0.35, next: now + 1800 + Math.random() * 2600 };
      }
      tx = reduce ? 0 : wander.x; ty = reduce ? 0 : wander.y;
    }
    if (!flying) ty = clamp(ty + scrollLook * 0.9, -1, 1);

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

    irises.forEach((iris, i) => {
      const bx = eyeBox[i];
      iris.style.setProperty('--ix', `${(gaze.x * bx.w * 0.27).toFixed(2)}px`);
      iris.style.setProperty('--iy', `${(gaze.y * bx.h * 0.2).toFixed(2)}px`);
    });

    // pálpebras: piscada + abaixam um pouco quando ele olha para baixo
    const lid = Math.max(blinkAmount(now), clamp(gaze.y, 0, 1) * 0.28);
    lids.forEach((l) => l.style.setProperty('--lid', lid.toFixed(3)));

    requestAnimationFrame(tick);
  };

  window.addEventListener('resize', measure);
  measure();
  requestAnimationFrame(tick);
})();
