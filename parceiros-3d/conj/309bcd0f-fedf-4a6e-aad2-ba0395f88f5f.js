/* Subconjunto Reversão Frente/Ré — 6075 P1 (6075G59) */
REG({ id:"309bcd0f-fedf-4a6e-aad2-ba0395f88f5f", modelo:"P1",
  onde:"No meio do trator, entre o motor e o eixo traseiro: carcaça da embreagem na frente e carcaça da caixa de marchas atrás, com o trilho e o garfo da reversão por dentro e o came saindo pelo lado direito.",
  cam:[-1,.55,-1],
  fonte:"Desenho 6075G59 do catálogo P1. Manual de Serviço Linha 6000: abertura da caixa de marchas (8 parafusos e 4 porcas) e cuidado com o pino elástico, p. 213; remoção do garfo e trilho da ré, p. 215. A tabela de torques da transmissão (p. 175) está sem os valores no texto. Formas das carcaças tiradas do desenho, medidas estimadas pelo comprimento do trator. \"Came\" (A5) e \"Ressalto\" (A4) postos no eixo e no came interno por suposição; conferir.",
  numDesenho:{"A1":"1","A3":"4","A6":"5","A2":"6","A14":"7","A15":"8","A8":"9","A7":"10","A10":"12","A13":"13","A12":"14"},
  steps:[
    {t:"Carcaças separadas", d:"Apoie a caixa de marchas, solte os 8 parafusos e 4 porcas e separe a carcaça da embreagem (A3) da carcaça (A6) (p. 213).", refs:["A3","A6"]},
    {t:"Detente", d:"Esfera (A7) e mola (A15) do detente do trilho, fechadas pelo parafuso da mola (A13) com arruela de cobre (A11).", refs:["A7","A15","A13","A11"]},
    {t:"Trilho e garfo", d:"Seletor frente/ré (A1) com o garfo dianteiro ré (A12) travado pelo pino elástico (A10). Não deixe o pino cair dentro da caixa.", refs:["A1","A12","A10"]},
    {t:"Came interno", d:"Ressalto interno (A4) no came do seletor (A5), travado com pino elástico (A10), por dentro da carcaça.", refs:["A4","A5"]},
    {t:"Vedação e trava", d:"Vedador (A2), arruela de vedação (A9), chapa de travamento (A14) e parafuso M8 x 16 (A8) do lado de fora.", refs:["A2","A9","A14","A8"]}],
  build(P){
    const red = M.cast(), steel = M.steel(), zinc = M.zinc(), fm = M.cast();
    /* carcaça da embreagem */
    { const o = new THREE.Group();
      const bell = lathe([[23.5,0],[26,0],[26,2.5],[25,4],[22.5,14],[20.5,22],[18.5,22],[20.5,14],[23,4],[23.5,2.5]], red, 56);
      o.add(rot(wrap(bell), 0, 0, -90));
      o.add(rot(wrap(lathe([[0,0],[18.5,0],[18.5,.8],[0,.8]], red, 40)), 0, 0, -90).translateX(21));
      { const w = rrect(32, 34, 4); w.holes.push(circle(0, 0, 9)); const fw = mesh(extX(w, 1.5, .2), red); fw.position.x = 45.5; o.add(fw); }
      [-1,1].forEach(s=>o.add(box(26, 34, 1.5, red, 34, 0, s*15.3))); o.add(box(26, 1.5, 32, red, 34, -16.3, 0)); o.add(box(26, 1.5, 32, red, 34, 16.3, 0));
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; o.add(cylX(1.3, 3, red, 1.5, Math.cos(a)*25.5, Math.sin(a)*25.5)); }
      [-1,1].forEach(s=>{ o.add(box(20, 2, 1.5, red, 32, 17.5, s*10)); o.add(box(18, 1.5, 1.5, red, 34, 0, s*16.6)); });
      o.add(cylZ(3, 2, red, 40, -6, -16.8)); o.add(cylZ(2.2, 2, red, 30, 6, -16.8));
      P("A3", o, [-47,0,0], [-30,0,0]); }
    /* carcaça da caixa de marchas */
    { const o = new THREE.Group();
      [-1,1].forEach(s=>o.add(box(42, 38, 1.6, red, 21, 0, s*17.2))); o.add(box(42, 1.6, 36, red, 21, -18.2, 0));
      [0, 40.4].forEach(x=>{ const w = rrect(36, 38, 2.5); w.holes.push(circle(0, 3, 9)); w.holes.push(circle(0, -10, 5)); const fw = mesh(extX(w, 1.6, .2), red); fw.position.x = x; o.add(fw); });
      const tf = rrect(36, 30, 2); tf.holes.push(rrect(28, 22, 1.5)); const t = mesh(extY(tf, 1.2), red); t.position.set(21, 19, 0); o.add(t);
      [-1,1].forEach(s=>{ [8,21,34].forEach(x=>o.add(box(1.5, 34, 2, red, x, 0, s*18.6))); o.add(box(40, 1.5, 2, red, 21, 6, s*18.6)); o.add(box(40, 1.5, 2, red, 21, -8, s*18.6)); });
      o.add(cylX(14, 1.2, red, -.2)); o.add(cylX(12, 1.2, red, 42.2));
      P("A6", o, [0,0,0], [26,0,0]); }
    /* trilho, garfo, detente */
    const RY = -13, RZ = -6, FXp = -10;
    P("A1", wrap(cylX(1, 34, steel, 0, 0, 0), torus(1, .14, M.dark(), "x").translateX(-12), torus(1, .14, M.dark(), "x").translateX(-14)), [-12,RY,RZ], [-10,-18,-4]);
    { const o = new THREE.Group();
      const sh = new THREE.Shape(), ro = 8, ri = 6.8, a0 = Math.PI*.95, a1 = Math.PI*2.05, cx = RZ, cy = -RY;
      sh.moveTo(cx+Math.cos(a0)*ro, cy+Math.sin(a0)*ro); sh.absarc(cx, cy, ro, a0, a1, false); sh.lineTo(cx+Math.cos(a1)*ri, cy+Math.sin(a1)*ri); sh.absarc(cx, cy, ri, a1, a0, true); sh.closePath();
      const f = mesh(extX(sh, 1.3, .15), fm); f.position.x = -.65; o.add(f);
      const arm = mesh(extX(poly([[-1.4,0],[1.4,0],[cx+2,cy-ro+.8],[cx-2,cy-ro+.8]]), 1.6, .15), fm); arm.position.x = -.8; o.add(arm);
      o.add(cylX(1.9, 5, fm)); o.add(rbox(3, 3, 3, .5, fm).translateY(-2.4).translateX(2));
      P("A12", o, [FXp,RY,RZ], [-10,-6,-6]); }
    P("A10", cylY(.4, 3.5, zinc), [FXp,RY,RZ], [-10,-12,-12]);
    P("A7", sphere(.4, M.steel()), [-24,RY-1.4,RZ], [-6,-10,0]);
    P("A15", wrap(spring(.4, .08, 3, 6, zinc)), [-24,RY-4.9,RZ], [-6,-16,0]);
    P("A13", wrap(hexY(1.6, 1.2, steel), cylY(.8, 1.5, steel, 0, 1.3, 0)), [-24,-17.4,RZ], [-6,-24,0]);
    P("A11", annY(1.6, .85, .2, M.copper()), [-24,-16.6,RZ], [-6,-20,0]);
    /* came e eixo do seletor, saindo pela direita */
    const CX = 6, CY = -13;
    P("A5", wrap(cylZ(1, 16, steel, 0, 0, 0), torus(1, .12, M.dark(), "z").translateZ(-5)), [CX,CY,-12], [8,-4,-20]);
    P("A4", wrap(mesh(extZ(poly([[-2,-1.6],[2,-1.6],[2.6,1],[1,2.6],[-1,2.6],[-2.6,1]]), 1.6, .2), fm), cylX(.5, 2, steel, -3, 2.4, .8)), [CX,CY,-5.8], [-6,4,-6]);
    P("A10", cylY(.4, 3.5, zinc), [CX,CY,-5], [-6,10,-6]);
    P("A2", wrap(annZ(1.6, .92, .64, M.rubber(), 0, 0, 0)), [CX,CY,-18.6], [8,-4,-28]);
    P("A9", wrap(annZ(1.8, 1, .2, M.zinc(), 0, 0, 0)), [CX,CY,-19.4], [8,-4,-32]);
    P("A14", wrap(mesh(extZ((()=>{ const s = new THREE.Shape(); s.absarc(0,0,2.2,0,Math.PI*2,false); s.holes.push(circle(0,0,1)); return s; })(), .3), steel), box(3, 2, .3, steel, 2.6, -1.2, .15)), [CX,CY,-20], [8,-4,-36]);
    P("A8", bolt(V(0,0,1), .4, 1.6, zinc, .7), [CX+3.2,CY-1.4,-20.4], [8,-4,-42]);
  }});
