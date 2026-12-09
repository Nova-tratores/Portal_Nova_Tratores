/* Pino da articulação — 6075 P1 (FIG91), eixo dianteiro 4WD (peças ZF) */
REG({ id:"31165863-43b0-4468-b56f-8c92fe7b7e0e", modelo:"P1",
  onde:"Nas duas pontas do eixo dianteiro 4WD: um pino em cima e outro embaixo de cada carcaça da articulação (manga). São os pinos mestres em que a roda vira para os lados.",
  cam:[.7,.5,1.3],
  fonte:"Desenho FIG91 do catálogo P1 (a carcaça da articulação aparece só como referência; ela está na figura FIG89). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. Passos na ordem do desenho. As arruelas de ajuste (0,20 a 2,00 mm) ficam só no pino de cima. Medidas estimadas.",
  steps:[
    {t:"Anéis O", d:"Anéis O (34) novos nos alojamentos de cima e de baixo da carcaça da articulação.", refs:["34"]},
    {t:"Rolamentos", d:"Rolamentos de rolos (20) nos alojamentos, um em cima e outro embaixo de cada lado.", refs:["20"]},
    {t:"Pino de baixo", d:"Encaixe o pino da articulação de baixo (10) e aperte os 4 parafusos sextavados (40).", refs:["10","40"]},
    {t:"Ajuste e pino de cima", d:"Escolha as arruelas de ajuste (24) pela folga medida (0,20 a 2,00 mm), coloque sob o pino de cima (10) e aperte os parafusos (40). O manual não traz o torque deste eixo.", refs:["24","10","40"]},
    {t:"Graxa", d:"Pinos graxeiros (36) nos dois pinos de cada lado. Engraxe até sair graxa nova.", refs:["36"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheY = (pts, m) => { m.side = THREE.DoubleSide; return wrap(lathe(pts, m, 40)); };
    const KZ = 62, PY = 12.5;   /* eixo dos pinos em z = ±KZ; face dos pinos em y = ±PY */
    const H = [[4.3,4.3],[-4.3,4.3],[-4.3,-4.3],[4.3,-4.3]];
    /* pino: u = +1 em cima (base virada para cima), u = -1 embaixo */
    const pin = u => { const o = new THREE.Group(), m = M.cast();
      const s = rrect(11.4, 11.4, 2); H.forEach(([a,b])=>s.holes.push(circle(a,b,.65)));
      const f = mesh(extY(s, 1.6, .12), m); o.add(f);
      o.add(latheY([[0,0],[3.9,0],[3.9,-1.2],[3.5,-1.4],[3.5,-2.6],[2.25,-2.9],[2.25,-6.4],[1.9,-6.7],[0,-6.7]], st()));
      o.add(cylY(.5, .6, M.dark(), 2.5, 1.9, 2.5));
      if(u < 0) o.rotation.x = Math.PI; return o; };
    const roller = () => { const o = new THREE.Group();
      o.add(latheY([[3.75,-1],[4.6,-1],[4.6,1],[4.0,1]], st()));
      o.add(latheY([[2.25,-1],[3.0,-1],[3.25,1],[2.25,1]], st()));
      const n = 14, rm = 3.5; for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylY(.36, 1.5, st(), Math.cos(a)*rm, 0, Math.sin(a)*rm, .44)); }
      return o; };
    [1,-1].forEach(s=>{ const Z = s*KZ;
      [1,-1].forEach(u=>{ const Y = u*PY, e = u*1.8;
        const top = u > 0;
        const ys = top ? .2 : 0;   /* arruelas só em cima */
        P("10", pin(u), [0,Y+u*ys,Z], [0,u*(PY+30),Z], true);
        H.forEach(([a,b])=>P("40", bolt(V(0,-u,0), .55, 3.2, zinc, .95), [a,Y+u*(1.6+ys),Z+b], [a,u*(PY+42),Z+b], true));
        P("36", wrap(cylY(.38, 1.2, M.brass(), 0, u*.6, 0), rot(hexY(.55, .5, M.brass()), 0, 0, 0)), [2.5,Y+u*(2.2+ys),Z+2.5], [2.5,u*(PY+48),Z+5], true);
        P("20", roller(), [0,Y-u*4.6,Z], [0,u*(PY+12),Z], true);
        P("34", torus(4.7, .2, M.rubber()), [0,Y-u*3.2,Z], [0,u*(PY+6),Z], true);
        if(top) { const g = rrect(11.4, 11.4, 2); g.holes.push(circle(0,0,4.1)); H.forEach(([a,b])=>g.holes.push(circle(a,b,.65)));
          P("24", wrap(mesh(extY(g, .2), st())), [0,Y,Z], [0,PY+20,Z], true); }
      }); });
  }});
