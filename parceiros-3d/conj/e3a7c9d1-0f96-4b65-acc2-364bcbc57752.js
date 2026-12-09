/* Subconjunto eixo intermediário — 6075 P1 */
REG({ id:"e3a7c9d1-0f96-4b65-acc2-364bcbc57752", modelo:"P1",
  onde:"Dentro da caixa de marchas, embaixo do eixo de marchas: eixo intermediário ao comprido do trator, com as engrenagens acionadas da 1ª à 4ª e o sincronizador da 2ª/3ª.",
  cam:[-.7,.5,1.2],
  fonte:"Desenho do catálogo P1. Lista e ordem do conjunto do eixo intermediário: Manual de Serviço Linha 6000, p. 202; comprimento do eixo 297,81 mm: p. 203; espaçadores graduados 4,0 a 5,0 mm: p. 204-205; sincronizador: p. 206-207; observações (veda-rosca, porca crimpada, sem graxa, flutuação): p. 208. Sem torques no texto. Diâmetros das engrenagens estimados pelo número de dentes (módulo ~3 mm). Os seis espaçadores calibrados são alternativos: só um vai montado. A peça A2 (acoplamento z=26) e o espaçador A6 sem número claro no desenho: posição suposta.",
  numDesenho:{"A3":"1","A18":"3","A5":"4","A9":"5","A12":"6","A19":"7","A16":"9","A7":"10","A15":"12","A17":"13","A1":"14","A23":"21","A24":"22","A22":"23","A26":"24","A25":"25","A20":"26","A21":"27"},
  steps:[
    {t:"Rolamento dianteiro", d:"No eixo acionado da 5ª (A24), monte o rolamento de rolos cilíndricos (A23).", refs:["A24","A23"]},
    {t:"Espaçador calibrado", d:"Escolha o espaçador graduado que deixa a flutuação máxima de <em>0,2 mm</em> entre as engrenagens e buchas. Tamanhos: 4,0 (A14), 4,2 (A4), 4,4 (A8), 4,6 (A11), 4,8 (A13) e 5,0 mm (A10). Use um eixo falso para medir (p. 204-205 e 208).", refs:["A14","A4","A8","A11","A13","A10"]},
    {t:"4ª e 3ª", d:"Espaçador da 4ª (A1), engrenagem da 4ª z=26 (A17) e engrenagem da 3ª z=29 (A15).", refs:["A1","A17","A15"]},
    {t:"Sincronizador 2ª/3ª", d:"Bucha (A7), anel do corpo (A26), anel de sincronização (A22), cubo (A20) com os apoios (A21) e luva (A25). O grampo em C tem que segurar os três apoios (p. 206).", refs:["A7","A26","A22","A20","A21","A25"]},
    {t:"2ª e 1ª", d:"Engrenagem da 2ª z=35 (A16), espaçador (A6), cubo da 1ª (A19), bucha da 1ª (A9) e engrenagem da 1ª z=39 (A12). As engrenagens têm que girar livres nas buchas.", refs:["A16","A6","A19","A9","A12"]},
    {t:"Rolamento traseiro", d:"Rolamento 40x90x23 (A5) e anel trava interno 90 (A18) bem assentado na ranhura.", refs:["A5","A18"]},
    {t:"Porca", d:"Acoplamento z=26 (A2) e porca (A3) com veda-rosca, crimpada. Não use graxa na montagem. Flutuação do eixo na caixa: <em>0,1 a 0,3 mm</em> (p. 208).", refs:["A2","A3"]}],
  build(P){
    const st = () => M.steel();
    const gear = (z, w, hole) => { const rt = (z+2)*.15, rr = (z-2.5)*.15; const g = mesh(extX(gearShape(rr, rt, z, hole), w, .06), st()); g.position.x = -w/2; return wrap(g); };
    const ring = (ro, ri, t, m) => wrap(annX(ro, ri, t, m || st(), -t/2));
    const bearing = (ro, ri, w, roller) => { const o = new THREE.Group(), m = st();
      o.add(annX(ro, ro-.6, w, m, -w/2)); o.add(annX(ri+.55, ri, w, m, -w/2));
      o.add(annX(ro-.6, ri+.55, .1, M.dark(), w/2-.15)); o.add(annX(ro-.6, ri+.55, .1, M.dark(), -w/2+.05));
      const n = 14, rm = (ro+ri)/2; for(let i=0;i<n;i++){ const a = i/n*Math.PI*2;
        o.add(roller ? cylX(.42, w*.75, M.dark(), 0, Math.cos(a)*rm, Math.sin(a)*rm) : sphere(.5, M.dark(), 0, Math.cos(a)*rm, Math.sin(a)*rm)); }
      return o; };
    /* eixo acionado da 5ª (22): engrenagem z=21 na frente, estrias no meio */
    { const o = new THREE.Group(), m = st();
      const g5 = mesh(extX(gearShape((21-2.5)*.15, 23*.15, 21), 2.2, .06), m); g5.position.x = -15; o.add(g5);
      o.add(cylX(2.75, 2.6, m, -11.5));
      const sp = mesh(extX(gearShape(2.05, 2.3, 26), 22.4, .03), m); sp.position.x = -10.2; o.add(sp);
      o.add(cylX(1.75, 2.6, m, 13.5));
      P("A24", o, [0,0,0], [0,0,0]); }
    P("A23", bearing(5, 2.75, 2.1, true), [-11.5,0,0], [-26,0,0]);
    [["A14",.40,-36],["A4",.42,-34],["A8",.44,-32],["A11",.46,-30],["A13",.48,-28],["A10",.50,-38]].forEach(([r,t,ex])=>
      P(r, ring(3.0, 2.3, t, M.zinc()), [-10.1,0,0], [ex,0,-9]));
    P("A1", wrap(annX(3.0, 2.3, 2.6, st(), -1.3), annX(3.3, 2.3, .4, st(), 0.9)), [-8.5,0,0], [-20,0,0]);
    P("A17", gear(26, 2.4, 2.3), [-6,0,0], [-14,0,0]);
    P("A15", wrap(gear(29, 2.3, 2.6), mesh(extX(gearShape(3.6, 3.85, 32, 2.6), .6), st()).translateX(1.15)), [-3.2,0,0], [-8,0,0]);
    P("A7", ring(2.6, 2.3, 7.7, M.bronze()), [-.75,0,0], [-.75,0,-12]);
    /* sincronizador 2ª/3ª */
    P("A26", wrap(mesh(extX(gearShape(3.6, 3.9, 32, 2.65), .5, .03), st())).translateX(-.25), [-1.75,0,0], [-4,0,8]);
    P("A22", wrap(lathe([[3.4,0],[4.1,0],[4.1,.25],[3.75,.8],[3.4,.8]], M.brass(), 40)).rotateZ(-Math.PI/2), [.6,0,0], [3,0,7]);
    P("A20", wrap(annX(3.9, 2.6, 2.0, st(), -1), mesh(extX(gearShape(3.9, 4.15, 32), 2.0), st()).translateX(-1)), [-.6,0,0], [-.6,0,10]);
    [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+.5; P("A21", rbox(1.8, .5, .7, .12, st()), [-.6,Math.cos(a)*4.0,Math.sin(a)*4.0], [-.6,Math.cos(a)*11,Math.sin(a)*11+10]); });
    P("A25", wrap(annX(4.6, 4.17, 2.4, st(), -1.2), annX(4.7, 4.3, .9, M.dark(), -.45)), [-.6,0,0], [-.6,9,10]);
    P("A16", wrap(gear(35, 2.4, 2.6), mesh(extX(gearShape(3.6, 3.85, 32, 2.6), .5), st()).translateX(-1.7)), [1.8,0,0], [5,0,0]);
    P("A6", ring(3.2, 2.3, .4), [3.3,0,0], [9,0,0]);
    P("A19", wrap(mesh(extX(gearShape(3.7, 4.0, 30, 2.3), 1.4, .04), st()).translateX(-.7)), [4.2,0,0], [12,0,0]);
    P("A9", ring(2.6, 2.3, 3.6, M.bronze()), [6.4,0,0], [16,0,-10]);
    P("A12", gear(39, 2.6, 2.6), [6.4,0,0], [17,0,0]);
    P("A5", bearing(4.5, 2.0, 2.3, false), [9.35,0,0], [24,0,0]);
    P("A18", torus(4.6, .2, M.dark(), "x"), [10.7,0,0], [28,0,0]);
    P("A2", wrap(mesh(extX(gearShape(3.7, 4.0, 26, 1.8), 1.4, .04), st()).translateX(-.7)), [12.2,0,0], [32,0,0]);
    P("A3", wrap(hexX(2.9, 1.2, st()), annX(2.3, 1.75, .2, st(), .6)), [14.2,0,0], [36,0,0]);
  }});
