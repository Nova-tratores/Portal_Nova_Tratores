/* Conjunto Válvula de Controle - Parte C — 6075 P1 */
REG({ id:"69e51c4a-819f-4e2f-a29a-35e612abdc50", modelo:"P1",
  onde:"Dentro do corpo da válvula de controle do levante hidráulico, presa por baixo da carcaça do levante: linha do pistão de regulagem (em cima) e válvula de alívio (embaixo), com os bujões na face lateral.",
  cam:[.5,.45,1.3],
  fonte:"Desenho do catálogo P1. Nomes e ordem conferidos com a lista da p. 329 do Manual de Serviço Linha 6000 (pistão de regulagem e válvula de alívio). Montagem: p. 333 a 337 (alojamento da válvula de alívio 25 a 30 Nm, p. 333). Pressão de alívio 190-197 bar: p. 299. O corpo da válvula não faz parte desta lista e não foi desenhado. Medidas estimadas pelos diâmetros das esferas e dos anéis O.",
  numDesenho:{"A1":"1","A2":"2","A10":"3","A4":"5","A18":"6","A15":"7","A13":"8","A3":"9","A19":"10","A17":"11","A20":"12","A14":"13","A12":"14","A8":"16","A5":"18","A16":"19","A11":"20","A21":"21","A23":"22","A22":"23","A27":"24","A26":"25","A24":"26","A25":"27"},
  steps:[
    {t:"Esfera reguladora", d:"Mola (10), guia (9) e esfera de 9/16\" (8) no furo da válvula reguladora; aperte o assento da esfera (7) com a ferramenta especial (p. 336).", refs:["A19","A3","A13","A15"]},
    {t:"Pistão de regulagem", d:"Anel do mancal (6), anel O (4) e anel deslizante (3) no pistão de regulagem (5); prense o conjunto no furo (p. 336). Use a luva protetora para os anéis O (p. 334).", refs:["A18","A4","A6","A10","A7"]},
    {t:"Bujão do furo de descarga", d:"Anéis O (2) e bujão do furo de descarga (1).", refs:["A2","A1"]},
    {t:"Orifício e bujões", d:"Orifício (14), bujão M8 (13), bujão M10 (12) com arruela Dowty (11) (p. 337 e 340).", refs:["A12","A9","A14","A20","A17"]},
    {t:"Válvula de alívio", d:"Assento (16), esfera de 3/8\" (18), guia da esfera (19), mola (20) e espaçador (21) no alojamento (24) com os anéis O (22, 23) (p. 334 e 335).", refs:["A8","A5","A16","A11","A21","A23","A22","A27"]},
    {t:"Alojamento no corpo", d:"Rosqueie o alojamento da válvula de alívio (24) no corpo da válvula: <em>25 a 30 Nm</em> (p. 333).", refs:["A27"]},
    {t:"Regulagem", d:"Parafuso de ajuste (25) e porca (26); regule a abertura em <em>190-197 bar</em> (p. 299) e feche com a porca cúpula (27).", refs:["A26","A24","A25"]}],
  build(P){
    const Z = (o)=>o, st = () => M.steel();
    const oring = (r, t, m) => torus(r, t, m || M.rubber(), "z");
    /* linha 1: eixo Z, y = 0 */
    const L1 = (ref, obj, z, k) => P(ref, obj, [0,0,z], [0,0,k*3.2]);
    L1("A19", wrap(rot(spring(.42, .07, 2.2, 7, st()), 90,0,0)), 0, -2);
    { const o = wrap(cylZ(.32, 1.6, st(), 0,0,.8), cylZ(.5, .3, st(), 0,0,1.6)); L1("A3", o, 1.4, -1); }
    L1("A13", sphere(.71, M.steel()), 2.75, 0);
    { const o = lathe([[.45,0],[1.0,0],[1.0,.5],[.9,.6],[.9,.8],[1.0,.9],[1.0,1.4],[.45,1.4]], st()); rot(o, 90,0,0); o.position.z = 0;
      L1("A15", wrap(o), 3.35, 1); }
    L1("A2", oring(.92, .12), 4.05, 2);
    L1("A18", annZ(1.08, .82, .35, M.bronze()), 4.9, 3);
    { const o = new THREE.Group(), m = st();
      const b = lathe([[0,0],[.8,0],[.8,.7],[.7,.75],[.7,.95],[.8,1.0],[.8,1.9],[.4,2.0],[.3,2.6],[0,2.6]], m); rot(b, 90,0,0); o.add(b);
      L1("A4", o, 5.0, 4); }
    L1("A6", oring(.72, .1), 5.85, 4.6);
    L1("A10", annZ(.88, .72, .25, M.color(0x3b3b3b,.1,.5)), 6.2, 5.2);
    L1("A7", oring(1.15, .14), 7.05, 6);
    L1("A2", oring(1.15, .12), 7.5, 6.6);
    { const o = new THREE.Group(), m = st();
      const b = lathe([[0,0],[1.08,0],[1.08,1.3],[1.25,1.3],[1.25,1.9],[0,1.9]], m); rot(b, 90,0,0); o.add(b);
      o.add(cylZ(.25, .1, M.dark(), 0,0,1.95));
      L1("A1", o, 7.3, 7.5); }
    /* linha 2: válvula de alívio, eixo Z, y = -6 */
    const L2 = (ref, obj, z, k) => P(ref, obj, [0,-6,z], [0,-4,k*3.2]);
    { const o = lathe([[.3,0],[.85,0],[.85,.9],[.7,1.1],[.3,1.1]], st()); rot(o, 90,0,0); L2("A8", wrap(o), 0, -1); }
    L2("A5", sphere(.48, M.steel()), 1.35, 0);
    { const o = wrap(cylZ(.55, .5, st(), 0,0,.25), cylZ(.25, .9, st(), 0,0,.95)); L2("A16", o, 1.75, 1); }
    L2("A11", wrap(rot(spring(.48, .1, 4, 10, st()), 90,0,0)), 2.25, 2);
    L2("A21", annZ(.6, .35, .7, st()), 6.25, 3);
    L2("A23", oring(.6, .12), 7.2, 4);
    L2("A22", oring(.98, .13), 7.7, 4.5);
    { const o = new THREE.Group(), m = st();
      const b = lathe([[.62,0],[1.0,0],[1.0,6.6],[1.18,6.6],[1.18,7.8],[.42,7.8],[.42,6.8],[.62,6.6]], m, 32); rot(b, 90,0,0); o.add(b);
      const hx = hexZ(1.3, 1.2, M.steel()); hx.position.z = 7.2; o.add(hx);
      L2("A27", o, 0, 5.6); }
    { const o = wrap(cylZ(.4, 2.5, st(), 0,0,1.25)); o.add(box(.08,.5,.1, M.dark(), 0,0,2.5)); L2("A26", o, 7.0, 7); }
    L2("A24", wrap(hexZ(.75, .6, M.zinc())), 8.3, 8);
    { const o = wrap(hexZ(.9, 1.0, M.zinc())); const d = sphere(.75, M.zinc()); d.scale.z = .7; d.position.z = .5; o.add(d);
      L2("A25", o, 9.2, 9); }
    /* bujões e orifício na face lateral (eixo X, para a frente = -X) */
    const F = (ref, obj, y, x, k) => P(ref, obj, [x,y,-3], [-k*2.2,0,0]);
    const plug = (r, len, hr, m) => { const o = new THREE.Group(); o.add(cylX(r, len, m || M.zinc(), len/2)); const h = hexX(hr, .6, m || M.zinc()); h.position.x = -.3; o.add(h); return o; };
    F("A17", annX(.85, .52, .2, M.color(0x2a2d30,.4,.5)), -2.5, -.25, 1);
    F("A20", rot(plug(.5, 1.0, .85), 0,180,0), -2.5, -.45, 3);
    F("A14", rot(plug(.4, .9, .7), 0,180,0), -3.6, -.3, 3);
    F("A9", torus(.75, .13, M.rubber(), "x"), -4.8, -.2, 1);
    { const o = wrap(cylX(.35, 1.1, M.brass(), -.55)); o.add(cylX(.12, .05, M.dark(), -1.12)); F("A12", o, -4.8, 0, 2.2); }
  }});
