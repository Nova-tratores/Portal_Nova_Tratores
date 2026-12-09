/* capô: frente preta do nariz (grade dos faróis, grade inferior, molduras), placa de apoio e trava do capô */
REG({ id:"a2bad9d2-d3c4-4ef6-8ead-4079cd4565a0",
  onde:"Na frente do trator, no nariz do capô: toda a frente é preta, levemente inclinada (embaixo mais para a frente), e contorna os cantos. Em cima, a grade frontal com as aberturas dos dois faróis quadrados lado a lado e o botão da trava no meio; embaixo, a grade inferior com as fendas horizontais e a moldura de baixo, logo acima da faixa vermelha do capô. Atrás da grade, sobre a armação do radiador, a placa onde o capô apoia e trava.",
  cam:[-1.2,.75,1.1],
  fonte:"Forma e posição da frente preta, dos faróis e das fendas pelas fotos do 6075 com toldo (frente e 3/4); peças pelo desenho do catálogo. O Manual de Serviço não traz a montagem deste conjunto (só manda abrir o capô, p. 50 e p. 137).",
  loff:{"11":[0,-3,0], "18":[0,3,0]},
  steps:[
    {t:"Placa e suporte inferior", d:"Placa (7) sobre a armação do radiador; suporte inferior da trava (8) por baixo, com parafusos M8 (13) e porcas flangeadas (34).", refs:["7","8","13","34"]},
    {t:"Apoios do capô", d:"Sapatas frontais (21) com parafusos M10 (12), borrachas de fim de curso (14) e ilhó (23) na placa.", refs:["21","12","14","23"]},
    {t:"Fechadura", d:"Suporte da fechadura (5) com parafusos M6 (22); trava (27) com porcas (34), suporte (2), placa guia (29), suporte angular (31) e mola (32).", refs:["5","22","27","34","2","29","31","32"]},
    {t:"Haste da trava", d:"Haste (6) presa na alavanca da trava, passando pela luva de borracha (28) até o botão (4), que fica na frente, entre os dois faróis.", refs:["6","28","4","22"]},
    {t:"Suporte do filtro e alça", d:"Suporte do filtro de ar (9) com parafusos M6x10 (10) e arruelas (18); alça de aperto (30) com parafusos M6x16 (33).", refs:["9","10","18","30","33"]},
    {t:"Grade frontal", d:"Grade frontal preta (1), com as aberturas dos faróis, presa com parafusos flangeados M6 (16), arruelas (18) e porcas (11) na borda de cima e parafusos M6x10 (10) nas abas laterais; espumas dos faróis (25) e borracha de revestimento (24) na borda de cima, onde o nariz vermelho encosta.", refs:["1","16","18","11","10","25","24"]},
    {t:"Grade inferior", d:"Grade dianteira inferior preta (3), que contorna os cantos, com parafusos (16), arruelas (18), porcas (11) e arruelas estrela (19).", refs:["3","16","18","11","19"]},
    {t:"Molduras da frente", d:"Moldura inferior da grade (26), com as fendas horizontais, presa com parafusos M6x16 (17); moldura intermediária (15) na borda de baixo, presa com clips triangulares (20).", refs:["26","17","15","20"]}],
  build(P){
    const paint = M.paint(), blk = M.black(), pl = M.plastic(), zinc = M.zinc(), rub = M.rubber(), sheet = M.color(0x33373a,.35,.55);
    const up = V(0,1,0), dn = V(0,-1,0);
    const add = (a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
    /* a frente é desenhada em coordenadas do trator (cm) e levada para o conjunto por B */
    const B = [12,-67,0], Wp = p => add(p, B);
    /* a frente preta é levemente inclinada (4°, embaixo mais para a frente), girando em torno da borda de cima (x -45, y 143 no trator) */
    const P0 = P, PV = [-45,143], TA = -4*Math.PI/180, TREF = new Set(["1","3","26","15","24"]);
    P = (ref, obj, base, off) => { if(!((base[0]-12) < -30 || (base === B && TREF.has(ref)))) return P0(ref, obj, base, off);
      const px = PV[0]+B[0]-base[0], py = PV[1]+B[1]-base[1], inner = new THREE.Group(), g = new THREE.Group();
      inner.add(obj); inner.position.set(-px, -py, 0); g.add(inner); g.position.set(px, py, 0); g.rotation.z = TA; return P0(ref, g, base, off); };
    const XF = -45, WD = 36.6, R = 6.6, XL = -33;   /* plano da frente, meia largura, raio dos cantos, fim das abas laterais */
    const face = M.color(0x18191b,.25,.42), deep = M.color(0x0e0f10,.2,.8);
    const O1 = [-30,8,0], O3 = [-26,-4,0], O26 = [-46,-6,0], O15 = [-58,-14,0], O7 = [30,12,0], O8 = [30,-14,0];
    /* cantos arredondados e abas laterais de uma faixa da frente, de y0 a y1 */
    const corners = (o, y0, y1, m, inset=0) => { const h = y1-y0, r = R-inset;
      [[1,-Math.PI/2],[-1,Math.PI]].forEach(([s,t0])=>{ const c = mesh(new THREE.CylinderGeometry(r, r, h, 14, 1, true, t0, Math.PI/2), m); c.position.set(XF+R, (y0+y1)/2, s*(WD-R)); o.add(c);
        o.add(box(XL-(XF+R), h, .4, m, (XL+XF+R)/2, (y0+y1)/2, s*(WD-inset-.2))); }); };
    /* faixa em U vista de cima (frente + cantos + abas), para molduras e borrachas */
    const planU = (wd, r, xf, xl, t) => { const s = new THREE.Shape();
      s.moveTo(xl, -wd); s.lineTo(xf+r, -wd); s.absarc(xf+r, -wd+r, r, -Math.PI/2, -Math.PI, true); s.lineTo(xf, wd-r); s.absarc(xf+r, wd-r, r, Math.PI, Math.PI/2, true); s.lineTo(xl, wd);
      s.lineTo(xl, wd-t); s.lineTo(xf+r, wd-t); s.absarc(xf+r, wd-r, r-t, Math.PI/2, Math.PI, false); s.lineTo(xf+t, -wd+r); s.absarc(xf+r, -wd+r, r-t, Math.PI, 1.5*Math.PI, false); s.lineTo(xl, -wd+t); s.closePath(); return s; };
    const Y1a = 122, Y1b = 143, Y3a = 96.2, LY = 132, LZ = 18.5;
    /* 1 grade frontal: faixa de cima com as aberturas dos faróis e do botão, contornando os cantos */
    { const o = new THREE.Group();
      const f = poly([[WD-R,Y1a],[-(WD-R),Y1a],[-(WD-R),Y1b],[WD-R,Y1b]]);
      [LZ,-LZ].forEach(z=>f.holes.push(rrect(21.4, 14.4, 1.6, -z, LY)));
      f.holes.push(rrect(12, 7, 1.2, 0, LY+1));
      const fr = mesh(extX(f, .8, .12), face); fr.position.x = XF; o.add(fr);
      corners(o, Y1a, Y1b, face);
      /* aba de cima (presa por baixo do nariz) e reforço atrás das aberturas */
      const top = mesh(extY(planU(WD-.3, R-.3, XF+.3, XL, 5), .5), face); top.position.y = Y1b-.5; o.add(top);
      [LZ,-LZ].forEach(z=>{ const c = rrect(23, 16, 2, -z, LY); c.holes.push(rrect(21.4, 14.4, 1.6, -z, LY)); const m = mesh(extX(c, 4), M.color(0x222427,.2,.7)); m.position.x = XF+.8; o.add(m); });
      P("1", o, B, O1); }
    /* 25 espumas dos faróis, por cima das aberturas */
    [LZ,-LZ].forEach(z=>P("25", box(1.6, 1.6, 20, M.color(0x2d2f30,0,.95)), Wp([XF+3, LY+8, z]), add(O1,[-14,10,z*.3])));
    /* 24 borracha de revestimento na borda de cima, onde encosta o nariz do capô */
    { const r = R+.8, w = WD-.8, x0 = XF+1.6, pts = [[XL,w],[x0+r,w],[x0+r-r*.707,w-r+r*.707],[x0,w-r],[x0,0],[x0,-w+r],[x0+r-r*.707,-w+r-r*.707],[x0+r,-w],[XL,-w]];
      P("24", tube(pts.map(([x,z])=>[x, Y1b+.3, z]), .6, rub, 140), B, add(O1,[0,16,0])); }
    /* 16, 18, 11 na aba de cima da grade frontal */
    const topBolt = (x,z) => { P("16", bolt(dn, .3, 1.25, zinc, .55), Wp([x,Y1b+.4,z]), add(O1,[0,9,0]));
      P("18", washer(up, .75, .33, .15, zinc), Wp([x,Y1b+.25,z]), add(O1,[0,6,0]));
      P("11", nut(up, .3, .5, zinc), Wp([x,Y1b-1.1,z]), add(O1,[0,-5,0])); };
    [-28,-14,0,14,28].forEach(z=>topBolt(XF+2.6, z));
    [-36.5,-35].forEach(x=>[-34,34].forEach(z=>topBolt(x, z)));
    /* 10 + 18 nas abas laterais */
    [126,138].forEach(y=>[1,-1].forEach(s=>{
      P("10", bolt(V(0,0,-s), .3, 1, zinc, .55), Wp([-34.5,y,s*(WD+.3)]), add(O1,[0,0,s*10]));
      P("18", washer(V(0,0,s), .75, .33, .15, zinc), Wp([-34.5,y,s*(WD+.1)]), add(O1,[0,0,s*7])); }));
    /* 3 grade dianteira inferior: cantos e abas pretas, fundo recuado e escuro (aparece pelas fendas) */
    { const o = new THREE.Group();
      corners(o, Y3a, Y1a, face);
      o.add(box(.5, Y1a-Y3a-1, 2*(WD-R)+2, deep, XF+5.5, (Y1a+Y3a)/2, 0));
      o.add(box(5.5, .5, 2*(WD-R)+1, face, XF+2.8, Y1a-.4, 0)); o.add(box(5.5, .5, 2*(WD-R)+1, face, XF+2.8, Y3a+.4, 0));
      [1,-1].forEach(s=>o.add(box(5.5, Y1a-Y3a-1, .5, face, XF+2.8, (Y1a+Y3a)/2, s*(WD-R+.6))));
      P("3", o, B, O3); }
    [-28,-19,-9.5,0,9.5,19,28].forEach(z=>{
      P("16", bolt(dn, .3, 1.25, zinc, .55), Wp([XF+3.5,Y1a+.1,z]), add(O3,[0,10,0]));
      P("18", washer(up, .75, .33, .15, zinc), Wp([XF+3.5,Y1a-.05,z]), add(O3,[0,7,0]));
      P("11", nut(up, .3, .5, zinc), Wp([XF+3.5,Y1a-1.4,z]), add(O3,[0,-6,0])); });
    [XF+2.5, XF+4.5].forEach(x=>[-29,29].forEach(z=>{
      P("16", bolt(up, .3, 1.25, zinc, .55), Wp([x,Y3a-.1,z]), add(O3,[0,-10,0]));
      P("18", washer(dn, .75, .33, .15, zinc), Wp([x,Y3a+.05,z]), add(O3,[0,-7,0]));
      P("11", nut(up, .3, .5, zinc), Wp([x,Y3a+1.4,z]), add(O3,[0,4,0])); }));
    [101,113].forEach(y=>[1,-1].forEach(s=>[-35].forEach(x=>P("19", washer(V(0,0,s), .5, .26, .1, zinc), Wp([x,y,s*(WD+.05)]), add(O3,[0,0,s*6])))));
    /* 26 moldura inferior da grade: placa da frente com as fendas horizontais */
    { const o = new THREE.Group(), y0 = 98.4, y1 = 121.4;
      const s = poly([[WD-R,y0],[-(WD-R),y0],[-(WD-R),y1],[WD-R,y1]]);
      for(let r=0;r<6;r++) [-1,1].forEach(c=>s.holes.push(rrect(26.4, 2, .9, c*14.4, y0+2.6+r*3.3)));
      const m = mesh(extX(s, .9, .15), face); m.position.x = XF-.15; o.add(m);
      /* lábio das fendas: cada barra levemente inclinada para baixo */
      for(let r=0;r<6;r++){ const b = box(1.6, .35, 56.8, face, XF+.9, y0+1.45+r*3.3, 0); b.rotation.z = -.35; o.add(b); }
      P("26", o, B, O26); }
    [[101],[118]].forEach(([y])=>[1,-1].forEach(s=>{
      P("17", bolt(V(1,0,0), .3, 1.6, zinc, .55), Wp([XF-.4,y,s*28.6]), add(O26,[-9,0,0]));
      P("18", washer(V(-1,0,0), .75, .33, .15, zinc), Wp([XF+.95,y,s*28.6]), add(O26,[6,0,0])); }));
    [1,-1].forEach(s=>{ P("11", nut(V(-1,0,0), .3, .5, zinc), Wp([XF+2.6,101,s*28.6]), add(O26,[10,0,0]));
      P("18", washer(V(-1,0,0), .75, .33, .15, zinc), Wp([XF+1.9,118,s*24]), add(O26,[8,0,0])); });
    const clip = () => wrap(rot(lathe([[0,0],[.6,0],[.6,.15],[.25,.3],[.35,.9],[.15,1.2],[0,1.2]], pl, 12),0,0,-90));
    [[-20,104],[20,104],[-20,115],[20,115]].forEach(([z,y])=>P("20", clip(), Wp([XF+.75,y,z]), add(O26,[8,0,0])));
    /* 15 moldura intermediária: friso preto em U na borda de baixo da frente, sobre a faixa vermelha */
    { const o = new THREE.Group();
      const m = mesh(extY(planU(WD+.25, R+.25, XF-.35, XL+1, 1.1), 2.2, .2), face); m.position.y = 96; o.add(m);
      P("15", o, B, O15); }
    [-20,-7,7,20].forEach(z=>{
      P("20", clip(), Wp([XF+.75,97.1,z]), add(O15,[6,0,0]));
      P("19", washer(V(1,0,0), .5, .26, .1, zinc), Wp([XF+2.1,97.1,z]), add(O15,[10,0,0])); });
    /* 7 conjunto placa */
    { const o = new THREE.Group();
      const s = poly([[0,-30],[30,-30],[30,-24],[34,-24],[34,24],[30,24],[30,30],[0,30]]);
      [[8,20],[8,-20],[13,20],[13,-20],[24,20],[24,-20],[14,0],[22,6],[22,-6],[30,6],[30,-6]].forEach(([x,z])=>s.holes.push(circle(x,-z, z===0&&x===14?1.4:.55)));
      o.add(mesh(extY(s, .4), sheet));
      const pad = mesh(extY(rrect(12, 14, 3, 18, 0), 1.2, .3), sheet); pad.position.y = .4; o.add(pad);
      P("7", o, [2,24,0], O7); }
    /* 21 sapatas frontais + 12 parafusos M10 */
    [20,-20].forEach(z=>{
      const o = new THREE.Group(); const s = poly([[-3,0],[3,0],[3,1],[1.5,4.5],[-1.5,4.5],[-3,1]]);
      const m = mesh(extZ(s, 4, .2), M.rubber()); m.position.z = -2; o.add(m); o.add(box(8, .5, 5, M.dark(), 0, .25, 0));
      P("21", o, [10.5,24.4,z], add(O7,[0,14,0]));
      [7.5,13.5].forEach(x=>P("12", bolt(up, .5, 2, zinc, .8), [x,23.4,z], add(O7,[0,-10,0])));
      const r = new THREE.Group(); r.add(cylY(1, 3, rub, 0, 1.5, 0)); [.6,1.3,2,2.7].forEach(y=>{ const t = torus(1.02,.12,rub); t.position.y = y; r.add(t); });
      P("14", r, [26,24.4,z], add(O7,[0,12,0])); });
    P("23", lathe([[0,0],[1.8,0],[1.8,.3],[1.3,.4],[1.3,.8],[1.6,.9],[1.6,1.1],[0,1.1]], rub, 24), [16,23.9,0], add(O7,[0,-8,0]));
    /* 5 suporte da fechadura */
    { const o = new THREE.Group(), m = M.color(0x5f666a,.5,.5);
      o.add(box(12, .3, 12, m, 0, .15, 0)); [-6,6].forEach(z=>o.add(box(12, 8, .3, m, 0, 4, z)));
      o.add(box(6, .3, 12.3, m, 3, 8, 0)); o.add(box(.3, 8, 12, m, 6, 4, 0));
      P("5", o, [26,25.6,0], add(O7,[0,14,0])); }
    [[22,4],[22,-4],[30,4],[30,-4]].forEach(([x,z])=>P("22", bolt(dn, .3, 2, zinc, .55), [x,26.2,z], add(O7,[0,24,0])));
    /* 27 conjunto trava */
    { const o = new THREE.Group(), m = M.zinc();
      o.add(box(5, 1.2, 6, M.dark(), 0, .6, 0));
      const hk = poly([[-2.2,0],[2.2,0],[2.2,3],[.6,3],[.6,1.4],[-.6,1.4],[-.6,3],[-2.2,3]]);
      [-1.6,1.1].forEach(z=>{ const h = mesh(extZ(hk, .5, .05), m); h.position.set(0,1.2,z); o.add(h); });
      const lv = mesh(extZ(poly([[0,0],[5,0],[5,1],[0,1.5]]), .4), m); lv.position.set(-7,1.4,2.6); o.add(lv);
      P("27", o, [29,33.8,0], add(O7,[0,26,0])); }
    [[27,2],[27,-2],[31,2],[31,-2]].forEach(([x,z])=>P("34", nut(up, .4, .7, zinc), [x,35.4,z], add(O7,[0,32,0])));
    { const o = new THREE.Group(), m = M.color(0x5f666a,.5,.5);
      o.add(box(.3, 5, 3, m, 0, 2.5, 0)); o.add(box(3, .3, 3, m, 1.5, .15, 0));
      P("2", o, [23,33.8,-4.5], add(O7,[-6,24,-8])); }
    { const s = rrect(4, 5, .6); s.holes.push(rrect(1, 3, .4, 0, 0));
      P("29", wrap(mesh(extZ(s, .3), M.zinc())), [23,36,3.2], add(O7,[-8,26,6])); }
    P("31", wrap(box(2, .7, 1.05, zinc, 0, 0, 0), box(.2, 1, 1.05, zinc, .9, .5, 0)), [32.5,34,4.4], add(O7,[6,28,8]));
    P("32", rot(spring(.35, .07, 4, 10, M.steel()), 0, 0, 90), [32,34.6,3.4], add(O7,[10,30,12]));
    /* 6 haste da trava, 28 luva e 4 botão (na frente, entre os faróis) */
    P("6", wrap(tube([[24,35,3],[19,38,3],[8,46,2],[-8,57,1],[-22,64,.5],[-30,66,0]], .3, M.steel(), 90), torus(.6,.18, M.steel(), "y")), [0,0,0], [0,4,48]);
    P("22", bolt(dn, .3, 2, zinc, .55), [24,36.3,3], [0,14,48]);
    P("18", washer(up, .75, .33, .15, zinc), [24,35.95,3], [0,11,48]);
    P("28", rot(lathe([[0,0],[1.2,0],[1.2,.4],[.8,.5],[.8,2.2],[.45,2.6],[0,2.6]], rub, 20), 0, 0, 90), [-29.5,66,0], [-10,4,48]);
    { const o = new THREE.Group(), al = M.color(0xb9bec2,.6,.32);
      const pl4 = rbox(1.4, 6.4, 11.4, .7, al); pl4.position.x = -.2; o.add(pl4);
      const bt = rbox(1, 3.4, 7.4, .6, M.color(0x1c1d1f,.2,.5)); bt.position.x = -.9; o.add(bt);
      o.add(cylX(.5, 3, M.steel(), 1.5));
      P("4", o, [XF+12+.1, LY+1-67, 0], [-26,4,48]); }
    /* 8 suporte inferior da trava + 13 */
    { const o = new THREE.Group(), m = M.color(0x5f666a,.5,.5);
      o.add(box(10, .3, 9, m, 0, -.15, 0)); [-4.5,4.5].forEach(x=>o.add(box(.3, 8, 9, m, x, -4, 0)));
      [-1,1].forEach(s=>o.add(box(4, .3, 9, m, s*6.5, -8, 0))); o.add(box(2,2,.3, M.dark(), 0, -2, -4.5));
      P("8", o, [26,23.6,0], O8); }
    [[22,4],[22,-4],[30,4],[30,-4]].forEach(([x,z])=>{
      P("13", bolt(dn, .4, 2, zinc, .7), [x,24.9,z], add(O7,[0,18,0]));
      P("34", nut(up, .4, .7, zinc), [x,23.1,z], add(O8,[0,-6,0])); });
    /* 9 suporte do filtro de ar */
    { const o = new THREE.Group(), m = M.color(0x34383b,.4,.5);
      const s = poly([[0,0],[12,0],[12,5],[8,30],[3,30],[0,5]]); s.holes.push(poly([[3,6],[9,6],[7,25],[4.5,25]]));
      o.add(mesh(extZ(s, .3), m)); o.add(box(12, .3, 4, m, 6, 0, 2)); o.add(box(5, .3, 5, m, 5.5, 30, 2.3));
      P("9", o, [8,24.8,22], add(O7,[0,30,22])); }
    [10,18].forEach(x=>{ P("10", bolt(dn, .3, 1, zinc, .55), [x,25.6,25], add(O7,[0,40,22]));
      P("18", washer(up, .75, .33, .15, zinc), [x,25.25,25], add(O7,[0,36,22])); });
    /* 30 alça + 33 */
    { const o = new THREE.Group(); o.add(box(2.5, .3, 9, M.dark(), 0, .15, 0));
      o.add(tube([[0,.3,-3.5],[1.5,3,-3],[2.5,4,0],[1.5,3,3],[0,.3,3.5]], .35, M.black(), 50));
      P("30", o, [33,24.8,-14], add(O7,[10,12,-6])); }
    [-17.5,-10.5].forEach(z=>{ P("33", bolt(dn, .3, 1.6, zinc, .55), [33,25.4,z], add(O7,[10,20,-6]));
      P("18", washer(up, .75, .33, .15, zinc), [33,25.1,z], add(O7,[10,17,-6])); });
  }});
