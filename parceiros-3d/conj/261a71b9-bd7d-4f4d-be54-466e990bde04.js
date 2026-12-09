/* figura 6075 P1 "Conjunto tipo Puxe para Parar" (o desenho mostra a alavanca da TDP com manopla KNOB PTO e tirantes) */
REG({ id:"261a71b9-bd7d-4f4d-be54-466e990bde04", modelo:"P1", onde:"Ao lado do assento do operador, sobre a carcaça traseira: alavanca da TDP com tirantes que descem até a embreagem da TDP.", cam:[.6,.5,1.3],
  fonte:"O nome da figura no catálogo é \"Conjunto tipo Puxe para Parar\", mas o desenho e as peças (KNOB PTO, luvas, tirante de giro, forquilha) são da alavanca da TDP. Folga livre da alavanca SLIPTO: 21 mm, ajustada pelos tirantes (Manual de Serviço Linha 6000, p. 63). O manual não traz a montagem passo a passo; a ordem segue o desenho.",
  numDesenho:{"A2":"1","A4":"3","A5":"4","A10":"5","A1":"6","A12":"7","A9":"8","A18":"9","A14":"11","A7":"12","A11":"14","A8":"15","A13":"18","A16":"19"},
  semModelo:{"A15":"Adesivo de estrutura de proteção (ROPS/FOPS) listado nesta figura, mas não aparece no desenho; não se sabe onde fica colado."},
  steps:[
    {t:"Luvas no eixo", d:"Monte a luva principal (A13) e a luva deslizante intermediária (A7) nos pinos pivô (A4).", refs:["A13","A7","A4"]},
    {t:"Alavanca", d:"Encaixe a alavanca (A2) na luva principal e trave com o pino (A3).", refs:["A2","A3"]},
    {t:"Tirante de giro", d:"Ligue as duas luvas com o tirante de rosca esquerda/direita (A5), usando arruelas (A11) e contrapinos (A18).", refs:["A5","A11","A18"]},
    {t:"Molas de retorno", d:"Prenda o suporte (A8) e engate a mola (A17) entre o suporte e a luva.", refs:["A8","A17"]},
    {t:"Tirante horizontal", d:"Ligue a ligação intermediária horizontal (A10) ao braço da luva de baixo. Rosqueie o tirante (A1), a porca (A12) e a forquilha (A9).", refs:["A10","A1","A12","A9"]},
    {t:"Forquilha", d:"Prenda a forquilha na alavanca da embreagem da TDP com o pino (A14), a arruela (A6) e o contrapino (A18).", refs:["A14","A6","A18"]},
    {t:"Regular", d:"Gire o tirante de giro (A5) até a folga livre na ponta da alavanca ficar em <em>21 mm</em> (p. 63). Coloque a manopla (A16).", refs:["A5","A16"]}],
  build(P){
    const st = M.steel(), zn = M.zinc(), pt = M.dark();
    const cotter = () => wrap(tube([[0,.5,0],[0,-.5,0]], .06, zn, 4));
    /* A13 luva principal com alavanca de cima */
    { const o = new THREE.Group(); o.add(cylZ(1.6, 6, st)); o.add(box(1, 4.5, .8, st, 1.6, -2.4, 2.6)); o.add(box(1.4, 1.4, 1.4, st, 0, 1.5, -1.6));
      P("A13", o, [0,0,0], [0,4,-8]); }
    { const o = new THREE.Group(); o.add(cylZ(1.6, 6, st)); o.add(box(1, 5, .8, st, 1.6, -2.6, 2.6)); o.add(box(4, .8, .8, st, -2, -1, -2.6));
      P("A7", o, [0,-9,0], [0,-4,-8]); }
    P("A4", wrap(cylZ(1.2, 8, st, 0,0,-1), cylZ(1.6,.8,st,0,0,-5.3)), [0,0,0], [0,4,-20]);
    P("A4", wrap(cylZ(1.2, 8, st, 0,0,-1), cylZ(1.6,.8,st,0,0,-5.3)), [0,-9,0], [0,-4,-20]);
    /* A2 alavanca */
    { const o = new THREE.Group(); o.add(tube([[0,0,0],[0,8,0],[2,14,-1],[4,22,-2],[4,40,-2]], .9, pt, 50));
      P("A2", o, [0,1.5,-1.6], [0,10,0]); }
    P("A3", cylX(.3, 4, zn), [0,3,-1.6], [-6,10,0]);
    P("A16", lathe([[0,0],[1.1,0],[1.6,2.5],[2.2,5],[1.6,6.5],[0,6.8]], M.black(), 28), [4,41.5,-3.6], [0,16,0]);
    /* A5 tirante de giro */
    { const o = new THREE.Group(); o.add(cylY(.5, 6, st)); o.add(hexY(.8, 1.5, st));
      [3.6,-3.6].forEach(y=>{ const f = box(1.4, 2, 1.2, st, 0, y, 0); o.add(f); });
      P("A5", o, [1.6,-4.6,2.6], [10,0,4]); }
    [[-.6],[-8.6]].forEach(([y])=>{ P("A11", washer(V(0,0,1), .95, .45, .3, zn), [1.6,y,3.4], [10,0,7]); P("A18", rot(cotter(),90,0,0), [1.6,y,4], [10,0,9]); });
    /* A8 suporte da mola e A17 mola */
    { const s = rrect(3, 8, .5); s.holes.push(circle(0,2.5,.4)); s.holes.push(circle(0,-2.5,.4));
      const o = wrap(mesh(extZ(s, .4), st), box(3,.4,3, st, 0,-4,1.5)); P("A8", o, [-6,-3,-4], [-10,0,-6]); }
    { const s = spring(.6, .12, 6, 14, M.color(0x3d4246,.6,.4)); s.rotation.z = Math.PI/2; P("A17", s, [-0.5,-.8,-3.6], [-6,4,-8]); }
    /* A10 ligação horizontal, A1 tirante, A12 porca, A9 forquilha */
    P("A10", wrap(tube([[0,0,0],[-6,-4,0],[-40,-20,0]], .55, st, 30), box(1.4,1.6,1.2, st, 0,0,0)), [-4,-10,-2.6], [-6,-6,0]);
    P("A1", cylX(.5, 10, st), [-48,-24,-2.6], [-14,-8,0]);
    P("A12", nut(V(1,0,0), .5, .9, zn), [-53.5,-26.4,-2.6], [-20,-9,0]);
    { const o = new THREE.Group(); o.add(box(2.6,2,1.8, st, 0,0,0)); o.add(box(2,2,.4, st, -2.2,0,.7)); o.add(box(2,2,.4, st, -2.2,0,-.7));
      P("A9", o, [-56,-27.5,-2.6], [-26,-10,0]); }
    P("A14", wrap(cylZ(.5, 3, zn), cylZ(.8,.4,zn,0,0,1.6)), [-58,-27.5,-2.6], [-32,-10,6]);
    P("A6", washer(V(0,0,1), .95, .5, .2, zn), [-58,-27.5,-4.3], [-32,-10,-6]);
    P("A18", cotter(), [-58,-27.5,-4.8], [-32,-10,-9]);
  }});
