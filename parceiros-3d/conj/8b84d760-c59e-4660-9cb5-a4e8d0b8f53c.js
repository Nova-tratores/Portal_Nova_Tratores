/* interruptores e sensores - 6075 P1 */
REG({ id:"8b84d760-c59e-4660-9cb5-a4e8d0b8f53c", modelo:"P1", onde:"Peças espalhadas pelo trator: chaves e interruptores no painel e na coluna de direção, interruptores dos pedais e da TDP embaixo da plataforma, sensores no motor e no tanque. Aqui aparecem agrupadas por região.", cam:[.3,.6,1.3],
  fonte:"Lista de interruptores e sensores do trator e disposição no chicote: Manual de Serviço Linha 6000, p. 357-364 (interruptor de pressão do óleo, sensor de temperatura do líquido, sensor de nível de combustível, sensor de obstrução do filtro de ar, interruptor de neutro, interruptor combinado na coluna). Sensor de temperatura (latão): 27 ± 3 Nm (p. 79, conferir: a tabela tem os valores fora de ordem). Demais torques não constam no manual. Peças mostradas agrupadas, não na posição exata do trator.",
  numDesenho:{"A2":"3","A9":"9","A12":"12","A8":"15","A5":"7"},
  steps:[
    {t:"Painel", d:"Chave de partida (A6) e interruptor de partida (A17) no painel; interruptor do pisca-alerta (A2) encaixado sob pressão. O interruptor combinado da coluna (A22 / A11) fica preso com parafusos M4 x 20 (A5) e arruelas M4 (A23).", refs:["A6","A17","A2","A22","A11","A5","A23"]},
    {t:"Pedais e TDP", d:"Interruptor do freio (A7), da embreagem de 4 vias (A18), de neutro (A15) e da TDP (A16) no suporte (A8), preso com parafusos M5 (A1).", refs:["A7","A18","A15","A16","A8","A1"]},
    {t:"Motor", d:"Sensor de temperatura (A10) com a arruela (A21): <em>27 ± 3 Nm</em> (p. 79, conferir). Interruptor de pressão do óleo (A14). Sensor de fase (A9) com parafuso Allen M6 (A3) e arruela (A19).", refs:["A10","A21","A14","A9","A3","A19"]},
    {t:"Filtro de ar", d:"Indicador de restrição (A4) na saída do filtro de ar.", refs:["A4"]},
    {t:"Tanque e maxifusível", d:"Sensor de nível (A12) no tanque. Suporte do maxifusível (A20) com o parafuso M10 x 20 (A13).", refs:["A12","A20","A13"]},
    {t:"Testar", d:"Ligue a chave: confira as luzes do painel (pressão do óleo, carga, neutro, TDP), o medidor de combustível e a temperatura. O motor só pode dar partida em neutro e com a embreagem pisada.", refs:["A6","A15","A18"]}],
  build(P){
    const zn = M.zinc(), br = M.brass(), pl = M.plastic(), st = M.steel(), blk = M.black();
    const conn = (x) => { const c = rbox(2.2, 1.8, 2.2, .3, pl); c.position.x = x; return c; };
    /* interruptor de pino (pedais), eixo X, pino para +X */
    const plunger = (col) => { const o = new THREE.Group(); o.add(hexX(1.3, 1, zn)); o.add(cylX(.9, 2.6, zn, 1.8)); o.add(cylX(.45, 1.6, col || pl, 3.9)); o.add(cylX(.9, 1.6, pl, -1.3)); o.add(conn(-3)); return o; };
    /* sensor rosqueado, eixo Y, rosca para baixo */
    const sensor = (len) => { const o = new THREE.Group(); o.add(hexY(1.2, 1, br)); o.add(cylY(.6, len, br, 0, -.5-len/2, 0)); o.add(cylY(.9, 1.4, pl, 0, 1.2, 0)); const c = conn(0); c.position.y = 2.6; o.add(c); return o; };
    /* --- painel (y = 30) --- */
    { const o = new THREE.Group(); o.add(cylZ(1.6, 1, zn, 0,0,.5)); o.add(cylZ(1.3, 5, M.dark(), 0,0,-2.5)); o.add(cylZ(1.1, .3, M.color(0x888888,.6,.4),0,0,1.1)); o.add(box(.3, 1.4, 1, st, 0,0,1.4));
      [[-.6],[.6]].forEach(([x])=>o.add(box(.3, 1, 1.4, br, x, 0, -5.6)));
      P("A6", o, [-10,30,0], [0,0,10]); }
    { const o = new THREE.Group(); o.add(cylZ(1.4, .8, pl, 0,0,.4)); o.add(cylZ(1, 4, pl, 0,0,-2)); o.add(cylZ(.7, .8, M.color(0x2e7d32,.1,.5), 0,0,1)); P("A17", o, [-4,30,0], [0,0,10]); }
    { const o = new THREE.Group(); o.add(rbox(2.4, 4.4, 5, .2, pl)); o.children[0].position.z = -2.5;
      const f = box(2.9, 4.9, .4, pl, 0,0,.2); o.add(f);
      const d = decal(2, 3.8, (x,w,h)=>{ x.fillStyle="#c62828"; x.fillRect(0,0,w,h); x.strokeStyle="#fff"; x.lineWidth=w*.07; x.beginPath(); x.moveTo(w/2,h*.62); x.lineTo(w*.2,h*.9); x.lineTo(w*.8,h*.9); x.closePath(); x.stroke(); }, {fallback:0xc62828}); d.position.z = .42; o.add(d);
      P("A2", o, [2,30,0], [0,0,10]); }
    /* interruptor combinado da coluna (A22) e conjunto chave combinada (A11) */
    { const o = new THREE.Group(); o.add(rbox(6, 5, 6, .8, pl)); o.add(tube([[2.8,0,0],[8,0,1],[14,1,2]], .5, pl, 12)); const k = cylX(.8, 2.4, M.color(0xdddddd,.1,.5), 15); o.add(k);
      o.add(box(.4, 6, 4, st, -3.2, 0, 0)); P("A22", o, [14,30,0], [0,6,10]); }
    { const o = new THREE.Group(); o.add(rbox(5, 4, 4, .6, pl)); o.add(cylY(1.2, 3, pl, 0, 3, 0)); o.add(tube([[2.4,0,0],[6,-1,0],[10,-1,0]], .45, pl, 10)); P("A11", o, [28,30,0], [6,6,10]); }
    [[-3,1.6],[-3,-1.6]].forEach(([dx,dz])=>{ P("A5", bolt(V(1,0,0), .2, 2, zn, .35), [14+dx-1.2,31.5,dz], [-6,6,10]); P("A23", washer(V(1,0,0), .45, .22, .08, zn), [14+dx-.9,31.5,dz], [-4,6,10]); });
    /* --- pedais e TDP (y = 12) --- */
    { const s = poly([[0,0],[10,0],[10,1],[1,1],[1,7],[0,7]]); s.holes.push(circle(5,.5,.3)); const o = wrap(mesh(extZ(s, 4, .05), st));
      [[3],[7]].forEach(([x])=>{ const h = cylY(1.35, .4, st, x, 1.2, 2); o.add(h); });
      P("A8", o, [-14,10,-2], [0,-4,0]); }
    [[-12],[-6]].forEach(([x])=>P("A1", bolt(V(0,-1,0), .25, 1.5, zn, .45), [x,11.4,-2.6], [0,6,-6]));
    P("A16", rot(plunger(), 0,0,90), [-11,13,0], [0,6,0]);
    P("A7", plunger(M.color(0xe0e0e0,.1,.5)), [0,12,0], [0,0,6]);
    P("A15", plunger(), [10,12,0], [0,0,6]);
    { const o = plunger(); o.add(conn(-3)); o.children[o.children.length-1].position.set(-3,0,2.4); P("A18", o, [20,12,0], [0,0,6]); }
    /* --- motor (y = -6) --- */
    P("A10", sensor(2.4), [-12,-6,0], [0,6,0]);
    P("A21", washer(V(0,1,0), 1.5, .83, .2, M.copper()), [-12,-6.6,0], [0,-2,0]);
    P("A14", sensor(1.6), [-4,-6,0], [0,6,0]);
    { const o = new THREE.Group(); o.add(cylY(.9, 3, pl, 0, -1.5, 0)); o.add(rbox(3, 2.2, 2.4, .4, pl)); o.children[1].position.set(.6,1,0);
      const ear = mesh(extY((()=>{ const s = rrect(5, 2, .9, 1.5, 0); s.holes.push(circle(3,0,.35)); return s; })(), .5, .05), pl); o.add(ear); o.add(conn(2.6)); o.children[3].position.y = 1.2;
      P("A9", o, [6,-6,0], [0,6,0]); }
    P("A3", bolt(V(0,-1,0), .3, 1.6, zn, .5), [9,-5.2,0], [0,10,0]);
    P("A19", washer(V(0,1,0), .6, .32, .12, zn), [9,-5.4,0], [0,8,0]);
    { const o = new THREE.Group(); o.add(lathe([[0,0],[1.5,0],[1.6,3],[1.2,3.4],[0,3.5]], M.color(0x4a4d50,.1,.6), 24)); o.add(cylY(.6, 1.6, pl, 0, -.8, 0)); o.add(box(2.2, 2.4, .8, pl, 1.6, 1, 0)); o.add(cylY(.9, .5, M.color(0xc62828,.1,.4), 0, 3.6, 0));
      P("A4", o, [16,-7,0], [0,6,0]); }
    /* --- tanque e maxifusível (y = -24) --- */
    { const o = new THREE.Group(); o.add(cylY(3.2, .4, zn)); for(let i=0;i<5;i++){ const a = i/5*Math.PI*2; o.add(cylY(.25, .4, zn, Math.cos(a)*2.6, .3, Math.sin(a)*2.6)); }
      o.add(cylY(1, 1.4, pl, 0, .9, 0)); o.add(tube([[0,-.2,0],[0,-10,0],[1,-14,0],[3,-18,1]], .2, st, 20)); o.add(cylY(.7, 2, pl, 0, -11, 0)); o.add(cylZ(1, 3.4, pl, 3.4, -18.5, 1));
      P("A12", o, [-10,-18,0], [0,8,0]); }
    { const o = new THREE.Group(); o.add(box(8, .4, 5, st)); o.add(box(8, 5, .4, st, 0, 2.5, -2.3)); o.add(rbox(5, 2.4, 3, .3, M.color(0x1a1a1a,.1,.6))); o.children[2].position.set(0,1.4,.2);
      o.add(box(3, .8, 1.6, M.color(0xd32f2f,.1,.4), 0, 3, .2));
      P("A20", o, [10,-24,0], [0,-4,6]); }
    P("A13", bolt(V(0,0,-1), .5, 2, zn, .85), [10,-21,-1.9], [0,-4,-6]);
  }});
