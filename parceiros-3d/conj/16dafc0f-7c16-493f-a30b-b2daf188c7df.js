/* Carcaça do eixo dianteiro — 6075 P1 (6075CR01) */
REG({ id:"16dafc0f-7c16-493f-a30b-b2daf188c7df", modelo:"P1",
  onde:"É a viga do eixo dianteiro 4WD, embaixo da frente do trator: o centro guarda o diferencial, as pontas recebem os pinos mestres e os munhões da frente e de trás deixam o eixo oscilar.",
  cam:[-.8,.6,1.2],
  fonte:"Desenho 6075CR01 do catálogo P1 (eixo do tipo Carraro). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro: grupo de munhões (suportes, buchas com selante, arruela, bucha aquecida a 110-120 °C, O-ring, bico de graxa), p. 503-509; grupo de eixos (bucha superior e cuba do mancal de esferas nos pinos, resfriadas com nitrogênio líquido; anéis de vedação na viga), p. 514-518; arruelas Belleville nas bases dos pinos, p. 497-498. Torques do capítulo na tabela C.7, que não veio no texto: nenhum torque aqui. As buchas 26 (30x21x16,5) foram postas nos olhais do cilindro de direção por suposição. Medidas estimadas pela bitola dianteira.",
  steps:[
    {t:"Viga", d:"Carcaça do eixo (1) com o respiradouro (2), os bujões (6) e os parafusos (7).", refs:["1","2","6","7"]},
    {t:"Pinos mestres", d:"Resfrie a bucha (11) e o rolamento esférico (13 e 14) e monte nas pontas da viga; arruelas Belleville (10 e 15) nas bases dos pinos (p. 497 e 515-516). Bicos de graxa (24).", refs:["11","12","13","14","10","15","24"]},
    {t:"Suporte da frente", d:"Buchas centralizadoras (8), pinos (9), anel O (25) e suporte do diferencial (16) com os 10 parafusos M12 (5).", refs:["8","9","25","16","5"]},
    {t:"Munhões", d:"Arruelas de encosto (3) e buchas 115x105x44 (4) nos munhões da frente e de trás, com selante; a bucha vai aquecida a <em>110 a 120 °C</em> (p. 506-508). Parafusos (23) e bicos de graxa.", refs:["3","4","23"]},
    {t:"Buchas pequenas", d:"Buchas 30x21x16,5 (26) nos olhais.", refs:["26"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const KZ = 62;
    /* carcaça do eixo (1) */
    { const o = new THREE.Group(), m = M.red();
      o.add(rbox(30, 28, 34, 6, m));
      o.add(rbox(4, 22, 22, 3, m).translateX(-14));
      [1,-1].forEach(s=>{
        const arm = rbox(14, 14, 40, 4, m); arm.position.z = s*35; o.add(arm);
        [1,-1].forEach(u=>{ const ear = rbox(14, 5, 14, 2, m); ear.position.set(0, u*10, s*(KZ-1)); o.add(ear); o.add(cylY(5, 5.2, m, 0, u*10, s*KZ)); });
        o.add(rbox(10, 10, 6, 2, m).translateZ(s*54));
        /* olhais do cilindro */
        o.add(box(4, 6, 3, m, 12, 9, s*14));
      });
      o.add(cylX(6.5, 8, m, 18, 0, 0));
      o.add(cylX(5.2, 6, m, 24, 0, 0));
      P("1", o, [0,0,0], [0,0,0]); }
    P("2", wrap(cylY(.5, 2, M.brass(), 0, 1, 0), cylY(1, .8, M.brass(), 0, 2.2, 0)), [4,14,6], [4,28,6]);
    P("6", wrap(hexX(1.4, 1.2, st())), [-15.8,-8,8], [-28,-8,8]);
    P("6", wrap(hexZ(1.4, 1.2, st())), [6,-9,17.4], [6,-9,30]);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([u,v])=>P("7", bolt(V(0,-u,0), .7, 7.5, st(), 1.2), [-6,u*14.4,v*10], [-6,u*30,v*10]));
    /* pontas dos pinos mestres */
    [1,-1].forEach(s=>{ const Z = s*KZ;
      P("10", wrap(annY(3.3, 1.6, .3, zinc)), [0,12.8,Z], [0,24,Z]);
      P("11", wrap(annY(3, 2.3, 4, M.bronze(), 0, -2, 0)), [0,10,Z], [0,20,Z]);
      P("12", wrap(annY(3, 2.3, 3, M.bronze(), 0, -1.5, 0)), [0,-9.4,Z], [0,-18,Z]);
      P("13", torus(3.1, .3, M.rubber()), [0,-7.2,Z], [0,-14,Z]);
      P("14", wrap(lathe([[2.2,0],[3.4,0],[3.6,1],[3.4,2],[2.2,2]], st(), 40)), [0,-12.4,Z], [0,-24,Z]);
      P("15", wrap(annY(3.3, 1.6, .3, zinc)), [0,-12.9,Z], [0,-30,Z]);
      P("24", wrap(cylX(.25, 1, M.brass(), .5), hexX(.4, .4, M.brass())), [5,10,Z], [10,20,Z]);
      P("24", wrap(cylX(.25, 1, M.brass(), .5), hexX(.4, .4, M.brass())), [5,-10,Z], [10,-20,Z]);
      /* buchas dos olhais */
      [-1,1].forEach(w=>P("26", wrap(annZ(1.5, 1.05, 1.65, M.bronze(), 0, 0, -.8)), [12,9,s*14+w*.8], [12,22,s*14+w*4]));
    });
    /* suporte do diferencial (16) na frente */
    { const o = new THREE.Group(), m = M.red();
      const s = rrect(22, 22, 4); for(let i=0;i<10;i++){ const a = i/10*Math.PI*2; s.holes.push(circle(Math.cos(a)*9, Math.sin(a)*9, .7)); }
      s.holes.push(circle(0,0,4));
      const f = mesh(extX(s, 3, .2), m); f.position.x = -3; o.add(f);
      o.add(cylX(7, 6, m, -6, 0, 0)); o.add(cylX(5.2, 5, m, -11.5, 0, 0));
      o.add(rbox(6, 4, 5, 1, m).translateX(-5).translateY(-8));
      P("16", o, [-16,0,0], [-40,0,0]); }
    for(let i=0;i<10;i++){ const a = i/10*Math.PI*2, y = Math.cos(a)*9, z = -Math.sin(a)*9;
      P("5", bolt(V(1,0,0), .6, 4.5, st(), 1.0), [-19.4,y,z], [-56,y,z]); }
    [[8.5,8.5],[-8.5,-8.5],[8.5,-8.5],[-8.5,8.5]].forEach(([y,z])=>P("8", wrap(annX(.85, .6, 2, zinc, -1)), [-16,y,z], [-30,y,z]));
    [1,-1].forEach(u=>P("9", cylX(.75, 3.5, st()), [-23,0,u*4.5], [-48,0,u*8]));
    P("25", torus(10.5, .25, M.rubber(), "x"), [-16.1,0,0], [-26,0,0]);
    /* munhões: arruela de encosto (3), bucha (4), parafuso (23) */
    [[-1,-27.5,-21.6],[1,24.8,22.3]].forEach(([s,xb,xw])=>{
      P("3", wrap(annX(8, 5.3, .5, M.bronze(), -.25)), [xw,0,0], [xw+s*16,0,0]);
      P("4", wrap(annX(5.75, 5.25, 4.4, M.bronze(), -2.2)), [xb,0,0], [xb+s*22,0,0]);
      P("23", bolt(V(0,-1,0), .5, 2.5, st(), .85), [xb,6.6,0], [xb+s*22,14,0]);
    });
    P("24", wrap(cylY(.25, 1, M.brass(), 0, .5, 0), hexY(.4, .4, M.brass())), [-25,5.2,2.5], [-50,12,2.5]);
    P("24", wrap(cylY(.25, 1, M.brass(), 0, .5, 0), hexY(.4, .4, M.brass())), [24,5.2,2.5], [48,12,2.5]);
  }});
