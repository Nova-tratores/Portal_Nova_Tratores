/* Conjunto Painel do Piso — 6075 P1 (6075G91) */
REG({ id:"8b5a094c-dd97-442d-9e19-4fd4a19d2f23", modelo:"P1",
  onde:"Plataforma do operador, toda preta: chapa do piso de lado a lado entre as paredes dos para-lamas, tapete de borracha na frente (pés e pedais), caixa central sob o assento e consoles dos dois lados (direito: câmbio, grupos, quadrante e válvula auxiliar; esquerdo: 4x4 e TDP), que escondem as hastes e tirantes; degrau externo do lado esquerdo e coifa da alavanca de marchas.",
  cam:[.9,.9,1],
  fonte:"Desenho 6075G91 do catálogo P1 e foto do posto do operador (Revista Cultivar: piso plano com tapete de borracha). O manual não traz montagem nem torques do piso: passos na ordem do desenho. O desenho também mostra suportes e o painel externo direito, que não estão na lista desta figura no Portal e não foram modelados. Medidas estimadas: piso em y 112 (acima da carcaça da embreagem), de x 128 (embaixo da tampa do painel) até a ROPS, largura 108 cm entre as paredes dos para-lamas; caixa central e consoles fechando o vão para as hastes ficarem por baixo. Desenhado nas coordenadas do trator.",
  numDesenho:{"A1":"3","A12":"7"},
  steps:[
    {t:"Suportes e piso central", d:"Apoie o conjunto do piso central (A13) nos suportes e prenda com parafusos M10 (A5, A8), arruelas (A16, A14) e porcas M8 (A15).", refs:["A13","A5","A8","A16","A14","A15"]},
    {t:"Painel externo", d:"Painel do piso externo esquerdo (A7), o degrau, com parafusos M8 (A9, A11).", refs:["A7","A9","A11"]},
    {t:"Tampa 4x4", d:"Tampa 4x4 (A12) com parafusos M6 (A18).", refs:["A12","A18"]},
    {t:"Tapete", d:"Estenda o painel do piso (A1, tapete) e prenda com os clipes triangulares (A3) e parafusos M8 (A2). Feche os furos sem uso com os bujões (A4, A6).", refs:["A1","A3","A2","A4","A6"]},
    {t:"Alavanca e coifa", d:"Coloque a alavanca de marchas baixa (A10) e a borracha sanfonada (A17) por cima, bem assentada no tapete para não entrar poeira.", refs:["A10","A17"]}],
  build(P){
    const st = M.color(0x232628,.35,.55), rb = M.rubber(), zn = M.zinc(), Y = 112;
    /* A13: conjunto do piso central = chapa do piso, caixa sob o assento e consoles laterais (chapa preta) */
    { const o = new THREE.Group();
      o.add(box(108, .8, 108, st, 182, Y-1, 0));                                   /* chapa: x 128 a 236, z ±54 */
      o.add(box(14, .8, 42, st, 243, Y-1, -33)); o.add(box(8, .8, 26, st, 240, Y-1, 41));
      /* caixa central sob o assento: frente inclinada */
      { const sh = poly([[172,Y],[236,Y],[236,131],[178,131],[172,125]]); const m = mesh(extZ(sh, 60), st); m.position.z = -30; o.add(m); }
      /* console direito (x 188 a 250, z -54 a -33) e esquerdo (x 188 a 244, z 28 a 54), frente inclinada, tampo com borda */
      const cons = (x0, x1, z0, z1, yt) => { const sh = poly([[x0,Y],[x1,Y],[x1,yt],[x0+8,yt],[x0,yt-10]]); const m = mesh(extZ(sh, z1-z0, .4), st); m.position.z = z0; o.add(m);
        o.add(box(x1-x0-8, .6, z1-z0-2, M.color(0x1a1c1e,.2,.7), (x0+8+x1)/2, yt+.3, (z0+z1)/2)); };
      cons(188, 250, -54, -33, 141); cons(188, 244, 28, 54, 134);
      /* rasgos de borracha no tampo dos consoles, por onde passam as alavancas */
      [[200,-37],[205,-45],[212,-45],[228,-44],[243,-27]].forEach(([x,z])=>o.add(box(8, .5, 2.6, rb, x, z < -32 ? 141.7 : 131.6, z)));
      [[212,34],[180,36]].forEach(([x,z])=>o.add(box(8, .5, 2.6, rb, x, 134.7, z)));
      P("A13", o, [0,0,0], [0,-20,0]); }
    /* A1: tapete de borracha na frente (pés e pedais), com nervuras */
    { const o = new THREE.Group(); const sh = rrect(44, 96, 3, 0, 0); sh.holes.push(circle(-10, 24, 3)); sh.holes.push(circle(-10, -24, 3));
      const m = mesh(extY(sh, .8, .2), rb); o.add(m);
      for(let i=0;i<10;i++) o.add(box(40, .5, 1.2, rb, 0, .9, -40.5+i*9));
      P("A1", o, [150,Y-.2,0], [0,24,0]); }
    /* A7: painel do piso externo esquerdo (degrau na frente do para-lama esquerdo) */
    { const o = new THREE.Group(); const sh = rrect(19, 24, 2); for(let i=0;i<2;i++) for(let j=0;j<3;j++) sh.holes.push(circle(-4.5+i*9, -7+j*7, 2));
      o.add(mesh(extY(sh, .5), st)); o.add(box(19, 10, .5, st, 0, -5, 12)); o.add(box(.5, 10, 24, st, -9.5, -5, 0));
      P("A7", o, [134,Y-1.5,66], [0,-10,26]); }
    /* A12: tampa 4x4 no tampo do console esquerdo, onde passa a alavanca da tração */
    P("A12", mesh(extY(rrect(14, 10, 1.5), .4, .1), M.color(0x8a8f93,.5,.4)), [180,134.6,38], [0,30,0]);
    [[-5],[5]].forEach(([dx])=>P("A18", bolt(V(0,-1,0), .3, 1.25, zn, .55), [180+dx,135.4,42], [0,36,0]));
    /* A10: alavanca de marchas (sai da caixa de câmbio, passa pela caixa central e dobra para a direita do assento) + A17 coifa */
    { const o = new THREE.Group(); o.add(tube([[184,108,-7],[184,124,-8],[184,131,-10],[186,142,-20],[187,152,-30],[188,166,-34]], 1.1, M.steel(), 60));
      o.add(sphere(2.6, M.black(), 188.4, 168.6, -34.5)); o.add(cylY(2.2, 4, M.black(), 188.2, 166.4, -34.4));
      P("A10", o, [0,0,0], [0,44,0]); }
    { const pts = [[6,0],[6,.8],[5,1.5],[5.4,2.6],[4.2,3.4],[4.6,4.6],[3.4,5.4],[3.7,6.6],[2.6,7.4],[2.9,8.6],[1.6,9.6],[1.6,11]];
      P("A17", lathe(pts, rb, 36), [184,131,-10], [0,30,0]); }
    /* clipes e parafusos do tapete */
    [[130,-46],[130,46],[170,-46],[170,46]].forEach(([x,z])=>{
      P("A3", mesh(extY(poly([[-1.6,-1.2],[1.6,-1.2],[0,1.6]]), .4), M.dark()), [x,Y+.6,z], [0,10,0]);
      P("A2", bolt(V(0,-1,0), .4, 1.6, zn, .75), [x,Y+1,z], [0,32,0]); });
    P("A4", wrap(cylY(.6,.5,M.black()), cylY(.8,.15,M.black(),0,.3,0)), [140,Y+.6,24], [0,16,0]);
    P("A6", wrap(cylY(1.8,.5,M.black()), cylY(2.2,.2,M.black(),0,.3,0)), [140,Y+.6,-24], [0,16,0]);
    /* fixação do piso central */
    [[132,-50],[232,-50],[132,50],[232,50]].forEach(([x,z],i)=>{
      P(i%2 ? "A8" : "A5", bolt(V(0,-1,0), .5, i%2?2.55:2, zn, .9), [x,Y-.2,z], [0,-6,0]);
      P(i%2 ? "A14" : "A16", washer(V(0,1,0), i%2?1.1:1.2, .5, .3, zn), [x,Y-.4,z], [0,-10,0]); });
    [[200,-52],[200,52]].forEach(([x,z])=>P("A15", nut(V(0,1,0), .4, .8, zn), [x,Y-2,z], [0,-26,0]));
    [[128,60],[140,60],[128,72],[140,72]].forEach(([x,z],i)=>P(i<2 ? "A9" : "A11", bolt(V(0,-1,0), .4, i<2?2.5:2, zn, .75), [x,Y-.8,z], [0,10,26]));
  }});
