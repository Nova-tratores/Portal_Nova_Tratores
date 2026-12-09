/* Carcaça de articulação e cilindro de direção 2022 — 6075 P1 (6060 4WD GROUP80) */
REG({ id:"31c21790-97a0-49a5-aeec-d5cf94c4f8db", modelo:"P1",
  onde:"Nas pontas do eixo dianteiro 4WD: as carcaças da articulação (mangas) com os pinos mestres; atrás do eixo, o cilindro de direção de dupla haste, ligado aos braços das mangas pelas ponteiras.",
  cam:[.8,.7,1.2],
  fonte:"Desenho GROUP80 (versão 2022) do catálogo P1. As peças seguem o eixo do tipo Carraro do Manual de Serviço Linha 6000: grupo do cilindro de direção (juntas esféricas, tirantes, contraporcas soltas até a convergência, porcas novas), p. 482-486; manga com bucha, anel de vedação, pinos de baixo e de cima e batente de direção (parafuso, porca e bucha espaçadora), p. 495-498; ângulo de direção 43° a 45°, p. 451; convergência e batente, p. 557-561. Os torques desse capítulo ficam na tabela C.7, que não veio no texto do manual: nenhum torque aqui. Medidas estimadas pela bitola dianteira da ficha técnica.",
  steps:[
    {t:"Cilindro", d:"Haste (24) no cilindro (20) com os kits de vedação (22), cabeçotes (21) e anéis elásticos (23) nos dois lados.", refs:["24","20","22","21","23"]},
    {t:"Cilindro no eixo", d:"Assente o cilindro no suporte do eixo e aperte os parafusos M16x45 (13) (p. 484).", refs:["13"]},
    {t:"Mangas", d:"Bucha (17) e anel de vedação (18) em cada carcaça da articulação (5 e 14), e a tampa (12) por dentro (p. 496).", refs:["5","14","17","18","12"]},
    {t:"Pinos mestres", d:"Engraxe os assentos, monte o pino de baixo (7) e o de cima (3) com os parafusos M12x30 (2) (p. 497-498). Pinos graxeiros (1) e bujões (4).", refs:["7","3","2","1","4"]},
    {t:"Ponteiras", d:"Rosqueie as ligações da ponteira (8) nas pontas da haste, com as contraporcas soltas. Pino da ponteira no braço da manga com porca M18 (6) nova (p. 485). Aperte as contraporcas só depois de acertar a convergência (p. 486 e 558).", refs:["8","6"]},
    {t:"Batente de direção", d:"Parafuso M16x100 (16) com a bucha (19) e a porca M16 (15). Ajuste o ângulo de direção (<em>43° a 45°</em>, p. 451) antes de apertar a porca (p. 495 e 559).", refs:["16","19","15"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 44), 90, 0, 0)); };
    const KZ = 62, CX = 17, CY = 5, AZ = 52;   /* pinos mestres em ±KZ; cilindro em (CX,CY); olhal do braço em ±AZ */
    const OUT = 40;   /* afastamento lateral na vista explodida */
    [1,-1].forEach(s=>{ const Z = s*KZ, EZ = s*(KZ+OUT);
      /* carcaça da articulação (5 = LE, 14 = LD) */
      { const o = new THREE.Group(), m = M.red();
        o.add(rbox(17, 17, 12, 3.5, m));
        [1,-1].forEach(u=>{ o.add(cylY(6.2, 4.2, m, 0, u*9.8, 0)); o.add(rbox(14, 3, 12, 1.2, m).translateY(u*8.6)); });
        o.add(latheZ([[6.8,0],[8.4,0],[9.4,1.2],[12.5,1.6],[12.5,4],[8,4.4],[7.4,9],[6.6,9.4],[5.5,9.4],[5.5,0]].map(([r,z])=>[r, z*s + s*5.6]), m));
        for(let i=0;i<8;i++){ const a = i/8*Math.PI*2 + Math.PI/8; o.add(cylZ(.9, .3, M.dark(), Math.cos(a)*10.7, Math.sin(a)*10.7, s*9.8)); }
        o.add(latheZ([[5.6,0],[7.2,0],[7.2,-4.5],[5.6,-4.5]].map(([r,z])=>[r, z*s - s*5.6]), m));
        /* braço de direção para trás */
        o.add(tube([[5,2,-s*1],[10,3.5,-s*4],[CX-.2,CY-5.2,-s*(KZ-AZ)]], 2.1, m, 18));
        o.add(cylY(2.9, 3, m, CX, CY-5.2, -s*(KZ-AZ)));
        /* olhal do batente */
        o.add(rbox(4.5, 4.5, 4.5, 1, m).translateX(-8.6).translateY(-3).translateZ(-s*2.6));
        P(s>0 ? "5" : "14", o, [0,0,Z], [0,0,EZ], true); }
      /* bujões (4 por manga) */
      [[8.7,3.5,0],[8.7,-3.5,0],[-8.7,3.5,0],[-8.7,-3.5,0]].forEach(([x,y,z])=>P("4", wrap(rot(hexX(.75,.7, st()),0,0,0)), [x+Math.sign(x)*.35, y, Z+z], [x*2.4, y, EZ+z], true));
      /* pinos mestres de cima (3) e de baixo (7) */
      [1,-1].forEach(u=>{ const o = new THREE.Group(), m = M.cast();
        o.add(rbox(10.6, 1.6, 10.6, .8, m)); o.add(cylY(4.2, 1.6, m, 0, -u*1.6, 0)); o.add(cylY(2.7, 6, st(), 0, -u*5.2, 0));
        const Y = u*12.7;
        P(u>0 ? "3" : "7", o, [0,Y,Z], [0,u*34,EZ], true);
        [[-3.8,-3.8],[3.8,-3.8],[-3.8,3.8],[3.8,3.8]].forEach(([a,b])=>P("2", bolt(V(0,-u,0), .6, 3, zinc, 1), [a,Y+u*.8,Z+b], [a,u*44,EZ+b], true));
        P("1", wrap(cylY(.3, 1.1, M.brass(), 0, u*.55, 0), hexY(.45, .45, M.brass())), [1.6,Y+u*1,Z+s*1.6], [1.6,u*50,EZ+s*1.6], true); });
      /* bucha, anel de vedação e tampa no lado de dentro */
      P("17", wrap(annZ(4.2, 3.3, 3.6, M.bronze(), 0, 0, -1.8)), [0,0,Z-s*8], [0,0,s*(KZ-12)], true);
      P("18", wrap(annZ(5.5, 3.4, 1.1, M.rubber(), 0, 0, -.55)), [0,0,Z-s*10.6], [0,0,s*(KZ-18)], true);
      P("12", wrap(latheZ([[3.5,0],[7.3,0],[7.3,.5],[5.5,.6],[5.5,1.6],[3.5,1.6]].map(([r,z])=>[r,-s*z]), zinc)), [0,0,Z-s*10.2], [0,0,s*(KZ-24)], true);
      /* batente de direção */
      P("16", bolt(V(1,0,0), .8, 10, st(), 1.3), [-15.6,-3,Z-s*2.6], [-34,-3,EZ-s*2.6], true);
      P("19", wrap(annX(1.5, .82, 2.2, st())), [-14.4,-3,Z-s*2.6], [-27,-3,EZ-s*2.6], true);
      P("15", nut(V(1,0,0), .8, 1.4, st()), [-12.2,-3,Z-s*2.6], [-21,-3,EZ-s*2.6], true);
      /* porca M18 do pino da ponteira, embaixo do olhal do braço */
      P("6", nut(V(0,1,0), .9, 1.6, st()), [CX,CY-8.3,s*AZ], [CX,CY-20,s*(AZ+OUT*.6)], true);
    });
    /* cilindro de direção (20) */
    { const o = new THREE.Group(), m = M.color(0x2b2f33,.45,.45);
      o.add(cylZ(4, 50, m));
      [1,-1].forEach(s=>{ o.add(cylZ(4.4, 2.6, m, 0, 0, s*23.7)); o.add(cylY(.9, 1.6, M.brass(), 0, 4.6, s*20.5)); });
      /* pés de fixação */
      [1,-1].forEach(s=>{ o.add(rbox(5, 4, 3, .6, m).translateY(-4.6).translateZ(s*9)); o.add(rbox(5, 1.6, 3, .4, m).translateY(-6.8).translateZ(s*9)); });
      P("20", o, [CX,CY,0], [CX,CY+16,0], true); }
    [1,-1].forEach(s=>P("13", bolt(V(0,1,0), .8, 4.5, st(), 1.3), [CX,CY-7.6,s*9], [CX,CY-20,s*9], true));
    /* haste dupla (24) */
    P("24", wrap(cylZ(1.9, 74, M.color(0xdfe3e6,.9,.18)), cylZ(3.6, 3.2, st())), [CX,CY,0], [CX,CY+30,0], true);
    [1,-1].forEach(s=>{
      P("21", wrap(cylZ(3.6, 3.4, st(), 0, 0, 0), cylZ(2.5, 1.4, st(), 0, 0, s*2.3)), [CX,CY,s*23.4], [CX,CY+30,s*33], true);
      P("22", wrap(torus(2.7, .35, M.rubber(), "z"), torus(3.6, .25, M.rubber(), "z").translateZ(-s*1.1), torus(2.3, .3, M.rubber(), "z").translateZ(s*1.4)), [CX,CY,s*25.6], [CX,CY+30,s*39], true);
      P("23", torus(3.85, .15, M.dark(), "z"), [CX,CY,s*26.4], [CX,CY+30,s*44], true);
      /* ligações da ponteira (8): junta esférica axial, contraporca e tirante com terminal */
      { const o = new THREE.Group();
        o.add(sphere(2.3, st())); o.add(cylZ(1.6, 1.6, M.rubber(), 0, 0, -s*1.7)); o.add(cylZ(1.3, 4, st(), 0, 0, s*2.6));
        o.add(nut(V(0,0,1), .8, 1.2, st()).translateZ(s*5));
        const L = AZ - 37 - 6;
        o.add(cylZ(1.3, L, st(), 0, 0, s*(5.6 + L/2)));
        o.add(sphere(2.6, st(), 0, 0, s*(AZ-37)));
        o.add(cylY(2.2, 1.8, M.rubber(), 0, -1.9, s*(AZ-37)));
        o.add(cylY(.9, 6, st(), 0, -4.6, s*(AZ-37)));
        P("8", o, [CX,CY,s*37], [CX,CY-12,s*(37+OUT*.6)], true); }
    });
  }});
