/* válvula auxiliar de duas seções, tubos e engates rápidos */
REG({ id:"118a2238-88ff-4b4e-ae7e-3bd22339b977",
  onde:"Válvula presa no coletor da válvula de controle (CV), no lado direito do alojamento do levante; os tubos sobem até o suporte dos engates rápidos, que ficam virados para trás, na traseira do trator.",
  cam:[-.9,.6,-1.3],
  fonte:"Montagem da válvula auxiliar: Manual de Serviço Linha 6000, p. 350 e 351 (torques e ordem); aviso de tampar o orifício: p. 349; especificação (2 seções, 190 bar): p. 346.",
  steps:[
    {t:"Preparar o coletor", d:"Bujão M10 (12) com a arruela (13) no coletor da CV. Tire os plugues M12 do coletor e limpe a superfície de montagem (p. 350). <em>Tampe este orifício enquanto conecta a Válvula Auxiliar ao trator para evitar falha da bomba</em> (p. 349).", refs:["12","13"]},
    {t:"Válvula no coletor", d:"Confira os anéis de vedação, com graxa para não caírem, e coloque a válvula auxiliar (15). Aperte os parafusos allen M10x30 (9) com <em>50-60 Nm</em> (p. 351).", refs:["15","9"]},
    {t:"Comando", d:"Botão da válvula auxiliar (18) e contrapino (8) na articulação do carretel.", refs:["18","8"]},
    {t:"Conectores", d:"Prisioneiros M22x1,5 (10) com os anéis O 19,3 x 2,2 (7): <em>45-50 Nm</em> (p. 351).", refs:["10","7"]},
    {t:"Suporte dos engates", d:"Suporte (14) com os dois parafusos M10 (17), adaptadores 13/16 x 1/2 NPTF (2) com anéis O (6).", refs:["14","17","2","6"]},
    {t:"Tubos", d:"Tubos 1a (4), 1b (5), 2a (1) e 2b (3) com anel O (6) nas pontas, graxa na ranhura do anel, apertados com <em>40-50 Nm</em> na válvula e no suporte (p. 351).", refs:["4","5","1","3","6"]},
    {t:"Engates rápidos", d:"Engates rápidos fêmea (11) nos adaptadores e tampões (16).", refs:["11","16"]}],
  build(P){
    const RED = M.red(), ST = M.steel(), ZN = M.zinc(), CA = M.cast();
    const PORT = {"4":[3,2.5], "5":[-3,2.5], "1":[3,-2.5], "3":[-3,-2.5]};           /* [x,z] da saída no alto da válvula */
    const HOLE = {"5":[4.5,36], "4":[1.5,38], "3":[-1.5,40], "1":[-4.5,42]};            /* [z,y] do furo no suporte: 1B, 1A, 2B, 2A */
    const BX = 11.6;                                                                   /* face do suporte */
    /* 15: válvula auxiliar de duas seções com placa adaptadora */
    { const o = new THREE.Group();
      [-2.4, 2.4].forEach(x=>{ o.add(box(4.6, 8.6, 10, CA, x, 0, 0)); o.add(cylZ(.8, 3.6, ST, x, -1, -6.8)); o.add(box(1.4, 1.4, 1.6, ST, x, -1, -9.2)); o.add(cylZ(2.0, 1.4, CA, x, -1, -5.6));
        o.add(cylY(1.1, 2.4, CA, x, -5.6, 0)); });
      [-1,1].forEach(s=>{ o.add(box(1.6, 8.2, 9.4, CA, s*5.6, 0, 0)); o.add(hexX(1.0, .8, ZN)); o.children[o.children.length-1].position.set(s*6.8, 2, -1); });
      Object.values(PORT).forEach(([x,z])=>o.add(cylY(1.35, .7, CA, x, 4.65, z)));
      const pl = rrect(19, 10, 1.5, 0, .5); [[-7.9,3.6],[7.9,3.6],[-7.9,-2.6],[7.9,-2.6]].forEach(([a,b])=>pl.holes.push(circle(a,b,.55)));
      const p = mesh(extZ(pl, 1.6, .06), CA); p.position.z = 5; o.add(p);
      P("15", o, [0,0,0], [0,0,0]); }
    [[-7.9,3.6],[7.9,3.6],[-7.9,-2.6],[7.9,-2.6]].forEach(([x,y])=>{ const o = new THREE.Group(); o.add(cylZ(.85, 1, M.dark(), 0, 0, -.5)); o.add(cylZ(.5, 3, M.dark(), 0, 0, 1.5));
      P("9", o, [x, y, 5], [0,0,-14]); });
    { const o = new THREE.Group(); o.add(hexX(.95, .8, ZN)); o.add(cylX(.5, 1, ZN, -.9)); P("12", o, [9.9, 1.0, 5.8], [9,0,0]); }
    P("13", wrap(annX(1.0, .52, .2, M.dark(), 0)), [9.4, 1.0, 5.8], [6,0,0]);
    { const o = new THREE.Group(); o.add(cylZ(1.1, 1.4, M.plastic(), 0, 0, -.7)); o.add(cylZ(.55, 2.6, ST, 0, 0, 1.3)); o.add(cylZ(.4, .3, M.dark(), 0, 0, -1.45));
      P("18", o, [-2.4, -1, -10.4], [0,0,-10]); }
    P("8", tube([[0,.9,.12],[0,-.8,.12],[0,-1.0,0],[0,-.8,-.12],[0,.6,-.12]], .06, ZN, 30), [2.4, -1, -9.2], [6,-6,-4]);
    /* conectores M22 e anéis */
    Object.entries(PORT).forEach(([r,[x,z]])=>{
      P("7", torus(.98, .11, M.rubber()), [x, 5.1, z], [0,3,0]);
      const o = new THREE.Group(); o.add(cylY(.95, 1.0, ST, 0, .5, 0)); o.add(hexY(1.35, 1.1, ST)); o.children[1].position.y = 1.55; o.add(cylY(.75, .9, ST, 0, 2.55, 0));
      P("10", o, [x, 5.0, z], [0,7,0]);
      P("6", torus(.62, .09, M.rubber()), [x, 8.1, z], [0,11,0]); });
    /* tubos */
    Object.entries(HOLE).forEach(([r,[zh,yh]],k)=>{ const [px,pz] = PORT[r];
      const o = new THREE.Group();
      o.add(tube([[px,9.6,pz],[px,15,pz],[px*.4+1.5, 23+k, (pz+zh)/2],[4, yh-1.2, zh],[7, yh, zh],[BX-.5, yh, zh]], .6, ST, 140));
      const n1 = hexY(1.05, 1.3, ST); n1.position.set(px, 9.0, pz); o.add(n1);
      const n2 = hexX(1.05, 1.3, ST); n2.position.set(BX-1.6, yh, zh); o.add(n2);
      P(r, o, [0,0,0], [0, (r==="4"||r==="5") ? 22 : 16, 0]); });
    /* suporte dos engates */
    { const s = new THREE.Shape(); s.moveTo(-7.5, 33.5); s.lineTo(7.5, 33.5); s.lineTo(7.5, 41); s.lineTo(1, 44.5); s.lineTo(-7.5, 44.5); s.closePath();
      Object.values(HOLE).forEach(([z,y])=>s.holes.push(circle(-z, y, .75)));
      const o = new THREE.Group(); const pl = mesh(extX(s, .4, .03), M.paint()); pl.position.x = BX; o.add(pl);
      const fl = rrect(6, 15, .8); [[0,4.5],[0,-4.5]].forEach(([a,b])=>fl.holes.push(circle(a,b,.55)));
      const f = mesh(extY(fl, .4, .03), M.paint()); f.position.set(BX-2.8, 33.5, 0); o.add(f);
      P("14", o, [0,0,0], [10,0,0]); }
    [[4.5],[-4.5]].forEach(([z])=>P("17", bolt(V(0,-1,0), .5, 2.55, ZN, .85), [BX-2.8, 33.9, z], [10,9,0]));
    Object.entries(HOLE).forEach(([r,[z,y]],k)=>{
      P("6", torus(.62, .09, M.rubber(), "x"), [BX+.55, y, z], [14,0,0]);
      const a = new THREE.Group(); a.add(cylX(.68, 1.6, ST, -.4)); a.add(hexX(1.2, 1.2, ST)); a.children[1].position.x = 1.2; a.add(cylX(.85, 1.6, ST, 2.6));
      P("2", a, [BX+.4, y, z], [20,0,0]);
      const c = new THREE.Group(); c.add(hexX(1.35, 1.6, ST)); c.children[0].position.x = .8; c.add(cylX(1.45, 4.2, ST, 3.7)); c.add(cylX(1.55, .4, M.dark(), 3.2)); c.add(annX(1.25, .7, .5, ST, 5.8));
      P("11", c, [BX+3.4, y, z], [30,0,0]);
      const t = new THREE.Group(); t.add(cylX(1.35, 1.2, M.plastic(), .6)); t.add(cylX(.9, .6, M.plastic(), -.2));
      t.add(tube([[1.2,1.2,0],[.6,2.4,0],[-3,2.4,0],[-6,1.6,0]], .1, M.plastic(), 30)); t.add(torus(1.55, .12, M.plastic(), "x")); t.children[3].position.x = -6;
      P("16", t, [BX+9.8, y, z], [38,0,0]); });
  }});
