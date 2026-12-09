/* Conjunto Transmissão Principal (carcaças) — 6075 P1 (6075G57) */
REG({ id:"c7c9f79d-0a7e-4d5f-b5da-ffd8218fb5be", modelo:"P1",
  onde:"É o \"corpo\" do trator entre o motor e as rodas traseiras: carcaça da embreagem presa no motor, caixa de marchas no meio, compartimento traseiro com as duas trombetas do eixo traseiro e a carcaça da TDP atrás.",
  cam:[-.75,.55,1.0],
  fonte:"Desenho 6075G57 do catálogo P1. Tabelas de torque das carcaças e tampas: Manual de Serviço Linha 6000, p. 175-176 (o manual lista os parafusos — M12x45, M12x35, M8x16, M10x20, bujão magnético, respiro — mas sem os valores de torque). Selante 515 nas faces das carcaças: p. 177. Separação da caixa de marchas (8 parafusos e 4 porcas): p. 213. RAC com cavilhas: p. 263. Remoção da TDP: p. 293. Medidas gerais pela ficha técnica (entre eixos 2220 mm, bitola traseira mínima 1530 mm) e pelo desenho; formas das carcaças simplificadas. A posição de várias tampas, juntas, parafusos, pinos e alojamentos pequenos é aproximada (o desenho não deixa claro onde cada um vai). O código da \"porta planetárias eixo traseiro MSTAR\" (A10) é a carcaça da trombeta (item 5), montada dos dois lados.",
  numDesenho:{"A8":"1","A1":"2","A2":"3","A16":"4","A10":"5","A3":"6","A4":"7","A7":"12","A29":"25"},
  semModelo:{"A9":"Loctite 515 é o selante líquido das faces das carcaças (p. 177), não é uma peça com forma própria."},
  steps:[
    {t:"Carcaça da embreagem", d:"Carcaça da embreagem (A8) com o eixo de retorno da mola (A19), tampa de inspeção (A11) com junta (A12) e parafusos M10x20 (A21), tampa lateral (A27) com junta (A15) e parafusos M8x16 (A20).", refs:["A8","A19","A11","A12","A21","A27","A15","A20"]},
    {t:"Caixa de marchas", d:"Selante 515 na face (p. 177), pinos guia (A29) e caixa de marchas (A1) presa com parafusos M12x35 (A13). Conjunto seletor (A3) em cima e respiro (A17).", refs:["A29","A1","A13","A3","A17"]},
    {t:"Compartimento traseiro", d:"Compartimento traseiro (A2) na caixa: parafusos M12x45 (A18), prisioneiros (A23) e porcas flangeadas M12 (A28) — 8 parafusos e 4 porcas na separação (p. 213). Alojamento da alavanca (A5), alojamentos dos pinos (A22, A24).", refs:["A2","A18","A23","A28","A5","A22","A24"]},
    {t:"Tampa da caixa de descida", d:"Tampa da caixa de descida (A4) embaixo, com parafusos M10 (A14).", refs:["A4","A14"]},
    {t:"Trombetas e coroas", d:"Coroa (engrenagem interna, A7) e transporte do eixo (A10) de cada lado, com parafusos flangeados M12 (A25). Use cavilhas nos furos de cima para não deixar a coroa cair (p. 263).", refs:["A7","A10","A25"]},
    {t:"TDP e dreno", d:"Carcaça da TDP de 3 velocidades (A16) atrás (p. 293). Bujão de dreno magnético (A6) com arruela Dowty M12 (A26).", refs:["A16","A6","A26"]}],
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

    const zr = o => { const g = wrap(o); g.rotation.y = -PI/2; return g; };
    /* carcaça da embreagem */
    { const o = new THREE.Group();
      o.add(latheX([[27.5,-94],[29.5,-94],[28.8,-88],[25,-76],[21,-64],[19.5,-57],[18.3,-57],[19.8,-64],[23.8,-76],[27.6,-88],[27.5,-94]], dpaint()));
      o.add(latheX([[26.5,-95.4],[31,-95.4],[31.2,-94.8],[31.2,-93.4],[29.6,-92.6],[26.5,-92.6],[26.5,-95.4]], dpaint()));
      for(let i=0;i<12;i++){ const a = i/12*PI*2; o.add(cylX(.9, .3, M.dark(), -95.5, Math.cos(a)*29.6, Math.sin(a)*29.6)); }
      const gf = rbox(2.4, 40, 36, 3, dpaint()); gf.position.set(-56.6, -2, 0); o.add(gf);
      const db = rbox(18, 10, 18, 3, dpaint()); db.position.set(-73, -24, 0); o.add(db);
      const lb = rbox(16, 12, 3, 1.5, dpaint()); lb.position.set(-66, 2, -21.4); o.add(lb);
      const ib = rbox(12, 10, 3, 1.5, dpaint()); ib.position.set(-76, 2, 23.4); o.add(ib);
      P("A8", o, [0,0,0], [-40,0,0]); }
    P("A19", cylZ(1.2, 52, M.steel()), [-68, 8, 0], [-108, 8, 0]);
    /* tampas da carcaça da embreagem */
    P("A12", wrap(rbox(10.4, 8.4, .15, .8, M.gasket())), [-76, 2, 25.0], [-116, 2, 34]);
    P("A11", wrap(rbox(10.4, 8.4, .6, .8, M.cast())), [-76, 2, 25.4], [-116, 2, 38]);
    [[-4.2,3.2],[4.2,3.2],[-4.2,-3.2],[4.2,-3.2]].forEach(([dx,dy])=>P("A21", bolt(V(0,0,-1), .5, 2.0, M.zinc(), .85), [-76+dx, 2+dy, 25.9], [-116+dx, 2+dy, 44]));
    P("A15", wrap(rbox(14.4, 10.4, .15, 1, M.gasket())), [-66, 2, -23.0], [-106, 2, -32]);
    P("A27", wrap(rbox(14.4, 10.4, .7, 1, M.cast())), [-66, 2, -23.45], [-106, 2, -36]);
    [[-6,4],[0,4],[6,4],[-6,-4],[0,-4],[6,-4]].forEach(([dx,dy])=>P("A20", bolt(V(0,0,1), .4, 1.6, M.zinc(), .7), [-66+dx, 2+dy, -23.9], [-106+dx, 2+dy, -42]));
    P("A4", wrap(rbox(18, .9, 16, 1, M.cast())), [-73, -29.4, 0], [-113, -40, 0]);
    [[-7.5,6.5],[7.5,6.5],[-7.5,-6.5],[7.5,-6.5]].forEach(([dx,dz])=>P("A14", bolt(V(0,1,0), .5, 2.5, M.zinc(), .85), [-73+dx, -29.9, dz], [-113+dx, -46, dz]));
    /* caixa de marchas */
    { const o = new THREE.Group();
      const b = rbox(38, 38, 33, 4, dpaint()); b.position.set(-35.5, -2, 0); o.add(b);
      [-54.8, -16.2].forEach(x=>{ const f = rbox(2, 41, 36.5, 3, dpaint()); f.position.set(x, -2, 0); o.add(f); });
      const tf = rbox(30, 1.6, 26, 2, dpaint()); tf.position.set(-35.5, 17.6, 0); o.add(tf);
      for(let i=0;i<3;i++){ const r = rbox(2, 34, 1.6, .6, dpaint()); r.position.set(-46+i*10, -2, 16.9); o.add(r); const r2 = r.clone(); r2.position.z = -16.9; o.add(r2); }
      P("A1", o, [0,0,0], [0,0,0]); }
    [[-14,14],[14,14],[-16,0],[16,0],[-14,-16],[14,-16],[0,18],[0,-20]].forEach(([z,y])=>P("A13", bolt(V(-1,0,0), .6, 3.5, M.zinc(), 1.0), [-53.6, y-2, z], [-30, y-2, z*1.1]));
    [[-12,12],[12,-14]].forEach(([z,y])=>P("A29", cylX(.8, 3, M.steel()), [-57, y-2, z], [-66, y-2, z]));
    P("A17", wrap(cylY(.8, 2.5, M.steel(), 0, 1.25, 0), cylY(1.4, .8, M.plastic(), 0, 2.8, 0)), [-25, 18.4, -8], [-25, 34, -8]);
    /* conjunto seletor de velocidades em cima da caixa */
    { const o = new THREE.Group(); const b = rbox(14, 7, 11, 2, M.cast()); b.position.y = 3.5; o.add(b); o.add(cylY(3.2, 5, M.cast(), 0, 9, 0)); o.add(tube([[0,9,0],[0,18,0],[3,26,0]], .8, M.black(), 20));
      P("A3", o, [-42, 18.4, 6], [-42, 44, 6]); }
    /* compartimento traseiro */
    { const o = new THREE.Group();
      const b = rbox(43, 50, 46, 5, dpaint()); b.position.set(7, -4, 0); o.add(b);
      o.add(cylZ(18.5, 51, dpaint(), 8, 0, 0));
      const tf = rbox(32, 1.6, 30, 2, dpaint()); tf.position.set(8, 21.6, 0); o.add(tf);
      const ff = rbox(2, 41, 36.5, 3, dpaint()); ff.position.set(-14.6, -2, 0); o.add(ff);
      P("A2", o, [0,0,0], [32,0,0]); }
    [[-14,14],[14,14],[-16,0],[16,0],[-14,-16],[14,-16],[0,18],[0,-21]].forEach(([z,y])=>P("A18", bolt(V(-1,0,0), .6, 4.5, M.zinc(), 1.0), [-13.4, y-2, z], [12, y-2, z*1.1]));
    [-8,8].forEach(z=>{ P("A23", cylX(.6, 5, M.zinc()), [-15.2, -22, z], [6, -30, z]); P("A28", nut(V(1,0,0), .6, 1.0, M.zinc()), [-17.0, -22, z], [2, -30, z]); });
    { const o = new THREE.Group(); const b = rbox(10, 7, 9, 2, M.cast()); b.position.y = 3.5; o.add(b); o.add(cylY(2.6, 5, M.cast(), 0, 8.5, 0));
      P("A5", o, [2, 22.4, -10], [34, 40, -10]); }
    P("A24", cylZ(1.6, 3, M.cast()), [20, 13, -24.4], [52, 13, -34]);
    P("A22", cylZ(1.4, 3, M.cast()), [25, 13, -24.4], [57, 13, -34]);
    P("A26", washer(V(0,1,0), 1.4, .62, .25, M.rubber()), [12, -29.2, 0], [44, -36, 0]);
    P("A6", wrap(hexY(1.3, 1.0, M.zinc()), cylY(.6, 1.6, M.zinc(), 0, .9, 0)), [12, -29.9, 0], [44, -40, 0]);
    /* trombetas do eixo traseiro e coroas, dos dois lados */
    const trumpet = () => { const o = new THREE.Group();
      o.add(zr(latheX([[16,0],[18,0],[18,1.6],[17,2.2],[13,8],[10.2,13],[9.4,17],[9.2,34],[12.6,34.4],[12.6,36.4],[7.6,36.4],[7.6,17],[8.6,13],[12,8],[16,1.6],[16,0]], dpaint())));
      for(let i=0;i<4;i++){ const a = PI/4+i*PI/2, r = rbox(2.8, 2.8, 22, .9, dpaint()); r.position.set(Math.cos(a)*8.6, Math.sin(a)*8.6, 24); r.rotation.z = a; o.add(r); }
      return o; };
    [1,-1].forEach(s=>{
      P("A7", zr(ringGearX(17.6, 14.0, 14.5, 62, 4.0, M.steel())), [8, 0, s*27.5], [8, 0, s*44]);
      const t = trumpet(); if(s<0) t.rotation.y = PI;
      P("A10", t, [8, 0, s*29.5], [8, 0, s*62]);
      for(let i=0;i<6;i++){ const a = i/6*PI*2+.26; P("A25", bolt(V(0,0,-s), .6, 7.5, M.zinc(), 1.0), [8+Math.cos(a)*16.9, Math.sin(a)*16.9, s*31.4], [8+Math.cos(a)*16.9, Math.sin(a)*16.9, s*80]); } });
    /* carcaça da TDP (simplificada) */
    { const o = new THREE.Group();
      const fl = rbox(1.6, 34, 32, 2.5, dpaint()); fl.position.set(.8, 0, 0); o.add(fl);
      const b = rbox(12, 28, 26, 5, dpaint()); b.position.set(7, .5, 0); o.add(b);
      o.add(latheX([[0,12],[6.2,12],[6.2,17],[5.2,18],[0,18]], dpaint()).translateY(-8));
      o.add(cylX(1.75, 12, M.steel(), 22, -8, 0));
      P("A16", o, [28.6, -2, 0], [76, -2, 0]); }
  }});
