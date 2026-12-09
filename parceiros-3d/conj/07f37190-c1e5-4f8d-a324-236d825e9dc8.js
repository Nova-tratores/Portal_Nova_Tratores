/* Cubo de roda dianteiro (redutor final planetário) — 6075 P1 (6075FA05) */
REG({ id:"07f37190-c1e5-4f8d-a324-236d825e9dc8", modelo:"P1",
  onde:"Na ponta esquerda do eixo dianteiro 4WD: carcaça da articulação (manga) com os pinos mestres, cubo da roda e redutor planetário por fora.",
  cam:[.6,.5,1.3],
  fonte:"Desenho 6075FA05 do catálogo P1 (lado esquerdo). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Mahindra: carcaça planetária, 2 rolamentos de agulhas por engrenagem e pinos de rolo, p. 422; carcaça articulada com rolamento de esferas e vedação cassete, p. 423; cubo e vedação 150x180, p. 424 e 441; flange de travamento com 12 parafusos M10x1,5x40x12,9 a 85-95 Nm com Loctite 638, espaçador 5,4 e anel de pressão, 16 parafusos Allen M10x1,5x30, p. 426; bujão com arruela e visor, p. 427; montagem do pino mestre, p. 434; tampa com selante 5188 e parafusos M12 a 140 Nm, bico de graxa M8, p. 435. O rolamento 20 do desenho (cônico interno do cubo) não está na lista desta figura e não foi modelado; os pinos de rolo das planetárias também não estão na lista. Posição das luvas de fixação (37) suposta: entre a carcaça planetária e o cubo.",
  steps:[
    {t:"Carcaça da articulação", d:"Rolamento de esferas 55x90x18 (26), vedação cassete 70x95 (27) e defletor (28) na carcaça da articulação (23). Parafuso batente (25) com porca (24).", refs:["23","26","27","28","25","24"]},
    {t:"Cubo", d:"Rolamento cônico (17) no cubo (18), vedação cassete 150x180 (21) e defletores (22). Encaixe o cubo na carcaça da articulação com pressão uniforme (p. 424-425). Parafusos da roda (19).", refs:["18","17","21","22","19"]},
    {t:"Flange de travamento e coroa", d:"Calço (16), flange de travamento (15) com anel especial (13) na coroa (10). Aperte os 12 parafusos M10x1,5x40 (14) com Loctite 638: <em>85-95 Nm</em> (p. 426).", refs:["16","15","13","10","14"]},
    {t:"Espaçador e anel", d:"Espaçador de travamento (12), grau 5,4 no manual, e anel trava (11) na ponta do eixo (p. 426).", refs:["12","11"]},
    {t:"Planetárias", d:"Dois rolamentos de agulhas (7) em cada engrenagem (6); engrenagens na carcaça planetária (5) com os eixos (8) e as arruelas (9) (p. 422).", refs:["7","6","5","8","9"]},
    {t:"Fechar o cubo", d:"Luvas de fixação (37) e carcaça planetária no cubo com os 16 parafusos Allen M10x1,5x30 (1). Visor de nível (4) e bujão (2) com arruela de vedação nova (3) (p. 426-427).", refs:["37","1","4","2","3"]},
    {t:"Pinos mestres", d:"Retentor (30) no pino mestre (29), cone (31) e capa (32) do rolamento. Monte primeiro o de baixo, depois o de cima (p. 434). Calço (33) em cima.", refs:["29","30","31","32","33"]},
    {t:"Tampas", d:"Selante 5188 nas tampas (34) e 4 parafusos M12 (36) em cada: <em>140 Nm</em>. Bico de graxa M8 (35) em cada tampa (p. 435).", refs:["34","36","35"]}],
  build(P){
    const st = () => M.steel(), cast = M.cast(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    const latheY = (pts, m) => { m.side = THREE.DoubleSide; return wrap(lathe(pts, m, 40)); };
    const KZ = -2;   /* eixo dos pinos mestres */
    /* carcaça da articulação (23) */
    { const o = new THREE.Group(), m = M.red();
      o.add(rbox(15, 20, 12, 3, m).translateZ(KZ));
      [1,-1].forEach(s=>{ o.add(cylY(6, 3.5, m, 0, s*10.5, KZ)); });
      o.add(latheZ([[3.6,4],[8.5,4],[8.5,6],[6.4,7],[6.4,20],[3.6,20]], m));
      o.add(tube([[5,0,KZ],[11,1,KZ-3],[16,1.5,KZ-6]], 1.8, m, 16));
      o.add(cylY(2.6, 4, m, 16, 1.5, KZ-6));
      o.add(box(3, 3, 3, m, 7.5, -5, KZ));
      P("23", o, [0,0,0], [0,0,-10]); }
    P("26", wrap(annZ(4.5, 2.75, 1.8, st())), [0,0,-8], [0,0,-24]);
    P("27", wrap(annZ(4.75, 3.5, 1.5, M.rubber())), [0,0,-9.4], [0,0,-28]);
    P("28", wrap(annZ(5.2, 3.6, .3, zinc)), [0,0,-9.8], [0,0,-31]);
    P("25", bolt(V(1,0,0), .8, 9.5, st(), 1.3), [6,-5,KZ], [22,-5,KZ]);
    P("24", nut(V(1,0,0), .8, 1.6, st()), [10.2,-5,KZ], [18,-5,KZ]);
    /* defletores, vedação e cubo */
    P("22", wrap(annZ(10.6, 8.6, .4, zinc)), [0,0,6.6], [0,0,20]);
    P("22", wrap(annZ(9.4, 7.6, .4, zinc)), [0,0,7.2], [0,0,23]);
    P("21", wrap(annZ(9, 7.5, 1.5, M.rubber()), annZ(9, 8.7, 1.5, st())), [0,0,7.8], [0,0,27]);
    { const o = latheZ([[8,8],[11,8],[11,9.4],[16.5,9.4],[16.5,12],[12,12.5],[12,21],[11,22],[8,22]], cast);
      for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; o.add(cylZ(1.3, 3.2, cast, Math.cos(a)*15, Math.sin(a)*15, 10.8)); }
      P("18", o, [0,0,0], [0,0,34]); }
    for(let i=0;i<8;i++){ const a = i/8*Math.PI*2+Math.PI/8, x = Math.cos(a)*14.6, y = Math.sin(a)*14.6;
      P("19", bolt(V(0,0,1), .9, 5, st(), 1.45), [x,y,8.4], [x,y,24]); }
    { const o = new THREE.Group(); o.add(latheZ([[7.2,0],[7.94,0],[7.94,2.3],[7.4,2.3]], st())); o.add(latheZ([[5.4,0],[6.5,0],[6.9,2.3],[5.4,2.3]], st())); o.add(latheZ([[6.4,.3],[7.3,.3],[7.3,2.0],[6.7,2.0]], M.dark()));
      P("17", o, [0,0,19.3], [0,0,44]); }
    P("16", wrap(annZ(6.6, 5.4, .1, zinc)), [0,0,21.7], [0,0,50]);
    /* flange de travamento (15) com dentes externos */
    { const o = new THREE.Group(); const s = gearShape(8.3, 8.75, 56, 2.6);
      for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; s.holes.push(circle(Math.cos(a)*6.0, Math.sin(a)*6.0, .55)); }
      o.add(mesh(extZ(s, 2.2, .05), st())); o.add(annZ(4.5, 2.6, 1.6, st(), 0, 0, 2.2));
      P("15", o, [0,0,21.9], [0,0,56]); }
    for(let i=0;i<12;i++){ const a = i/12*Math.PI*2, x = Math.cos(a)*6, y = Math.sin(a)*6;
      P("14", bolt(V(0,0,-1), .5, 4, st(), .85), [x,y,24.4], [x,y,64]); }
    P("13", torus(8.85, .12, M.dark(), "z"), [0,0,23], [0,0,60]);
    P("10", wrap(annZ(10.2, 8.8, 7, st()), mesh(extZ((()=>{ const s = disc(8.85); s.holes.push(gearShape(8.3, 8.8, 72)); return s; })(), 7), st())), [0,0,22], [0,0,70]);
    P("12", wrap(annZ(2.9, 2.0, .54, zinc)), [0,0,24.2], [0,0,80]);
    P("11", torus(2.4, .15, M.dark(), "z"), [0,0,25], [0,0,84]);
    /* planetárias */
    const PZ = 25.8;
    for(let k=0;k<3;k++){ const a = k/3*Math.PI*2+Math.PI/2, x = Math.cos(a)*5.6, y = Math.sin(a)*5.6;
      P("6", wrap(mesh(extZ(gearShape(2.55, 3.0, 18, 1.9), 4.8, .05), st())), [x,y,PZ-2.4], [x*1.6,y*1.6,96]);
      [-1.2,1.2].forEach(dz=>P("7", wrap(annZ(1.9, 1.5, 2.3, M.dark(), 0, 0, -1.15)), [x,y,PZ+dz], [x*1.6,y*1.6,102+dz*3]));
      P("8", cylZ(1.5, 8.2, st()), [x,y,PZ], [x*1.6,y*1.6,110]); }
    const tri = () => { const s = new THREE.Shape(); for(let k=0;k<3;k++){ const a = k/3*Math.PI*2+Math.PI/2; s.absarc(Math.cos(a)*5.6, Math.sin(a)*5.6, 2.2, a-Math.PI/2.2, a+Math.PI/2.2, false); } s.closePath();
      for(let k=0;k<3;k++){ const a = k/3*Math.PI*2+Math.PI/2; s.holes.push(circle(Math.cos(a)*5.6, Math.sin(a)*5.6, 1.55)); } return wrap(mesh(extZ(s, .2), M.bronze())); };
    P("9", tri(), [0,0,PZ-2.75], [0,0,92]);
    P("9", tri(), [0,0,PZ+2.55], [0,0,106]);
    /* carcaça planetária (5) */
    { const o = latheZ([[10.2,0],[12.4,0],[12.4,1.6],[11,2.2],[10.6,6],[9.2,9.6],[3,10],[0,10],[0,9.2],[8.6,8.8],[9.8,5.6],[10.2,1.6]], cast);
      [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+Math.PI/2; o.add(cylZ(2.6, 3, cast, Math.cos(a)*5.6, Math.sin(a)*5.6, 8.2)); });
      P("5", o, [0,0,22], [0,0,124]); }
    for(let i=0;i<16;i++){ const a = i/16*Math.PI*2+.1, x = Math.cos(a)*11.4, y = Math.sin(a)*11.4;
      P("1", bolt(V(0,0,-1), .5, 3, st(), .8), [x,y,23.8], [x,y,134]); }
    [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+.3, x = Math.cos(a)*11.4, y = Math.sin(a)*11.4; P("37", wrap(annZ(.75, .5, 2, zinc, 0, 0, -1)), [x,y,22], [x,y,118]); });
    P("2", wrap(hexZ(1.3, 1, st()).translateZ(.5), cylZ(.9, 1.4, st(), 0, 0, -.6)), [0,0,32.1], [0,0,142]);
    P("3", wrap(annZ(1.8, 1.3, .2, M.copper())), [0,0,32], [0,0,138]);
    P("4", wrap(cylZ(1.2, .9, M.glass()), annZ(1.5, 1.1, .8, st())), [0,-7.7,30.5], [0,-9,140]);
    /* pinos mestres (cima e baixo) */
    [1,-1].forEach(s=>{ const up = s>0;
      const kp = latheY([[0,0],[2.3,0],[2.3,3],[3.2,3],[3.2,3.6],[1.6,4.4],[0,4.4]], st()); if(!up) kp.rotation.x = Math.PI;
      P("29", kp, [0,s*8.3,KZ], [0,s*24,KZ]);
      P("30", torus(3.2, .35, M.rubber()), [0,s*12.6,KZ], [0,s*28,KZ]);
      { const c = latheY([[1.6,0],[2.9,0],[2.6,2],[1.6,2]], st()); if(!up) c.rotation.x = Math.PI; P("31", c, [0,s*12.9,KZ], [0,s*32,KZ]); }
      { const c = latheY([[2.9,0],[3.7,0],[3.7,2],[2.65,2]], st()); if(!up) c.rotation.x = Math.PI; P("32", c, [0,s*12.9,KZ], [0,s*36,KZ]); }
      if(up) P("33", wrap(annY(3.7, 2.0, .1, zinc)), [0,15,KZ], [0,40,KZ]);
      { const o = new THREE.Group(); const sh = rrect(10, 10, 2); [[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]].forEach(([a,b])=>sh.holes.push(circle(a,b,.65)));
        const pl = mesh(extY(sh, 1.2, .1), cast); o.add(pl); o.add(cylY(3, 1.4, cast, 0, -.6, 0)); o.add(cylY(2.6, 1.4, cast, 0, 1.6, 0));
        if(!up) o.rotation.x = Math.PI;
        P("34", o, [0,s*15.1,KZ], [0,s*44,KZ]);
        P("35", wrap(cylX(.35, 1.2, M.brass(), .6), hexX(.55, .5, M.brass())), [3,s*16.6,KZ], [5,s*48,KZ]);
        [[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]].forEach(([a,b])=>P("36", bolt(V(0,-s,0), .6, 3.5, st(), 1.0), [a,s*16.4,KZ-b], [a,s*52,KZ-b])); }
    });
  }});
