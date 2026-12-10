/* tirantes da TDP de 3 velocidades */
REG({ id:"3965446c-8fea-4c64-a386-fe8640694336",
  onde:"Ao lado do assento, em cima da carcaça traseira (lado esquerdo, posição provável): suporte aparafusado, alavanca de velocidades da TDP girando no pino do suporte e tirante descendo até a articulação no eixo seletor da TDP.",
  cam:[-.8,.5,1.4],
  fonte:"O Manual de Serviço não traz a montagem destes tirantes (a seção da TDP, p. 284 a 295, cobre só a caixa e os eixos). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte", d:"Suporte de montagem (7) na carcaça com dois parafusos flangeados M10 (4).", refs:["7","4"]},
    {t:"Parafuso de batente", d:"Parafuso M6 x 40 (11) e porca (12) na orelha do suporte.", refs:["11","12"]},
    {t:"Alavanca", d:"Alavanca de 3 velocidades (1) no pino do suporte, arruela (8) e anel trava (6). Pino graxeiro (13) no cubo.", refs:["1","8","6","13"]},
    {t:"Articulação no eixo seletor", d:"Articulação (3) no eixo seletor da TDP, travada pela luva de fixação (5).", refs:["3","5"]},
    {t:"Tirante", d:"Tirante de conexão (2) entre a alavanca e a articulação, com pinos (9) e contrapinos (10) nas duas pontas. Confira se a alavanca engata as três posições.", refs:["2","9","10"]}],
  build(P){
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), black = M.black();
    /* ===== suporte (7) ===== */
    { const o = new THREE.Group(), m = M.dark();
      const b = rrect(16, 6, .8); b.holes.push(circle(-4, 0, .55)); b.holes.push(circle(2, 1, .55));
      const base = mesh(extY(b, .6), m); base.position.set(-7, -4.6, -3.2); o.add(base);
      const up = poly([[-6,-4],[3.2,-4],[3.2,3.2],[-1,3.2],[-6,-1]]); up.holes.push(circle(-3.6, -1.6, .35));
      const u = mesh(extZ(up, .6), m); u.position.z = -.6; o.add(u);
      o.add(cylZ(3, .8, m, 0, 0, .3)); o.add(cylZ(2.3, 1, m, 0, 0, 1)); o.add(cylZ(1.55, 6.4, steel, 0, 0, 4.2));
      o.add(cylZ(.25, .1, black, 0, 0, 7.42)); o.add(cylZ(.5, 3, steel, 2.6, -2.6, 1));
      P("7", o, [0, 0, 0], [0, 0, -10]);
      [[-4,0],[2,1]].forEach(([x,z])=>P("4", bolt(V(0,-1,0), .5, 2.5, zinc, .85), [-7+x, -4, -3.2+(-z)], [0, 10, -10])); }
    P("11", bolt(V(0,0,1), .3, 4, zinc, .55), [-3.6, -1.6, -1.1], [0, 0, -18]);
    P("12", nut(V(0,0,1), .3, .5, zinc), [-3.6, -1.6, 2.5], [0, -2, -4]);
    /* ===== alavanca (1) ===== */
    { const o = new THREE.Group();
      o.add(annZ(2.6, 1.6, 3.8, black, 0, 0, -1.9)); o.add(annZ(1.6, 1.4, 3.8, M.bronze(), 0, 0, -1.9));
      o.add(tube([[1.8,1.6,0],[3.2,5,0],[7.5,20,0],[10,30,0],[10,30.6,-2.6],[10,30,-10]], .8, black, 80));
      o.add(tube([[7,19,0],[9.6,26,-1],[10,29.5,-6]], .6, black, 30));
      o.add(cylZ(.85, 1.4, zinc, 10, 30, -10.3)); o.add(hexZ(1, .8, zinc)); o.children[o.children.length-1].position.set(10, 30, -11.2);
      o.add(cylZ(.5, 2.6, steel, 10, 30, -12.8));
      const a = mesh(extZ(poly([[-1.3,-1.6],[1.3,-1.6],[1.1,-10.4],[-1.1,-10.4]]), 1, .1), black); a.position.z = -.5; o.add(a);
      o.add(annZ(1.2, .5, 1.2, black, 0, -10.4, -.6));
      P("1", o, [0, 0, 4.2], [0, 0, 8]); }
    P("8", annZ(1.9, 1.28, .25, zinc, 0, 0, -.125), [0, 0, 6.3], [0, 0, 14]);
    P("6", wrap(new THREE.Mesh(new THREE.TorusGeometry(1.35, .1, 6, 30, Math.PI*1.8), zinc)), [0, 0, 6.8], [0, 0, 18]);
    P("13", wrap(cylY(.3, .9, M.brass()), sphere(.35, M.brass(), 0, .55, 0)), [0, 2.9, 4.2], [0, 6, 8]);
    /* ===== articulação (3) e luva (5) ===== */
    const AX = 6, AY = -26;
    { const o = new THREE.Group(), m = M.cast();
      o.add(annZ(2.4, 1.3, 3, m, 0, 0, -1.5));
      o.add(mesh(extZ(poly([[-1.3,1.5],[1.3,1.5],[2.4,4.5],[.4,6.5],[1.6,9],[1.2,10.4],[-1,10.4],[-1.6,8],[-1.3,4.5]]), 1.1, .1), m)); o.children[1].position.z = -.55;
      o.add(annZ(1.1, .5, 1.3, m, 0, 9.6, -.65));
      o.add(box(1.8, 1.6, 2.6, m, -2.4, 0, 0));
      P("3", o, [AX, AY, -2], [10, -8, -6]); }
    P("5", wrap(cylX(.45, 2.6, steel), cylX(.2, 2.7, black)), [AX-2.4, AY, -2], [2, -8, -10]);
    /* ===== tirante (2), pinos (9), contrapinos (10) ===== */
    const fork = (m) => { const o = new THREE.Group(); o.add(cylY(.75, 2, m, 0, 1, 0)); [-1,1].forEach(k=>o.add(box(1.8, 3, .45, m, 0, -1.4, k*.85))); return o; };
    { const o = new THREE.Group(), top = [0, -10.4], bot = [AX, AY+9.6];
      const f1 = fork(steel); f1.rotation.z = Math.PI; f1.position.set(0, -1.6, 0); o.add(f1);
      const f2 = fork(steel); f2.position.set(bot[0]-top[0], bot[1]-top[1]+1.6, -6.2); o.add(f2);
      o.add(tube([[0,-3.5,0],[0,-5.5,0],[1.5,-6.5,-3],[5.2,-9,-5.8],[6,-11,-6.2],[6,-12.2,-6.2]], .5, steel, 40));
      P("2", o, [0, -10.4, 4.2], [4, -6, 4]); }
    [[0, -10.4, 4.2], [AX, AY+9.6, -2]].forEach(([x,y,z],i)=>{
      P("9", wrap(cylZ(.5, 3.2, steel, 0, 0, 0), cylZ(.75, .3, steel, 0, 0, 1.6), cylY(.15, 1.4, black, 0, 0, -1.2)), [x, y, z], [4, i ? -10 : -6, i ? 2 : 10]);
      P("10", wrap(cylY(.12, 2.5, steel), torus(.25, .07, steel, "z")), [x, y, z-1.3], [4, i ? -12 : -8, i ? -6 : -2]); });
  }});
