/* Conjunto Eixo de Acionamento sólido e Oco — 6075 P1 (6075G42) */
REG({ id:"70c6794f-449d-41d5-905d-d1dc5073c850", modelo:"P1",
  onde:"Saem da embreagem e atravessam a carcaça da embreagem até a caixa de marchas, no centro do trator: o eixo oco leva a força às marchas; o eixo sólido passa por dentro dele e leva a força à TDP.",
  cam:[-.8,.5,1.0],
  fonte:"Desenho 6075G42 do catálogo P1 (as carcaças do desenho não são peças desta figura). Montagem dos eixos sólido e vazado: Manual de Serviço Linha 6000, p. 250 (sem torques). Posição dos três rolamentos grandes (itens 8, 13 e 14) e do anel do item 1 e da arruela do item 3 por suposição. O catálogo traz dois códigos de eixo grande (A4 \"oco\" e A12 \"acionamento do eixo\"); o desenho mostra um só, modelado como A4.",
  numDesenho:{"A15":"2","A1":"4","A11":"5","A16":"6","A4":"7","A14":"9","A17":"11","A3":"12","A10":"15","A6":"16","A13":"17"},
  semModelo:{"A12":"O desenho mostra um só eixo grande (item 7), modelado como o eixo oco A4; A12 é outro código do mesmo eixo ou de uma versão, não dá para separar pelo desenho."},
  steps:[
    {t:"Eixo sólido", d:"No eixo sólido da TDP (A16): vedador 30x40x7 (A11), rolamento 25x47x12 (A1), arruela (A8), anel trava interno 47 (A15) e saliência de bloqueio (A5). Depois de montar, coloque o anel de retenção (p. 250).", refs:["A16","A11","A1","A8","A15","A5"]},
    {t:"Rolamento do eixo oco", d:"No eixo oco (A4): rolamento 45x85x19 (A9).", refs:["A4","A9"]},
    {t:"Engrenagens", d:"Engrenagem da ré 25 dentes (A14) e engrenagem de entrada z=28 (A17), com o espaçador (A3).", refs:["A14","A17","A3"]},
    {t:"Rolamentos e vedação", d:"Rolamento 55x90x18 (A2), vedador 75x50x8 com ranhura helicoidal (A10), espaçador OD 75 (A6), anel trava interno 75 (A13) e rolamento 50x90x20 (A7).", refs:["A2","A10","A6","A13","A7"]},
    {t:"Na caixa", d:"Passe o eixo sólido por dentro do oco e coloque o conjunto na caixa de marchas (p. 250).", refs:["A16","A4"]}],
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
    /* eixo oco */
    { const o = new THREE.Group();
      o.add(latheX([[1.85,-48],[2.3,-48],[2.45,-47.8],[2.45,-42],[2.6,-42],[2.6,-3],[2.25,-3],[2.25,0],[2.75,0],[2.75,14],[2.5,14],[2.5,19],[1.85,19],[1.85,-48]], st()));
      o.add(splX(2.55, 5.5, 22, st()).translateX(-45));
      o.add(splX(2.95, 9, 24, st()).translateX(5.5));
      P("A4", o, [0,0,0], [0,9,0]); }
    P("A9", bearingX(4.25, 2.25, 1.9, st()), [-1.5,0,0], [-6,9,0]);
    P("A14", gearHubX(4.5, 4.95, 25, 2.8, 2.95, 3.6, 3.0, st()), [1.8,0,0], [0,9,0]);
    P("A17", gearHubX(5.1, 5.55, 28, 3.0, 2.95, 3.8, 3.0, st()), [5.2,0,0], [5,9,0]);
    P("A3", ringX(3.6, 2.95, 3.2, st()), [8.5,0,0], [10,9,0]);
    P("A2", bearingX(4.5, 2.75, 1.8, st()), [11.2,0,0], [15,9,0]);
    { const o = new THREE.Group(); o.add(ringX(3.75, 2.5, .8, M.rubber())); o.add(ringX(3.75, 3.4, .8, M.steel()));
      P("A10", o, [14.8,0,0], [19,9,0]); }
    P("A6", ringX(3.75, 3.0, .6, M.zinc()), [15.6,0,0], [22,9,0]);
    P("A13", rot(clipX(3.4, .38, .3, M.dark()), 180,0,0), [16.2,0,0], [24.5,9,0]);
    P("A7", bearingX(4.5, 2.5, 2.0, st()), [17.6,0,0], [28,9,0]);
    /* eixo sólido da TDP (passa por dentro do oco) */
    { const o = new THREE.Group();
      o.add(latheX([[0,-56],[1.3,-56],[1.45,-55.8],[1.45,-49],[1.6,-49],[1.6,28],[1.5,28],[1.5,31],[1.25,31],[1.25,37],[1.1,37.2],[0,37.2]], st()));
      o.add(splX(1.6, 6, 18, st()).translateX(-52.5));
      o.add(splX(1.35, 5, 16, st()).translateX(34.5));
      P("A16", o, [0,0,0], [0,-10,0]); }
    { const o = new THREE.Group(); o.add(ringX(2.0, 1.5, .7, M.rubber())); o.add(ringX(2.0, 1.8, .7, M.steel())); P("A11", o, [29.0,0,0], [33,-10,0]); }
    P("A1", bearingX(2.35, 1.25, 1.2, st()), [30.6,0,0], [37,-10,0]);
    P("A8", ringX(1.7, 1.25, .15, M.zinc()), [31.4,0,0], [39.5,-10,0]);
    P("A15", rot(clipX(2.0, .3, .2, M.dark()), 180,0,0), [31.7,0,0], [41.5,-10,0]);
    P("A5", clipX(1.25, .22, .18, M.dark()), [32.0,0,0], [43.5,-10,0]);
  }});
