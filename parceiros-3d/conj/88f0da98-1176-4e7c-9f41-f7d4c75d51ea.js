/* sistema EGR - 6075 P1 */
REG({ id:"88f0da98-1176-4e7c-9f41-f7d4c75d51ea", modelo:"P1",
  onde:"Lado esquerdo do motor, ao lado do cabeçote: o resfriador do EGR fica deitado junto ao coletor de escape; o tubo de saída cruza a frente do cabeçote até a válvula EGR, no venturi da admissão.",
  cam:[-1,.6,1.2],
  fonte:"Sistema EGR: Manual de Serviço Linha 6000, p. 143-148 (descrição, componentes, remoção e sequência de montagem e de aperto, p. 148). O manual não traz valores de torque para o EGR; porcas do coletor de escape 25 ± 3 Nm na p. 79 (conferir). Água: o resfriador recebe da saída do resfriador de óleo e devolve no lado de sucção da bomba d'água (p. 145). Desenho P1 sem números nas peças; posições pela forma e pelo nome.",
  numDesenho:{"A1":"1","A2":"3","A3":"4","A4":"10","A5":"7","A6":"19","A8":"2","A9":"11","A10":"13","A13":"12","A14":"9","A15":"15","A16":"18","A18":"6","A19":"14","A20":"8"},
  steps:[
    {t:"Suporte do resfriador", d:"Suporte (A3) no motor com o parafuso (A11), apertando só com a mão (p. 148).", refs:["A3","A11"]},
    {t:"Resfriador", d:"Resfriador (A5) na braçadeira do suporte, preso pelo parafuso (A7) (p. 148).", refs:["A5","A7"]},
    {t:"Válvula EGR", d:"Válvula EGR (A19) no venturi com a junta (A12) e parafusos (A15), parafusos soltos (p. 148).", refs:["A19","A12","A15"]},
    {t:"Tubo de saída", d:"Tubo de saída (A16): uma ponta na válvula com a junta (A10), a outra no resfriador com junta metálica (A18) e parafusos Allen (A2), soltos (p. 148).", refs:["A16","A10","A18","A2"]},
    {t:"Tubo de entrada", d:"Tubo de entrada do EGR (A8): no resfriador com junta e parafusos Allen; no coletor de escape com junta e porcas autotravantes (A1) (p. 148).", refs:["A8","A1"]},
    {t:"Água do resfriador", d:"Tubo de saída de água (A14) do resfriador à bomba d'água pelo adaptador (A4) com arruela de vedação (A17). Tubo de entrada de água (A6) e tubo (A13) com as braçadeiras de mola (A20, A9) (p. 148).", refs:["A14","A4","A17","A6","A13","A20","A9"]},
    {t:"Sequência de aperto", d:"1) cotovelo do venturi no coletor; 2) Allen do resfriador nos tubos de entrada e saída; 3) Allen da válvula com o venturi e o tubo de saída; 4) tubo de entrada no coletor de escape; 5) ajuste o venturi e aperte; 6) braçadeira do suporte (p. 148).", refs:["A2","A15","A1","A7"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const ss = M.color(0xb8bcbe,.75,.3), steel = M.steel(), zinc = M.zinc(), cast = M.cast();
    const fl3 = () => { const s = new THREE.Shape(); s.absarc(0,0,3.6,0,Math.PI*2,false); s.holes.push(circle(0,0,1.6)); s.holes.push(circle(0,2.6,.45)); s.holes.push(circle(0,-2.6,.45)); return s; };
    const clampS = (r, axis) => { const g = new THREE.Group(); g.add(torus(r, .1, zinc, axis)); g.add(box(.6, .9, .6, zinc, 0, r+.4, 0)); return g; };
    /* resfriador (A5) */
    { const o = new THREE.Group();
      o.add(cylX(4.4, 30, ss)); [-15.6, 15.6].forEach(x=>o.add(cylX(4.8, 1.4, ss, x)));
      [-1,1].forEach(s=>{ o.add(cylX(4.4, 3, ss, s*17.6, 0, 0, 2)); o.add(cylX(2, 2, ss, s*19.8)); const f = mesh(extX(fl3(), .8, .05), ss); f.position.x = s>0 ? 20.4 : -21.2; o.add(f); });
      o.add(cylY(1, 4, ss, -12, 5.5, 0)); o.add(cylY(1, 4, ss, 12, 5.5, 0));
      PA("A5", o, [0,0,0], [0,-14,10]); }
    /* suporte (A3) com abraçadeira, parafusos */
    { const o = new THREE.Group(), m = M.dark();
      const band = mesh(new THREE.CylinderGeometry(4.6, 4.6, 4, 32, 1, true, 0, Math.PI*1.7).rotateZ(-Math.PI/2), m); band.rotation.x = Math.PI*.15; o.add(band);
      o.add(box(4, 10, .5, m, 0, -9, -4.4)); o.add(box(4, .5, 6, m, 0, -14, -1.6));
      PA("A3", o, [0,0,0], [0,-30,10]); }
    PA("A11", bolt(V(0,1,0), .4, 3.5, zinc, .75), [0, -14.4, -1.6], [0, -40, 8]);
    PA("A7", bolt(V(0,0,-1), .4, 2, zinc, .75), [0, -4.8, 2.4], [0, -24, 22]);
    /* juntas metálicas dos flanges */
    [-21.4, 21.4].forEach(x=>PA("A18", mesh(extX(fl3(), .15), M.color(0xa8acae,.8,.3)), [x>0 ? 21.2 : -21.4, 0, 0], [x>0 ? 27 : -27, -6, 4]));
    /* tubo de entrada (A8): coletor de escape -> traseira do resfriador */
    { const o = new THREE.Group();
      o.add(tube([[0,0,0],[0,0,-3],[2,1,-6],[8,1,-7],[22,1,-7],[27,0,-7],[28,-4,-7],[27,-9,-7],[23.4,-9,-7]], 1.5, ss, 90));
      const f1 = mesh(extZ(fl3(), .8, .05), ss); f1.position.z = -.8; o.add(f1);
      const f2 = mesh(extX(fl3(), .8, .05), ss); f2.position.set(23.4, -9, -7); f2.rotation.y = Math.PI; o.add(f2);
      PA("A8", o, [-2, 9, 7], [-2, 22, 18]); }
    PA("A18", mesh(extZ(fl3(), .15), M.color(0xa8acae,.8,.3)), [-2, 9, 7.1], [-2, 22, 24]);
    [2.6,-2.6].forEach(dy=>PA("A1", nut(V(0,0,1), .4, .8, zinc), [-2, 9+dy, 7.8], [-2, 22+dy, 30]));
    [2.6,-2.6].forEach(dy=>{ PA("A2", bolt(V(-1,0,0), .4, 2.4, zinc, .65), [22.6, dy, 0], [36, dy, 0]); PA("A2", bolt(V(1,0,0), .4, 2.4, zinc, .65), [-22.6, dy, 0], [-36, dy, 0]); });
    /* tubo de saída (A16): frente do resfriador -> válvula EGR */
    const VP = [-34, 7, -30];
    { const o = new THREE.Group();
      o.add(tube([[0,0,0],[-4,0,0],[-8,1,-2],[-10,3,-10],[-11,6,-22],[-12,7,-28],[-12,7,-30]], 1.5, ss, 80));
      const f = mesh(extX(fl3(), .8, .05), ss); f.position.x = -.8; o.add(f);
      const f2 = mesh(extZ(rrect(6, 6, 1.4), .8, .05), ss); f2.position.set(-12, 7, -30.8); o.add(f2);
      PA("A16", o, [-22.4, 0, 0], [-30, -4, -6]); }
    { const s = rrect(6, 6, 1.4); s.holes.push(circle(0,0,1.6)); [[2.2,2.2],[-2.2,-2.2]].forEach(([a,b])=>s.holes.push(circle(a,b,.4)));
      PA("A10", mesh(extZ(s, .2), M.gasket()), [VP[0], VP[1], VP[2]-1], [VP[0]-4, VP[1], VP[2]+4]); }
    /* válvula EGR (A19), junta 63 mm, parafusos */
    { const o = new THREE.Group();
      const body = rbox(8, 7, 7, 1.4, cast); body.position.set(0, 0, -5); o.add(body);
      o.add(cylY(3.4, 4, cast, 0, -5, -5));
      const act = rbox(9, 6, 8, 1.2, M.plastic()); act.position.set(0, 6, -5); o.add(act);
      for(let k=0;k<5;k++) o.add(box(8.6, .4, 7.2, M.plastic(), 0, 9.4 + k*.0, -5).translateY(0));
      for(let k=0;k<6;k++) o.add(box(.3, 1.2, 7.4, M.dark(), -3.6 + k*1.45, 9.6, -5));
      o.add(box(2.4, 2, 1.6, M.plastic(), 4.6, 6, -1.4));
      PA("A19", o, VP, [VP[0]-4, VP[1]+16, VP[2]-8]); }
    PA("A12", torus(3.2, .2, M.color(0xa8acae,.8,.3)), [VP[0], VP[1]-7.3, VP[2]-5], [VP[0]-4, VP[1]-16, VP[2]-8]);
    [[2.6,0],[-2.6,0]].forEach(([dx])=>PA("A15", bolt(V(0,-1,0), .4, 6, zinc, .65), [VP[0]+dx, VP[1]+3.4, VP[2]-8], [VP[0]-4+dx, VP[1]+34, VP[2]-10]));
    /* água: tubo do resfriador para a bomba (A14), adaptador (A4), arruela (A17) */
    { const o = new THREE.Group(); o.add(tube([[0,0,0],[0,3,0],[-4,5,-2],[-14,3,-6],[-24,-4,-10],[-30,-10,-12],[-34,-12,-12]], .9, steel, 70));
      PA("A14", o, [-12, 7.4, 0], [-18, 16, 14]); }
    PA("A20", clampS(1.2, "y"), [-12, 7.2, 0], [-16, 14, 20]);
    { const o = new THREE.Group(); o.add(cylX(.9, 3, M.brass())); o.add(place(hexX(1.2, 1.2, M.brass()), 2, 0, 0)); o.add(cylX(.7, 1.6, M.brass(), 3.4));
      PA("A4", o, [-46.6, -4.6, -12], [-60, -10, -6]); }
    PA("A17", annX(1.2, .7, .15, M.copper()), [-42.8, -4.6, -12], [-56, -10, -6]);
    PA("A9", clampS(1.05, "x"), [-44.6, -4.6, -12], [-52, -2, -6]);
    /* entrada de água (A6) da galeria do bloco à traseira do resfriador */
    { const o = new THREE.Group(); o.add(tube([[0,0,0],[0,3,0],[3,5,-2],[8,4,-6],[10,-6,-8],[10,-18,-8]], .9, steel, 60));
      o.add(box(2, .4, 3, M.dark(), 9, -2, -8));
      PA("A6", o, [12, 7.4, 0], [18, 16, 14]); }
    PA("A20", clampS(1.2, "y"), [12, 7.2, 0], [20, 14, 20]);
    /* tubo para a válvula (A13) */
    { const o = new THREE.Group(); o.add(tube([[0,0,0],[2,-2,0],[3,-8,1],[2,-16,3],[0,-20,4]], .55, M.hose(), 40));
      PA("A13", o, [VP[0]+4.6, VP[1]+4, VP[2]-.6], [VP[0]+10, VP[1]+4, VP[2]-16]); }
    PA("A9", clampS(.7, "y"), [VP[0]+4.6, VP[1]-15.8, VP[2]+3.2], [VP[0]+10, VP[1]-22, VP[2]-12]);
  }});
