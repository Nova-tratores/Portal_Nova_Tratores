/* Subconjunto super redutor — 6075 P1 (6075G103) */
REG({ id:"529918d1-f2bf-4858-b686-0880ee0c64bb", modelo:"P1",
  onde:"Dentro do compartimento traseiro da transmissão (opcional super-redutor): eixo intermediário paralelo ao comprimento do trator, ao lado do eixo estriado.",
  cam:[-.7,.5,1.1],
  fonte:"Desenho 6075G103 do catálogo P1 (imagem pequena). O manual de serviço não cobre o super-redutor: sem torques; a ordem segue o desenho. Posição dos dois rolamentos (A2 e A3) e qual dos anéis finos (itens 2 e 6) é o anel trava ou o espaçador: por suposição, conferir.",
  numDesenho:{"A1":"1","A4":"4","A5":"5"},
  steps:[
    {t:"Eixo", d:"Coloque o eixo intermediário do super-redutor (A5).", refs:["A5"]},
    {t:"Engrenagem grande", d:"Engrenagem acionada T42 (A4) nas estrias do eixo.", refs:["A4"]},
    {t:"Engrenagem pequena", d:"Engrenagem de acionamento z=20 (A1) encostada na grande.", refs:["A1"]},
    {t:"Espaçador e trava", d:"Espaçador 50x60x4 (A7) e anel trava externo 50x3 (A6) na ranhura.", refs:["A7","A6"]},
    {t:"Rolamentos", d:"Rolamento 6208 40x80x18 (A3) de um lado e rolamento de esferas (A2) do outro. Garanta a rotação livre (instrução geral, p. 177).", refs:["A3","A2"]}],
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

    { const o = new THREE.Group(), m = M.steel();
      o.add(latheX([[0,-17],[1.85,-17],[2.0,-16.8],[2.0,-12.6],[2.5,-12.6],[2.5,13.6],[2.0,13.6],[2.0,17.8],[1.85,18],[0,18]], m));
      o.add(splX(2.75, 9, 22, M.steel()).translateX(-6));
      o.add(ringX(2.6, 2.3, .3, M.dark()).translateX(4));
      P("A5", o, [0,0,0], [0,-8,0]); }
    P("A3", bearingX(4.0, 2.0, 1.8, M.steel()), [-15,0,0], [-14,0,0]);
    P("A6", clipX(2.5, .3, .3, M.dark()), [-13.4,0,0], [-10,0,0]);
    P("A7", ringX(3.0, 2.5, .4, M.zinc()), [-12.9,0,0], [-7.5,0,0]);
    P("A1", gearHubX(3.25, 3.8, 20, 3.4, 2.75, 3.2, 3.4, M.steel()), [-10.9,0,0], [-5,0,0]);
    P("A4", gearHubX(7.1, 7.65, 42, 3.0, 2.75, 4.0, 4.2, M.steel()), [-7.2,0,0], [-1.5,0,0]);
    P("A2", bearingX(4.0, 2.0, 1.8, M.steel()), [16.5,0,0], [9,0,0]);
  }});
