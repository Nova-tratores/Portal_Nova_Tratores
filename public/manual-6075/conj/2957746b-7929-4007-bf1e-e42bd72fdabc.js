/* EGR */
REG({ id:"2957746b-7929-4007-bf1e-e42bd72fdabc",
  onde:"Parte de cima do motor: resfriador do EGR deitado no lado esquerdo (lado do escape), tubo de gás vindo da ponta dianteira do coletor de escape e válvula EGR elétrica na frente, sobre o venturi do coletor de admissão. Posições aproximadas, escolhidas pelo desenho.",
  cam:[-.8,.75,1.2],
  fonte:"Sequência de montagem e de aperto do EGR: Manual de Serviço Linha 6000, p. 148; remoção: p. 146. O manual não traz valores de torque para o EGR.",
  steps:[
    {t:"Válvula EGR", d:"Monte a válvula EGR (6) no venturi com a junta (8) e os parafusos (9, 10), mantendo os parafusos soltos (p. 148).", refs:["6","8","9","10"]},
    {t:"Resfriador e suporte", d:"Coloque o grampo do suporte (18) no resfriador (3) e monte-o no suporte de apoio com os parafusos (13) (p. 148).", refs:["18","3","13"]},
    {t:"Tubo de saída do EGR", d:"Tubo (16): uma ponta na válvula com a junta (7), a outra no resfriador com a junta metálica (5) e parafusos Allen (11), mantendo soltos (p. 148).", refs:["16","7","5","11"]},
    {t:"Tubo de entrada do EGR", d:"Tubo (15): uma ponta no resfriador com junta metálica (5) e parafusos Allen (11), a outra no coletor de escape com junta metálica, arruela lisa e porcas autotravantes (14) (p. 148).", refs:["15","5","11","14"]},
    {t:"Água: saída", d:"Tubo de saída de água (1) do resfriador à bomba d'água com mangueiras e grampos helicoidais; suporte do tubo com parafuso (13) e arruela de vedação (17) (p. 148).", refs:["1","13","17"]},
    {t:"Água: entrada", d:"Tubo de entrada de água (4) no resfriador e, na outra ponta, na galeria de água do bloco pelo adaptador (12). Mangueiras (2) da válvula.", refs:["4","12","2"]},
    {t:"Sequência de aperto", d:"Depois de tudo montado: parafusos Allen (11) do resfriador aos tubos de entrada e saída; depois os da válvula EGR; depois o tubo de entrada (15) no coletor de escape (porcas 14); por último o grampo do suporte (18) (p. 148).", refs:["11","14","18"]}],
  build(P){
    const add = (a,b) => a.map((v,i)=>v+b[i]);
    const zinc = M.zinc(), ss = M.color(0xb8bec2,.75,.3), CY = 8, CZ = 16;
    const flange2 = (vert) => { const s = rrect(vert ? 4.2 : 7.6, vert ? 7.6 : 4.2, 2.0); s.holes.push(circle(0,0,1.25));
      (vert ? [[0,2.7],[0,-2.7]] : [[2.7,0],[-2.7,0]]).forEach(([a,b])=>s.holes.push(circle(a,b,.45))); return s; };
    /* resfriador */
    const OC = [0,0,12];
    { const o = new THREE.Group();
      o.add(cylX(3.2, 21, ss)); [-10.5,10.5].forEach(x=>o.add(cylX(3.45, .6, ss, x)));
      o.add(cylX(2.0, 2.4, ss, -12.2, 0, 0, 3.2)); o.add(cylX(3.2, 2.4, ss, 12.2, 0, 0, 2.0));
      [-13.9,13.4].forEach(x=>{ const f = mesh(extX(flange2(true), .5, .05), ss); f.position.x = x; o.add(f); });
      o.add(cylY(.9, 2.2, ss, 9, 4.0, 0)); o.add(cylY(.9, 2.2, ss, -9, -4.0, 0));
      P("3", o, [0,CY,CZ], OC); }
    /* suporte do resfriador */
    { const o = new THREE.Group(), m = M.paint();
      const band = mesh(new THREE.TorusGeometry(3.45, .25, 8, 36), m); band.rotation.y = Math.PI/2; o.add(band);
      o.add(box(1.4, 1.0, 3.6, m, 0, -3.6, -2.0));
      const pl = rrect(6, 5.5, .6, 0, -5.0); pl.holes.push(circle(-1.6,-6.0,.45)); pl.holes.push(circle(1.6,-6.0,.45));
      const p = mesh(extZ(pl, .4), m); p.position.z = -4.0; o.add(p);
      P("18", o, [2,CY,CZ], [0,-6,6]); }
    [-1.6,1.6].forEach(dx=>P("13", bolt(V(0,0,-1), .4, 2.0, zinc, .65), [2+dx,CY-6.0,CZ-3.55], [0,-6,9]));
    /* juntas do resfriador */
    [[-14.05,-4],[13.9,4]].forEach(([x,dx])=>P("5", mesh(extX(flange2(true), .15), M.color(0x9aa0a4,.7,.4)), [x,CY,CZ], add(OC,[dx,0,0])));
    /* tubo de entrada (coletor -> resfriador) */
    const O15 = [8,9,12];
    { const o = new THREE.Group();
      o.add(tube([[-25,2,13],[-28.5,2.6,13],[-30.5,7.5,14],[-29.5,14.5,15.5],[-20,17.2,16],[10,17.2,16],[19,15.5,16],[20.8,10.5,16],[18.5,8,16],[14.7,8,16]], 1.25, ss, 160));
      const f1 = mesh(extX(flange2(false), .9, .05), ss); f1.position.set(-25.9,2,13); o.add(f1);
      const f2 = mesh(extX(flange2(true), .9, .05), ss); f2.position.set(14.05,CY,CZ); o.add(f2);
      P("15", o, [0,0,0], O15); }
    [2.7,-2.7].forEach(dz=>P("14", wrap(nut(V(-1,0,0), .4, .8, zinc), cylX(.95,.2, zinc, .45)), [-26.35,2,13-dz], add(O15,[-4,0,0])));
    [2.7,-2.7].forEach(dy=>P("11", bolt(V(-1,0,0), .4, 2.5, M.black(), .65), [15.0,CY+dy,CZ], add(O15,[4,0,0])));
    /* tubo de saída (resfriador -> válvula) */
    const O16 = [-8,4,4];
    { const o = new THREE.Group();
      o.add(tube([[-14.7,8,16],[-18.3,8,16],[-21,9.2,14],[-22,11.2,10.4],[-22,12.4,8]], 1.25, ss, 70));
      const f1 = mesh(extX(flange2(true), .9, .05), ss); f1.position.set(-14.95,CY,CZ); o.add(f1);
      const f2 = mesh(extY(flange2(false), .7, .05), ss); f2.position.set(-22,12.4,8); o.add(f2);
      P("16", o, [0,0,0], O16); }
    [2.7,-2.7].forEach(dy=>P("11", bolt(V(1,0,0), .4, 2.5, M.black(), .65), [-15.0,CY+dy,CZ], add(O16,[-4,0,0])));
    [2.7,-2.7].forEach(dx=>P("11", bolt(V(0,1,0), .4, 2.5, M.black(), .65), [-22+dx,12.15,8], add(O16,[0,-4,0])));
    /* válvula EGR */
    const OV = [-8,12,4];
    P("7", mesh(extY(flange2(false), .15), M.color(0x9aa0a4,.7,.4)), [-22,13.1,8], add(OV,[0,-3,0]));
    { const o = new THREE.Group(), al = M.alu(), pl = M.plastic();
      o.add(box(7.6, 1.0, 4.2, al, 0, .5, 0));
      o.add(box(6.5, 6, 6, al, 0, 4, -1.5));
      { const s = poly([[-4,-4],[4,-4],[4,4],[0,5.5],[-4,4]]); s.holes.push(circle(0,0,1.6)); [[3,3],[-3,3],[3,-3],[-3,-3]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
        const f = mesh(extZ(s, .9, .05), al); f.position.set(0,4,-5.4); o.add(f); }
      o.add(box(8.5, 4.2, 7.5, pl, 0, 9.0, -1.2));
      for(let i=0;i<5;i++) o.add(box(.25, .5, 6.5, M.dark(), -3+i*1.5, 11.3, -1.2));
      o.add(box(2.6, 2.0, 2.4, pl, 4.8, 9.2, -1.2));
      o.add(cylY(.45, 2.5, al, -3.6, 1.2, 1.5)); o.add(cylY(.45, 2.5, al, -3.6, 1.2, -.5));
      P("6", o, [-22,13.25,8], OV); }
    P("8", wrap(mesh(extZ((()=>{ const s = poly([[-4,-4],[4,-4],[4,4],[0,5.5],[-4,4]]); s.holes.push(circle(0,0,1.7)); [[3,3],[-3,3],[3,-3],[-3,-3]].forEach(([a,b])=>s.holes.push(circle(a,b,.48))); return s; })(), .15), M.gasket())), [-22,17.25,2.45], add(OV,[0,0,-5]));
    [[3,3],[-3,3]].forEach(([a,b])=>P("9", bolt(V(0,0,-1), .4, 6.0, zinc, .65), [-22+a,17.25+b,9.8], add(OV,[0,0,8])));
    [3,-3].forEach(a=>P("10", bolt(V(0,0,-1), .4, 2.5, zinc, .65), [-22+a,14.25,3.9], add(OV,[0,0,7])));
    /* mangueiras da válvula */
    const OH = [-8,8,-4];
    P("2", tube([[-25.6,13.9,9.5],[-26.5,9,10],[-22,1,12.5],[-13,-4.5,15.5],[-10.4,-5.5,16]], .55, M.hose(), 70), [0,0,0], OH);
    P("2", tube([[-25.6,13.9,7.5],[-27.5,9,9],[-29.5,6,13],[-29.6,4.6,15.6]], .55, M.hose(), 50), [0,0,0], OH);
    /* tubo de entrada de água (bloco -> resfriador) */
    const O4 = [0,-10,12];
    { const o = new THREE.Group(), m = M.steel();
      o.add(tube([[-8,-10,11.2],[-8,-10,13.2],[-9,-7,15.6],[-10,-2,16],[-10,2.6,16]], .9, m, 60));
      o.add(tube([[-10,1.8,16],[-9,3.6,16]], 1.15, M.hose(), 6));
      o.add(cylX(.4, 1.6, m, -10.4, -5.5, 16));
      o.add(cylZ(1.15, 2.4, M.hose(), -8, -10, 11.0));
      [[-8,-10,11.6,"z"],[-8,-10,10.4,"z"]].forEach(([x,y,z,a])=>{ const t = torus(1.25, .15, zinc, a); t.position.set(x,y,z); o.add(t); });
      const t2 = torus(1.25, .15, zinc, "y"); t2.position.set(-10,1.9,16); o.add(t2);
      P("4", o, [0,0,0], O4); }
    { const o = new THREE.Group(), b = M.brass(); o.add(cylZ(.85, 2.6, b, 0, 0, .6)); const h = hexZ(1.2, .9, b); h.position.z = -1.0; o.add(h); o.add(cylZ(.8, 1.0, b, 0, 0, -1.9));
      P("12", o, [-8,-10,9.4], add(O4,[0,0,-6])); }
    /* tubo de saída de água (resfriador -> bomba d'água) */
    const O1 = [0,6,16];
    { const o = new THREE.Group(), m = M.steel();
      o.add(tube([[9,12.4,16],[9,13.8,17.4],[7,13.4,20.4],[-5,12,21],[-20,8,20.4],[-28,4.6,16],[-31,2.2,10],[-31,1.4,6.2]], .9, m, 120));
      o.add(cylZ(1.15, 2.4, M.hose(), -31, 1.4, 5.6)); const t = torus(1.25,.15, zinc, "z"); t.position.set(-31,1.4,5.2); o.add(t);
      o.add(cylY(1.15, 1.8, M.hose(), 9, 12.6, 16)); const t3 = torus(1.25,.15, zinc, "y"); t3.position.set(9,12.9,16); o.add(t3);
      o.add(cylX(.4, 1.6, m, -29.3, 4.6, 15.8));
      const br = poly([[0,0],[1.6,0],[1.6,-3.4],[0,-3.4]]); const bm = mesh(extZ(br, .3), M.steel()); bm.position.set(-8.8,11.5,20.6); o.add(bm);
      P("1", o, [0,0,0], O1); }
    P("17", annZ(.95, .45, .2, M.copper()), [-8,9.0,20.9], add(O1,[0,0,3]));
    P("13", bolt(V(0,0,-1), .4, 2.0, zinc, .65), [-8,9.0,21.25], add(O1,[0,0,5]));
  }});
