/* admissão de ar - 6075 P1 */
REG({ id:"1a0c83bf-f8ed-4aa1-b590-bb7e0ad752b4", modelo:"P1",
  onde:"Purificador de ar na frente, deitado diante do radiador; coletor de admissão no lado direito do cabeçote; mangueiras ligam o purificador ao turbo (lado esquerdo) e o turbo ao coletor.",
  cam:[-1.1,.7,1.1],
  fonte:"Coletores: Manual de Serviço Linha 6000, p. 102-103 (junta usada deve ser descartada). Torques: p. 79 (porcas do coletor de admissão 25 ± 3 Nm; pino do coletor de admissão 13 ± 2 Nm; plugue do aquecedor do coletor de admissão 30 ± 3 Nm) e p. 82 (purificador: parafusos de montagem 16 ± 2 Nm, suporte 25 ± 3 Nm, grampo da mangueira 5 ± 1 Nm; parafuso de plugue no coletor 10 ± 1 Nm). Purificador: p. 150-152. A tabela do manual é um texto corrido; confira os valores no manual impresso. Desenho do catálogo P1 sem números nas peças: posições pela forma e pelo nome.",
  semModelo:{"A16":"Outra versão do coletor de admissão (código anterior). A forma é a mesma do coletor A10, que está modelado; não se monta junto com ele."},
  numDesenho:{"A1":"2","A4":"6","A5":"7","A7":"14","A8":"19","A10":"13","A11":"8","A12":"20","A13":"4","A14":"18","A17":"15","A18":"3","A20":"24","A21":"25","A22":"22","A23":"26","A24":"9","A26":"21","A27":"29","A28":"23"},
  steps:[
    {t:"Juntas do coletor", d:"Limpe a face do cabeçote e coloque as juntas novas (A17) nas quatro janelas. O manual manda descartar a junta usada (p. 103).", refs:["A17"]},
    {t:"Coletor de admissão", d:"Monte o coletor (A10) nos pinos do lado direito do cabeçote com os parafusos (A9). Porcas do coletor: <em>25 ± 3 Nm</em>; pino do coletor: <em>13 ± 2 Nm</em> (p. 79).", refs:["A10","A9"]},
    {t:"Aquecedor e bujão", d:"Aquecedor do coletor (A18) com a arruela de cobre (A13): <em>30 ± 3 Nm</em> (p. 79). Capa (A1) com o parafuso (A15). Bujão (A7): <em>10 ± 1 Nm</em> (p. 82).", refs:["A18","A13","A1","A15","A7"]},
    {t:"Cotovelo de entrada", d:"Junta (A4) e cotovelo do tubo de admissão (A5) no flange de cima do coletor, com os parafusos (A3).", refs:["A4","A5","A3"]},
    {t:"Mangueira do turbo", d:"Mangueira da entrada do turbo (A24) entre o turbo e o cotovelo, com as braçadeiras (A6 e A11). Grampos de mangueira: <em>5 ± 1 Nm</em> (p. 82).", refs:["A24","A6","A11"]},
    {t:"Purificador de ar", d:"Corpo do purificador (A28) no suporte, deitado na frente do radiador (p. 150). Parafusos de montagem: <em>16 ± 2 Nm</em>; suporte: <em>25 ± 3 Nm</em> (p. 82).", refs:["A28"]},
    {t:"Elementos", d:"Elemento de segurança (A22) primeiro; depois o elemento primário (A26). Nunca tire o de segurança só para limpar o primário (p. 150-151).", refs:["A22","A26"]},
    {t:"Tampa e descarregador", d:"Tampa (A14) e descarregador de poeira (A12) com a braçadeira (A8). O descarregador fica virado para baixo (p. 152).", refs:["A14","A12","A8"]},
    {t:"Chapéu e duto", d:"Proteção contra chuva (A21) na entrada de cima com a abraçadeira (A20). Duto de ar (A23) com a vedação de borracha (A25), preso no grampo (A27) e suporte (A19, parafusos A2).", refs:["A21","A20","A23","A25","A27","A19","A2"]}],
  build(P){ const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const alu = M.alu(), zinc = M.zinc(), rub = M.rubber();
    const clamp = (r, axis, m) => { const g = new THREE.Group(); g.add(torus(r, .18, m || zinc, axis));
      const b = box(1.2, .9, 1.4, m || zinc); if(axis==="x") b.position.set(0, r+.3, 0); else if(axis==="z") b.position.set(0, r+.3, 0); else b.position.set(r+.3, 0, 0); g.add(b); return g; };
    const MZ = -15, PORTS = [-17.25,-5.75,5.75,17.25];
    /* coletor de admissão (A10) */
    { const o = new THREE.Group();
      const body = rbox(52, 11, 9, 2.4, alu); body.position.set(0, 1, MZ); o.add(body);
      PORTS.forEach(x=>{ const r = rbox(8, 7, 5, 1.5, alu); r.position.set(x, -2.5, MZ+5.5); o.add(r);
        const f = mesh(extZ(rrect(10, 8.5, 1.6), 1, .1), alu); f.position.set(x, -2.5, MZ+7.8); o.add(f); });
      [-20,-8,4,16].forEach(x=>{ const rib = box(1, 9, 9.4, alu, x+6, 1, MZ); o.add(rib); });
      o.add(cylY(4.6, 3, alu, -14, 7.5, MZ));
      const fl = mesh(extY(disc(6.2, 4.2), .9, .1), alu); fl.position.set(-14, 9, MZ); o.add(fl);
      o.add(cylX(2.4, 1.6, alu, -26.6, 1, MZ)); o.add(cylX(1.6, 1.2, alu, 26.4, 2, MZ));
      P("A10", o, [0,0,0], [0,0,-14]); }
    PORTS.forEach(x=>{ const s = rrect(10, 8.5, 1.6); s.holes.push(rrect(6.4, 4.6, 1.2)); s.holes.push(circle(-3.8, 3, .45)); s.holes.push(circle(3.8, -3, .45));
      PA("A17", mesh(extZ(s, .2), M.gasket()), [x, -2.5, MZ+8.9], [x, -2.5, MZ+12]); });
    PORTS.forEach(x=>[[-4,3.2],[4,-3.2]].forEach(([dx,dy])=>PA("A9", bolt(V(0,0,1), .4, 3.5, zinc, .75), [x+dx, -2.5+dy, MZ+7.4], [x+dx, -2.5+dy, MZ-22])));
    /* aquecedor, arruela, capa */
    { const o = new THREE.Group(); o.add(hexX(1.6, 1.4, zinc)); o.add(cylX(1.1, 3, M.steel(), 2)); o.add(cylX(.4, 2.5, M.brass(), -1.8));
      PA("A18", o, [-28.2, 1, MZ], [-40, 1, MZ]); }
    PA("A13", annX(1.35, 1.1, .15, M.copper()), [-27.5, 1, MZ], [-35, 1, MZ]);
    { const o = new THREE.Group(), m = M.plastic(); const c = rbox(4, 5, 5, 1.2, m); o.add(c); o.add(box(.4, 2, 5.6, m, 1.8, -3, 0));
      PA("A1", o, [-30, 1.5, MZ], [-46, 4, MZ]); }
    PA("A15", bolt(V(0,-1,0), .3, 2, zinc, .55), [-28.3, 4.8, MZ], [-46, 10, MZ]);
    PA("A7", wrap(hexX(1.1, .9, zinc), cylX(.8, 1.2, zinc, -.8)), [27.6, 2, MZ], [34, 2, MZ]);
    /* junta e cotovelo de entrada */
    { const s = disc(6.2, 4.2); [0,2.1,4.2].forEach(a=>s.holes.push(circle(Math.cos(a)*5.2, Math.sin(a)*5.2, .45)));
      PA("A4", mesh(extY(s, .2), M.gasket()), [-14, 10, MZ], [-14, 15, MZ]); }
    { const o = new THREE.Group();
      const f = mesh(extY(disc(6.2, 4.2), .9, .1), alu); o.add(f);
      o.add(tube([[0,0,0],[0,6,0],[-3,11,.5],[-10,13.5,1],[-16,13.5,1]], 4.3, alu, 40));
      o.add(cylX(4.8, 1.2, alu, -15.5, 13.5, 1));
      PA("A5", o, [-14, 10.2, MZ], [-14, 22, MZ-6]); }
    [0,2.1,4.2].forEach(a=>PA("A3", bolt(V(0,-1,0), .4, 2.4, zinc, .75), [-14+Math.cos(a)*5.2, 11.3, MZ-Math.sin(a)*5.2], [-14+Math.cos(a)*5.2, 30, MZ-6-Math.sin(a)*5.2]));
    /* mangueira da entrada do turbo (A24) */
    { const pts = [[-31,23.7,-14],[-38,24,-12],[-44,25,-2],[-42,26,10],[-30,26,19],[-14,23,22],[-6,18,22]];
      P("A24", tube(pts, 4.4, M.hose(), 70), [0,0,0], [-6,10,6]); }
    PA("A11", clamp(4.7, "x"), [-33, 23.7, -14], [-40, 30, -14]);
    PA("A6", clamp(4.7, "x"), [-28.2, 24.6, 19.5], [-28, 38, 25]);
    PA("A6", clamp(4.7, "y"), [-8, 19.2, 22], [-6, 32, 28]);
    /* purificador de ar */
    const AX = -88, AY = 6, AZ = 0;
    { const o = new THREE.Group(), m = M.black();
      o.add(cylZ(13, 34, m, 0, 0, 2));
      for(let i=0;i<12;i++){ const r = torus(13.1, .35, m, "z"); r.position.z = -12 + i*2.2; o.add(r); }
      o.add(cylZ(13.4, 1.6, m, 0, 0, 19)); o.add(cylZ(5, 7, m, 0, -1, 23));
      o.add(cylY(5, 6, m, 0, 14.5, 6)); o.add(box(5, 4, 3, m, 0, -13.5, 10));
      const ind = cylY(1.2, 3.5, M.color(0xd8d8d0,.1,.5), 6, 11, 14); o.add(ind);
      PA("A28", o, [AX, AY, AZ], [AX, AY, AZ+18]); }
    { const o = new THREE.Group(), m = M.black();
      const sh = mesh(new THREE.CylinderGeometry(13.2, 13.2, 9, 40, 1, true).rotateX(Math.PI/2), M.color(0x2a2d30,.3,.6)); o.add(sh);
      o.add(cylZ(13.4, .8, m, 0, 0, -4.6)); o.add(cylY(2.6, 4, m, 0, -13.5, -1));
      [0,1.57,3.14,4.71].forEach(a=>{ const t = box(1.4, 1.4, 2.4, zinc, Math.cos(a)*13.6, Math.sin(a)*13.6, 3.6); o.add(t); });
      PA("A14", o, [AX, AY, AZ-19.5], [AX, AY, AZ-50]); }
    { const o = new THREE.Group(), m = M.rubber(); const l = lathe([[2.6,0],[2.6,-2],[2.2,-4],[.6,-5.6],[.2,-5.6]], m); o.add(l);
      PA("A12", o, [AX, AY-15.3, AZ-20.5], [AX, AY-30, AZ-50]); }
    PA("A8", clamp(2.75, "y"), [AX, AY-16.3, AZ-20.5], [AX, AY-24, AZ-50]);
    { const o = new THREE.Group(), pap = M.color(0xd9c27a,0,.9);
      const shape = new THREE.Shape(); const N = 72; for(let i=0;i<=N;i++){ const a = i/N*Math.PI*2, r = 10.8 + (i%2 ? .5 : 0); i ? shape.lineTo(Math.cos(a)*r, Math.sin(a)*r) : shape.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
      shape.holes.push(circle(0,0,6.6)); const p = mesh(extZ(shape, 29), pap); p.position.z = -14.5; o.add(p);
      o.add(annZ(11.4, 6.6, 1.4, rub, 0, 0, -15.9)); o.add(annZ(11.4, 6.6, 1.4, M.dark(), 0, 0, 14.5));
      PA("A26", o, [AX, AY, AZ+1], [AX, AY-40, AZ-30]); }
    { const o = new THREE.Group(); const p = cylZ(6.2, 27, M.color(0xe8e3d0,0,.8)); o.add(p); o.add(annZ(6.5, 3, 1, rub, 0, 0, -14.3));
      for(let i=0;i<6;i++){ const r = torus(6.25, .12, M.color(0x777777,.5,.5), "z"); r.position.z = -12 + i*4.8; o.add(r); }
      PA("A22", o, [AX, AY, AZ+2], [AX, AY-62, AZ-30]); }
    /* chapéu contra chuva e abraçadeira */
    { const o = new THREE.Group(), m = M.black(); o.add(cylY(5.3, 10, m, 0, 5, 0));
      const cap = rbox(14, 9, 14, 3, m); cap.position.y = 13; o.add(cap); o.add(box(12, 1, 1, m, 0, 9, 7.2));
      PA("A21", o, [AX, AY+17, AZ+6], [AX, AY+42, AZ+6]); }
    PA("A20", clamp(5.4, "y"), [AX, AY+18.5, AZ+6], [AX, AY+32, AZ+6]);
    /* duto de ar (A23), vedação e grampo */
    { const pts = [[0,0,0],[0,0,4],[6,1,6],[24,4,4],[48,6,0],[70,6,-5],[78,6,-6]];
      PA("A23", tube(pts, 4.8, M.black(), 70), [AX, AY-1, AZ+28], [AX, AY-10, AZ+28]); }
    { const o = new THREE.Group(); o.add(cylZ(5.6, 6, rub)); [-1.8,1.8].forEach(z=>{ const t = torus(5.75,.3, zinc,"z"); t.position.z = z; o.add(t); });
      PA("A25", o, [AX, AY-1, AZ+28], [AX, AY-1, AZ+38]); }
    PA("A20", clamp(5.1, "x"), [-12, AY+5, AZ+22], [-4, AY+20, AZ+40]);
    { const o = new THREE.Group(), m = M.black(); o.add(halfAnnX(5.4, 4.8, 3, true, m));
      o.add(box(3, .5, 3, m, 1.5, 0, 7)); o.add(box(3, .5, 3, m, 1.5, 0, -7));
      PA("A27", o, [-42, AY+5, AZ+28], [-42, AY+20, AZ+28]); }
    PA("A19", box(5, 2, 12, M.dark()), [-40.5, AY-1.5, AZ+28], [-40.5, AY-10, AZ+28]);
    [-6,6].forEach(z=>PA("A2", bolt(V(0,-1,0), .4, 1.6, zinc, .75), [-40.5, AY+5.8, AZ+28+z*1.15], [-40.5, AY+26, AZ+28+z*1.15]));
  }});
