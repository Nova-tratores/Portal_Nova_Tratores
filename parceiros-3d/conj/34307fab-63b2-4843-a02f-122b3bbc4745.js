/* Árvore Principal — 6075 P1 (6075G43) */
REG({ id:"34307fab-63b2-4843-a02f-122b3bbc4745", modelo:"P1",
  onde:"Dentro da caixa de marchas: é o eixo de marchas, ao comprido do trator, com as engrenagens da 1ª à 4ª e o sincronizador da 4ª/5ª.",
  cam:[-.7,.5,1.2],
  fonte:"Desenho 6075G43 do catálogo P1. Lista, observações e seleção do espaçador graduado: Manual de Serviço Linha 6000, p. 209-211 (folga 0,10 a 0,30 mm; espaçadores 2,6 / 2,8 / 3,0 / 3,2 mm; veda-rosca e crimpagem da porca; sem graxa). Sincronizador e grampo em C: p. 206-207. Sem torques no texto (tabela da p. 175 sem valores). Diâmetros das engrenagens estimados pelo número de dentes (módulo ~3 mm). Os quatro espaçadores calibrados são alternativos: só um vai montado.",
  alias:{"A9":["A22","A24","A23","A28","A26","A21","A25"]},
  numDesenho:{"A2":"1","A4":"2","A1":"3","A27":"4","A5":"5","A6":"6","A8":"7","A7":"8","A3":"9","A9":"10","A10":"11","A16":"12","A11":"13","A15":"14","A12":"15","A14":"16","A17":"17","A18":"18","A13":"19","A19":"20","A20":"21","A22":"22","A24":"23","A23":"24","A28":"25","A26":"26","A21":"27","A25":"28"},
  steps:[
    {t:"Engrenagens no eixo", d:"No eixo da 1ª (A12): engrenagem da 2ª (A15), da 3ª (A11) e da 4ª (A10) com a bucha (A16). A engrenagem da 4ª deve girar livre na bucha.", refs:["A12","A15","A11","A10","A16"]},
    {t:"Sincronizador 4ª/5ª", d:"Anel de encosto (A25), anéis sincronizadores (A24), cubo (A26) com chavetas (A21) e molas (A28), luva (A23) e anel do corpo da 5ª (A22). O grampo em C deve segurar os três apoios (p. 206).", refs:["A25","A24","A26","A21","A28","A23","A22","A9"]},
    {t:"Espaçador calibrado", d:"Monte com o espaçador atual e meça a folga até o cubo: <em>0,10 a 0,30 mm</em>. Folga maior, espaçador mais grosso; menor, mais fino. Opções: 2,6 (A6), 2,8 (A8), 3,0 (A7), 3,2 mm (A3) (p. 210-211).", refs:["A6","A8","A7","A3"]},
    {t:"Ponta dianteira", d:"Anel trava (A5), espaçador 30x40x3 (A27), rolamento de agulhas (A1), espaçador (A4) e anel em V (A2). O rolamento de agulhas deve girar livre.", refs:["A5","A27","A1","A4","A2"]},
    {t:"Rolamento traseiro", d:"Rolamento 45x100x25 (A14) na caixa com anel trava interno (A17) bem assentado na ranhura e espaçador (A18).", refs:["A14","A17","A18"]},
    {t:"Engrenagem de acionamento", d:"Engrenagem z=31 (A13), espaçador (A19) e porca (A20) com veda-rosca, crimpada. Folga axial do eixo na caixa: <em>0,1 a 0,3 mm</em>. Não use graxa na montagem.", refs:["A13","A19","A20"]}],
  build(P){
    const st = () => M.steel(), sync = M.brass();
    const gear = (z, w, hole) => { const rt = (z+2)*.15, rr = (z-2.5)*.15; const g = mesh(extX(gearShape(rr, rt, z, hole), w, .06), st()); g.position.x = -w/2; return wrap(g); };
    const ring = (ro, ri, t, m) => { const o = annX(ro, ri, t, m || st(), -t/2); return wrap(o); };
    /* eixo com a engrenagem da 1ª */
    { const o = new THREE.Group(), m = st();
      o.add(cylX(1.5, 10, m, -17)); o.add(cylX(1.75, 2, m, -11));
      const sp = mesh(extX(gearShape(2.05, 2.3, 24), 20, .03), m); sp.position.x = -10; o.add(sp);
      const g1 = mesh(extX(gearShape(2.65, 3.3, 20), 3.4, .06), m); g1.position.x = 10; o.add(g1);
      o.add(cylX(2.25, 3, m, 15)); const s2 = mesh(extX(gearShape(1.8, 2.05, 22), 7), m); s2.position.x = 16.5; o.add(s2);
      o.add(cylX(1.5, 1.5, m, 24.2));
      P("A12", o, [0,0,0], [0,0,0]); }
    /* ponta dianteira */
    P("A2", torus(1.5, .12, M.dark(), "x"), [-21.6,0,0], [-44,0,0]);
    P("A4", ring(2, 1.5, 1.37), [-20.4,0,0], [-40,0,0]);
    P("A1", wrap(annX(2, 1.5, 3, M.color(0x8a8f92,.7,.4), -1.5), ...[0,1,2,3,4,5,6,7,8,9,10,11].map(k=>{ const a = k/12*Math.PI*2; return cylX(.22, 2.6, st(), 0, Math.cos(a)*1.75, Math.sin(a)*1.75); })), [-18,0,0], [-36,0,0]);
    P("A27", ring(2, 1.5, .3), [-16.3,0,0], [-32,0,0]);
    P("A5", torus(1.75, .13, M.dark(), "x"), [-12.2,0,0], [-29,0,0]);
    [["A6",.26,-26],["A8",.28,-24],["A7",.3,-22],["A3",.32,-20]].forEach(([r,t,ex])=>P(r, ring(2.8, 2.05, t, M.zinc()), [-11.3,0,0], [ex,0,0]));
    /* sincronizador 4ª/5ª */
    P("A22", wrap(mesh(extX(gearShape(4.6, 5.0, 36, 2.1), .7, .05), st()), annX(4.4, 2.1, .6, st(), -.6)), [-10.6,0,0], [-14,0,8]);
    P("A24", wrap(lathe([[3.6,0],[4.4,0],[4.4,.25],[4.0,.9],[3.6,.9]], sync, 40)).rotateZ(Math.PI/2), [-9.6,0,0], [-12,0,6]);
    P("A26", wrap(annX(4.3, 2.3, 2.6, st(), -1.3), mesh(extX(gearShape(4.3, 4.6, 36, 3), 2.6), st()).translateX(-1.3)), [-7.6,0,0], [-7.6,0,10]);
    P("A23", wrap(annX(5.6, 4.62, 3, st(), -1.5), annX(5.7, 5.2, .9, M.dark(), -.45)), [-7.6,0,0], [-7.6,8,10]);
    [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2; P("A21", box(2.2, .5, .7, st()), [-7.6,Math.cos(a)*4.3,Math.sin(a)*4.3], [-7.6,Math.cos(a)*12,Math.sin(a)*12+10]); });
    [-8.6,-6.6].forEach((x,i)=>P("A28", torus(3.9, .08, M.zinc(), "x"), [x,0,0], [x+(i?2:-2),0,14]));
    P("A24", wrap(lathe([[3.6,0],[4.4,0],[4.4,.25],[4.0,.9],[3.6,.9]], sync, 40)).rotateZ(-Math.PI/2), [-5.6,0,0], [-3,0,6]);
    P("A25", ring(4.4, 2.3, .4), [-5,0,0], [-1,0,8]);
    /* engrenagens */
    P("A10", wrap(gear(35, 2.4, 2.9), mesh(extX(gearShape(4.3, 4.6, 36, 2.9), .7), st()).translateX(-1.9)), [-3.3,0,0], [-3,0,0]);
    P("A16", ring(2.9, 2.3, 2.6, M.bronze()), [-3.3,0,0], [-3,0,-10]);
    P("A11", gear(31, 2.4, 2.3), [-.3,0,0], [0,0,0]);
    P("A15", gear(26, 2.4, 2.3), [2.6,0,0], [3,0,0]);
    /* traseira */
    P("A14", wrap(annX(5, 4.3, 2.5, st(), -1.25), annX(2.95, 2.25, 2.5, st(), -1.25), annX(4.3, 2.95, .12, M.dark(), 1.05)), [15,0,0], [10,0,0]);
    P("A17", torus(5.05, .17, M.dark(), "x"), [16.5,0,0], [16,0,0]);
    P("A18", ring(2.85, 2.25, 1.2), [17.2,0,0], [20,0,0]);
    P("A13", gear(31, 2.4, 2.05), [19.2,0,0], [24,0,0]);
    P("A19", ring(2.6, 2.05, .5), [20.9,0,0], [28,0,0]);
    P("A20", wrap(hexX(2.9, 1.4, st()), annX(2.4, 1.5, .2, st(), .7)), [22.1,0,0], [32,0,0]);
  }});
