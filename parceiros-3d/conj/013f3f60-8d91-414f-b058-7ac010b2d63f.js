/* Carcaça da articulação e cilindro de direção — 6075 P1 (6075G18) */
REG({ id:"013f3f60-8d91-414f-b058-7ac010b2d63f", modelo:"P1",
  onde:"Eixo dianteiro 4WD: as duas carcaças da articulação (mangas) nas pontas, com os pinos mestres, e o cilindro de direção de dupla haste atrás do eixo, ligado a elas pelos braços de direção.",
  cam:[.8,.7,1.2],
  fonte:"Desenho 6075G18 do catálogo P1. O catálogo não diz o fabricante deste eixo; as peças lembram o eixo Carraro do Manual de Serviço Linha 6000: grupo do cilindro de direção (juntas esféricas, tirantes, contraporcas, porcas novas), p. 482-486; munhões com bucha, anel de vedação e batente de direção (parafuso, porca e bucha espaçadora), p. 495-498; ângulo de direção 43° a 45°, p. 451; convergência e batente, p. 557-559. Os torques desse capítulo estão numa tabela (C.7) que não veio no texto do manual: nenhum torque aqui. Medidas estimadas pela bitola dianteira da ficha técnica.",
  alias:{"8":["9","10","11"]},
  steps:[
    {t:"Cilindro", d:"Haste (24) no cilindro (20) com os kits de vedação (22), cabeçotes (21) e anéis elásticos (23) nas duas pontas.", refs:["24","20","22","21","23"]},
    {t:"Cilindro no eixo", d:"Assente o cilindro no suporte do eixo e aperte os parafusos M16x45 (13) (p. 484).", refs:["13"]},
    {t:"Braços de direção", d:"Rosqueie as juntas esféricas (9) na haste; tirantes (11) com as contraporcas (10) soltas. Porcas M18 (6) novas nos pinos dos terminais (p. 485). Aperte as contraporcas só depois de acertar a convergência (p. 486 e 558).", refs:["8","9","11","10","6"]},
    {t:"Carcaças da articulação", d:"Bucha (17), anel de vedação (18) e tampa (12) em cada carcaça (5 e 14) (p. 496).", refs:["5","14","17","18","12"]},
    {t:"Pinos mestres", d:"Engraxe os assentos, monte o pino de baixo (7) e o de cima (3) com os parafusos M12x30 (2) (p. 497-498). Bicos de graxa (1) e bujões (4).", refs:["7","3","2","1","4"]},
    {t:"Batente de direção", d:"Parafuso M16x100 (16) com a bucha (19) e a porca (15). Ajuste o ângulo de direção (<em>43° a 45°</em>, p. 451) antes de apertar a porca (p. 495 e 559).", refs:["16","19","15"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const KZ = 64, CX = 16, CY = 6;
    /* carcaças da articulação: s=+1 esquerda (5), s=-1 direita (14) */
    [1,-1].forEach(s=>{ const ref = s>0 ? "5" : "14", m = M.color(0x232628,.4,.5), Z = s*KZ;
      { const o = new THREE.Group();
        o.add(rbox(15, 17, 13, 3, m));
        [1,-1].forEach(u=>o.add(cylY(5.6, 3.4, m, 0, u*9.6, 0)));
        const fl = disc(11.5, 6.2); for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; fl.holes.push(circle(Math.cos(a)*9.5, Math.sin(a)*9.5, .7)); }
        const f = mesh(extZ(fl, 2, .15), m); f.position.z = s>0 ? 6.4 : -8.4; o.add(f);
        o.add(cylZ(6.2, 5, m, 0, 0, -s*8.5));
        o.add(tube([[4,1.5,-s*2],[10,3,-s*5],[CX,CY-1,-s*7]], 1.8, m, 16));
        o.add(cylY(2.6, 4, m, CX, CY-1, -s*7));
        o.add(rbox(4, 4, 4, .8, m).translateX(-8).translateY(-4).translateZ(-s*3));
        P(ref, o, [0,0,Z], [0,0,s*(KZ+30)]); }
      /* bujões */
      [[7.6,4,0],[7.6,-4,0],[-7.6,4,0],[0,-8.6,s*4]].forEach(([x,y,z])=>{ const b = hexX(.7,.8, st()); P("4", wrap(b), [x+Math.sign(x)*.3, y, Z+z], [x*2.2, y, s*(KZ+30)+z]); });
      /* pinos mestres e tampas */
      [1,-1].forEach(u=>{ const ref2 = u>0 ? "3" : "7";
        const o = new THREE.Group(); o.add(rbox(9, 1.4, 9, .8, M.cast())); o.add(cylY(2.6, 5, st(), 0, -u*3, 0));
        P(ref2, o, [0,u*12,Z], [0,u*30,s*(KZ+30)]);
        [[-3.4,-3.4],[3.4,-3.4],[-3.4,3.4],[3.4,3.4]].forEach(([a,b])=>P("2", bolt(V(0,-u,0), .6, 3, st(), 1), [a,u*12.9,Z+b], [a,u*40,s*(KZ+30)+b]));
        P("1", wrap(cylX(.25, 1, M.brass(), .5), hexX(.4, .4, M.brass())), [4.6,u*12,Z], [8,u*34,s*(KZ+30)]); });
      /* bucha, vedação e tampa do lado de dentro */
      P("17", wrap(annZ(4.0, 3.2, 3.5, M.bronze(), 0, 0, -1.75)), [0,0,Z-s*8.5], [0,0,s*(KZ-14)]);
      P("18", wrap(annZ(4.8, 3.3, 1, M.rubber(), 0, 0, -.5)), [0,0,Z-s*10.5], [0,0,s*(KZ-20)]);
      P("12", wrap(annZ(6.4, 3.4, .4, zinc, 0, 0, -.2)), [0,0,Z-s*11.2], [0,0,s*(KZ-25)]);
      /* batente */
      P("16", bolt(V(1,0,0), .8, 10, st(), 1.3), [-14,-4,Z-s*3], [-30,-4,s*(KZ+30)-s*3]);
      P("19", wrap(annX(1.4, .82, 2, st())), [-12.6,-4,Z-s*3], [-24,-4,s*(KZ+30)-s*3]);
      P("15", nut(V(1,0,0), .8, 1.4, st()), [-10.6,-4,Z-s*3], [-20,-4,s*(KZ+30)-s*3]);
      /* porca M18 do terminal (embaixo do braço) */
      P("6", nut(V(0,1,0), .9, 1.6, st()), [CX,CY-3.9,Z-s*7], [CX,CY-14,Z-s*7]);
    });
    /* cilindro de direção (20) */
    { const o = new THREE.Group(), m = M.color(0x26292c,.4,.5);
      o.add(cylZ(3.8, 52, m));
      [1,-1].forEach(s=>{ o.add(cylZ(4.2, 2.4, m, 0, 0, s*24.6)); o.add(rbox(4, 3, 4, .5, m).translateY(-4.2).translateZ(s*10));
        o.add(cylY(.9, 1.4, M.brass(), 0, 4, s*21)); });
      P("20", o, [CX,CY,0], [CX,CY+14,0]); }
    [1,-1].forEach(s=>P("13", bolt(V(0,-1,0), .8, 4.5, st(), 1.3), [CX,CY-2.4,s*10], [CX,CY-14,s*10]));
    P("24", wrap(cylZ(1.8, 76, M.color(0xd8dde0,.9,.2)), cylZ(3.5, 3, st())), [CX,CY,0], [CX,CY+26,0]);
    [1,-1].forEach(s=>{
      P("21", wrap(cylZ(3.5, 3.2, st(), 0, 0, 0), cylZ(2.4, 1.4, st(), 0, 0, s*2.2)), [CX,CY,s*24.8], [CX,CY+26,s*34]);
      P("22", wrap(torus(2.6, .35, M.rubber(), "z"), torus(3.5, .25, M.rubber(), "z").translateZ(-s*1)), [CX,CY,s*26.4], [CX,CY+26,s*40]);
      P("23", torus(3.75, .14, M.dark(), "z"), [CX,CY,s*26.9], [CX,CY+26,s*44]);
      /* junta esférica axial (9), contraporca (10), tirante com terminal (11) */
      P("9", wrap(sphere(2.3, st()), cylZ(1.3, 3.6, st(), 0, 0, s*2.4), cylZ(1.6, 1.6, M.rubber(), 0, 0, -s*1.6)), [CX,CY,s*39], [CX,CY-10,s*52]);
      P("10", nut(V(0,0,1), .75, 1.2, st()), [CX,CY,s*43.2], [CX,CY-10,s*58]);
      { const o = new THREE.Group(); o.add(cylZ(1.3, 12, st(), 0, 0, s*6)); o.add(sphere(2.6, st(), 0, 0, s*13.6)); o.add(cylY(.9, 4, st(), 0, -3.2, s*13.6)); o.add(cylY(2.2, 1.6, M.rubber(), 0, -1.8, s*13.6));
        P("11", o, [CX,CY,s*43.6], [CX,CY-10,s*64]); }
    });
  }});
