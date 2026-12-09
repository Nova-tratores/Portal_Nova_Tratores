/* Eixo de Grupos — 6075 P1 (6075G51) */
REG({ id:"3d70ba20-18d3-47fe-b87f-23f408e2dadc", modelo:"P1",
  onde:"Dentro da transmissão, entre a caixa de marchas e o compartimento traseiro: ponta do eixo de extensão de alcance (eixo de grupos), paralelo ao comprimento do trator.",
  cam:[-.9,.5,1.1],
  fonte:"Desenho 6075G51 do catálogo P1. O catálogo só tem 3 peças desta figura (porca de bloqueio e dois espaçadores calibrados); engrenagens, rolamentos e eixos do desenho não são peças desta lista e não foram modelados. Espaçadores graduados do eixo de extensão (3,0 a 6,0 mm) e fórmula: Manual de Serviço Linha 6000, p. 228, 231-232, 236-237. Porca de crimpagem: p. 177 (itens 10 e 11). O manual não traz torque desta porca (a tabela da p. 175 está sem valores).",
  numDesenho:{"A1":"1","A2":"9","A3":"9"},
  steps:[
    {t:"Medir A e B", d:"Com o rolamento cônico dianteiro e um espaçador qualquer, meça a distância A. Com um calibrador de 1,50 mm entre o cubo e o anel do sincronizador da 5ª, meça a folga B (p. 235-236).", refs:[]},
    {t:"Escolher o espaçador", d:"Espaçador = <em>B − A + 22,6 mm</em>; use o tamanho <em>0,2 mm menor</em> que o resultado (p. 236-237). Os tamanhos vão de 3,0 a 6,0 mm, por exemplo o de 3,2 mm (A3) ou o de 6,0 mm (A2). Usa-se só um.", refs:["A3","A2"]},
    {t:"Porca de bloqueio", d:"Monte a porca de bloqueio (A1) com veda-rosca e crimpe. Nunca reutilize a porca: troque sempre (p. 177).", refs:["A1"]}],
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

    const st = M.steel();
    /* porca de bloqueio do eixo de grupos (porca de crimpagem com colar fino) */
    { const o = slotNutX(4.1, 2.75, 1.4, 8, st); o.add(ringX(3.3, 2.75, .6, M.steel()).translateX(1.0));
      P("A1", o, [0,0,0], [-5,0,0]); }
    /* espaçadores graduados estriados por dentro (alternativas: usa-se um) */
    const spacer = (t, m) => { const o = new THREE.Group(); const s = disc(3.6); const h = new THREE.Path();
      const n = 21, rr = 2.75, rt = 2.95; for(let i=0;i<n;i++){ const a = i/n*PI*2, d = PI*2/n; [[rt,a],[rr,a+d*.2],[rr,a+d*.5],[rt,a+d*.7]].forEach(([r,q],j)=>{ const x=Math.cos(q)*r, y=Math.sin(q)*r; (i||j)? h.lineTo(x,y) : h.moveTo(x,y); }); }
      h.closePath(); s.holes.push(h); const g = mesh(extX(s, t), m); g.position.x = -t/2; o.add(g); return o; };
    P("A3", spacer(.32, M.zinc()), [1.6,0,0], [4,0,0]);
    P("A2", spacer(.60, M.steel()), [2.2,0,0], [6.5,0,0]);
  }});
