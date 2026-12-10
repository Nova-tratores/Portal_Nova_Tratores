/* defletor de calor */
REG({ id:"775c0c48-b63c-40d9-8523-3f62d185d04d",
  onde:"Debaixo do capô, em pé atravessando o trator entre o conjunto do radiador e o motor; a frente do desenho é a face dianteira (o defletor esquerdo fica do lado esquerdo do operador). Leva o suporte da caixa de fusíveis embaixo.",
  cam:[-1.4,.55,.8],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Buchas no motor", d:"Buchas amortecedoras (10) nos furos de cima do defletor (4), lado do motor.", refs:["10","4"]},
    {t:"Defletor no lugar", d:"Posicione o defletor (4). Em cima: parafusos M8 x 25,5 (15) com arruelas do radiador (7). No lado esquerdo: parafusos flangeados M8 x 20 (13) e M8 x 16 (16).", refs:["15","7","13","16"]},
    {t:"Suporte com coxins", d:"Coxins de borracha (18) nos prisioneiros do lado direito, suporte (1) e porcas flangeadas M10 (14).", refs:["18","1","14"]},
    {t:"Defletores menores", d:"Defletor intermediário (6) embaixo e defletor esquerdo (3) na lateral, com arruelas (8) e porcas M6 (11) nos prisioneiros e um parafuso M6 x 16 (17) no esquerdo.", refs:["6","3","8","11","17"]},
    {t:"Caixa de fusíveis", d:"Suporte de montagem (2) e suporte da caixa de fusíveis (5) com parafuso M6 x 16 (17) e parafuso flangeado M6 (9).", refs:["2","5","17","9"]},
    {t:"Tampa", d:"Tampa da caixa de fusíveis (12) com dois parafusos flangeados M6 (9).", refs:["12","9"]}],
  build(P){
    const zinc = M.zinc(), dk = M.dark(), sh = M.sheet();
    /* 4: defletor principal (plano YZ; x da forma = -Z) */
    { const o = new THREE.Group();
      const s = new THREE.Shape(); [[35,-30],[-35,-30],[-35,22],[-30,30],[-26,38],[26,38],[33,30],[35,22]].forEach(([a,b],i)=> i ? s.lineTo(a,b) : s.moveTo(a,b)); s.closePath();
      const op = new THREE.Path(); op.absarc(-12, 10, 10, Math.PI/2, Math.PI, false); op.lineTo(-22,-12); op.absarc(-12,-12,10,Math.PI,1.5*Math.PI,false); op.lineTo(12,-22); op.absarc(12,-12,10,1.5*Math.PI,2*Math.PI,false); op.lineTo(22,10); op.absarc(12,10,10,0,Math.PI/2,false); op.closePath();
      s.holes.push(op);
      o.add(mesh(extX(s, .25), sh));
      /* aba dobrada em volta e nervura da abertura */
      const rim = (z0,y0,z1,y1) => { const L = Math.hypot(z1-z0,y1-y0); const b = box(3, L, .25, sh, -1.5, (y0+y1)/2, (z0+z1)/2); b.rotation.x = Math.atan2(z1-z0, y1-y0); return b; };
      const pts = [[35,-30],[35,22],[33,30],[26,38],[-26,38],[-30,30],[-35,22],[-35,-30]].map(([a,b])=>[-a,b]);
      for(let i=0;i<pts.length-1;i++) o.add(rim(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1]));
      const ribS = rrect(48, 48, 11.5); ribS.holes.push(rrect(44, 44, 10)); const r2 = mesh(extX(ribS, 1.4), M.color(0x5f676b,.5,.5)); r2.position.x = -1.4; o.add(r2);
      /* aba de cima */
      o.add(box(5, .3, 40, sh, -2.5, 38, 0));
      /* prisioneiros */
      [[-12,-31],[-2,-31],[-22,-31]].forEach(([y,z])=>o.add(cylX(.5, 6, zinc, -3, y, z)));
      [[-26,30],[-10,30],[-26,23],[-10,23]].forEach(([y,z])=>o.add(cylX(.3, 3, zinc, -1.5, y, z)));
      [[-31,-20],[-31,20]].forEach(([y,z])=>o.add(cylX(.3, 3, zinc, -1.5, y, z)));
      P("4", o, [0,0,0], [0,0,0]); }
    /* 10: buchas amortecedoras (lado do motor) */
    [[30,18],[26,26],[33,26]].forEach(([y,z])=>{ const o = new THREE.Group(); o.add(cylX(1.1, 1.6, M.rubber(), .8)); o.add(cylX(1.6, .4, M.rubber(), .2)); o.add(cylX(.5, 2.2, zinc, 1));
      P("10", o, [.25,y,z], [12,0,0]); });
    /* 15 + 7 em cima */
    [-6,6].forEach(z=>{ P("7", washer(V(0,1,0), 1.3, .45, .2, zinc), [-2.5,38.25,z], [0,8,0]);
      P("15", wrap(bolt(V(0,-1,0), .4, 2.55, zinc, .65), cylY(.85,.2,zinc,0,.1,0)), [-2.5,38.4,z], [0,16,0]); });
    /* 13 e 16 no lado esquerdo */
    [[16,"16",1.6],[6,"13",2],[-2,"13",2]].forEach(([y,ref,l])=>P(ref, wrap(bolt(V(1,0,0), .4, l, zinc, .65), cylX(.85,.2,zinc,-.1)), [-.3,y,33], [-16,0,0]));
    /* 18 coxins, 1 suporte, 14 porcas (lado direito) */
    [[-12,-31],[-2,-31],[-22,-31]].forEach(([y,z])=>{
      const c = new THREE.Group(); c.add(cylX(1.5, 2.6, M.rubber(), -1.3)); [-.5,-1.3,-2.1].forEach(x=>c.add(cylX(1.7,.3,M.rubber(),x)));
      P("18", c, [-.3,y,z], [-10,0,-6]);
      P("14", wrap(nut(V(-1,0,0), .5, .9, zinc), cylX(1.1,.2,zinc,.45)), [-4.1,y,z], [-24,0,-6]); });
    { const o = new THREE.Group();
      const v = poly([[24,-26],[35.6,-26],[35.6,0],[32,4],[24,4]]);   /* aba de fora a 35,6 cm do centro: fica por dentro da lateral do capô (37) */ [[-12,31],[-2,31],[-22,31]].forEach(([y,z])=>v.holes.push(circle(z,y,.6)));
      o.add(mesh(extX(v, .4), dk));
      const ft = rrect(16, 15, 1, -8, 31); ft.holes.push(rrect(1.2, 3.5, .6, -6, 27)); ft.holes.push(rrect(1.2, 3.5, .6, -12, 34));
      const f = mesh(extY(ft, .4), dk); f.position.y = -26.4; o.add(f);
      P("1", o, [-3.2,0,0], [-17,0,-6]); }
    /* 6: defletor intermediário */
    { const s = poly([[34,-38],[-34,-38],[-34,-26],[-20,-24],[-14,-28],[0,-25],[14,-28],[34,-24]]); s.holes.push(circle(-20,-31,.35)); s.holes.push(circle(20,-31,.35)); s.holes.push(circle(-28,-33,2));
      const o = wrap(mesh(extX(s, .25), sh)); o.add(box(3, .25, 68, sh, 1.5, -37.9, 0));
      P("6", o, [-.5,0,0], [-9,-4,0]); }
    [[-31,-20],[-31,20]].forEach(([y,z])=>{
      P("8", washer(V(-1,0,0), .75, .33, .15, zinc), [-.85,y,z], [-14,-4,0]);
      P("11", nut(V(-1,0,0), .3, .5, zinc), [-1.2,y,z], [-18,-4,0]); });
    /* 3: defletor esquerdo */
    { const s = poly([[-36,-24],[-22,-24],[-22,0],[-28,2],[-36,2]]); [[-26,30],[-10,30],[-26,23],[-10,23]].forEach(([y,z])=>s.holes.push(circle(-z,y,.35))); s.holes.push(circle(-33,0,.35));
      P("3", wrap(mesh(extX(s, .25), sh)), [-.5,0,0], [-14,0,6]); }
    [[-26,30],[-10,30],[-26,23],[-10,23]].forEach(([y,z])=>{
      P("8", washer(V(-1,0,0), .75, .33, .15, zinc), [-.85,y,z], [-20,0,6]);
      P("11", nut(V(-1,0,0), .3, .5, zinc), [-1.2,y,z], [-24,0,6]); });
    P("17", bolt(V(1,0,0), .3, 1.6, zinc, .55), [-.8,0,33], [-22,0,6]);
    /* 2 e 5: suportes da caixa de fusíveis */
    { const o = new THREE.Group(); const v = poly([[-12,-30],[2,-30],[2,-40],[-4,-46],[-12,-46]]); v.holes.push(circle(-5,-43,.35));
      o.add(mesh(extX(v, .3), dk)); o.add(box(5, 10, .3, dk, -2.5, -36, 0)); o.add(box(5, .3, 8, dk, -2.5, -44.6, -4));
      P("2", o, [-.8,0,0], [-20,-10,0]); }
    { const s = rrect(16, 18, 1, -4, -38); s.holes.push(rrect(1.2, 12, .6, -11, -38)); s.holes.push(rrect(1.2, 12, .6, 3, -38)); s.holes.push(rrect(10, 1.2, .6, -4, -30.5));
      s.holes.push(circle(4, -46, .35)); s.holes.push(circle(-5,-43,.35));
      P("5", wrap(mesh(extX(s, .3), dk)), [-1.4,0,0], [-30,-10,0]); }
    P("17", bolt(V(1,0,0), .3, 1.6, zinc, .55), [-1.5,-46,-4], [-40,-10,0]);
    P("9", wrap(bolt(V(1,0,0), .3, 1.25, zinc, .55), cylX(.75,.15,zinc,-.08)), [-1.5,-43,5], [-40,-10,0]);
    /* 12: tampa da caixa de fusíveis */
    { const o = new THREE.Group(), m = M.plastic();
      o.add(box(.3, 14, 12, m, 0, 0, 0)); o.add(box(4, .3, 12, m, 2, 7, 0)); o.add(box(.3, 5, 3, m, 0, 9, 5));
      P("12", o, [-4,-34,28], [-22,-6,4]); }
    [[-26,26.5],[-28,32]].forEach(([y,z])=>P("9", wrap(bolt(V(1,0,0), .3, 1.25, zinc, .55), cylX(.75,.15,zinc,-.08)), [-4.3,y,z], [-32,-6,4]));
  }});
