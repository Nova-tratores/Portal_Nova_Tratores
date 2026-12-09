/* tirantes da TDP deslizante (IPTO) */
REG({ id:"f72ed28d-fb63-49f4-a4d0-eb5a5bb0677b",
  onde:"Do lado direito do banco: a alavanca (18) gira nas luvas (13, 14) presas no suporte do para-lama por pinos pivô transversais, e o tirante horizontal (15) vai para trás até a alavanca de engate da TDP na carcaça traseira.",
  cam:[-.5,.4,-1.3],
  fonte:"Folga livre da alavanca da TDP: Manual de Serviço Linha 6000, p. 63. O manual não traz a montagem destes tirantes; demais passos pela ordem do desenho do catálogo.",
  semModelo:{"12":"Adesivo de segurança (estrutura de proteção), não é peça mecânica. No desenho o nº 12 aparece sobre uma mola de tração, divergência do catálogo."},
  steps:[
    {t:"Luva principal", d:"Espaçador (16) no suporte e luva principal (13) no pino pivô (6).", refs:["16","13","6"]},
    {t:"Alavanca", d:"Mola (2) e alavanca (18) no encaixe de cima da luva; pino gancho (11) atravessado, com arruela (3) e contrapino (5). Luva plástica (17) na ponta.", refs:["2","18","11","3","5","17"]},
    {t:"Luva intermediária", d:"Segundo espaçador (16), luva intermediária (14) e pino pivô (6).", refs:["16","14","6"]},
    {t:"Tirante intermediário", d:"Tirante (1) entre os braços das duas luvas, com pinos (7), arruelas (8) e contrapinos (5).", refs:["1","7","8","5"]},
    {t:"Tirante horizontal", d:"Garfo do tirante horizontal (15) no braço de baixo da luva (14) com pino (7), arruela (8) e contrapino (5).", refs:["15","7","8","5"]},
    {t:"Tirante de giro e garfo", d:"Tirante de giro (10) na ponta do tirante horizontal; porca (9) e garfo de ajuste RD (4) ligado à alavanca da TDP com pino (7), arruela (8) e contrapino (5).", refs:["10","9","4","7","8","5"]},
    {t:"Folga livre", d:"Mantenha a folga livre de <em>21mm</em> no ponto extremo da alavanca IPTO ajustando as conexões telescópicas.", refs:["10","4","18"]}],
  build(P){
    const T = THREE, st = M.steel(), zn = M.zinc(), pt = M.black(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    const pin = (len) => G(cylZ(.5, len, st, 0, 0, -len/2), cylZ(.75, .35, st, 0, 0, .17));
    const clevis = (m) => { const f = new T.Shape(); f.moveTo(0,-1.1); f.lineTo(3,-1.1); f.lineTo(3,1.1); f.lineTo(0,1.1); f.closePath(); /* garfo: duas orelhas em Z */
      const o = new T.Group(); [-.8,.8].forEach(z=>{ const s = rrect(3, 2, 1, 1.5, 0); s.holes.push(circle(2.2,0,.52)); o.add(place(mesh(extZ(s, .5), m), 0, 0, z-.25)); });
      o.add(box(1, 2, 2.1, m, -.2, 0, 0)); return o; };
    /* 16 espaçadores e 6 pinos pivô */
    [[0,0],[0,-14]].forEach(([x,y],i)=>{
      P("16", G(cylZ(1.5, 3, st, 0, 0, 0), hexZ(1.9, 1.6, st)), [x,y,-5.5], [0,0,-8]);
      P("6", G(hexZ(2.0, 1.4, st), cylZ(1.25, 3, st, 0, 0, -2.2), cylZ(.9, 4, st, 0, 0, -5.5)), [x,y,4.4], [0,0,14]); });
    /* 13 luva principal */
    { const m = M.paint(), o = new T.Group();
      o.add(annZ(2.0, 1.3, 7.6, m, 0, 0, -3.8));
      o.add(cylY(1.35, 4, m, 0, 2.6, -1)); o.add(cylY(.8, .1, dk, 0, 4.62, -1));
      { const s = rrect(8, 2.2, 1.1, 3.4, 0); s.holes.push(circle(6.4,0,.52)); o.add(place(mesh(extZ(s, 1.0), m), 0, 0, 1.8)); }
      const [g,c] = C(o); P("13", g, c, [0,0,4]); }
    /* 18 alavanca dobrada + 17 luva plástica + 2 mola + 11 pino gancho */
    const L = [[0,1.4,-1],[0,9,-1],[2.5,11,-5],[4,17,-9],[3.5,22,-11],[3.5,31,-11],[5,36,-15],[5,47,-15]];
    { const o = G(tube(L, .8, M.black(), 120), cylY(.55, 2, zn, 5, 48, -15));
      o.add(cylZ(.25, 1.8, dk, 0, 3.2, -1));
      const [g,c] = C(o); P("18", g, c, [0,18,0]); }
    P("17", G(cylY(1.15, 9, M.plastic(), 0, 0, 0), cylY(1.0, .3, M.plastic(), 0, 4.6, 0)), [5,51.5,-15], [0,32,0]);
    P("2", spring(1.0, .12, 1.8, 4, zn), [0,4.6,-1], [0,10,0]);
    P("11", G(cylX(.3, 3.8, zn, 0, 0, 0), cylX(.5, .3, zn, -2, 0, 0), torus(.3,.07,zn,"z")), [.2,3.2,-1], [-8,6,0]);
    P("3", washer(V(1,0,0), .65, .32, .2, zn), [2.2,3.2,-1], [8,6,0]);
    P("5", rot(cotter(2.54, .24, zn), 0, 0, 0), [2.5,3.9,-1], [11,6,0]);
    /* 14 luva intermediária: braço para o tirante 1 e braço para baixo */
    { const m = M.paint(), o = new T.Group();
      o.add(annZ(2.0, 1.3, 7.6, m, 0, -14, -3.8));
      { const s = rrect(8, 2.2, 1.1, 3.4, 0); s.holes.push(circle(6.4,0,.52)); o.add(place(mesh(extZ(s, 1.0), m), 0, -14, 1.8)); }
      { const s = poly([[-1.2,0],[1.2,0],[.9,-7],[-.9,-7]]); s.holes.push(circle(0,-6,.52)); const a = mesh(extZ(s, 1.0), m); a.position.set(0,-14.5,-3.6); o.add(a); }
      const [g,c] = C(o); P("14", g, c, [0,-6,4]); }
    /* 1 tirante intermediário (dois garfos e luva roscada) */
    { const o = new T.Group(), top = clevis(st), bot = clevis(st);
      top.rotation.z = Math.PI/2; bot.rotation.z = -Math.PI/2; bot.position.set(0, -9.6, 0);
      o.add(top); o.add(bot); o.add(cylY(.45, 8, st, 0, -4.8, 0)); o.add(hexY(.75, 2.2, st)); o.children[3].position.y = -4.8;
      const g0 = new T.Group(); g0.add(o); o.position.set(0, 2.2, 0);
      const [g,c] = C(g0); P("1", g, [6.4,-7,2.3], [10,-3,10]); }
    /* pinos 7 / arruelas 8 / contrapinos 5 */
    const joint = (x, y, z, off) => {
      P("7", pin(2.6), [x,y,z+1.3], [off[0],off[1],off[2]+6]);
      P("8", washer(V(0,0,1), .85, .52, .15, zn), [x,y,z-1.35], [off[0],off[1],off[2]-4]);
      P("5", rot(cotter(2.54, .24, zn), 90, 0, 0), [x,y,z-1.6], [off[0],off[1],off[2]-7]); };
    joint(6.4,0,2.3,[10,4,4]); joint(6.4,-14,2.3,[10,-10,4]);
    /* 15 tirante horizontal com garfo, batente e luva de ponta */
    const A = V(0,-20.5,-3.1), B = V(46,-32,-3.1), d = B.clone().sub(A).normalize(), ang = Math.atan2(d.y, d.x);
    { const o = new T.Group();
      const cv = clevis(st); cv.rotation.z = ang + Math.PI; cv.position.copy(A).addScaledVector(d, 2.2); o.add(cv);
      const len = A.distanceTo(B) - 9; const r = cylX(.5, len, st); r.rotation.z = ang; r.position.copy(A).addScaledVector(d, 2.2 + len/2); o.add(r);
      const pl = box(.4, 4, 3, st); pl.rotation.z = ang; pl.position.copy(A).addScaledVector(d, 30); o.add(pl);
      const sl = cylX(.9, 4.5, st); sl.rotation.z = ang; sl.position.copy(B).addScaledVector(d, -4.6); o.add(sl);
      const [g,c] = C(o); P("15", g, c, [-4,-14,0]); }
    joint(A.x, A.y, A.z, [-4,-14,-3]);
    { const r = cylX(.5, 9, st); r.rotation.z = ang;
      const p = B.clone().addScaledVector(d, 2); P("10", G(r), [p.x,p.y,p.z], [8,-18,0]); }
    { const p = B.clone().addScaledVector(d, 5.5); const n = hexX(.95, .98, zn); n.rotation.z = ang; P("9", G(n), [p.x,p.y,p.z], [12,-20,0]); }
    { const cv = clevis(st); cv.rotation.z = ang; const p = B.clone().addScaledVector(d, 6.2); P("4", G(cv), [p.x,p.y,p.z], [18,-22,0]);
      const q = B.clone().addScaledVector(d, 8.4); joint(q.x, q.y, q.z, [18,-22,0]); }
  }});
