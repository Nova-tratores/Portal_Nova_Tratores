/* Conjunto Do Tanque — 6075 P1 (6075G90) */
REG({ id:"4776d672-38a9-467a-b653-a2913015ec59", modelo:"P1",
  onde:"Tanque de combustível plástico montado abaixo do painel do suporte, entre o motor e o posto do operador; apoiado em suportes com borrachas embaixo e preso por cima.",
  cam:[-1,.7,1.1],
  fonte:"Desenho 6075G90 do catálogo P1. Descrição, remoção e cuidados: Manual de Serviço Linha 6000, p. 155 (tanque plástico, bóia elétrica na tampa superior, parafuso borboleta de dreno no canto inferior esquerdo, filtro adicional) e p. 154 (lista dos componentes); sangria do filtro e banjo: p. 56. Sem torques no manual. Capacidade 90 L (ficha técnica): tanque modelado com ~42 x 48 x 56 cm. Os dois códigos de tanque (A11 e A17) têm a mesma forma por fora; A17 aparece como alias. Qual suporte inferior fica em cada canto é suposição pelo nome.",
  alias:{"A17":["A11"]},
  numDesenho:{"A11":"9","A17":"9","A23":"26","A2":"6","A31":"29","A22":"31","A15":"18","A32":"27","A3":"5","A8":"8","A19":"12","A4":"3","A29":"15"},
  steps:[
    {t:"Suportes de baixo", d:"Prenda os seis suportes inferiores (A7, A26, A14, A21, A20, A30) com os parafusos M8 (A8, A9) e coloque as borrachas inferiores (A13, A25).", refs:["A7","A26","A14","A21","A20","A30","A8","A9","A13","A25"]},
    {t:"Tanque", d:"Coloque a base de montagem (A1) e apoie o tanque (A11; o outro código, A17, monta igual). Evite que peças quentes encostem no tanque (p. 155).", refs:["A1","A11","A17"]},
    {t:"Fixação de cima", d:"Borrachas superiores (A28, A10), suporte dianteiro superior (A24) e suporte traseiro superior (A27) com parafusos M10 (A12) e M6 (A16). No manual, as correias do topo seguram o tanque (p. 155).", refs:["A28","A10","A24","A27","A12","A16"]},
    {t:"Bóia e passa-fios", d:"Instale o sensor de nível (A31) com o filtro pescador (A33) na tampa de cima, bóia bem posicionada (p. 155); passe o fio pelo passa-fios (A19).", refs:["A31","A33","A19"]},
    {t:"Dreno e torneira", d:"Parafuso borboleta do dreno (A15) no canto inferior esquerdo. Torneira (A32) com arruelas de cobre (A18); se vazar, aplique selante e reaperte (p. 155).", refs:["A15","A32","A18"]},
    {t:"Linha de combustível", d:"Tubo banjo (A22) com parafuso banjo (A3), arruela de selagem (A5), arruelas de borracha (A4) e arruela lisa (A6). Depois sangre o ar pelo banjo do filtro (p. 56).", refs:["A22","A3","A5","A4","A6"]},
    {t:"Filtro e tampa", d:"Filtro do bocal (A2) no gargalo e tampa (A23), que tem respiro e junta (p. 155). Suporte do maxifuse (A29) no lugar.", refs:["A2","A23","A29"]}],
  build(P){
    const LX = 42, LY = 48, LZ = 56, zn = M.zinc(), st = M.dark(), rb = M.rubber();
    const tk = M.color(0x1e2022, 0, .7);
    /* tanque */
    { const o = new THREE.Group();
      o.add(rbox(LX, LY, LZ, 6, tk));
      /* costura do molde */
      const sm = mesh(extY(rrect(LX+1.6, LZ+1.6, 6.5), 1.2, .3), tk); sm.position.y = 10; o.add(sm);
      /* rebaixos nas laterais */
      [LZ/2, -LZ/2].forEach(z=>{ const r = rbox(26, 20, 2, 4, tk); r.position.set(0, -6, z*.99); o.add(r); });
      /* gargalo e flange do sensor */
      o.add(cylY(4.4, 4, tk, -8, LY/2+1.5, 14)); o.add(cylY(5.2, .8, tk, -8, LY/2+3.2, 14));
      o.add(cylY(5.2, 1.2, tk, 6, LY/2+.4, -12));
      /* bossa da torneira e dreno */
      o.add(cylY(2.2, 2, tk, -12, -LY/2-.6, 0)); o.add(cylY(1.8, 2, tk, -14, -LY/2-.6, LZ/2-7));
      P("A11", o, [0,0,0], [0,0,0]); }
    /* base de montagem (tira de espuma) */
    P("A1", rbox(30, 1, 6, .4, rb), [0,-LY/2-1.2,-LZ/2+12], [0,-30,0]);
    /* tampa */
    { const o = new THREE.Group(); const c = lathe([[0,0],[5.6,0],[5.8,.8],[5.6,2.6],[4.6,3.4],[0,3.5]], M.black(), 40); o.add(c);
      [0,1,2,3,4,5].forEach(i=>{ const a = i*Math.PI/3; o.add(box(1.2,2.2,.8, M.black(), Math.cos(a)*5.5, 1.4, Math.sin(a)*5.5)); });
      o.add(box(7, 1.2, 1.6, M.black(), 0, 3.8, 0));
      P("A23", o, [-8,LY/2+3.6,14], [0,40,0]); }
    /* filtro do bocal */
    { const o = new THREE.Group(); const s = lathe([[3.6,0],[3.6,14],[4.3,14],[4.3,15],[3.2,15],[3.2,0]], M.color(0x2a2a2a,0,.7), 32); o.add(s);
      [2,5,8,11].forEach(y=>o.add(torus(3.6,.18,M.plastic()).translateY(y)));
      P("A2", o, [-8,LY/2-11,14], [0,28,0]); }
    /* sensor de nível (bóia) com filtro pescador */
    { const o = new THREE.Group(); o.add(cylY(5,.5,M.steel(),0,.25,0)); o.add(cylY(2,1.6,M.plastic(),0,1.2,0));
      o.add(tube([[0,0,0],[0,-18,0],[2,-34,4],[4,-42,6]], .35, M.steel(), 40));
      o.add(tube([[4,-42,6],[10,-36,9]], .25, M.steel(), 10)); o.add(cylZ(1.5, 4, M.white(), 11, -35.5, 9.5));
      P("A31", o, [6,LY/2+1,-12], [10,40,-6]); }
    P("A33", wrap(cylY(1.2, 4, M.color(0x777777,.3,.6))), [10,LY/2-43,-6], [10,20,-6]);
    /* passa-fios */
    P("A19", torus(1.4, .45, rb), [12,LY/2+.4,-20], [10,24,-14]);
    /* dreno borboleta (canto inferior esquerdo) */
    P("A15", wrap(cylY(.6, 1.6, zn, 0, .8, 0), box(3.4, .9, .5, zn, 0, -.4, 0)), [-14,-LY/2-2.4,LZ/2-7], [0,-18,8]);
    /* torneira com arruelas de cobre */
    { const o = new THREE.Group(), br = M.brass();
      o.add(hexY(1.2, 1.2, br, 0, 0, 0)); o.add(cylY(1, 4, br, 0, -2.6, 0)); o.add(cylX(.55, 4, br, -2, -3.6, 0));
      o.add(box(.4, 2.6, .9, M.color(0xc0392b,.1,.5), 0, -4.8, 1.2));
      P("A32", o, [-12,-LY/2-2.4,0], [-8,-30,0]); }
    [-1.75,-2.0].forEach((y,i)=>P("A18", washer(V(0,1,0), 1.1, .7, .12, M.copper()), [-12,-LY/2+y,0], [-8,-20-i*3,0]));
    /* tubo banjo e parafuso banjo */
    { const o = new THREE.Group(); o.add(annY(1.4, .65, 1.4, M.steel(), 0, -.7, 0));
      o.add(tube([[1.4,0,0],[5,0,0],[9,-4,1],[13,-14,2],[14,-22,4]], .4, M.steel(), 40));
      P("A22", o, [-18,-LY/2-6.8,0], [-24,-40,0]); }
    P("A3", bolt(V(0,1,0), .6, 2.43, zn, 1.1), [-18,-LY/2-9.4,0], [-24,-56,0]);
    P("A5", washer(V(0,1,0), .8, .6, .15, M.copper()), [-18,-LY/2-7.6,0], [-24,-48,0]);
    P("A4", torus(.9, .2, rb), [-18,-LY/2-5.9,0], [-24,-36,0]);
    P("A4", torus(.9, .2, rb), [-18,-LY/2-8.0,0], [-24,-51,0]);
    P("A6", washer(V(0,1,0), 1.3, .65, .2, zn), [-18,-LY/2-8.6,0], [-24,-53,0]);
    /* suportes inferiores (cantoneiras) com borrachas */
    const ang = (w, h) => { const o = new THREE.Group(); o.add(box(w, .5, 9, st, 0, 0, 0)); o.add(box(.5, h, 9, st, w/2, -h/2, 0));
      [-w/4, w/4].forEach(x=>o.add(cylY(.5,.6,M.dark(),x,.3,0))); return o; };
    const lows = [["A21",-15,1],["A20",15,1],["A26",0,1],["A14",-15,-1],["A30",15,-1],["A7",0,-1]];
    lows.forEach(([ref,x,s],i)=>{ const z = s*(LZ/2-7);
      const g = ang(12, 10); if(x>0) g.rotation.y = Math.PI;
      P(ref, g, [x,-LY/2-3.2,z], [x*.4,-24,s*16]);
      P(i%2 ? "A25" : "A13", rbox(8, 1.4, 7, .5, rb), [x,-LY/2-1.4,z], [x*.4,-14,s*12]);
      P(i<3 ? "A8" : "A9", bolt(V(0,-1,0), .4, i<3?2:2.5, zn, .75), [x+(x>0?-3:3),-LY/2-2.4,z], [x*.4,-6,s*20]); });
    /* fixação superior */
    { const o = new THREE.Group(); o.add(box(30, .5, 5, st)); [-15,15].forEach(x=>o.add(box(.5, 8, 5, st, x, -4, 0))); o.add(box(30,.5,3,st,0,0,3.6));
      P("A24", o, [-LX/2-1,LY/2-6,0], [-26,10,0]).rotation.y = Math.PI/2; }
    { const s = new THREE.Shape(); s.moveTo(0,0); s.lineTo(14,0); s.lineTo(22,10); s.lineTo(34,10); s.lineTo(34,12); s.lineTo(21,12); s.lineTo(13,2); s.lineTo(0,2); s.closePath();
      P("A27", mesh(extZ(s, 4), st), [LX/2-14,LY/2-1,-2], [20,30,0]); }
    P("A28", rbox(10, 1.6, 4, .5, rb), [-LX/2+2, LY/2+.2, -10], [-20,18,0]);
    P("A28", rbox(10, 1.6, 4, .5, rb), [-LX/2+2, LY/2+.2, 10], [-20,18,0]);
    P("A10", rbox(10, 1.6, 4, .5, rb), [LX/2-8, LY/2+.2, 0], [20,20,0]);
    [-10,10].forEach(z=>P("A12", bolt(V(0,-1,0), .5, 2, zn, .9), [-LX/2-1,LY/2+2.4,z], [-26,22,0]));
    P("A16", bolt(V(0,-1,0), .3, 1.25, zn, .55), [LX/2+18,LY/2+11.8,0], [26,40,0]);
    /* suporte do maxifuse */
    { const o = new THREE.Group(); o.add(box(10, .5, 6, st)); o.add(box(.5, 6, 6, st, -5, -3, 0));
      o.add(rbox(6, 3, 4, .4, M.color(0x8b1c1c,0,.6)).translateY(1.8)); o.add(box(2,.6,1.4,M.color(0xf2b705,0,.5),0,3.5,0));
      P("A29", o, [LX/2+12,LY/2+11.5,0], [30,30,0]); }
  }});
