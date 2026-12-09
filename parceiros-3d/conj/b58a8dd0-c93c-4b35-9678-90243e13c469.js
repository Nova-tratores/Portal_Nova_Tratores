/* Sub-conjunto Árvore Principal (eixo de marchas de acionamento) — 6075 P1 (6075G44) */
REG({ id:"b58a8dd0-c93c-4b35-9678-90243e13c469", modelo:"P1",
  onde:"Dentro da caixa de marchas, no meio do trator: eixo de acionamento das marchas, paralelo ao comprimento do trator, com as engrenagens da 2ª à 5ª, a reversão frente/ré e os sincronizadores.",
  cam:[-.75,.55,1.05],
  fonte:"Desenho 6075G44 do catálogo P1 (a carcaça do desenho não é peça desta figura). Lista do subconjunto, espaçador graduado e observações de montagem: Manual de Serviço Linha 6000, p. 206-211 (sem torques; a tabela da p. 175 está sem valores). A numeração do desenho do catálogo não bate com a do manual, e o desenho tem números soltos (4, 7, 9, 13, 19, 25); por isso a posição de várias engrenagens, buchas e espaçadores no eixo é aproximada (conferir).",
  numDesenho:{"A15":"17","A23":"23","A2":"2","A13":"8","A4":"6","A5":"4","A21":"26"},
  steps:[
    {t:"Eixo", d:"Comece pelo eixo de acionamento z=13 (A15).", refs:["A15"]},
    {t:"Frente do eixo", d:"Rolamento 45x100x25 (A16), espaçador (A8) e engrenagem de entrada z=31 (A24).", refs:["A16","A8","A24"]},
    {t:"Sincronizador 4ª/5ª", d:"Anel do corpo da 5ª (A26), anéis sincronizadores (A5), cubo (A21) com chavetas (A4), molas (A13) e luva z=36 (A14). O grampo em C deve segurar os <em>três</em> apoios (p. 206).", refs:["A26","A5","A21","A4","A13","A14"]},
    {t:"Engrenagens 4ª, 3ª e 2ª", d:"Bucha da 4ª (A12) com rolamento de agulhas (A1) e engrenagem da 4ª z=35 (A3); engrenagens da 3ª z=31 (A20) e da 2ª z=26 (A22). A engrenagem deve girar livre na bucha (p. 209).", refs:["A12","A1","A3","A20","A22"]},
    {t:"Frente/ré", d:"Subconjunto sincronizador (A23), bucha frente/ré (A7) e engrenagem acionada frente/reverso (A11).", refs:["A23","A7","A11"]},
    {t:"Traseira e trava", d:"Rolamento 40x90x23 (A9), espaçador (A19), anel trava 35 (A18) bem assentado na ranhura e porca (A25) com veda-rosca, crimpada (p. 209). Não use graxa na montagem.", refs:["A9","A19","A18","A25"]},
    {t:"Espaçador graduado", d:"Meça a folga entre o espaçador graduado e o cubo do sincronizador: <em>0,10 a 0,30 mm</em>. Folga maior, espaçador mais grosso; menor, mais fino (p. 210-211).", refs:["A21"]},
    {t:"Piloto traseiro", d:"Espaçador 30x40x3 (A17), rolamento de agulhas 30x40x30 (A2), espaçador 30x39x13,65 (A6) e anel V (A10). Confira o giro livre do rolamento de agulhas (p. 209).", refs:["A17","A2","A6","A10"]}],
  build(P){
    /* ---- formas auxiliares (eixo X, centradas na origem) ---- */
    const T = THREE, PI = Math.PI, DS = T.DoubleSide;
    const latheX = (pts, m, seg=40) => { const g = new T.LatheGeometry(pts.map(([r,x])=>new T.Vector2(Math.max(r,.001),x)), seg); g.rotateZ(-PI/2); m.side = DS; return mesh(g, m); };
    const ringX = (ro, ri, w, m, c) => { c = c ?? Math.min(.08, w/4, (ro-ri)/4); const h = w/2;
      return latheX([[ri+c,-h],[ro-c,-h],[ro,-h+c],[ro,h-c],[ro-c,h],[ri+c,h],[ri,h-c],[ri,-h+c],[ri+c,-h]], m); };
    const gearX = (rr, rt, n, w, bore, m, bev=.06) => { const g = mesh(extX(gearShape(rr, rt, n, bore), Math.max(.05,w-2*bev), bev), m); g.position.x = -w/2+bev; return wrap(g); };
    /* engrenagem com cubo e alma rebaixada */
    const gearHubX = (rr, rt, n, w, bore, hubR, hubW, m) => { const o = gearX(rr, rt, n, w, rr*.82, m); o.add(ringX(rr*.86, bore, w*.55, m)); o.add(ringX(hubR, bore, hubW, m)); return o; };
    const splX = (r, len, n, m) => { const g = mesh(extX(gearShape(r*.9, r, n), len), m); g.position.x = -len/2; return wrap(g); };
    const bearingX = (ro, ri, w, ms, md) => { const d = (ro-ri)*.3, o = new T.Group();
      o.add(ringX(ro, ro-d, w, ms)); o.add(ringX(ri+d, ri, w, ms)); o.add(ringX(ro-d+.01, ri+d-.01, w*.72, md || M.dark())); return o; };
    const taperX = (ro, ri, w, ms, md, flip) => { const o = new T.Group(), d = (ro-ri), s = flip ? -1 : 1;
      o.add(latheX([[ro-d*.32, -w/2],[ro, -w/2],[ro, w/2],[ro-d*.22, w/2],[ro-d*.32,-w/2]].map(([r,x])=>[r,x*s]), ms));
      o.add(latheX([[ri, -w/2],[ri+d*.42, -w/2],[ri+d*.3, w/2],[ri, w/2],[ri,-w/2]].map(([r,x])=>[r,x*s]), ms.clone()));
      o.add(latheX([[ri+d*.4, -w*.4],[ro-d*.3, -w*.4],[ro-d*.22, w*.38],[ri+d*.32, w*.38],[ri+d*.4,-w*.4]].map(([r,x])=>[r,x*s]), md || M.bronze()));
      return o; };
    const needleX = (ro, ri, w, ms, n) => { const o = new T.Group(); n = n || Math.min(28, Math.max(10, Math.round(ro*7)));
      o.add(ringX(ro, ro-(ro-ri)*.35, w*.16, ms, .02).translateX(-w*.42)); o.add(ringX(ro, ro-(ro-ri)*.35, w*.16, ms, .02).translateX(w*.42));
      const rn = (ro-ri)*.42, rc = (ro+ri)/2, g = new T.CylinderGeometry(rn, rn, w*.7, 8).rotateZ(-PI/2), im = new T.InstancedMesh(g, M.steel(), n), q = new T.Object3D();
      for(let i=0;i<n;i++){ const a = i/n*PI*2; q.position.set(0, Math.cos(a)*rc, Math.sin(a)*rc); q.updateMatrix(); im.setMatrixAt(i, q.matrix); }
      o.add(im); o.add(ringX(rc-rn*.6, ri, w*.8, M.dark(), .02)); return o; };
    const clipX = (r, t, w, m, gap=.35) => { const s = new T.Shape(); s.absarc(0,0,r+t,gap,2*PI-gap,false); s.absarc(0,0,r,2*PI-gap,gap,true); s.closePath();
      const g = mesh(extX(s, w), m); g.position.x = -w/2; const o = wrap(g);
      [gap, -gap].forEach(a=>{ const e = mesh(extX(disc(t*.95, t*.4), w), m); e.position.set(-w/2, Math.sin(a)*(r+t*.4), -Math.cos(a)*(r+t*.4)); o.add(e); }); return o; };
    /* anel com dentes internos (coroa / luva) */
    const ringGearX = (ro, rTip, rRoot, n, w, m) => { const s = new T.Shape(); s.absarc(0,0,ro,0,PI*2,false); const h = new T.Path();
      for(let i=0;i<n;i++){ const a = i/n*PI*2, d = PI*2/n; [[rRoot,a],[rTip,a+d*.2],[rTip,a+d*.5],[rRoot,a+d*.7]].forEach(([r,t],j)=>{ const x = Math.cos(t)*r, y = Math.sin(t)*r; (i===0&&j===0) ? h.moveTo(x,y) : h.lineTo(x,y); }); }
      h.closePath(); s.holes.push(h); const g = mesh(extX(s, w), m); g.position.x = -w/2; return wrap(g); };
    /* porca castelo/ranhurada no eixo X */
    const slotNutX = (ro, ri, w, n, m) => { const s = new T.Shape(); for(let i=0;i<n;i++){ const a0 = i/n*PI*2, a1 = a0 + PI*2/n*.75, a2 = a0 + PI*2/n;
        const p = (r,a)=>[Math.cos(a)*r, Math.sin(a)*r]; if(i===0) s.moveTo(...p(ro,a0)); s.absarc(0,0,ro,a0,a1,false); s.lineTo(...p(ro*.9,a1)); s.absarc(0,0,ro*.9,a1,a2,false); s.lineTo(...p(ro,a2)); }
      s.holes.push(circle(0,0,ri)); const g = mesh(extX(s, w, .03), m); g.position.x = -w/2; return wrap(g); };
    const dpaint = () => M.color(0x30343a, .3, .5);

    const st = () => M.steel();
    const ex = x => [x*0.9, 0, 0];
    /* eixo com pinhão integrado */
    { const o = new THREE.Group();
      o.add(latheX([[0,-23.5],[2.0,-23.5],[2.15,-23.3],[2.15,-18.8],[2.25,-18.8],[2.25,-16],[2.4,-16],[2.4,0],[2.0,0],[2.0,15],[1.75,15],[1.75,16.2],[1.5,16.2],[1.5,22],[1.35,22.2],[0,22.2]], st()));
      o.add(splX(2.3, 4, 20, st()).translateX(-21.5));
      o.add(splX(2.55, 7, 22, st()).translateX(-12));
      o.add(gearX(2.75, 3.25, 13, 3.0, 0, st()).translateX(1.8));
      P("A15", o, [0,0,0], [0,-10,0]); }
    P("A24", gearHubX(4.85, 5.4, 31, 3.0, 2.3, 3.2, 3.6, st()), [-21.5,0,0], ex(-21.5));
    P("A8", ringX(2.9, 2.25, .8, M.zinc()), [-19.4,0,0], ex(-19.4));
    P("A16", bearingX(5.0, 2.25, 2.5, st()), [-17.5,0,0], ex(-17.5));
    P("A26", gearX(4.55, 4.9, 36, .8, 3.0, st()), [-15.3,0,0], ex(-15.3));
    /* sincronizador 4ª/5ª */
    const syncRing = () => { const o = new THREE.Group(); o.add(latheX([[3.0,-.4],[3.6,-.4],[3.9,.4],[3.3,.4],[3.0,-.4]], M.brass())); o.add(gearX(4.1, 4.45, 36, .3, 3.9, M.brass()).translateX(-.25)); return o; };
    P("A5", syncRing(), [-14.4,0,0], [-14.4*0.9-1,4,0]);
    P("A21", gearX(4.3, 4.6, 36, 2.4, 2.55, st()), [-12.5,0,0], [-11.2,7,0]);
    for(let i=0;i<3;i++){ const a = i/3*PI*2+.5; P("A4", box(2.2, .5, .7, st()), [-12.5, Math.cos(a)*4.45, Math.sin(a)*4.45], [-11.2, 10+Math.cos(a)*2.5, Math.sin(a)*2.5]); }
    [-13.6,-11.4].forEach(x=>P("A13", rot(clipX(3.9, .12, .12, M.steel(), .9), 0,0,0), [x,0,0], [x*0.9, 13, 0]));
    P("A14", latheX([[4.65,-1.3],[5.6,-1.3],[5.6,-.5],[5.1,-.4],[5.1,.4],[5.6,.5],[5.6,1.3],[4.65,1.3],[4.65,-1.3]], st()), [-12.5,0,0], [-11.2,16,0]);
    P("A5", syncRing(), [-10.6,0,0], [-10.6*0.9+1,4,0]);
    /* 4ª marcha na bucha com agulhas */
    P("A12", ringX(2.75, 2.4, 3.0, st()), [-8,0,0], [-7.2,-6,0]);
    P("A1", needleX(3.15, 2.75, 3.0, st()), [-8,0,0], [-7.2,-3.5,0]);
    { const o = gearHubX(5.6, 6.1, 35, 3.0, 3.15, 4.0, 3.0, st()); o.add(gearX(4.3, 4.6, 36, .8, 3.3, st()).translateX(-1.9)); P("A3", o, [-8,0,0], ex(-8)); }
    P("A20", gearHubX(4.9, 5.4, 31, 2.8, 2.4, 3.3, 2.8, st()), [-4.6,0,0], ex(-4.6));
    P("A22", gearHubX(4.1, 4.6, 26, 2.8, 2.4, 3.2, 2.8, st()), [-1.4,0,0], ex(-1.4));
    /* sincronizador frente/ré (subconjunto) */
    { const o = new THREE.Group(); o.add(gearX(4.6, 4.9, 30, 2.4, 2.0, st()));
      o.add(latheX([[4.95,-1.4],[5.8,-1.4],[5.8,-.5],[5.3,-.4],[5.3,.4],[5.8,.5],[5.8,1.4],[4.95,1.4],[4.95,-1.4]], st()));
      [-1.75,1.75].forEach(x=>{ const r = syncRing(); r.position.x = x; if(x>0) r.rotation.y = PI; o.add(r); });
      P("A23", o, [6,0,0], ex(6)); }
    P("A7", ringX(2.6, 2.0, 2.8, st()), [10,0,0], [9,-5,0]);
    P("A11", gearHubX(5.1, 5.6, 33, 2.8, 2.6, 3.6, 2.8, st()), [10,0,0], ex(10));
    P("A9", bearingX(4.5, 2.0, 2.3, st()), [12.8,0,0], ex(12.8));
    P("A19", ringX(2.6, 2.0, .5, M.zinc()), [14.3,0,0], ex(14.3));
    P("A18", clipX(1.75, .28, .25, M.dark()), [14.8,0,0], ex(14.8));
    P("A25", slotNutX(2.7, 1.75, 1.2, 6, st()), [15.6,0,0], ex(15.6));
    P("A17", ringX(2.0, 1.5, .3, M.zinc()), [16.6,0,0], ex(16.6));
    P("A2", needleX(2.0, 1.5, 3.0, st()), [18.3,0,0], ex(18.3));
    P("A6", ringX(1.95, 1.5, 1.37, M.zinc()), [20.6,0,0], ex(20.6));
    P("A10", latheX([[1.5,-.3],[1.9,-.3],[2.2,.3],[1.9,.3],[1.5,-.3]], M.rubber()), [21.6,0,0], ex(21.6));
  }});
