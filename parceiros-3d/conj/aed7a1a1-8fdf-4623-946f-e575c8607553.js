/* Conjunto Freio — 6075 P1 (6075G56) */
REG({ id:"aed7a1a1-8fdf-4623-946f-e575c8607553", modelo:"P1",
  onde:"No compartimento traseiro da transmissão, de cada lado do diferencial: freio a disco em banho de óleo preso pela gaiola do mancal do diferencial, antes da planetária do eixo traseiro. Modelado o lado esquerdo.",
  cam:[-.6,.5,1.1],
  fonte:"Desenho 6075G56 do catálogo P1. Lista do freio e quantidades: Manual de Serviço Linha 6000, p. 280 (placa de fricção, disco de atuação, placa de aço, placa de apoio, gaiola do mancal LD/LE, contrapino, pino, arruela, tira de amarração, alavanca interna, vedação 38x24x6, eixo do freio, placa de bloqueio e parafuso M8x16); desmontagem e montagem: p. 281-283 (é preciso tirar a RAC antes, p. 281). Sem torques no manual (tabela da p. 176 cita o parafuso banjo M12x1,5x24 e o retentor do eixo do freio sem valores). Placas do pacote de freio na ordem do desenho; disco de atuação dividido em duas metades (A10 e A20) por suposição. Posição do tubo de retorno aproximada.",
  numDesenho:{"A1":"1","A3":"2","A17":"6","A9":"7","A13":"8","A6":"11","A7":"12","A19":"13","A12":"14","A16":"15","A15":"16","A14":"17","A11":"18"},
  alias:{"A1":["A3","A4","A10","A20","A5"]},
  semModelo:{"A8":"Gaiola do mancal do lado direito: é a mesma peça espelhada; o modelo mostra o lado esquerdo (A17)."},
  steps:[
    {t:"Gaiola", d:"Gaiola do mancal do diferencial (A17) no compartimento traseiro.", refs:["A17"]},
    {t:"Eixo do freio", d:"Eixo do freio (A19) com a vedação de óleo 38x24x6 (A7), alavanca interna (A6), placa de bloqueio (A12) e parafuso flangeado M8x16 (A16) (p. 280).", refs:["A19","A7","A6","A12","A16"]},
    {t:"Pacote do freio", d:"Placa de aço (A5), disco de atuação (A10, A20), placa de fricção (A4) e placa de apoio (A3). Ao montar, <em>todas as fendas devem ficar alinhadas</em> e deve haver folga livre nas guarnições (p. 283).", refs:["A5","A10","A20","A4","A3"]},
    {t:"Articulações", d:"Tiras de amarração (A18) ligando a alavanca ao disco de atuação, com pinos (A13), arruelas lisas 16x22x2 (A2) e contrapinos 3,2x25 (A9) (p. 280-282).", refs:["A18","A13","A2","A9"]},
    {t:"Tubo de retorno", d:"Tubo de retorno do óleo do freio (A15) com parafusos banjo M12x1,5 (A11) e arruelas Dowty M12 (A14), uma de cada lado do banjo.", refs:["A15","A11","A14"]}],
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
    const st = () => M.steel();
    /* gaiola do mancal do diferencial (esquerda) */
    { const o = new THREE.Group(), m = M.cast();
      const body = latheX([[8.0,0],[14.2,0],[14.2,2.0],[9.2,2.4],[8.8,15],[9.6,15],[9.6,16.4],[6.2,16.4],[6.2,2],[8.0,0]], m); o.add(zr(body));
      for(let i=0;i<4;i++){ const a = PI/4+i*PI/2, f = rbox(4.6, 4.6, 2.0, .8, M.cast()); f.position.set(Math.cos(a)*14.6, Math.sin(a)*14.6, 1.0); o.add(f); o.add(cylZ(.8, 2.1, M.dark(), Math.cos(a)*15.2, Math.sin(a)*15.2, 1.0)); }
      o.add(cylZ(2.4, 7, M.cast(), 0, 15.5, 3.5)); const rib = box(3.0, 6, 5, M.cast()); rib.position.set(0, 12, 4); o.add(rib);
      o.add(cylZ(1.6, 2.5, M.cast(), 12.5, 4, 8.5));
      P("A17", o, [0,0,0], [0,0,22]); }
    /* pacote do freio */
    const lugPlate = (ro, ri, w, nL, m, out=true) => { const o = new THREE.Group(); o.add(zr(ringX(ro, ri, w, m)));
      for(let i=0;i<nL;i++){ const a = i/nL*PI*2+.4, l = rbox(2.4, 1.8, w, .3, m.clone()); l.position.set(Math.cos(a)*(ro+.7), Math.sin(a)*(ro+.7), 0); l.rotation.z = a+PI/2; o.add(l); }
      return o; };
    P("A5", lugPlate(12.6, 6.4, .4, 4, M.steel()), [0,0,-.6], [0,0,10]);
    { const o = new THREE.Group(); o.add(zr(ringX(11.6, 6.6, .9, M.cast())));
      const ear = rbox(2.6, 3.4, .9, .4, M.cast()); ear.position.set(-1.6, 12.6, 0); o.add(ear);
      for(let i=0;i<5;i++){ const a = i/5*PI*2+.3; o.add(sphere(.55, M.steel(), Math.cos(a)*9, Math.sin(a)*9, -.5)); }
      P("A10", o, [0,0,-1.6], [0,0,6]); }
    { const o = new THREE.Group(); o.add(zr(ringX(11.6, 6.6, .9, M.cast())));
      const ear = rbox(2.6, 3.4, .9, .4, M.cast()); ear.position.set(1.6, 12.6, 0); o.add(ear);
      P("A20", o, [0,0,-2.6], [0,0,2]); }
    { const o = new THREE.Group(); o.add(zr(ringX(11.8, 7.0, .5, M.color(0x7a5a3a,.1,.85)))); const g = gearX(5.4, 5.8, 40, .6, 4.6, M.steel()); o.add(zr(g)); o.add(zr(ringX(7.1, 5.5, .6, M.steel())));
      P("A4", o, [0,0,-3.7], [0,0,-2]); }
    P("A3", lugPlate(13.0, 6.4, 1.1, 4, M.cast()), [0,0,-4.8], [0,0,-7]);
    /* eixo do freio, alavanca e articulações */
    { const o = new THREE.Group(); o.add(cylZ(1.2, 15, st(), 0, 0, 4.5)); o.add(splX(1.25, 2.5, 14, st()).rotateY(-PI/2).translateX(10.5)); P("A19", o, [0,15.5,0], [0,24,14]); }
    { const o = new THREE.Group(); o.add(ringX(1.9, 1.2, .6, M.rubber())); P("A7", zr(o), [0,15.5,6.6], [0,24,26]); }
    { const s = rrect(4, 2.2, .5); s.holes.push(circle(-.8,0,1.25)); s.holes.push(circle(1.2,0,.45)); const m = mesh(extZ(s, .3), M.zinc()); m.position.set(.8,0,0); P("A12", wrap(m), [0,15.5,7.0], [0,24,29]); }
    P("A16", bolt(V(0,0,-1), .4, 1.6, M.zinc(), .7), [2.0,15.5,7.6], [2,24,32]);
    { const o = new THREE.Group(); o.add(cylZ(1.9, 1.6, M.cast())); const arm = rbox(1.5, 3.4, 1.4, .4, M.cast()); arm.position.y = -1.9; o.add(arm); o.add(cylZ(.55, 1.8, M.cast(), 0, -3.2, 0));
      P("A6", o, [0,15.5,-1.8], [0,24,-9]); }
    [[-1.6,-1.6],[1.6,-2.6]].forEach(([x,z],k)=>{
      const L = rbox(.9, 3.4, .35, .15, M.steel()); L.rotation.z = x>0 ? -.45 : .45;
      P("A18", wrap(L), [x*.5, 13.0, z+(k?-.45:.45)], [x*2, 13, z-16]);
      P("A13", cylZ(.5, 2.2, st()), [x, 12.6, z], [x*3, 10, z-20]);
      P("A2", washer(V(0,0,1), 1.1, .8, .2, M.zinc()), [x, 12.6, z+(k?-1.3:1.3)], [x*3, 10, z-23]);
      P("A9", rot(wrap(torus(.35, .1, M.zinc(), "y")), 0,0,90), [x, 12.6, z+(k?-1.6:1.6)], [x*3, 10, z-26]); });
    /* tubo de retorno do óleo do freio, com mola de proteção */
    { const o = new THREE.Group(), m = st();
      o.add(tube([[12.5,4,7.5],[12.5,4,12],[13,4.5,18],[13,5,26],[13,5,32]], .45, m, 60));
      const sp = spring(.75, .08, 12, 26, st()); sp.rotation.x = PI/2; sp.position.set(13,5,15); o.add(sp);
      [[12.5,4,7.2],[13,5,32.2]].forEach(([x,y,z])=>{ const e = latheX([[0,-1],[1.15,-1],[1.15,1],[0,1]], M.steel()); e.rotation.z = PI/2; e.position.set(x,y+.2,z); o.add(e); });
      P("A15", o, [0,0,0], [10,0,6]); }
    [[12.5,6.2,7.2],[13,7.2,32.2]].forEach(([x,y,z])=>{
      P("A11", bolt(V(0,-1,0), .6, 3.4, M.zinc(), 1.0), [x,y+.9,z], [x+10,y+10,z+6]);
      P("A14", washer(V(0,1,0), 1.1, .62, .25, M.rubber()), [x,y+.1,z], [x+10,y+6,z+6]);
      P("A14", washer(V(0,1,0), 1.1, .62, .25, M.rubber()), [x,y-2.4,z], [x+10,y+3,z+6]); });
  }});
