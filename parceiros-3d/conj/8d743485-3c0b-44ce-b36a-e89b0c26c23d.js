/* Sistema de Troca de Marchas — 6075 P1 (6075G53) */
REG({ id:"8d743485-3c0b-44ce-b36a-e89b0c26c23d", modelo:"P1",
  onde:"Em cima da caixa de marchas, embaixo da plataforma do operador: carcaça do câmbio por onde passa a alavanca de marchas, com a placa guia por baixo.",
  cam:[-.8,.5,1.0],
  fonte:"Desenho 6075G53 do catálogo P1. O catálogo só lista a carcaça do câmbio (item 23), a placa guia (item 17) e o parafuso M8x12 (item 13); os demais itens do desenho (alavanca, coifa, eixo, cames, tampa) não são peças desta lista. Lista do conjunto de troca de marchas (mesma numeração do desenho): Manual de Serviço Linha 6000, p. 197-198; desmontagem: p. 199-201. Sem torques no manual (tabela da p. 175 sem valores). O parafuso M8x12 vai 4 vezes, na placa da carcaça (item 12, p. 198).",
  numDesenho:{"A2":"23","A3":"17","A1":"13"},
  steps:[
    {t:"Carcaça", d:"Monte a carcaça do câmbio (A2) sobre a caixa de marchas, com o eixo transversal e o came interno no lugar (p. 197-198).", refs:["A2"]},
    {t:"Placa guia", d:"Coloque a placa guia do câmbio (A3) embaixo da carcaça, nos pinos de localização (p. 198).", refs:["A3"]},
    {t:"Placa lateral", d:"Feche a placa da carcaça com os 4 parafusos M8x12 (A1) (p. 198-199).", refs:["A1"]},
    {t:"Alavanca", d:"Por fim, alavanca, mola, coifa e manopla (itens do desenho que não são desta lista). Para desmontar, siga a ordem inversa: placa da base com 4 parafusos, tampa, grampo da coifa, mola e anel trava (p. 199-200).", refs:["A2"]}],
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

    /* carcaça do câmbio */
    { const o = new THREE.Group(), m = M.cast();
      const base = rbox(17, 2.2, 13, .6, m); base.position.y = -1; o.add(base);
      o.add(latheX([[2.6,0],[4.6,0],[4.2,6],[3.9,9.5],[3.2,9.5],[2.6,9.5],[2.6,0]], M.cast()).rotateZ(PI/2));
      o.children[1].rotation.set(0,0,PI/2); o.children[1].position.set(0,0,0);
      const side = rbox(10, 7, 3, .6, M.cast()); side.position.set(1, 2.4, -5.6); o.add(side);
      o.add(cylZ(1.9, 4.4, M.cast(), -5.5, 2.4, -5.0));
      [[-7,5],[7,5],[-7,-5],[7,-5]].forEach(([x,z])=>o.add(cylY(.6, .3, M.dark(), x, .15, z)));
      o.add(cylY(.5, 1.2, M.zinc(), 2.4, 9.8, 2.2));
      P("A2", o, [0,0,0], [0,10,0]); }
    /* placa guia do câmbio (grade em H) */
    { const s = rrect(10, 7, 1); const g = poly([[-3.4,-.4],[3.4,-.4],[3.4,.4],[-3.4,.4]]);
      const h = new THREE.Path(); [[-3.6,-.35],[-2.8,-.35],[-2.8,-2.6],[-2.0,-2.6],[-2.0,-.35],[2.0,-.35],[2.0,-2.6],[2.8,-2.6],[2.8,-.35],[3.6,-.35],[3.6,.35],[2.8,.35],[2.8,2.6],[2.0,2.6],[2.0,.35],[-2.0,.35],[-2.0,2.6],[-2.8,2.6],[-2.8,.35],[-3.6,.35]].forEach(([a,b],i)=> i ? h.lineTo(a,b) : h.moveTo(a,b)); h.closePath();
      s.holes.push(h); s.holes.push(circle(-4.2,-2.6,.4)); s.holes.push(circle(4.2,2.6,.4));
      const m = mesh(extY(s, .45, .05), M.steel());
      P("A3", wrap(m), [0,-2.7,0], [0,-8,0]); }
    /* parafusos M8x12 da placa lateral */
    [[-2.5,4.5],[4.5,4.5],[-2.5,.3],[4.5,.3]].forEach(([x,y])=>P("A1", bolt(V(0,0,1), .4, 1.2, M.zinc(), .65), [x, y, -7.4], [x, y, -16]));
  }});
