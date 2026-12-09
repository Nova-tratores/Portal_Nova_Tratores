/* Conjunto Braços de Levante - Parte B — 6075 P1 */
REG({ id:"e362c86f-f370-4104-a438-a83498f184e5", modelo:"P1",
  onde:"Dentro da carcaça do levante hidráulico, embaixo do eixo oscilante: rolo encostado no came, ligações PC e DC no parafuso pivô e tirante de profundidade indo para a frente, até o carretel da válvula de controle.",
  cam:[-.7,.5,1.2],
  fonte:"Desenho do catálogo P1. Manual de Serviço Linha 6000: ligação de atuação PC e DC, pino dividido e rolo em contato com o came (p. 320-321); pontos de verificação — ângulo de 98°, giro livre das ligações, corrente de segurança DC sem dobra, mola de retorno de tração com 196 mm (p. 324). A tabela da p. 302 lista o parafuso pivô e a placa de cobertura inferior, mas os torques não vieram no texto. A carcaça, o eixo e o came são de outros desenhos e não foram repetidos.",
  numDesenho:{"A1":"1","A5":"2","A2":"3","A3":"4","A4":"5","A14":"6","A6":"7","A12":"8","A9":"9","A7":"10","A11":"11","A8":"12","A10":"13","A13":"14"},
  steps:[
    {t:"Parafuso pivô", d:"Parafuso pivô (12) com arruela Dowty M12 (13) na carcaça (p. 320).", refs:["A8","A10"]},
    {t:"Ligação PC", d:"Rolo de ligação PC (14) e atuador PC (2) no pivô; o rolo tem que encostar no came (p. 321). Passe graxa na bucha.", refs:["A13","A5"]},
    {t:"Ligação DC", d:"Ligação de acionamento DC (1) com arruela lisa (3) e contrapino (4) (p. 321).", refs:["A1","A2","A3"]},
    {t:"Tirante e molas", d:"Tirante de profundidade (9) com contrapino (10), mola do sensor (11) e mola de retorno DC (8). A mola de retorno deve ter <em>196 mm</em> (p. 324).", refs:["A9","A7","A11","A12"]},
    {t:"Corrente", d:"Corrente de segurança DC (5). Gire o braço de levante e confira que ela não dobra (p. 324).", refs:["A4"]},
    {t:"Tampa", d:"Placa de cobertura inferior (6) com os parafusos M8 (7).", refs:["A14","A6"]}],
  build(P){
    const st = () => M.steel(), zinc = () => M.zinc();
    const PV = [-8,-9,0];
    /* parafuso pivô (12) e Dowty (13) — eixo Z */
    P("A8", wrap(cylZ(.95, 13, st(), 0,0,-6.5), hexZ(1.6, 1.2, zinc())), PV, [0,0,22]);
    P("A10", annZ(1.4, .62, .25, M.color(0x2a2d30,.4,.5), 0,0,-.12), [PV[0],PV[1],.8], [0,0,16]);
    /* rolo PC (14) */
    { const o = new THREE.Group(), m = M.cast();
      const s = poly([[-1.6,-1.2],[1.6,-1.2],[2,8],[-.6,9],[-1.6,7]]); s.holes.push(circle(0,0,1)); s.holes.push(circle(.6,7.8,.6));
      const a = mesh(extZ(s, 1.2, .15), m); a.position.z = -.6; o.add(a);
      o.add(cylZ(1.8, 1.8, st(), .6, 7.8, 1.6)); o.add(cylZ(.55, 3.8, st(), .6, 7.8, .8));
      P("A13", o, [PV[0],PV[1],-4], [0,8,-6]); }
    /* atuador PC (2) */
    { const o = new THREE.Group(), m = st(); const s = poly([[-1,-1],[1,-1],[.8,9],[-.8,9]]); s.holes.push(circle(0,0,.95)); s.holes.push(circle(0,8,.5));
      o.add(mesh(extZ(s, .6, .05), m)); o.rotation.z = -.5;
      P("A5", o, [PV[0],PV[1],-6.4], [-6,0,-10]); }
    /* ligação de acionamento DC (1) */
    { const o = new THREE.Group(), m = M.cast(); const s = poly([[-1.8,-1.4],[1.8,-1.4],[2.4,6],[6,11],[4.6,12.4],[.4,7],[-1.8,1]]);
      s.holes.push(circle(0,0,1)); s.holes.push(circle(5.3,11.7,.6)); s.holes.push(circle(1.2,4.6,.5));
      const a = mesh(extZ(s, 1, .15), m); a.position.z = -.5; o.add(a); o.add(annZ(2, 1, 2, m, 0,0,-1));
      P("A1", o, [PV[0],PV[1],-1.5], [0,-2,-16]); }
    P("A2", washer(V(0,0,-1), 1.4, .98, .2, zinc()), [PV[0],PV[1],-7.0], [0,0,-24]);
    P("A3", cylY(.16, 2.2, zinc()), [PV[0],PV[1],-7.4], [0,4,-28]);
    /* tirante de profundidade (9) para a frente */
    { const o = new THREE.Group(), m = st();
      o.add(cylX(.55, 30, m, -15)); o.add(rbox(3, 2.2, 1.6, .4, m)); o.children[1].position.x = .8;
      const f = mesh(extZ((()=>{ const s = rrect(5, 2.4, .5); s.holes.push(circle(-1,0,.5)); return s; })(), 1.6, .1), m); f.position.set(-31, 0, -.8); o.add(f);
      o.add(nut(V(1,0,0), .55, .8, zinc())); o.children[3].position.x = -22;
      P("A9", o, [PV[0]-.5,PV[1]+5,-1], [-8,0,0]); }
    P("A7", cylZ(.2, 3, zinc()), [PV[0]-33,PV[1]+5,-1], [-18,0,4]);
    P("A11", wrap(rot(spring(1.4, .32, 7.5, 6, M.color(0x3d4245,.6,.4)), 0,0,90)), [PV[0]-14,PV[1]+5,-1], [-12,6,0]);
    { const o = new THREE.Group(), m = M.color(0x3d4245,.6,.4);
      o.add(rot(spring(.6, .1, 17, 34, m), 0,0,90)); o.children[0].position.x = -1.3;
      o.add(tube([[0,0,0],[-.8,.8,0],[-1.3,0,0]], .1, m)); o.add(tube([[-18.3,0,0],[-19,.8,0],[-19.6,0,0]], .1, m));
      P("A12", o, [PV[0]+1,PV[1]+1,3], [-6,-8,8]); }
    /* corrente de segurança DC (5) */
    { const o = new THREE.Group(), m = zinc(); for(let i=0;i<9;i++){ const l = torus(.7, .14, m, i%2 ? "y" : "z"); l.scale.set(1.4,1,1); l.position.x = i*1.5; o.add(l); }
      o.rotation.z = .55; P("A4", o, [PV[0]+4,PV[1]+11,-2], [10,10,-6]); }
    /* placa de cobertura inferior (6) e parafusos (7) */
    { const s = rrect(18, 12, 2); [[-7,-4],[7,-4],[-7,4],[7,4]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const g = mesh(extY(s, .6, .08), M.red()); P("A14", wrap(g), [-6,-16,0], [0,-14,0]); }
    [[-7,-4],[7,-4],[-7,4],[7,4]].forEach(([a,b])=>P("A6", bolt(V(0,1,0), .4, 2, zinc(), .7), [-6+a,-16.5,-b], [0,-22,0]));
  }});
