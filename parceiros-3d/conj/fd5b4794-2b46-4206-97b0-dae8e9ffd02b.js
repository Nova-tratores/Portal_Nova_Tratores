/* Cárter com Bandeja de Óleo — 6075 P1 (6075G08). No manual, "cárter" = bloco do motor; a bandeja é o cárter de óleo. */
REG({ id:"fd5b4794-2b46-4206-97b0-dae8e9ffd02b", modelo:"P1",
  onde:"É o bloco do motor (4 cilindros, 96 x 132 mm) com as capas dos mancais embaixo e o cárter de óleo fechando por baixo.",
  cam:[-.9,.5,1.1],
  fonte:"Desenho 6075G08 do catálogo P1 (o motor de arranque do desenho não tem peça nesta figura). Manual de Serviço Linha 6000: capas numeradas de 1 a 4 a partir da frente e não vendidas soltas, p. 123; pinos-guia do cabeçote 5,85 mm acima da face e selante nos bujões de expansão, p. 129. Torques: p. 79 (capas dos mancais 202 ± 10 Nm; plugues das galerias 20 ± 3 e 25 ± 4 Nm), p. 80 (parafusos do coletor/cárter de óleo 25 ± 3 Nm; bujão de dreno 85 ± 5 Nm), p. 81 (bico de resfriamento do pistão 10 ± 1 Nm), p. 83 (adaptador da vareta 20 ± 1 Nm). As 5 peças \"Não pode ser trocado separado\" (6075G0810 a 0814) foram ligadas às 5 capas dos mancais, da frente para trás, porque o manual diz que as capas não são vendidas separadas; conferir. Medidas do bloco estimadas.",
  numDesenho:{"A1":"1","A5":"4","A22":"21","A19":"14","A18":"15","A17":"16","A13":"18","A33":"31","A28":"22","A24":"23","A25":"29"},
  steps:[
    {t:"Bloco", d:"Bloco (A1) limpo, com os bujões de expansão (A7), selos (A2, A11) e bujões das galerias (A6) com selante (p. 129). Plugues das galerias: <em>20 ± 3 / 25 ± 4 Nm</em> (p. 79, conferir qual).", refs:["A1","A7","A2","A11","A6"]},
    {t:"Pinos e buchas", d:"Buchas do eixo de comando (A14, A4), pinos (A3, A8), luvas-guia (A20) e pino de marcação do ponto (A29). Pinos-guia do cabeçote: <em>5,85 mm</em> acima da face.", refs:["A14","A4","A3","A8","A20","A29"]},
    {t:"Bicos de resfriamento", d:"Bicos de resfriamento dos pistões (A19) com junta (A17) e parafuso allen (A18): <em>10 ± 1 Nm</em> (p. 81).", refs:["A19","A17","A18"]},
    {t:"Capas dos mancais", d:"Capas (A10, A9, A26, A32, A31) na ordem numerada a partir da frente, com os parafusos (A5): <em>202 ± 10 Nm</em> (p. 79).", refs:["A10","A9","A26","A32","A31","A5"]},
    {t:"Lateral do bloco", d:"Chapa do dreno (A28) com junta (A24) e parafusos M10 (A27); adaptador da bomba alimentadora (A30) com parafusos (A12); junta do retorno do turbo (A25).", refs:["A28","A24","A27","A30","A12","A25"]},
    {t:"Cárter de óleo", d:"Cárter de óleo (A22) com parafusos (A23, A15): <em>25 ± 3 Nm</em> (p. 80). Bujão de dreno (A16) com arruela nova (A13): <em>85 ± 5 Nm</em>.", refs:["A22","A23","A15","A16","A13"]},
    {t:"Vareta", d:"Adaptador (A21) e vareta de nível (A33). Adaptador da vareta: <em>20 ± 1 Nm</em> (p. 83).", refs:["A21","A33"]}],
  build(P){
    const cast = M.cast(), steel = M.steel(), zinc = M.zinc(), dk = M.dark(), blk = M.color(0x2b2e30,.4,.55);
    const XS = [-16.5,-5.5,5.5,16.5], MX = [-22,-11,0,11,22];
    /* bloco */
    { const o = new THREE.Group(), b = M.color(0x9aa2a6,.5,.6);
      const m = rbox(54, 40, 26, 1.5, b); m.position.set(0, 14, 0); o.add(m);
      o.add(box(56, 2, 34, b, 0, -9, 0)); [-16, 16].forEach(z=>o.add(box(54, 12, 2, b, 0, -3, z)));
      XS.forEach(x=>{ o.add(annY(5.4, 4.8, .3, steel, x, 34, 0)); o.add(cylY(4.8, .3, dk, x, 33.9, 0));
        [-1,1].forEach(s=>{ const j = rbox(9, 22, 3, 1.4, b); j.position.set(x, 20, s*13.5); o.add(j); }); });
      for(let i=0;i<5;i++)[-7.5,7.5].forEach(z=>o.add(cylY(.7, .4, dk, -22+i*11, 33.9, z)));
      const rf = rrect(52, 58, 4); rf.holes.push(circle(0, 0, 8));
      const fl = mesh(extX(rf, 2.5, .3), b); fl.position.set(27, 8, 0); o.add(fl);
      o.add(cylX(5.5, 2.6, dk, 28.2, 8, 0).translateY(-8));
      const ff = mesh(extX(rrect(30, 42, 3), 1.5, .2), b); ff.position.set(-28.5, 12, 0); o.add(ff);
      o.add(cylX(3.6, 56, b, 0, 12, -14)); o.add(rbox(10, 8, 4, 1, b).translateX(-6).translateY(4).translateZ(-15.5));
      P("A1", o, [0,0,0], [0,0,0]); }
    /* capas dos mancais */
    const capShape = () => { const s = new THREE.Shape(); s.moveTo(-9,-7); s.lineTo(9,-7); s.lineTo(9,0); s.lineTo(4.2,0); s.absarc(0,0,4.2,0,Math.PI,true); s.lineTo(-9,0); s.closePath(); return s; };
    ["A10","A9","A26","A32","A31"].forEach((r,i)=>{ const w = i===2 ? 4.2 : 3.4;
      const o = wrap(mesh(extX(capShape(), w, .2), cast)); o.children[0].position.x = -w/2;
      P(r, o, [MX[i],0,0], [0,-22,0]);
      [-6.5, 6.5].forEach(z=>P("A5", bolt(V(0,1,0), .7, 9, zinc, 1.1), [MX[i],-7.4,z], [0,-36,0])); });
    /* bicos de resfriamento dos pistões */
    XS.forEach(x=>{ P("A19", wrap(box(2.4, 1, 3, steel, 0, 0, 0), tube([[0,.5,0],[0,3,1],[0,6,2.5]], .3, steel, 12)), [x,4,-9], [0,-14,-18]);
      P("A17", box(2.4, .1, 3, M.gasket()), [x,4.6,-9], [0,-11,-18]);
      P("A18", bolt(V(0,1,0), .3, 2.5, zinc, .5), [x,3.2,-9.6], [0,-17,-18]); });
    /* buchas do comando, pinos e bujões */
    P("A14", wrap(annX(2.6, 2.45, 2.15, M.bronze(), 0)), [-28,12,-14], [-18,0,0]);
    P("A4", wrap(annX(2.6, 2.45, 1.5, M.bronze(), 0)), [-11,12,-14], [-30,0,-10]);
    [[-10,0],[10,0]].forEach(([z])=>P("A3", cylX(.4, 1.8, steel), [29.8,-14,z*1.8], [8,0,0]));
    P("A8", cylX(.63, 5.4, steel), [-29.5,26,10], [-10,0,0]);
    [[-20,34.2,-9],[20,34.2,9]].forEach(p=>P("A20", cylY(.9, 1.2, steel), p, [0,8,0]));
    [-11, 11].forEach(x=>P("A7", wrap(cylZ(2.8, .6, steel, 0, 0, 0), annZ(2.8, 2.2, .3, steel, 0, 0, .3)), [x,22,15.3], [0,0,14]));
    P("A2", cylX(2, .5, steel), [-29.3,26,-6], [-12,0,0]);
    P("A11", cylX(1.25, .5, steel), [27.4,30,-10], [12,0,0]);
    P("A6", wrap(hexX(1, .6, steel), cylX(.7, 1.2, steel, .9)), [-29.8,6,6], [-12,0,0]);
    P("A29", wrap(cylZ(.5, 2.5, steel, 0, 0, 0), cylZ(.9, .5, steel, 0, 0, -1.2)), [-22,22,-16.2], [0,0,-10]);
    /* lateral esquerda: dreno de água e retorno do turbo */
    P("A28", wrap(rbox(5, 4, .6, .5, cast), cylZ(.8, 1, steel, 0, 0, .7)), [6,8,17.1], [0,0,16]);
    P("A24", box(5, 4, .1, M.gasket()), [6,8,16.7], [0,0,12]);
    [-1.6, 1.6].forEach(dx=>P("A27", bolt(V(0,0,-1), .5, 2.5, zinc, .9), [6+dx,9.4,17.6], [0,0,20]));
    P("A25", mesh(extZ((()=>{ const s = rrect(4, 3, .6); s.holes.push(circle(0,0,.9)); return s; })(), .12), M.gasket()), [-11,3,17], [0,0,10]);
    /* lateral direita: adaptador da bomba alimentadora */
    P("A30", wrap(rbox(6, 6, 1.2, .5, cast), cylZ(2, 1.6, cast, 0, 0, -1.2)), [12,4,-17.6], [0,0,-14]);
    [-2, 2].forEach(dy=>P("A12", bolt(V(0,0,1), .4, 4.5, zinc, .75), [14.2,4+dy,-18.4], [0,0,-22]));
    /* cárter de óleo */
    { const o = new THREE.Group(), pm = M.color(0x3d4245,.4,.55);
      const f = rrect(56, 34, 2); f.holes.push(rrect(51, 29, 1.5)); const fm = mesh(extY(f, 1), pm); o.add(fm);
      const sh = rbox(52, 8, 30, 2, pm); sh.position.set(0, -4, 0); o.add(sh);
      const sp = rbox(26, 16, 28, 3, pm); sp.position.set(-12, -12, 0); o.add(sp);
      for(let i=0;i<5;i++) o.add(box(.8, 6, 30.2, pm, 4+i*4.5, -4, 0));
      o.add(cylY(1.6, 1.4, pm, -12, -20.5, 6));
      P("A22", o, [0,-10,0], [0,-50,0]); }
    [[-24,-16],[-12,-16],[0,-16],[12,-16],[24,-16],[-24,16],[-12,16],[0,16],[12,16],[24,16]].forEach(([x,z])=>P("A23", bolt(V(0,1,0), .4, 2.5, zinc, .75), [x,-10.6,z], [0,-62,0]));
    [[27,-10],[27,10]].forEach(([x,z])=>P("A15", bolt(V(0,1,0), .4, 14.6, zinc, .75), [x-1,-10.6,z], [0,-70,0]));
    P("A16", wrap(hexY(1.2, 1, steel), cylY(.7, 1.2, steel, 0, .9, 0)), [-12,-32,6], [0,-62,0]);
    P("A13", annY(1.8, 1.3, .2, M.copper()), [-12,-31.4,6], [0,-57,0]);
    /* vareta */
    P("A21", wrap(cylZ(1.4, 2.5, cast, 0, 0, 0), hexZ(1.5, .8, cast).translateZ(-1)), [-20,-4,17.3], [0,0,10]);
    P("A33", wrap(tube([[0,0,0],[0,10,2],[0,30,5],[0,46,6]], .45, steel, 30), wrap(torus(1.6, .3, M.orange(), "x")).translateY(48).translateZ(6), cylY(.15, 30, steel, 0, -14, -.5)), [-20,-4,18.6], [0,20,16]);
  }});
