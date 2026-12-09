/* Direção — 6075 P1 (FIG19): peças internas do cilindro de direção de dupla haste (eixo com peças ZF) */
REG({ id:"77ad0194-7c02-4ef3-9c71-d657d9d0d166", modelo:"P1",
  onde:"Atrás do eixo dianteiro 4WD, dentro do cilindro de direção de dupla haste: a haste com o êmbolo atravessa o cilindro de um lado ao outro e sai pelas duas guias.",
  cam:[.6,.55,1.3],
  fonte:"Desenho FIG19 do catálogo P1 (o tubo do cilindro aparece só como referência e não está nesta lista). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); o manual do eixo Carraro diz apenas para trocar as vedações conforme o catálogo e o manual do cilindro, p. 483. Passos na ordem do desenho; sem torque. Medidas estimadas.",
  steps:[
    {t:"Vedações do êmbolo", d:"Anéis do jogo de vedação (50) no êmbolo da haste de ligação (10).", refs:["50","10"]},
    {t:"Haste no tubo", d:"Passe a haste (10) pelo tubo do cilindro com cuidado para não cortar as vedações.", refs:["10"]},
    {t:"Guias", d:"Vedações (50) nas guias do êmbolo (20): anel O por fora, retentor e raspador por dentro. Encaixe as guias nas duas pontas do tubo.", refs:["50","20"]},
    {t:"Anéis trava", d:"Anéis trava de arame (40) por dentro e anéis trava externos (30) nas duas pontas, bem assentados nos canais.", refs:["40","30"]}],
  build(P){
    const st = () => M.steel();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 40), 90, 0, 0)); };
    const GZ = 21, OUT = 20;
    /* 10 haste de ligação com êmbolo */
    { const o = new THREE.Group();
      o.add(latheZ([[1.2,-40],[1.95,-40],[1.95,40],[1.2,40]], M.color(0xe3e7ea,.95,.15)));
      o.add(latheZ([[1.95,-2.6],[3.55,-2.6],[3.7,-2.3],[3.7,2.3],[3.55,2.6],[1.95,2.6]], st()));
      [-1.4,0,1.4].forEach(z=>o.add(cylZ(3.71, .5, M.dark(), 0, 0, z)));
      P("10", o, [0,0,0], [0,0,0]); }
    /* vedações do êmbolo (50) */
    [-1.4,1.4].forEach(z=>P("50", torus(3.6, .22, M.color(0x3a7bd5,0,.6), "z"), [0,0,z], [0,9,z], true));
    P("50", torus(3.62, .18, M.rubber(), "z"), [0,0,0], [0,12,0], true);
    [1,-1].forEach(s=>{ const Z = s*GZ, E = s*(GZ+OUT);
      /* 20 guia do êmbolo */
      { const o = latheZ([[1.98,-2.6],[3.9,-2.6],[3.9,-1.8],[3.6,-1.6],[3.6,-.6],[3.9,-.4],[3.9,1.6],[3.3,2.6],[1.98,2.6]].map(([r,z])=>[r, s*z]), st());
        P("20", o, [0,0,Z], [0,0,E], true); }
      /* vedações da guia (50): anel O externo, retentor e raspador */
      P("50", torus(3.65, .2, M.rubber(), "z"), [0,0,Z-s*1.1], [0,6,E-s*5], true);
      P("50", latheZ([[1.95,0],[2.6,0],[2.6,.7],[1.95,.7]].map(([r,z])=>[r,s*z]), M.rubber()), [0,0,Z+s*.3], [0,0,E+s*5], true);
      P("50", latheZ([[1.95,0],[2.8,0],[2.8,.5],[2.1,.8]].map(([r,z])=>[r,s*z]), M.rubber()), [0,0,Z+s*2.65], [0,0,E+s*8], true);
      /* 40 anel trava de arame (por dentro) e 30 anel trava externo com orelhas */
      P("40", torus(3.95, .12, st(), "z"), [0,0,Z-s*2.9], [0,0,E-s*9], true);
      { const sh = new THREE.Shape(); sh.absarc(0,0,4.6,.25,Math.PI*2-.25,false); sh.absarc(0,0,3.9,Math.PI*2-.25,.25,true);
        const o = new THREE.Group(); o.add(mesh(extZ(sh, .25), M.dark()));
        [.25,-.25].forEach(a=>{ const e = rbox(.9, .9, .25, .2, M.dark()); e.position.set(Math.cos(a)*4.6, Math.sin(a)*4.6, .12); o.add(e); });
        P("30", o, [0,0,Z+s*3.1], [0,0,E+s*13], true); }
    });
  }});
