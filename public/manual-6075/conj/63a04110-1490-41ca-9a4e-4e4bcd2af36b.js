/* seletor de velocidades (alavanca de marchas) */
REG({ id:"63a04110-1490-41ca-9a4e-4e4bcd2af36b",
  onde:"Em cima da caixa de marchas: a placa de cobertura (1) fecha a caixa e o eixo de cames sai de lado até o alojamento da mudança (8), de onde sobe a alavanca de marchas ao lado do operador (lado direito, orientação provável).",
  cam:[1,.75,-1.1],
  fonte:"Remoção do conjunto de troca de marchas, Manual de Serviço Linha 6000, p. 199-201 (sequência de desmontagem; a montagem é na ordem inversa). Lista de peças do manual: p. 198. O manual não traz torques deste conjunto.",
  loff:{"32":[4,-10,0]},
  steps:[
    {t:"Placa de cobertura", d:"Assente a placa de cobertura superior (1) na caixa de marchas guiada pelos pinos (9 e 7) e aperte os parafusos M10 (16). Na remoção o manual manda abrir os parafusos da tampa do câmbio na caixa de marchas (p. 199).", refs:["1","9","7","16"]},
    {t:"Eixo de cames", d:"Passe o eixo de cames (11) pelo tubo, com as molas do eixo transversal (26) dos dois lados do came interno (21), travado pelo pino elástico 8x35 (24).", refs:["11","26","21","24"]},
    {t:"Alojamento da mudança", d:"Vedador (20) no alojamento (8), alojamento no tubo da placa com parafusos M10 (16) e o bujão M10 (28) embaixo. O manual tira primeiro o parafuso, o vedador e o alojamento (p. 201).", refs:["20","8","16","28","29"]},
    {t:"Chapa lateral", d:"Feche o lado do alojamento com a chapa (31) e os parafusos M8x12 (17). Na remoção: abra a placa de bloqueio e tire o parafuso (p. 200).", refs:["31","17"]},
    {t:"Came externo", d:"Chapa guia (15) com as porcas M6 (13), came externo (18) com os pinos de localização (23), anel trava (4) e bucha (27).", refs:["15","13","18","23","4","27"]},
    {t:"Alavanca", d:"Alavanca do seletor (32) com os encaixes cônicos (22) e os pivôs (5); anel espaçador (30) e anéis trava internos 45x2 (12). O manual remove a mola do espaçador e o anel de trava, depois o espaçador de nylon (p. 199-200).", refs:["32","22","5","30","12"]},
    {t:"Bota de borracha", d:"Bota (6) com a braçadeira (25) embaixo e a abraçadeira (2) em cima. Na remoção, comece pelo grampo da luva de borracha (p. 199).", refs:["6","25","2"]},
    {t:"Bujões", d:"Bujões 1/8 NPTF (14), tampão 3/4-16 UNF (3), bujão de dreno magnético (19) e tampões plásticos (10). O manual cita a remoção do plugue do compartimento (p. 200).", refs:["14","3","19","10"]}],
  build(P){
    const A = (ref, obj, b, e) => P(ref, obj, b, e, true);
    const SY = 3.2, HZ = -27, LX = 0, TOP = 13, LZ = -28;
    const red = M.red(), cast = M.cast(), zn = M.zinc(), st = M.steel();
    /* placa de cobertura superior */
    const CB = [[-11.5,-10.5],[0,-10.5],[11.5,-10.5],[-11.5,10.5],[0,10.5],[11.5,10.5],[-11.5,-3.5],[-11.5,3.5],[11.5,-3.5],[11.5,3.5]];
    { const o = new THREE.Group();
      const f = rrect(26, 24, 3.5); CB.forEach(([a,b])=>f.holes.push(circle(a,b,.6))); o.add(mesh(extY(f, .8, .05), red));
      const d = mesh(extY(rrect(18, 16, 3), 5, .3), red); d.position.y = .8; o.add(d);
      const c = mesh(extY(rrect(7, 9, 1.5, 2, -3), 1.2, .2), red); c.position.y = 5.8; o.add(c);
      o.add(cylZ(2.6, 15, red, 0, SY, -15)); o.add(box(7, 7, 1.2, red, 0, SY, -22.4));
      A("1", o, [0,0,0], [0,0,45]); }
    CB.forEach(([a,b])=>A("16", bolt(V(0,-1,0), .5, 2.6, zn, .85), [a,.8,-b], [a,14,-b+45]));
    [[-9,8],[9,-8]].forEach(([a,b])=>A("9", cylY(.5, 2, st), [a,-.6,-b], [a,-6,-b+45]));
    A("7", cylY(.4, 1.8, st), [-9,-.5,-8], [-9,-9,37]);
    { const o = new THREE.Group(); o.add(hexY(1.6, 1, zn)); o.children[0].position.y = .5; o.add(cylY(1.0, 1, zn, 0, -.5, 0)); A("3", o, [-5,5.8,2], [-5,16,47]); }
    { const o = new THREE.Group(); o.add(hexY(1.3, 1, zn)); o.children[0].position.y = .5; o.add(cylY(.65, 1.2, M.dark(), 0, -.6, 0)); A("19", o, [3,7,3], [3,19,48]); }
    [[-6,-5],[6,4]].forEach(([a,b])=>{ const o = new THREE.Group(); o.add(cylY(.9, .4, M.plastic(), 0, .2, 0)); o.add(cylY(.6, .8, M.plastic(), 0, -.4, 0)); A("10", o, [a,5.8,b], [a,15,b+45]); });
    /* eixo de cames com came interno e molas */
    { const o = new THREE.Group(); o.add(cylZ(1.1, 30, st, 0, 0, -15)); o.add(annZ(1.12, .9, .2, M.dark(), 0, 0, -27.5)); A("11", o, [0,SY,1], [0,SY,10]); }
    { const o = new THREE.Group(), m = M.color(0x9aa2a6,.6,.45); o.add(cylZ(1.9, 2.6, m)); o.add(box(1.6, 3.4, 2, m, 0, -2.4, 0)); o.add(cylX(.55, 2, m, 0, -4, 0));
      A("21", o, [0,SY,-4], [0,SY,18]); }
    A("24", cylY(.4, 3.5, zn), [0,SY,-4], [0,SY+8,18]);
    [-7.3,-.7].forEach((z,i)=>{ const s = rot(spring(1.45, .18, 2.6, 6, st), 90, 0, 0); s.position.z = -1.3; A("26", wrap(s), [0,SY,z], [0,SY,i ? 22 : 14]); });
    /* alojamento da mudança */
    { const o = new THREE.Group();
      o.add(box(8, 9, 8, cast, 0, 0, 0)); o.add(box(7.4, 7.4, 1.2, cast, 0, 0, 4.4));
      o.add(cylY(3.6, 5.5, cast, 0, 7.25, -1)); o.add(cylY(3.6, .6, cast, 0, 9.8, -1));
      o.add(cylX(1.6, 9, cast, 0, -1.5, -1)); o.add(cylZ(1.4, 1.2, cast, 3, 6, -4.4));
      A("8", o, [LX,SY,HZ], [LX,SY,HZ]); }
    A("20", annZ(1.7, 1.1, 1, M.rubber(), 0, 0, -.5), [0,SY,-23.6], [0,SY,3]);
    [[-2.6,-2.6],[2.6,-2.6],[-2.6,2.6],[2.6,2.6]].forEach(([a,b])=>A("16", bolt(V(0,0,-1), .5, 2.6, zn, .85), [a,SY+b,-21.8], [a,SY+b,-11]));
    A("16", bolt(V(0,1,0), .5, 2.6, zn, .85), [2.5,SY-4.5,HZ], [2.5,SY-14,HZ]);
    A("28", bolt(V(0,1,0), .5, 2.5, zn, .85), [-2.5,SY-4.5,HZ], [-2.5,SY-14,HZ]);
    A("29", cylY(.3, 2.2, zn), [2.6,SY+5,HZ-2.4], [6,SY+12,HZ-2.4]);
    /* chapa lateral e parafusos */
    { const s = rrect(8, 8, 1.2); const H = [[-3,-3],[3,-3],[-3,3],[3,3]]; H.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const m = mesh(extZ(s, .3), M.sheet()); m.position.z = -.3; A("31", wrap(m), [0,SY,HZ-4], [0,SY,HZ-12]);
      H.forEach(([a,b])=>A("17", bolt(V(0,0,1), .4, 1.2, zn, .7), [a,SY+b,HZ-4.3], [a,SY+b,HZ-18])); }
    /* pilha da alavanca */
    const C = [LX, 0, LZ];
    { const s = rrect(6.4, 6.4, .8); s.holes.push(rrect(1.2, 4, .5, 0, 0)); s.holes.push(rrect(4, 1.2, .5, 0, 0)); [[-2.4,-2.4],[2.4,2.4]].forEach(([a,b])=>s.holes.push(circle(a,b,.35)));
      const m = mesh(extY(s, .4), M.zinc()); A("15", wrap(m), [LX,TOP,LZ], [LX,TOP+10,LZ]); }
    [[-2.4,2.4],[2.4,-2.4]].forEach(([a,z])=>{ A("13", nut(V(0,1,0), .32, .5, zn), [LX+a,TOP+.65,LZ+z], [LX+a,TOP+7,LZ+z]);
      A("23", cylY(.3, 2.6, st), [LX+a,TOP+.6,LZ+z], [LX+a,TOP+18,LZ+z]); });
    A("4", torus(1.25, .1, M.dark()), [LX,TOP+.6,LZ], [LX,TOP+13,LZ]);
    { const o = new THREE.Group(), m = M.color(0x9aa2a6,.6,.45); o.add(annY(1.8, .9, 1.8, m, 0, 0, 0)); o.add(box(4.2, 1.6, 1.8, m, 2.4, .8, 0)); o.add(cylY(.7, 2.4, m, 4.2, .6, 0));
      A("18", o, [LX,TOP+.8,LZ], [LX,TOP+22,LZ]); }
    A("27", annY(1.0, .7, 1.2, M.bronze(), 0, 0, 0), [LX,TOP+2.6,LZ], [LX,TOP+26,LZ]);
    const cone = flip => { const pts = flip ? [[.9,0],[1.9,0],[1.9,.6],[1.3,1.6],[.9,1.6]] : [[.9,0],[1.3,0],[1.9,1.0],[1.9,1.6],[.9,1.6]]; return lathe([...pts, pts[0]], M.plastic(), 32); };
    A("22", cone(1), [LX,TOP+3.6,LZ], [LX,TOP+29,LZ]);
    A("22", cone(0), [LX,TOP+6.2,LZ], [LX,TOP+35,LZ]);
    [-1,1].forEach(s=>A("5", cylZ(.25, 1.2, st), [LX,TOP+5.4,LZ+s*1.9], [LX,TOP+32,LZ+s*5]));
    A("14", wrap(rot(hexZ(.5, .5, zn), 0, 0, 0)), [LX,TOP-1.5,LZ-3.75], [LX-6,TOP+30,LZ-3.75]);
    A("14", wrap(hexY(.5, .5, zn)), [-4,6.05,-3], [-4,13,42]);
    A("12", torus(2.2, .12, M.dark()), [LX,TOP+8.2,LZ], [LX,TOP+39,LZ]);
    A("30", annY(2.2, 1.4, .5, M.white(), 0, 0, 0), [LX,TOP+8.5,LZ], [LX,TOP+41,LZ]);
    A("12", torus(2.2, .12, M.dark()), [LX,TOP+9.2,LZ], [LX,TOP+43,LZ]);
    { const o = new THREE.Group(); o.add(annY(2.9, 2.75, .9, M.zinc(), 0, 0, 0)); o.add(box(.8, .7, .9, M.zinc(), 0, .45, 3.1)); A("25", o, [LX,TOP+9.8,LZ], [LX,TOP+46,LZ]); }
    { const pts = [[2.8,0],[2.8,.8],[2.3,1.3],[2.6,1.9],[2.0,2.5],[2.25,3.1],[1.6,3.7],[1.8,4.3],[1.2,4.9],[1.2,6.2]]; const b = lathe(pts, M.rubber(), 32);
      A("6", b, [LX,TOP+9.8,LZ], [LX,TOP+50,LZ]); }
    { const o = new THREE.Group(); o.add(annY(1.4, 1.2, .7, M.zinc(), 0, 0, 0)); o.add(box(.6, .6, .7, M.zinc(), 0, .35, 1.5)); A("2", o, [LX,TOP+15.2,LZ], [LX,TOP+59,LZ]); }
    { const o = new THREE.Group(), m = M.steel();
      o.add(cylY(.8, 6, m, 0, -3, 0)); o.add(sphere(1.6, m, 0, 0, 0)); o.add(cylY(1.15, 3, m, 0, 2.2, 0, 1.0));
      o.add(tube([[0,3,0],[0,14,0],[1,20,0],[4.5,32,0],[6,44,0],[6,50,0]], .75, m, 90));
      o.add(cylY(.6, 2.5, m, 6, 51, 0));
      A("32", o, [LX,TOP+5.4,LZ], [LX,TOP+66,LZ]); }
  }});
