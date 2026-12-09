/* LOWER QUADRANT ASSEMBLY — 6075 P1 */
REG({ id:"92809e76-6411-4c75-80e2-3f00aba5ddb6", modelo:"P1",
  onde:"Lado direito do assento do operador: chapa do quadrante com as alavancas de controle de posição (PC, interna) e de controle de tração (DC, externa); o eixo atravessa o suporte e entra na carcaça do levante hidráulico.",
  cam:[-.6,.5,-1.2],
  fonte:"Desenho do catálogo P1 (LOWER QUADRANT ASSEMBLY). Manual de Serviço Linha 6000: alavanca interna = posição, externa = tração (p. 304); conjunto da alavanca de controle, remoção e desmontagem (p. 326, aqui na ordem inversa); eixo do quadrante no compartimento e parafusos a 40 Nm (p. 319-320); haste do garfo com 190 mm entre centros dos quadrantes inferior e superior e ajuste do êmbolo DC na marca 5 (p. 324). Medidas estimadas; as alavancas foram desenhadas subindo até os manípulos, como no trator.",
  steps:[
    {t:"Suporte da alavanca", d:"Anel O (28) no suporte da alavanca de controle (29); luva estrela PC (31) e conjunto de biela (35) com anel O (36) por dentro (p. 326).", refs:["29","28","31","35","36"]},
    {t:"Na carcaça", d:"Junta (30) e suporte encostados na carcaça do levante; insira o eixo do quadrante no compartimento e aperte os parafusos (32) com arruelas (33) a <em>40 Nm</em> (p. 319-320).", refs:["30","32","33"]},
    {t:"Lado de dentro", d:"Alavancas de controle da mola (34) com o anel trava (25); placa de batente (38), batentes (39, 41), arruela (40) e porca M6 (37).", refs:["34","25","38","39","41","40","37"]},
    {t:"Alavanca PC", d:"Manivela PC (24) na luva estrela, conjunto da alavanca PC (42) com contrapino (43) e manípulo (44).", refs:["24","42","43","44"]},
    {t:"Fricção e alavanca DC", d:"Discos de fricção (23), placa de fricção (22) e alavanca de tração do disco (21). Use discos e arruelas de fricção novos (p. 326). Manivela DC (20) com manípulo (45), anel elástico (26), porca (19) e cupilha (27).", refs:["23","22","21","20","45","26","19","27"]},
    {t:"Pino do quadrante", d:"Suporte do quadrante (12), pino do quadrante (10), bucha (11), alavanca da placa de travamento (8), arruela de fricção (5), arruela (4), mola prato (3), porca flangeada M12 (2) e pino graxeiro (1).", refs:["12","10","11","8","5","4","3","2","1"]},
    {t:"Ligações e trava", d:"Alavanca de conexão (6) com parafuso de degrau (7), arruela (14) e porca de náilon (16). Trava do parafuso PC (15) com arruelas (13, 17) e porca (18). Ajuste a haste do garfo em <em>190 mm</em> entre centros e o êmbolo DC na marca 5 (p. 324).", refs:["6","7","14","16","15","13","17","18"]}],
  build(P){
    const Q = P;
    const zinc = () => M.zinc(), st = () => M.steel(), SY = -12;
    /* suporte do quadrante (12): chapa vertical no plano XY */
    { const s = poly([[-5,-24],[5,-24],[6,-6],[6,22],[3,26],[-3,26],[-5,20]]);
      s.holes.push(circle(0,SY,2.3)); s.holes.push(circle(0,8,.65)); s.holes.push(circle(3,17,.55)); s.holes.push(circle(-2.5,-3,.5)); s.holes.push(circle(2.5,-3,.5)); s.holes.push(circle(-2,22,.5)); s.holes.push(circle(-3.5,10,.5));
      const g = mesh(extZ(s, .6, .08), M.dark()); g.position.z = -.3;
      Q("12", wrap(g), [0,0,0], [0,0,0]); }
    /* suporte da alavanca de controle (29): tubo com flange quadrada encostada na carcaça */
    { const o = new THREE.Group(), m = M.cast();
      o.add(annZ(2.4, 1.7, 13, m, 0, 0, .3)); o.add(annZ(3.4, 1.7, .8, m, 0, 0, .3));
      const s = rrect(11, 11, 2); s.holes.push(circle(0,0,1.7)); [[-4,-4],[4,-4],[-4,4],[4,4]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      const f = mesh(extZ(s, 1, .1), m); f.position.z = 13.3; o.add(f);
      Q("29", o, [0,SY,0], [0,0,14]); }
    Q("30", wrap(mesh(extZ((()=>{ const s = rrect(11, 11, 2); s.holes.push(circle(0,0,2.6)); [[-4,-4],[4,-4],[-4,4],[4,4]].forEach(([a,b])=>s.holes.push(circle(a,b,.55))); return s; })(), .1), M.gasket())), [0,SY,14.35], [0,0,22]);
    [[-4,-4],[4,-4],[-4,4],[4,4]].forEach(([a,b])=>{
      Q("32", bolt(V(0,0,1), .5, 2.5, zinc(), .8), [a,SY+b,13.0], [0,0,8]);
      Q("33", washer(V(0,0,1), .95, .55, .2, zinc()), [a,SY+b,13.2], [0,0,5]); });
    Q("28", torus(1.75, .2, M.rubber(), "z"), [0,SY,1.2], [0,0,6]);
    /* luva estrela PC (31): tubo por dentro do suporte */
    { const o = new THREE.Group(), m = st();
      o.add(annZ(1.6, 1.1, 24, m, 0, 0, -3));
      const star = mesh(extZ(gearShape(1.6, 2.1, 8, 1.1), 1.2), m); star.position.z = 21; o.add(star);
      Q("31", o, [0,SY,0], [0,0,30]); }
    /* conjunto de biela (35): eixo por dentro da luva, saindo dos dois lados */
    { const o = new THREE.Group(), m = st();
      o.add(cylZ(1.05, 35, m, 0, 0, 11.5));
      const sp = mesh(extZ(gearShape(1.0, 1.15, 18), 3), m); sp.position.z = -6; o.add(sp);
      const sp2 = mesh(extZ(gearShape(1.0, 1.15, 18), 2.5), m); sp2.position.z = 26.5; o.add(sp2);
      Q("35", o, [0,SY,0], [0,0,44]); }
    /* 36 anéis O (2): um em cada ponta da biela, por dentro da luva */
    Q("36", torus(1.07, .14, M.rubber(), "z"), [0,SY,23.3], [0,0,40]);
    Q("36", torus(1.07, .14, M.rubber(), "z"), [0,SY,.5], [0,0,-3]);
    /* alavancas de controle da mola (34) na ponta de dentro */
    { const o = new THREE.Group(), m = M.cast();
      const s = poly([[-2,-2],[2,-2],[1.4,9],[-1.4,9]]); s.holes.push(circle(0,0,1.05)); s.holes.push(circle(0,7.5,.6));
      o.add(mesh(extZ(s, 1.4, .15), m)); o.add(annZ(2.2, 1.05, 2.2, m, 0, 0, -.4));
      Q("34", o, [0,SY,27.6], [0,0,50]); }
    Q("25", torus(1.1, .1, M.dark(), "z"), [0,SY,29.9], [0,0,56]);
    /* batentes no lado de dentro (37 a 41) */
    { const s = rrect(6, 3.2, .6); s.holes.push(circle(-1.8,0,.35)); s.holes.push(circle(1.8,0,.35));
      Q("38", wrap(mesh(extZ(s, .4, .05), st())), [-4,SY+9,2], [0,8,12]); }
    Q("41", wrap(cylZ(.9, 2.4, M.rubber(), 0,0,1.2), hexZ(.7,.6, zinc())), [-5.8,SY+9,2.4], [0,12,16]);
    Q("39", wrap(cylZ(.6, 1.8, M.rubber(), 0,0,.9)), [-2.2,SY+9,2.4], [0,12,16]);
    Q("40", washer(V(0,0,1), .65, .33, .16, zinc()), [-2.2,SY+9,.3], [0,12,8]);
    Q("37", nut(V(0,0,1), .3, .5, zinc()), [-2.2,SY+9,-.4], [0,12,4]);
    /* lado de fora (-Z): manivelas, discos de fricção, alavancas */
    { const o = new THREE.Group(), m = M.cast();
      o.add(annZ(3.2, 1.65, 1.6, m, 0, 0, -.8)); const s = poly([[-2,0],[2,0],[1.3,8],[-1.3,8]]); s.holes.push(circle(0,6.6,.5));
      const a = mesh(extZ(s, 1.2, .15), m); a.position.z = -.6; a.rotation.z = Math.PI*.15; o.add(a);
      Q("24", o, [0,SY,-1.6], [0,0,-10]); }
    /* conjunto da alavanca PC (42): sobe até o manípulo */
    { const o = new THREE.Group(), m = M.red();
      o.add(tube([[0,0,0],[.8,8,0],[1,20,-1],[0,32,-3],[-.5,38,-3.5]], .7, m, 60));
      o.add(annZ(1.2, .5, 1, m, 0, 0, -.5));
      Q("42", o, [0,SY,-3], [0,6,-16]); }
    Q("44", wrap(sphere(2.0, M.plastic()), cylY(1.1, 3, M.plastic(), 0, -2, 0)), [-.5,SY+40,-6.5], [0,14,-20]);
    /* segundo conjunto da alavanca PC (42, 2 no catálogo): a alavanca que desce da manivela até a ligação de baixo, como no desenho */
    { const o = new THREE.Group(), m = M.red();
      o.add(tube([[0,0,0],[.6,-8,-.3],[.8,-18,-.6],[.4,-26,-.8]], .55, m, 40)); o.add(annZ(1.0, .45, .8, m, 0, 0, -.4)); o.add(annZ(1.0, .45, .8, m, .4, -26, -1.2));
      Q("42", o, [1.8,SY+6.3,-3.6], [6,-10,-16]); }
    /* 43 contrapinos (4): nas duas pontas de cada alavanca PC */
    [[.7,SY+6,-3,6,4,-18], [-.5,SY+36,-3.5,6,12,-18], [1.8,SY+6.3,-4.6,8,-6,-18], [2.2,SY-19.7,-5.4,8,-14,-18]].forEach(([x,y,z,a,b,c])=>Q("43", cylX(.15, 2.2, zinc()), [x,y,z], [a,b,c]));
    Q("23", annZ(3.6, 1.1, .5, M.gasket()), [0,SY,-4.2], [0,0,-22]);
    Q("22", annZ(3.6, 1.1, .4, st()), [0,SY,-4.7], [0,0,-25]);
    { const o = new THREE.Group(), m = st(); o.add(annZ(3.6, 1.1, .4, m));
      const s = poly([[-1,0],[1,0],[.6,7],[-.6,7]]); s.holes.push(circle(0,6,.35)); o.add(mesh(extZ(s, .4), m));
      Q("21", o, [0,SY,-5.3], [0,0,-28]); }
    Q("23", annZ(3.6, 1.1, .5, M.gasket()), [0,SY,-5.9], [0,0,-31]);
    { const o = new THREE.Group(), m = M.cast();
      o.add(annZ(3.4, 1.05, 1.6, m, 0, 0, -1.6));
      const s = poly([[-2,0],[2,0],[1.3,7],[-1.3,7]]); const a = mesh(extZ(s, 1.2, .15), m); a.position.z = -1.4; a.rotation.z = -Math.PI*.18; o.add(a);
      o.add(tube([[0,2,-1.6],[-1.2,10,-2.5],[-1.6,22,-4],[-1,34,-6.5],[-1,38,-7]], .7, M.red(), 60));
      Q("20", o, [0,SY,-6.4], [0,0,-36]); }
    Q("45", wrap(sphere(2.0, M.plastic()), cylY(1.1, 3, M.plastic(), 0, -2, 0)), [-1,SY+40.5,-13.4], [0,14,-40]);
    Q("26", torus(1.08, .1, M.dark(), "z"), [0,SY,-8.4], [0,0,-44]);
    Q("19", nut(V(0,0,1), .85, 1.2, zinc()), [0,SY,-9.4], [0,0,-48]);
    Q("27", cylX(.28, 4.5, zinc()), [0,SY,-7.5], [8,0,-42]);
    /* pino do quadrante (10) com mola prato, arruelas e porca */
    { const o = new THREE.Group(), m = st(); o.add(cylZ(.9, 9, m, 0, 0, -3.5)); o.add(hexZ(1.5, 1, m)); o.children[1].position.z = 1.3;
      Q("10", o, [0,8,0], [0,0,10]); }
    Q("11", annZ(1.3, .9, 1.6, M.bronze(), 0, 0, 0), [0,8,-2.1], [0,0,-6]);
    { const o = new THREE.Group(), m = M.steel(); const s = poly([[-1,-1.5],[1,-1.5],[.6,12],[-.6,12]]); s.holes.push(circle(0,0,.95)); s.holes.push(circle(0,11,.4));
      o.add(mesh(extZ(s, .5, .05), m)); o.rotation.z = Math.PI*.95; Q("8", o, [0,8,-2.8], [0,0,-10]); }
    /* 5 arruelas de fricção (5) empilhadas no pino */
    for(let i=0;i<5;i++) Q("5", annZ(1.5, 1.0, .15, M.bronze()), [0,8,-3.0 - i*.17], [0,0,-12 - i*.8]);
    Q("4", annZ(1.5, .9, .4, zinc()), [0,8,-4.08], [0,0,-17]);
    Q("3", wrap(rot(lathe([[.95,0],[1.8,.35],[1.8,.5],[.95,.15]], M.dark()), 90,0,0)), [0,8,-4.58], [0,0,-19]);
    Q("2", nut(V(0,0,1), .65, 1, zinc()), [0,8,-6.08], [0,0,-22]);
    Q("1", wrap(cylZ(.25, .8, M.brass(), 0,0,-.4), hexZ(.4,.4, M.brass())), [0,8,-6.88], [0,0,-25]);
    /* alavanca de conexão da ligação (6) e parafuso com degrau (7) */
    { const o = new THREE.Group(), m = st(); const s = poly([[-1,-1.2],[1,-1.2],[1.2,15],[-.4,16],[-1.2,15]]); s.holes.push(circle(0,0,.6)); s.holes.push(circle(0,14.5,.5));
      o.add(mesh(extZ(s, .5, .05), m)); o.rotation.z = Math.PI*1.08; Q("6", o, [2.5,-3,-.9], [6,0,-8]); }
    Q("7", bolt(V(0,0,1), .5, 3.6, st(), .8), [2.5,-3,-2], [6,0,-14]);
    Q("16", nut(V(0,0,1), .5, .8, M.color(0x9aa0a4,.6,.4)), [2.5,-3,1.4], [6,0,8]);
    Q("14", washer(V(0,0,1), .9, .55, .15, zinc()), [2.5,-3,.45], [6,0,5]);
    /* trava do parafuso PC (15) com arruelas e porcas */
    { const o = new THREE.Group(), m = st(); o.add(cylZ(.5, 4, m, 0, 0, -1)); o.add(box(.5, 4, .5, m, 0, 2, -3.2)); o.add(cylZ(.8, .6, m, 0, 0, -3.2));
      Q("15", o, [3,17,0], [0,6,-12]); }
    Q("17", torus(.6, .14, M.dark(), "z"), [3,17,.5], [0,6,4]);
    Q("13", torus(.6, .14, M.dark(), "z"), [3,17,-.6], [0,6,-6]);
    Q("18", nut(V(0,0,1), .5, .6, zinc()), [3,17,1.0], [0,6,8]);
    /* parafusos M10 (32) que prendem o suporte do quadrante (7 = 4 do flange + 3 da chapa), cada um com arruela de pressão (17) e porca de náilon (16) por fora */
    [[-2.5,-3],[-2,22],[-3.5,10]].forEach(([x,y])=>{
      Q("32", bolt(V(0,0,-1), .5, 2.4, zinc(), .8), [x,y,.3], [-3,0,8]);
      Q("17", torus(.6, .14, M.dark(), "z"), [x,y,-.5], [-3,0,-5]);
      Q("16", nut(V(0,0,1), .5, .8, M.color(0x9aa0a4,.6,.4)), [x,y,-1.1], [-3,0,-8]); });
  }});
