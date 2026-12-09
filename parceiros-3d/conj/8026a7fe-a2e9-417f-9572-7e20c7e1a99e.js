/* Seletor de Grupos Externo — 6075 P1 (6075G50) */
REG({ id:"8026a7fe-a2e9-417f-9572-7e20c7e1a99e", modelo:"P1",
  onde:"Em cima da transmissão, ao lado do banco do operador: alojamento preso na tampa da caixa, com a alavanca de grupos (alavanca de câmbio de grupos) saindo para cima pela plataforma.",
  cam:[-.8,.45,1.0],
  fonte:"Desenho 6075G50 do catálogo P1. O catálogo só lista o alojamento (item 5) e a alavanca (item 1); garfos, trilhos, coifa, manopla e demais itens do desenho não são peças desta lista e não foram modelados. O manual de serviço não traz procedimento nem torque do seletor de grupos (a tabela da p. 175 cita a \"troca de intervalo\" sem valores); a ordem segue o desenho. Formato do alojamento e curvatura da alavanca aproximados pelo desenho.",
  numDesenho:{"A2":"1","A1":"5"},
  steps:[
    {t:"Alojamento", d:"Fixe o alojamento da alavanca (A1) na tampa da transmissão, com as buchas e o eixo do seletor no lugar (itens do desenho que não são peças desta lista).", refs:["A1"]},
    {t:"Alavanca", d:"Encaixe a alavanca (A2) pela parte de cima do alojamento: a esfera da alavanca assenta na sede e a ponta de baixo entra no braço do seletor.", refs:["A2"]},
    {t:"Mola e coifa", d:"Coloque a mola, os anéis e a coifa de borracha por cima (itens 2 a 4 e 28 a 30 do desenho) e confira se a alavanca passa por todos os grupos sem prender.", refs:["A2"]}],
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

    /* alojamento */
    { const o = new THREE.Group(), m = M.cast();
      const b = rbox(12, 9, 10, 1.2, m); b.position.set(0,-2.5,0); o.add(b);
      o.add(cylY(4.6, 6, m, 0, 4, 0)); o.add(latheX([[3.4,-.6],[5.3,-.6],[5.3,.6],[3.4,.6],[3.4,-.6]], M.cast()).rotateZ(PI/2).translateX(7.2));
      o.add(cylZ(2.6, 13, m, -2, -4, 0)); o.add(cylZ(1.4, 13.4, M.steel(), -2, -4, 0));
      const f = rbox(16, 1.2, 13, .5, M.cast()); f.position.set(0,-7.4,0); o.add(f);
      [[-6.6,5.2],[6.6,5.2],[-6.6,-5.2],[6.6,-5.2]].forEach(([x,z])=>o.add(cylY(.75, .4, M.zinc(), x, -6.6, z)));
      [[1.6,0,4.6],[-1.6,0,4.6]].forEach(([x,y,z])=>o.add(cylZ(.45, 1.2, M.zinc(), x, 4.5, z)));
      P("A1", o, [0,0,0], [0,-8,0]); }
    /* alavanca de grupos */
    { const o = new THREE.Group(), m = M.black();
      o.add(sphere(.95, M.steel(), 0, -3.5, 0)); o.add(cylY(.75, 6, M.steel(), 0, 0, 0));
      o.add(sphere(2.6, M.steel(), 0, 7.0, 0));
      o.add(tube([[0,7,0],[0,16,0],[0,24,0],[2.5,30,0],[6,35,0],[7.5,42,0],[7.5,56,0],[7.2,64,0]], .95, m, 90));
      P("A2", o, [0,0,0], [0,22,0]); }
  }});
