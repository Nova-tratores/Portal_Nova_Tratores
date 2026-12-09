/* Bomba Injetora Bicos e Tubulação — 6075 P1 (6075G15). Figura sem peças cadastradas no Portal: tudo sob a ref 1 */
REG({ id:"eeb2687f-b02b-48dc-b3ae-0672093492b6", modelo:"P1",
  onde:"Lado direito do motor: bomba injetora em linha tocada pela engrenagem da distribuição, filtro de combustível ao lado e bicos no alto do cabeçote.",
  cam:[-.8,.6,-1.2],
  fonte:"Desenho 6075G15 do catálogo P1 (a figura não tem peças com código no Portal; o conjunto inteiro está sob a ref 1). Torques: Manual de Serviço Linha 6000, p. 80 (pinos de montagem da bomba 13 ± 2 Nm, porca de montagem 25 ± 3 Nm, porca da engrenagem 92,5 ± 2,5 Nm, suporte do filtro 49,5 ± 0,5 Nm), p. 81 (filtro 49,5 ± 0,5; banjos da bomba 25 ± 3; banjos do filtro 30 ± 3; conexões do tubo de alta pressão 20 ± 2) e p. 79 (porcas de retenção do bico 25 ± 3; banjo do tubo de retorno do bico 6 ± 1). Sincronismo da bomba: p. 45. A tabela da p. 80-81 está desalinhada no texto: conferir os valores.",
  steps:[
    {t:"Filtro de combustível", d:"Cabeçote do filtro no suporte e elemento rosqueado por baixo, com o sensor de água. Suporte do filtro: <em>49,5 ± 0,5 Nm</em>.", refs:["1"]},
    {t:"Bomba injetora", d:"Posicione a bomba na tampa da distribuição respeitando o ponto (p. 45). Pinos: <em>13 ± 2 Nm</em>; porca de montagem: <em>25 ± 3 Nm</em>.", refs:["1"]},
    {t:"Engrenagem", d:"Engrenagem da bomba no eixo, marcas alinhadas. Porca da engrenagem: <em>92,5 ± 2,5 Nm</em>.", refs:["1"]},
    {t:"Linhas de baixa pressão", d:"Tubos de alimentação e retorno com parafusos banjo e arruelas novas. Banjos da bomba: <em>25 ± 3 Nm</em>; banjos do filtro: <em>30 ± 3 Nm</em>.", refs:["1"]},
    {t:"Bicos injetores", d:"Bicos no cabeçote com as presilhas. Porcas de retenção do bico: <em>25 ± 3 Nm</em>.", refs:["1"]},
    {t:"Tubos de alta pressão", d:"Tubos da bomba aos bicos com as presilhas anti-vibração. Conexões: <em>20 ± 2 Nm</em>. Por fim, a galeria de retorno dos bicos (banjo <em>6 ± 1 Nm</em>) e sangria do sistema.", refs:["1"]}],
  build(P){
    const cast = M.alu(), steel = M.steel(), zinc = M.zinc(), blk = M.black();
    const PX = [-6,-2,2,6], IX = [-16.5,-5.5,5.5,16.5], IY = 38, IZ = 16;
    /* bomba injetora em linha */
    { const o = new THREE.Group();
      const b = rbox(20, 12, 9, 1.5, cast); b.position.set(0, 2, 0); o.add(b);
      const g = rbox(10, 15, 10, 2, cast); g.position.set(14, 3, 0); o.add(g);
      o.add(box(26, 1.2, 12, cast, 2, -3.6, 0));
      o.add(cylX(6.5, 1.6, cast, -10.8, 0, 0)); o.add(cylX(1.6, 4, steel, -13, 0, 0));
      PX.forEach(x=>{ o.add(hexY(1.1, 2, steel, 0, 0, 0).translateX(x).translateY(9)); o.add(cylY(.7, 2.5, steel, x, 10.6, 0)); });
      o.add(cylZ(.6, 6, steel, 16, 8, -4)); o.add(box(3, 1, 1, blk, 16, 8.5, -7));
      o.add(cylZ(2, 4, cast, 2, -1, -6)); o.add(cylY(1.4, 3, M.brass(), 6, 0, -6));
      P("1", o, [0,0,0], [0,0,-10]); }
    /* engrenagem da bomba */
    { const g = mesh(extX(gearShape(11.2, 12, 64, 1.6), 2.2), steel); const o = wrap(g);
      [0,1,2,3].forEach(k=>{ const a = k*Math.PI/2+Math.PI/4; o.add(cylX(2.6, 2.3, M.dark(), 1.1, Math.cos(a)*6.5, Math.sin(a)*6.5)); });
      o.add(hexX(1.9, 1.4, zinc).translateX(-.7));
      P("1", o, [-14.6,0,0], [-30,0,0]); }
    /* bicos injetores */
    IX.forEach(x=>{ const o = new THREE.Group();
      o.add(cylY(1.1, 10, steel, 0, 0, 0)); o.add(cylY(.6, 2, steel, 0, -6, 0)); o.add(hexY(1.3, 1.5, steel).translateY(3));
      o.add(cylZ(.45, 3, steel, 0, 4, -1.5));
      P("1", o, [x,IY,IZ], [0,14,6]);
      P("1", wrap(box(3.4, .5, 1.6, M.dark(), 0, 0, 0), bolt(V(0,-1,0), .4, 2, zinc, .7).translateX(1.3)), [x+1.6,IY+2,IZ], [0,18,6]); });
    /* tubos de alta pressão */
    PX.forEach((px,i)=>{ const ix = IX[i];
      P("1", tube([[px,11.8,0],[px,15,0],[px+(ix-px)*.3,20,-1],[ix,26,2],[ix,33,6],[ix,IY+4,IZ-4],[ix,IY+4,IZ-3]], .35, steel, 60), [0,0,0], [0,8,-4]); });
    P("1", wrap(box(6, 1.2, 1, blk, 0, 0, 0), bolt(V(0,0,1), .3, 1.4, zinc, .55)), [-3,23,0.5], [0,10,-8]);
    P("1", wrap(box(6, 1.2, 1, blk, 0, 0, 0), bolt(V(0,0,1), .3, 1.4, zinc, .55)), [8,26,2.5], [0,10,-8]);
    /* galeria de retorno dos bicos */
    P("1", tube([[-22,IY+5,IZ-1.5],...IX.map(x=>[x,IY+4.2,IZ-1.5]),[20,IY+5,IZ-2],[22,IY,IZ-6],[20,20,-2],[16,10,-4]], .3, M.color(0x353a3d,.4,.5), 120), [0,0,0], [0,22,4]);
    /* filtro de combustível */
    const FX = 6, FY = -2, FZ = -18;
    { const o = new THREE.Group();
      o.add(cylY(5, 3, cast, 0, 0, 0)); o.add(box(8, 2, 6, cast, 0, 1, -4)); o.add(cylY(1.5, 2, blk, 0, 2.5, 0));
      [-3.5, 3.5].forEach(x=>o.add(cylZ(.9, 3, cast, x, 0, 4.5)));
      P("1", o, [FX,FY,FZ], [8,-6,-14]); }
    P("1", wrap(cylY(4.8, 18, M.color(0xd8d8d2,.3,.5), 0, 0, 0), annY(4.9, 2, .6, steel, 0, 8.4, 0), cylY(1.5, 1.5, blk, 0, -9.6, 0)), [FX,FY-10.6,FZ], [8,-22,-14]);
    P("1", wrap(box(2.2, 1.6, 2.2, M.orange(), 0, 0, 0), cylY(.5, 2, blk, 0, -1.6, 0)), [FX,FY-21.2,FZ], [8,-34,-14]);
    P("1", wrap(box(.5, 9, 6, steel, 0, 0, 0), box(5, .5, 6, steel, 2.5, 4.5, 0)), [FX-6,FY,FZ-3], [-2,-6,-20]);
    /* tubos de baixa pressão */
    P("1", tube([[FX+3.5,FY,FZ+4.5],[FX+5,FY+3,FZ+6],[4,4,-8],[2,-1,-8]], .4, steel, 30), [0,0,0], [6,-4,-10]);
    P("1", tube([[FX-3.5,FY,FZ+4.5],[FX-6,FY-2,FZ+6],[-12,-10,-14],[-20,-12,-20],[-26,-20,-24]], .45, M.hose(), 40), [0,0,0], [-6,-8,-14]);
    P("1", tube([[16,8,-6],[22,6,-10],[28,-2,-14],[32,-14,-16]], .45, M.hose(), 30), [0,0,0], [10,-8,-10]);
    [[FX+3.5,FY,FZ+5.6],[FX-3.5,FY,FZ+5.6],[2,-1,-6.5]].forEach(p=>P("1", bolt(V(0,0,-1), .5, 2, zinc, .9), p, [0,-4,-12]));
  }});
