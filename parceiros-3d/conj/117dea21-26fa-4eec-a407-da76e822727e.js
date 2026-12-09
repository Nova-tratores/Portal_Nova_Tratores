/* sub-conjunto do eixo de entrada: eixo acionado da caixa de marchas com sincronizadores */
REG({ id:"117dea21-26fa-4eec-a407-da76e822727e",
  onde:"Dentro da caixa de marchas, logo atrás da embreagem; é o eixo acionado (lista do catálogo: eixo acionado 5ª marcha CM T21), paralelo ao eixo de acionamento. Modelado com a engrenagem T21 do eixo virada para a frente, como no desenho.",
  cam:[-.5,.6,1.5],
  fonte:"Sequência de montagem do eixo acionado: Manual de Serviço Linha 6000, p. 219-223 (texto curto junto às fotos). Medição do espaçador graduado: p. 219-221. O manual não traz torque para este sub-conjunto.",
  steps:[
    {t:"Rolamento dianteiro", d:"<em>Monte o mancal de rolos cilíndricos no eixo acionado da marcha</em>: rolamento 55x100x21 (4) no eixo (2) (p. 221).", refs:["2","4"]},
    {t:"Espaçadores", d:"<em>Insira o espaçador</em> graduado (16), escolhido pela medida entre as faces dos mancais (p. 219-221), e o espaçador da 4ª (17).", refs:["16","17"]},
    {t:"4ª e 3ª engrenagens", d:"<em>Insira a quarta engrenagem acionada</em> (1). <em>Insira a terceira engrenagem acionada com a bucha</em> (11 com bucha 8) e o anel do corpo da embreagem (10) (p. 221).", refs:["1","11","8","10"]},
    {t:"Sincronizador 2ª/3ª", d:"<em>Insira o anel de sincronização</em> (15). Depois o <em>sub conjunto do segundo e terceiro cubos e o acoplamento</em>: cubo (20), suportes (13) e luva sincronizadora (3). Segundo anel de sincronização (15) (p. 222).", refs:["15","20","13","3"]},
    {t:"2ª engrenagem", d:"Anel do corpo da embreagem (10) e <em>Insira a segunda engrenagem com a bucha</em> (12 com bucha 8) (p. 222).", refs:["10","12","8"]},
    {t:"1ª marcha", d:"Cubo da 1ª (5) e acoplamento z=26 (14). <em>Insira a primeira engrenagem com a bucha</em>: colar z=41 (6) com bucha (7) (p. 223).", refs:["5","14","6","7"]},
    {t:"Rolamento traseiro e porca", d:"<em>Coloque o mancal</em> de esferas 40x90x23 (19), o espaçador (9) e a porca de crimpar (18). O manual avisa: <em>Não reutilize a mesma porca de crimpagem</em> (p. 213).", refs:["19","9","18"]}],
  build(P){
    const st = M.steel(), dk = M.dark();
    const X0 = -18;                          // frente da engrenagem do eixo
    const E = x => [ (x-X0)*1.6 + 4, 0, 0 ]; // deslocamento explodido: afasta para trás
    const gear = (root, tip, n, hole, w, m) => mesh(extX(gearShape(root, tip, n, hole), w, .04), m || st);
    const ring = (ro, ri, w, m) => annX(ro, ri, w, m || st, 0);
    const put = (ref, obj, x, extra) => { const e = E(x); if(extra) e.forEach((v,i)=>e[i]+=extra[i]); P(ref, obj, [x,0,0], e); };
    /* eixo acionado (2) */
    { const o = new THREE.Group();
      const g = gear(3.9, 4.4, 21, 0, 4); g.position.x = X0; o.add(g);
      o.add(cylX(2.75, 3.4, st, X0+5.7));
      o.add(lathe([[0,0],[2.6,0],[2.6,24],[2.2,24.4],[2.0,24.4],[2.0,28],[1.75,28.2],[1.75,30.5],[0,30.5]].map(([r,y])=>[r,y]), st, 32));
      o.children[2].rotation.z = -Math.PI/2; o.children[2].position.x = X0+7.4;
      const sp = mesh(extX(gearShape(2.45, 2.62, 30), 22, 0), st); sp.position.x = X0+8; o.add(sp);
      P("2", o, [0,0,0], [-30,0,0]); }
    put("4", wrap(ring(5, 4.3, 2.1), ring(3.4, 2.75, 2.1), ring(4.3, 3.4, 1.4, dk)), X0+4.5);
    put("16", wrap(ring(3.4, 2.6, .4, M.brass())), X0+6.8);
    put("17", wrap(ring(3.3, 2.6, 3)), X0+7.2);
    put("1", wrap(gear(4.8, 5.4, 26, 2.6, 3), ring(3.6, 2.6, 3.2, st)), X0+10.4);
    /* 3ª engrenagem (11) com bucha (8) e anel (10) */
    put("8", wrap(ring(2.95, 2.62, 2.8, M.bronze())), X0+13.8);
    put("11", wrap(gear(5.8, 6.4, 31, 2.95, 2.4), mesh(extX(gearShape(3.9, 4.15, 32, 2.95), .6), st)), X0+13.8);
    put("10", wrap(mesh(extX(gearShape(4.1, 4.4, 34, 3.4), .5), st)), X0+16.8);
    put("15", wrap(ring(4.2, 3.6, .8, M.bronze()), mesh(extX(gearShape(4.2, 4.45, 34, 4.1), .25), M.bronze())), X0+17.4);
    /* cubo (20), suportes (13), luva (3) */
    put("20", wrap(mesh(extX(gearShape(3.8, 4.05, 34, 2.62), 2.8), st)), X0+18.4);
    [0,1,2].forEach(k=>{ const a = k*2*Math.PI/3; const b = box(1.8, .55, .8, dk); b.rotation.x = a; const r = 4.05;
      const e = E(X0+19.8); P("13", b, [X0+19.8, Math.cos(a)*r, Math.sin(a)*r], [e[0], Math.cos(a)*6, Math.sin(a)*6]); });
    { const o = new THREE.Group(); const s = disc(5.0); s.holes.push(gearShape(4.08, 4.35, 34)); o.add(mesh(extX(s, 2.8, .05), st));
      const gr = torus(4.95, .3, dk, "x"); gr.position.x = 1.4; o.add(gr);
      put("3", o, X0+18.4); }
    put("15", wrap(ring(4.2, 3.6, .8, M.bronze()), mesh(extX(gearShape(4.2, 4.45, 34, 4.1), .25), M.bronze())), X0+21.4);
    put("10", wrap(mesh(extX(gearShape(4.1, 4.4, 34, 3.4), .5), st)), X0+22.3);
    /* 2ª engrenagem (12) com bucha (8) */
    put("8", wrap(ring(2.95, 2.62, 2.8, M.bronze())), X0+22.8);
    put("12", wrap(gear(6.6, 7.2, 35, 2.95, 2.6), mesh(extX(gearShape(3.9, 4.15, 32, 2.95), .3), st)), X0+22.8);
    /* 1ª: cubo (5), acoplamento (14), colar z=41 (6), bucha (7) */
    put("5", wrap(mesh(extX(gearShape(3.5, 3.75, 26, 2.62), 2.6), st)), X0+26.0);
    { const s = disc(5.2); s.holes.push(gearShape(3.78, 4.0, 26)); put("14", wrap(mesh(extX(s, 2.6, .05), st), (()=>{ const t = torus(5.15, .3, dk, "x"); t.position.x = 1.3; return t; })()), X0+26.0); }
    put("7", wrap(ring(2.95, 2.2, 3.4, M.bronze())), X0+28.9);
    put("6", wrap(gear(7.8, 8.4, 41, 2.95, 2.8), mesh(extX(gearShape(3.78, 4.0, 26, 2.95), .7), st)), X0+29.0);
    /* rolamento traseiro (19), espaçador (9), porca (18) */
    put("19", wrap(ring(4.5, 3.8, 2.3), ring(2.7, 2.0, 2.3), ring(3.8, 2.7, 1.5, dk)), X0+32.5);
    put("9", wrap(ring(2.8, 1.8, .4)), X0+35.0);
    { const o = new THREE.Group(); const h = hexX(2.6, 1.2, st); h.position.x = .6; o.add(h); o.add(annX(2.0, 1.75, 1.4, st, 1.2)); put("18", o, X0+35.6); }
  }});
