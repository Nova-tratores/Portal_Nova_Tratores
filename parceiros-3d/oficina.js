/* Box da oficina da Nova Tratores em volta do trator completo (fotos work/fotos-box).
   Unidade cm, chão em y=0. Trator: eixo dianteiro x=0, traseira até x≈340, largura z≈±115.
   Vaga pintada de amarelo de x -180 a 430, z ±230, com as vagas vizinhas dos dois lados (só as faixas).
   Parede do fundo em z=-420 (lado direito do operador): cinza até 190, faixa vermelha, branco até o telhado;
   janela de vidro fosco, pilares, eletrodutos brancos, plaquinha, bancada de concreto com galões, funil, caixas, baldes e ventilador.
   Telhado só sobre a metade do fundo (z -440 a 60, como um corte), telha trapezoidal escura com faixas translúcidas,
   terças, tesouras com tela e luminárias pendentes. Telhas de face única virada para baixo: de cima não tapam a vista.
   Cores em sRGB (a página converte as sem textura). Texturas desenhadas em canvas (no Node vira material liso). */
window.OFICINA = function(){
  const T = THREE, G = new T.Group(); G.name = "oficina";
  const X0 = -900, X1 = 1100, ZW = -420, ZF = 520, FX0 = -1300, FX1 = 1500, FZ1 = 760;          /* chão de X0 a X1, da parede (ZW) até ZF */
  const H = 600, EAVE = 560, SLOPE = .1;                    /* telhado: 560 na parede, sobe 10% para +Z */
  const yRoof = z => EAVE + (z - (ZW - 20)) * SLOPE;
  const PIL = [-700, -150, 400, 950];                        /* pilares = tesouras */
  const hasDoc = typeof document !== "undefined" && !!document.createElement;

  /* sorteio fixo (a oficina sai sempre igual) */
  let seed = 6075; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const rr = (a, b) => a + rnd() * (b - a);

  /* materiais */
  const std = (c, met = 0, rough = .8, side) => new T.MeshStandardMaterial({color: c, metalness: met, roughness: rough, side: side || T.FrontSide});
  function tex(w, h, draw, o = {}){
    const m = canvasMat(w, h, draw, {transparent: false, rough: o.rough ?? .9, metal: o.metal ?? 0, fallback: o.fb ?? 0x888888, side: o.side,
      emissive: o.emissive, emissiveIntensity: o.emissiveIntensity});
    m.polygonOffset = false; m.transparent = false;
    if(m.map){ m.map.wrapS = m.map.wrapT = T.RepeatWrapping; if(o.rep) m.map.repeat.set(o.rep[0], o.rep[1]); m.map.anisotropy = 8; }
    return m; }
  /* ruído fino por pixel */
  function grain(x, w, h, amp){ const d = x.getImageData(0, 0, w, h), a = d.data;
    for(let i = 0; i < a.length; i += 4){ const n = (rnd() - .5) * amp; a[i] += n; a[i+1] += n; a[i+2] += n; } x.putImageData(d, 0, 0); }
  function blot(x, cx, cy, r, rgba){ const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, rgba); g.addColorStop(1, rgba.replace(/[\d.]+\)$/, "0)"));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI*2); x.fill(); }

  /* ---------- chão de concreto ---------- */
  const FW = FX1 - FX0, FD = FZ1 - ZW, FPX = 2048, FPY = 1024;
  const fx = x => (x - FX0) / FW * FPX, fy = z => (z - ZW) / FD * FPY, fs = FPX / FW;
  const floorMat = tex(FPX, FPY, (x, w, h) => {
    x.fillStyle = "#5e5246"; x.fillRect(0, 0, w, h);
    for(let i = 0; i < 520; i++){ const l = rnd() < .5; blot(x, rr(0, w), rr(0, h), rr(15, 140), l ? `rgba(150,138,124,${rr(.03, .08).toFixed(3)})` : `rgba(70,60,52,${rr(.04, .12).toFixed(3)})`); }
    /* marcas de pneu escuras entrando nas vagas */
    x.lineCap = "round";
    [[-80, .1], [80, .1], [-75, .06], [85, .06]].forEach(([z, a]) => { x.strokeStyle = `rgba(40,34,30,${a})`; x.lineWidth = 32 * fs; x.beginPath(); x.moveTo(fx(-1300), fy(z + rr(-20, 20))); x.bezierCurveTo(fx(-500), fy(z + 40), fx(-200), fy(z - 10), fx(330), fy(z)); x.stroke(); });
    /* juntas serradas do piso (a cada 4 m) */
    x.strokeStyle = "rgba(45,40,36,.45)"; x.lineWidth = 1.4;
    for(let gx = -1200; gx < FX1; gx += 400){ x.beginPath(); x.moveTo(fx(gx), 0); x.lineTo(fx(gx), h); x.stroke(); }
    [-20, 380, 700].forEach(gz => { x.beginPath(); x.moveTo(0, fy(gz)); x.lineTo(w, fy(gz)); x.stroke(); });
    /* manchas de óleo: embaixo do motor/câmbio, perto da bancada e nas vagas vizinhas */
    const oil = (cx, cz, r, a) => { for(let k = 0; k < 7; k++) blot(x, fx(cx + rr(-r, r) * .5), fy(cz + rr(-r, r) * .4), r * fs * rr(.4, 1), `rgba(28,22,18,${a})`);
      blot(x, fx(cx), fy(cz), r * fs * .5, `rgba(20,16,13,${a * 1.3})`); };
    oil(40, 10, 45, .22); oil(150, -20, 35, .2); oil(290, 30, 25, .15); oil(-60, -10, 20, .12);
    oil(560, -300, 50, .25); oil(700, -150, 30, .18); oil(-420, -310, 28, .14); oil(-700, 40, 40, .16); oil(850, 120, 35, .14);
    for(let i = 0; i < 60; i++) blot(x, rr(0, w), rr(0, h), rr(3, 12), `rgba(25,20,16,${rr(.15, .35).toFixed(2)})`);
    /* trincas finas */
    for(let c = 0; c < 7; c++){ let px = rr(0, w), py = rr(h * .2, h), ang = rr(0, Math.PI*2);
      x.strokeStyle = `rgba(35,30,26,${rr(.35, .6).toFixed(2)})`; x.lineWidth = rr(.7, 1.3); x.beginPath(); x.moveTo(px, py);
      for(let s = 0, n = Math.round(rr(25, 70)); s < n; s++){ ang += rr(-.5, .5); px += Math.cos(ang) * rr(4, 10); py += Math.sin(ang) * rr(4, 10); x.lineTo(px, py);
        if(rnd() < .06){ const bx = px, by = py; let ba = ang + rr(-1.2, 1.2); x.moveTo(bx, by); for(let t = 0; t < 8; t++){ ba += rr(-.4, .4); x.lineTo(bx + Math.cos(ba) * t * 6, by + Math.sin(ba) * t * 6); } x.moveTo(px, py); } }
      x.stroke(); }
    grain(x, w, h, 22);
  }, {rough: .82, fb: 0x5e5246});
  const floor = new T.Mesh(new T.PlaneGeometry(FW, FD).rotateX(-Math.PI/2), floorMat);
  floor.position.set((FX0 + FX1) / 2, 0, (ZW + FZ1) / 2); floor.name = "piso"; G.add(floor);

  /* ---------- peças repetidas: InstancedMesh ---------- */
  const m4 = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), sc = new T.Vector3();
  /* list: [x,y,z, sx,sy,sz, rx,ry,rz] (rotação em radianos) */
  function inst(geo, mat, list, name){ const im = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((a, i) => { eu.set(a[6] || 0, a[7] || 0, a[8] || 0); qt.setFromEuler(eu); m4.compose(v3.set(a[0], a[1], a[2]), qt, sc.set(a[3] ?? 1, a[4] ?? 1, a[5] ?? 1)); im.setMatrixAt(i, m4); });
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = name || ""; G.add(im); return im; }
  const BOX = new T.BoxGeometry(1, 1, 1);

  /* ---------- faixas amarelas: a vaga do trator e as vizinhas ---------- */
  const yel = std(0xd9a419, 0, .75), SW = 10, SY = .25;
  const VX = [-790, -180, 430, 1040], VZ = [-230, 230], stripes = [];
  VZ.forEach(z => stripes.push([(VX[0] + VX[3]) / 2, SY / 2 + .05, z, VX[3] - VX[0] + SW, SY, SW]));
  VX.forEach(x => stripes.push([x, SY / 2 + .05, 0, SW, SY, VZ[1] - VZ[0] - SW]));
  inst(BOX, yel, stripes, "faixas");
  /* papelão embaixo do trator (como na foto) */
  const card = std(0xa98a62, 0, .95);
  G.add(place(mesh(new T.BoxGeometry(95, .4, 75), card), 160, .3, -30)); G.children[G.children.length - 1].rotation.y = .12;

  /* ---------- parede do fundo ---------- */
  const WT = 20, WL = X1 - X0, WX = (X0 + X1) / 2, WZ = ZW - WT / 2, GRAY_H = 190, RED_H = 25;
  const grayMat = tex(1024, 256, (x, w, h) => { x.fillStyle = "#50555a"; x.fillRect(0, 0, w, h);
      for(let i = 0; i < 160; i++) blot(x, rr(0, w), rr(0, h), rr(8, 60), rnd() < .5 ? "rgba(110,114,118,.05)" : "rgba(30,32,34,.07)");
      for(let i = 0; i < 40; i++){ x.strokeStyle = `rgba(25,25,25,${rr(.1, .3).toFixed(2)})`; x.lineWidth = rr(1, 3); const sx = rr(0, w), sy = rr(h * .5, h); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + rr(-30, 30), sy + rr(-8, 8)); x.stroke(); }
      const g = x.createLinearGradient(0, h * .8, 0, h); g.addColorStop(0, "rgba(30,28,25,0)"); g.addColorStop(1, "rgba(30,28,25,.35)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
      grain(x, w, h, 6); }, {rough: .85, fb: 0x50555a, rep: [WL / 400, 1]});
  const whiteMat = tex(1024, 512, (x, w, h) => { x.fillStyle = "#e4e2db"; x.fillRect(0, 0, w, h);
      for(let i = 0; i < 90; i++) blot(x, rr(0, w), rr(0, h), rr(20, 120), "rgba(150,145,135,.05)");
      for(let i = 0; i < 25; i++){ const sx = rr(0, w), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(120,115,105,.10)"); g.addColorStop(1, "rgba(120,115,105,0)"); x.fillStyle = g; x.fillRect(sx, 0, rr(2, 10), rr(h * .2, h)); }
      for(let i = 0; i < 30; i++) blot(x, rr(0, w), rr(h * .6, h), rr(2, 6), "rgba(80,75,70,.25)");
      grain(x, w, h, 7); }, {rough: .9, fb: 0xe4e2db, rep: [WL / 500, 1]});
  const redMat = std(0xb3142a, 0, .7);
  const bandBox = (y0, y1, mat, len, cx, cz, dep, rotY) => { const o = place(mesh(new T.BoxGeometry(len, y1 - y0, dep), mat), cx, (y0 + y1) / 2, cz); if(rotY) o.rotation.y = rotY; G.add(o); return o; };
  bandBox(0, GRAY_H, grayMat, WL, WX, WZ, WT); bandBox(GRAY_H, GRAY_H + RED_H, redMat, WL, WX, WZ, WT); bandBox(GRAY_H + RED_H, H, whiteMat, WL, WX, WZ, WT);
  /* começo da parede lateral no fundo à direita (x = X1), com as mesmas faixas */
  const RL = 380, RZ = ZW - WT + RL / 2;
  bandBox(0, GRAY_H, grayMat, RL, X1 + WT / 2, RZ, WT, Math.PI/2); bandBox(GRAY_H, GRAY_H + RED_H, redMat, RL, X1 + WT / 2, RZ, WT, Math.PI/2); bandBox(GRAY_H + RED_H, H, whiteMat, RL, X1 + WT / 2, RZ, WT, Math.PI/2);
  /* pilares saindo da parede, pintados com as faixas */
  const PW = 40, PD = 18, pz = ZW + PD / 2;
  const pil = (y0, y1) => PIL.map(x => [x, (y0 + y1) / 2, pz, PW, y1 - y0, PD]);
  inst(BOX, grayMat, pil(0, GRAY_H), "pilares-cinza"); inst(BOX, redMat, pil(GRAY_H, GRAY_H + RED_H), "pilares-vermelho"); inst(BOX, whiteMat, pil(GRAY_H + RED_H, EAVE), "pilares-branco");
  /* janela de vidro fosco com moldura, acima da faixa vermelha */
  const JX = -505, JY = 262, JW = 240, JH = 74;
  const frame = mesh(extZ((() => { const s = poly([[-JW/2 - 5, -JH/2 - 5], [JW/2 + 5, -JH/2 - 5], [JW/2 + 5, JH/2 + 5], [-JW/2 - 5, JH/2 + 5]]);
    s.holes.push((() => { const p = new T.Path(); p.moveTo(-JW/2, -JH/2); p.lineTo(-JW/2, JH/2); p.lineTo(JW/2, JH/2); p.lineTo(JW/2, -JH/2); p.closePath(); return p; })()); return s; })(), 5), std(0xb8bcbc, .5, .45));
  frame.position.set(JX, JY, ZW - 1); G.add(frame);
  const glass = tex(256, 96, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#e9efee"); g.addColorStop(.6, "#cfd9d8"); g.addColorStop(1, "#dfe6e4"); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = "rgba(120,110,95,.35)"; for(let i = 0; i < 9; i++) x.fillRect(rr(10, w - 40), h * .62, rr(15, 35), h * .25); grain(x, w, h, 8); },
    {rough: .35, fb: 0xd6dfde, emissive: 0x9aa4a3, emissiveIntensity: .35});
  G.add(place(mesh(new T.PlaneGeometry(JW, JH), glass), JX, JY, ZW + 1.5));
  /* parapeito da janela */
  G.add(place(mesh(new T.BoxGeometry(JW + 14, 3, 7), std(0xb8bcbc, .5, .45)), JX, JY - JH/2 - 6, ZW + 3.5));
  /* plaquinha com nome acima da bancada */
  const plaque = decal(36, 14, (x, w, h) => { x.fillStyle = "#f3f1ea"; x.fillRect(0, 0, w, h); x.strokeStyle = "#555"; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4);
    x.fillStyle = "#222"; x.font = `bold ${Math.round(h * .55)}px Arial, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("BOX 6075", w / 2, h * .54); },
    {pxPorCm: 10, transparent: false, rough: .6, fallback: 0xf3f1ea});
  plaque.position.set(-560, 170, ZW + .6); G.add(plaque);
  /* eletrodutos brancos descendo pela parede, com caixinhas de passagem */
  const pipeM = std(0xeeeeea, .05, .5), PR = 1.6, PZ = ZW + 3;
  const PIPE = new T.CylinderGeometry(1, 1, 1, 10), drops = [[-300, 228], [200, 150], [690, 228], [-820, 228]];
  const pipes = drops.map(([x, y0]) => [x, (y0 + 548) / 2, PZ, PR, 548 - y0, PR]);
  pipes.push([WX, 548, PZ, PR, WL, PR, 0, 0, Math.PI/2]);
  pipes.push([1000, (548 + EAVE + 60) / 2, PZ, PR, EAVE + 60 - 548, PR]);   /* subindo para as luminárias */
  inst(PIPE, pipeM, pipes, "eletrodutos");
  inst(BOX, pipeM, drops.map(([x, y0]) => [x, y0 - 6, PZ, 10, 12, 6]).concat(drops.map(([x]) => [x, 548, PZ, 8, 8, 6])), "caixas-de-passagem");

  /* ---------- bancada de concreto encostada na parede ---------- */
  const BX0 = -660, BX1 = 520, BY = 90, BD = 80, BZ = ZW + BD / 2;
  const benchTop = tex(1024, 64, (x, w, h) => { x.fillStyle = "#64686b"; x.fillRect(0, 0, w, h);
      for(let i = 0; i < 120; i++) blot(x, rr(0, w), rr(0, h), rr(3, 16), rnd() < .6 ? "rgba(40,38,36,.25)" : "rgba(170,170,165,.12)"); grain(x, w, h, 16); },
    {rough: .7, metal: .1, fb: 0x64686b});
  G.add(place(mesh(new T.BoxGeometry(BX1 - BX0, 6, BD), benchTop), (BX0 + BX1) / 2, BY - 3, BZ));
  G.add(place(mesh(new T.BoxGeometry(BX1 - BX0, 8, 3), std(0x45494c, .4, .5)), (BX0 + BX1) / 2, BY - 8, ZW + BD + 1.5));
  const legX = [BX0 + 10, -400, -150, 120, 400, BX1 - 10];
  inst(BOX, grayMat, legX.map(x => [x, (BY - 6) / 2, BZ - 2, 16, BY - 6, BD - 6]), "pes-bancada");
  /* mesa de madeira escura à direita, com os baldes azuis */
  const TX0 = 575, TX1 = 820, TY = 76, TZ = ZW + 45;
  const wood = std(0x4a3a2e, 0, .8);
  G.add(place(mesh(new T.BoxGeometry(TX1 - TX0, 5, 70), wood), (TX0 + TX1) / 2, TY - 2.5, TZ));
  G.add(place(mesh(new T.BoxGeometry(TX1 - TX0 - 10, 3, 60), wood), (TX0 + TX1) / 2, 18, TZ));
  inst(BOX, std(0x2e2a27, .4, .6), [[TX0 + 6, TY / 2, TZ - 30], [TX1 - 6, TY / 2, TZ - 30], [TX0 + 6, TY / 2, TZ + 30], [TX1 - 6, TY / 2, TZ + 30]].map(p => p.concat([5, TY - 5, 5])), "pes-mesa");

  /* ---------- coisas da bancada ---------- */
  const add = (o, x, y, z, ry) => { o.position.set(x, y, z); if(ry) o.rotation.y = ry; G.add(o); return o; };
  const lathe = (pts, mat, seg = 20) => mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg), mat);
  /* galão branco (20 L) e galões pretos de óleo */
  const canGeo = (() => { const g = new T.BoxGeometry(28, 38, 18, 1, 1, 1); g.translate(0, 19, 0); return g; })();
  const capGeo = new T.CylinderGeometry(3, 3, 4, 10);
  const whiteCan = std(0xece9df, 0, .55), blackCan = std(0x1e2022, 0, .55), blueCan = std(0x2d63b8, 0, .5), tealBox = std(0x1f8a7a, 0, .55);
  add(mesh(canGeo, whiteCan), -430, BY, ZW + 30, .15); add(mesh(capGeo, std(0xd03a2a, 0, .5)), -438, BY + 40, ZW + 30);
  add(mesh(canGeo, whiteCan), -20, 0, ZW + 45, -.1);                                   /* embaixo da bancada */
  add(mesh(canGeo, blackCan), 40, 0, ZW + 40); add(mesh(canGeo, blackCan), 75, 0, ZW + 42, .2);
  add(mesh(new T.BoxGeometry(34, 26, 24), tealBox), -100, 13, ZW + 45);
  add(mesh(canGeo, blueCan), 270, BY, ZW + 25, .1); G.children[G.children.length - 1].scale.set(.8, .75, .8);
  /* caixa de ferramentas */
  const tb = new T.Group(); tb.add(place(mesh(new T.BoxGeometry(46, 16, 20), std(0x4a4f52, .6, .45)), 0, 8, 0));
  tb.add(place(mesh(new T.BoxGeometry(30, 2, 3), std(0x222222, .5, .5)), 0, 18, 0)); add(tb, -250, BY, ZW + 40, -.05);
  /* caixa de ferramentas no chão */
  add(mesh(new T.BoxGeometry(40, 20, 22), std(0x4b5a5e, .5, .5)), -300, 10, ZW + 40, .1);
  /* lata vermelha e amarela */
  add(mesh(new T.CylinderGeometry(6, 6, 18, 14), std(0xc8261d, .3, .45)), -150, BY + 9, ZW + 50);
  add(mesh(new T.BoxGeometry(14, 10, 10), std(0xe8b81a, 0, .5)), -128, BY + 5, ZW + 58, .4);
  /* funil grande */
  add(lathe([[1.8, 0], [1.8, 12], [4, 16], [20, 34], [21, 36]], std(0xc9ccca, .7, .35, T.DoubleSide), 24), -70, BY, ZW + 45);
  /* aparelho preto e bandeja azul */
  add(mesh(new T.BoxGeometry(26, 18, 16), std(0x1d1f21, .2, .5)), 40, BY + 9, ZW + 38);
  add(mesh(new T.BoxGeometry(34, 6, 22), blueCan), 120, BY + 3, ZW + 52, .1);
  /* caixa de papelão aberta */
  const cbox = std(0xb08a5c, 0, .95, T.DoubleSide), cb = new T.Group();
  cb.add(place(mesh(new T.BoxGeometry(52, 34, 40), cbox), 0, 17, 0));
  const flap = mesh(new T.PlaneGeometry(52, 20), cbox); flap.position.set(0, 34 + 8, -20 - 4); flap.rotation.x = -.45; cb.add(flap);
  add(cb, 360, BY, ZW + 35, -.15);
  add(mesh(new T.BoxGeometry(60, 24, 45), cbox), 200, 12, ZW + 38, .05);
  /* caixas amarelas e baldes azuis na mesa */
  add(mesh(new T.BoxGeometry(30, 24, 26), std(0xe8bb18, 0, .5)), TX0 + 25, TY + 12, TZ);
  const bucket = new T.CylinderGeometry(14, 11.5, 28, 18, 1, true); bucket.translate(0, 14, 0);
  const bucketM = std(0x2a5fb4, 0, .45, T.DoubleSide);
  inst(bucket, bucketM, [[TX0 + 75, TY, TZ - 5], [TX0 + 110, TY, TZ + 8], [TX0 + 150, TY, TZ - 4], [TX0 + 195, TY, TZ + 6]], "baldes");
  inst(new T.CircleGeometry(11.5, 18).rotateX(-Math.PI/2).translate(0, 1, 0), bucketM, [[TX0 + 75, TY, TZ - 5], [TX0 + 110, TY, TZ + 8], [TX0 + 150, TY, TZ - 4], [TX0 + 195, TY, TZ + 6]], "fundo-baldes");
  add(mesh(bucket, std(0x1c1d1f, 0, .6, T.DoubleSide)), TX0 + 140, 20, TZ + 4);         /* balde preto embaixo */
  /* ventilador de pé */
  const fanM = std(0x26282a, .4, .5), fan = new T.Group();
  fan.add(place(mesh(new T.CylinderGeometry(22, 24, 3, 20), fanM), 0, 1.5, 0));
  fan.add(place(mesh(new T.CylinderGeometry(1.5, 1.5, 110, 8), std(0x9a9ea0, .7, .35)), 0, 56, 0));
  const head = new T.Group(); head.position.set(0, 120, 0); fan.add(head);
  head.add(place(mesh(new T.TorusGeometry(25, 1, 6, 32), fanM), 0, 0, 4));
  head.add(place(mesh(new T.TorusGeometry(25, 1, 6, 32), fanM), 0, 0, -2));
  const grill = tex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = "#202224"; x.lineWidth = 2;
      for(let r = 8; r < 64; r += 8){ x.beginPath(); x.arc(64, 64, r, 0, Math.PI*2); x.stroke(); }
      for(let a = 0; a < 24; a++){ x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a / 24 * Math.PI*2) * 62, 64 + Math.sin(a / 24 * Math.PI*2) * 62); x.stroke(); } }, {fb: 0x26282a});
  if(grill.map){ grill.transparent = true; grill.alphaTest = .3; grill.side = T.DoubleSide; } else { grill.transparent = true; grill.opacity = .25; }
  head.add(place(mesh(new T.CircleGeometry(25, 24), grill), 0, 0, 4.5));
  const blades = new T.Group(); for(let i = 0; i < 3; i++){ const b = mesh(new T.CircleGeometry(10, 10, 0, 1.1), fanM); b.rotation.z = i * Math.PI * 2 / 3; blades.add(b); }
  blades.position.z = 1; head.add(blades);
  head.add(place(mesh(new T.CylinderGeometry(7, 7, 14, 14).rotateX(Math.PI/2), fanM), 0, 0, -9));
  head.rotation.y = .5;
  add(fan, 470, 0, ZW + 75, .2);

  /* ---------- telhado (metade do fundo) ---------- */
  const RZ0 = ZW - WT, RZ1 = 60;                             /* da parede até z = 60 */
  /* telha trapezoidal: perfil ao longo de X, ondas correndo ao longo de Z (na direção da queda) */
  const roofGeo = (() => { const prof = [], P = 25, RH = 4;
    for(let x = X0; x < X1 + WT; x += P) prof.push([x, 0], [x + 6, 0], [x + 9, RH], [x + 15, RH], [x + 18, 0]);
    const pos = [], idx = [];
    prof.forEach(([x, hh]) => { pos.push(x, yRoof(RZ0) + hh, RZ0, x, yRoof(RZ1) + hh, RZ1); });
    for(let i = 0; i < prof.length - 1; i++){ const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
  const roofM = std(0x4c5256, .55, .5);
  const roof = new T.Mesh(roofGeo, roofM); roof.name = "telhado"; G.add(roof);
  /* faixas de telha translúcida (claraboias): uma no meio de cada vão entre tesouras */
  const bays = [[X0, PIL[0]], [PIL[0], PIL[1]], [PIL[1], PIL[2]], [PIL[2], PIL[3]], [PIL[3], X1]].map(([a, b]) => (a + b) / 2);
  const LEN = Math.hypot(RZ1 - RZ0, yRoof(RZ1) - yRoof(RZ0)), ang = Math.atan(SLOPE);
  const skyM = tex(128, 512, (x, w, h) => { x.fillStyle = "#f4f2ea"; x.fillRect(0, 0, w, h);
      for(let i = 0; i < w; i += 16){ x.fillStyle = "rgba(170,165,150,.35)"; x.fillRect(i, 0, 3, h); x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(i + 8, 0, 2, h); }
      for(let i = 0; i < 160; i++) blot(x, rr(0, w), rr(0, h), rr(1, 5), "rgba(110,100,85,.45)");
      grain(x, w, h, 10); }, {rough: .6, fb: 0xf4f2ea, emissive: 0xffffff, emissiveIntensity: .95});
  const skyGeo = new T.PlaneGeometry(110, LEN).rotateX(Math.PI/2).rotateX(-ang);   /* face para baixo, inclinada como o telhado */
  inst(skyGeo, skyM, bays.map(x => [x, (yRoof(RZ0) + yRoof(RZ1)) / 2 - .6, (RZ0 + RZ1) / 2]), "claraboias");
  /* terças ao longo de X apoiando a telha */
  const purl = [];
  for(let z = RZ0 + 40; z <= RZ1 - 10; z += 95) purl.push([(X0 + X1 + WT) / 2, yRoof(z) - 7, z, X1 + WT - X0, 12, 5]);
  const steelM = std(0x3b4044, .6, .5);
  inst(BOX, steelM, purl, "tercas");
  /* tesouras: banzo superior, inferior, montantes e diagonais (uma malha só) + tela */
  const YB = 492, mem = [], segs = 8, dz = (RZ1 - RZ0) / segs;
  const yTop = z => yRoof(z) - 15;
  const bar = (x, y1, z1, y2, z2, t) => { const l = Math.hypot(y2 - y1, z2 - z1), a = Math.atan2(y2 - y1, z2 - z1);
    mem.push([x, (y1 + y2) / 2, (z1 + z2) / 2, t, t, l, -a, 0, 0]); };
  PIL.forEach(x => {
    bar(x, YB, RZ0, YB, RZ1, 9); bar(x, yTop(RZ0), RZ0, yTop(RZ1), RZ1, 9);
    for(let i = 0; i <= segs; i++){ const z = RZ0 + i * dz; bar(x, YB, z, yTop(z), z, 4);
      if(i < segs){ const z2 = z + dz; i % 2 ? bar(x, yTop(z), z, YB, z2, 4) : bar(x, YB, z, yTop(z2), z2, 4); } } });
  inst(BOX, steelM, mem, "tesouras");
  const netM = tex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = "rgba(30,32,34,1)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); },
    {fb: 0x2a2d30, side: T.DoubleSide});
  if(netM.map){ netM.transparent = true; netM.alphaTest = .35; netM.side = T.DoubleSide; netM.map.repeat.set(1, 1); } else { netM.transparent = true; netM.opacity = .2; }
  const netGeo = (() => { const g = new T.BufferGeometry(), C = 12;
    const p = [[RZ0, YB], [RZ1, YB], [RZ1, yTop(RZ1)], [RZ0, yTop(RZ0)]];
    g.setAttribute("position", new T.Float32BufferAttribute(p.flatMap(([z, y]) => [0, y, z]), 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(p.flatMap(([z, y]) => [z / C, y / C]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; })();
  inst(netGeo, netM, PIL.map(x => [x, 0, 0]), "tela-tesouras");
  /* viga na borda do telhado (sobre a parede) */
  G.add(place(mesh(new T.BoxGeometry(X1 + WT - X0, 14, 8), steelM), (X0 + X1 + WT) / 2, EAVE - 6, ZW - 4));

  /* ---------- luminárias pendentes (cúpula + lâmpada, por cabo) ---------- */
  const LZ = -170, LY = 470, lamps = bays.slice(1, 4).map(x => [x, 0, LZ]).concat([[bays[0], 0, LZ], [bays[4], 0, LZ]]);
  const cableLen = yRoof(LZ) - 7 - (LY + 12);
  const cable = new T.CylinderGeometry(.4, .4, cableLen, 5).translate(0, LY + 12 + cableLen / 2, 0);
  inst(cable, std(0x1a1a1a, 0, .7), lamps, "cabos");
  const domeGeo = new T.LatheGeometry([[2, 14], [4, 12], [8, 8], [22, 2], [24, 0]].map(([r, y]) => new T.Vector2(r, y)), 22).translate(0, LY, 0);
  inst(domeGeo, std(0xb9ae94, .3, .5, T.DoubleSide), lamps, "cupulas");
  const bulbGeo = new T.SphereGeometry(6, 12, 8).scale(1, 1.3, 1).translate(0, LY - 3, 0);
  const bulbM = std(0xffffff, 0, .3); bulbM.emissive = new T.Color(0xfff4dc); bulbM.emissiveIntensity = 1;
  inst(bulbGeo, bulbM, lamps, "lampadas");

  G.userData.oficina = true;
  return G;
};
