/* eixo superior dos grupos (eixo de extensão de alcance) */
REG({ id:"5cf6c552-22f4-47f7-bf97-090a5a4348f2",
  onde:"Dentro da transmissão, no sentido do comprimento do trator: a frente do eixo (rolamento 7 e espaçadores) fica na caixa de marchas e a traseira (rolamento 1) no compartimento traseiro.",
  cam:[-.55,.6,1.3],
  fonte:"Espaçador graduado e rolamentos: \"Subconjunto do eixo de extensão de alcance\", Manual de Serviço Linha 6000, p. 231 e p. 235-237. A ordem das peças segue o desenho do catálogo.",
  steps:[
    {t:"Engrenagem de gama baixa", d:"Monte a engrenagem acionadora de gama baixa 24T (3) nas estrias traseiras do eixo de acionamento dos grupos (6) e encoste o distanciador (4).", refs:["6","3","4"]},
    {t:"Rolamento traseiro", d:"Prense o cone do rolamento cônico (1) na ponta traseira do eixo. O mancal cônico traseiro fica no compartimento traseiro (p. 235).", refs:["1"]},
    {t:"Engrenagem da 3ª", d:"Monte a engrenagem de acionamento da 3ª marcha z=38 (2) nas estrias dianteiras, encostada no colar do eixo.", refs:["2"]},
    {t:"Rolamento dianteiro", d:"Rolamento cônico (7) na frente do eixo; ele fica na caixa de marchas. As pistas externas devem ser montadas no mesmo cone: são mancais de uso especial, não intercambiáveis (p. 235 e 237).", refs:["7"]},
    {t:"Medir o espaçador", d:"Coloque um calibrador de folga de <em>1,50 mm</em> entre o cubo e o anel sincronizador da 5ª e meça a folga B; meça A no rolamento com o espaçador estriado. Espaçador graduado = <em>B - A + 22,6 mm</em>, escolhido <em>0,2 mm menor</em> que o da fórmula (p. 236-237).", refs:["8"]},
    {t:"Espaçador graduado", d:"Monte o espaçador calibrado (8), disponível de <em>3,0 mm</em> a <em>6,0 mm</em> em passos de 0,2 mm (p. 231). Use na montagem final as mesmas peças usadas na medição.", refs:["8"]},
    {t:"Espaçador estriado", d:"Por último, o espaçador estriado da 5ª engrenagem (5) na ponta dianteira.", refs:["5"]}],
  build(P){
    const latheX = (pts, m, seg) => { const o = lathe(pts, m, seg); o.rotation.z = -Math.PI/2; return wrap(o); };
    const gearX = (root, tip, n, hole, w, m) => { const g = mesh(extX(gearShape(root, tip, n, hole), w, .03), m); g.position.x = -w/2; return g; };
    /* rolamento de rolos cônicos, eixo X, cone menor para +X quando dir=1 */
    const trb = (ri, ro, w, dir) => { const o = new THREE.Group(), st = M.steel(), h = w/2, d = ro-ri;
      const cup = lathe([[ri+d*.62,-h],[ro,-h],[ro,h],[ri+d*.78,h],[ri+d*.62,-h]], st);
      const cone = lathe([[ri,-h],[ri+d*.28,-h],[ri+d*.42,h*.8],[ri+d*.42,h],[ri,h],[ri,-h]], st);
      const rol = lathe([[ri+d*.3,-h*.85],[ri+d*.66,-h*.85],[ri+d*.8,h*.85],[ri+d*.44,h*.85],[ri+d*.3,-h*.85]], M.dark(), 28);
      [cup, cone, rol].forEach(x=>o.add(x)); o.rotation.z = dir>0 ? Math.PI/2 : -Math.PI/2; return wrap(o); };
    /* eixo de acionamento dos grupos 13T */
    { const o = new THREE.Group(), st = M.steel();
      o.add(latheX([[0,-17],[2.62,-17],[2.62,-7.5],[3.5,-7.5],[3.5,-6],[2.4,-6],[2.4,.5],[2.6,.5],[2.6,4.5],[3.6,4.5],[3.6,5.5],[2.35,5.5],[2.35,12],[2.38,12],[2.38,19],[1.0,19],[1.0,15],[0,15]], st));
      const sp1 = gearX(2.5, 2.7, 28, 0, 9.4, st); sp1.position.x = -16.9; o.add(wrap(sp1));
      const sp2 = gearX(2.3, 2.52, 24, 0, 6.4, st); sp2.position.x = 5.6; o.add(wrap(sp2));
      const pin = gearX(2.4, 3.35, 13, 0, 5, st); pin.position.x = -4.5; o.add(wrap(pin));
      P("6", o, [0,0,0], [0,0,0]); }
    /* engrenagem 3ª z=38 (estrias dianteiras) */
    { const o = new THREE.Group(), st = M.steel();
      o.add(gearX(6.35, 6.85, 38, 2.7, 2.8, st)); o.add(annX(4.6, 2.7, 3.6, st, -1.8));
      o.add(wrap(mesh(extX(gearShape(2.55, 2.72, 28), 3.6), M.dark()))); o.children[2].position.x = -1.8;
      P("2", o, [-9.4,0,0], [-9,0,0]); }
    /* engrenagem de gama baixa 24T (estrias traseiras) */
    { const o = new THREE.Group(), st = M.steel();
      o.add(gearX(4.15, 4.7, 24, 2.52, 4.2, st)); o.add(annX(3.7, 2.52, 1.4, st, 2.1));
      P("3", o, [8.6,0,0], [10,0,0]); }
    /* distanciador (bucha lisa) */
    P("4", annX(3.4, 2.4, 2.7, M.steel(), -1.35), [13.2,0,0], [16,0,0]);
    /* rolamentos */
    P("1", trb(2.38, 4.445, 2.06, 1), [17.6,0,0], [22,0,0]);
    P("7", trb(2.75, 5.0, 2.28, -1), [-12.9,0,0], [-17,0,0]);
    /* espaçador calibrado e espaçador estriado */
    P("8", annX(3.9, 2.75, .45, M.zinc(), -.22), [-14.3,0,0], [-21,0,0]);
    { const o = new THREE.Group(); o.add(annX(3.6, 2.85, 2.2, M.steel(), -1.1));
      const sp = mesh(extX(gearShape(2.65, 2.86, 28), 2.2), M.dark()); sp.position.x = -1.1; o.add(sp);
      P("5", o, [-15.75,0,0], [-26,0,0]); }
  }});
