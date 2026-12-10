/* subconjunto do bloqueio do diferencial */
REG({ id:"24e73dca-da38-4aaa-9473-a49cf84a7107",
  onde:"Carcaça traseira, lado direito: o pedal fica à direita (p. 272) e aciona, pelo tirante, o came e o eixo do garfo, que atravessa a parede da carcaça; dentro, o garfo empurra o acoplamento contra a caixa do diferencial.",
  cam:[-.6,.6,-1.5],
  fonte:"Descrição (pedal à direita): Manual de Serviço Linha 6000, p. 272. Lista das peças da trava: p. 275. Conexões do pedal e medida do tirante: p. 276-277. O manual não traz passo a passo nem torque deste conjunto; ordem pelo desenho do catálogo.",
  steps:[
    {t:"Acoplamento", d:"Acoplamento do bloqueio (23) nas estrias, ao lado da caixa do diferencial.", refs:["23"]},
    {t:"Eixo e garfo", d:"Por dentro: arruela de bloqueio (6), mola (20), garfo (18) no eixo do garfo atuador (17) com o pino elástico (4) e o pino do bloqueio (7) na sapata do garfo; luva de bloqueio (2) e arruela (5).", refs:["6","20","18","17","4","7","2","5"]},
    {t:"Passagem na carcaça", d:"Anéis O (8) no eixo, na passagem pela parede da carcaça; arruela (5) por fora.", refs:["8","5"]},
    {t:"Came", d:"Came do pedal (19) na ponta de fora do eixo, preso pela luva de fixação (10).", refs:["19","10"]},
    {t:"Pedal", d:"Pedal (16) no parafuso do pedal (12) com arruelas (13); pino graxeiro (21) no cubo.", refs:["16","12","13","21"]},
    {t:"Tirante", d:"Tirante de giro E/D (1) com os terminais (15) e (14, rosca esquerda), porca (9), pinos (3) e contrapinos (11). <em>Certifique-se de que haja 72mm da articulação de conexão após a montagem</em> (de uma extremidade a outra do flange, p. 277).", refs:["1","15","14","9","3","11"]},
    {t:"Mola de retorno", d:"Mola de retorno (22) do pedal à carcaça. Confira se o pedal volta sozinho e se o bloqueio desengata.", refs:["22"]}],
  build(P){
    const st = M.steel(), zinc = M.zinc(), paint = M.paint(), cast = M.cast();
    const SY = 8;                                  // eixo do garfo em (x=0, y=SY), ao longo de Z
    /* acoplamento (23) */
    { const o = new THREE.Group(); const s = disc(4.6); s.holes.push(gearShape(3.0, 3.25, 24));
      const b = mesh(extZ(s, 5, .1), st); b.position.z = -5; o.add(b);
      o.add(annZ(4.65, 3.9, 1.0, M.dark(), 0, 0, -3.0));
      for(let k=0;k<6;k++){ const a = k/6*Math.PI*2; const d = box(1.6, 1.2, 1.2, st, Math.cos(a)*3.9, Math.sin(a)*3.9, .6); d.rotation.z = a; o.add(d); }
      P("23", o, [0,0,-6], [0,-10,8]); }
    /* eixo do garfo (17) */
    P("17", cylZ(1.0, 30, st, 0, 0, -15), [0, SY, -.5], [0,0,0]);
    P("6", wrap(hexZ(1.8, .5, st), annZ(1.5, 1.0, .1, M.dark(), 0, 0, .25)), [0, SY, -1.0], [0,0,14]);
    P("20", (()=>{ const s = spring(1.5, .18, 4.8, 6, st); s.rotation.x = Math.PI/2; s.position.z = -1.3; return wrap(s); })(), [0, SY, 0], [0,0,10]);
    /* garfo (18) */
    { const o = new THREE.Group(), m = M.color(0x8f989d,.5,.6);
      o.add(cylZ(1.8, 3.4, m, 0, 0, 0));
      const arm = mesh(extZ(poly([[-1.2,-1],[1.2,-1],[3.4,-5.6],[-3.4,-5.6]]), 1.2), m); arm.position.z = -.6; o.add(arm);
      const sh = new THREE.Shape(); sh.absarc(0, -SY, 5.9, Math.PI*.15, Math.PI*.85, false); sh.absarc(0, -SY, 4.7, Math.PI*.85, Math.PI*.15, true);
      const shoe = mesh(extZ(sh, 1.0), m); shoe.position.z = -.5; o.add(shoe);
      P("18", o, [0, SY, -8.5], [0,4,4]); }
    P("4", cylX(.3, 3.6, M.dark()), [0, SY+.9, -8.5], [-6,6,4]);
    P("7", wrap(cylZ(.4, 2.0, st), cylZ(.6, .3, st, 0, 0, -1.0)), [4.9, SY-5.6, -8.5], [6,-2,4]);
    /* luva (2), arruelas (5), anéis O (8) */
    P("2", wrap(mesh(new THREE.CylinderGeometry(1.7, 1.7, 6, 6).rotateX(Math.PI/2), st)), [0, SY, -13.4], [0,0,-2]);
    P("5", washer(V(0,0,1), 1.8, 1.02, .5, zinc), [0, SY, -16.9], [0,0,-4]);
    [-24.2, -25.4].forEach((z,k)=>P("8", torus(1.0, .16, M.rubber()), [0, SY, z], [0,0,-6-k*2]));
    P("5", washer(V(0,0,1), 1.8, 1.02, .5, zinc), [0, SY, -26.6], [0,0,-12]);
    /* came (19) com luva de fixação (10) */
    const CZ = -28.4;
    { const o = new THREE.Group(), m = M.color(0x8f989d,.5,.6);
      o.add(cylZ(1.9, 2.4, m)); const l = mesh(extZ(poly([[-1.3,0],[1.3,0],[.9,-4.8],[-.9,-4.8]]), 1.2), m); l.position.z = -.6; o.add(l);
      o.add(cylZ(.9, 1.4, m, 0, -4.5, 0));
      P("19", o, [0, SY, CZ], [0,0,-16]); }
    P("10", cylX(.3, 4.2, M.dark()), [0, SY+.6, CZ], [-6,4,-16]);
    /* tirante (1), terminais (15, 14), porca (9), pinos (3), contrapinos (11) */
    const PY = SY-4.5, PZ = CZ - 1.2, X1 = 0, X2 = 13;
    const clevis = (dir) => { const o = new THREE.Group(), m = M.zinc();
      o.add(cylX(.75, 2.2, m, -dir*1.8)); [-.85,.85].forEach(z=>o.add(box(1.8, 1.8, .45, m, -dir*.2, 0, z))); o.add(box(.6, 1.8, 2.15, m, -dir*1.1, 0, 0)); return o; };
    P("15", clevis(-1), [X1+.0, PY, PZ], [0,-6,-24]);
    P("14", clevis(1), [X2, PY, PZ], [6,-6,-24]);
    P("1", cylX(.5, 7.6, st, (X1+X2)/2), [0, PY, PZ], [3,-6,-24]);
    P("9", nut(V(1,0,0), .5, .98, zinc), [X1+3.5, PY, PZ], [1,-8,-24]);
    [X1, X2].forEach((x,k)=>{ P("3", wrap(cylZ(.5, 2.1, st), cylZ(.75, .3, st, 0, 0, 1.0)), [x, PY, PZ], [k?8:-2, -6, -30]);
      P("11", tube([[0,0,-1.25],[0,.3,-1.25],[0,.6,-1.15]], .1, zinc, 6), [x, PY, PZ], [k?8:-2, -6, -34]); });
    /* pedal (16), parafuso (12), arruelas (13), graxeiro (21) */
    const HP = [14, -2.5, PZ-.4];
    { const o = new THREE.Group();
      o.add(cylZ(2.0, 3.0, paint));
      const tab = mesh(extZ(poly([[-1,0],[1,0],[1.6,6],[-1.0,6]]), .6), paint); tab.position.set(-1, 0, .1); o.add(tab);
      o.add(tube([[0,0,-1.2],[-.5,5,-2],[-2,12,-3],[-1,17,-5],[-1.5,21,-6.5]], .9, paint, 40));
      const pad = mesh(extY(rrect(8, 5.5, 1.2), .7, .1), M.rubber()); pad.position.set(-1.5, 21.4, -6.5); pad.rotation.x = .25; o.add(pad);
      const pb = box(8.6, .5, 6, paint, -1.5, 21, -6.5); pb.rotation.x = .25; o.add(pb);
      P("16", o, HP, [10,0,-12]); }
    P("13", washer(V(0,0,1), 1.2, .5, .5, zinc), [HP[0], HP[1], HP[2]+1.75], [10,0,-4]);
    P("13", washer(V(0,0,1), 1.2, .5, .5, zinc), [HP[0], HP[1], HP[2]-1.75], [10,0,-18]);
    { const o = new THREE.Group(); o.add(cylZ(1.0, 8, st, 0, 0, 4)); const h = hexZ(1.6, 1.3, zinc); h.position.z = -.65; o.add(h);
      P("12", o, [HP[0], HP[1], HP[2]-2.0], [10,0,-26]); }
    P("21", wrap(cylY(.25, .7, M.brass(), 0, .35, 0), hexY(.4, .4, M.brass())), [HP[0], HP[1]-2.0, HP[2]], [10,-6,-12]);
    /* mola de retorno (22) */
    { const s = spring(.55, .09, 5, 14, st); const o = wrap(s); o.rotation.z = .5; P("22", o, [HP[0]-.5, HP[1]+5.5, HP[2]+1.3], [14,8,-12]); }
  }});
