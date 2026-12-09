/* bomba de óleo - 6075 P1 */
REG({ id:"34266317-abf6-471a-9359-e1f0e4764f46", modelo:"P1",
  onde:"Por baixo do bloco, dentro do cárter de óleo, na parte de trás: a engrenagem da bomba recebe movimento da engrenagem da traseira do virabrequim.",
  cam:[.9,.45,1.2],
  fonte:"Bomba de óleo: Manual de Serviço Linha 6000, p. 130-132 (descrição, remoção, desmontagem, montagem e instalação; folga entre engrenagem e placa 0,060-0,10 mm; pressão 28 a 56 psi). Torque: p. 80, parafusos de montagem da bomba de óleo 49 ± 5 Nm (tabela em texto corrido, conferir). Desenho do catálogo P1 sem números nas peças. As peças \"não pode ser trocado separado\" (6075G1011 a 6075G1020) foram distribuídas pelos itens do desenho que não têm código, na ordem dos códigos; é uma suposição, por isso ficaram fora do numDesenho.",
  alias:{"A18":["A1","A10","A11","A12","A13","A14","A15","A16","A17","A21"]},
  numDesenho:{"A2":"5","A3":"4","A4":"7","A5":"2","A7":"8","A8":"6","A9":"9","A19":"19","A20":"11"},
  steps:[
    {t:"Buchas", d:"Prense as buchas (A15) no corpo da bomba (A1) e na placa (p. 132).", refs:["A15","A1"]},
    {t:"Engrenagens", d:"Engrenagens com eixo (A14, A11) e engrenagem (A12) mergulhadas em óleo, nas buchas. As engrenagens não são vendidas separadas (p. 131).", refs:["A14","A11","A12"]},
    {t:"Placa da bomba", d:"Pinos paralelos (A16) e placa (A17) com os parafusos (A21). Folga entre engrenagem e placa: <em>0,060 a 0,10 mm</em> (p. 131).", refs:["A16","A17","A21"]},
    {t:"Engrenagem de acionamento", d:"Engrenagem de transmissão (A13) no eixo das engrenagens (p. 132). Arruelas de trava (A19) e parafusos (A6).", refs:["A13","A19","A6"]},
    {t:"Válvula de alívio", d:"Pistão (A3), mola (A2), arruela (A8) e anel elástico (A4) no furo da válvula (p. 132).", refs:["A3","A2","A8","A4"]},
    {t:"Tubo de sucção", d:"Junta (A9), anel O (A10) e filtro/tubo de sucção (A7) com o parafuso (A6).", refs:["A9","A10","A7"]},
    {t:"Instalação", d:"Alinhe as duas luvas (A5) e prenda a bomba no bloco com os parafusos (A20): <em>49 ± 5 Nm</em> (p. 80, conferir). Cárter de óleo com junta líquida (p. 132).", refs:["A5","A20"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const cast = M.cast(), steel = M.steel(), zinc = M.zinc();
    /* corpo (A1) */
    { const o = new THREE.Group();
      const back = rbox(7, 11, 18, 1.6, cast); back.position.set(-4, 0, 1.5); o.add(back);
      const arm = rbox(22, 5, 6, 1.8, cast); arm.position.set(-17, 2.5, 0); o.add(arm);
      [-24,-9].forEach(x=>{ o.add(cylY(2.4, 9, cast, x, 3, 0)); o.add(box(4, 1.2, 8, cast, x, 7.2, 0)); });
      o.add(cylX(2, 12, cast, -13, -1.6, 2.6));
      const fl = mesh(extY(rrect(7, 6, 1.5), 1, .1), cast); fl.position.set(-6, -6.6, -1); o.add(fl);
      o.add(cylY(2, 2, cast, -6, -5.5, -1));
      P("A1", o, [0,0,0], [0,0,0]); }
    [-24,-9].forEach(x=>PA("A5", cylY(1.3, 3, steel), [x, 8.5, 0], [x, 20, 0]));
    [-24,-9].forEach(x=>{ PA("A20", bolt(V(0,1,0), .5, 11, zinc, .95), [x, -1.6, 0], [x, -16, 0]); });
    /* buchas, engrenagens, pinos, placa */
    const G = [[0,2.4],[0,-2.4]];
    G.forEach(([y,z])=>{ PA("A15", annX(1.25, .9, 2.2, M.bronze()), [-6.8, y, z], [-6.8, y+10, z+18]); });
    PA("A14", wrap(mesh(extX(gearShape(2.05, 2.45, 11, 0), 4), steel), cylX(.9, 9, steel, 2.5)), [-5, 0, 2.4], [-5, 12, 26]);
    PA("A11", wrap(mesh(extX(gearShape(2.05, 2.45, 11, 0), 4), steel), cylX(.9, 6, steel, 2)), [-5, 0, -2.4], [-5, 12, 34]);
    PA("A12", wrap(mesh(extX(gearShape(1.7, 2.05, 9, .9), 2.5), steel)), [-3.8, 0, 6.6], [-3.8, 14, 40]);
    G.forEach(([y,z])=>PA("A15", annX(1.25, .9, 1.2, M.bronze()), [-.4, y, z], [6, y+10, z+18]));
    [[4,4.2],[-4,-4.2]].forEach(([y,z])=>PA("A16", cylX(.35, 1.6, steel), [-.8, y, z], [8, y, z+16]));
    { const s = rrect(18, 11, 1.6, -1.5, 0); const o = mesh(extX(s, 1.2, .1), cast); P("A17", wrap(o), [-.4,0,0], [10,0,14]); }
    [[4.3,-6],[-4.3,-6],[4.3,9],[-4.3,9]].forEach(([y,z])=>PA("A21", bolt(V(-1,0,0), .3, 2.5, zinc, .55), [1, y, z], [20, y, z+14]));
    /* engrenagem de acionamento (A13), arruelas e parafusos */
    PA("A13", wrap(mesh(extX(gearShape(6.1, 6.6, 56, .9), 1.6), steel), cylX(1.4, 1.6, steel, .8)), [1.2, 0, 2.4], [26, 0, 2.4]);
    [[-1.6,2.4-1.6],[1.6,2.4+1.6]].forEach(([y,z])=>{ PA("A19", torus(.42, .1, zinc, "x"), [2.95, y, z], [32, y, z]); PA("A6", bolt(V(-1,0,0), .3, 2, zinc, .55), [3.1, y, z], [38, y, z]); });
    /* válvula de alívio */
    PA("A3", wrap(cylX(1.1, 2.4, steel)), [-17, -1.6, 2.6], [-30, -1.6, 9]);
    PA("A2", rot(spring(.9, .13, 4.4, 7, M.steel()), 0, 0, 90), [-18.4, -1.6, 2.6], [-34, -1.6, 9]);
    PA("A8", washer(V(1,0,0), 1.1, .4, .15, zinc), [-19.1, -1.6, 2.6], [-40, -1.6, 9]);
    PA("A4", torus(1.05, .1, zinc, "x"), [-19.3, -1.6, 2.6], [-43, -1.6, 9]);
    /* tubo de sucção com filtro (A7), junta, anel O */
    { const s = rrect(7, 6, 1.5); s.holes.push(circle(0,0,1.8)); s.holes.push(circle(2.4,1.9,.35));
      PA("A9", mesh(extY(s, .2), M.gasket()), [-6, -6.8, -1], [-6, -14, -1]); }
    PA("A10", torus(1.9, .15, M.rubber()), [-6, -7.1, -1], [-6, -17, -1]);
    { const o = new THREE.Group(); const fl = mesh(extY(rrect(7, 6, 1.5), .8, .1), steel); fl.position.y = -.8; o.add(fl);
      o.add(tube([[0,-.5,0],[0,-6,0],[-2,-10,0],[-8,-11.5,0],[-16,-11.5,0]], 1.6, steel, 40));
      const sc = cylY(5, 1.6, M.color(0x8c8c80,.6,.5), -19, -12, 0); o.add(sc);
      const sc2 = cylY(4.7, .3, M.dark(), -19, -11.1, 0); o.add(sc2);
      PA("A7", o, [-6, -7.3, -1], [-6, -24, -1]); }
    PA("A6", bolt(V(0,1,0), .3, 2, zinc, .55), [-3.6, -8.6, .9], [-3.6, -30, .9]);
  }});
