/* Não pode ser trocado separado — eixo superior da TDP 540/540E com rolamentos — 6075 P1 (6075G4912) */
REG({ id:"2c3f4673-5d26-47ed-8ca5-4349507ae724", modelo:"P1",
  onde:"Dentro da caixa da TDP de duas velocidades, na traseira do trator: eixo superior que leva a rotação às engrenagens 540 e 540E.",
  cam:[-.6,.5,1.2],
  fonte:"Desenho 6075G4912 do catálogo P1. Manual de Serviço Linha 6000: conjunto do eixo da TDP superior para 540-540E com mancais de esfera 6307 (35x80x21) e 6308 (40x90x23), p. 289 e 292; remoção da caixa da TDP e porca de crimpagem, p. 293; posição dos mancais, p. 295. Sem torques no texto. Número de dentes das engrenagens do eixo estimado pelo desenho.",
  numDesenho:{"A1":"1","A2":"2","A3":"3"},
  steps:[
    {t:"Abrir a TDP", d:"Solte os parafusos e retire a carcaça da TDP, segurando firme para não sujar (p. 293).", refs:[]},
    {t:"Rolamento dianteiro", d:"Prense o rolamento de esferas 40x90x23 (A1) no lado das engrenagens do eixo, apoiando na pista interna.", refs:["A1"]},
    {t:"Eixo", d:"Coloque o eixo da TDP 540/540E (A2) na carcaça, engrenando com as engrenagens acionadas.", refs:["A2"]},
    {t:"Rolamento traseiro", d:"Prense o rolamento 35x80x21 (A3) no lado estriado e confira se o eixo gira livre. Use porca de crimpagem nova quando houver.", refs:["A3"]}],
  build(P){
    const steel = M.steel();
    const bearing = (ro, ri, w) => { const o = new THREE.Group(), m = M.steel();
      o.add(annX(ro, ro-.6, w, m, -w/2)); o.add(annX(ri+.55, ri, w, m, -w/2));
      o.add(annX(ro-.6, ri+.55, .15, M.dark(), w/2-.2)); o.add(annX(ro-.6, ri+.55, .15, M.dark(), -w/2+.05));
      return o; };
    { const o = new THREE.Group();
      o.add(cylX(2, 3, steel, -12.5));
      const g1 = mesh(extX(gearShape(2.9, 3.6, 16), 3.6, .1), steel); g1.position.x = -10.8; o.add(g1);
      o.add(cylX(2.4, 3, steel, -5.6));
      const g2 = mesh(extX(gearShape(3.7, 4.5, 20), 2.8, .1), steel); g2.position.x = -4; o.add(g2);
      o.add(cylX(2.3, 7, steel, 2.2));
      const sp = mesh(extX(gearShape(2.9, 3.3, 18), 4.4, .05), steel); sp.position.x = 5.6; o.add(sp);
      o.add(cylX(2.1, 3.6, steel, 11.8)); o.add(cylX(1.75, 3, steel, 15));
      const s2 = mesh(extX(gearShape(1.5, 1.75, 20), 4), steel); s2.position.x = 16.4; o.add(s2);
      o.add(cylX(.9, 1.4, steel, 21.1));
      P("A2", o, [0,0,0], [0,0,0]); }
    P("A1", bearing(4.5, 2, 2.3), [-12.6,0,0], [-12,0,0]);
    P("A3", bearing(4, 1.75, 2.1), [15,0,0], [12,0,0]);
  }});
