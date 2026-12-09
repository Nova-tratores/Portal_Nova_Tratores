/* conjunto chicote - 6075 P1 */
REG({ id:"041987b9-8456-4534-870a-718646669492", modelo:"P1", onde:"Por todo o trator: cabos da bateria e relé de partida na frente, chicote do motor ao longo do bloco, chicote principal do painel, chicotes dos para-lamas até as lanternas traseiras e chicotes do capô até os faróis.", cam:[.5,.7,1.2],
  fonte:"Disposição do chicote elétrico principal (cabos +/- da bateria, fusível maxi, relé de partida, motor de arranque, lanternas, válvula EGR, sensores): Manual de Serviço Linha 6000, p. 358. O desenho do catálogo mostra só os cabos da bateria, os suportes e o relé; os chicotes (A8, A14, A16-A19, A21, A22), o aquecedor de entrada (A20) e o adesivo refletor (A10) não aparecem no desenho e foram feitos com traçado aproximado. A bateria aparece no desenho mas não faz parte desta lista de peças, por isso não foi modelada.",
  numDesenho:{"A4":"4","A3":"7","A11":"8","A6":"9","A5":"10","A15":"12","A9":"14"},
  steps:[
    {t:"Desligar a bateria", d:"Sempre solte primeiro o cabo negativo (A7) e ligue ele por último (p. 54).", refs:["A7"]},
    {t:"Suportes", d:"Monte o suporte do chicote do motor (A13), o suporte EGR/ECU (A11), o suporte da caixa de fusíveis (A12), o suporte tipo Z (A4) e os suportes angulares (A5, A6) com parafusos M5 (A2) e porcas M6 (A3).", refs:["A13","A11","A12","A4","A5","A6","A2","A3"]},
    {t:"Chicote do motor", d:"Passe os chicotes do motor (A17, A18) pelos suportes e prenda com abraçadeiras (A15). Ligue o aquecedor de entrada (A20) no coletor de admissão e o relé de partida (A9).", refs:["A17","A18","A15","A20","A9"]},
    {t:"Chicote principal e capô", d:"Ligue o chicote principal (A14) ao painel, os chicotes do mini capuz (A21 frontal, A22 traseiro) e a cablagem trançada do farol (A16).", refs:["A14","A21","A22","A16"]},
    {t:"Para-lamas", d:"Passe os chicotes dos para-lamas direito (A8) e esquerdo (A19) até as lanternas.", refs:["A8","A19"]},
    {t:"Refletor de calor", d:"Cole o adesivo refletor de calor (A10) na região indicada perto do escapamento, protegendo o chicote.", refs:["A10"]},
    {t:"Cabos da bateria", d:"Ligue o cabo positivo (A1) no motor de partida e na bateria, depois o negativo (A7). Teste luzes e partida.", refs:["A1","A7"]}],
  build(P){
    const zn = M.zinc(), st = M.steel(), pl = M.plastic();
    const loom = (pts, r, col) => tube(pts, r, M.wire(col ?? 0x1c1c1c), Math.max(30, pts.length*16));
    const plug = (x,y,z,col) => { const c = rbox(2.4, 1.8, 2.6, .3, M.wire(col ?? 0x2b2e31)); c.position.set(x,y,z); return c; };
    const harness = (pts, r, col, plugs) => { const o = new THREE.Group(); o.add(loom(pts, r, col)); (plugs||[0, pts.length-1]).forEach(i=>o.add(plug(...pts[i]))); return o; };
    /* cabos da bateria (bateria na frente, lado esquerdo, x=-70) */
    P("A1", harness([[-70,20,14],[-64,26,14],[-50,22,18],[-30,6,20],[-6,-2,18],[4,-4,16]], .55, 0xb71c1c), [0,0,0], [0,6,6]);
    P("A7", harness([[-74,20,6],[-78,26,4],[-82,16,2],[-84,8,2]], .55, 0x111111), [0,0,0], [-4,6,-2]);
    /* suportes */
    { const o = new THREE.Group(); const s = poly([[0,0],[8,0],[8,.4],[.4,.4],[.4,3],[-4,6],[-4,6.4],[0,3.4]]); o.add(mesh(extZ(s, 3, .03), st)); P("A4", o, [-40,26,-6], [0,10,0]); }
    { const o = new THREE.Group(); o.add(box(5, .3, 2, st)); o.add(box(.3, 3, 2, st, 2.5, 1.5, 0)); P("A5", o, [-24,14,-14], [0,6,-6]); }
    { const o = new THREE.Group(); o.add(box(2, .2, .7, st)); o.add(box(.2, 1.05, .7, st, 1, .5, 0)); P("A6", o, [-56,10,-14], [0,6,-6]); }
    { const o = new THREE.Group(); [[-4],[4]].forEach(([z])=>{ o.add(box(3, 14, .5, st, 0, 0, z)); o.add(cylX(.35, 3, zn, 2, 4, z)); o.add(cylX(.35, 3, zn, 2, -4, z)); }); o.add(box(3, 1, 8.5, st, 0, -7, 0));
      P("A11", o, [-36,18,-18], [0,0,-12]); }
    [[-34.2,22,-22],[-34.2,14,-22],[-34.2,22,-14],[-34.2,14,-14]].forEach(p=>P("A3", nut(V(1,0,0), .32, .5, zn), p, [6,0,-12]));
    { const s = rrect(14, 10, 1); s.holes.push(circle(-5,3,.3)); s.holes.push(circle(5,3,.3)); const o = wrap(mesh(extY(s, .3, .03), st), box(14, 4, .3, st, 0, -2, 5));
      P("A12", o, [6,30,-16], [0,8,-6]); }
    [[1,31,-19],[11,31,-19]].forEach(p=>P("A2", bolt(V(0,-1,0), .25, 2.7, zn, .45), p, [0,14,-6]));
    { const o = new THREE.Group(); o.add(tube([[-30,0,0],[-10,0,0],[0,6,0],[14,6,0],[20,0,0]], .4, st, 30)); for(let i=0;i<4;i++) o.add(box(1.6, 3, .4, st, -24+i*12, -1.5, 0));
      P("A13", o, [-36,4,-20], [0,-6,-10]); }
    /* chicotes */
    P("A17", harness([[4,6,-18],[-10,6,-20],[-30,4,-20],[-50,6,-18],[-64,8,-14]], .9, 0x1c1c1c, [0,2,4]), [0,0,0], [0,-4,-8]);
    P("A18", harness([[4,14,-14],[-14,18,-16],[-36,20,-18],[-52,22,-12],[-60,26,-4]], .6, 0x262626, [0,2,4]), [0,0,0], [0,6,-10]);
    P("A14", harness([[30,-14,0],[18,-14,-4],[8,-12,-9],[0,-6,-12],[-4,10,-14]], 1.1, 0x1c1c1c, [0,2,4]), [0,0,0], [8,8,0]);
    P("A21", harness([[0,40,0],[-30,42,0],[-70,44,0],[-100,44,0],[-118,40,0]], .7, 0x1c1c1c), [0,0,0], [-6,10,0]);
    P("A22", harness([[0,40,4],[-2,20,4],[-3,2,4],[-1,-12,4]], .7, 0x1c1c1c), [0,0,0], [6,10,4]);
    P("A16", harness([[-118,40,0],[-124,38,6],[-128,36,12]], .45, 0x37474f), [0,0,0], [-6,4,8]);
    P("A8", harness([[6,-12,-4],[30,-14,-20],[60,-14,-38],[100,-12,-52],[130,-1,-56],[142,1,-72],[144,2,-79]], .6, 0x1c1c1c), [0,0,0], [6,4,-10]);
    P("A19", harness([[6,-12,4],[30,-14,20],[60,-14,38],[100,-12,52],[130,-1,56],[142,1,72],[144,2,79]], .6, 0x1c1c1c), [0,0,0], [6,4,10]);
    /* aquecedor de entrada (flange com grade no coletor de admissão) */
    { const o = new THREE.Group(); const s = rrect(9, 7, 1.4); s.holes.push(circle(0,0,2.6)); o.add(mesh(extZ(s, .6, .05), zn));
      for(let i=-2;i<=2;i++) o.add(box(.2, 5, .4, M.color(0x8d6e63,.6,.4), i*1, 0, .3)); o.add(cylZ(.4, 2, M.copper(), 3.4, 2.6, 1.2));
      P("A20", o, [-40,30,-12], [0,10,0]); }
    /* relé de partida */
    { const o = new THREE.Group(); o.add(rbox(2.8, 3, 2.8, .3, M.color(0x222222,.1,.6))); o.add(box(4, .3, 1.2, pl, 0, -1.6, 0)); P("A9", o, [-54,12,-14], [0,8,-4]); }
    /* abraçadeiras no chicote do motor */
    [[-18,6,-20],[-40,5,-19.5]].forEach(p=>P("A15", torus(1.2, .2, M.plastic(), "x"), p, [0,-6,-8]));
    /* adesivo refletor de calor */
    { const d = decal(20, 12, (x,w,h)=>{ const g = x.createLinearGradient(0,0,w,h); g.addColorStop(0,"#d9d9d9"); g.addColorStop(1,"#9e9e9e"); x.fillStyle=g; x.fillRect(0,0,w,h); }, {fallback:0xbdbdbd, metal:.8, rough:.3, transparent:false});
      P("A10", d, [-20,24,-24], [0,0,-10]); }
  }});
