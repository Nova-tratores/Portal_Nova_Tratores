/* Conjunto Caixa de Bateria — 6075 P1 (6075G82) */
REG({ id:"edd4e95a-673a-4b9d-b8eb-d2574db5d652", modelo:"P1",
  onde:"Lado esquerdo do trator, embaixo da plataforma do operador, à frente do pneu traseiro: a bateria fica numa bandeja sobre um braço preso ao chassi, coberta por uma caixa vermelha que gira em dois pinos para abrir.",
  cam:[.6,.5,1.2],
  fonte:"Desenho 6075G82 do catálogo P1. O Manual de Serviço Linha 6000 só traz a bateria (12 V, 100 Ah, 570 CCA, p. 6) e o cuidado de soltar primeiro o cabo negativo (p. 54); não traz a montagem da caixa nem torques. Passos na ordem do desenho. Medidas estimadas pelo tamanho de uma bateria de 100 Ah (cerca de 33 x 17 x 24 cm). A bateria não faz parte desta lista e não foi modelada. Posição do trilho suporte (A3), do revestimento (A22), da placa do para-lamas (A24) e de alguns parafusos é suposta: o desenho não deixa claro.",
  numDesenho:{"A2":"2","A5":"3","A4":"4","A8":"5","A6":"9","A25":"10","A14":"14","A19":"18","A20":"25","A21":"21"},
  steps:[
    {t:"Desligar a bateria", d:"Antes de mexer na caixa, solte primeiro o cabo negativo e ligue ele por último (p. 54).", refs:[]},
    {t:"Braço de montagem", d:"Prenda o suporte de montagem da bateria (A20) no chassi com os parafusos flangeados M10 (A7) e arruelas lisas (A1).", refs:["A20","A7","A1"]},
    {t:"Trilhos e bandeja", d:"Trilho suporte (A3) e bandeja da bateria (A17) sobre o braço, com o parafuso M12 x 25 (A4), arruela (A8) e parafusos M8 x 20 (A12).", refs:["A3","A17","A4","A8","A12"]},
    {t:"Base", d:"Coloque a base da bateria (A14) dentro da bandeja e a bateria por cima.", refs:["A14"]},
    {t:"Fixação da bateria", d:"Tirantes (A15, A16) da bandeja até o fixador (A19). Aperte com a porca 3/8 UNC (A9), arruela de pressão (A11) e a porca borboleta (A5); trave com o contrapino (A18).", refs:["A15","A16","A19","A9","A11","A5","A18"]},
    {t:"Distanciador", d:"Placa deslizante do distanciador (A21) e revestimento (A22) com os parafusos M6 (A13).", refs:["A21","A22","A13"]},
    {t:"Caixa", d:"Caixa completa (A2) nos pinos de mancal (A25) com as luvas pivô (A6); placa do para-lamas (A24) com os parafusos M8 x 35 (A10). Encaixe a tampa (A23).", refs:["A2","A25","A6","A24","A10","A23"]}],
  loff:{},
  build(P){
    const blk = M.color(0x26282b, .35, .55), zinc = M.zinc();
    /* braço de montagem curvo */
    { const o = new THREE.Group();
      const pl = rbox(16, 18, 1.2, .4, blk); pl.position.set(0,6,-31); o.add(pl);
      o.add(tube([[0,2,-30],[0,-4,-27],[0,-7,-20],[0,-7.5,-10]], 2, blk));
      const pf = rbox(30, 1.5, 24, .5, blk); pf.position.set(0,-7.5,0); o.add(pf);
      [-14,14].forEach(x=>{ const f = rbox(1.2, 4, 24, .3, blk); f.position.set(x,-6,0); o.add(f); });
      P("A20", o, [0,0,0], [0,-28,-18]); }
    [[-5,11],[5,11],[-5,1],[5,1]].forEach(([x,y])=>{
      P("A7", bolt(V(0,0,-1), .5, 3.5, zinc), [x,y,-29.6], [x,y,-12]);
      P("A1", washer(V(0,0,1), 1.2, .55, .5, zinc), [x,y,-30.1], [x,y,-16]); });
    /* trilhos */
    { const o = new THREE.Group(); [-7,7].forEach(z=>{ const r = rbox(40, 2.5, 3, .3, M.steel()); r.position.set(0,0,z); o.add(r); }); P("A3", o, [0,-5.5,0], [0,-16,0]); }
    /* bandeja */
    { const o = new THREE.Group();
      const b = rbox(40, 1, 22, .3, blk); o.add(b);
      [[0,11.2,40,.8],[0,-11.2,40,.8]].forEach(([x,z,w,t])=>{ const s = rbox(w, 3, t, .2, blk); s.position.set(x,1.5,z); o.add(s); });
      [-20,20].forEach(x=>{ const s = rbox(.8, 3, 22, .2, blk); s.position.set(x,1.5,0); o.add(s); });
      [-16,16].forEach(x=>o.add(rbox(3,3,1,.2,blk))); o.children[5].position.set(-16,-1,11.5); o.children[6].position.set(16,-1,11.5);
      P("A17", o, [0,-3.5,0], [0,6,0]); }
    P("A4", bolt(V(0,1,0), .6, 2.5, zinc), [0,-8.9,0], [0,-40,0]);
    P("A8", washer(V(0,1,0), 1.65, .83, .6, zinc), [0,-8.6,0], [0,-36,0]);
    [-12,12].forEach(x=>P("A12", bolt(V(0,1,0), .4, 2, zinc), [x,-8.6,8], [x,-34,8]));
    /* base com reforço em X */
    { const o = new THREE.Group(); o.add(rbox(37, .8, 20, .3, M.plastic()));
      [.5,-.5].forEach(a=>{ const r = box(38, .6, 2, M.plastic(), 0, .5, 0); r.rotation.y = a; o.add(r); });
      P("A14", o, [0,-2.6,0], [0,16,0]); }
    /* tirantes, fixador e porcas */
    P("A19", wrap(rbox(30, 1.2, 3, .3, blk), rbox(3, 1.2, 16, .3, blk)), [0,23,0], [0,52,0]);
    P("A15", tube([[-14,23.6,0],[-14,10,0],[-14,-2,0],[-12.5,-3.2,0]], .4, zinc), [0,0,0], [0,40,0]);
    P("A16", tube([[14,23.6,0],[14,10,0],[14,-2,0],[15.5,-3.2,0]], .4, zinc), [0,0,0], [0,40,0]);
    P("A11", torus(.55, .13, zinc, "y"), [-14,23.8,0], [-14,58,0]);
    P("A9", nut(V(0,1,0), .48, .9, zinc), [-14,24.4,0], [-14,62,0]);
    { const o = new THREE.Group(); o.add(cylY(.6, 1, zinc)); [-1,1].forEach(s=>{ const w = rbox(1.6, 1.6, .3, .1, zinc); w.position.set(s*1.3,.4,0); o.add(w); });
      P("A5", o, [14,24.2,0], [14,64,0]); }
    P("A18", tube([[14,25.6,-.9],[14,25.6,.9],[14.3,25.6,1.2]], .1, zinc), [0,0,0], [0,44,0]);
    /* distanciador deslizante e revestimento */
    { const o = new THREE.Group(); o.add(rbox(26, 16, .6, .3, blk));
      [.55,-.55].forEach(a=>{ const r = box(28, 1.4, .4, blk, 0, 0, .4); r.rotation.z = a; o.add(r); });
      P("A21", o, [0,8,-12.6], [0,8,-30]); }
    [-10,10].forEach(x=>P("A13", bolt(V(0,0,1), .3, 1.3, zinc), [x,14,-13.4], [x,14,-36]));
    P("A22", rbox(8, .6, 6, .3, M.rubber()), [6,29.4,2], [6,70,30]);
    /* caixa completa (tampa vermelha basculante) */
    { const o = new THREE.Group(), red = M.color(0x1f2123,.3,.6);
      const s = poly([[-23,0],[23,0],[23,26],[17,31],[-17,31],[-23,26]]);
      [13.2,-13.2].forEach(z=>{ const sh = mesh(extZ(s, .8, .3), red); sh.position.z = z-.4; o.add(sh); });
      const tp = rbox(35, 1, 27, .4, red); tp.position.set(0,30.6,0); o.add(tp);
      const win = rbox(14, 7, .4, .2, M.dark()); win.position.set(-8,16,13.6); o.add(win);
      [-23.3,23.3].forEach(x=>{ const e = rbox(.8, 26, 27, .3, red); e.position.set(x,13,0); o.add(e);
        const c = rbox(.8, 7.8, 27, .3, red); c.position.set(x-Math.sign(x)*3,28.4,0); c.rotation.z = Math.sign(x)*.876; o.add(c); });
      P("A2", o, [0,-1,0], [0,42,24]); }
    [-1,1].forEach(s=>{
      P("A25", wrap(cylX(.8, 5, M.steel(), s*1.5), cylX(1.2, .5, M.steel(), s*3.9)), [s*24,1,8], [s*40,20,30]);
      P("A6", cylX(1.25, 1.6, M.color(0xcfd4cf,.6,.35)), [s*24.6,1,8], [s*34,20,30]); });
    P("A24", rbox(1, 12, 14, .4, M.red()), [24.3,14,0], [36,40,24]);
    [-4,4].forEach(z=>P("A10", bolt(V(-1,0,0), .4, 3.5, zinc), [25.2,20,z], [44,40,z+24]));
    P("A23", rbox(32, 8, 1.4, .6, M.plastic()), [0,3,14.3], [0,20,46]);
  }});
