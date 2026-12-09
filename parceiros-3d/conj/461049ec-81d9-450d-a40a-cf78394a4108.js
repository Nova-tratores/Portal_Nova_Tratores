/* Carcaça do Eixo — 6075 P1 (6075G17), eixo dianteiro 4WD do tipo Carraro */
REG({ id:"461049ec-81d9-450d-a40a-cf78394a4108", modelo:"P1",
  onde:"É a viga do eixo dianteiro 4WD, embaixo da frente do trator. O suporte do diferencial fecha a viga por trás; os suportes dianteiro e traseiro (munhões) prendem o eixo no chassi e deixam ele oscilar.",
  cam:[.9,.7,1.2],
  fonte:"Desenho 6075G17 do catálogo P1 (eixo do tipo Carraro). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro: grupo de munhões (suportes, buchas com selante, arruela, bucha aquecida a 110-120 °C, anel O, bico de graxa), p. 503-509; grupo de eixos (bucha superior, cuba do mancal de esferas, bucha e anéis de vedação da viga), p. 514-518; arruelas Belleville nas bases dos pinos, p. 495-498; suporte do diferencial com 2 pinos, adesivo e 5 parafusos longos embaixo e 5 curtos em cima, p. 520 e 530; meias-guias com buchas e 4 parafusos, p. 522-523; plugues de óleo e respiro, p. 473-474. Os torques desse capítulo ficam na tabela C.7, que não veio no texto do manual: nenhum torque aqui. Medidas estimadas pela ficha técnica e pelas medidas das buchas no nome das peças.",
  steps:[
    {t:"Pontas da viga", d:"Na viga (1): bucha superior (4) e cuba do rolamento de esferas (8) nos alojamentos dos pinos (resfriadas, p. 515-516); arruelas Belleville (3 e 9) nas bases dos pinos (p. 497); bicos de graxa (27).", refs:["1","4","8","3","9","27"]},
    {t:"Vedação da viga", d:"Bucha (5) e vedadores (6 e 7) nas pontas da viga, engraxados e na posição da figura (p. 516-517).", refs:["5","6","7"]},
    {t:"Suporte do diferencial", d:"Meias-guias com buchas centralizadoras (13) e parafusos M14x75 (12) (p. 523 e 529). Pinos D15x35 (10) na viga, adesivo na face e suporte (11) com 5 parafusos M12x75 (17) embaixo e 5 M12x33 (16) em cima (p. 530).", refs:["13","12","10","11","17","16"]},
    {t:"Respiro e bujões", d:"Respirador M10x1 (2) em cima da viga; bujões (14, 15 e 28) de abastecimento, nível e dreno (p. 473-474).", refs:["2","14","15","28"]},
    {t:"Munhão de trás", d:"Arruela (18) e bucha 105x115x44 (20) aquecida a 110-120 °C no bico do suporte do diferencial (p. 506). No suporte traseiro (23): buchas (24) com selante, bucha 115x120x42 (21), vedador (19) e anel O (22) (p. 506-507).", refs:["18","20","23","24","21","19","22"]},
    {t:"Munhão da frente", d:"Arruela (18) e buchas 105x115x44 (25) no munhão da viga; suporte dianteiro (26) com buchas (24), bucha (21) e vedador (19); bico de graxa (27) (p. 508-509).", refs:["18","25","26","24","21","19","27"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheX = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 44), 0, 0, -90)); };
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 40), 90, 0, 0)); };
    const latheY = (pts, m) => { m.side = THREE.DoubleSide; return wrap(lathe(pts, m, 36)); };
    const KZ = 62, PY = 11.5, RX = 15;   /* pinos em ±KZ; face de trás da viga em x = RX */
    /* 1 viga do eixo */
    { const o = new THREE.Group(), m = M.color(0x232628,.4,.5);
      o.add(rbox(30, 28, 30, 7, m));
      { const sp = sphere(15.5, m); sp.scale.set(1, .9, 1); o.add(sp); }
      [1,-1].forEach(s=>{
        const arm = rbox(14, 15, 34, 4, m); arm.position.z = s*32; o.add(arm);
        const arm2 = rbox(12, 12, 8, 3, m); arm2.position.z = s*51; o.add(arm2);
        /* garfo das pontas */
        [1,-1].forEach(u=>{ const ear = rbox(14, 5, 15, 2, m); ear.position.set(0, u*(PY-2.6), s*(KZ-2)); o.add(ear);
          o.add(cylY(6, 5, m, 0, u*(PY-2.5), s*KZ)); o.add(annY(3.6, 2.6, .2, M.dark(), 0, u>0 ? PY : -PY-.2, s*KZ)); });
        o.add(latheZ([[5.4,0],[7.8,0],[7.8,3],[5.4,3]].map(([r,z])=>[r, s*(z+53)]), m));
        /* reforço embaixo do braço */
        const rib = rbox(4, 4, 26, 1.5, m); rib.position.set(0, -8, s*30); o.add(rib);
        /* olhal do batente */
        o.add(rbox(4, 4, 4, 1, m).translateX(-8.4).translateY(-2).translateZ(s*(KZ-9))); });
      /* face de trás (encosto do suporte do diferencial) */
      const fl = rrect(28, 28, 5); fl.holes.push(circle(0,0,10.5));
      const f = mesh(extX(fl, 1.6, .2), m); f.position.x = RX - 1.6; o.add(f);
      /* munhão da frente */
      o.add(latheX([[6.8,-14],[5.25,-17.5],[5.25,-27],[4.6,-27.5],[3,-27.5],[3,-14]], m));
      /* almofadas de topo */
      [1,-1].forEach(s=>o.add(rbox(8, 3, 8, 1, m).translateY(14).translateZ(s*10)));
      P("1", o, [0,0,0], [0,0,0]); }
    /* 2 respirador */
    P("2", wrap(cylY(.5, 1.6, zinc, 0, .8, 0), hexY(.75, .6, zinc).translateY(.3), cylY(.8, 1, M.rubber(), 0, 2.1, 0)), [0,15.5,6], [0,32,6], true);
    /* pontas: Belleville, bucha superior, cuba do rolamento de esferas, bicos de graxa */
    [1,-1].forEach(s=>{ const Z = s*KZ;
      P("4", wrap(annY(3.2, 2.6, 3.6, M.bronze(), 0, -3.6, 0)), [0,PY,Z], [0,PY+16,Z], true);
      P("3", wrap(rot(lathe([[2.7,0],[3.5,0],[3.5,.15],[2.7,.45]], st(), 36), 0, 0, 0)), [0,PY+.05,Z], [0,PY+24,Z], true);
      P("8", latheY([[1.8,0],[3.5,0],[3.5,-2.8],[3.1,-3],[2.4,-1.2],[1.8,-1]], st()), [0,-PY,Z], [0,-PY-16,Z], true);
      P("9", wrap(rot(lathe([[2.7,0],[3.5,0],[3.5,-.15],[2.7,-.45]], st(), 36), 0, 0, 0)), [0,-PY-.05,Z], [0,-PY-24,Z], true);
      P("27", wrap(cylY(.3, 1.1, M.brass(), 0, .55, 0), hexY(.45, .45, M.brass())), [4.6,PY-1.2,Z-s*1], [4.6,PY+12,Z-s*1], true);
      /* bucha e vedadores da ponta da viga (passagem da junta dupla) */
      P("5", wrap(annZ(5.4, 4.6, 3, M.bronze(), 0, 0, -1.5)), [0,0,s*51.5], [0,0,s*80], true);
      P("6", latheZ([[4.6,0],[5.4,0],[5.4,1],[4.8,1.2]].map(([r,z])=>[r,s*z]), M.rubber()), [0,0,s*53.4], [0,0,s*86], true);
      P("7", latheZ([[4.4,0],[7.6,0],[7.6,1.4],[5,1.6]].map(([r,z])=>[r,s*z]), M.rubber()), [0,0,s*54.8], [0,0,s*92], true);
    });
    /* 11 suporte do diferencial */
    { const o = new THREE.Group(), m = M.color(0x232628,.4,.5);
      const fl = rrect(28, 28, 5); for(let i=0;i<10;i++){ const a = i/10*Math.PI*2 + .31; fl.holes.push(circle(Math.cos(a)*11.6, Math.sin(a)*11.6, .7)); }
      const f = mesh(extX(fl, 2, .2), m); o.add(f);
      o.add(latheX([[12.8,2],[12.4,4],[9.5,7.5],[6.8,9.5],[5.25,10],[5.25,20.5],[4.7,21],[3,21],[3,2]], m));
      [[0,1],[0,-1],[1,0],[-1,0]].forEach(([a,b])=>{ const r = rbox(7, a ? 2.2 : 7, a ? 7 : 2.2, .6, m); r.position.set(5.5, b*8.6, a*8.6); o.add(r); });
      /* meias-guias (por dentro, viradas para a frente) */
      [1,-1].forEach(s=>{ const sh = new THREE.Shape(); sh.moveTo(0,8.5); sh.lineTo(-7,8.5); sh.lineTo(-7,-8.5); sh.lineTo(0,-8.5); sh.lineTo(0,-6);
        sh.absarc(-7,0,4.8,-Math.PI/2+.35,Math.PI/2-.35,false); sh.lineTo(0,8.5);
        const g = mesh(extZ(sh, 3, .1), M.cast()); g.position.z = s*8 - 1.5; o.add(g);
        o.add(rbox(3.4, 3.4, 3.4, .5, M.cast()).translateX(-9).translateY(5.5).translateZ(s*8));
        o.add(rbox(3.4, 3.4, 3.4, .5, M.cast()).translateX(-9).translateY(-5.5).translateZ(s*8)); });
      P("11", o, [RX,0,0], [RX+34,0,0], true); }
    /* 10 pinos D15x35, 16 parafusos curtos (em cima), 17 longos (embaixo) */
    [[0,11.6],[0,-11.6]].forEach(([z,y],k)=>P("10", cylX(.75, 3.5, st()), [RX,y,z+(k?3.6:-3.6)], [RX+20,y,z+(k?3.6:-3.6)], true));
    for(let i=0;i<10;i++){ const a = i/10*Math.PI*2 + .31, z = -Math.cos(a)*11.6, y = Math.sin(a)*11.6;
      if(y >= 0) P("16", bolt(V(-1,0,0), .6, 3.3, zinc, .95), [RX+2,y,z], [RX+52,y,z], true);
      else P("17", bolt(V(-1,0,0), .6, 7.5, zinc, .95), [RX+2,y,z], [RX+56,y,z], true); }
    /* 13 buchas centralizadoras e 12 parafusos M14x75 das meias-guias */
    [1,-1].forEach(s=>[5.5,-5.5].forEach(y=>{
      P("13", cylX(.95, 1.6, st()), [RX-7.6,y,s*8], [RX+10,y,s*20], true);
      P("12", bolt(V(1,0,0), .7, 7.5, zinc, 1.15), [RX-10.7,y,s*8], [RX+2,y,s*26], true); }));
    /* bujões */
    P("14", hexY(1.1, .9, zinc), [0,-15.2,-6], [0,-30,-6], true);
    P("14", hexX(1.1, .9, zinc), [-15.4,-6,-8], [-34,-6,-8], true);
    [[RX+6,6,9.6],[RX+6,-6,9.6],[RX+6,6,-9.6],[RX+6,-6,-9.6]].forEach(([x,y,z])=>P("15", wrap(rot(hexZ(.7,.6, zinc),0,0,0)), [x,y,z+Math.sign(z)*.3], [x+34,y,z*1.8], true));
    P("28", hexZ(1.35, .9, zinc), [RX+11,0,11.2], [RX+45,0,20], true);
    P("28", hexZ(1.35, .9, zinc), [RX+11,0,-11.2], [RX+45,0,-20], true);
    /* munhão de trás: arruela, bucha 105x115x44, suporte traseiro, bucha 115x120x42, vedador, anel O */
    const RT = RX + 13;
    P("18", annX(7.4, 5.3, .3, st()), [RX+9.6,0,0], [RX+44,0,0], true);
    P("20", annX(5.75, 5.25, 4.4, M.bronze()), [RT-1,0,0], [RT+40,0,0], true);
    const support = (m, w) => { const o = new THREE.Group();
      o.add(latheX([[6,0],[8.6,0],[8.6,w],[6,w]], m));
      const top = rbox(Math.max(5,w-1), 5, 30, 1.4, m); top.position.set(w/2, 9.8, 0); o.add(top);
      [1,-1].forEach(s=>{ o.add(tube([[w/2,5,s*6.5],[w/2,7.5,s*10]], 2.2, m, 6)); o.add(cylY(2.2, .2, M.dark(), w/2, 12.35, s*11)); });
      return o; };
    P("23", support(M.cast(), 5), [RT-1.2,0,0], [RT+56,0,0], true);
    P("21", annX(6, 5.75, 4.2, M.bronze()), [RT-.8,0,0], [RT+48,0,0], true);
    P("19", latheX([[5.3,0],[6.6,0],[6.6,1],[5.5,1.2]], M.rubber()), [RT-2.4,0,0], [RT+36,0,0], true);
    P("22", torus(5.6, .2, M.rubber(), "x"), [RT+3.8,0,0], [RT+62,0,0], true);
    /* munhão da frente */
    P("18", annX(7.4, 5.3, .3, st()), [-17.1,0,0], [-44,0,0], true);
    P("25", annX(5.75, 5.25, 4.4, M.bronze()), [-22.4,0,0], [-56,0,0], true);
    P("25", annX(5.75, 5.25, 4.4, M.bronze()), [-26.9,0,0], [-60.5,0,0], true);
    { const o = support(M.cast(), 9); o.scale.x = -1; o.children.forEach(c=>{ if(c.material) c.material.side = THREE.DoubleSide; });
      P("26", o, [-18.6,0,0], [-74,0,0], true); }
    P("21", annX(6, 5.75, 4.2, M.bronze()), [-23,0,0], [-66,0,0], true);
    P("19", latheX([[5.3,0],[6.6,0],[6.6,-1],[5.5,-1.2]], M.rubber()), [-17.4,0,0], [-50,0,0], true);
    /* buchas dos furos dos suportes (24) e bicos de graxa dos suportes (27) */
    [[RT+1.3,1],[-23.1,-1]].forEach(([x,k])=>[1,-1].forEach(s=>P("24", annY(1.5, 1.05, 4.8, st()), [x,7.5,s*11], [x+k*30,26,s*11], true)));
    P("27", wrap(cylY(.3, 1.1, M.brass(), 0, .55, 0), hexY(.45, .45, M.brass())), [RT+1.3,8.6,0], [RT+56,22,0], true);
    P("27", wrap(cylY(.3, 1.1, M.brass(), 0, .55, 0), hexY(.45, .45, M.brass())), [-23.1,8.6,0], [-74,22,0], true);
  }});
