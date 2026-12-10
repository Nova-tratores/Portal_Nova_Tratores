/* pedal da embreagem */
REG({ id:"d696e185-aacd-48bc-8222-d9b6700a875b",
  onde:"No lado esquerdo da coluna de direção: o pedal (1) fica pendurado no eixo transversal dos pedais (eixo Z), logo atrás do painel, com a sapata perto do piso; o tirante (12) desce para a frente, por dentro do capuz, até a alavanca de desacoplamento da embreagem.",
  cam:[-.4,.35,1.3],
  fonte:"Folga livre do pedal da embreagem: Manual de Serviço Linha 6000, p. 63. O manual não traz a desmontagem do pedal; demais passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Pedal no eixo", d:"Pedal (1) no eixo dos pedais com a arruela (2) e o anel trava (9) do lado de dentro.", refs:["1","2","9"]},
    {t:"Espaçador e mola", d:"Espaçador (8) e mola de torção (10) do lado de fora; a ponta da mola fica presa no pino especial (13) com a arruela (14).", refs:["8","10","13","14"]},
    {t:"Parafuso batente", d:"Parafuso M8x55 (11) com a porca (4) no batente do pedal.", refs:["11","4"]},
    {t:"Tirante no pedal", d:"Ponta de cima do tirante (12) no braço do pedal com o pino (6), arruela (7) e contrapino (5).", refs:["12","6","7","5"]},
    {t:"Tirante na embreagem", d:"Garfo de baixo do tirante na alavanca da embreagem com o pino (3), arruela (7) e contrapino (5).", refs:["3","7","5"]},
    {t:"Folga livre", d:"Meça a folga livre do curso do pedal (X) e ajuste as articulações do tirante: <em>X = 28,5 mm</em>.", refs:["12","1"]}],
  build(P){
    const T = THREE, st = M.steel(), zn = M.zinc(), pt = M.paint(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    /* 1 pedal */
    { const o = new T.Group(), m = pt;
      o.add(annZ(2.6, 1.45, 6, m, 0, 0, 0));
      o.add(annZ(3.0, 1.45, .6, m, 0, 0, 5.4));
      /* braço chato, extrudado em Z */
      const arm = new T.Shape(); /* braço pendurado: desce do eixo e curva para trás até a sapata */
      const L = [[1.2,-1],[1.8,-12],[2.8,-22],[5.2,-29],[6.8,-32.6]], R = [[-1.2,-1],[-1.0,-12],[-0.2,-22],[2.0,-30],[3.6,-34.4]];
      L.forEach(([x,y],i)=> i ? arm.lineTo(x,y) : arm.moveTo(x,y)); R.slice().reverse().forEach(([x,y])=>arm.lineTo(x,y)); arm.closePath();
      o.add(place(mesh(extZ(arm, 1.4, .1), m), 0, 0, 2.3));
      /* orelha de cima para o tirante */
      { const s = rrect(2.8, 6, 1.4, 0, 2.6); s.holes.push(circle(0,4.2,.55)); o.add(place(mesh(extZ(s, 1.0, .05), m), 1.2, 0, 5.4)); }
      /* batente com furo roscado */
      { const s = rrect(2.6, 2.2, .3); s.holes.push(circle(0,0,.42)); const b = mesh(extX(s, .5), m); b.position.set(-1.4,-9,3.0); o.add(b); }
      /* sapata de borracha */
      { const pad = new T.Group(); pad.add(box(2.2, 9, 8, M.rubber(), 0, 0, 0));
        for(let i=0;i<3;i++) for(let j=0;j<5;j++){ const n = cylX(.45, .4, M.rubber(), -1.2, -3+i*3, -3.2+j*1.6); pad.add(n); }
        pad.position.set(6.4,-35.2,3.0); pad.rotation.z = 2.2; /* cravos da borracha virados para o pé (para trás e para cima) */ o.add(pad); }
      const [g,c] = C(o); P("1", g, c, [0,0,0]); }
    P("2", annZ(2.2, 1.43, .25, zn), [0,0,-.35], [0,0,-6]);
    P("9", torus(1.55, .08, zn, "z"), [0,0,-.75], [0,0,-10]);
    P("8", annZ(2.5, 1.41, 2.1, st), [0,0,6.1], [0,0,6]);
    { const sp = rot(spring(2.2, .22, 3.0, 4, M.dark()), 90, 0, 0); const o = G(sp);
      o.add(tube([[2.2,0,0],[3.4,-.6,0],[4.6,-2,0]], .22, M.dark()));
      o.add(tube([[-2.2,0,-3],[-3.6,1.2,-3.2],[-3.8,2.8,-3.2]], .22, M.dark()));
      P("10", G(o), [0,0,8.4], [0,0,14]); }
    P("13", G(cylZ(.18, 2.1, zn, 0, 0, 0), sphere(.28, zn, 0, 0, 1.0)), [-2.8,-3.0,7.4], [0,-2,12]);
    P("14", annZ(.62, .31, .15, zn), [-2.8,-3.0,6.3], [0,-2,9]);
    P("11", bolt(V(-1,0,0), .4, 5.5, zn, .7), [2.6,-9,3.7], [-14,0,-14]);
    P("4", nut(V(1,0,0), .4, .66, zn), [-2.25,-9,3.7], [-9,0,-14]);
    /* 12 tirante da embreagem (com luva de regulagem): desce para a frente, por dentro do capuz, até a alavanca da embreagem */
    { const o = new T.Group(), a = V(1.2,4.2,6.9), b = V(-15,-36,6.9), d = b.clone().sub(a).normalize();
      const q = new T.Quaternion().setFromUnitVectors(V(0,1,0), d);
      const seg = (r, t0, t1, m, hex) => { const g = hex ? hexY(r, (t1-t0)*a.distanceTo(b), m) : cylY(r, (t1-t0)*a.distanceTo(b), m);
        g.quaternion.copy(q); g.position.copy(a.clone().lerp(b, (t0+t1)/2)); o.add(g); };
      { const s = rrect(2, 6, 1, 0, -1.5); s.holes.push(circle(0,0,.5)); const tab = mesh(extZ(s, .5), st); tab.position.copy(a); tab.position.z -= .25;
        tab.rotation.z = Math.atan2(d.y, d.x) + Math.PI/2; o.add(tab); }
      seg(.55, .08, .22, st); seg(.8, .22, .42, st); seg(.85, .42, .45, st, true); seg(.5, .45, .52, zn);
      seg(.85, .52, .55, st, true); seg(.8, .55, .78, st);
      o.add(tube([[...a.clone().lerp(b,.78).toArray()],[...a.clone().lerp(b,.85).toArray()],[b.x+1,b.y-4,b.z],[b.x+1,b.y-11,b.z]], .55, st));
      { const f = new T.Shape(); f.moveTo(-1,0); f.lineTo(1,0); f.lineTo(1,-3.4); f.lineTo(.45,-3.4); f.lineTo(.45,-.8); f.lineTo(-.45,-.8); f.lineTo(-.45,-3.4); f.lineTo(-1,-3.4); f.closePath();
        const m = mesh(extX(f, 1.6, .05), st); m.position.set(b.x+.2, b.y-11, b.z); o.add(m); }
      const [g,c] = C(o); P("12", g, c, [10,-10,8]); }
    /* pinos das pontas */
    P("6", G(cylZ(.48, 2.5, st, 0, 0, 1.25), cylZ(.75, .4, st, 0, 0, -.2)), [1.2,4.2,5.2], [0,8,-10]);
    P("7", washer(V(0,0,1), .62, .32, .09, zn), [1.2,4.2,7.25], [0,8,8]);
    P("5", cotter(2.54, .24, zn), [1.2,5.0,7.5], [0,12,10]);
    const bz = 6.9, bx = -13.2, by = -48.7;
    P("3", G(cylZ(.48, 2.6, st, 0, 0, -1.3), cylZ(.75, .4, st, 0, 0, .2)), [bx,by,bz+1.3], [10,-10,18]);
    P("7", washer(V(0,0,-1), .62, .32, .09, zn), [bx,by,bz-1.35], [10,-10,-4]);
    P("5", cotter(2.54, .24, zn), [bx,by+.8,bz-1.65], [10,-10,-8]);
  }});
