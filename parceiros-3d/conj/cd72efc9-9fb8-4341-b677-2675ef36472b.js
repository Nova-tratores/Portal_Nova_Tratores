/* Sistema de Arrefecimento — 6075 P1 (6075G12) */
REG({ id:"cd72efc9-9fb8-4341-b677-2675ef36472b", modelo:"P1",
  onde:"Na frente do motor: bomba d'água presa na tampa dianteira, ventoinha virada para o radiador e carcaça do termostato na frente do cabeçote.",
  cam:[-1.1,.45,1],
  fonte:"Desenho 6075G12 do catálogo P1 e vista explodida do Manual de Serviço Linha 6000, p. 134 (mesma numeração de várias peças). Ventoinha de 6 lâminas: p. 133. Bomba d'água: p. 139-140. Termostato (abre a 77 °C, total a 82 °C, foles para baixo): p. 141-142. Torques: p. 81 e p. 140/142 (valores repetidos com faixa diferente: conferir). As peças \"Não pode ser trocado separado\" são internas da bomba; a ligação de cada código a uma peça foi feita pelo final do código (6075G1210 = 10, 1211 = 11, 1213 = 13, 1214 = 14) e as demais por suposição: conferir.",
  numDesenho:{"A1":"1","A4":"7","A6":"4","A9":"6","A13":"5","A16":"15","A17":"20","A18":"18","A19":"17","A20":"19","A21":"26","A22":"27","A23":"25","A26":"22","A27":"24","A28":"16","A29":"28","A30":"21"},
  alias:{"A4":["A7","A5","A15","A10","A3","A2"]},
  steps:[
    {t:"Ventoinha", d:"Tire a coifa e solte os parafusos (A12) da ventoinha (A1) e do adaptador (A6). Parafusos de montagem da ventoinha: <em>25 ± 3 Nm</em> (p. 82).", refs:["A1","A12","A6","A8","A14"]},
    {t:"Correia", d:"Afrouxe o tensionador no suporte (A29) e tire a correia (A13). Folga no meio entre as polias: <em>7 a 9 mm</em> (p. 133).", refs:["A13","A29","A24","A31"]},
    {t:"Polia", d:"Retire a polia (A9) do cubo da bomba. Pinos/porcas do adaptador da polia e ventoinha: <em>13 ± 2 Nm / 25 ± 3 Nm</em> (p. 81, conferir).", refs:["A9"]},
    {t:"Mangueiras", d:"Solte as abraçadeiras (A28, A11) e tire a mangueira de bypass (A19) e a mangueira de entrada de água (A16).", refs:["A28","A11","A19","A16"]},
    {t:"Bomba d'água", d:"Solte os três parafusos (A32) e puxe a bomba (A4) em direção ao radiador. Por dentro: carcaça, anel de vedação, fuso, vedação e rotor. Torque: <em>25 ± 3 Nm</em> (p. 81) ou <em>21,6 a 28,4 Nm</em> (p. 140) — conferir. Troque sempre a vedação e o anel.", refs:["A32","A4","A7","A5","A15","A10","A3"]},
    {t:"Termostato", d:"Solte os parafusos (A22) da cobertura (A21), tire a junta (A23) e o termostato (A27). Instale com os foles para baixo e junta nova. Parafusos da tampa: <em>10 ± 1 Nm</em> (p. 81) ou <em>9,4 a 10,8 Nm</em> (p. 142) — conferir.", refs:["A22","A21","A23","A27"]},
    {t:"Carcaça do termostato", d:"Sensor de temperatura (A17) com arruela de cobre (A30). Solte os parafusos M8 x 75 (A26) e o parafuso (A25) e tire a carcaça (A18) com a junta (A20). Porcas da carcaça: <em>25 ± 3 Nm</em> (p. 81) ou <em>21,6 a 28,4 Nm</em> (p. 142) — conferir.", refs:["A17","A30","A26","A25","A18","A20"]}],
  build(P){
    const cast = M.cast(), steel = M.steel(), alu = M.alu(), zinc = M.zinc(), rub = M.hose();
    /* bomba d'água (corpo) */
    { const o = new THREE.Group();
      const s = poly([[-8,8],[-4,11],[4,11],[8,7],[8,-4],[3,-9],[-3,-9],[-8,-4]]);
      o.add(mesh(extX(s, 3, .6), cast)); o.position.x = 0;
      o.add(cylX(5.5, 4, cast, -3)); o.add(cylX(3.2, 3, cast, -6));
      o.add(tube([[0,-6,4],[-1,-11,5],[-1.5,-17,5.5]], 2.2, cast, 16));
      o.add(cylY(1.8, 4, cast, 0, 11, 2));
      o.add(cylZ(1.3, 5, cast, 0, 2, -9));
      [[8,-6],[8,6],[-7,0]].forEach(([y,z])=>o.add(cylX(1.1, 4, cast, 1.5, y, z)));
      P("A7", o, [0,0,0], [6,0,0]); }
    P("A5", torus(5.6, .2, M.rubber(), "x"), [3.4,0,0], [14,0,0]);
    P("A15", wrap(cylX(1, 12, steel, -3), cylX(1.6, 4, steel, -4)), [0,0,0], [24,0,0]);
    P("A10", wrap(annX(1.8, 1, 1.2, M.brass(), 0)), [3.6,0,0], [30,0,0]);
    { const o = new THREE.Group(); o.add(cylX(2, 1, cast, 0));
      for(let k=0;k<7;k++){ const b = box(1.2, 4.2, .3, cast, .6, 3, 0); const g = wrap(b); g.rotation.x = k/7*Math.PI*2; o.add(g); }
      P("A3", o, [4.4,0,0], [36,0,0]); }
    P("A2", wrap(cylX(2.6, 2.2, steel, 0), annX(4, 1.2, .5, steel, -1.1)), [-8,0,0], [-14,0,0]);
    /* polia, adaptador, ventoinha */
    { const pts = [[1.2,0],[7,0],[7,.3],[6.2,.9],[6.2,1.3],[7,1.6],[7,1.9],[6.2,2.4],[6.2,2.8],[7,3.4],[7,3.7],[1.2,3.7],[1.2,0]];
      P("A9", rot(wrap(lathe(pts, cast, 48)), 0, 0, 90), [-9.5,0,0], [-26,0,0]); }
    P("A6", wrap(cylX(3, 4, alu, 0), annX(5.2, 1, .8, alu, -2.4)), [-12,0,0], [-38,0,0]);
    { const o = new THREE.Group(), pl = M.color(0xf2f2f0, .05, .55);
      o.add(annX(9, 2, 1.6, pl, -.8)); o.add(annX(23.8, 23, 2.2, pl, -1.1));
      const sh = new THREE.Shape(); sh.moveTo(-2.5,8.5); sh.quadraticCurveTo(-6.5,16,-4.6,23.2); sh.lineTo(4.6,23.2); sh.quadraticCurveTo(5.5,15,2.5,8.5); sh.closePath();
      for(let k=0;k<6;k++){ const b = mesh(extX(sh, .35, .1), pl); b.rotation.y = .45; const g = wrap(b); g.rotation.x = k/6*Math.PI*2; o.add(g); }
      P("A1", o, [-16,0,0], [-52,0,0]); }
    for(let k=0;k<4;k++){ const a = k/4*Math.PI*2+Math.PI/4;
      P("A12", bolt(V(1,0,0), .4, 3, zinc, .7), [-17.8, Math.cos(a)*4, Math.sin(a)*4], [-64,0,0]);
      P("A14", wrap(annX(.85, .42, .25, zinc, 0)), [-17.6, Math.cos(a)*4, Math.sin(a)*4], [-60,0,0]);
      P("A8", torus(.6, .12, zinc, "x"), [-17.4, Math.cos(a)*4, Math.sin(a)*4], [-57,0,0]); }
    [[8,-6],[8,6],[-7,0]].forEach(([y,z])=>P("A32", bolt(V(1,0,0), .4, 4.5, zinc, .7), [-1,y,z], [-8,0,0]));
    /* correia: polia da bomba, virabrequim e alternador */
    { const pts = [], CK = [0,-40,0], AL = [0,-6,-24];
      const arc = (c, r, a0, a1) => { for(let i=0;i<=10;i++){ const a = a0+(a1-a0)*i/10; pts.push(V(-11.4, c[1]+Math.cos(a)*r, c[2]+Math.sin(a)*r)); } };
      arc([0,0,0], 6.8, -1.6, 2.4); arc(CK, 9, 1.2, 5.0); arc(AL, 4.2, 4.5, 6.6);
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, .55, 6, true);
      P("A13", mesh(g, M.rubber()), [0,0,0], [-30,-10,0]); }
    P("A29", wrap(box(1, 16, 3.5, steel, 0, 0, 0), cylX(.9, 1.2, steel, 0, 7, 0), cylX(.9, 1.2, steel, 0, -7, 0)), [-3,-2,-16], [-6,0,-20]);
    P("A24", bolt(V(1,0,0), .5, 3.5, zinc, .85), [-4,5,-16], [-14,0,-22]);
    P("A31", bolt(V(1,0,0), .4, 8, zinc, .7), [-4,-9,-16], [-14,0,-24]);
    /* carcaça do termostato */
    const TY = 21;
    { const o = new THREE.Group();
      o.add(rbox(10, 7, 20, 1.2, cast)); o.add(cylY(4.5, 5, cast, 0, 2, 7));
      o.add(cylZ(1.2, 3, cast, -3, 2, -10.5));
      P("A18", o, [3,TY,0], [8,22,0]); }
    P("A20", wrap(mesh(extX(rrect(20, 6, 1), .2), M.gasket())), [8.1,TY,0], [26,22,0]);
    [-6,0,6].forEach(z=>P("A26", bolt(V(1,0,0), .4, 7.5, zinc, .7), [-2.6,TY+1,z], [-12,26,0]));
    P("A25", bolt(V(0,-1,0), .3, 2.5, zinc, .55), [3,TY+3.8,-7], [3,40,-14]);
    P("A27", wrap(cylY(3.3, .4, steel, 0, 0, 0), cylY(2, 2.6, M.brass(), 0, -1.6, 0), cylY(1.5, 1.4, steel, 0, 1, 0)), [3,TY+5,7], [3,50,7]);
    P("A23", torus(3.6, .2, M.rubber()), [3,TY+4.6,7], [3,45,7]);
    { const o = new THREE.Group();
      o.add(rbox(10, 2.5, 11, 1, cast)); o.add(cylY(4, 2.5, cast, 0, 2, 0));
      o.add(tube([[0,3,0],[-3,4.5,0],[-8,5,0]], 2.4, cast, 12));
      P("A21", o, [3,TY+6.8,7], [3,58,7]); }
    [[-3.8,3],[3.8,3],[-3.8,11],[3.8,11]].forEach(([dx,z])=>P("A22", bolt(V(0,-1,0), .3, 2, zinc, .55), [3+dx,TY+8.4,z], [3+dx,66,z]));
    P("A17", wrap(hexY(1, 1.2, M.brass()), cylY(.6, 3, M.brass(), 0, 2, 0), box(1.2, 1.4, 1.4, M.black(), 0, 4, 0)), [-1,TY+4.2,-4], [-4,44,-14]);
    P("A30", torus(.9, .15, M.copper()), [-1,TY+3.6,-4], [-4,38,-14]);
    /* mangueiras e abraçadeiras */
    P("A19", wrap(cylY(2.1, 6, rub, 0, 0, 0)), [0,14,2], [-2,10,10]);
    [11.5, 16.5].forEach(y=>P("A28", wrap(torus(2.2, .25, zinc), box(.8, .8, 1, zinc, 0, 0, 2.4)), [0,y,2], [-2,y-2,14]));
    P("A16", tube([[0,2,-11],[1,2,-14],[3,-1,-18],[8,-4,-20]], 1.4, rub, 24), [0,0,0], [6,-6,-12]);
    P("A11", wrap(torus(1.6, .22, zinc, "z"), box(.8, 1, .8, zinc, 0, 1.9, 0)), [0,2,-13.2], [0,-2,-18]);
  }});
