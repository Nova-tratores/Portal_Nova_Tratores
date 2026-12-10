/* eixo de entrada (eixo de marchas) com sincronizadores 4ª/5ª e frente/ré */
REG({ id:"b3f8a547-cf46-42ea-b28d-f1c3e2c4c76a",
  onde:"Dentro da caixa de marchas, no sentido do comprimento do trator. A ponta com a porca e a engrenagem frente/ré fica para a frente (lado da embreagem); a engrenagem integral da 1ª (z=20) fica atrás.",
  cam:[-.35,.55,1.3],
  fonte:"Subconjunto do eixo de marchas: observações de montagem na Manual de Serviço Linha 6000, p. 209; seleção do espaçador calibrado: p. 210 e 211; mola (grampo em C) do sincronizador: p. 206; regras gerais (sem graxa, porca nova): p. 177.",
  steps:[
    {t:"Sem graxa", d:"Monte tudo limpo e seco: o manual diz que <em>não se deve aplicar graxa durante a montagem</em> (p. 209). No eixo (26): anel tipo V (18), espaçador 30x39x13,65 (21) e rolamento de agulhas 30x40x30 (12).", refs:["26","18","21","12"]},
    {t:"Corpo da 5ª", d:"Anel do corpo da embreagem da 5ª (14) e espaçador calibrado (19).", refs:["14","19"]},
    {t:"Sincronizador 4ª/5ª", d:"Cubo (3) com as três chavetas (8) e as molas (17), anéis sincronizadores (25) dos dois lados e luva z=36 (2). A mola (grampo em C) <em>deve ser instalada para segurar todos os três apoios</em> (p. 206).", refs:["3","8","17","25","2"]},
    {t:"Anel trava", d:"Espaçador 30x40x3 (11) e anel trava 35 (9). Confira o encaixe correto dos anéis de retenção na ranhura (p. 209).", refs:["11","9"]},
    {t:"Espaçador calibrado", d:"Meça a folga entre o espaçador calibrado e o cubo do sincronizador com calibrador de lâminas: <em>0.10 – 0.30 mm</em>. Folga maior, espaçador mais grosso; menor, mais fino. Medidas disponíveis no manual: <em>2.6, 2.8, 3.0 e 3.2 mm</em> (p. 210 e 211).", refs:["19"]},
    {t:"Engrenagens", d:"Bucha da 4ª (15), engrenagem de entrada z=31 (24), engrenagem da 3ª z=32 (6) e da 2ª z=26 (13). A engrenagem deve ter movimentação livre na bucha após a montagem (p. 209).", refs:["15","24","6","13"]},
    {t:"Rolamento central", d:"Rolamento de esferas 45x100x25 (23) e espaçador (5).", refs:["23","5"]},
    {t:"Frente/ré", d:"Bucha (16) com rolamento de agulhas 55x63x32 (1) e engrenagem da 4ª z=35 (20), sincronizador (10), segunda bucha e agulhas com a engrenagem acionada frente/ré (22). Garanta o movimento livre dos rolamentos de agulhas (p. 209).", refs:["16","1","20","10","22"]},
    {t:"Porca", d:"Rolamento 40x90x23 (4), espaçador (7) e porca (27) com veda-rosca, depois crimpada. Não reutilize a porca (p. 177). Flutuação do eixo depois de montado na caixa: <em>0,1-0,3 mm</em> (p. 209).", refs:["4","7","27"]}],
  build(P){
    const ST = M.steel();
    const latheX = (pts, m) => wrap(rot(lathe(pts, m, 36), 0, 0, -90));   /* perfil [raio, x] girado em torno de X */
    const ring = (ro, ri, t, m) => wrap(annX(ro, ri, t, m, 0));
    const gear = (root, tip, n, hole, t, m, hub) => { const o = new THREE.Group();
      o.add(mesh(extX(gearShape(root, tip, n, hole), t, .04), m || ST));
      if(hub) [-.02, t-.06].forEach(x=>o.add(annX(hub[0], hole+.35, .08, M.dark(), x))); return o; };
    const ballB = (ro, ri, t) => { const o = new THREE.Group(), w = ro-ri;
      o.add(annX(ro, ro-w*.28, t, ST, 0)); o.add(annX(ri+w*.28, ri, t, ST, 0)); o.add(annX(ro-w*.28, ri+w*.28, t*.86, M.dark(), t*.07)); return o; };
    const needle = (ro, ri, t) => { const o = new THREE.Group(), rm = (ro+ri)/2, rr = (ro-ri)*.42;
      o.add(annX(ro-.02, rm+rr*.55, t*.18, M.brass(), 0)); o.add(annX(ro-.02, rm+rr*.55, t*.18, M.brass(), t*.82));
      const n = Math.round(rm*2*Math.PI/(rr*2.4)); for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylX(rr, t*.9, ST, t/2, Math.cos(a)*rm, Math.sin(a)*rm)); } return o; };
    const syncRing = () => wrap(mesh(extX(gearShape(3.95, 4.2, 40, 3.45), .7, .03), M.brass()));
    const clipX = (r, t, m) => { const g = mesh(new THREE.TorusGeometry(r, t, 8, 36, Math.PI*1.85), m); g.rotation.y = Math.PI/2; return wrap(g); };
    function sleeve(ro, ri, len){ const o = new THREE.Group(), h = () => { const s = disc(ro); s.holes.push(gearShape(ri, ri+.25, 36)); return s; };
      const g = () => { const s = disc(ro-.6); s.holes.push(gearShape(ri, ri+.25, 36)); return s; };
      o.add(mesh(extX(h(), len*.32, .05), ST)); const m2 = mesh(extX(g(), len*.36), ST); m2.position.x = len*.32; o.add(m2);
      const m3 = mesh(extX(h(), len*.32, .05), ST); m3.position.x = len*.68; o.add(m3); return o; }
    /* eixo 26 (frente em -X): perfil [raio, x] */
    { const o = latheX([[0,-18],[1.6,-18],[1.75,-17.6],[1.75,-15.6],[2.0,-15.6],[2.0,-13.3],[2.25,-13.3],[2.25,-.7],[1.75,-.7],[1.75,12.5],[1.5,12.5],[1.5,19.2],[1.9,19.2],[1.9,22.2],[1.5,22.2],[1.5,25.2],[1.2,25.6],[0,25.6]], ST);
      o.add(mesh(extX(gearShape(2.85, 3.25, 20, 1.5), 2.8, .06), ST)); o.children[1].position.x = 19.3;
      o.add(mesh(extX(gearShape(1.62, 1.8, 24, .5), 12, 0), ST)); o.children[2].position.x = 0.2;
      P("26", o, [0,0,0], [24,0,0]); }
    /* peças na ordem do desenho (de trás para a frente). [ref, objeto, x da face dianteira, comprimento, desvio lateral na explosão] */
    const L = [];
    const add = (r, o, x0, len, side) => L.push([r, o, x0, len, side || [0,0]]);
    add("18", clipX(1.62, .17, M.rubber()), 18.6, .4);
    add("21", ring(1.95, 1.5, 1.37, ST), 17.1, 1.37);
    add("12", needle(2.0, 1.5, 3.0), 14.0, 3.0);
    { const o = new THREE.Group(); o.add(annX(5.4, 2.0, .45, ST, .9)); o.add(mesh(extX(gearShape(4.2, 4.5, 36, 2.0), .9, .03), ST)); add("14", o, 12.65, 1.35); }
    add("19", ring(2.5, 1.76, .26, M.zinc()), 12.32, .26);
    add("2", sleeve(5.3, 4.12, 2.6), 8.8, 2.6);
    add("11", ring(2.0, 1.5, .3, ST), 7.95, .3, [0,0]);
    add("9", clipX(1.85, .13, M.dark()), 7.6, .25);
    add("25", syncRing(), 11.4, .7);
    for(let k=0;k<2;k++) add("17", clipX(3.15, .09, M.dark()), k ? 11.4 : 8.7, .2, [0, 9]);
    for(let k=0;k<3;k++){ const a = k/3*Math.PI*2, o = box(2.2, .55, .8, ST, 1.1, 0, 0); o.position.set(1.1, Math.cos(a)*3.95, Math.sin(a)*3.95); o.rotation.x = -a;
      add("8", wrap(o), 8.9, 2.2, [7*Math.cos(a)+3, 7*Math.sin(a)]); }
    add("25", syncRing(), 8.0, .7);
    { const o = new THREE.Group(); o.add(mesh(extX(gearShape(3.85, 4.1, 36, 1.76), 2.4, .04), M.cast())); o.add(annX(2.6, 1.76, 2.6, M.cast(), -.1)); add("3", o, 9.0, 2.4); }
    add("15", ring(2.2, 1.76, 3.0, M.bronze()), 4.3, 3.0);
    add("24", gear(4.3, 4.65, 31, 2.2, 2.4, ST, [3.0, .6]), 4.6, 2.4);
    add("6", gear(4.45, 4.8, 32, 1.76, 2.2, ST, [3.1, .6]), 1.9, 2.2);
    add("13", gear(3.55, 3.9, 26, 1.76, 2.0, ST, [2.7, .6]), -.5, 2.0);
    add("23", ballB(5.0, 2.25, 2.5), -3.2, 2.5);
    add("5", ring(3.0, 2.26, .5, ST), -3.75, .5);
    add("16", ring(2.75, 2.26, 3.2, M.bronze()), -7.05, 3.2);
    add("1", needle(3.15, 2.75, 3.2), -7.05, 3.2);
    { const o = gear(4.9, 5.25, 35, 3.15, 2.2, ST); const cb = mesh(extX(gearShape(4.05, 4.35, 36, 3.15), 1.0, .03), ST); cb.position.x = -1.0; o.add(cb); o.children[0].position.x = 0; add("20", o, -6.2, 2.2); }
    { const o = sleeve(5.8, 4.6, 2.8); const h = mesh(extX(gearShape(4.35, 4.6, 36, 2.6), 2.4, .04), M.cast()); h.position.x = .2; o.add(h);
      [-.75, 2.85].forEach(x=>{ const r = mesh(extX(gearShape(4.3, 4.55, 40, 3.8), .7, .03), M.brass()); r.position.x = x; o.add(r); });
      add("10", o, -9.9, 2.8); }
    add("1", needle(3.15, 2.75, 3.2), -13.2, 3.2);
    { const o = gear(5.3, 5.65, 38, 3.15, 2.4, ST); const cb = mesh(extX(gearShape(4.05, 4.35, 36, 3.15), .8, .03), ST); cb.position.x = 2.4; o.add(cb); add("22", o, -13.2, 3.2); }
    add("16", ring(2.75, 2.26, 3.2, M.bronze()), -13.2, 3.2);
    add("4", ballB(4.5, 2.0, 2.3), -15.6, 2.3);
    add("7", ring(2.6, 1.76, .4, ST), -16.05, .4);
    { const o = new THREE.Group(); o.add(annX(2.6, 1.6, .5, ST, .7)); o.add(annX(2.25, 1.6, .7, ST, 0)); add("27", o, -17.25, 1.2); }
    /* montagem: posição [x0,0,0]; explosão: em fila para a frente, como no desenho */
    let cur = -21;
    L.forEach(([ref, o, x0, len, sd])=>{ const side = sd[0] || sd[1];
      if(side){ P(ref, o, [x0,0,0], [cur+1, sd[0], sd[1]], true); return; }
      const ex = cur - len; P(ref, o, [x0,0,0], [ex,0,0], true); cur = ex - 1.8; });
  }});
