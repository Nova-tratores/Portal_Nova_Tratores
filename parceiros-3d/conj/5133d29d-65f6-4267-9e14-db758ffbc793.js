/* Cj. Do Capuz - Parte A — 6075 P1 (6075G76) */
REG({ id:"5133d29d-65f6-4267-9e14-db758ffbc793", modelo:"P1",
  onde:"Capô do motor, do nariz até o painel: casca vermelha de cima (teto) com o tampo caindo suavemente para a frente, cantos e nariz arredondados e a janela de ventilação de cada lado; moldura preta da grade da frente com as aberturas dos dois faróis quadrados; friso preto embaixo do nariz; trinco e trava atrás da grade.",
  cam:[-1.1,.6,1],
  fonte:"Desenho 6075G76 do catálogo P1 (o mesmo desenho do 6075G77, Parte B, com outra numeração) e fotos do 6075 (frente, diagonal e lateral). O manual só diz para abrir o capô antes de vários serviços (p. 50, 137); não há montagem nem torques. Forma pelas fotos: tampo caindo ~4 cm para a frente, cantos de cima com raio grande, nariz arredondado visto de cima e de lado, grade preta levemente inclinada (4°, embaixo mais para a frente) com dois faróis quadrados, faixa vermelha embaixo da grade e janela de ventilação na metade de trás. Capô com ~164 cm de comprimento, 72 cm de largura e topo a ~1,70 m do chão (precisa cobrir o radiador e o filtro de ar do P1). Desenhado nas coordenadas do trator. Peças pequenas do trinco em posições aproximadas. A chapa do bloqueio do diferencial (A13) e a mola (A32) estão na lista desta figura; foram postas no conjunto do trinco, por suposição.",
  numDesenho:{"A5":"10","A11":"11","A20":"32","A17":"17","A12":"12","A2":"3","A32":"21","A16":"18"},
  steps:[
    {t:"Placa e suportes de baixo", d:"Monte a placa (A1) e o suporte do filtro de ar (A31) com parafusos M10 (A24) e M6 (A25).", refs:["A1","A31","A24","A25"]},
    {t:"Trinco", d:"Suporte da trava (A14), apoio do suporte do trinco (A22) e conjunto do trinco (A30) com a trava (A15), a mola (A32) e a chapa (A13). Porcas M8 (A12) e M6 (A7) com arruelas (A6).", refs:["A14","A22","A30","A15","A32","A13","A12","A7","A6"]},
    {t:"Botão da trava", d:"Passe a haste do botão de trava (A2) pelo ilhó (A18) com a luva de borracha (A3); trave com o contrapino (A10). O botão fica na frente, entre os faróis. Manípulo do capô (A23) no lugar.", refs:["A2","A18","A3","A10","A23"]},
    {t:"Frente do capô", d:"Grade frontal (A11, a moldura preta com as aberturas dos faróis), moldura inferior (A20, friso preto embaixo do nariz) e sapata frontal (A29), com parafusos M6 (A26, A27), arruelas estrela (A28) e clipes triangulares (A19).", refs:["A11","A20","A29","A26","A27","A28","A19"]},
    {t:"Extensões laterais", d:"Extensões da grade lateral esquerda (A9) e direita (A4), que contornam os cantos da frente, com as buchas (A21).", refs:["A9","A4","A21"]},
    {t:"Teto", d:"Assente o teto do capô (A5), com a borracha de fim de curso (A8) no batente.", refs:["A5","A8"]},
    {t:"Grade de cima e logo", d:"Grade perfurada do painel superior (A16) na abertura do teto e o logo Mahindra (A17) no nariz. Feche o capô e confira se o trinco prende.", refs:["A16","A17"]}],
  build(P){
    const red = M.paint(), zn = M.zinc(), st = M.dark(), blk = M.plastic();
    const face = M.color(0x18191b,.25,.42), deep = M.color(0x0e0f10,.2,.8);
    /* ===== medidas do capô (coordenadas do trator, cm) — as mesmas da Parte B e da tampa do painel ===== */
    const XF = -47, XR = 117, WD = 36, RC = 13, CRN = 1.2, YG = 158, RN = 12, RP = 8, TILT = Math.tan(4*Math.PI/180), XL = -35;
    const Yt = x => 168 + 4*Math.max(0, x-XF)/(XR-XF);
    const sm = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); };
    const Yb = x => 104 + 12*sm((x-30)/26) + 6*((Math.max(0, x-95))/22)**2;
    const topY = (x, z) => Yt(x) + CRN*Math.max(0, 1-(z/(WD-RC))**2);
    const XLc = y => XL - (YG-y)*TILT;                       /* borda de trás das abas da grade (inclinada) */
    const VXa = 30, VXb = 92, VYa = 121, VYb = 145, TXa = -24, TXb = 4, TZ = 14;
    const YLIP = 110;                                         /* embaixo da grade: faixa vermelha de 104 a 110 */
    /* A5: casca do capô, superfície contínua por seções */
    { const o = new THREE.Group();
      const sideL = [106, 110, 114, 118, VYa, 127, 133, 139, VYb, 148, 152];
      const section = x => { const yb = Yb(x), yt = Yt(x), ys = yt-RC, cs = [];
        cs.push([WD, yb]); sideL.forEach(l=>cs.push([WD, Math.min(ys, Math.max(l, yb))])); cs.push([WD, ys]);
        for(let i=1;i<=8;i++){ const a = i/8*Math.PI/2; cs.push([WD-RC+RC*Math.cos(a), ys+RC*Math.sin(a)]); }
        [20,17,TZ,9,4.5,0,-4.5,-9,-TZ,-17,-20].forEach(z=>cs.push([z, topY(x,z)]));
        for(let i=0;i<8;i++){ const a = i/8*Math.PI/2; cs.push([-(WD-RC)-RC*Math.sin(a), ys+RC*Math.cos(a)]); }
        cs.push([-WD, ys]); sideL.slice().reverse().forEach(l=>cs.push([-WD, Math.min(ys, Math.max(l, yb))])); cs.push([-WD, yb]);
        return cs; };
      const xs = []; for(let i=0;i<=12;i++) xs.push(XF + RN*(1-Math.cos(i/12*Math.PI/2)));
      [-30,-27,TXa,-18,-12,-6,0,TXb,10,16,22,26,VXa,36,42,48,54,60,66,72,78,84,VXb,96,100,104,108,112,115,XR].forEach(x=>{ if(x > xs[xs.length-1]+.01) xs.push(x); });
      const map = (x, z, y) => { let xx = x, yy = y, zz = z;
        if(x < XF+RN && y > YG){ const s = (XF+RN-x)/RN; yy = YG + (y-YG)*Math.sqrt(Math.max(0, 1-s*s)); }
        if(x < XF+RP){ const d = XF+RP-x; zz = z*((WD-RP)+Math.sqrt(Math.max(0, RP*RP-d*d)))/WD; }
        if(y < YG-.01) xx = Math.max(x, XLc(y));
        return [xx, yy, zz]; };
      const pos = [], idx = [], secs = xs.map(section), nC = secs[0].length;
      xs.forEach((x,i)=>secs[i].forEach(([z,y])=>pos.push(...map(x,z,y))));
      for(let i=0;i<xs.length-1;i++) for(let j=0;j<nC-1;j++){
        const xc = (xs[i]+xs[i+1])/2, zc = (secs[i][j][0]+secs[i][j+1][0])/2, yc = (secs[i][j][1]+secs[i][j+1][1])/2;
        if(Math.abs(zc) > WD-.5 && xc > VXa && xc < VXb && yc > VYa && yc < VYb) continue;   /* janelas laterais */
        if(yc > Yt(xc)-2 && xc > TXa && xc < TXb && Math.abs(zc) < TZ) continue;             /* abertura de cima */
        const a = i*nC+j, b = a+1, c = a+nC, d = c+1; idx.push(a,c,b, b,c,d); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      o.add(mesh(g, red));
      /* faixa vermelha embaixo da grade inclinada, contornando os cantos */
      const lip = new THREE.Shape(), L0 = XLc(105)+.6, xf = XF - (YG-107)*TILT - .3, r = RP, t = .35;
      lip.moveTo(L0, -WD); lip.lineTo(xf+r, -WD); lip.absarc(xf+r, -WD+r, r, -Math.PI/2, -Math.PI, true); lip.lineTo(xf, WD-r); lip.absarc(xf+r, WD-r, r, Math.PI, Math.PI/2, true); lip.lineTo(L0, WD);
      lip.lineTo(L0, WD-t); lip.lineTo(xf+r, WD-t); lip.absarc(xf+r, WD-r, r-t, Math.PI/2, Math.PI, false); lip.lineTo(xf+t, -WD+r); lip.absarc(xf+r, -WD+r, r-t, Math.PI, 1.5*Math.PI, false); lip.lineTo(L0, -WD+t); lip.closePath();
      const lp = mesh(extY(lip, YLIP-104+.2, .15), red); lp.position.y = 104; o.add(lp);
      /* aba de reforço por dentro da borda de baixo e tampa traseira (encosta na tampa do painel) */
      [1,-1].forEach(s=>o.add(box(60-L0, .4, 2.2, red, (60+L0)/2, 104.2, s*(WD-1.1))));
      P("A5", o, [0,0,0], [0,40,0]); }
    /* A16: grade perfurada de cima (na frente do tampo), acompanhando a inclinação do tampo */
    { const o = new THREE.Group(), xc = (TXa+TXb)/2, y0 = topY(xc, TZ)-.5, ang = Math.atan(4/(XR-XF));
      const fr = rrect(TXb-TXa+3, 2*TZ+3, 2.5, xc, 0); fr.holes.push(rrect(TXb-TXa-1, 2*TZ-1, 1.6, xc, 0));
      const f = mesh(extY(fr, .6, .25), blk); f.position.y = y0; o.add(f);
      const mp = mesh(extY(rrect(TXb-TXa, 2*TZ, 1.6, xc, 0), .15), M.color(0x141618,.3,.8)); mp.position.y = y0-.9; o.add(mp);
      for(let k=0;k<9;k++){ const b = rbox(1.2, .5, 2*TZ-.6, .2, blk); b.position.set(TXa+1.6+k*3.1, y0-.2, 0); b.rotation.z = -.5; o.add(b); }
      const w = new THREE.Group(); o.position.set(-xc, -y0, 0); w.add(o); w.rotation.z = ang;
      P("A16", w, [xc, y0, 0], [0,22,0]); }
    /* A17: logo Mahindra (o "M" dentro do oval) no nariz, deitado na curva */
    { const lm = canvasMat(256, 128, (c,w,h)=>{ c.clearRect(0,0,w,h); c.fillStyle = "#d9dde0"; c.beginPath(); c.ellipse(w/2,h/2,w/2-4,h/2-6,0,0,Math.PI*2); c.fill();
        c.fillStyle = "#26282a"; c.beginPath(); c.ellipse(w/2,h/2,w/2-14,h/2-16,0,0,Math.PI*2); c.fill();
        c.strokeStyle = "#d9dde0"; c.lineWidth = 12; c.lineJoin = "round"; c.beginPath(); c.moveTo(w*.3,h*.68); c.lineTo(w*.4,h*.32); c.lineTo(w*.5,h*.6); c.lineTo(w*.6,h*.32); c.lineTo(w*.7,h*.68); c.stroke(); }, {fallback:0xc0c4c7, metal:.6, rough:.3});
      const o = mesh(new THREE.PlaneGeometry(11, 5.5), lm); o.rotation.set(-Math.PI/2, 0, Math.PI/2);
      const g = new THREE.Group(); g.add(o); g.rotation.z = -Math.PI/4;
      P("A17", g, [XF+RN*(1-Math.cos(Math.PI/4))+.15, YG+RN*Math.sin(Math.PI/4)+.25, 0], [-14,8,0]); }
    /* ===== frente preta (inclinada 4° em torno da borda de cima) ===== */
    const tiltP = (ref, obj, off) => { const inner = new THREE.Group(), g = new THREE.Group(); inner.add(obj); inner.position.set(-XF, -YG, 0); g.add(inner); g.rotation.z = -4*Math.PI/180; return P(ref, g, [XF, YG, 0], off); };
    const corners = (o, y0, y1, m) => { const h = y1-y0;
      [[1,-Math.PI/2],[-1,Math.PI]].forEach(([s,t0])=>{ const c = mesh(new THREE.CylinderGeometry(RP-.3, RP-.3, h, 14, 1, true, t0, Math.PI/2), m); c.position.set(XF+RP, (y0+y1)/2, s*(WD-RP)); o.add(c); }); };
    const planU = (wd, r, xf, xl, t) => { const s = new THREE.Shape();
      s.moveTo(xl, -wd); s.lineTo(xf+r, -wd); s.absarc(xf+r, -wd+r, r, -Math.PI/2, -Math.PI, true); s.lineTo(xf, wd-r); s.absarc(xf+r, wd-r, r, Math.PI, Math.PI/2, true); s.lineTo(xl, wd);
      s.lineTo(xl, wd-t); s.lineTo(xf+r, wd-t); s.absarc(xf+r, wd-r, r-t, Math.PI/2, Math.PI, false); s.lineTo(xf+t, -wd+r); s.absarc(xf+r, -wd+r, r-t, Math.PI, 1.5*Math.PI, false); s.lineTo(xl, -wd+t); s.closePath(); return s; };
    const Y1a = 137, LY = 148.5, LZ = 17;
    /* A11: grade frontal = moldura preta de cima, com as aberturas dos dois faróis e do botão da trava */
    { const o = new THREE.Group();
      const f = poly([[WD-RP,Y1a],[-(WD-RP),Y1a],[-(WD-RP),YG],[WD-RP,YG]]);
      [LZ,-LZ].forEach(z=>f.holes.push(rrect(20.4, 13.4, 1.6, -z, LY)));
      f.holes.push(rrect(7, 5, 1, 0, LY+1));
      const fr = mesh(extX(f, .8, .12), face); fr.position.x = XF; o.add(fr);
      corners(o, Y1a, YG, face);
      const top = mesh(extY(planU(WD-.3, RP-.3, XF+.3, XL, 5), .5), face); top.position.y = YG-.5; o.add(top);
      [LZ,-LZ].forEach(z=>{ const c = rrect(22, 15, 2, -z, LY); c.holes.push(rrect(20.4, 13.4, 1.6, -z, LY)); const m = mesh(extX(c, 4), M.color(0x222427,.2,.7)); m.position.x = XF+.8; o.add(m); });
      tiltP("A11", o, [-30,8,0]); }
    /* A9 (esquerda) e A4 (direita): extensões laterais da grade, abas pretas nos cantos da frente, de cima até a faixa vermelha */
    [[1,"A9"],[-1,"A4"]].forEach(([s,ref])=>{ const o = new THREE.Group(), h = YG-YLIP;
      const c = mesh(new THREE.CylinderGeometry(RP-.3, RP-.3, Y1a-YLIP, 14, 1, true, s>0 ? -Math.PI/2 : Math.PI, Math.PI/2), face); c.position.set(XF+RP, (Y1a+YLIP)/2, s*(WD-RP)); o.add(c);
      o.add(box(XL-(XF+RP), h, .4, face, (XL+XF+RP)/2, (YG+YLIP)/2, s*(WD-.5)));
      tiltP(ref, o, [-10,0,s*24]); });
    [[1],[-1]].forEach(([s])=>P("A21", cylZ(.8, 1.4, M.rubber()), [XL-1.5, 120, s*(WD-1.6)], [-10,0,s*30]));
    /* A20: moldura inferior = friso preto em U na borda de baixo do nariz (embaixo da faixa vermelha) */
    { const xf = XF - (YG-104)*TILT - .5, xb = XLc(104)+1, m = mesh(extY(planU(WD+.3, RP+.3, xf, xb, 1.2), 1.6, .2), face); m.position.y = 102.6;
      P("A20", wrap(m), [0,0,0], [-30,-10,0]); }
    /* A29: sapata frontal de borracha (apoio do capô na frente do berço) */
    P("A29", rbox(6, 3, 10, 1, M.rubber()), [-40,102.2,0], [-30,-20,0]);
    /* A1 placa de baixo e A31 suporte do filtro de ar (por dentro, atrás da grade) */
    { const s = rrect(26, 50, 3); s.holes.push(circle(4, 0, 8));
      P("A1", mesh(extY(s, .4), st), [-26,105,0], [0,-40,0]); }
    { const o = new THREE.Group(); o.add(box(14, .4, 20, st)); o.add(box(.4, 9, 20, st, 7, 4.5, 0)); o.add(tube([[0,0,-10],[0,7,-6],[0,9,0],[0,7,6],[0,0,10]], .5, st, 30));
      P("A31", o, [-22,105.6,0], [0,-30,0]); }
    [[-9,-20],[-9,20],[9,-20],[9,20]].forEach(([dx,z],i)=>P(i<2?"A24":"A25", bolt(V(0,1,0), i<2?.5:.3, 2, zn, i<2?.9:.55), [-26+dx,104.6,z], [0,-50,0]));
    /* trinco atrás da grade, embaixo: suporte, apoio, trava, chapa, mola */
    const LX = -40, LY0 = 112;
    { const o = new THREE.Group(); o.add(box(.5, 12, 14, st)); o.add(box(7, .5, 14, st, 3.5, -6, 0));
      P("A14", o, [LX+4,LY0,0], [-6,-30,0]); }
    P("A22", wrap(box(7, .5, 6, st), box(.5, 6, 6, st, -3.5, 3, 0)), [LX+9,LY0-5.5,8], [0,-30,10]);
    { const o = new THREE.Group(); o.add(rbox(4, 6, 5, .6, M.steel())); o.add(box(.4, 9, 3, M.steel(), -2, 3, 0)); o.add(cylZ(.6, 6, zn, 0, -1, 0));
      P("A30", o, [LX+2,LY0+2,0], [-20,-10,0]); }
    P("A15", wrap(tube([[0,0,0],[0,6,0],[-2,9,0]], .45, M.steel(), 16)), [LX+3,LY0+5,4], [-20,6,6]);
    P("A13", mesh(extZ(poly([[0,0],[6,0],[6,3],[2,5],[0,5]]), .4), st), [LX+6,LY0-4,-6], [-10,-16,-10]);
    P("A32", rot(spring(.7, .12, 8, 12, zn), 0, 0, 90), [LX+12,LY0-2,4], [-12,-4,12]);
    P("A8", wrap(cylY(1.6, 2.4, M.rubber()), cylY(.5, 1.4, zn, 0, -1.9, 0)), [-18,Yb(-18)+1.2,WD-5], [0,-20,12]);
    /* A2 botão da trava: placa no meio da grade, entre os faróis, com a haste para trás até o trinco */
    { const o = new THREE.Group(), al = M.color(0xb9bec2,.6,.32);
      o.add(rbox(1.2, 4.6, 6.6, .6, al)); o.add(rbox(.8, 2.4, 4.4, .4, M.color(0x1c1d1f,.2,.5)).translateX(-.4));
      o.add(tube([[1,0,0],[6,-2,0],[10,-14,1],[8,-30,2]], .3, M.steel(), 40));
      tiltP("A2", wrap(o).translateX(XF-.3).translateY(LY+1), [-26,4,30]); }
    P("A3", wrap(cylX(1, 4, M.rubber())), [XF+6, LY+.5, 0], [-22,4,30]);
    P("A18", torus(1.2, .4, M.rubber(), "x"), [XF+3.6, LY+.8, 0], [-26,4,30]);
    P("A10", wrap(tube([[0,0,0],[0,2.4,0],[.4,2.8,0],[.8,2.4,0],[.8,.6,0]], .1, zn, 20)), [LX+10,LY0-1,2], [-10,-20,10]);
    P("A23", wrap(rbox(6, 2, 3, .8, M.black()), cylX(.5, 3, zn, 3.5)), [-38,108,-14], [-30,-10,-12]);
    /* fixadores da frente (friso e grade) */
    [[-24],[-8],[8],[24]].forEach(([z],i)=>{
      P(i%2 ? "A27" : "A26", bolt(V(1,0,0), .3, i%2?2:3, zn, .55), [XF-(YG-112)*TILT-.6,112,z], [-50,-14,0]);
      P("A28", washer(V(1,0,0), .8, .28, .1, zn), [XF-(YG-112)*TILT+.4,112,z], [-46,-14,0]); });
    [[-20,1],[20,1],[-20,-1],[20,-1]].forEach(([dz,s])=>{
      P("A19", mesh(extX(poly([[-1,-1],[1,-1],[0,1]]), .3), M.black()), [XF+1.5, s>0?YG-1.5:Y1a+1, dz], [-24,s*10,0]); });
    [[-1],[1]].forEach(([s])=>{ P("A12", nut(V(0,1,0), .4, .8, zn), [LX+10,LY0-6.5,s*6], [-6,-36,0]);
      P("A7", nut(V(0,1,0), .3, .5, zn), [LX+4,LY0-6.5,s*4], [-6,-34,0]); P("A6", washer(V(0,1,0), .75, .33, .15, zn), [LX+4,LY0-6,s*4], [-6,-32,0]); });
  }});
