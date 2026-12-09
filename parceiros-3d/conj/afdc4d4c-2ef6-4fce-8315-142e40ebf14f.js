/* Conjunto Braços de Levante - Parte A — 6075 P1 */
REG({ id:"afdc4d4c-2ef6-4fce-8315-142e40ebf14f", modelo:"P1",
  onde:"Dentro e dos lados da carcaça do levante hidráulico, em cima do compartimento traseiro: eixo oscilante atravessado com os braços de levante nas pontas; cilindro e êmbolo à frente do eixo, empurrando o braço oscilante pela biela.",
  cam:[.9,.6,1.2],
  fonte:"Desenho do catálogo P1. Manual de Serviço Linha 6000: eixo oscilante 57,150-57,100 mm e bucha 57,252-57,201 mm (p. 299); montagem da unidade hidráulica com fotos (p. 314 a 318): parafuso do came 20-21 Nm e parafuso do braço oscilante 20-25 Nm (p. 316). A carcaça do levante é de outro desenho (Conjunto Hidráulico - Parte A) e não foi repetida. O braço oscilante (24 no desenho) não tem código na lista: foi desenhado junto com o eixo oscilante. Eixo oscilante MSTAR (A21) tratado como código alternativo do eixo (A22). Sem fotos úteis na web.",
  numDesenho:{"A9":"3","A2":"5","A16":"10","A10":"11","A30":"30","A29":"31","A28":"29","A13":"17","A20":"18","A23":"26","A25":"27","A31":"32","A12":"21","A19":"20","A22":"22","A33":"25"},
  alias:{"A21":["A22"]},
  steps:[
    {t:"Buchas", d:"Passe óleo nas buchas de bronze (A1) e nas buchas do eixo (A3) e prense-as na carcaça dos dois lados (p. 314).", refs:["A1","A3"]},
    {t:"Braço oscilante e came", d:"Coloque o braço oscilante e o came sinterizado (10) dentro da carcaça e passe o eixo oscilante (22) por eles (p. 315). Parafuso do came (11): <em>20-21 Nm</em>; parafuso do braço oscilante (25): <em>20-25 Nm</em> (p. 316).", refs:["A22","A16","A10","A33"]},
    {t:"Vedação das pontas", d:"Espaçador (A6), anel O 56x7,5 (A5) com graxa e retentor (5) batido com a ferramenta, dos dois lados (p. 317-318).", refs:["A6","A5","A2","A8"]},
    {t:"Braços de levante", d:"Braços de levante (3) nas estrias, arruela do eixo (A4) e parafuso (A17) nas duas pontas (p. 318).", refs:["A9","A4","A17"]},
    {t:"Biela e êmbolo", d:"Passe graxa na biela (29) e monte com a bucha (A24) no braço oscilante. Êmbolo de 105 mm (30) no cilindro (31); não passe óleo na haste nem no compartimento (p. 314).", refs:["A28","A24","A30","A29","A26","A25","A23"]},
    {t:"Cilindro", d:"Anel O (32) no furo de óleo e cilindro preso à carcaça com os parafusos M12x35 (A15) e flangeados M10x28 (12).", refs:["A31","A15","A32"]},
    {t:"VTU e respiro", d:"Parafusos de montagem da VTU (18, 19) com arruela de borracha (17). Adaptador do respirador (33) com anel O (13), arruela (A27) e inversor (A7); bujão M12 (20) com arruela Dowty (21).", refs:["A20","A14","A13","A18","A11","A27","A7","A19","A12"]}],
  build(P){
    const st = () => M.steel(), zinc = () => M.zinc();
    /* eixo oscilante (22) com o braço oscilante desenhado junto */
    { const o = new THREE.Group(), m = st();
      o.add(cylZ(2.85, 62, m));
      [-1,1].forEach(s=>{ const sp = mesh(extZ(gearShape(2.65, 2.85, 36), 6), m); sp.position.z = s>0 ? 31 : -37; o.add(sp); });
      const sp = mesh(extZ(gearShape(2.85, 3.0, 36), 10), m); sp.position.z = -5; o.add(sp);
      const r = new THREE.Group(), rm = M.cast();
      r.add(annZ(5.2, 2.9, 8, rm, 0, 0, -4));
      const s = poly([[-4.2,0],[4.2,0],[3.4,-10],[2,-13],[-2,-13],[-3.4,-10]]); s.holes.push(circle(0,-6.5,1.6));
      const a = mesh(extZ(s, 6, .4), rm); a.position.z = -3; r.add(a); r.add(cylZ(2.6, 6, rm, 0, -12, 0));
      r.add(cylY(1.2, 3, rm, 3.5, 4.5, 0));
      o.add(r);
      P("A22", o, [0,0,0], [0,10,0]); }
    /* came sinterizado (10) e parafuso (11) */
    { const s = new THREE.Shape(); s.moveTo(4.5,0); for(let i=1;i<=40;i++){ const t = i/40*Math.PI*2, rr = 3.8 + 1.6*Math.max(0,Math.cos(t)); s.lineTo(Math.cos(t)*rr, Math.sin(t)*rr); } s.holes.push(circle(0,0,2.9));
      const g = mesh(extZ(s, 1.8, .15), M.color(0x7d8487,.6,.5)); g.position.z = -.9;
      P("A16", wrap(rot(g,0,0,-30)), [0,0,8], [0,14,6]); }
    P("A10", bolt(V(0,-1,0), .5, 2.2, zinc(), .8), [0,5.5,8], [0,22,6]);
    P("A33", bolt(V(0,-1,0), .6, 3, zinc(), 1), [3.5,6.7,0], [0,22,0]);
    /* biela (29) com bucha (23 = A24) e êmbolo / cilindro à frente */
    const RY = -12;
    { const o = new THREE.Group(), m = st(); o.add(sphere(2.3, m)); o.add(cylX(1.4, 22, m, -12)); o.add(sphere(2.6, m, -24, 0, 0));
      P("A28", o, [0,RY,0], [-14,-6,0]); }
    P("A24", wrap(rot(lathe([[2.0,0],[2.7,0],[2.7,1.6],[2.3,1.6]], M.bronze()), 0,0,90)), [-.6,RY,0], [-6,-6,0]);
    { const o = new THREE.Group(), m = M.cast();
      const b = lathe([[0,0],[5.2,0],[5.2,1.0],[5.05,1.1],[5.05,1.6],[5.2,1.7],[5.2,2.4],[5.05,2.5],[5.05,3.0],[5.2,3.1],[5.2,6],[2.8,6],[2.8,3],[0,3]], m, 48); rot(b, 0,0,90); o.add(b);
      [1.35,2.75].forEach(x=>{ const t = torus(5.12,.18, M.rubber(), "x"); t.position.x = -x; o.add(t); });
      P("A30", o, [-22,RY,0], [-30,-8,0]); }
    { const o = new THREE.Group(), m = M.cast();
      const b = lathe([[5.3,0],[6.6,0],[6.6,22],[3,22],[3,23.5],[0,23.5],[0,21],[5.3,21]], m, 48); rot(b, 0,0,90); o.add(b);
      const fl = rbox(3, 15, 15, 1.2, m); fl.position.x = -1; o.add(fl);
      [-4.2,4.2].forEach(z=>{ const pd = rbox(6, 3, 4, .6, m); pd.position.set(-14, 7.2, z); o.add(pd); });
      const port = cylY(1.6, 2.5, m, -8, 7, 0); o.add(port);
      P("A29", o, [-21,RY,0], [-48,-10,0]); }
    P("A31", torus(.82, .13, M.rubber()), [-29,RY+8.4,0], [-48,4,0]);
    [-4.2,4.2].forEach(z=>P("A15", bolt(V(0,-1,0), .6, 3.5, zinc(), 1), [-35,RY+10.3,z], [-48,12,0]));
    [-5,5].forEach(z=>P("A32", bolt(V(1,0,0), .5, 2.8, zinc(), .8), [-24,RY+5,z], [-62,0,0]));
    /* pino com contrapino e arruela no braço oscilante */
    P("A26", cylZ(.6, 9, st()), [0,RY+6,0], [10,-6,14]);
    P("A25", washer(V(0,0,1), 1.0, .62, .2, zinc()), [0,RY+6,4.6], [10,-6,22]);
    P("A23", cylX(.12, 2.5, zinc()), [0,RY+6,5], [10,-6,26]);
    /* pontas do eixo, dos dois lados */
    [-1,1].forEach(s=>{ const z = k => s*k, E = k => [0,0,s*k];
      P("A1", annZ(3.3, 2.88, 4.5, M.bronze(), 0,0,-2.25), [0,0,z(21)], E(14));
      P("A3", annZ(3.3, 2.88, 4, M.bronze(), 0,0,-2), [0,0,z(25.5)], E(20));
      P("A6", annZ(3.7, 2.9, .9, st(), 0,0,-.45), [0,0,z(28.3)], E(25));
      P("A5", torus(3.2, .37, M.rubber(), "z"), [0,0,z(29.2)], E(29));
      { const o = new THREE.Group(); o.add(annZ(3.65, 2.8, 1.05, M.rubber(), 0,0,-.52)); o.add(annZ(3.55, 3.1, .9, st(), 0,0,-.45));
        P("A2", o, [0,0,z(30.2)], E(33)); }
      P("A8", annZ(4.2, 2.9, .4, st(), 0,0,-.2), [0,0,z(31)], E(37));
      /* braço de levante (3) */
      { const o = new THREE.Group(), m = M.red();
        o.add(annZ(5.6, 2.9, 5.2, m, 0,0,-2.6));
        const sh = poly([[0,-5],[28,-2.6],[33,-2.6],[33,2.6],[28,2.6],[0,5]]); sh.holes.push(circle(30.5,0,1.3)); sh.holes.push(circle(22,0,1.1));
        const a = mesh(extZ(sh, 3.4, .5), m); a.position.z = -1.7; o.add(a);
        rot(o, 0,0,12);
        P("A9", o, [0,0,z(34)], E(44)); }
      P("A4", annZ(3.4, .7, .8, st(), 0,0,-.4), [0,0,z(37)], E(52));
      P("A17", bolt(V(0,0,-s), .6, 4, zinc(), 1), [0,0,z(38.2)], E(58)); });
    /* parafusos de montagem da VTU (18, 19) e arruela de borracha (17) */
    [[14,12],[14,-12]].forEach(([x,z],i)=>{ const ref = i ? "A14" : "A20";
      P(ref, bolt(V(0,-1,0), .6, 16.3, zinc(), 1), [x,8,z], [0,26,0]);
      P("A13", annY(1.6, .65, .5, M.rubber()), [x,7.2,z], [0,18,0]); });
    /* respiro: adaptador (33), anel O (13), arruela, inversor */
    P("A18", wrap(hexY(1.1, 1, M.brass()), cylY(.55, 2.2, M.brass(), 0, -1.4, 0), cylY(.5, 1.6, M.brass(), 0, 1.3, 0)), [-8,9,12], [0,16,4]);
    P("A11", torus(.65, .12, M.rubber()), [-8,8.4,12], [0,12,4]);
    P("A27", annY(.95, .55, .2, M.copper()), [-8,10.2,12], [0,19,4]);
    P("A7", wrap(cylY(1.3, 2, M.plastic(), 0, 1, 0), sphere(1.3, M.plastic(), 0, 2, 0)), [-8,10.4,12], [0,22,4]);
    P("A19", wrap(hexY(1.0, .8, zinc()), cylY(.6, 1.2, zinc(), 0, -.9, 0)), [-6,9,-12], [0,16,-4]);
    P("A12", annY(1.0, .62, .2, M.color(0x2a2d30,.4,.5)), [-6,8.5,-12], [0,12,-4]);
  }});
