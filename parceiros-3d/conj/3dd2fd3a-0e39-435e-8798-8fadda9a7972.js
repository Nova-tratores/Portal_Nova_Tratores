/* sistema de escape - 6075 P1 */
REG({ id:"3dd2fd3a-0e39-435e-8798-8fadda9a7972", modelo:"P1",
  onde:"Silencioso deitado embaixo do capô, atrás do motor; o cotovelo sai do turbo (lado esquerdo) e o tubo desce pelo lado direito até o escapamento vertical, na frente do posto do operador.",
  cam:[-.6,.35,-1.3],
  fonte:"Torques: Manual de Serviço Linha 6000, p. 82 (abafador UHM: parafusos de suporte do UHM 25 ± 3 Nm, braçadeira do tubo de escape TC 25 ± 3 Nm, braçadeira do tubo de saída para o tubo do escapamento 25 ± 3 Nm, parafuso de tubo de braçadeira 18 ± 3 Nm) e p. 83 (porca de montagem por baixo do capô 25 ± 3 Nm, braçadeira do tubo de escape do UHM para o turbo 20 ± 2 Nm, braçadeira de saída do UHM 20 ± 2 Nm). As duas páginas dão valores diferentes para as braçadeiras: conferir. Porcas e pinos do coletor de escape: p. 79 (25 ± 3 Nm e 13 ± 2 Nm). Sem procedimento passo a passo no manual: ordem do desenho do catálogo. Posição do escapamento vertical pela foto do 6075 (lado direito, atrás do capô). Desenho P1 sem números nas peças.",
  numDesenho:{"A1":"2","A3":"9","A5":"13","A8":"11","A10":"6","A12":"14","A13":"12","A14":"8","A15":"18","A16":"10"},
  steps:[
    {t:"Prisioneiros", d:"Prisioneiros do turbo (A13): <em>13 ± 2 Nm</em> (p. 79). Prisioneiros de fixação do silencioso (A2).", refs:["A13","A2"]},
    {t:"Cotovelo do turbo", d:"Junta nova da saída do turbo (A5) e cotovelo do turbo para o UHM (A16) com as porcas Cleveloc (A8): <em>25 ± 3 Nm</em> (p. 79).", refs:["A5","A16","A8"]},
    {t:"Silencioso", d:"Silencioso (A15) no suporte (A9) com as porcas (A12). Porca de montagem por baixo do capô: <em>25 ± 3 Nm</em> (p. 83).", refs:["A15","A9","A12"]},
    {t:"Juntas e flanges", d:"Juntas do tubo de escape (A1) na entrada e na saída do silencioso, com os parafusos (A4).", refs:["A1","A4"]},
    {t:"Tubo de saída", d:"Tubo de saída (A11) descendo pelo lado direito, preso no suporte com a abraçadeira (A10), parafuso (A6) e porca (A7). Parafuso de tubo de braçadeira: <em>18 ± 3 Nm</em> (p. 82).", refs:["A11","A10","A6","A7"]},
    {t:"Escapamento vertical", d:"Tubo do escapamento com proteção (A3) encaixado no tubo de saída com a abraçadeira (A14). Braçadeiras: <em>25 ± 3 Nm</em> (p. 82) ou <em>20 ± 2 Nm</em> (p. 83), conferir.", refs:["A3","A14"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const steel = M.steel(), exh = M.color(0x5e5a55,.6,.55), blk = M.black(), zinc = M.zinc();
    const flange = (m) => { const s = new THREE.Shape(); s.absellipse(0,0,4.8,3,0,Math.PI*2,false); s.holes.push(circle(0,0,2.6)); s.holes.push(circle(-3.6,0,.4)); s.holes.push(circle(3.6,0,.4)); return s; };
    /* silencioso (A15) */
    { const o = new THREE.Group();
      const sh = new THREE.Shape(); sh.absellipse(0,0,10,7,0,Math.PI*2,false);
      const b = mesh(extZ(sh, 36, 1.2), exh); b.position.z = -18; o.add(b);
      [-16,0,16].forEach(z=>{ const rs = new THREE.Shape(); rs.absellipse(0,0,10.6,7.5,0,Math.PI*2,false); const hp = new THREE.Path(); hp.absellipse(0,0,9.9,6.9,0,Math.PI*2,true); rs.holes.push(hp); const r = mesh(extZ(rs, 1.2, .15), exh); r.position.z = z-.6; o.add(r); });
      o.add(cylY(2.8, 6, exh, 0, -8, 15)); o.add(cylZ(2.8, 6, exh, 2, 0, -21));
      [-12,12].forEach(z=>{ o.add(box(14, 1, 4, steel, 0, -7.6, z)); });
      P("A15", o, [0,0,0], [0,22,0]); }
    /* suporte do silencioso (A9) */
    { const o = new THREE.Group(), m = M.dark();
      [-12,12].forEach(z=>{ o.add(box(16, .8, 5, m, 0, 0, z)); o.add(box(.8, 10, 5, m, 7.6, -5, z)); });
      o.add(box(.8, 4, 30, m, 7.6, -9, 0));
      PA("A9", o, [0,-8.6,0], [0,-4,0]); }
    [[-5,-12],[5,-12],[-5,12],[5,12]].forEach(([x,z])=>{ PA("A2", cylY(.5, 4, steel), [x, -8.2, z], [x, 34, z]); PA("A12", nut(V(0,1,0), .5, .8, zinc), [x, -7, z], [x, 40, z]); });
    /* cotovelo do turbo (A16), junta e prisioneiros */
    const TB = [-6, -29, 18];
    PA("A13", cylY(.4, 4, steel), [TB[0]-3.6, TB[1]+1, TB[2]], [TB[0]-3.6, TB[1]-6, TB[2]+8]);
    PA("A13", cylY(.4, 4, steel), [TB[0]+3.6, TB[1]+1, TB[2]], [TB[0]+3.6, TB[1]-6, TB[2]+8]);
    PA("A5", mesh(extY(flange(), .2), M.gasket()), [TB[0], TB[1]+.2, TB[2]], [TB[0], TB[1]+3, TB[2]+8]);
    { const o = new THREE.Group(); const f = mesh(extY(flange(), 1, .1), exh); o.add(f);
      o.add(tube([[0,0,0],[0,6,0],[1,12,-1],[3,15,-3],[6,16,-3.2],[6,16.5,-3.2]], 2.9, exh, 40));
      const f2 = mesh(extY(flange(), .8, .1), exh); f2.position.set(6, 16.4, -3.2); o.add(f2);
      PA("A16", o, [TB[0], TB[1]+.4, TB[2]], [TB[0], TB[1]+8, TB[2]+14]); }
    [-3.6,3.6].forEach(dx=>PA("A8", nut(V(0,1,0), .4, .8, zinc), [TB[0]+dx, TB[1]+1.8, TB[2]], [TB[0]+dx, TB[1]+20, TB[2]+18]));
    /* juntas e parafusos de flange (entrada e saída do silencioso) */
    PA("A1", mesh(extY(flange(), .2), M.gasket()), [0, -11.2, 14.8], [0, 6, 14.8]);
    [-3.6,3.6].forEach(dx=>PA("A4", bolt(V(0,1,0), .3, 2.2, zinc, .55), [dx, -12.4, 14.8], [dx, -2, 30]));
    { const o = mesh(extZ(flange(), .2), M.gasket()); PA("A1", wrap(o), [2, 0, -24.2], [2, 0, -34]); }
    [-3.6,3.6].forEach(dx=>PA("A4", bolt(V(0,0,1), .3, 2.2, zinc, .55), [2+dx, 0, -25.4], [2+dx, 0, -44]));
    /* tubo de saída (A11) com suporte e abraçadeira */
    { const o = new THREE.Group(); const f = mesh(extZ(flange(), .8, .1), exh); f.position.z = -.8; o.add(f);
      o.add(tube([[0,0,-.4],[0,0,-6],[0,-6,-13],[0,-20,-15],[0,-32,-15],[4,-37,-15],[12,-37,-15],[16,-33,-15],[16,-24,-15]], 2.9, exh, 80));
      PA("A11", o, [2, 0, -24.4], [2, -6, -48]); }
    { const o = new THREE.Group(), m = M.dark(); o.add(box(4, 22, .6, m, 0, -11, 0)); o.add(box(4, .6, 8, m, 0, 0, 3.7)); o.add(box(6, .6, 6, m, 0, -22, 2.7));
      PA("A10", wrap(torus(3.15, .25, steel, "y")), [18, -26, -39.4], [28, -26, -66]);
      PA("A6", bolt(V(0,0,1), .3, 4, zinc, .55), [18, -26, -36], [28, -26, -76]);
      PA("A7", nut(V(0,0,1), .3, .5, zinc), [18, -26, -42.4], [28, -26, -82]); }
    /* escapamento vertical com proteção (A3) e abraçadeira */
    { const o = new THREE.Group();
      o.add(cylY(3.1, 110, blk, 0, 55, 0));
      const g = mesh(new THREE.CylinderGeometry(4.2, 4.2, 70, 32, 1, true), M.color(0x2e3134,.4,.5, THREE.DoubleSide)); g.position.y = 62; o.add(g);
      for(let i=0;i<16;i++){ const r = torus(4.25, .14, blk); r.position.y = 28 + i*4.4; o.add(r); }
      [27, 97].forEach(y=>o.add(cylY(4.4, 1.2, blk, 0, y, 0)));
      const tip = cylY(3.1, 6, blk, 0, 113, 0); tip.geometry = new THREE.CylinderGeometry(3.1, 3.1, 6, 24).translate(0,0,0); o.add(tip);
      const cut = cylY(3.15, .3, M.dark(), 0, 116, 0); cut.rotation.z = .5; o.add(cut);
      o.add(cylY(3.6, 6, blk, 0, 3, 0));
      PA("A3", o, [18, -24, -39.4], [18, 16, -66]); }
    PA("A14", wrap(torus(3.7, .3, zinc, "y"), box(2, 1.4, 1.4, zinc, 0, 0, 4)), [18, -22.5, -39.4], [18, -6, -66]);
  }});
