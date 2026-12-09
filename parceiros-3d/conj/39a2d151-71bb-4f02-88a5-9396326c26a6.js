/* estribo */
REG({ id:"39a2d151-71bb-4f02-88a5-9396326c26a6",
  onde:"Lado direito do trator, abaixo da plataforma do operador (como na foto do 6075 com toldo): escada de dois degraus presa em cima na plataforma e embaixo no suporte da escada.",
  cam:[-1,.45,1.3],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte inferior", d:"Prenda o suporte inferior (2) no trator com o parafuso M10 x 85 (3) atravessando as duas orelhas.", refs:["2","3"]},
    {t:"Escada no lugar", d:"Posicione a escada (1) apoiando o degrau de baixo sobre a barra do suporte (2).", refs:["1"]},
    {t:"Topo das laterais", d:"Em cima, um parafuso flangeado M8 x 20 (6) e porca flangeada (5) em cada lateral, prendendo na plataforma.", refs:["6","5"]},
    {t:"Degrau no suporte", d:"Dois parafusos de cabeça redonda M8 (4) pelos rasgos do degrau e do suporte, com porcas flangeadas (5) por baixo. Os rasgos permitem alinhar a escada antes do aperto final.", refs:["4","5"]}],
  build(P){
    const zinc = M.zinc();
    const fnut = (dir) => { const o = new THREE.Group(); const n = nut(V(0,1,0), .4, .7, zinc); n.position.y = .45; o.add(n); o.add(cylY(.85, .2, zinc, 0, .1, 0));
      o.quaternion.setFromUnitVectors(V(0,1,0), dir.clone().normalize()); return o; };
    /* 1: escada (duas laterais + dois degraus) */
    { const o = new THREE.Group(), m = M.color(0x1f2123,.35,.6), hole = M.color(0x0c0d0e,0,.9);
      const side = () => { const pts = [[0,-28],[9,-28],[9,-22],[6,20],[6.5,40],[1,40],[-.5,22],[-1,-10]];
        const s = poly(pts.map(([z,y])=>[-z,y])); s.holes.push(circle(-3.5,37,.45)); return s; };
      [-20,19.4].forEach(x=>{ const p = mesh(extX(side(), .6, .12), m); p.position.x = x; o.add(p); });
      const tread = (y, d) => { const s = rrect(39, d, 1.4, 0, -d/2-.5); s.holes.push(rrect(.8, 2.4, .3, -8, -6)); s.holes.push(rrect(.8, 2.4, .3, 8, -6));
        const t = mesh(extY(s, .4, .15), m); t.position.y = y; o.add(t);
        /* aba dobrada na frente */
        o.add(box(39, 2, .4, m, 0, y-.9, d+.3));
        /* anéis antiderrapantes */
        for(let i=0;i<5;i++) for(let j=0;j<2;j++){ const r = lathe([[.55,-.1],[1.45,0],[1.3,.35],[.95,.75],[.6,.7],[.55,-.1]], m, 20); r.position.set(-15+i*7.5, y+.4, 3.5+j*(d-7)); o.add(r); o.add(cylY(.56, .1, hole, -15+i*7.5, y+.42, 3.5+j*(d-7))); } };
      tread(-24.6, 17.5); tread(7.6, 14.5);
      P("1", o, [0,0,0], [0,0,0]); }
    /* 2: suporte inferior */
    { const o = new THREE.Group(), m = M.dark();
      const bar = rrect(30, 4.5, 1); bar.holes.push(rrect(2.6, .9, .45, -8, 0)); bar.holes.push(rrect(2.6, .9, .45, 8, 0));
      const b = mesh(extY(bar, .6, .05), m); b.position.set(0, -.6, 6); o.add(b);
      o.add(box(4, 4, 11, m, 0, -2.8, 1.5));
      const ear = poly([[-4,-5],[2,-5],[2,1],[0,6],[-3,6],[-6,2]]); ear.holes.push(circle(-2.5,3,.55));
      [-3.3,2.7].forEach(x=>{ const e = mesh(extX(ear, .6), m); e.position.set(x, -6, -6); o.add(e); });
      o.add(box(6.6, 4, .6, m, 0, -9, -3.5));
      P("2", o, [0,-24.6,0], [0,-14,0]); }
    /* 3: parafuso M10 x 85 nas orelhas */
    P("3", bolt(V(1,0,0), .5, 8.5, zinc, .85), [-4.4,-27.6,-3.5], [-16,-14,0]);
    /* 4: parafusos de cabeça redonda pelo degrau */
    [-8,8].forEach(x=>{ const o = new THREE.Group();
      o.add(lathe([[0,.45],[.5,.4],[.85,.2],[.9,0],[0,0]], zinc, 24));
      o.add(box(.8,.8,.8, zinc, 0, -.4, 0)); o.add(cylY(.4, 3, zinc, 0, -1.5, 0));
      P("4", o, [x,-24.2,6], [0,14,0]); });
    [-8].forEach(x=>{ P("5", fnut(V(0,-1,0)), [x,-25.2,6], [0,-30,0]); });
    [8].forEach(x=>{ P("5", fnut(V(0,-1,0)), [x,-25.2,6], [0,-30,0]); });
    /* 6: parafusos flangeados no topo das laterais */
    [[-20,-1],[20,1]].forEach(([x,sd])=>{ const g = wrap(bolt(V(-sd,0,0), .4, 2, zinc, .65), cylX(.8, .2, zinc, sd*.1));
      P("6", g, [sd*20, 37, 3.5], [sd*12,0,0]);
      P("5", fnut(V(-sd,0,0)), [sd*19.4, 37, 3.5], [-sd*8,0,0]); });
  }});
