/* Carcaça da Articulação e Cilindro de Direção — 6075 P1 (6075CR02), eixo dianteiro 4WD do tipo Carraro */
REG({ id:"94176b8d-1de9-43de-8e66-e564a3d86f1c", modelo:"P1",
  onde:"Nas pontas do eixo dianteiro 4WD: as carcaças da articulação (mangas) com os pinos mestres; atrás do eixo, o cilindro de direção de dupla haste preso no suporte do diferencial e ligado aos braços das mangas pelos braços de direção.",
  cam:[.8,.7,1.2],
  fonte:"Desenho 6075CR02 do catálogo P1 (eixo do tipo Carraro; desenho de baixa resolução). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro: grupo do cilindro de direção (cilindro assentado no suporte do diferencial com 4 parafusos, juntas esféricas, tirantes, contraporcas soltas até a convergência, porcas novas no terminal), p. 482-486; manga com bucha e anel de vedação, pinos de baixo e de cima e batente (parafuso e porca), p. 494-498; ângulo de direção 43° a 45°, p. 451; convergência e batente, p. 557-561. Os torques desse capítulo ficam na tabela C.7, que não veio no texto do manual: nenhum torque aqui. Parafusos (1): 16 nos pinos e 6 na fixação do cilindro, para fechar os 22 do catálogo. Medidas estimadas pela bitola dianteira da ficha técnica.",
  steps:[
    {t:"Cilindro", d:"Haste completa (21) no cilindro (18) com o kit de vedação (19), cabeçotes (20) e anéis O (22) nos dois lados.", refs:["21","18","19","20","22"]},
    {t:"Cilindro no eixo", d:"Assente o cilindro no suporte do diferencial com martelo de borracha e aperte os parafusos (1) (p. 484).", refs:["1"]},
    {t:"Mangas", d:"Bucha (7) e anel (8) em cada carcaça da articulação (3 e 17) (p. 496).", refs:["3","17","7","8"]},
    {t:"Pinos mestres", d:"Engraxe os assentos, monte o pino de retenção de baixo (5) e o pino mestre de cima (2) com os parafusos (1) (p. 497-498). Pinos graxeiros (6).", refs:["5","2","1","6"]},
    {t:"Braços de direção", d:"Rosqueie as juntas de articulação (15) na haste; braços de direção esquerdo (11) e direito (13) com as porcas M18x1,5 (14) soltas; ponteiras (12 e 16) nos braços das mangas com porcas M18x1,5 (4) novas (p. 485). Aperte as porcas (14) só depois da convergência (p. 486 e 558).", refs:["15","11","13","14","12","16","4"]},
    {t:"Batente de direção", d:"Parafuso M16x75 (10) com porca M16 (9). Ajuste o ângulo de direção (<em>43° a 45°</em>, p. 451) antes de apertar a porca (p. 495 e 559).", refs:["10","9"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 44), 90, 0, 0)); };
    const KZ = 62, CX = 17, CY = 5, AZ = 52, OUT = 40;
    const grease = u => wrap(cylY(.3, 1.1, M.brass(), 0, u*.55, 0), hexY(.45, .45, M.brass()));
    [1,-1].forEach(s=>{ const Z = s*KZ, EZ = s*(KZ+OUT);
      /* carcaça da articulação (3 = LE, 17 = LD) */
      { const o = new THREE.Group(), m = M.red();
        o.add(rbox(18, 18, 12, 4, m));
        [1,-1].forEach(u=>{ o.add(cylY(6.4, 4, m, 0, u*10, 0)); o.add(rbox(15, 3, 12, 1.2, m).translateY(u*8.8)); });
        o.add(latheZ([[6.8,0],[8.4,0],[9.4,1.2],[12.8,1.6],[12.8,4],[8,4.4],[7.4,9],[6.6,9.4],[5.5,9.4],[5.5,0]].map(([r,z])=>[r, z*s + s*5.6]), m));
        for(let i=0;i<8;i++){ const a = i/8*Math.PI*2 + Math.PI/8; o.add(cylZ(.9, .3, M.dark(), Math.cos(a)*10.9, Math.sin(a)*10.9, s*9.8)); }
        o.add(latheZ([[5.6,0],[7.4,0],[7.4,-4.5],[5.6,-4.5]].map(([r,z])=>[r, z*s - s*5.6]), m));
        o.add(tube([[5,2,-s*1],[10,3,-s*4],[CX-.2,CY-5.2,-s*(KZ-AZ)]], 2.2, m, 18));
        o.add(cylY(3, 3, m, CX, CY-5.2, -s*(KZ-AZ)));
        o.add(rbox(4.5, 4.5, 4.5, 1, m).translateX(-8.8).translateY(-3).translateZ(-s*2.6));
        P(s>0 ? "3" : "17", o, [0,0,Z], [0,0,EZ], true); }
      /* pino mestre de cima (2) e pino de retenção de baixo (5), parafusos (1), graxeiros (6) */
      [1,-1].forEach(u=>{ const o = new THREE.Group(), m = M.cast();
        o.add(rbox(10.8, 1.6, 10.8, .8, m)); o.add(cylY(4.3, 1.6, m, 0, -u*1.6, 0)); o.add(cylY(2.7, 6, st(), 0, -u*5.2, 0));
        const Y = u*12.8;
        P(u>0 ? "2" : "5", o, [0,Y,Z], [0,u*34,EZ], true);
        [[-3.9,-3.9],[3.9,-3.9],[-3.9,3.9],[3.9,3.9]].forEach(([a,b])=>P("1", bolt(V(0,-u,0), .6, 3, zinc, 1), [a,Y+u*.8,Z+b], [a,u*44,EZ+b], true));
        P("6", grease(u), [1.6,Y+u*1,Z+s*1.6], [1.6,u*50,EZ+s*1.6], true); });
      /* bucha (7) e anel (8) no lado de dentro */
      P("7", wrap(annZ(4.2, 3.3, 3.6, M.bronze(), 0, 0, -1.8)), [0,0,Z-s*8], [0,0,s*(KZ-12)], true);
      P("8", wrap(annZ(5.5, 3.4, 1.1, M.rubber(), 0, 0, -.55)), [0,0,Z-s*10.6], [0,0,s*(KZ-18)], true);
      /* batente: parafuso M16x75 (10) e porca M16 (9) */
      P("10", bolt(V(1,0,0), .8, 7.5, st(), 1.3), [-14.4,-3,Z-s*2.6], [-32,-3,EZ-s*2.6], true);
      P("9", nut(V(1,0,0), .8, 1.4, st()), [-10.4,-3,Z-s*2.6], [-21,-3,EZ-s*2.6], true);
      /* porca M18x1,5 (4) do pino da ponteira */
      P("4", nut(V(0,1,0), .9, 1.6, st()), [CX,CY-8.3,s*AZ], [CX,CY-20,s*(AZ+OUT*.6)], true);
    });
    /* 18 cilindro da direção com flange de fixação */
    { const o = new THREE.Group(), m = M.color(0x2b2f33,.45,.45);
      o.add(cylZ(4, 46, m));
      [1,-1].forEach(s=>o.add(cylY(.9, 1.6, M.brass(), 0, 4.6, s*18.5)));
      const fl = rbox(6, 3, 30, 1, m); fl.position.set(-4.2, -2, 0); o.add(fl);
      [1,-1].forEach(s=>{ const r = rbox(5, 6, 3, 1, m); r.position.set(-2, -1, s*12); o.add(r); });
      P("18", o, [CX,CY,0], [CX,CY+16,0], true); }
    [[-13],[-6],[6],[13],[-9.5],[9.5]].forEach(([z],i)=>P("1", bolt(V(1,0,0), .7, 4, zinc, 1.15), [CX-7.7, CY-2, z], [CX-26, CY-2, z], true));
    /* 21 haste completa */
    P("21", wrap(cylZ(1.9, 74, M.color(0xdfe3e6,.9,.18)), cylZ(3.6, 3.2, st())), [CX,CY,0], [CX,CY+30,0], true);
    [1,-1].forEach(s=>{
      /* 20 cabeçotes */
      P("20", wrap(cylZ(4.2, 3.4, M.color(0x2b2f33,.45,.45)), cylZ(2.5, 1.4, st(), 0, 0, s*2.3)), [CX,CY,s*24.6], [CX,CY+30,s*34], true);
      /* 19 kit de vedação e 22 anel O */
      P("19", wrap(torus(2.6, .35, M.rubber(), "z"), torus(2.3, .3, M.rubber(), "z").translateZ(s*1.4)), [CX,CY,s*26], [CX,CY+30,s*40], true);
      P("22", torus(3.7, .25, M.rubber(), "z"), [CX,CY,s*23.4], [CX,CY+38,s*26], true);
      /* 15 junta de articulação (axial) e 14 porca M18x1,5 */
      P("15", wrap(sphere(2.3, st()), cylZ(1.6, 1.6, M.rubber(), 0, 0, -s*1.7), cylZ(1.3, 4, st(), 0, 0, s*2.6)), [CX,CY,s*37], [CX,CY-12,s*(37+OUT*.4)], true);
      P("14", nut(V(0,0,1), .9, 1.2, st()), [CX,CY,s*42], [CX,CY-12,s*(42+OUT*.5)], true);
      /* braço de direção (11 esq., 13 dir.) e ponteira (12 esq., 16 dir.) */
      P(s>0 ? "11" : "13", wrap(cylZ(1.3, 6.2, st(), 0, 0, s*3.1)), [CX,CY,s*42.6], [CX,CY-12,s*(42.6+OUT*.55)], true);
      { const o = new THREE.Group(); o.add(cylZ(1.6, 3, st(), 0, 0, s*1.5)); o.add(sphere(2.6, st(), 0, 0, s*(AZ-48.8)));
        o.add(cylY(2.2, 1.8, M.rubber(), 0, -1.9, s*(AZ-48.8))); o.add(cylY(.9, 6, st(), 0, -4.6, s*(AZ-48.8)));
        P(s>0 ? "12" : "16", o, [CX,CY,s*48.8], [CX,CY-12,s*(48.8+OUT*.6)], true); }
      P("6", grease(1), [CX,CY+2.6,s*AZ], [CX,CY+12,s*(AZ+OUT*.6)], true);
    });
  }});
