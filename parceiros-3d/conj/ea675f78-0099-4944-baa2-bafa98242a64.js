/* Eixo de saída da TDP 540 / 540E / reversão — 6075 P1 (6075G4910) */
REG({ id:"ea675f78-0099-4944-baa2-bafa98242a64", modelo:"P1",
  onde:"Dentro da carcaça da TDP, na traseira do trator: eixo de saída com as engrenagens 540, 540E e de reversão e o seletor que escolhe a velocidade.",
  cam:[-.7,.5,1.2],
  fonte:"Desenho 6075G4910 do catálogo P1. Fluxo de potência 540/540E/ré: Manual de Serviço Linha 6000, p. 288; listas do eixo de saída e observações (engrenagem livre na bucha, anéis nas ranhuras, sem graxa): p. 289-292; calço de 21,9 mm na frente do rolamento dianteiro: p. 285. Sem torques para estas peças. Qual engrenagem e qual adaptador ficam em cada posição do desenho não está claro: a posição de A8/A15/A10 e dos adaptadores A7/A9/A13 é suposta. Diâmetros pelo número de dentes (módulo ~2,75 mm).",
  numDesenho:{"A2":"1","A11":"2","A4":"8","A14":"10","A6":"15"},
  steps:[
    {t:"Rolamento dianteiro", d:"Rolamento 45x100x25 (A6) e espaçador frontal (A1). O manual manda calçar na frente do rolamento dianteiro até chegar a <em>21,9 mm</em> (p. 285).", refs:["A6","A1"]},
    {t:"Reversão", d:"Rolamento de agulhas (A3), adaptador ranhurado da reversão (A9) e engrenagem da reversão 47T (A10) na frente do eixo.", refs:["A3","A9","A10"]},
    {t:"Eixo e seletor", d:"Eixo de saída (A14) com o seletor (A4) sobre o cubo estriado do eixo. Confira que o seletor corre fácil para os dois lados.", refs:["A14","A4"]},
    {t:"540 e 540E", d:"Rolamento de agulhas (A5), adaptador 540 (A7) com a engrenagem 540 z=48 (A15); adaptador 540E (A13) com a engrenagem 540E (A8). As engrenagens têm que girar livres.", refs:["A5","A7","A15","A13","A8"]},
    {t:"Rolamento traseiro", d:"Espaçador (A12), rolamento 35x80x21 (A11) e anel trava (A2) bem assentado na ranhura. Não use graxa na montagem (p. 292).", refs:["A12","A11","A2"]}],
  build(P){
    const st = () => M.steel();
    const gear = (z, w, hole) => { const rt = (z+2)*.1375, rr = (z-2.5)*.1375; const g = mesh(extX(gearShape(rr, rt, z, hole), w, .06), st()); g.position.x = -w/2; return wrap(g); };
    const ring = (ro, ri, t, m) => wrap(annX(ro, ri, t, m || st(), -t/2));
    const bearing = (ro, ri, w) => { const o = new THREE.Group(), m = st();
      o.add(annX(ro, ro-.65, w, m, -w/2)); o.add(annX(ri+.6, ri, w, m, -w/2));
      o.add(annX(ro-.65, ri+.6, .1, M.dark(), w/2-.15)); o.add(annX(ro-.65, ri+.6, .1, M.dark(), -w/2+.05));
      const n = 12, rm = (ro+ri)/2; for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(sphere((ro-ri)*.26, M.dark(), 0, Math.cos(a)*rm, Math.sin(a)*rm)); } return o; };
    const needle = (ro, ri, w) => { const o = new THREE.Group(); o.add(annX(ro, ro-.12, w, M.color(0x8a8f92,.7,.4), -w/2));
      for(let i=0;i<16;i++){ const a = i/16*Math.PI*2, rm = (ro+ri)/2; o.add(cylX(.12, w*.9, M.dark(), 0, Math.cos(a)*rm, Math.sin(a)*rm)); } return o; };
    const adapter = (ro, ri, w, dir) => { const o = new THREE.Group(), m = st();
      const s = mesh(extX(gearShape(ro-.25, ro, 30, ri), w, .03), m); s.position.x = -w/2; o.add(s);
      const d = mesh(extX(gearShape(ro+.3, ro+.65, 30, ri), .9, .03), m); d.position.x = dir>0 ? w/2 : -w/2-.9; o.add(d); return o; };
    /* eixo de saída (10) */
    { const o = new THREE.Group(), m = st();
      o.add(cylX(2.25, 6, m, -14.5));
      const sp = mesh(extX(gearShape(2.25, 2.5, 24), 8, .03), m); sp.position.x = -10.5; o.add(sp);
      o.add(cylX(2.7, 1.4, m, -1.9));
      const h = mesh(extX(gearShape(3.25, 3.55, 30), 2.4, .05), m); h.position.x = -1.2; o.add(h);
      o.add(cylX(2.7, 1.4, m, 1.9));
      o.add(cylX(2.45, 8, m, 6.6));
      o.add(cylX(1.75, 4, m, 12.6));
      o.add(cylX(1.6, .25, M.dark(), 13.5));
      P("A14", o, [0,0,0], [0,0,0]); }
    /* frente */
    P("A6", bearing(5, 2.25, 2.5), [-16.2,0,0], [-40,0,0]);
    P("A1", wrap(annX(3.3, 2.28, .5, st(), -.25), box(.5, .7, 1, st(), 0, 2.9, 0), box(.5, .7, 1, st(), 0, -2.9, 0)), [-14.6,0,0], [-34,0,0]);
    P("A3", needle(2.5, 2.25, 2.7), [-11.6,0,0], [-22,0,-8]);
    P("A9", adapter(3.4, 2.5, 2.8, 1), [-11.6,0,0], [-20,0,0]);
    P("A10", gear(47, 2.6, 3.4), [-11.8,0,0], [-28,0,0]);
    /* seletor (8) */
    P("A4", wrap(annX(4.7, 3.6, 3.0, st(), -1.5), annX(4.75, 4.2, .9, M.dark(), -.45)), [0,0,0], [0,10,0]);
    /* traseira 540 / 540E */
    P("A5", needle(2.7, 2.45, 2.5), [4.0,0,0], [12,0,-8]);
    P("A7", adapter(3.4, 2.7, 2.4, -1), [4.0,0,0], [11,0,0]);
    P("A15", gear(48, 2.6, 3.4), [4.0,0,0], [16,0,0]);
    P("A13", adapter(3.2, 2.45, 2.4, -1), [7.6,0,0], [21,0,0]);
    P("A8", wrap(gear(44, 2.4, 3.2), mesh(extX(gearShape(4.0, 4.3, 32, 3.2), .8), st()).translateX(-2.0)), [7.8,0,0], [25,0,0]);
    P("A12", ring(2.9, 1.78, .6), [9.7,0,0], [29,0,0]);
    P("A11", bearing(4, 1.75, 2.1), [11.3,0,0], [34,0,0]);
    { const s = new THREE.Shape(); s.absarc(0,0,2.15,.35,Math.PI*2-.35,false); s.absarc(0,0,1.6,Math.PI*2-.45,.45,true); s.closePath();
      P("A2", wrap(mesh(extX(s, .25), M.dark())), [13.4,0,0], [40,0,0]); }
  }});
