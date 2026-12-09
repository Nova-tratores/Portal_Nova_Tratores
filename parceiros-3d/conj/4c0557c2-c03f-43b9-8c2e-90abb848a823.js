/* tanque de combustível */
REG({ id:"4c0557c2-c03f-43b9-8c2e-90abb848a823",
  onde:"Lado esquerdo do trator, abaixo da plataforma do operador (o manual diz: abaixo do painel do suporte de montagem), com o bocal na frente; os suportes traseiros prendem na carcaça por prisioneiros e também seguram a escada.",
  cam:[-.6,.75,1.4],
  fonte:"Remoção, características e instruções de serviço: \"Tanque de combustível\", Manual de Serviço Linha 6000, p. 155. Montagem dos suportes e protetores pela ordem do desenho do catálogo (o manual não traz torques deste conjunto).",
  steps:[
    {t:"Desligar a bateria", d:"O manual pede: tire primeiro o cabo do terminal negativo e depois o do positivo. Remova o painel da portinhola (p. 155).", refs:[]},
    {t:"Drenar", d:"Drene o tanque completamente pelo plugue de drenagem. O parafuso borboleta (22) com arruela de borracha (25) fica no canto inferior esquerdo e serve de coletor de água e sujeira (p. 155).", refs:["22","25"]},
    {t:"Suportes na carcaça", d:"Prisioneiros M10 (29) na carcaça; suporte do tanque e escada (6) e suporte traseiro (5) presos com porcas flangeadas M10 (30). Tirante frontal (7) com parafusos M10 x 20 (20).", refs:["29","6","5","30","7","20"]},
    {t:"Coxins e placa traseira", d:"Coxins (13, 16, 21 e 28) nos pontos de apoio; placa de suporte traseira (27) com parafusos M6 (24).", refs:["13","16","21","28","27","24"]},
    {t:"Tanque no lugar", d:"Assente o tanque plástico (4) sobre os coxins. O manual pede para evitar que elementos quentes encostem no tanque (p. 155).", refs:["4"]},
    {t:"Cintas", d:"Cinta dianteira (8) e tirante traseiro (1) por cima do tanque. Ponta interna presa com pino 8 x 86 (23), arruelas (15) e contrapino (14); ponta externa com porca flangeada M8 (18).", refs:["8","1","23","15","14","18"]},
    {t:"Protetores", d:"Proteção dianteira (3) e as duas proteções intermediárias (9 e 2) por baixo, com parafusos M6 x 16 (11) e arruelas (12).", refs:["3","9","2","11","12"]},
    {t:"Bocal", d:"Filtro de sucção (19) no bocal e tampa (17), que tem respiro e junta; parafuso M6 x 10 (26) no bocal. Ligue as mangueiras com as braçadeiras. Se o filtro interno estiver obstruído, limpe-o; confira se a boia está bem posicionada (p. 155).", refs:["19","17","26"]}],
  build(P){
    const zinc = M.zinc(), rub = M.rubber(), dark = M.dark();
    /* chapas das proteções: pretas com pintura epóxi, como nas fotos (por baixo da plataforma tudo é preto) */
    const bsheet = () => M.color(0x1e2022,.3,.55);
    const band = (pts, w) => { const L = [], R = [];
      pts.forEach((p,i)=>{ const a = pts[Math.max(0,i-1)], b = pts[Math.min(pts.length-1,i+1)];
        let dx = b[0]-a[0], dy = b[1]-a[1]; const l = Math.hypot(dx,dy)||1; dx/=l; dy/=l;
        L.push([p[0]-dy*w/2, p[1]+dx*w/2]); R.push([p[0]+dy*w/2, p[1]-dx*w/2]); });
      return poly(L.concat(R.reverse())); };
    const ZI = -17, ZO = 17;
    /* 4: tanque plástico */
    { const o = new THREE.Group(), m = M.color(0x1d1f20, 0, .55);
      /* polietileno soprado: cantos bem arredondados (bisel de 2 cm) */
      const seg = (x0, x1, y0, y1, z0, z1, r) => { const g = mesh(extX(rrect(z1-z0-4, y1-y0-4, r-1.5, -(z0+z1)/2, (y0+y1)/2), x1-x0-4, 2), m); g.position.x = x0+2; o.add(g); };
      seg(-55,-14,-20,20,ZI,ZO,5); seg(-15,31,-17,20,ZI,ZO,5); seg(30,55,-24,12,ZI,15,5);
      /* vincos das cintas e da lateral */
      [-25,38].forEach(x=>o.add(box(5, .4, 30, M.plastic(), x, x<0?20.6:12.6, 0)));
      o.add(box(30, 4, .4, M.plastic(), -35, -4, ZO+.6)); o.add(box(30, 4, .4, M.plastic(), 10, -2, ZO+.6));
      /* flange da boia */
      o.add(cylY(5.5, 1, zinc, 0, 20.9, 0)); o.add(cylY(3.5, 1.4, M.plastic(), 0, 21.6, 0));
      /* bocal */
      const neck = lathe([[3.2,0],[3.6,4],[4.4,6.5],[4.6,9],[4.6,10],[0.01,10]], m, 30); const nk = wrap(neck); nk.position.set(-49, 19, 9); nk.rotation.z = .35; o.add(nk);
      /* dreno: ressalto embaixo */
      o.add(cylY(2, 1, m, -40, -20.3, 10));
      /* placa "MSTAR" (relevo) */
      o.add(box(10, 6, .3, M.plastic(), 48, -12, 15.4));
      P("4", o, [0,0,0], [0,0,0]); }
    /* 19 filtro de sucção e 17 tampa */
    { const o = new THREE.Group(); o.add(cylY(3.4, 1, M.plastic(), 0, 0, 0));
      const sc = mesh(new THREE.CylinderGeometry(3, 2.6, 12, 20, 1, true), M.color(0x666b6e, .5, .5)); sc.position.y = -6.5; o.add(sc);
      o.add(cylY(2.6, .4, M.plastic(), 0, -12.5, 0)); rot(o, 0, 0, 20);
      P("19", o, [-52.3,27.8,9], [-8,22,0]); }
    { const o = new THREE.Group(), m = M.plastic();
      o.add(cylY(5.4, 2, m, 0, 1, 0)); o.add(cylY(4.8, 1, m, 0, 2.5, 0));
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; o.add(box(.8, 1.8, .8, m, Math.cos(a)*5.3, 1, Math.sin(a)*5.3)); }
      o.add(tube([[5,1,0],[6.5,0,1],[6.8,-3,2]], .12, M.color(0x111111), 20)); rot(o, 0, 0, 20);
      P("17", o, [-52.6,28.6,9], [-12,40,0]); }
    P("26", bolt(V(0,-1,0), .3, 1, zinc, .5), [-44,20.5,13.5], [0,30,4]);
    /* 22 dreno e 25 arruela de borracha */
    { const o = new THREE.Group(); o.add(cylY(.8, 1.6, zinc, 0, .8, 0)); o.add(box(3, 1.6, .4, zinc, 0, -.8, 0)); o.add(cylY(.6, .4, zinc, 0, -.1, 0));
      P("22", o, [-40,-22.6,10], [0,-30,0]); }
    P("25", annY(1.5, .8, .3, rub), [-40,-21.1,10], [0,-22,0]);
    /* 6: suporte do tanque e da escada */
    { const o = new THREE.Group();
      const f = rrect(16, 18, 1, -48, 2); [[43,-4],[53,-4],[43,8],[53,8]].forEach(([x,y])=>f.holes.push(circle(x,y,.55)));
      const fl = poly([[40,-8],[56,-8],[56,11],[40,11]]); [[43,-4],[53,-4],[43,8],[53,8]].forEach(([x,y])=>fl.holes.push(circle(x,y,.55)));
      o.add(mesh(extZ(fl, .5, .05), dark));
      o.add(box(50, 4, 3, dark, 15, -19.5, 1.5)); o.add(box(4, 12, 3, dark, 42, -13, 1.5));
      const sh = mesh(extY(rrect(20, 12, .8, 15, -6), .4), dark); sh.position.y = -17.9; o.add(sh);
      o.add(box(6, 6, .5, dark, -8, -24, .25));
      P("6", o, [0,0,-23], [0,0,-24]); }
    /* 5: suporte traseiro */
    { const o = new THREE.Group();
      const fl = rrect(24, 18, 1, 0, 0); [[-7,-4],[7,-4],[-7,5],[7,5]].forEach(([x,y])=>fl.holes.push(circle(x,y,.55)));
      o.add(mesh(extZ(fl, .5, .05), dark));
      const pl = mesh(extY(rrect(24, 26, 1, 0, -12), .5, .05), dark); pl.position.y = -9.5; o.add(pl);
      [-1.6,1.6].forEach(dx=>{ const e = poly([[-1,0],[1,0],[1,3],[0,4],[-1,3]]); e.holes.push(circle(0,2.6,.45)); const em = mesh(extX(e, .4), dark); em.position.set(-6+dx, -7.7, 4.8); o.add(em); });
      o.add(box(4, 2, 4.3, dark, -6, -8.5, 2.6));
      P("5", o, [44,-15.5,-23], [0,-10,-24]); }
    /* 29 prisioneiros e 30 porcas */
    [[43,-4],[53,-4],[43,8],[53,8],[37,-19.5],[51,-19.5],[37,-10.5],[51,-10.5]].forEach(([x,y],i)=>{ const dy = i>3 ? -10 : 0;
      P("29", cylZ(.5, 3, zinc), [x,y,-23.8], [0,dy,-36]);
      P("30", wrap(nut(V(0,0,1), .5, 1, zinc), cylZ(1.05, .25, zinc, 0, 0, -.4)), [x,y,-22], [0,dy,-12]); });
    /* 7: tirante frontal (suporte em U) + 20 */
    { const o = new THREE.Group();
      o.add(box(6, 6, .4, dark, 0, 0, -1.8));
      [-2.8,2.8].forEach(x=>{ const e = poly([[0,-3],[-4.4,-3],[-4.4,-1.2],[-3,2],[0,3]]); e.holes.push(circle(-3.4,-2.6,.45)); const em = mesh(extX(e, .4), dark); em.position.x = x-.2; o.add(em); });
      o.add(cylX(.9, 5, rub, 0, 1.5, -.6));
      P("7", o, [-25,-12,-21.6], [0,0,-14]); }
    [[-26.5,-11.5],[-23.5,-11.5]].forEach(([x,y])=>P("20", wrap(bolt(V(0,0,-1), .5, 2, zinc, .85), cylZ(1.1, .2, zinc, 0, 0, .1)), [x,y+1,-23.1], [0,0,-6]));
    /* cintas: 8 dianteira (x=-25) e 1 traseira (x=38) */
    const strap = (top, bot) => { const pts = [[-18,bot],[-18,top-2],[-15,top+.4],[15,top+.4],[18,top-2],[18,bot+1],[17.5,bot-.5]].map(([z,y])=>[-z,y]);
      const o = wrap(mesh(extX(band(pts, .3), 4), M.black())); o.children[0].position.x = -2;
      o.add(cylX(.7, 4, M.black(), 0, bot, -18.2)); o.add(cylY(.4, 2.5, zinc, 0, bot-1.2, 17.8)); return o; };
    P("8", strap(20.6, -14.6), [-25,0,0], [0,34,0]);
    P("1", strap(12.6, -20.6), [38,0,0], [0,34,0]);
    /* pinos 23, arruelas 15 e contrapinos 14 nas pontas internas */
    [[-25,-14.6],[38,-20.6]].forEach(([x,y],i)=>{ const ex = i ? [0,-10,-24] : [0,0,-14];
      P("23", wrap(cylX(.4, 8.6, zinc), cylX(.7, .4, zinc, -4.3)), [x,y,-18.2], [ex[0]-14, ex[1], ex[2]]);
      P("15", washer(V(-1,0,0), 1.25, .43, .3, zinc), [x-3.4,y,-18.2], [ex[0]-8, ex[1], ex[2]]);
      P("15", washer(V(1,0,0), 1.25, .43, .3, zinc), [x+3.4,y,-18.2], [ex[0]+8, ex[1], ex[2]]);
      P("14", wrap(torus(.35, .08, zinc, "x"), cylZ(.08, 1.27, zinc, 0, -.3, 0)), [x+4,y,-18.2], [ex[0]+13, ex[1], ex[2]]); });
    /* porcas 18 nas pontas externas */
    P("18", wrap(nut(V(0,1,0), .4, .7, zinc), cylY(.85, .2, zinc, 0, -.35, 0)), [-25,-15.5,17.8], [0,-8,4]);
    P("18", wrap(nut(V(0,1,0), .4, .7, zinc), cylY(.85, .2, zinc, 0, -.35, 0)), [38,-21.5,17.8], [0,-8,4]);
    /* coxins */
    P("16", box(30, .5, 20, rub), [-34,-20.25,-2], [0,-12,0]);
    P("21", box(16, .5, 18, rub), [43,-24.25,-3], [0,-6,0]);
    P("13", box(18, .5, 11, rub), [15,-17.25,-17], [0,-4,-18]);
    P("13", box(14, .5, 10, rub), [44,-26.35,-3], [0,-40,0]);
    P("28", box(.5, 7, 7, rub), [48,4,-17.25], [0,0,-10]);
    P("28", box(.5, 7, 7, rub), [48,-13,-17.25], [0,0,-10]);
    /* 27 placa traseira + 24 */
    { const s = rrect(18, 14, .8, 0, 0); s.holes.push(rrect(12, 1.4, .7, 0, 3)); s.holes.push(rrect(12, 1.4, .7, 0, -3));
      const o = wrap(mesh(extY(s, .5, .05), bsheet())); o.add(box(18, 2, .4, bsheet(), 0, -.8, 7));
      P("27", o, [44,-26.1,-3], [0,-30,0]); }
    [[39,-10],[49,-10]].forEach(([x,z])=>P("24", wrap(bolt(V(0,0,-1), .3, 1.25, zinc, .55), cylZ(.75, .15, zinc, 0, 0, .08)), [x,-26.4,z+.4], [0,-30,-6]));
    /* 3: proteção dianteira (lateral externa + fundo) */
    { const o = new THREE.Group(), m = bsheet();
      const sd = poly([[-56,-21],[-14,-21],[-14,-6],[-22,2],[-56,2]]); [[-48,-14],[-48,-4],[-22,-14],[-22,-6]].forEach(([x,y])=>sd.holes.push(circle(x,y,.35)));
      const sm = mesh(extZ(sd, .3), m); sm.position.z = 17.9; o.add(sm);
      const bt = rrect(42, 22, .5, -35, -7); bt.holes.push(circle(-40,-10,1)); bt.holes.push(circle(-50,4,.35)); bt.holes.push(circle(-20,4,.35));
      const bm = mesh(extY(bt, .3), m); bm.position.y = -21.1; o.add(bm);
      P("3", o, [0,0,0], [0,-20,10]); }
    const scr = (dir) => bolt(dir, .3, 1.6, zinc, .55);
    const wsh = (dir) => washer(dir, .75, .32, .15, zinc);
    [[-48,-14],[-48,-4],[-22,-14],[-22,-6]].forEach(([x,y])=>{
      P("12", wsh(V(0,0,1)), [x,y,18.3], [0,-20,16]); P("11", scr(V(0,0,-1)), [x,y,18.4], [0,-20,22]); });
    [[-50,-4],[-20,-4]].forEach(([x,z])=>{
      P("12", wsh(V(0,-1,0)), [x,-21.2,z], [0,-30,10]); P("11", scr(V(0,1,0)), [x,-21.3,z], [0,-36,10]); });
    /* 9 e 2: proteções intermediárias */
    { const s = rrect(30, 30, .8, 0, 0); [[-10,-8],[10,-8],[-10,8],[10,8]].forEach(([x,y])=>s.holes.push(circle(x,y,.35)));
      const o = wrap(mesh(extY(s, .3), bsheet())); [[-10,-8],[10,-8],[-10,8],[10,8]].forEach(([x,y])=>o.add(box(4,.3,4, bsheet(), x, .25, -y)));
      P("9", o, [0,-17.9,0], [0,-20,0]); }
    [[-10,-8],[10,-8],[-10,8],[10,8]].forEach(([x,y])=>{
      P("12", wsh(V(0,-1,0)), [x,-18,-y], [0,-30,0]); P("11", scr(V(0,1,0)), [x,-18.1,-y], [0,-36,0]); });
    { const s = poly([[-7,-14],[7,-14],[7,6],[0,14],[-7,14]]); [[0,-8],[0,8]].forEach(([x,y])=>s.holes.push(circle(x,y,.35)));
      const o = wrap(mesh(extY(s, .3), bsheet())); [[0,-8],[0,8]].forEach(([x,y])=>o.add(box(4,.3,4, bsheet(), x, .25, -y)));
      P("2", o, [23,-17.9,0], [0,-20,0]); }
    [[0,-8],[0,8]].forEach(([x,y])=>{
      P("12", wsh(V(0,-1,0)), [23+x,-18,-y], [0,-30,0]); P("11", scr(V(0,1,0)), [23+x,-18.1,-y], [0,-36,0]); });
  }});
