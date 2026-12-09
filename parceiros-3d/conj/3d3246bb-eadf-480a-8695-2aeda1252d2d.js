/* ECU e buzina - 6075 P1 */
REG({ id:"3d3246bb-eadf-480a-8695-2aeda1252d2d", modelo:"P1", onde:"Debaixo do capô: o controlador KKFM e a ECU da EGR presos no suporte EGR/ECU junto ao chicote do motor; a buzina fica na frente, no suporte próprio.", cam:[-.8,.5,1.2],
  fonte:"O manual de serviço da linha 6000 explica que a válvula EGR é comandada pela ECU (p. 146) e lista ECU defeituosa e circuito KSB no diagnóstico (p. 387), mas não traz a montagem nem torques destas peças. Passos pela ordem do desenho. Tamanhos aproximados pelo desenho.",
  numDesenho:{"A1":"1","A2":"3","A4":"4","A6":"8"},
  steps:[
    {t:"Controlador KKFM", d:"Fixe o controlador (A1) no suporte com os parafusos flangeados M6 (A8) e ligue o conector.", refs:["A1","A8"]},
    {t:"ECU da EGR", d:"Monte a ECU da EGR (A2) com arruelas de trava (A4), arruelas lisas (A5) e porcas (A3). Ligue os dois conectores.", refs:["A2","A4","A5","A3"]},
    {t:"Suporte da buzina", d:"Fixe o suporte da buzina (A7) com os parafusos M6 (A8).", refs:["A7","A8"]},
    {t:"Buzina", d:"Prenda a buzina (A6) no suporte com parafuso (A8) e arruela de trava (A4). Ligue o fio e teste.", refs:["A6","A8","A4"]}],
  build(P){
    const zn = M.zinc(), pl = M.plastic(), st = M.steel();
    /* A1 controlador KKFM */
    { const o = new THREE.Group(); o.add(rbox(13, 4, 8, .5, M.color(0x2a2c2e,.1,.6)));
      o.add(rbox(3, 3, 4, .3, pl)); o.children[1].position.set(-7.4, 0, 0);
      o.add(box(2, 2, 2.6, M.color(0x777777,.5,.5), -8.6, 0, 0));
      [[4,-4.6],[-3,-4.6]].forEach(([x,z])=>{ const f = box(3, .4, 2, pl, x, -1.8, z); o.add(f); });
      P("A1", o, [-14,0,0], [0,6,0]); }
    [[-10,-4.6],[-17,-4.6]].forEach(([x,z])=>P("A8", bolt(V(0,-1,0), .3, 1.25, zn, .55), [x,-1.2,z], [0,14,0]));
    /* A2 ECU da EGR */
    { const o = new THREE.Group(); o.add(rbox(11, 9, 3, .6, M.color(0x1c1e20,.2,.5)));
      o.add(box(6, 4, .2, M.color(0x111111,.1,.3), 0, .5, 1.55));
      [[-6.2,3.4],[6.2,-3.4]].forEach(([x,y])=>o.add(box(1.6, 1.6, .5, M.dark(), x, y, -1)));
      o.add(tube([[-4,-4.6,0],[-4,-7,0],[-2,-9,0],[2,-9,0]], .5, M.wire(0x1b1b1b), 20));
      [[-.5,-9.4],[3,-9]].forEach(([x,y])=>{ const c = rbox(2.4, 2, 2.6, .3, pl); c.position.set(x,y,0); o.add(c); });
      P("A2", o, [10,2,0], [0,8,0]); }
    [[3.8,5.4],[16.2,-1.4]].forEach(([x,y])=>{ P("A4", torus(.42,.1, zn, "z"), [x,y,-1.9], [0,8,-4]);
      P("A5", washer(V(0,0,-1), .5, .27, .1, zn), [x,y,-1.75], [0,8,-3]);
      P("A3", nut(V(0,0,1), .17, .25, zn), [x,y,-2.3], [0,8,-6]); });
    /* A7 suporte da buzina */
    { const o = new THREE.Group(); const s = poly([[0,0],[3,0],[3,12],[0,12]]); s.holes.push(circle(1.5,9,.35)); s.holes.push(circle(1.5,6,.35));
      o.add(mesh(extZ(s, .3, .03), st)); o.add(box(6, .3, 3, st, -1.5, .15, 1.5));
      P("A7", o, [20,-20,0], [8,0,0]); }
    [[21.5,-11],[21.5,-14]].forEach(([x,y])=>P("A8", bolt(V(0,0,-1), .3, 1.25, zn, .55), [x,y,.6], [8,0,6]));
    /* A6 buzina */
    { const o = new THREE.Group(); o.add(lathe([[0,0],[4.6,0],[4.8,.6],[4.4,2.6],[2,3.2],[0,3.2]], M.color(0x202224,.2,.5), 36)); o.children[0].rotation.x = Math.PI/2;
      o.add(cylZ(.6, .8, zn, 0, 0, .4)); const b = box(9, 1.6, .3, st, 5, 0, -.2); o.add(b);
      P("A6", o, [11,-19.5,1], [-6,-4,6]); }
    P("A4", torus(.42,.1, zn, "z"), [19.5,-19.5,.5], [-2,-4,4]);
  }});
