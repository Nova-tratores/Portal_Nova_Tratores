/* seletor de velocidades: caixa de marchas, trilhos e garfos */
REG({ id:"af52f371-b814-490d-90b2-77323dca27f7",
  onde:"Caixa de marchas, entre a carcaça da embreagem (na frente) e o compartimento traseiro; os trilhos e garfos ficam na parte de cima, por dentro da caixa.",
  cam:[-1.2,.9,1.15],
  fonte:"Lista dos trilhos e garfos: Manual de Serviço Linha 6000, p. 212. Ordem de desmontagem dos trilhos: p. 213 a 215 (a montagem é o inverso). Selante 515 nas faces das carcaças, retentores e pinos elásticos: p. 177. Parafusos M12x45 da face de junção: tabela da p. 175 (o texto da tabela não traz os valores de torque).",
  steps:[
    {t:"Preparar a caixa", d:"Na caixa de marchas (30): bujão de dreno magnético (3) com vedador novo (31), tampões plásticos (13), anéis trava internos (35 e 27) nos alojamentos dos rolamentos e pinos (10) com a porca (34).", refs:["30","3","31","13","35","27","10","34"]},
    {t:"Garfos 4ª/5ª e 2ª/3ª", d:"Monte o garfo da 1ª (9) no lugar, depois o trilho da 4ª/5ª (5) com o garfo (18) e o bloco (8), e o trilho da 2ª/3ª (6) com o garfo (11) e o bloco (12). O manual tira esses trilhos na ordem inversa (p. 215).", refs:["9","5","18","8","6","11","12"]},
    {t:"Intertravamento", d:"Pinos de intertravamento (4) entre os trilhos e bujão M14 (16) no furo lateral. Só um trilho pode sair do neutro por vez.", refs:["4","16"]},
    {t:"Frente/ré e 1ª", d:"Trilho frente/ré (29) com o garfo (28). Por último deslize o trilho da 1ª (14) pelo garfo (9); o manual manda deslocar um pouco o garfo da 1ª para facilitar (p. 214).", refs:["29","28","14"]},
    {t:"Pinos elásticos", d:"Pinos compostos (2), pinos guia (7) e pinos elásticos 8x35 (26) nos garfos e blocos. Siga a orientação correta do corte do pino e não deixe o pino cair dentro da transmissão (p. 177 e p. 213).", refs:["2","7","26"]},
    {t:"Detentes", d:"Esferas (19 e 17) e molas (15 e 32) nos furos de cima, sobre os entalhes dos trilhos.", refs:["19","17","15","32"]},
    {t:"Came frente/ré", d:"Came (22) pelo lado direito com o ressalto interno (24), vedador (21) na orientação certa, arruela de vedação (23), chapa de travamento (25) e parafuso M8x16 (33). Vedadores e pinos elásticos não devem ser reutilizados (p. 177).", refs:["22","24","21","23","25","33"]},
    {t:"Fechar as carcaças", d:"Selante líquido 515 na face de junção (p. 177) e os 21 parafusos flangeados M12x45 (1) da face de junção (p. 175).", refs:["1"]}],
  build(P){
    const RED = M.red(), ST = M.steel(), ZN = M.zinc();
    const RY = 14, UP = 2, LO = -12;               /* altura dos trilhos e dos dois eixos */
    const RZ = {"29":-12, "14":-4, "6":4, "5":12};  /* trilhos no sentido X */
    const BP = []; for(let i=0;i<7;i++) BP.push([20.5, -21+i*7]); for(let i=0;i<7;i++) BP.push([-22.5, -21+i*7]);
    [-15,-5,5,15].forEach(y=>BP.push([y-1, 22.5])); [-10,0,10].forEach(y=>BP.push([y-1, -22.5]));  /* furos [y,z] da flange */
    /* caixa de marchas */
    { const o = new THREE.Group();
      const fw = rrect(48, 46, 3, 0, -1); fw.holes.push(circle(0, UP, 5)); fw.holes.push(circle(0, LO, 4.5));
      const fr = rrect(48, 46, 3, 0, -1); fr.holes.push(rrect(40, 38, 2, 0, -1));
      BP.forEach(([y,z])=>{ fw.holes.push(circle(-z,y,.65)); fr.holes.push(circle(-z,y,.65)); });
      const f1 = mesh(extX(fw, 3, .1), RED); f1.position.x = -20; o.add(f1);
      const f2 = mesh(extX(fr, 2.5, .1), RED); f2.position.x = 17.5; o.add(f2);
      [-1,1].forEach(s=>o.add(box(35, 42, 1.2, RED, 0, -1, s*20.4)));
      o.add(box(35, 1.2, 40.8, RED, 0, -21.4, 0));
      const top = rrect(35, 40.8, 1); top.holes.push(rrect(20, 22, 2, -4, 0));
      const tp = mesh(extY(top, 1.5), RED); tp.position.y = 18.5; o.add(tp);
      [-8,0,8].forEach(x=>[-1,1].forEach(s=>o.add(box(1, 38, 1.4, RED, x, -2, s*21.6))));
      o.add(annX(6.6, 5, 1.2, RED, -21.2, UP, 0)); o.add(annX(6, 4.5, 1.2, RED, -21.2, LO, 0));
      [-4,4,12].forEach(z=>o.add(cylY(1.3, 1.6, RED, 14, 20.6, z)));
      o.add(cylZ(2.4, 2, RED, -13, 8, -21.6));
      o.add(cylY(1.6, 1, RED, 6, -22.3, 0));
      P("30", o, [0,0,0], [0,0,0]); }
    /* trilhos */
    Object.entries(RZ).forEach(([r,z],k)=>{
      const o = new THREE.Group(); o.add(cylX(1.1, 34, ST));
      [12.5,14,15.5].forEach(x=>{ const g = torus(1.05,.12, M.dark(), "x"); g.position.x = x; o.add(g); });
      o.add(cylX(.9, 1, ST, -17.4));
      P(r, o, [0,RY,z], r==="29" ? [-58,-14,-6] : [42+k*14, 30+k*6, 0]); });
    /* garfos */
    function fork(zr, cz, cy, R, m){
      const o = new THREE.Group(), sy = cy-RY, sx = -(cz-zr);
      const s = new THREE.Shape(); s.absarc(sx, sy, R+1.4, 0, Math.PI, false); s.absarc(sx, sy, R, Math.PI, 0, true);
      const y = mesh(extX(s, 1.2, .1), m); y.position.x = -.6; o.add(y);
      [-1,1].forEach(k=>o.add(box(1.8, 1.2, 1.4, M.bronze(), 0, sy-.4, (cz-zr)+k*(R+.7))));
      const dz = cz-zr, dy = sy+R+.7, L = Math.hypot(dz, dy);
      const a = box(1.2, L, 1.8, m, 0, dy/2, dz/2); a.rotation.x = Math.atan2(dz, dy); o.add(a);
      o.add(cylX(1.9, 4, m)); o.add(box(2.4, 1.2, 1.2, m, 0, 2, 0));
      return o; }
    const FK = [["28","29",-13,UP,7.5,[-46,-8,-6]],["18","5",-5,UP,7.5,[30,40,0]],["11","6",4,LO,8,[30,34,0]],["9","14",12,LO,8.5,[24,26,0]]];
    FK.forEach(([r,rail,x,cy,R,off])=>P(r, fork(RZ[rail], 0, cy, R, ST), [x,RY,RZ[rail]], off));
    /* blocos de marchas */
    function block(){ const o = new THREE.Group(), m = M.cast();
      o.add(cylX(1.8, 3, m)); o.add(box(3, 1.6, 2.6, m, 0, 1.6, 0));
      [-1,1].forEach(k=>o.add(box(3, 1.8, .7, m, 0, 3.2, k*.95))); return o; }
    P("8", block(), [4,RY,RZ["5"]], [52,46,0]);
    P("12", block(), [-6,RY,RZ["6"]], [44,42,0]);
    P("12", block(), [-8,RY,RZ["14"]], [36,36,0]);
    /* pinos dos garfos e blocos */
    [["2","18"],["2","11"],["2","9"]].forEach(([r,f])=>{ const F = FK.find(a=>a[0]===f);
      P(r, cylY(.4, 3.2, ZN), [F[2], RY+1.2, RZ[F[1]]], [F[5][0], F[5][1]+9, F[5][2]]); });
    P("26", cylY(.4, 3.5, ZN), [-13, RY+1.2, RZ["29"]], [-46,2,-6]);
    [[4,"5",[52,56,0]],[-6,"6",[44,52,0]],[-8,"14",[36,46,0]]].forEach(([x,rl,off])=>P("7", cylY(.35, 3, ZN), [x, RY+1.6, RZ[rl]], off));
    /* detentes */
    [["15","19",-4],["15","19",4],["32","17",12]].forEach(([sp,ba,z])=>{
      P(ba, sphere(.4, M.steel()), [14, RY+1.4, z], [0,12,0]);
      P(sp, spring(.38, .07, 2.6, 7, M.dark()), [14, RY+1.8, z], [0,17,0]); });
    /* intertravamento */
    [0,8].forEach(z=>P("4", cylZ(.45, 5.6, ST), [-10, RY, z], [0,0,34]));
    { const o = new THREE.Group(); o.add(hexZ(1.1, .8, ZN)); o.add(cylZ(.7, 1.2, ZN, 0, 0, -1)); P("16", o, [-10, RY, 21.6], [0,0,26]); }
    /* bujão de dreno e vedador */
    { const o = new THREE.Group(); o.add(hexY(1.2, .9, ZN)); o.add(cylY(.65, 1.6, ZN, 0, .9, 0)); o.add(cylY(.4, .3, M.dark(), 0, 1.85, 0));
      P("3", o, [6, -23.6, 0], [0,-10,0]); }
    P("31", annY(1.2, .66, .2, M.copper()), [6, -23.0, 0], [0,-6,0]);
    /* tampões plásticos */
    [[-4,6,1],[8,-10,1],[-4,-10,-1],[8,6,-1]].forEach(([x,y,s])=>{
      const o = new THREE.Group(); o.add(cylZ(.85, .5, M.plastic())); o.add(cylZ(.6, 1, M.plastic(), 0, 0, -s*.6));
      P("13", o, [x, y, s*21.4], [0,0,s*10]); });
    { const o = new THREE.Group(); o.add(cylX(.85, .5, M.plastic())); o.add(cylX(.6, 1, M.plastic(), .6)); P("13", o, [-20.3, 12, -14], [-10,0,0]); }
    /* anéis trava dos rolamentos */
    const clip = (r, t) => { const g = mesh(new THREE.TorusGeometry(r, t, 8, 36, Math.PI*1.85), M.dark()); g.rotation.y = Math.PI/2; return wrap(g); };
    P("35", clip(4.9, .2), [-18.6, UP, 0], [-16,0,0]);
    P("27", clip(4.4, .2), [-18.6, LO, 0], [-16,0,0]);
    /* pinos da face dianteira e porca */
    [-1,1].forEach(s=>{ const o = new THREE.Group(); o.add(cylX(.8, 6, ST)); o.add(cylX(.82, .3, M.dark(), -2)); P("10", o, [-21, -20, s*22.5], [-14,0,0]); });
    P("34", wrap(rot(hexX(1.4, 1, ZN), 0, 0, 0)), [-23.2, -20, 22.5], [-20,0,0]);
    /* parafusos M12x45 da face traseira */
    { BP.forEach(([y,z])=>P("1", bolt(V(1,0,0), .6, 4.5, ZN, 1.0), [17.5, y, z], [-9,0,0])); }
    /* came frente/ré no lado direito */
    { const o = new THREE.Group(); o.add(cylZ(.9, 14, ST)); o.add(box(1.2, .9, 1.6, ST, 0, 0, -7.6)); o.add(cylZ(1.3, .6, ST, 0, 0, -5.4));
      P("22", o, [-13, 8, -20], [0,0,-30]); }
    { const s = new THREE.Shape(); s.absarc(0, 0, 1.8, Math.PI*.5, Math.PI*1.5, false); s.lineTo(4.5, -1); s.absarc(4.5, 0, 1, -Math.PI/2, Math.PI/2, false); s.lineTo(0, 1.8); s.holes.push(circle(0,0,.9));
      const m = mesh(extZ(s, 1.6, .08), M.cast()); m.position.z = -.8; m.rotation.z = Math.PI/2;
      P("24", wrap(m), [-13, 8, -15], [0,10,-8]); }
    P("26", cylY(.4, 3.5, ZN), [-13, 8, -15], [0,16,-8]);
    P("21", annZ(1.6, .92, .64, M.rubber(), 0, 0, -.32), [-13, 8, -22.2], [0,0,-14]);
    P("23", annZ(1.9, .95, .2, M.copper(), 0, 0, -.1), [-13, 8, -22.9], [0,0,-18]);
    { const s = new THREE.Shape(); s.absarc(0,0,2.1,Math.PI*.3,Math.PI*1.7,false); s.lineTo(4.2,-1.1); s.absarc(4.2,0,1.1,-Math.PI/2,Math.PI/2,false); s.closePath(); s.holes.push(circle(0,0,1)); s.holes.push(circle(4.2,0,.45));
      const m = mesh(extZ(s, .3), ZN); m.position.z = -.3;
      P("25", wrap(m), [-13, 8, -23.1], [0,0,-22]); }
    P("33", bolt(V(0,0,1), .4, 1.6, ZN, .7), [-8.8, 8, -23.4], [0,0,-26]);
  }});
