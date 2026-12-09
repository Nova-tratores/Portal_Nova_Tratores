/* Conjunto ponteira de direção — 6075 P1 (008021362U91), eixo dianteiro 4WD Mahindra */
REG({ id:"449bc626-da4c-4058-874a-93a55c95bac8", modelo:"P1",
  onde:"Atrás do eixo dianteiro, dos dois lados do cilindro de direção: a ponteira axial rosqueia na haste do cilindro e a ponteira com pino esférico liga ao braço da manga.",
  cam:[.6,.6,1.3],
  fonte:"Desenho 008021362U91 do catálogo P1. Manual de Serviço Linha 6000, Eixo dianteiro 4WD Mahindra: junta esférica axial M22x1,5 a 210 Nm e tirante preso com porca M20 a 200 Nm, p. 436; a mesma página cita uma porca M24x1,5 a 260 Nm sem dizer qual é (conferir); remoção do tirante, p. 437. Convergência: ajuste girando o tirante e travando as contraporcas, p. 558 (capítulo Carraro, método igual). Medidas estimadas.",
  steps:[
    {t:"Ponteira axial", d:"Rosqueie a ponteira axial (4) na ponta da haste do cilindro. Junta esférica axial M22x1,5: <em>210 Nm</em> (p. 436).", refs:["4"]},
    {t:"Contraporca", d:"Passe a contraporca (3) na rosca da ponteira axial, sem apertar.", refs:["3"]},
    {t:"Ponteira com pino", d:"Rosqueie a ponteira da barra (2) e encaixe o pino esférico no braço da manga.", refs:["2"]},
    {t:"Porca do pino", d:"Porca Nyloc M20x1,5 (1) nova no pino: <em>200 Nm</em> (p. 436).", refs:["1"]},
    {t:"Convergência", d:"Gire o conjunto para acertar a convergência e só então aperte a contraporca (3) (p. 558). O manual cita porca M24x1,5 a <em>260 Nm</em> (p. 436): conferir se vale para a contraporca.", refs:["3"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, 32), 90, 0, 0)); };
    const Z0 = 33, OUT = 1;
    [1,-1].forEach(s=>{
      /* 4 ponteira axial: carcaça da esfera, coifa e haste roscada */
      { const o = new THREE.Group();
        o.add(latheZ([[0,-1.6],[2.1,-1.6],[2.4,-.6],[2.4,1.2],[1.9,2],[1.3,2.4],[1.3,3.4],[0,3.4]].map(([r,z])=>[r, s*z]), st()));
        o.add(hexZ(1.6, 1.2, st()).translateZ(-s*1));
        o.add(latheZ([[1.25,3.2],[1.9,3.6],[1.9,5],[1.25,5.4]].map(([r,z])=>[r, s*z]), M.rubber()));
        o.add(cylZ(1.1, 9.4, st(), 0, 0, s*9.6));
        o.add(cylZ(1.25, 1.6, st(), 0, 0, s*5.4));
        P("4", o, [0,0,s*Z0], [0,0,s*(Z0+6)], true); }
      /* 3 contraporca */
      P("3", nut(V(0,0,1), 1.15, 1.4, st()), [0,0,s*(Z0+10)], [0,6,s*(Z0+16)], true);
      /* 2 ponteira da barra com pino esférico para baixo */
      { const o = new THREE.Group(), m = st();
        o.add(latheZ([[1.15,0],[1.75,0],[1.9,.6],[1.9,8.4],[2.3,9.4],[0,9.4]].map(([r,z])=>[r, s*z]), m));
        o.add(cylZ(.5, .1, M.dark(), 0, 1.9, s*3));
        const eye = sphere(3, m); eye.scale.set(1, .85, 1); eye.position.z = s*12; o.add(eye);
        o.add(tube([[0,0,s*8.5],[0,.2,s*10],[0,0,s*12]], 2, m, 8));
        o.add(cylY(2.2, 1.8, M.rubber(), 0, -2.8, s*12));
        o.add(cylY(1.15, 2.6, m, 0, -4.8, s*12, 1.35));
        o.add(cylY(.95, 3, m, 0, -7.6, s*12));
        P("2", o, [0,0,s*(Z0+10.8)], [0,0,s*(Z0+26)], true); }
      /* 1 porca Nyloc M20x1,5 embaixo do braço da manga */
      { const o = new THREE.Group(); o.add(cylY(1.85, 1.4, st(), 0, 0, 0)); o.add(cylY(1.5, .6, M.color(0x2a5bd7,0,.6), 0, -1, 0));
        const h = hexY(1.9, 1.4, st()); o.add(h);
        P("1", o, [0,-8,s*(Z0+22.8)], [0,-18,s*(Z0+38)], true); }
    });
  }});
