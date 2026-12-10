/* freio de mão */
REG({ id:"ba3c34f7-97c8-43c5-a9a6-ac9e6e2b7f2c",
  onde:"A alavanca (7) fica na plataforma ao lado direito do banco, com a manopla para a frente; o cabo (9) desce por baixo da plataforma até o suporte (4) junto à alavanca do freio na carcaça traseira.",
  cam:[-.6,.55,-1.2],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Alavanca", d:"Alavanca do freio de mão (7) na plataforma, presa pelos dois parafusos M8x25 (8).", refs:["7","8"]},
    {t:"Cabo na alavanca", d:"Ponta superior do cabo (9) no braço da alavanca com o pino (6), arruela (5) e contrapino (3).", refs:["9","6","5","3"]},
    {t:"Suporte do cabo", d:"Suporte (4) na carcaça com três parafusos M8x20 (1); prenda a ponta roscada do cabo no furo do suporte.", refs:["4","1"]},
    {t:"Prender o cabo", d:"Laços (2) prendem o cabo no caminho, sem dobras fechadas.", refs:["2"]},
    {t:"Garfo no freio", d:"Ligue o garfo da ponta do cabo à alavanca do freio e confira se a alavanca puxa e solta livre.", refs:["9","7"]}],
  build(P){
    const T = THREE, st = M.steel(), zn = M.zinc(), pt = M.black(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    /* 7 alavanca: base, placas laterais com setor dentado, tubo e manopla */
    { const o = new T.Group(), a = 22*Math.PI/180, dx = -Math.cos(a), dy = Math.sin(a), px = 0, py = 5.5;
      { const s = rrect(17, 4.4, .6, -1, 0); s.holes.push(circle(-8,0,.45)); s.holes.push(circle(6,0,.45)); s.holes.push(rrect(3,1.6,.4,1,0));
        o.add(mesh(extY(s, .35), pt)); }
      [-1.5, 1.5].forEach(z=>{ const s = new T.Shape(); s.moveTo(-5,0); s.lineTo(4,0); s.lineTo(4,3); s.absarc(px, py, 4.2, .2, Math.PI*.95, false); s.lineTo(-5,0);
        s.holes.push(circle(px,py,.7));
        const m = mesh(extZ(s, .3), pt); m.position.z = z - .15; o.add(m); });
      const sec = mesh(extZ(gearShape(3.4, 3.8, 30), .3), st); sec.position.set(px, py, -.15); o.add(sec);
      o.add(cylZ(.7, 3.6, st, px, py, 0));
      const e = [px + dx*24, py + dy*24, 0];
      o.add(tube([[px,py,0],[px+dx*6,py+dy*6,0],[px+dx*14,py+dy*14,0]], .95, pt));
      { const g = cylX(1.3, 10, M.rubber()); g.rotation.z = -a; g.position.set(px+dx*19, py+dy*19, 0); o.add(g);
        for(let k=0;k<6;k++){ const r = torus(1.35, .12, M.rubber(), "x"); r.rotation.order = "ZYX"; r.rotation.set(0, Math.PI/2, -a); r.position.set(px+dx*(15+k*1.6), py+dy*(15+k*1.6), 0); o.add(r); } }
      { const b = cylX(.6, 1.2, M.red()); b.rotation.z = -a; b.position.set(e[0]-dx*.2, e[1]-dy*.2, 0); o.add(b); }
      o.add(box(3, 1.6, 2.4, pt, 1.5, 2.2, 0));
      const [g,c] = C(o); P("7", g, c, [0,10,0]); }
    [-9, 5].forEach(x=>P("8", bolt(V(0,-1,0), .4, 2.5, zn, .75), [x,.35,0], [0,24,0]));
    /* 9 cabo do freio de mão */
    const pts = [[1.5,-6,0],[1.5,-12,0],[4,-22,-1],[14,-30,-3],[32,-33,-5],[48,-36,-4],[58,-44,-1],[59,-55,0],[60,-60,0],[63,-60.2,0]];
    const curve = new T.CatmullRomCurve3(pts.map(p=>V(...p)));
    { const o = new T.Group();
      o.add(tube(pts, .45, M.hose(), 140));
      /* ponta superior: terminal roscado com porca e lingueta */
      o.add(cylY(.55, 3.5, zn, 1.5, -4.0, 0)); o.add(hexY(.95, .7, zn)); o.children[2].position.set(1.5,-5,0);
      { const s = rrect(1.6, 2.8, .7); s.holes.push(circle(0,.6,.32)); const m = mesh(extZ(s, .25), zn); m.position.set(1.5,.0,-.12); o.add(m); }
      /* ponta inferior: rosca, porca, mola, cabo de aço e garfo */
      o.add(cylX(.6, 3.5, zn, 64.6, -60.2, 0)); o.add(hexX(1.0, .7, zn)); o.children[5].position.set(63.4,-60.2,0);
      { const sp = rot(spring(.55, .08, 2.6, 6, zn), 0, 0, -90); sp.position.set(66.5,-60.2,0); o.add(sp); }
      o.add(cylX(.12, 4, st, 68.4, -60.2, 0));
      { const s = poly([[0,-1.2],[5,-1.2],[5,1.2],[0,1.2],[0,.85],[4.4,.85],[4.4,-.85],[0,-.85]]); const m = mesh(extZ(s, 1.8, .05), zn); m.position.set(70,-60.2,-.9); o.add(m);
        o.add(box(.8, 2.4, 1.8, zn, 70.2, -60.2, 0)); o.add(cylZ(.35, 2.4, st, 74.4, -60.2, 0)); }
      const [g,c] = C(o); P("9", g, c, [0,-6,0]); }
    P("6", G(cylZ(.28, 3.6, zn, 0, 0, 1.8), cylZ(.5, .3, zn, 0, 0, -.15)), [1.5,.6,-1.9], [-2,-6,-9]);
    P("5", washer(V(0,0,1), .64, .32, .09, zn), [1.5,.6,1.45], [0,-6,6]);
    P("3", rot(cotter(1.27, .16, zn), 0, 0, 0), [1.5,1.2,1.65], [0,-6,9]);
    /* 2 laços de cabo */
    [.33, .72].forEach((t,i)=>{ const p = curve.getPoint(t), d = curve.getTangent(t);
      const o = G(torus(.65, .12, zn, "z"), box(.9, .3, .9, zn, 0, -.85, 0));
      o.quaternion.setFromUnitVectors(V(0,0,1), d);
      P("2", G(o), [p.x,p.y,p.z], i ? [6,0,-10] : [-4,-6,-10]); });
    /* 4 suporte do cabo */
    { const m = M.paint(), o = new T.Group();
      { const s = rrect(13, 8, .6, 1, 0); s.holes.push(circle(-3,1.5,.45)); s.holes.push(circle(3.6,-2.6,.45)); s.holes.push(circle(4,2.6,.45));
        const t = mesh(extY(s, .45), m); t.position.set(56,-53,0); o.add(t); }
      { const s = poly([[0,0],[7,0],[7,-3],[4.5,-7.5],[0,-7.5]]); [[1.5,-2],[1.5,-5.5],[5,-3]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
        const f = mesh(extX(s, .45), m); f.position.set(50,-53,3.5); o.add(f); }
      { const s = rrect(2.4, 7.2, .5, 0, 0); s.holes.push(circle(0,-2.4,.75)); const f = mesh(extX(s, .45), m); f.position.set(63.2,-57.6,0); o.add(f); }
      const [g,c] = C(o); P("4", g, c, [0,-8,8]); }
    [[-55,2],[-58.5,2],[-56,-1.5]].forEach(([y,z])=>P("1", bolt(V(1,0,0), .4, 2, zn, .75), [49.6,y,z], [-8,-8,8]));
  }});
