/* seletor de grupo: alojamento da alavanca, came e alavanca */
REG({ id:"d8a2605f-b199-4a56-861f-e9ce4f097343",
  onde:"Em cima da transmissão, ao lado do banco do operador; o alojamento fica preso na caixa e só a alavanca com a bota de borracha aparece na plataforma. Eixo do came modelado no sentido lateral (Z), tampa lateral para a direita.",
  cam:[-1.1,.7,1.2],
  fonte:"O Manual de Serviço não traz o seletor de grupo separado. Os passos seguem, na ordem inversa, a desmontagem da alavanca de câmbio da seção de marchas, que usa as mesmas peças (bota de borracha, encaixe esférico, anel de retenção, came, bucha, vedação e plugue 1/8 NPT): Manual de Serviço Linha 6000, p. 198 a 201.",
  steps:[
    {t:"Alojamento na caixa", d:"Alojamento da alavanca (5) sobre a caixa com os parafusos M10 (13). Por baixo, parafuso M10x1,25 (23) com a chapa de travamento (25) dobrada contra a cabeça (o manual abre a placa de bloqueio antes de soltar o parafuso, p. 200).", refs:["5","13","23","25"]},
    {t:"Eixo do came", d:"Eixo da articulação externa (6) com o anel trava (22) e o vedador (26) na orientação certa (p. 201). Por fora: mola do neutro (1) e articulação interna do came (9). Bujões 1/8 NPT (15) com veda-rosca.", refs:["6","22","26","1","9","15"]},
    {t:"Came da alavanca", d:"Anel espaçador (24), articulação externa do came (2) com o pino elástico 8x35 (16), pino elástico (3) e bucha H3 (21).", refs:["24","2","16","3","21"]},
    {t:"Tampa lateral", d:"Cobertura lateral (10) com os parafusos (7) e os pivôs de pino (18).", refs:["10","7","18"]},
    {t:"Alavanca", d:"Alavanca do seletor (11) entre os dois encaixes cônicos (4), presa pelos anéis trava internos 45x2 (12). O manual tira o anel de trava antes de soltar a alavanca (p. 199 e 200).", refs:["11","4","12"]},
    {t:"Bota de borracha", d:"Bota (8) com a abraçadeira grande (17) na base e a pequena (19) em cima. É o grampo que se solta primeiro na desmontagem (p. 199).", refs:["8","17","19"]}],
  build(P){
    const RED = M.red(), ST = M.steel(), ZN = M.zinc();
    /* alojamento */
    { const o = new THREE.Group();
      o.add(box(12, 8.4, 10, RED, 0, 0, 0));
      const fl = rrect(16, 13, 1.2); [[-6.5,-5],[6.5,-5],[-6.5,5],[6.5,5]].forEach(([a,b])=>fl.holes.push(circle(a,b,.55)));
      const f = mesh(extY(fl, 1, .05), RED); f.position.y = -5.2; o.add(f);
      o.add(annY(3.5, 2.9, 9.4, RED, 0, 4.2, 0));
      o.add(annZ(2.0, 1.25, 1.2, RED, 0, 0, 5));
      o.add(box(10.4, 8.4, .4, RED, 0, 0, -5.2));
      [-3,3].forEach(x=>o.add(cylZ(.7, .6, RED, x, 2.6, 5.2)));
      o.add(box(1.2, 6, 10, RED, 6.4, -1, 0)); o.add(box(1.2, 6, 10, RED, -6.4, -1, 0));
      P("5", o, [0,0,0], [0,0,0]); }
    [[-6.5,-5],[6.5,-5],[-6.5,5],[6.5,5]].forEach(([x,z])=>P("13", bolt(V(0,-1,0), .5, 2.6, ZN, .85), [x,-4.2,z], [0,9,0]));
    { const s = rrect(3, 3, .3); s.holes.push(circle(0,0,.55)); const o = new THREE.Group(); const p = mesh(extY(s, .15), ZN); o.add(p); o.add(box(3, 1.2, .15, ZN, 0, -.6, 1.5));
      P("25", o, [2,-4.4,-2], [0,-6,0]); }
    P("23", bolt(V(0,1,0), .5, 2.75, ZN, .85), [2,-4.6,-2], [0,-10,0]);
    /* eixo do came e lado esquerdo (+Z) */
    { const o = new THREE.Group(); o.add(cylZ(1.2, 14, ST, 0, 0, 2)); o.add(cylZ(1.0, .3, M.dark(), 0, 0, -3.8)); o.add(cylZ(.4, 1.2, M.dark(), 0, 0, 9)); P("6", o, [0,0,0], [0,0,16]); }
    { const g = mesh(new THREE.TorusGeometry(1.15, .1, 8, 30, Math.PI*1.8), M.dark()); P("22", wrap(g), [0,0,-3.6], [0,0,22]); }
    P("26", annZ(2.0, 1.22, .7, M.rubber(), 0, 0, 0), [0,0,5.6], [0,0,8]);
    P("1", rot(spring(1.0, .14, 2.0, 5, ST), 90, 0, 0), [0,0,6.6], [0,0,26]);
    { const o = new THREE.Group(), m = M.cast(); o.add(annZ(1.7, 1.22, 1.6, m, 0, 0, 0)); const arm = box(1.2, 5, 1.2, m, 0, -3, .8); o.add(arm);
      o.add(sphere(.75, ST, 0, -5.6, .8)); o.add(cylX(.3, 2, ST, 0, -5.6, .8));
      P("9", o, [0,0,8.8], [0,0,34]); }
    [-3,3].forEach(x=>{ const o = new THREE.Group(); o.add(hexZ(.55, .5, ZN, 0)); o.add(cylZ(.4, .7, ZN, 0, 0, -.5)); P("15", o, [x, 2.6, 5.8], [0,0,8]); });
    /* tampa lateral (-Z) */
    { const s = rrect(9.6, 7.6, 1); [[-4,-3],[4,-3],[-4,3],[4,3],[0,3.3],[0,-3.3]].forEach(([a,b])=>s.holes.push(circle(a,b,.42)));
      const m = mesh(extZ(s, .35, .04), M.sheet()); m.position.z = -.35; P("10", wrap(m), [0,0,-5.4], [0,0,-8]); }
    [[-4,-3],[4,-3],[-4,3],[4,3]].forEach(([x,y])=>P("7", bolt(V(0,0,1), .4, 1.6, ZN, .7), [x,y,-5.75], [0,0,-13]));
    [[0,3.3],[0,-3.3]].forEach(([x,y])=>{ const o = new THREE.Group(); o.add(cylZ(.4, 2.2, ST, 0, 0, 0)); o.add(cylZ(.55, .3, ST, 0, 0, -1.1)); P("18", o, [x,y,-6.2], [0,0,-16]); });
    /* came e lado de cima */
    P("24", wrap(annY(1.6, 1.0, .25, ST, 0, 0, 0)), [0, 4.2, 0], [0,8,0]);
    { const o = new THREE.Group(), m = M.cast(); o.add(annY(1.5, .9, 3, m, 0, 0, 0)); o.add(box(1.6, 2.4, 3.2, m, 0, 1.2, 2.4)); o.add(cylX(.9, 1.8, m, 0, 1.2, 3.6));
      P("2", o, [0, 4.5, 0], [0,12,0]); }
    P("16", cylX(.4, 3.5, ZN), [0, 5.7, 3.6], [10,14,0]);
    P("3", cylX(.3, 2.4, ZN), [0, 8, 3.2], [14,4,0]);
    P("21", wrap(annY(1.0, .7, 1.2, M.bronze(), 0, 0, 0)), [0, 6.0, 0], [0,17,0]);
    /* alavanca */
    { const o = new THREE.Group();
      o.add(sphere(1.55, ST)); o.add(cylY(.75, 5.4, ST, 0, -3, 0)); o.add(sphere(.6, ST, 0, -5.8, 0));
      o.add(tube([[0,1,0],[0,18,0],[.3,21,0],[4,23.5,0],[8.5,25.5,0],[9.6,28.5,0],[9.8,34,0]], .85, ST, 120));
      o.add(tube([[9.8,33.5,0],[9.8,44,0],[9.8,52,0]], .65, ST, 40));
      o.add(cylY(.9, 1.2, ST, 9.8, 34, 0));
      o.add(spring(1.5, .14, 2.0, 4, ST)); o.children[o.children.length-1].position.y = 2.3;
      P("11", o, [0, 10.6, 0], [0,44,0]); }
    P("4", lathe([[1.4,0],[2.85,0],[2.85,.9],[1.55,.9],[1.4,0]], ST), [0, 9.3, 0], [0,20,0]);
    P("4", lathe([[1.55,0],[2.85,0],[2.85,.9],[1.4,.9],[1.55,0]], ST), [0, 11.0, 0], [0,24,0]);
    const clipY = (r) => { const g = mesh(new THREE.TorusGeometry(r, .1, 8, 36, Math.PI*1.85), M.dark()); g.rotation.x = Math.PI/2; return wrap(g); };
    P("12", clipY(2.85), [0, 12.1, 0], [0,27,0]);
    P("12", clipY(2.85), [0, 13.2, 0], [0,31,0]);
    /* bota e abraçadeiras */
    { const pts = [[3.75,0],[3.75,1.2],[3.3,1.6],[3.5,2.2],[2.7,2.8],[2.95,3.4],[2.1,4.0],[2.35,4.6],[1.5,5.2],[1.6,5.8],[1.05,6.3],[1.05,7.6]];
      P("8", lathe(pts, M.color(0x1d1f20, 0, .8)), [0, 12.4, 0], [0,36,0]); }
    { const o = new THREE.Group(); o.add(annY(3.95, 3.75, .9, ZN, 0, 0, 0)); o.add(box(1.2, .9, 1, ZN, 4.3, .45, 0)); o.add(cylZ(.25, 1.6, ZN, 4.6, .45, 0)); P("17", o, [0, 12.6, 0], [0,33,0]); }
    { const o = new THREE.Group(); o.add(annY(1.25, 1.05, .6, ZN, 0, 0, 0)); o.add(box(.8, .6, .7, ZN, 1.5, .3, 0)); P("19", o, [0, 19.3, 0], [0,42,0]); }
  }});
