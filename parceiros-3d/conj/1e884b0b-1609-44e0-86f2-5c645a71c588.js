/* assento */
REG({ id:"1e884b0b-1609-44e0-86f2-5c645a71c588", onde:"No posto do operador, sobre o suporte do assento em cima da carcaça do eixo traseiro; o assento olha para a frente (-X) e o encosto fica para trás.", cam:[-1.1,.8,1.1],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo; a distribuição exata dos parafusos é aproximada.",
  steps:[
    {t:"Coxins", d:"Luvas do assento (6) por baixo e isoladores de borracha (4) nos seis furos do suporte, abaixo da base.", refs:["6","4"]},
    {t:"Base do assento", d:"Base do assento (2) sobre os isoladores.", refs:["2"]},
    {t:"Fixar a base", d:"Arruelas lisas M10 (5) e porcas de nylon M10 (3) nos quatro prisioneiros; nos outros dois pontos, parafusos M10x45 (8) com arruela (5).", refs:["5","3","8"]},
    {t:"Assento", d:"Assento Grammer (1) sobre a base, preso pelos parafusos flangeados M10x25 (7) e porcas flangeadas M10 (9).", refs:["1","7","9"]},
    {t:"Conferir", d:"Teste o trilho de regulagem para frente e para trás e o cinto de segurança antes de liberar o trator.", refs:["1"]}],
  build(P){
    const zn = M.zinc(), Y2 = 0;
    const ISO = [[-14,-16],[-14,16],[2,-17],[2,17],[15,-15],[15,15]];
    /* 2: base com abas dobradas */
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.4,.5);
      const s = poly([[-19,-19],[19,-19],[19,19],[-19,19],[-19,6],[-15,6],[-15,-6],[-19,-6]]);
      ISO.forEach(([x,z])=>s.holes.push(circle(x,-z,.6))); [[-6,-8],[-6,8],[8,-9],[8,9]].forEach(([x,z])=>s.holes.push(circle(x,-z,.45)));
      o.add(mesh(extY(s, .4), m));
      [1,-1].forEach(sd=>{ o.add(box(38, 3, .4, m, 0, -1.3, sd*12)); o.add(box(38, .4, 3.2, m, 0, -2.8, sd*13.6)); });
      P("2", o, [0,Y2,0], [0,0,0]); }
    /* 4 e 6: isoladores e luvas embaixo */
    ISO.forEach(([x,z],k)=>{
      P("4", wrap(cylY(1.7, 1.2, M.rubber(), 0, -.6, 0), cylY(1.5, .5, M.rubber(), 0, -1.45, 0, 1.6), cylY(1.7, 1.2, M.rubber(), 0, -2.3, 0), annY(.9,.55,.2, zn, 0,-.1,0)), [x, Y2, z], [0,-10,0]);
      P("6", wrap(cylY(.55, 3.2, zn, 0, 1.6, 0), cylY(1.4, .25, zn, 0, -.1, 0)), [x, Y2-3.0, z], [0,-17,0]); });
    /* 5 + 3 nos quatro, 8 + 5 nos outros dois */
    ISO.forEach(([x,z],k)=>{ const top = Y2+.4;
      P("5", washer(V(0,1,0), 1.3,.55,.23, zn), [x, top+.23, z], [0,10,0]);
      if(k===2||k===3) P("8", bolt(V(0,-1,0), .5, 4.5, zn, .9), [x, top+.46, z], [0,16,0]);
      else P("3", wrap(nut(V(0,1,0), .5, 1.0, zn), cylY(.7,.3, M.color(0x2b5fbf,0,.6), 0,.6,0)), [x, top+.96, z], [0,16,0]); });
    /* 7 de cima, 9 por baixo */
    [[-6,-8],[8,9]].forEach(([x,z])=>{ P("7", bolt(V(0,-1,0), .5, 2.55, zn, .9), [x, 2.3, z], [0,30,0]); P("9", nut(V(0,1,0), .5, .8, zn), [x, Y2-.4, z], [0,-6,0]); });
    /* 1: assento Grammer preto (vinil) com suspensão, almofada moldada, encosto com abas, concha plástica e cinto */
    { const o = new THREE.Group(), fab = M.color(0x232628,0,.62), seam = M.color(0x0f1112,0,.9), pl = M.color(0x18191b,.1,.5), st = M.color(0x50565b,.6,.4);
      /* trilhos e suspensão (fole de borracha) */
      [1,-1].forEach(sd=>{ o.add(box(36, 1.2, 3, st, 0, 1.0, sd*10)); o.add(box(30, 1, 2, st, 0, 2.1, sd*10)); });
      o.add(box(34, 1, 30, st, 0, 3.0, 0));
      for(let i=0;i<4;i++) o.add(place(rbox(30-i*.5, 1.6, 26-i*.5, .7, M.rubber()), 0, 4.2+i*1.5, 0));
      o.add(box(34, 1, 32, st, 0, 10.2, 0));
      /* alavanca do trilho e manopla de regulagem do peso */
      o.add(tube([[-17,4.5,-6],[-20,4.5,-4],[-21.5,4.6,0],[-20,4.5,4],[-17,4.5,6]], .35, st, 20));
      o.add(place(rbox(2.4, 3.2, 6, .8, pl), -18, 7.2, 0));
      o.add(cylX(1.6, 1.6, pl, -19.6, 7.2, 0));
      /* concha da almofada */
      o.add(place(rbox(47, 4.5, 47, 1.8, pl), 0, 12.6, 0));
      /* almofada: miolo, abas laterais elevadas e rolo da frente */
      o.add(place(rbox(38, 6.5, 30, 3, fab), 1, 17.3, 0));
      [1,-1].forEach(sd=>{ o.add(place(rbox(42, 8.5, 9, 3.8, fab), 0, 18.2, sd*18.6));
        o.add(box(37, .35, .6, seam, 1, 20.6, sd*14.6)); });
      o.add(place(rbox(9, 8, 44, 3.8, fab), -18.5, 17.6, 0));
      o.add(box(.6, .35, 29, seam, -14, 20.6, 0));
      /* encosto inclinado: parte lombar mais larga, topo arredondado, abas e concha atrás */
      const bk = new THREE.Group();
      bk.add(place(rbox(9, 52, 40, 5, fab), 0, 0, 0));
      bk.add(place(rbox(2, 42, 24, 1, fab), -4.2, -2, 0));
      [1,-1].forEach(sd=>{ bk.add(place(rbox(7, 32, 6.5, 3, fab), -2.6, -8, sd*19.2));
        bk.add(box(.4, 38, .5, seam, -5.3, -2, sd*12.2)); });
      bk.add(box(.4, .5, 24, seam, -5.3, 6, 0)); bk.add(box(.4, .5, 24, seam, -5.3, -12, 0));
      /* emblema redondo em relevo no alto */
      bk.add(cylX(2.4, .5, M.color(0x3a3e42,.3,.4), -5.3, 13, 0));
      /* concha plástica de trás */
      bk.add(place(rbox(4, 50, 40, 3, pl), 5.6, -2, 0));
      bk.add(cylZ(1.6, 2, pl, 2, -24, 21.5));
      bk.position.set(18, 44, 0); bk.rotation.z = -12*Math.PI/180; o.add(bk);
      /* cinto e fivela */
      o.add(tube([[18,21,-20],[10,22.4,-16],[0,22.8,-6],[-4,22.7,0]], .25, M.color(0x111111,0,.8), 30));
      o.add(box(3.5, 1.2, 2.5, M.color(0xb0b5b8,.7,.3), -4, 22.9, 1.5));
      o.add(tube([[18,21,20],[14,22.4,16],[8,22.7,8],[0,22.8,4]], .25, M.color(0x111111,0,.8), 30));
      o.add(place(rbox(5, 2.2, 3, .6, M.red()), 0, 22.9, 4));
      P("1", o, [0, 3.2, 0], [0, 38, 0]); }
  }});