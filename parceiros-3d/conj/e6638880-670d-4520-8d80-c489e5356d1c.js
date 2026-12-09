/* Conjunto coletor de admissão MSTAR PL-II — 6075 P1 (006051336C91) */
REG({ id:"e6638880-670d-4520-8d80-c489e5356d1c", modelo:"P1",
  onde:"Preso na lateral do cabeçote, lado direito do motor (lado da bomba injetora), com a entrada de ar vinda do turbo por cima.",
  cam:[-.4,.6,-1.2],
  fonte:"Desenho 006051336C91 do catálogo P1. Torques: Manual de Serviço Linha 6000, p. 79 (porcas do coletor de admissão 25 ± 3 Nm) e p. 82 (parafuso de plugue no coletor de admissão 10 ± 1 Nm). Passo entre cilindros de 11 cm (motor de 96 mm de diâmetro). Lado do motor estimado; conferir.",
  steps:[
    {t:"Juntas", d:"Limpe a face do cabeçote e posicione as quatro juntas novas (15), uma por cilindro.", refs:["15"]},
    {t:"Coletor", d:"Encoste o coletor de admissão (13) nas juntas.", refs:["13"]},
    {t:"Parafusos", d:"Coloque os 12 parafusos M8 (16) e aperte em cruz, do centro para as pontas. Fixação do coletor de admissão: <em>25 ± 3 Nm</em> (p. 79).", refs:["16"]},
    {t:"Bujões", d:"Instale os dois bujões (14) nas pontas. Plugue no coletor de admissão: <em>10 ± 1 Nm</em> (p. 82).", refs:["14"]}],
  build(P){
    const cast = M.alu(), zinc = M.zinc();
    const XS = [-16.5,-5.5,5.5,16.5];
    { const o = new THREE.Group();
      const pl = rbox(46, 9, 8, 3, cast); pl.position.set(0, 2, -9); o.add(pl);
      XS.forEach(x=>{ const r = rbox(6, 6, 9, 2, cast); r.position.set(x, -1, -4.5); o.add(r);
        const fs = rrect(9, 7.5, 1.6); fs.holes.push(rrect(4.6, 3.6, 1.2)); [[-3.4,2.6],[3.4,2.6],[0,-2.9]].forEach(([a,b])=>fs.holes.push(circle(a,b,.45)));
        const f = mesh(extZ(fs, 1.2), cast); f.position.set(x, -1, -1.2); o.add(f); });
      o.add(cylY(4, 4, cast, 0, 7.5, -9)); o.add(annY(5.5, 3.6, 1, cast, 0, 9.5, -9));
      [-22, 22].forEach(x=>o.add(cylX(1.4, 2, cast, x+(x>0?1:-1), 2, -9)));
      for(let i=0;i<7;i++) o.add(box(.5, 6, .6, cast, -18+i*6, 2, -13.2));
      P("13", o, [0,0,0], [0,0,-14]); }
    [-1,1].forEach(s=>P("14", wrap(hexX(1.1, .8, M.steel()), cylX(.75, 1, M.steel(), -s*.8)), [s*24.4,2,-9], [s*10,0,-14]));
    XS.forEach(x=>{ const s = rrect(9, 7.5, 1.6); s.holes.push(rrect(4.6, 3.6, 1.2)); [[-3.4,2.6],[3.4,2.6],[0,-2.9]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("15", mesh(extZ(s, .15), M.gasket()), [x,-1,0], [0,0,-6]);
      [[-3.4,2.6],[3.4,2.6],[0,-2.9]].forEach(([a,b])=>P("16", bolt(V(0,0,1), .4, 3.5, zinc, .75), [x+a,-1+b,-1.4], [0,0,-26])); });
  }});
