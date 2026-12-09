/* Conjunto Hidráulico - Parte B — 6075 P1 */
REG({ id:"85f5a00b-fc12-462b-98cb-96e394c0bc2d", modelo:"P1",
  onde:"Na carcaça do levante hidráulico, em cima do compartimento traseiro: válvula de controle presa por baixo, gancho da ligação superior atrás, junta e parafusos do quadrante inferior no lado direito.",
  cam:[.8,.6,-1.1],
  fonte:"Desenho do catálogo P1. A tabela de torques do conjunto hidráulico (Manual de Serviço Linha 6000, p. 302) lista os parafusos Allen M10x30, M10x80 e M8x80 da válvula de controle e os M10x25 do quadrante, mas os números da tabela não vieram no texto. Usados: quadrante 40 Nm (p. 319-320), conector 100-110 Nm (p. 350). A carcaça do levante é de outro desenho (Conjunto Hidráulico - Parte A) e não foi repetida aqui.",
  numDesenho:{"A16":"1","A9":"7","A2":"10","A12":"12"},
  steps:[
    {t:"Anéis O", d:"Anéis O da passagem de óleo (A5 e A6) nos alojamentos da face da válvula; passe graxa para não caírem.", refs:["A5","A6"]},
    {t:"Válvula de controle", d:"Encoste a válvula de controle (1) por baixo da carcaça do levante e aperte os parafusos Allen M10x60, M10x30 e M8x80 (2, 3, 4) com a arruela de pressão.", refs:["A16","A1","A4","A10","A13"]},
    {t:"Conector", d:"Conector (7) com o anel elástico de 12 mm. O manual dá <em>100-110 Nm</em> para o conector da válvula de controle (p. 350) — conferir se é a mesma peça.", refs:["A9","A15","A14"]},
    {t:"Quadrante inferior", d:"Passe selante e encoste a junta (10); insira o eixo do conjunto do quadrante no compartimento e aperte os parafusos M10x25 (8) com arruelas a <em>40 Nm</em> (p. 319-320).", refs:["A2","A7","A8"]},
    {t:"Chapa", d:"Chapas do bloqueio do diferencial (14) presas com o parafuso flangeado M10x20.", refs:["A11","A3"]},
    {t:"Gancho da ligação superior", d:"Gancho da ligação superior (12) atrás da carcaça com os parafusos flangeados (11).", refs:["A12","A3"]}],
  build(P){
    const zinc = () => M.zinc(), cast = () => M.cast(), blk = () => M.black();
    /* válvula de controle (1): corpo fundido sob a carcaça, lado direito */
    const VX = -4, VY = -9, VZ = -14;
    { const o = new THREE.Group(), m = cast();
      o.add(rbox(18, 9, 13, 1.2, m));
      const fl = rbox(20, 1.4, 15, .5, m); fl.position.y = 5; o.add(fl);
      const b1 = cylY(2.2, 3, m, -5, -5.5, 3); o.add(b1); const b2 = cylY(1.6, 2, m, 4, -5, -3); o.add(b2);
      o.add(cylZ(2.4, 4, m, -6, -1, -8)); o.add(cylZ(1.5, 1.5, M.steel(), -6, -1, -10.5));
      o.add(cylX(2.0, 3, m, 10, -1, 2)); o.add(hexX(1.4, 1.2, zinc())); o.children[o.children.length-1].position.set(12, -1, 2);
      [[-3,-6.5,-2],[3,-6.5,4],[7,-5.5,-4]].forEach(([x,y,z])=>{ const h = hexY(.9,.8, zinc()); h.position.set(x,y,z); o.add(h); });
      const bx = rbox(6, 3, 5, .6, m); bx.position.set(3, 7, -9); o.add(bx);
      o.add(cylX(.4, 3, M.steel(), 6.5, 7, -9));
      P("A16", o, [VX,VY,VZ], [0,-18,-6]); }
    /* parafusos da válvula (por baixo, para cima) */
    [[-8,-5],[8,-5],[-8,5],[8,5]].forEach(([dx,dz],i)=>{ const ref = i<2 ? "A4" : "A1", len = i<2 ? 3 : 6;
      P(ref, bolt(V(0,1,0), .5, len, blk(), .8), [VX+dx, VY+3.6, VZ+dz], [0,-30,-6]); });
    [[-2,6.8],[2,-6.8]].forEach(([dx,dz])=>P("A10", bolt(V(0,1,0), .4, 8, blk(), .65), [VX+dx, VY-4.5, VZ+dz], [0,-34,-6]));
    [[-8,-5],[8,-5],[-8,5],[8,5]].forEach(([dx,dz])=>P("A13", torus(.65,.15, M.dark()), [VX+dx, VY+4.15, VZ+dz], [0,-26,-6]));
    /* anéis O na face de cima */
    [[-3,2],[3,-2]].forEach(([dx,dz])=>P("A5", torus(.65,.12, M.rubber()), [VX+dx, VY+5.75, VZ+dz], [0,-8,-6]));
    P("A6", torus(1.2,.18, M.rubber()), [VX+5, VY+5.75, VZ+3], [0,-8,-6]);
    /* conector (7) e anel elástico (16) na lateral da carcaça */
    { const o = new THREE.Group(), m = M.steel();
      o.add(cylX(.9, 2.6, m, 1.3)); const h = hexX(1.4, 1.2, m); h.position.x = 3; o.add(h); o.add(cylX(.8, 1.6, m, 4.4));
      P("A9", rot(o, 0, 90, 0), [12, -4, -16], [0,0,-14]); }
    P("A15", torus(.62, .08, M.dark(), "z"), [12, -4, -21.2], [0,0,-20]);
    P("A14", bolt(V(0,0,1), .3, 2.5, blk(), .5), [16, -4, -19.5], [0,0,-14]);
    /* junta do quadrante inferior (10) e parafusos (8) com arruelas — face lateral direita (-Z) */
    const QX = -8, QY = 6, QZ = -26;
    { const s = rrect(13, 13, 2.5); s.holes.push(circle(0,0,3.6)); [[-4.7,-4.7],[4.7,-4.7],[-4.7,4.7],[4.7,4.7]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      P("A2", wrap(mesh(extZ(s, .1), M.gasket())), [QX,QY,QZ], [0,0,-8]); }
    [[-4.7,-4.7],[4.7,-4.7],[-4.7,4.7],[4.7,4.7]].forEach(([a,b])=>{
      P("A7", bolt(V(0,0,1), .5, 2.5, zinc(), .8), [QX+a,QY+b,QZ-1.4], [0,0,-22]);
      P("A8", washer(V(0,0,1), .9, .55, .22, zinc()), [QX+a,QY+b,QZ-1.1], [0,0,-17]); });
    /* chapas do bloqueio do diferencial (14) */
    [-1,1].forEach(k=>{ const o = new THREE.Group(), m = M.steel();
      const s = poly([[-.9,0],[.9,0],[.9,16],[2.2,18],[2.2,20],[.4,20],[-.9,18]]); s.holes.push(circle(0,1.2,.45)); s.holes.push(circle(1.3,19,.4));
      o.add(mesh(extZ(s, .4, .05), m));
      P("A11", o, [6+k*3,-24,-24], [8,-10,-10]); });
    P("A3", bolt(V(0,0,1), .5, 2, zinc(), .8), [9,-22.8,-24.6], [8,-10,-16]);
    /* gancho da ligação superior (12) atrás da carcaça */
    const HX = 34, HY = 2;
    { const o = new THREE.Group(), m = M.red();
      const plate = rbox(3, 18, 16, .6, m); plate.position.set(0, 0, 0); o.add(plate);
      [-4.5,4.5].forEach(z=>{ const s = poly([[0,-9],[4,-9],[12,-4],[14,2],[13,6],[9,8],[7,6],[9,3],[8,-1],[3,-3],[0,-2]]);
        const g = mesh(extZ(s, 2.2, .3), m); g.position.z = z-1.1; o.add(g); });
      o.add(cylZ(1.1, 12, M.steel(), 8, 5.5, 0));
      P("A12", o, [HX,HY,0], [16,6,0]); }
    [[-5.5,-6],[5.5,-6],[-5.5,6],[5.5,6]].forEach(([y,z])=>P("A3", bolt(V(-1,0,0), .5, 2.2, zinc(), .8), [HX+2,HY+y,z], [24,6,0]));
  }});
