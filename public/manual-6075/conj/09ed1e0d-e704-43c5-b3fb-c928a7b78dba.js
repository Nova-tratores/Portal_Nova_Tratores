/* suporte da bateria */
REG({ id:"09ed1e0d-e704-43c5-b3fb-c928a7b78dba",
  onde:"Na lateral do trator, abaixo da plataforma: o suporte (2) é aparafusado na carcaça e a bandeja (4) gira no pino mancal (6) para a bateria sair para fora; a caixa (5) fecha pelo lado de fora (+Z). Lado e posição exatos estimados pelo desenho.",
  cam:[.6,.6,1.3],
  fonte:"O Manual de Serviço não traz este conjunto; passos pela ordem do desenho do catálogo. Bateria: chumbo-ácido 88 Amp-hr (p. 357); terminais limpos e bateria firme, sem aperto excessivo (p. 370).",
  steps:[
    {t:"Suporte na carcaça", d:"Suporte da caixa (2) na carcaça com quatro parafusos M10x28 (17) e arruelas (9).", refs:["2","17","9"]},
    {t:"Pino mancal", d:"Pino mancal (6) por baixo do suporte com três parafusos M8x20 (8). Distanciador deslizante (28) sobre o suporte.", refs:["6","8","28"]},
    {t:"Bandeja giratória", d:"Bandeja de suporte (4) sobre o pino com a arruela grossa (11) e o parafuso M12x25 (19).", refs:["4","11","19","8"]},
    {t:"Bandeja e almofada", d:"Bandeja plástica (26) e almofada de borracha (22) dentro da bandeja de aço; coloque a bateria.", refs:["26","22"]},
    {t:"Prender a bateria", d:"Suporte (3) sobre a bateria com os tirantes (20, 21); contrapino (10) no tirante de gancho; arruelas (23), arruelas de pressão (14), porcas (24) e porca borboleta (13). Bateria firme, sem aperto excessivo.", refs:["3","20","21","10","23","14","24","13"]},
    {t:"Caixa da bateria", d:"Caixa (5) presa nas pontas pelos parafusos M8 (18) com luvas pivô (15) e pelos parafusos flangeados M6 (16).", refs:["5","18","15","16"]},
    {t:"Tampa e revestimento", d:"Tampa (25) e revestimento lateral (27) com parafusos M6 x 10 (12) e arruelas (7). Placa do para-lamas (1) por cima.", refs:["25","27","12","7","1"]}],
  build(P){
    const T = THREE, zn = M.zinc(), pt = M.paint(), bk = M.black(), pl = M.plastic(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    const PX = 13, PZ = -4;  /* eixo do pino mancal */
    /* 4 bandeja de aço com aba e orelhas */
    { const o = new T.Group(), m = bk;
      const s = rrect(38, 22, 1); s.holes.push(circle(PX, -PZ, 1.6)); [[-8,4],[0,-4],[8,4],[-12,-6]].forEach(([a,b])=>s.holes.push(circle(a,b,.5)));
      o.add(mesh(extY(s, .35), m));
      const r = rrect(38, 22, 1), h = rrect(36.6, 20.6, .5); r.holes.push(h); o.add(mesh(extY(r, 3.2), m));
      [[-12,11.4],[10,11.4]].forEach(([x,z])=>{ const e = rrect(2.4, 3.4, .4, 0, 1.4); e.holes.push(circle(0,1.6,.4)); o.add(place(mesh(extZ(e, .35), m), x, 3, z)); });
      [[-19.2,-6],[19.2,-6]].forEach(([x,z])=>{ const e = rrect(2.4, 3, .4); e.holes.push(circle(0,0,.45)); const f = mesh(extX(e, .35), m); f.position.set(x - (x>0?0:.35), 1.5, z); o.add(f); });
      o.add(annY(2.0, 1.3, 1.2, m, PX, -1.2, PZ));
      const [g,c] = C(o); P("4", g, c, [0,0,0]); }
    /* 26 bandeja plástica e 22 almofada */
    { const o = new T.Group(); const s = rrect(36, 20, .8); o.add(mesh(extY(s, .3), pl));
      const r = rrect(36, 20, .8); r.holes.push(rrect(35, 19, .4)); o.add(mesh(extY(r, 2.2), pl));
      for(let i=0;i<4;i++){ const b = box(12, .5, 1.2, pl, 0, .5, 0); b.rotation.y = i*Math.PI/4; o.add(b); }
      const [g,c] = C(o); P("26", g, [0,1.5,0], [0,10,0]); }
    { const s = rrect(30, 16, .6); s.holes.push(rrect(22, 10, .5)); const o = G(mesh(extY(s, .5), M.rubber()), box(4, .5, 6, M.rubber(), -16, .25, 0), box(4, .5, 6, M.rubber(), 16, .25, 0));
      const [g,c] = C(o); P("22", g, [0,1.2,0], [0,16,0]); }
    /* 2 suporte da caixa: chapa horizontal, braço curvo e chapa vertical de fixação */
    { const o = new T.Group(), m = pt;
      const s = rrect(26, 14, 1, 4, 1); s.holes.push(circle(PX, -PZ, 1.8)); o.add(place(mesh(extY(s, .5), m), 0, -4.8, 0));
      o.add(tube([[6,-5,-6],[10,-4,-10],[12,0,-13],[12,6,-14.6]], 1.2, m));
      const v = rrect(9, 22, .8); [[-2.5,6],[2.5,6],[-2.5,-6],[2.5,-6]].forEach(([a,b])=>v.holes.push(circle(a,b,.55)));
      o.add(place(mesh(extZ(v, .6), m), 12, 6, -15.4));
      o.add(box(2, 6, 1.4, m, 6, -2, -14.4));
      const [g,c] = C(o); P("2", g, c, [0,-14,-16]); }
    [[-2.5,6],[2.5,6],[-2.5,-6],[2.5,-6]].forEach(([a,b])=>{
      P("9", washer(V(0,0,1), 1.2, .5, .5, zn), [12+a, 6+b, -14.8], [0,-14,-6]);
      P("17", bolt(V(0,0,-1), .5, 2.8, zn, .85), [12+a, 6+b, -14.3], [0,-14,-2]); });
    /* 6 pino mancal com flange triangular */
    { const o = G(lathe([[0,0],[2.6,0],[2.6,.5],[1.8,.7],[1.8,3.2],[1.25,3.4],[1.25,4.4],[0,4.4]], st()), place(mesh(extY((()=>{ const s = poly([[0,4],[3.6,-2],[-3.6,-2]]); [[0,2.6],[2.25,-1.3],[-2.25,-1.3]].forEach(([a,b])=>s.holes.push(circle(a,b,.45))); return s; })(), .5), st()), 0, 0, 0));
      P("6", o, [PX,-9.3,PZ], [0,-28,-4]); }
    function st(){ return M.steel(); }
    [[0,2.6],[2.25,-1.3],[-2.25,-1.3]].forEach(([a,b])=>P("8", bolt(V(0,1,0), .4, 2, zn, .75), [PX+a, -9.3, PZ-b], [0,-36,-4]));
    P("8", bolt(V(1,0,0), .4, 2, zn, .75), [-19.9,1.5,-6], [-8,0,0]);
    P("11", annY(1.65, .83, .64, zn), [PX,.35,PZ], [0,12,0]);
    P("19", bolt(V(0,-1,0), .6, 2.5, zn, 1.0), [PX,1.0,PZ], [0,18,0]);
    P("28", G(mesh(extY(rrect(6, 5, 1), .6), M.plastic())), [-4,-4.3,2], [0,-10,10]);
    /* 3 suporte de fixação (barra em cruz) */
    { const o = new T.Group(), m = bk;
      o.add(box(36, .4, 2.4, m, 0, 0, 0)); [-1,1].forEach(s=>o.add(box(36, 1.4, .3, m, 0, -.5, s*1.2)));
      const a = new T.Shape(); a.moveTo(-1.2,-11); a.lineTo(1.2,-11); a.lineTo(1.2,11); a.lineTo(-1.2,11); a.closePath(); a.holes.push(circle(0,-10.2,.45)); a.holes.push(circle(0,10.2,.45));
      const d = mesh(extY(a, .4), m); d.position.set(-4,.3,0); d.rotation.y = -.5; o.add(d);
      o.position.set(0,23.6,0); const w0 = G(o); const [g,c] = C(w0); P("3", g, c, [0,30,0]); }
    /* tirantes: 21 com gancho em L, 20 reto (furos da barra em x,z) */
    const h1 = [-8.89, 8.95], h2 = [.89, -8.95];
    { const o = G(cylY(.4, 25.5, zn, 0, 12.75, 0), tube([[0,0,0],[0,-.6,0],[1.6,-1.2,0]], .4, zn), cylY(.42, 2.6, dk, 0, 24.3, 0));
      const [g,c] = C(o); P("21", g, [h1[0]+.45, 1.5+c[1], h1[1]], [-6,26,0]); }
    P("10", rot(cotter(1.9, .24, zn), 0, 0, 90), [h1[0]+1.9, .6, h1[1]], [-14,0,0]);
    { const o = G(cylY(.4, 25.5, zn, 0, 12.75, 0), cylY(.42, 2.6, dk, 0, 24.3, 0), box(1.6, 1.2, .5, zn, 0, -.2, 0));
      const [g,c] = C(o); P("20", g, [h2[0], 1.5+c[1], h2[1]], [6,26,0]); }
    [[h1[0], h1[1], 0],[h2[0], h2[1], 1]].forEach(([x,z,k])=>{
      P("23", washer(V(0,1,0), .8, .43, .16, zn), [x,24.15,z], [0,36,0]);
      P("14", torus(.55, .12, zn, "y"), [x,24.45,z], [0,40,0]);
      P("24", nut(V(0,1,0), .42, .7, zn), [x,24.95,z], [0,44,0]);
      if(k) P("13", G(nut(V(0,1,0), .42, .9, zn), box(3.4, .9, .3, zn, 0, 0, 0)), [x,25.9,z], [0,48,0]); });
    /* 5 caixa da bateria: casca com topo arredondado, aberta embaixo e atrás */
    { const o = new T.Group(), m = bk;
      const prof = new T.Shape(); prof.moveTo(11, -1); prof.lineTo(-13, -1); prof.lineTo(-13, 24); prof.quadraticCurveTo(-13, 28, -9, 28); prof.lineTo(11, 28); prof.lineTo(11, 27.4);
      prof.lineTo(-8.8, 27.4); prof.quadraticCurveTo(-12.4, 27.4, -12.4, 24); prof.lineTo(-12.4, -1); prof.closePath();
      const sh = mesh(extX(prof, 38), m); sh.position.set(-19, 0, 1); o.add(sh);
      [-19.4, 19].forEach(x=>{ const e = new T.Shape(); e.moveTo(11,-1); e.lineTo(-13,-1); e.lineTo(-13,24); e.quadraticCurveTo(-13,28,-9,28); e.lineTo(11,28); e.closePath();
        e.holes.push(circle(9, 2, .5)); const f = mesh(extX(e, .4), m); f.position.set(x, 0, 1); o.add(f); });
      const w = rrect(26, 12, 1.4); const wm = mesh(extZ(w, .2), dk); wm.position.set(0, 12, 14.0); o.add(wm);
      const [g,c] = C(o); P("5", g, c, [0,0,40]); }
    P("25", G(place(mesh(extZ(rrect(28, 13, 1.6), 1.2, .2), M.plastic()), 0, 0, 0)), [0,12,14.2], [0,0,56]);
    { const e = rrect(10, 14, 1.2); const o = G(mesh(extX(e, .6, .1), M.plastic())); P("27", o, [19.4,14,4], [16,0,40]); }
    [[-11,7],[11,7],[-11,17],[11,17]].forEach(([x,y])=>{
      P("7", washer(V(0,0,1), .75, .33, .15, zn), [x,y,15.75], [0,0,62]);
      P("12", bolt(V(0,0,-1), .3, 1.0, zn, .5), [x,y,15.85], [0,0,66]); });
    [[10,1],[18,1]].forEach(([y,z],i)=>{ P("7", washer(V(1,0,0), .75, .33, .15, zn), [20.1,y,z+i*6], [24,0,40]);
      P("12", bolt(V(-1,0,0), .3, 1.0, zn, .5), [20.2,y,z+i*6], [28,0,40]); });
    [-1,1].forEach(s=>{
      P("15", cylX(.85, 2.2, zn), [s*17.6, 2, -8], [s*6, 0, 40]);
      P("18", bolt(V(-s,0,0), .4, 4.55, zn, .75), [s*19.8, 2, -8], [s*12, 0, 40]); });
    [[-12,13.6],[10,13.6]].forEach(([x,z])=>P("16", bolt(V(0,0,-1), .3, 1.25, zn, .55), [x,4.6,14.6], [0,0,48]));
    /* 1 placa do para-lamas sobre a caixa */
    { const o = new T.Group(), m = pt; const s = rrect(40, 26, 1.2); s.holes.push(circle(-16,9,.5)); s.holes.push(circle(16,-9,.5));
      o.add(mesh(extY(s, .35), m)); o.add(box(40, 2.5, .35, m, 0, -1.2, 13));
      [[-9,0,.6],[9,0,-.6]].forEach(([x,z,r])=>{ const b = box(16, .6, 2, m, x, .45, z); b.rotation.y = r; o.add(b); });
      const [g,c] = C(o); P("1", g, [0,28.9,1], [0,60,0]); }
  }});
