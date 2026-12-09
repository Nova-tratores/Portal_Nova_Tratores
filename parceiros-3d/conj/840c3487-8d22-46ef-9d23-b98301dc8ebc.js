/* Conjunto Válvula de Controle - Parte B — 6075 P1 */
REG({ id:"840c3487-8d22-46ef-9d23-b98301dc8ebc", modelo:"P1",
  onde:"No corpo da válvula de controle do levante hidráulico, preso por baixo da carcaça do levante: válvula de isolamento e válvula de velocidade de descida em cima, carretel de controle de lado, bujões em volta.",
  cam:[.9,.7,1.1],
  fonte:"Desenho do catálogo P1. Nomes conferidos com a lista da p. 328 do Manual de Serviço Linha 6000. Montagem da válvula de isolamento: p. 331; bujões: p. 340 a 342 (veda-rosca nos bujões 1/8\" NPTF, p. 342); placa de bloqueio do carretel: p. 343. A tabela de torques da p. 303 veio sem os números no texto do manual. O corpo da válvula não faz parte desta lista e não foi desenhado; as peças ficam nas posições das faces dele.",
  numDesenho:{"A6":"1","A1":"2","A5":"3","A2":"4","A8":"5","A3":"6","A7":"7","A4":"8","A14":"9","A13":"10","A9":"12","A11":"13","A19":"14","A16":"15","A18":"16","A23":"17","A12":"18","A17":"19","A15":"20","A22":"21","A21":"22","A20":"23"},
  steps:[
    {t:"Válvula de isolamento", d:"Coloque o assento de isolamento (4) com uma alavanca, a válvula de velocidade de descida (3) e a placa da válvula do isolador (2). Aperte com os parafusos sextavados 1/4\" (1) (p. 331).", refs:["A2","A5","A1","A6"]},
    {t:"Bujões de cima", d:"Bujão M10 (5) com arruela M10 (6) e bujão 1/2\" BSP (7) com arruela Dowty (8) (p. 340).", refs:["A8","A3","A7","A4"]},
    {t:"Bujões laterais", d:"Mola da esfera (11) no furo e bujões M12 (9) com arruelas Dowty M12 (10). Bujão M18 (13) com vedador (12).", refs:["A10","A14","A13","A11","A9"]},
    {t:"Bujões NPTF", d:"Bujões 1/8\" NPTF (15) e o bujão com furo de 2 mm (14), com veda-rosca (p. 342).", refs:["A16","A19"]},
    {t:"Carretel", d:"Luva de controle (16) no furo e carretel de controle (17) por dentro dela (p. 341).", refs:["A18","A23"]},
    {t:"Placas de travamento", d:"Placa de redução M8 (18) e placa de bloqueio do carretel de descida (19). Confira se o retentor do pino fica na vertical com a placa e só então aperte o Allen M5 (21) com a arruela de trava (20) (p. 343).", refs:["A12","A17","A15","A22"]},
    {t:"Ajuste", d:"Parafuso sem cabeça M8 x 1 x 25 (22) e porca M8 (23).", refs:["A21","A20"]}],
  build(P){
    const zinc = () => M.zinc(), st = () => M.steel();
    const plugY = (r, len, hr) => { const o = new THREE.Group(); o.add(cylY(r, len, zinc(), 0, -len/2, 0)); o.add(hexY(hr, .7, zinc())); o.children[1].position.y = .35; return o; };
    /* grupo de cima: eixo Y, entra no corpo para baixo */
    const T = (ref, obj, x, y, z, k) => P(ref, obj, [x,y,z], [0,k*3.5,0]);
    [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([a,b])=>T("A6", bolt(V(0,-1,0), .32, 1.6, zinc(), .55), -3+a*1.6, 6.0, b*1.6, 6));
    { const s = rrect(5, 5, .8); s.holes.push(circle(0,0,.7)); [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([a,b])=>s.holes.push(circle(a*1.6,b*1.6,.35)));
      const g = mesh(extY(s, .4, .05), st()); T("A1", wrap(g), -3, 5.15, 0, 4.6); }
    { const o = new THREE.Group(), m = st();
      o.add(cylY(1.0, 1.4, m, 0, -.7, 0)); o.add(cylY(.75, 2.4, m, 0, -2.6, 0)); o.add(cylY(.45, 2.6, m, 0, -5.1, 0)); o.add(cylY(.3, 1.0, m, 0, .5, 0));
      [-.4,-1.0].forEach(y=>{ const t = torus(1.0,.08, M.rubber()); t.position.y = y; o.add(t); });
      T("A5", o, -3, 5.1, 0, 3); }
    T("A2", lathe([[.35,0],[.7,0],[.7,1.2],[.55,1.2],[.35,.9]], st()), -3, -1.9, 0, 1);
    T("A8", plugY(.5, 1.0, .85), 2, 5.4, 2.5, 5);
    T("A3", annY(.85, .52, .2, M.color(0x2a2d30,.4,.5)), 2, 5.0, 2.5, 3.5);
    { const o = plugY(1.05, 1.3, 1.5); o.add(cylY(1.65, .2, zinc(), 0, -.05, 0)); T("A7", o, 4.5, 5.6, -2, 5); }
    T("A4", wrap(annY(1.6, 1.08, .25, M.color(0x2a2d30,.4,.5)), torus(1.15, .1, M.rubber())), 4.5, 5.05, -2, 3.5);
    /* lateral (+X) */
    const S = (ref, obj, x, y, z, k) => P(ref, obj, [x,y,z], [k*3,0,0]);
    const plugX = (r, len, hr) => { const o = new THREE.Group(); o.add(cylX(r, len, zinc(), -len/2)); const h = hexX(hr, .8, zinc()); h.position.x = .4; o.add(h); return o; };
    S("A14", plugX(.6, 1.2, 1.0), 8.3, 1.5, -3, 5);
    S("A13", annX(1.05, .62, .2, M.color(0x2a2d30,.4,.5)), 8.0, 1.5, -3, 3);
    S("A14", plugX(.6, 1.2, 1.0), 8.3, -2, 3, 5);
    S("A13", annX(1.05, .62, .2, M.color(0x2a2d30,.4,.5)), 8.0, -2, 3, 3);
    S("A10", wrap(rot(spring(.4, .08, 2.6, 8, st()), 0,0,-90)), 5.2, -2, 3, 1.5);
    /* bujão M18 por baixo */
    { const o = rot(plugY(.9, 1.3, 1.4), 180,0,0); P("A11", o, [4,-5.4,2], [0,-6,0]); }
    P("A9", wrap(annY(1.35, .9, .25, M.color(0x2a2d30,.4,.5)), torus(.95,.1, M.rubber())), [4,-5.1,2], [0,-3.5,0]);
    /* bujões 1/8" NPTF */
    { const o = rot(plugY(.5, .9, .65), 180,0,0); o.add(cylY(.1, .2, M.dark(), 0, -.8, 0)); P("A19", o, [-1,-5.2,-3], [0,-4,0]); }
    [[-6,-2],[-6,2.5]].forEach(([x,y])=>{ const o = new THREE.Group(); o.add(cylZ(.5, .9, zinc(), 0,0,.45)); const h = hexZ(.6,.5, zinc()); h.position.z = -.2; o.add(h);
      P("A16", rot(o,0,180,0), [x,y,-7.2], [0,0,-4]); });
    /* carretel e luva: eixo Z, saem pela face +Z */
    const C = (ref, obj, z, k) => P(ref, obj, [-4,-1,z], [0,0,k*4]);
    { const o = new THREE.Group(), m = st();
      const b = lathe([[1.0,0],[1.25,0],[1.25,.8],[1.12,.8],[1.12,1.3],[1.25,1.3],[1.25,2.0],[1.12,2.0],[1.12,2.5],[1.25,2.5],[1.25,3.3],[1.12,3.3],[1.12,3.8],[1.25,3.8],[1.25,4.6],[1.35,4.6],[1.35,5.2],[1.0,5.2]], m, 36);
      rot(b, 90,0,0); o.add(b); C("A18", o, 1.6, 2); }
    { const o = new THREE.Group(), m = st();
      const b = lathe([[0,0],[.95,0],[.95,1.2],[.6,1.4],[.6,2.6],[.95,2.8],[.95,4.0],[.6,4.2],[.6,5.6],[.95,5.8],[.95,7.0],[.35,7.2],[.35,8.8],[0,8.8]], m, 32);
      rot(b, 90,0,0); o.add(b); C("A23", o, -1.5, 0.5); }
    { const s = rrect(3.2, 4.2, .5); s.holes.push(circle(0,.9,.5)); s.holes.push(circle(0,-1.2,.3));
      C("A12", wrap(mesh(extZ(s, .3, .03), st())), 7.3, 3); }
    { const s = rrect(3.2, 4.2, .5); s.holes.push(circle(0,.9,.5)); s.holes.push(circle(0,-1.2,.3));
      C("A17", wrap(mesh(extZ(s, .35, .03), M.zinc())), 7.65, 3.5); }
    P("A15", torus(.32, .07, M.dark(), "z"), [-4,-2.2,8.1], [0,0,16]);
    P("A22", rot(bolt(V(0,0,-1), .25, 1.2, M.black(), .4), 0,0,0), [-4,-2.2,8.4], [0,0,19]);
    P("A21", cylZ(.4, 2.5, M.black(), 0,0,1.25), [-4,-.1,6.6], [0,0,17]);
    P("A20", wrap(hexZ(.75, .6, zinc())), [-4,-.1,8.4], [0,0,21]);
  }});
