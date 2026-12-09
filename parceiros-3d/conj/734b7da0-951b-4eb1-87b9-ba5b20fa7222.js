/* pistão, camisa e biela - 6075 P1 (um cilindro; o motor tem 4) */
REG({ id:"734b7da0-951b-4eb1-87b9-ba5b20fa7222", modelo:"P1",
  onde:"Dentro do bloco do motor: são 4 conjuntos iguais, um em cada cilindro, ligados ao virabrequim. Aqui aparece um cilindro.",
  cam:[-.9,.4,1.2],
  fonte:"Manual de Serviço Linha 6000, p. 114-122 (descrição, montagem do pistão na biela, anéis, instalação e saliência da camisa 0,055-0,090 mm); pino do pistão 28,99-29,00 mm (p. 117). Torque dos parafusos da biela: 45 Nm + 90° (p. 80). Medidas 96 x 132 mm pelo nome do pistão. Desenho P1 sem números nas peças; as peças \"não pode ser trocado separado\" (6075G0910 a 6075G0915) foram postas nos itens do desenho sem código (anéis, biela, capa e bucha), na ordem dos códigos: suposição, por isso fora do numDesenho.",
  alias:{"A12":["A3","A2","A9"], "A8":["A10","A7","A15","A14"]},
  numDesenho:{"A1":"1","A4":"2","A5":"6","A6":"8","A8":"16","A11":"7","A12":"15","A13":"13","A14":"12"},
  loff:{"A12":[0,10,0], "A8":[0,0,10]},
  steps:[
    {t:"Camisa", d:"Camisa (A1) entra até o fundo e gira na mão, sem anéis. Confira a saliência: <em>0,055 a 0,090 mm</em> (p. 122). Depois coloque os anéis de vedação (A4) untados com óleo (p. 122).", refs:["A1","A4"]},
    {t:"Pistão na biela", d:"Bucha (A15) na biela (A10), com o furo de óleo alinhado (p. 116). Pino (A11) pelo pistão (A5) e pela biela, entra com a pressão do polegar. Cavidade de combustão para o lado da bomba injetora e seta para a frente (p. 120).", refs:["A15","A10","A11","A5"]},
    {t:"Travas do pino", d:"Anéis trava (A6) nos dois lados do pistão (p. 120).", refs:["A6"]},
    {t:"Anéis do pistão", d:"Com o expansor, de baixo para cima: anel de óleo (A9), 2º anel (A2) e anel de topo (A3). Marca \"Top\" para cima (p. 120).", refs:["A9","A2","A3"]},
    {t:"Montagem no cilindro", d:"Pistão em óleo limpo, compressor de anéis e empurre para dentro da camisa. Casquilho (A13) na biela, número do lado da bomba injetora (p. 121).", refs:["A13"]},
    {t:"Capa da biela", d:"Capa (A7) com o casquilho e parafusos (A14): <em>45 Nm + 90°</em> (p. 80). Folga lateral 0,30 mm (p. 121).", refs:["A7","A14"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const TH = 6.6, ROD = 21.6, PIN = TH + ROD, BORE = 4.8;
    /* camisa */
    { const prof = [[4.82,0],[5.45,0],[5.45,1.2],[5.6,1.2],[5.6,2.6],[5.45,2.6],[5.45,3.6],[5.6,3.6],[5.6,4.6],[5.45,4.6],[5.45,22.6],[5.75,22.6],[5.75,26],[4.82,26]];
      PA("A1", lathe(prof, M.color(0x9aa2a6,.6,.45), 48), [0, PIN-19.4, 0], [0, PIN+40, 0]); }
    [1.9, 4.1].forEach((dy,k)=>PA("A4", torus(5.5, .17, M.rubber()), [0, PIN-19.4+dy, 0], [0, PIN+26+k*5, 0]));
    /* pistão */
    { const o = new THREE.Group(), m = M.alu();
      o.add(lathe([[0,6.3],[2.2,6.3],[2.6,5.4],[3.2,5.4],[3.8,6.3],[4.78,6.3],[4.78,1.2],[4.74,0],[4.7,-4.9],[4.2,-4.9],[4.2,-1],[0,-1]], m, 48));
      [5.6, 4.8, 3.9].forEach(y=>{ const g = torus(4.79, .09, M.dark()); g.position.y = y; o.add(g); });
      [-1,1].forEach(s=>{ const b = cylX(2.1, .8, m, s*4.45, 0, 0); o.add(b); });
      o.add(box(.15, .8, 1.4, M.dark(), -4.75, 5, 0));
      PA("A5", o, [0, PIN, 0], [0, PIN+18, 0]); }
    PA("A11", cylX(1.45, 8.2, M.steel()), [0, PIN, 0], [16, PIN+18, 0]);
    [-4.25, 4.25].forEach(dx=>PA("A6", torus(1.3, .11, M.zinc(), "x"), [dx, PIN, 0], [dx < 0 ? -14 : 24, PIN+18, 0]));
    /* anéis */
    PA("A3", torus(4.82, .13, M.dark()), [0, PIN+5.6, 0], [0, PIN+34, 0]);
    PA("A2", torus(4.82, .13, M.dark()), [0, PIN+4.8, 0], [0, PIN+31, 0]);
    { const o = new THREE.Group(); o.add(torus(4.82, .16, M.dark())); o.add(torus(4.6, .1, M.steel())); PA("A9", o, [0, PIN+3.9, 0], [0, PIN+28, 0]); }
    /* biela */
    { const o = new THREE.Group(), m = M.steel();
      const ub = halfAnnX(5.5, 3.6, 2.8, true, m); ub.position.x = -1.4; o.add(ub);
      [-4.4,4.4].forEach(z=>o.add(box(2.8, 2.2, 2.4, m, 0, 1, z)));
      const beam = new THREE.Shape(); beam.moveTo(-1.6, 4.4); beam.lineTo(1.6, 4.4); beam.lineTo(1.05, ROD-2.2); beam.lineTo(-1.05, ROD-2.2); beam.closePath();
      const bm = mesh(extX(beam, 2.4, .2), m); bm.position.x = -1.2; o.add(bm);
      const se = annX(2.15, 1.6, 2.8, m, -1.4, ROD, 0); o.add(se);
      PA("A10", o, [0, TH, 0], [0, TH+4, 30]); }
    PA("A15", annX(1.6, 1.46, 2.6, M.bronze()), [-1.3, PIN, 0], [-1.3, PIN+8, 38]);
    { const o = new THREE.Group(), m = M.steel(); const c = halfAnnX(5.5, 3.6, 2.8, false, m); c.position.x = -1.4; o.add(c);
      [-4.4,4.4].forEach(z=>o.add(box(2.8, 1.6, 2.4, m, 0, -.8, z)));
      PA("A7", o, [0, TH, 0], [0, TH-16, 30]); }
    { const u = halfShellX(3.6, 2.6, true, M.shell()); PA("A13", wrap(u), [0, TH, 0], [0, TH-6, 44]);
      const l = halfShellX(3.6, 2.6, false, M.shell()); PA("A13", wrap(l), [0, TH, 0], [0, TH-11, 44]); }
    [-4.4,4.4].forEach(z=>PA("A14", bolt(V(0,1,0), .55, 5.6, M.zinc(), .9), [0, TH-2.6, z], [0, TH-24, 30+z]));
  }});
