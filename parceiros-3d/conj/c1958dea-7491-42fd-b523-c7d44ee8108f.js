/* Conjunto Defletor de Calor — 6075 P1 (6075G88) */
REG({ id:"c1958dea-7491-42fd-b523-c7d44ee8108f", modelo:"P1",
  onde:"Atrás do motor, na frente do painel do operador: chapa que separa o calor do motor da área do operador, com os suportes laterais e de baixo e o suporte da caixa de fusíveis.",
  cam:[1.1,.45,.9],
  fonte:"Desenho 6075G88 do catálogo P1. O Manual de Serviço Linha 6000 não traz este conjunto: sem torques, passos na ordem do desenho. Medidas e forma da chapa estimadas pelo desenho (cerca de 60 x 52 cm). As posições do suporte do lado esquerdo (A15), do suporte intermediário (A6) e de vários parafusos são supostas pelo desenho; quantidades de parafusos seguem o desenho, embora o Portal cadastre 1 de cada.",
  numDesenho:{"A1":"1","A9":"11","A12":"12","A3":"13"},
  steps:[
    {t:"Suporte com coxins", d:"Coxins de borracha (A1) no suporte (A5), presos com as porcas flangeadas M10 (A14); suporte no chassi com o parafuso M8 x 25 (A2).", refs:["A1","A5","A14","A2"]},
    {t:"Suporte de baixo", d:"Suporte intermediário (A6) com os parafusos flangeados M8 x 20 (A8).", refs:["A6","A8"]},
    {t:"Defletor", d:"Apresente o defletor de calor (A3) sobre os coxins e os suportes e prenda com os parafusos M8 x 16 (A11).", refs:["A3","A11"]},
    {t:"Suporte lateral", d:"Suporte do defletor do lado esquerdo (A15) com os parafusos M6 x 20 (A7), arruelas lisas 6,5 (A10) e porcas M6 (A4).", refs:["A15","A7","A10","A4"]},
    {t:"Caixa de fusíveis", d:"Suporte da caixa de fusíveis (A12) com os parafusos M6 x 12,5 (A13); encaixe a tampa da caixa de fusíveis (A9).", refs:["A12","A13","A9"]}],
  loff:{},
  build(P){
    const sheet = M.color(0x2b2f32, .45, .5), zinc = M.zinc();
    /* defletor de calor: chapa estampada com abas */
    { const o = new THREE.Group();
      const s = poly([[-30,-26],[-6,-26],[-6,-20],[6,-20],[6,-26],[28,-26],[30,-20],[30,18],[24,26],[-18,26],[-24,22],[-30,22]]);
      s.holes.push(rrect(10,6,2,14,14)); s.holes.push(circle(-14,-8,2.5)); s.holes.push(circle(4,6,1.8));
      o.add(mesh(extX(s, .25, .1), sheet));
      /* nervuras estampadas */
      const ribs = [[[0,-18,-25],[0,0,-25],[0,18,-18],[0,20,10],[0,14,24]],[[0,-18,20],[0,-2,18],[0,6,0],[0,-4,-12],[0,-18,-14]]];
      ribs.forEach(r=>o.add(tube(r.map(([x,y,z])=>[x+.4,y,z]), .7, sheet)));
      /* abas dobradas para trás */
      const top = rbox(4, .3, 40, .1, sheet); top.position.set(2,26,3); o.add(top);
      [-30.2,30.2].forEach(z=>{ const f = rbox(4, 40, .3, .1, sheet); f.position.set(2,-2,-z); o.add(f); });
      const lab = decal(10, 6, (c,w,h)=>{ c.fillStyle="#d9a400"; c.fillRect(0,0,w,h); c.fillStyle="#111"; c.font=`bold ${h*.32}px sans-serif`; c.textAlign="center"; c.fillText("CUIDADO",w/2,h*.4); c.fillText("QUENTE",w/2,h*.8); }, {fallback:0xd9a400});
      lab.position.set(.5,4,-8); lab.rotation.y = Math.PI/2; o.add(lab);
      P("A3", o, [0,0,0], [0,0,0]); }
    /* suporte com coxins (lado direito, embaixo) */
    { const o = new THREE.Group();
      o.add(rbox(10, .5, 12, .2, sheet)); o.children[0].position.set(4,0,0);
      const v = rbox(.5, 12, 12, .2, sheet); v.position.set(-1,6,0); o.add(v);
      const g = rbox(10, 8, .5, .2, sheet); g.position.set(4,4,-6); o.add(g);
      P("A5", o, [3,-30,-24], [12,-48,-50]); }
    [[-3,-27],[-3,-21]].forEach(([dz,dy],k)=>{
      P("A1", wrap(cylX(1.6, 2.4, M.rubber()), cylX(.5, 4.5, zinc)), [-1.6,dy-3,-24+dz+k*6], [-14,dy-22,-60+k*6]);
      P("A14", nut(V(-1,0,0), .5, .9, zinc), [-3.6,dy-3,-24+dz+k*6], [-22,dy-22,-60+k*6]); });
    P("A2", bolt(V(0,1,0), .4, 2.5, zinc), [8,-30.6,-24], [17,-62,-50]);
    /* suporte intermediário (embaixo, no meio) */
    { const o = new THREE.Group();
      [-4,4].forEach(z=>{ const s = mesh(extZ(poly([[0,0],[3,0],[3,8],[9,12],[9,14],[0,14]]), .5, .1), sheet); s.position.z = z; o.add(s); });
      const b = rbox(10, .5, 9, .2, sheet); b.position.set(4,.25,.25); o.add(b);
      P("A6", o, [.3,-40,0], [10,-60,0]); }
    [-2.5,2.5].forEach(z=>P("A8", bolt(V(-1,0,0), .4, 2, zinc), [2.3,-29,z+.25], [24,-56,z]));
    [[-24,10],[-24,-14],[24,-14],[24,10]].forEach(([z,y])=>P("A11", bolt(V(-1,0,0), .4, 1.6, zinc), [1.6,y,z], [22,y,z]));
    /* suporte do lado esquerdo */
    { const s = poly([[0,-14],[14,-14],[22,-8],[30,-8],[36,-14],[42,-14],[42,8],[34,8],[28,2],[18,2],[10,10],[0,10]]);
      const o = new THREE.Group(); const g = mesh(extZ(s, .3, .1), sheet); g.scale.x = .75; o.add(g);
      P("A15", o, [2.2,4,30.2], [6,4,56]); }
    [[6,8],[28.5,-4]].forEach(([x,y])=>{
      P("A7", bolt(V(0,0,-1), .3, 2, zinc), [x+2.2,y+4,31.4], [x+6,y+4,74]);
      P("A10", washer(V(0,0,1), .75, .33, .15, zinc), [x+2.2,y+4,30.8], [x+6,y+4,68]);
      P("A4", nut(V(0,0,1), .3, .5, zinc), [x+2.2,y+4,29.4], [x+6,y+4,44]); });
    /* suporte e tampa da caixa de fusíveis (atrás, do lado esquerdo) */
    { const o = new THREE.Group(); o.add(rbox(.4, 14, 11, .2, sheet));
      const f = rbox(3, .4, 11, .1, sheet); f.position.set(1.5,-7,0); o.add(f);
      P("A12", o, [3,6,18], [26,6,40]); }
    [[2,2],[-2,-2]].forEach(([dy,dz])=>P("A13", bolt(V(-1,0,0), .3, 1.3, zinc), [3.8,6+dy*2,18+dz*2], [34,6+dy*2,40+dz*2]));
    { const lid = rbox(.3, 3, 4, .1, M.color(0x404448,0,.6)); lid.position.set(1.85,3,0);
      P("A9", wrap(rbox(3.5, 12, 9, .8, M.plastic()), lid), [5.2,6,18], [40,6,40]); }
  }});
