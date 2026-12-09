/* conjunto direção (coluna, volante, pedais e coberturas) - 6075 P1 */
REG({ id:"445c1dca-8c38-4ce5-b96f-0116f6e81ba0", modelo:"P1", onde:"Posto do operador, na frente do assento: suporte principal no piso da plataforma, coluna e volante, pedal da embreagem à esquerda e os dois pedais de freio à direita.", cam:[1.1,.55,1],
  fonte:"Folga livre do pedal da embreagem X = 28,5 mm e do pedal de freio 20 a 25 mm: Manual de Serviço Linha 6000, p. 63. A direção é hidrostática, sem ligação mecânica com as rodas (p. 392). O manual não traz a montagem da coluna e dos pedais; os demais passos seguem o desenho. Volante de cerca de 42 cm e alturas estimadas pelas fotos do 6075. Pesquisa de fotos na web não achou imagens úteis desta área.",
  numDesenho:{"A1":"1","A7":"2","A14":"3","A13":"4","A9":"5","A2":"6","A3":"8","A8":"9","A6":"10","A22":"11","A19":"12","A20":"16","A23":"20"},
  alias:{"A11":["A21"], "A12":["A2"]},
  steps:[
    {t:"Suporte principal", d:"Fixe o suporte principal (A1) na plataforma com os parafusos M12 (A16) e o parafuso M10 x 70 (A23). Monte o suporte da coluna fixa (A15).", refs:["A1","A16","A23","A15"]},
    {t:"Pedais de freio", d:"No eixo do lado direito: espaçador (A3), pedal de freio esquerdo (A6) com mola (A8), pedal de freio direito (A22) com mola (A19), arruela (A13) e anel trava (A14).", refs:["A3","A6","A8","A22","A19","A13","A14"]},
    {t:"Pedal da embreagem", d:"No lado esquerdo: pedal da embreagem (A2), arruela (A13) e anel trava (A14). Ligue o conjunto de ligação da embreagem (A20) com o pino (A18).", refs:["A2","A13","A14","A20","A18"]},
    {t:"Coluna", d:"Instale a coluna de direção (A21) no suporte e o vedador de pó (A9) no topo. Prenda o grampo (A28).", refs:["A21","A9","A28"]},
    {t:"Volante", d:"Monte o volante (A7) no eixo da coluna e a coifa central (A30).", refs:["A7","A30"]},
    {t:"Coberturas", d:"Coloque a cobertura da direção (A10), a cobertura inferior (A5), a capa da coluna (A4) e a capa de cima (A24) com os parafusos M6 (A17, A26) e as arruelas especiais (A31).", refs:["A10","A5","A4","A24","A17","A26","A31"]},
    {t:"Tampas", d:"Tampa combinada (A29), tampa da vigia (A27) e fole do acelerador de mão (A25).", refs:["A29","A27","A25"]},
    {t:"Regular", d:"Confira a folga livre: embreagem <em>28,5 mm</em>; freios <em>20 a 25 mm</em> (p. 63).", refs:["A2","A6","A22"]}],
  loff:{"A7":[0,6,0]},
  build(P){
    const st = M.steel(), zn = M.zinc(), red = M.red(), blk = M.black(), pl = M.plastic(), cast = M.cast();
    const SH = [-10, 36];  /* eixo dos pedais (x, y) */
    const tilt = -22*Math.PI/180;  /* coluna inclinada para trás */
    const colTop = [12, 86, 0];
    /* A1 suporte principal */
    { const o = new THREE.Group();
      o.add(box(16, 1, 24, cast, -7, .5, 0));
      [-9, 9].forEach(z=>{ const s = poly([[-12,0],[-2,0],[4,44],[2,48],[-12,24]]); const m = mesh(extZ(s, .8, .1), cast); m.position.set(0,0,z-.4); o.add(m); });
      o.add(box(16, 1, 18, cast, 7, 46, 0));
      o.add(cylZ(1.6, 46, st, SH[0], SH[1], 0));
      o.add(box(4, 6, 18, cast, SH[0], SH[1], 0));
      P("A1", o, [0,0,0], [0,0,0]); }
    [[-6,8],[6,8],[-6,-8],[6,-8]].forEach(([x,z])=>P("A16", bolt(V(0,-1,0), .6, 3, zn, 1), [x,1.4,z], [0,-14,0]));
    P("A23", bolt(V(0,0,-1), .5, 7, zn, .85), [3,30,11], [0,0,14]);
    P("A15", wrap(box(14, .6, 14, st, 0,0,0), box(14, 4, .6, st, 0, 2, 6.8)), [7,47.3,0], [0,5,0]);
    /* pedal genérico */
    const pedal = (len, back, padW, m) => { const o = new THREE.Group();
      o.add(cylZ(2.2, 5, m)); o.add(tube([[0,-1.5,0],[2,-12,0],[back*.6,-len*.7,0],[back,-len,0]], .9, m, 30));
      const pad = mesh(extY(rrect(8, padW, 1.2), 1.4, .2), blk); pad.position.set(back+1.5, -len-.5, 0); pad.rotation.z = 1.0; o.add(pad);
      for(let i=0;i<3;i++){ const r = box(.4, 6.4, padW-1, M.rubber(), back+2.6-i*.9, -len-.6+i*1.6*0, 0); r.rotation.z = 1.0-Math.PI/2; r.position.set(back+2.3+Math.cos(1.0)*(-2+i*2), -len-.5+Math.sin(1.0)*(-2+i*2), 0); o.add(r); }
      return o; };
    P("A2", pedal(23, 22, 8, st), [SH[0],SH[1],20], [0,0,12]);
    P("A6", pedal(22, 23, 7, st), [SH[0],SH[1],-13], [0,0,-8]);
    { const o = pedal(22, 23, 7, st); /* trava que une os dois pedais de freio */ const t = new THREE.Group(); t.add(box(1.2, .6, 9.5, M.zinc(), 0, 0, 4)); t.add(box(1.2, 1.6, .6, M.zinc(), 0, .8, 8.6)); t.position.set(17, -16, 0); o.add(t);
      P("A22", o, [SH[0],SH[1],-22], [0,0,-16]); }
    P("A3", cylZ(1.9, 2.1, st), [SH[0],SH[1],-10], [0,0,-4]);
    P("A8", rot(spring(2.6, .25, 2, 4, M.color(0x3d4246,.6,.4)), 90,0,0), [SH[0],SH[1],-17.5], [0,0,-12]);
    P("A19", rot(spring(2.6, .25, 2, 4, M.color(0x3d4246,.6,.4)), 90,0,0), [SH[0],SH[1],-25.5], [0,0,-20]);
    P("A13", washer(V(0,0,1), 2.2, 1.43, .25, zn), [SH[0],SH[1],22.7], [0,0,18]);
    P("A13", washer(V(0,0,1), 2.2, 1.43, .25, zn), [SH[0],SH[1],-24.7], [0,0,-26]);
    P("A14", torus(1.45, .1, zn, "z"), [SH[0],SH[1],23.1], [0,0,22]);
    P("A14", torus(1.45, .1, zn, "z"), [SH[0],SH[1],-25.1], [0,0,-30]);
    /* A20 ligação da embreagem e A18 pino */
    P("A20", wrap(tube([[0,0,0],[-6,-10,0],[-18,-30,1]], .6, st, 20), box(1.6,2.4,1.4, st, -18.5,-31,1)), [SH[0]+1,SH[1]-8,23], [-10,-6,8]);
    P("A18", wrap(cylZ(.5, 3, zn), cylZ(.8,.3,zn,0,0,1.6)), [SH[0]+1,SH[1]-8,23], [-6,0,10]);
    /* A21 coluna de direção (unidade de controle embaixo) */
    { const o = new THREE.Group();
      o.add(box(12, 9, 12, cast, 0, 4.5, 0));
      [[4,4],[-4,4],[4,-4],[-4,-4]].forEach(([x,z])=>o.add(cylX(.9, 2.2, M.brass(), 7, 3+(x>0?2:0), z)));
      const c = new THREE.Group(); c.add(cylY(3.2, 34, st, 0, 17, 0)); c.add(cylY(1.1, 6, st, 0, 37, 0)); c.rotation.z = tilt; c.position.y = 9; o.add(c);
      P("A21", o, [7,47.6,0], [0,6,0]); }
    const topL = (d) => { const a = tilt; return [7 - Math.sin(a)*(9/Math.cos(a)*0 + d) , 47.6 + 9 + Math.cos(a)*d, 0]; };
    const T1 = topL(34.5), T2 = topL(39);
    P("A9", rot(torus(1.6, .45, M.rubber()), 0,0,-22), T1, [0,6,0]);
    /* A7 volante */
    { const o = new THREE.Group(), rim = M.color(0x1f2224, 0, .6);
      const r = torus(20, 1.4, rim, "y"); o.add(r);
      o.add(cylY(4, 4, blk, 0, 1, 0));
      for(let i=0;i<3;i++){ const a = i/3*Math.PI*2 + Math.PI/2; o.add(tube([[Math.cos(a)*3.5,1.5,Math.sin(a)*3.5],[Math.cos(a)*12,1,Math.sin(a)*12],[Math.cos(a)*19.5,0,Math.sin(a)*19.5]], 1.1, rim, 12)); }
      o.rotation.z = tilt; P("A7", o, T2, [6,18,0]); }
    { const c = lathe([[0,0],[3.8,0],[3.4,1.4],[0,2]], blk, 28); c.rotation.z = tilt;
      const lg = decal(4, 4, (x,w,h)=>{ x.fillStyle="#c41a12"; x.beginPath(); x.arc(w/2,h/2,w*.4,0,7); x.fill(); }, {fallback:0xc41a12}); lg.rotation.set(-Math.PI/2,0,0); lg.position.y = 2.05; const g = wrap(lg); g.rotation.z = tilt;
      P("A30", wrap(c, g), [T2[0]-Math.sin(tilt)*3, T2[1]+Math.cos(tilt)*3, 0], [8,26,0]); }
    /* coberturas */
    { const o = rbox(20, 30, 22, 3, red); o.rotation.z = tilt*.6; P("A10", o, [9,64,0], [16,4,0]); }
    { const o = rbox(22, 18, 24, 2.5, red); P("A5", o, [6,38,0], [16,-6,0]); }
    { const o = lathe([[4.2,0],[4,6],[3.6,9],[0,9.2]], pl, 28); o.rotation.z = tilt; P("A4", o, topL(28), [10,8,0]); }
    { const s = new THREE.Shape(); s.moveTo(-14,0); s.lineTo(14,0); s.absarc(0,0,14,0,Math.PI,false);
      const m = mesh(extY(s, 2.5, .6), red); m.rotation.y = Math.PI/2; const g = wrap(m); g.rotation.z = tilt*.5; P("A24", g, [2,79,0], [-6,14,0]); }
    { const o = wrap(rbox(7, 1.5, 7, .6, pl), cylY(2.4, .4, M.dark(), 0, .8, 0)); P("A29", o, [-2,81.8,0], [-4,20,0]); }
    [[-4.5,3],[-4.5,-3],[.5,3],[.5,-3]].forEach(([x,z])=>P("A26", bolt(V(0,-1,0), .3, 1.6, zn, .5), [x,82.6,z], [-4,24,0]));
    [[1,64,11.2],[13,64,11.2],[1,64,-11.2],[13,64,-11.2]].forEach(([x,y,z])=>{ const s = z>0?1:-1;
      P("A17", bolt(V(0,0,-s), .3, 2.5, zn, .5), [x,y,z+s*.4], [16,4,s*8]);
      P("A31", washer(V(0,0,s), .6, .32, .12, zn), [x,y,z+s*.05], [16,4,s*6]); });
    P("A27", wrap(cylX(2, .6, pl), cylX(1.5,.5,M.dark(),.4)), [19.5,62,0], [10,4,0]);
    { const o = new THREE.Group(); const b = new THREE.Shape(); b.absellipse(0,0,3.6,2.6,0,Math.PI*2); b.holes.push(circle(0,0,.8));
      const m = mesh(extZ(b, .8, .2), M.rubber()); o.add(m); P("A25", o, [8,66,-11.6], [0,0,-10]); }
    { const o = new THREE.Group(); o.add(box(4, .4, 2, st, 0,0,0)); o.add(box(.4, 3, 2, st, 2,-1.5,0)); o.add(torus(1, .2, st, "z"));
      P("A28", o, [4,55,4], [8,0,10]); }
  }});
