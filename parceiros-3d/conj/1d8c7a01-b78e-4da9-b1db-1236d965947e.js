/* Conjunto Acelerador de Pé — 6075 P1 */
REG({ id:"1d8c7a01-b78e-4da9-b1db-1236d965947e", modelo:"P1",
  onde:"Plataforma do operador, lado direito, à direita dos pedais de freio: pedal com suporte e articulação embaixo do piso; o cabo segue para a frente até o suporte pivô e a alavanca no motor.",
  cam:[.4,.6,-1.2],
  fonte:"Desenho do catálogo P1. O Manual de Serviço Linha 6000 só cita o acelerador manual e de pedal (p. 6-8), a verificação do pedal antes de ligar (p. 43) e o cabo preso como causa de falha (p. 90 e 92): sem passos nem torques do conjunto; a ordem segue o desenho. Os números do desenho estão muito pequenos: só o pedal de borracha (1), os parafusos (2) e o cabo (13) foram ligados com segurança. Medidas e traçado do cabo estimados.",
  numDesenho:{"A1":"1","A2":"2","A17":"13"},
  steps:[
    {t:"Suporte", d:"Conjunto suporte (A5) no piso da plataforma com os parafusos flangeados M8x20 (2).", refs:["A5","A2"]},
    {t:"Pedal", d:"Pedal do acelerador (A3) no suporte com o pino 5,7 x 20 (A6), arruela plana (A7) e contrapino (A4). Base de borracha (1) por cima.", refs:["A3","A6","A7","A4","A1"]},
    {t:"Haste e mola", d:"Haste de conexão do pedal (A16) até a articulação (A8), com a mola do acelerador (A18), arruela (A14) e contrapino (A13).", refs:["A16","A8","A18","A14","A13"]},
    {t:"Tirante e junta esférica", d:"Tirante de conexão (A10) com a junta esférica (A12), porca de náilon M10 (A9) e porca flangeada M10 (A11).", refs:["A10","A12","A9","A11"]},
    {t:"Cabo e motor", d:"Cabo do acelerador de pé (13) até o suporte pivô (A15) e o conjunto do acelerador de pé (A19) no motor. Confira se o pedal volta sozinho e se o cabo não fica preso (p. 43 e 92).", refs:["A17","A15","A19"]}],
  build(P){
    const st = () => M.steel(), zinc = () => M.zinc(), blk = () => M.black();
    /* suporte (A5) no piso */
    { const o = new THREE.Group(), m = blk();
      o.add(rbox(14, .5, 9, .2, m)); [-3.2,3.2].forEach(z=>{ const p = mesh(extZ((()=>{ const s = poly([[-6,0],[4,0],[2,7],[-2,7]]); s.holes.push(circle(0,5,.35)); return s; })(), .4, .05), m); p.position.z = z-.2; o.add(p); });
      P("A5", o, [0,0,0], [0,-10,0]); }
    [[-5,-3],[5,3]].forEach(([x,z])=>P("A2", bolt(V(0,-1,0), .4, 2, zinc(), .7), [x,.6,z], [0,-4,0]));
    /* pedal (A3) e base de borracha (1) */
    { const o = new THREE.Group(), m = blk();
      o.add(annZ(.9, .3, 6, m, 0, 0, -3));
      o.add(tube([[0,0,0],[-6,4,0],[-14,9,0]], .6, m));
      const pl = rbox(9, .5, 6, .3, m); pl.position.set(-16, 10, 0); pl.rotation.z = .55; o.add(pl);
      o.add(box(.5, 5, .8, m, 2, -2.5, 0));
      P("A3", o, [0,5,0], [0,12,0]); }
    { const o = rbox(10, .9, 7, .35, M.rubber()); o.rotation.z = .55; for(let i=0;i<5;i++){ const r = box(.3, .4, 6, M.rubber(), -4+i*2, .6, 0); o.add(r); }
      P("A1", o, [-16.4,15.7,0], [-4,22,0]); }
    P("A6", wrap(cylZ(.285, 8, st()), cylZ(.5, .3, st(), 0, 0, 4.1)), [0,5,0], [0,12,-14]);
    P("A7", washer(V(0,0,-1), .65, .32, .16, zinc()), [0,5,-3.9], [0,12,-18]);
    P("A4", cylY(.1, 1.6, zinc()), [0,5,-4.3], [0,14,-21]);
    /* haste (A16), mola (A18), articulação (A8) */
    P("A16", tube([[0,0,0],[0,-6,0],[-1,-9,0],[6,-10,0],[14,-10,0]], .3, st()), [2,2.5,0], [6,-6,-8]);
    P("A18", wrap(rot(spring(.5, .09, 7, 14, st()), 0,0,-90)), [5,-3.5,2], [6,-10,8]);
    { const o = new THREE.Group(), m = blk(); const s = poly([[-1,-1],[1,-1],[1.2,8],[-1.2,8]]); s.holes.push(circle(0,0,.45)); s.holes.push(circle(0,7,.4));
      o.add(mesh(extZ(s, .5, .05), m)); o.add(annZ(1.1, .45, 2, m, 0, 0, -1));
      P("A8", o, [16,-7.5,0], [14,-8,0]); }
    P("A14", washer(V(0,0,-1), .8, .35, .1, zinc()), [16,-7.5,-1.1], [14,-8,-6]);
    P("A13", cylY(.1, 1.4, zinc()), [16,-7.5,-1.4], [14,-6,-9]);
    /* tirante (A10), junta esférica (A12), porcas */
    P("A10", wrap(cylX(.4, 14, st(), -7)), [15.5,-.5,0], [10,6,0]);
    P("A12", wrap(sphere(1.1, st()), cylX(.6, 2.5, st(), -1.5), cylY(.5, 2, st(), 0, -1.4, 0)), [2,-.5,0], [-4,6,0]);
    P("A9", nut(V(0,-1,0), .5, .9, M.color(0x9aa0a4,.6,.4)), [2,-2.9,0], [-4,0,0]);
    P("A11", nut(V(1,0,0), .5, .8, zinc()), [3.8,-.5,0], [-2,6,0]);
    /* cabo (13) para a frente, até o motor */
    { const o = new THREE.Group();
      o.add(tube([[16,0,0],[12,-4,-1],[0,-6,-2],[-24,-6,0],[-34,4,2],[-50,20,4],[-74,24,5],[-84,24,5]], .45, M.black(), 120));
      o.add(cylX(.7, 4, zinc(), 18)); o.add(cylX(.7, 4, zinc(), -86, 24, 5));
      P("A17", o, [0,-.5,0], [0,8,-8]); }
    /* suporte pivô (A15) e conjunto do acelerador de pé (A19) no motor */
    { const o = new THREE.Group(), m = M.dark();
      const s = rrect(1, 1, .1); const p = rbox(.5, 12, 9, .2, m); o.add(p);
      const f = rbox(5, .5, 9, .2, m); f.position.set(2.5, -6, 0); o.add(f);
      o.add(cylZ(.6, 3, st(), -.8, 3, -2));
      P("A15", o, [-92,23.5,6], [-10,0,0]); }
    { const o = new THREE.Group(), m = st(); const s = poly([[-.9,-.9],[.9,-.9],[.7,7],[-.7,7]]); s.holes.push(circle(0,0,.6)); s.holes.push(circle(0,6,.3));
      o.add(mesh(extZ(s, .4, .05), m)); o.rotation.z = Math.PI*.55;
      o.add(tube([[0,0,0],[0,0,-3],[2,0,-6]], .25, m));
      P("A19", o, [-92.9,26.5,3.5], [-18,4,-6]); }
  }});
