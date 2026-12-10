/* molduras: protetores da ventoinha, tampa de acesso ao óleo, tirante e defletor de calor */
REG({ id:"d1f88ac5-057a-4e49-9223-65b9b6f162a8",
  onde:"Sob o capô, dos dois lados da ventoinha do motor: protetor esquerdo (com a tampa de acesso ao bocal de óleo) e protetor direito; o defletor de calor fica atrás, no lado direito, junto ao suporte da ECU.",
  cam:[-1,.6,1.3],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Tirante do capô", d:"Tirante (9) no chassi com os parafusos de fixação (1).", refs:["9","1"]},
    {t:"Protetor esquerdo", d:"Protetor da ventoinha LE (8) preso no pino do tirante com a bucha (3) e a porca flangeada M8 (2).", refs:["8","3","2"]},
    {t:"Tampa do óleo", d:"Tampa de abastecimento (6) nos pinos do protetor esquerdo, presa pelas porcas manípulo (7), que soltam sem ferramenta.", refs:["6","7"]},
    {t:"Protetor direito", d:"Protetor da ventoinha LD (4) com o parafuso M8x16 (5).", refs:["4","5"]},
    {t:"Defletor de calor", d:"Chapa (11) entre o suporte da ECU e o suporte do motor; defletor (10) por cima com parafusos M8x25 (12) e arruelas planas (13).", refs:["11","10","12","13"]}],
  build(P){
    const paint = M.color(0x2b2e31,.35,.55), zinc = M.zinc(), m2 = M.sheet();
    const slots = (s, x0, x1, y0, y1, step, len, w) => { for(let y=y0; y<=y1; y+=step) s.holes.push(rrect(len, w, w/2-.01, (x0+x1)/2, y)); return s; };
    /* 8 protetor LE (caixa): lateral, tampo e frente */
    { const o = new THREE.Group();
      const side = slots(rrect(22, 52, 1.5, 0, -4), -9, 9, -12, 19, 2.6, 16, 1.1);
      side.holes.push(rrect(9, 10, 1, -1, -22));
      o.add(mesh(extZ(side, .2), paint));
      const top = slots(rrect(22, 11, 1, 0, 5.5), -9, 9, 2, 9, 2.6, 16, 1.1);
      const t = mesh(extY(top, .2), paint); t.position.y = 22; o.add(t);
      const fr = mesh(extX(slots(rrect(11, 26, 1, 5.5, 9), 1, 10, 0, 19, 2.6, 8, 1.1), .2), paint); fr.position.x = -11; o.add(fr);
      o.add(box(.2, 6, 3.2, paint, 10, -27, -1.6));
      [-16.7,-28.6].forEach(y=>o.add(cylZ(.4, 1.6, zinc, -1, y, .9)));
      P("8", o, [0,0,30], [0,8,26]); }
    /* 6 tampa de abastecimento de óleo e 7 manípulos */
    { const s = slots(rrect(12, 16, 1.2, 0, 0), -4, 4, -5, 5, 2.5, 8, 1);
      s.holes.push(circle(0, 5.3, .45)); s.holes.push(circle(0, -6.6, .45));
      const o = new THREE.Group(); o.add(mesh(extZ(s, .2), paint)); o.add(box(12, .2, 1.4, paint, 0, 7.9, -.7));
      P("6", o, [-1,-22,30.4], [0,0,48]); }
    [-16.7,-28.6].forEach(y=>{ const o = new THREE.Group(), pl = M.plastic();
      o.add(cylZ(.9, 1, pl, 0, 0, .5)); [0,120,240].forEach(a=>{ const l = box(1.1, 2.6, .9, pl, 0, 1.2, .45); const g = wrap(l); g.rotation.z = a*Math.PI/180; o.add(g); });
      P("7", o, [-1,y,30.6], [0,0,60]); });
    /* 9 tirante do suporte do capô */
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.35,.55);
      const s = poly([[0,0],[3,0],[3,14],[6,30],[3,30],[0,16]]);
      o.add(mesh(extZ(s, .3), m)); o.add(box(6, .3, 5, m, 1.5, .15, 2.5)); o.add(box(3, 3, .3, m, 4.5, 30, .15));
      o.add(cylZ(.4, 3, zinc, 4.5, 30.5, 1.5));
      P("9", o, [6,-60,27.8], [0,-24,26]); }
    [[6,-59.2,30.3],[9,-59.2,30.3]].forEach(p=>P("1", bolt(V(0,-1,0), .4, 2, zinc, .7), p, [0,-12,26]));
    P("3", cylZ(.7, 1, M.steel()), [10.5,-29.5,30], [0,-24,34]);
    P("2", nut(V(0,0,1), .4, .7, zinc), [10.5,-29.5,31], [0,-24,40]);
    /* 4 protetor LD: tampo longo e lateral */
    { const o = new THREE.Group();
      const top = slots(rrect(22, 30, 1.5, 0, -15), -9, 9, -27, -3, 2.6, 16, 1.1);
      const t = mesh(extY(top, .2), paint); t.position.y = 22; o.add(t);
      const side = slots(rrect(22, 50, 1.5, 0, -3), -9, 9, -26, 19, 2.6, 16, 1.1);
      const sd = mesh(extZ(side, .2), paint); sd.position.z = -.2; o.add(sd);
      o.add(box(5, 5, .2, paint, 8, -12, 2)); o.add(box(5, .2, 2.2, paint, 8, -9.5, 1));
      P("4", o, [0,0,-30], [0,10,-28]); }
    P("5", bolt(V(0,0,-1), .4, 1.6, zinc, .7), [8,-12,-27.4], [0,10,-14]);
    /* 10 defletor de calor, 11 chapa, 12 parafusos e 13 arruelas */
    { const o = new THREE.Group(), m = M.alu();
      const foot = rrect(14, 6, .5, 0, 0); [[-4,0],[4,0],[-1,0],[1.5,0]].forEach(([a,b],i)=>foot.holes.push(circle(a,b,i<2?.5:.35)));
      o.add(mesh(extY(foot, .2), m));
      const ramp = mesh(extY(rrect(8, 6, .5), .2), m); ramp.position.set(-11,2.4,0); ramp.rotation.z = .6; o.add(ramp);
      const up = mesh(extY(rrect(10, 6, .5), .2), m); up.position.set(-19,4.9,0); o.add(up);
      [-1.5,1.5].forEach(z=>o.add(box(.8, 2.5, .2, m, -2, 1.3, z)));
      P("10", o, [44,-6,-22], [0,14,-16]); }
    { const s = rrect(8, 3.6, .6); s.holes.push(circle(-2.8,0,.5)); s.holes.push(circle(2.8,0,.5));
      P("11", wrap(mesh(extY(s, .3), M.steel())), [44,-6.4,-22], [0,-6,-16]); }
    [-4,4].forEach(x=>{ P("12", bolt(V(0,-1,0), .4, 2.5, zinc, .7), [44+x,-5.3,-22], [0,30,-16]);
      P("13", washer(V(0,1,0), 1.1, .45, .25, zinc), [44+x,-5.55,-22], [0,24,-16]); });
  }});
