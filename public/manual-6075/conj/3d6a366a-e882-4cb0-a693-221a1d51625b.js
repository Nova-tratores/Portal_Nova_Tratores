/* interruptores */
REG({ id:"3d6a366a-e882-4cb0-a693-221a1d51625b",
  onde:"Espalhados pelo posto do operador, em posições aproximadas: interruptor combinado na coluna de direção, partida, luzes e advertência no painel, interruptores de freio e embreagem nos pedais, de neutro na tampa da transmissão e a sirene de ré atrás.",
  cam:[1.1,.6,1.0],
  fonte:"O Manual de Serviço não traz a montagem destes interruptores (cita-os no esquema do chicote, p. 358). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Interruptor combinado", d:"Interruptor combinado (19) na coluna de direção com dois parafusos Allen M6x16 (17).", refs:["19","17"]},
    {t:"Painel", d:"Interruptor de partida (18) com a chave (16), interruptor de luzes (21) e interruptor de advertência (15) encaixados no painel.", refs:["18","16","21","15"]},
    {t:"Interruptores de freio", d:"Interruptores do freio (4) no suporte dos pedais, com as arruelas (2) dos dois lados da chapa.", refs:["4","2"]},
    {t:"Interruptores de embreagem", d:"Interruptores de embreagem (5): um no suporte do reverso (14), preso com parafusos M6x20 (13); um no suporte (8), preso com parafusos M8 x 25 (11); fixe cada um com parafusos M4 (1), arruelas (3, 7) e porcas (12).", refs:["5","14","13","8","11","1","3","7","12"]},
    {t:"Neutro", d:"Interruptor de neutro (6) rosqueado na tampa da transmissão.", refs:["6"]},
    {t:"Sirene de ré", d:"Sirene de marcha ré (9) no suporte (10), preso com o parafuso flangeado M6 (20).", refs:["9","10","20"]}],
  build(P){
    const T = THREE, zn = M.zinc(), bk = M.plastic(), dk = M.dark(), st = M.steel();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    /* interruptor de embreagem 4 vias: êmbolo com coifa em -X, flange com 2 furos (parafusos em Z) */
    const sw5 = () => { const o = new T.Group();
      o.add(box(3, 2.6, 2.2, bk, 0, 0, 0));
      for(let k=0;k<4;k++) o.add(cylX(.8 - (k%2)*.12, .5, bk, -1.8 - k*.5, 0, 0));
      o.add(cylX(.35, .6, st, -4, 0, 0));
      o.add(box(1.6, 1.8, 1.8, bk, 2.2, 0, 0));
      const f = rrect(1.6, 5.6, .7, -.6, 0); f.holes.push(rrect(.5, 1, .25, -.6, 2)); f.holes.push(rrect(.5, 1, .25, -.6, -2)); o.add(place(mesh(extZ(f, .35), bk), 0, 0, -1.1));
      return o; };
    const holes5 = [[-.6,2],[-.6,-2]];
    const fix5 = (p, off, withNut, withScrew) => holes5.forEach(([hx,hy])=>{
      const x = p[0]+hx, y = p[1]+hy, z = p[2];
      if(withScrew) P("1", bolt(V(0,0,-1), .2, 2, zn, .35), [x,y,z+1.4], [off[0],off[1],off[2]+6]);
      P("7", washer(V(0,0,1), .55, .22, .09, zn), [x,y,z-1.2], [off[0],off[1],off[2]-3]);
      P("3", washer(V(0,0,1), .55, .28, .09, zn), [x,y,z-1.35], [off[0],off[1],off[2]-4.5]);
      if(withNut) P("12", nut(V(0,0,1), .2, .32, zn), [x,y,z-1.6], [off[0],off[1],off[2]-6]); });
    /* 19 interruptor combinado na coluna */
    { const o = new T.Group();
      o.add(annY(4.2, 2.6, 1.2, bk, 0, 0, 0)); o.add(box(6, 4, 5, bk, 0, -2.5, 0));
      o.add(box(5, .5, 7, bk, 0, -4.5, 0));
      const stalk = tube([[0,-1,3],[0,-.5,7],[-.5,0,12],[-1,.4,15]], .9, bk); o.add(stalk);
      [0,1,2].forEach(k=>{ const r = cylZ(1.05, .4, dk, -.5-k*.15, 0, 11.6+k*1.1); o.add(r); });
      o.add(tube([[2,-4,-2],[5,-6,-3],[6,-10,-2],[5,-12,0]], .35, M.hose())); o.add(box(2,2.4,1.6,bk,5,-13.2,0));
      const [g,c] = C(o); P("19", g, [c[0], 100+c[1], c[2]], [0,10,0]); }
    [-1.9,1.9].forEach(x=>P("17", G(cylY(.5,.6,zn,0,.3,0), cylY(.3,1.6,zn,0,-.8,0)), [x,96.2,-3.3], [0,16,-6]));
    /* painel: 18 partida + 16 chave, 21 luzes, 15 advertência (todos voltados para o operador, +X) */
    { const o = G(cylX(2.4, 3.2, bk, -1.6, 0, 0), cylX(2.8, .6, M.dark(), .2, 0, 0), cylX(1.2, .3, st, .65, 0, 0));
      o.add(tube([[-3.2,0,0],[-5,-1,1],[-6,-4,1],[-5,-7,0]], .35, M.hose())); o.add(box(1.8,2.2,1.6,bk,-5,-8.3,0));
      [[.8,.8],[-.8,.8],[0,-1]].forEach(([y,z])=>o.add(cylX(.2,.5,M.brass(),-3.4,y,z)));
      const [g,c] = C(o); P("18", g, [-16+c[0], 92+c[1], -14+c[2]], [8,0,0]); }
    P("16", G(box(.4, 3, 2.6, bk, 1.6, 0, 0), box(1.8, .9, .25, st, 0, 0, 0)), [-14.3,92,-14], [16,0,0]);
    { const o = G(cylX(1.9, 3, bk, -1.5, 0, 0), cylX(2.3, .5, M.dark(), .2, 0, 0), cylX(1.5, 1.4, bk, 1.1, 0, 0), box(1.0, 2.6, .6, bk, 1.4, 0, 0));
      o.add(box(2, 1, .6, bk, -3.6, -1.2, 0)); const [g,c] = C(o); P("21", g, [-16+c[0], 92, -6+c[2]], [8,0,0]); }
    { const o = G(box(3, 3.2, 2.2, bk, -1.5, 0, 0), box(.5, 3.8, 2.8, bk, .25, 0, 0), box(.5, 3, 2, M.red(), .7, 0, 0)); const [g,c] = C(o); P("15", g, [-16+c[0], 98, 14], [8,0,0]); }
    /* 4 interruptores do freio (dois) com arruelas 2 */
    [-20, -24].forEach((z,i)=>{ const o = G(cylX(.45, 2.4, st, -1.2, 0, 0), hexX(1.0, 1.2, zn), cylX(.85, 1.2, bk, 1.5, 0, 0), box(.8, 1.6, 1.4, bk, 2.4, 0, 0));
      o.add(tube([[2.8,0,0],[4.5,-.5,0],[6,-3,0]], .3, M.hose())); o.add(box(1.8, 2.2, 1.4, bk, 6, -4.4, 0));
      const [g,c] = C(o); P("4", g, [-30+c[0], 60+c[1], z], [0,-4,-6-i*4]);
      [-31.6, -30.9].forEach((x,k)=>P("2", washer(V(1,0,0), 1.375, .75, .15, zn), [x,60,z], [k ? 3 : -3,-4,-6-i*4])); });
    /* 14 suporte do interruptor reverso + 5 nele + parafusos 13 */
    { const m = M.paint(), o = new T.Group();
      const v = rrect(4.5, 8, .5, 0, 0); v.holes.push(circle(0,2,.35)); v.holes.push(circle(0,-2,.35)); o.add(place(mesh(extZ(v, .35), m), 0, 0, 0));
      const s = rrect(4.5, 3, .4); s.holes.push(circle(0,.6,.35)); s.holes.push(circle(0,-.6,.35)); o.add(place(mesh(extX(s, .35), m), 2.1, -3, 1.5));
      const [g,c] = C(o); P("14", g, [-15+c[0], 78+c[1], 22+c[2]], [0,0,10]); }
    [.6,-.6].forEach(dz=>P("13", bolt(V(-1,0,0), .3, 2, zn, .55), [-12.5,75,23.4+dz], [6,0,10]));
    P("5", sw5(), [-15,78,21.0], [0,0,4]); fix5([-15,78,21.0], [0,0,4], true, false);
    /* 8 suporte (chapa dobrada) + 5 nele + parafusos 11 */
    { const m = M.paint(), o = new T.Group();
      const top = rrect(10, 5, .4, 0, 0); top.holes.push(circle(-3,1,.45)); top.holes.push(circle(-3,-1,.45)); o.add(place(mesh(extY(top, .35), m), 0, 0, 0));
      const side = rrect(4, 7, .4, 0, 0); side.holes.push(rrect(.6, 1.6, .3, 0, 1.6)); side.holes.push(rrect(.6, 1.6, .3, 0, -1.6)); o.add(place(mesh(extZ(side, .35), m), 6.8, -3.2, 2.5));
      o.add(box(2, .35, 5, m, 5, 0, 0));
      const [g,c] = C(o); P("8", g, [-22+c[0], 52+c[1], 28+c[2]], [0,6,8]); }
    [[-25,29],[-25,27]].forEach(([x,z])=>P("11", bolt(V(0,-1,0), .4, 2.5, zn, .75), [x,52.4,z], [0,12,8]));
    P("5", sw5(), [-18,49,30.6], [0,-2,6]); fix5([-18,49,30.6], [0,-2,6], false, false);
    /* terceiro interruptor de embreagem, avulso (posição estimada) */
    P("5", sw5(), [-24,64,-30], [0,0,-6]); fix5([-24,64,-30], [0,0,-6], true, true);
    /* 6 interruptor de neutro (vertical, na tampa da transmissão) */
    { const o = G(cylY(.8, 1.6, st, 0, -.8, 0), sphere(.5, st, 0, -1.6, 0), hexY(1.25, 1.0, zn), cylY(1.0, 1.4, bk, 0, 1.2, 0), box(.3, .9, .9, M.brass(), .4, 2.3, 0), box(.3, .9, .9, M.brass(), -.4, 2.3, 0));
      o.children[2].position.y = .5; P("6", o, [30,48,0], [0,8,0]); }
    /* 10 suporte da sirene + 20 parafuso + 9 sirene de ré (voltada para trás) */
    { const m = M.paint(), o = new T.Group();
      const s = poly([[0,0],[1.2,0],[1.2,6],[5,6],[5,7.2],[0,7.2]]); o.add(mesh(extZ(s, 4), m));
      const [g,c] = C(o); P("10", g, [104,58,0], [0,10,0]); }
    P("20", bolt(V(0,-1,0), .3, 1.25, zn, .55), [105.5,61.6,0], [0,16,0]);
    { const o = new T.Group();
      const horn = lathe([[1.5,0],[2.2,2],[3.4,4],[4.6,5.4],[4.8,5.8],[4.4,5.8],[3.0,4.3],[1.6,2.3],[1.2,0]], bk, 40); horn.rotation.z = -Math.PI/2; o.add(horn);
      o.add(box(4, 4.2, 4.2, bk, -2, 0, 0)); o.add(box(2, 1.6, 2.4, bk, -4.6, -.8, 0));
      o.add(box(.4, 5, 3, M.paint(), -3.4, 3.6, 0));
      [-1,1].forEach(s=>o.add(cylX(.35, 1.4, zn, -3.0, 4.5, s*.9)));
      const [g,c] = C(o); P("9", g, [107+c[0], 51+c[1], c[2]], [12,0,0]); }
  }});
