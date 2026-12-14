/* =========================================================
   Entrada animada (1ª visita) — pixel art desenhada em canvas
   ---------------------------------------------------------
   Roteiro: Luis digitando → levanta da cadeira → nota o
   puxador no topo ("!") → agacha (antecipação) → pula →
   agarra o puxador → despenca puxando a tela para baixo,
   revelando o início do portfólio.
   • O <head> decide antes do primeiro paint (.intro-on):
     só na 1ª visita e sem "reduzir movimento".
   • Expõe window.introDone: a abertura do site começa
     quando a tela começa a descer.
   • Pular, Esc ou aba em segundo plano nunca travam o site.
   ========================================================= */
(() => {
  const root = document.documentElement;
  const el = document.querySelector('.intro');
  let resolveDone;
  window.introDone = new Promise((r) => (resolveDone = r));

  if (!el || !root.classList.contains('intro-on')) {
    if (el) el.remove();
    resolveDone();
    return;
  }

  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const skip = el.querySelector('.intro__skip');

  /* ---------- paleta (do portfólio) ---------- */
  const C = {
    bg: '#08302a', floor: '#052119', rail: '#1d5444', bar: '#ff6a1a', cord: '#e5ffc3',
    chair: '#052119', chair2: '#0a2a23',
    desk: '#3a2117', deskTop: '#6b3a22', leg: '#2a170f',
    lap: '#c4c8c6', lapEdge: '#8e9391', lapBase: '#a6aba9', logo: '#e5ffc3',
    bang: '#e5ffc3',
  };
  const PIX = {
    K: '#0d1613',                       // cabelo cacheado / goatee / olhos
    S: '#d39a6c', x: '#a8704a',         // pele / orelha
    e: '#0d1613',
    W: '#fff6ec', w: '#d8d2c6',         // camiseta branca
    P: '#1c1f1e',                       // calça preta
    Z: '#fff6ec', k: '#0d1613',         // tênis
  };

  /* ---------- sprites (uma letra = uma cor; "." = transparente) ---------- */
  const HEAD = [
    '...K.KKK.K....',
    '..KKKKKKKKK...',
    '.KKKKKKKKKKK..',
    '.KKKKSSSSSKK..',
    '.KKKSSSSSSSK..',
    '.KKSSSSSSSSS..',
    '.KxSSSeSSeSS..',
    '.KxSSSeSSeSS..',
    '..KSSSSSSSSx..',
    '...SSSSKKKSS..',   // bigode
    '...SSSSKSKS...',   // boca
    '....SSSKKK....',   // cavanhaque
  ];
  const SIT_A = [...HEAD,
    '....WWSSWW....',
    '...WWWWWWWW...',
    '..WWWWWWWWWW..',
    '..WWWwWWWWSSS.',
    '..WWWwWSSSSSSS',   // antebraços no teclado
    '..WWWWWWWW....',
    '..PPPPPPPPPP..',
    '..PPPPPPPPPPP.',
    '........PPP...',
    '........PPP...',
    '........PPP...',
    '.......ZZZZk..',
  ];
  const SIT_B = SIT_A.slice();          // digitando: as mãos sobem e descem
  SIT_B[15] = '..WWWwWWWSSSS.';
  SIT_B[16] = '..WWWwWSSSSSS.';
  const STAND = [...HEAD,
    '....WWSSWW....',
    '...WWWWWWWW...',
    '..WWWWWWWWWW..',
    '..SWWWWWWWWS..',
    '..SWWWWWWWWS..',
    '..SWWWWWWWWS..',
    '...PPPPPPPP...',
    '...PPPPPPPP...',
    '...PPP..PPP...',
    '...PPP..PPP...',
    '...PPP..PPP...',
    '..ZZZk.ZZZk...',
  ];
  const CROUCH = [...HEAD,              // antecipação: corpo comprimido
    '....WWSSWW....',
    '..SWWWWWWWWS..',
    '..SWWWWWWWWS..',
    '...PPPPPPPP...',
    '..PPPP..PPPP..',
    '..PPP....PPP..',
    '..PPP....PPP..',
    '.ZZZk....ZZZk.',
  ];
  const armsUp = (legs) => [
    'S............S',                                       // mãos no puxador
    ...HEAD.map((r) => 'S' + r.slice(1, 13) + 'S'),         // braços ao lado da cabeça
    'WWWWWWSSWWWWWW',
    '.WWWWWWWWWWWW.',
    '..WWWWWWWWWW..',
    '..WWWWWWWWWW..',
    '...PPPPPPPP...',
    ...legs,
  ];
  const JUMP = armsUp([                 // esticado
    '...PPPPPPPP...',
    '...PPP..PPP...',
    '...PPP..PPP...',
    '...PPP..PPP...',
    '...ZZZ..ZZZ...',
    '...kkk..kkk...',
  ]);
  const PULL = armsUp([                 // pendurado, pernas encolhidas
    '..PPP....PPP..',
    '.PPP......PPP.',
    '.PPP......PPP.',
    '.ZZk......kZZ.',
  ]);

  const parse = (rows) => {
    const px = [];
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (PIX[ch]) px.push([x, y, PIX[ch]]); }));
    return { px, h: rows.length };
  };
  const SPR = { sitA: parse(SIT_A), sitB: parse(SIT_B), stand: parse(STAND), crouch: parse(CROUCH), jump: parse(JUMP), pull: parse(PULL) };

  /* ---------- layout em "unidades de pixel" ---------- */
  let d = 4, G = 50, CX = 40, W = 0, Hh = 0;   // d = tamanho do pixel em px de tela
  const layout = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth, vh = window.innerHeight;
    const unit = Math.max(2, Math.floor(Math.min(vh / 68, vw / 54)));   // cena tem ~48 un. de largura
    d = unit * dpr;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    W = Math.ceil(canvas.width / d); Hh = Math.ceil(canvas.height / d);
    G = Math.round(Hh * 0.74);                       // linha do chão
    CX = Math.round(W / 2) + 7;                      // centraliza a cena (vai de -31 a +16)
  };
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round((CX + x) * d), Math.round(y * d), Math.ceil(w * d), Math.ceil(h * d)); };
  const sprite = (s, x, y) => { for (const [px, py, c] of s.px) rect(x + px, y + py, 1, 1, c); };

  /* ---------- cena fixa ---------- */
  const BAR = { x0: -31, x1: -17, y: 3 };            // puxador no topo da tela
  const drawScene = () => {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
    rect(-CX, 0, W, 1, C.rail);                      // borda superior da "tela"
    rect(BAR.x0, 1, 1, 2, C.cord); rect(BAR.x1, 1, 1, 2, C.cord);
    rect(BAR.x0, BAR.y, BAR.x1 - BAR.x0 + 1, 1, C.bar);
    rect(-34, G, 54, 1, C.floor);                    // chão
    // cadeira
    rect(-15, G - 17, 2, 12, C.chair2);
    rect(-15, G - 5, 10, 1, C.chair2);
    rect(-11, G - 4, 1, 3, C.chair);
    rect(-14, G - 1, 7, 1, C.chair);
  };
  const drawDesk = () => {
    rect(-10, G - 7, 27, 1, C.deskTop);
    rect(-10, G - 6, 27, 1, C.desk);
    rect(-9, G - 5, 2, 5, C.leg); rect(14, G - 5, 2, 5, C.leg);
    // notebook (traseira da tela virada para nós) com logo lima
    rect(0, G - 8, 10, 1, C.lapBase);
    rect(3, G - 16, 7, 8, C.lap);
    rect(9, G - 16, 1, 8, C.lapEdge);
    rect(2, G - 15, 1, 7, C.lapEdge);
    rect(6, G - 13, 1, 2, C.logo);
  };

  /* ---------- roteiro (segundos) ---------- */
  const T = { stand: 1.6, notice: 1.95, crouch: 2.35, jump: 2.55, grab: 3.1, pull: 3.4, end: 4.45 };
  const SIT = { x: -14 }, STANDX = -30;
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeIn = (p) => p * p * p;
  const lerp = (a, b, p) => a + (b - a) * p;
  let released = false;

  const draw = (t) => {
    drawScene();
    let s, x, y, shift = 0;
    if (t < T.stand) {                                     // digitando
      s = Math.floor(t / 0.16) % 2 ? SPR.sitB : SPR.sitA;
      x = SIT.x; y = G - 24;
    } else if (t < T.notice) {                             // levanta e dá um passo
      const p = (t - T.stand) / (T.notice - T.stand);
      s = SPR.stand; x = Math.round(lerp(SIT.x, STANDX, easeOut(p)));
      y = G - 24 - Math.round(Math.sin(p * Math.PI) * 2);
    } else if (t < T.crouch) {                             // nota o puxador
      s = SPR.stand; x = STANDX; y = G - 24;
    } else if (t < T.jump) {                               // agacha
      s = SPR.crouch; x = STANDX; y = G - 20;
    } else if (t < T.grab) {                               // pulo (desacelera no alto)
      const p = (t - T.jump) / (T.grab - T.jump);
      s = SPR.jump; x = STANDX; y = Math.round(lerp(G - 24, BAR.y, easeOut(p)));
    } else {                                               // agarra e puxa
      s = SPR.pull; x = STANDX; y = BAR.y;
      if (t < T.pull) shift = Math.sin(((t - T.grab) / (T.pull - T.grab)) * Math.PI) * 2;  // tranco
    }
    sprite(s, x, y);
    drawDesk();
    if (t >= T.notice && t < T.crouch) {                    // "!" sobre a cabeça
      rect(x + 6, y - 7, 1, 3, C.bang); rect(x + 6, y - 3, 1, 1, C.bang);
    }
    // a tela inteira desce, presa nas mãos dele
    let ty = shift * d / (window.devicePixelRatio || 1);
    if (t >= T.pull) {
      const p = Math.min(1, (t - T.pull) / (T.end - T.pull));
      ty = easeIn(p) * window.innerHeight * 1.08;
      if (!released) { released = true; resolveDone(); }   // o site começa a aparecer por cima
    }
    el.style.transform = `translate3d(0, ${ty}px, 0)`;
  };

  /* ---------- relógio: só avança com a aba visível ---------- */
  let t = 0, last = 0, raf = 0, done = false;
  const tick = (now) => {
    if (done) return;
    // tempo real (aparelho lento não vira câmera lenta); o teto só evita um salto
    // grande se algum quadro travar. Aba em segundo plano: visibilitychange zera "last".
    const dt = last ? Math.min((now - last) / 1000, 0.25) : 0;
    last = now; t += dt;
    draw(t);
    if (t >= T.end) return finish(false);
    raf = requestAnimationFrame(tick);
  };

  const finish = (skipped) => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    try { localStorage.setItem('nogueira:intro', '1'); } catch {}
    root.classList.remove('intro-on');
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    resolveDone();
    if (skipped) { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 600); }
    else el.remove();
  };
  const onKey = (e) => { if (e.key === 'Escape') finish(true); };
  const onResize = () => { layout(); draw(t); };

  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);
  skip.addEventListener('click', () => finish(true));
  document.addEventListener('visibilitychange', () => { last = 0; });

  // depuração local: window.__intro.seek(2.6) congela a entrada num instante do roteiro
  if (location.hostname === 'localhost') {
    window.__intro = { T, seek(s) { cancelAnimationFrame(raf); t = s; draw(t); } };
  }

  layout();
  draw(0);
  raf = requestAnimationFrame(tick);
})();
