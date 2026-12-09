/* Kit tubulação para engate reboque — 6075 P1 (6075G65) */
REG({ id:"422ffa60-4e5f-4b0b-8777-ecb00af4af73", modelo:"P1",
  onde:"Traseira do trator: tubo que sai da válvula de controle do levante (parafuso banjo) e desce até o engate rápido fêmea preso num suporte, para ligar a mangueira do reboque.",
  cam:[1.1,.4,1.1],
  fonte:"Desenho 6075G65 do catálogo P1. O Manual de Serviço Linha 6000 não traz este kit: passos na ordem do desenho, sem torques. As peças vêm sem o número da bolinha; os números foram ligados pelo nome e pela forma (estimados). O desenho mostra duas arruelas Dowty no banjo; modelei as duas. Medidas estimadas pelas roscas dos nomes (13/16-16 UN, 1/2 NPTF, M8).",
  numDesenho:{"A4":"1","A2":"2","A8":"3","A1":"4","A3":"5","A6":"6","A7":"7","A5":"8","A10":"9","A9":"10"},
  steps:[
    {t:"Suporte", d:"Suporte do reboque (A1) com os parafusos flangeados M8x25 (A9).", refs:["A1","A9"]},
    {t:"Nípel", d:"Nípel de união 13/16-16 UN x 1/2 NPTF (A6) no suporte, com a arruela lisa (A3) e o anel O (A7) na rosca UN.", refs:["A6","A3","A7"]},
    {t:"Engate rápido", d:"Engate rápido fêmea NPTF (A5) no nípel (veda-rosca na rosca NPTF) e o tampão (A10) na boca.", refs:["A5","A10"]},
    {t:"Tubo", d:"Tubo do reboque (A4): ponta de baixo no nípel; olhal de cima na válvula com o parafuso banjo (A8) e uma arruela Dowty (A2) de cada lado do olhal.", refs:["A4","A8","A2"]}],
  build(P){
    const st = M.steel(), zinc = M.zinc(), br = M.brass(), rub = M.rubber();
    const EYE = [0, 34, 0], END = [14, -6, 3];
    /* A4 tubo com olhal banjo */
    { const o = new THREE.Group();
      o.add(annZ(1.5, .75, 1.6, st, EYE[0], EYE[1], -.8));
      o.add(tube([[EYE[0]+.6, EYE[1]-1.4, 0],[2, 28, .5],[6, 18, 1.5],[6, 12, 2],[11, 4, 3],[14, -1, 3],[END[0], END[1]+2, END[2]]], .42, st, 90));
      const nt = hexY(1.2, 1.4, zinc); nt.position.set(END[0], END[1]+1.2, END[2]); o.add(nt); o.add(cylY(.8, 1.4, zinc, END[0], END[1]-.2, END[2]));
      P("A4", o, [0,0,0], [0, 0, 0]); }
    /* A8 parafuso banjo + A2 arruelas Dowty */
    { const o = new THREE.Group(); o.add(hexZ(1.2, 1, zinc)); o.children[0].position.z = 2.6; o.add(cylZ(.72, 4.4, zinc, 0, 0, .1));
      P("A8", o, EYE, [0, 0, 10]); }
    [[1.0, 5],[-1.0, -4]].forEach(([z, dz])=>{ const o = new THREE.Group(); o.add(annZ(1.25, .74, .2, st, 0, 0, -.1)); o.add(annZ(.95, .74, .22, rub, 0, 0, -.11));
      P("A2", o, [EYE[0], EYE[1], z], [0, 0, dz]); });
    /* A1 suporte */
    { const s = new THREE.Shape(); s.moveTo(-3, 0); s.lineTo(3, 0); s.lineTo(3, 8); s.quadraticCurveTo(3, 10, 1, 10); s.lineTo(-1, 10); s.quadraticCurveTo(-3, 10, -3, 8); s.closePath();
      s.holes.push(circle(0, 3.2, .45)); s.holes.push(circle(0, 7.4, .45));
      const v = mesh(extX(s, .4, .05), M.black()); v.position.set(-.2, 0, 0);
      const h = new THREE.Shape(); h.moveTo(0, -3); h.lineTo(8, -3); h.quadraticCurveTo(11, -3, 11, 0); h.quadraticCurveTo(11, 3, 8, 3); h.lineTo(0, 3); h.closePath(); h.holes.push(circle(7.8, 0, 1.1));
      const hz = mesh(extY(h, .4, .05), M.black());
      const o = wrap(v, hz); P("A1", o, [END[0]-7.8, END[1]-3.6, END[2]], [-8, 0, 0]); }
    [3.2, 7.4].forEach(y=>P("A9", bolt(V(1,0,0), .4, 2.5, zinc, .7), [END[0]-8.6, END[1]-3.6+y, END[2]], [-14, 0, 0]));
    /* A6 nípel, A3 arruela, A7 anel O */
    { const o = new THREE.Group(); o.add(cylY(.82, 1.8, br, 0, .9, 0)); o.add(hexY(1.25, 1.2, br)); o.children[1].position.y = -.6; o.add(cylY(.9, 2.2, br, 0, -2.3, 0, .8));
      P("A6", o, [END[0], END[1]-3.4, END[2]], [0, -6, 0]); }
    P("A3", annY(1.6, 1.06, .15, st), [END[0], END[1]-3.0, END[2]], [0, -2.5, 0]);
    P("A7", torus(.7, .09, rub), [END[0], END[1]-1.7, END[2]], [0, 1, 0]);
    /* A5 engate rápido fêmea, A10 tampão */
    { const o = new THREE.Group(); o.add(hexY(1.6, 2.2, zinc)); o.add(cylY(1.5, 4.2, M.steel(), 0, -3.2, 0)); o.add(cylY(1.75, 1.4, zinc, 0, -4.6, 0)); o.add(cylY(1.0, .3, M.dark(), 0, -5.4, 0));
      P("A5", o, [END[0], END[1]-6.8, END[2]], [0, -12, 0]); }
    { const o = new THREE.Group(); o.add(cylY(1.9, 3, M.color(0xc8281e, .1, .6), 0, -1.5, 0)); o.add(hexY(2.1, 1.4, M.color(0xc8281e,.1,.6))); o.children[1].position.y = -2.4;
      P("A10", o, [END[0], END[1]-12.1, END[2]], [0, -18, 0]); }
  }});
