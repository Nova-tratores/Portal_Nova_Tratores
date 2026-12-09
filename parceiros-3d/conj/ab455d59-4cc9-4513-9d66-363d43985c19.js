/* sistema de entrada de ar: coletor de admissão, cotovelo, vela aquecedora e mangueira do turbo */
REG({ id:"ab455d59-4cc9-4513-9d66-363d43985c19",
  onde:"Lateral esquerda do cabeçote (o manual diz \"lado direito da cabeça, vista de frente\", p. 102); a mangueira passa por cima do motor até a saída do turbocompressor, no lado direito.",
  cam:[-1,.8,1.5],
  fonte:"Coletor no cabeçote: Manual de Serviço Linha 6000, p. 102. Montagem do cotovelo com junta e proteção do aquecedor: p. 148. Torques da tabela \"Cabeça do cilindro\", p. 79 (texto da tabela desalinhado na extração; valores lidos pela numeração). Mangueira e braçadeiras pela ordem do desenho do catálogo.",
  steps:[
    {t:"Juntas do coletor", d:"Limpe a face do cabeçote e coloque as 4 juntas novas (4) nas janelas de admissão.", refs:["4"]},
    {t:"Coletor", d:"Encoste o coletor de admissão (7) e aperte os 12 parafusos M8x25 (3) por igual. Tabela da p. 79, fixação do coletor de admissão: <em>25 +/- 3</em> Nm.", refs:["7","3"]},
    {t:"Cotovelo", d:"Junta (6) e cotovelo de entrada do coletor (o desenho numera 7 e 8, mas o catálogo lista coletor e cotovelo juntos na ref 7) sobre o flange do coletor, com os 3 parafusos (2). O manual manda montar o cotovelo <em>juntamente com a junta ... e proteção do aquecedor, apertando manualmente</em> e só depois dar o torque (p. 148).", refs:["6","7","2"]},
    {t:"Vela aquecedora", d:"Arruela de cobre nova (9) e vela aquecedora (15) no cotovelo. Plugue do aquecedor do coletor de admissão: <em>30 +/- 3</em> Nm (p. 79).", refs:["9","15"]},
    {t:"Capa do aquecedor", d:"Capa (10) sobre o terminal da vela, presa pelo parafuso M8x16 (11).", refs:["10","11"]},
    {t:"Mangueira do turbo", d:"Cotovelo do tubo de admissão para o turbocompressor (5), a mangueira curva, entre a saída do turbocompressor e o cotovelo, com a braçadeira (1) no cotovelo e a braçadeira especial (12) no turbo.", refs:["5","1","12"]},
    {t:"Suporte da mangueira", d:"Braçadeira do suporte (13) sobre a mangueira, presa pelos 2 parafusos M6 (14). Confira se a mangueira não encosta em pontos quentes.", refs:["13","14"]}],
  build(P){
    const alu = M.alu(), zinc = M.zinc();
    const PORTS = [-16.5,-5.5,5.5,16.5];
    const BH = [[-3,2.6],[3,2.6],[0,-3.4]];        // furos de cada janela (x,y)
    const portShape = (gasket) => { const s = gasket ? poly([[-4,3.6],[4,3.6],[4.2,1.6],[1.6,-2.2],[1.4,-4.4],[-1.4,-4.4],[-1.6,-2.2],[-4.2,1.6]]) : rrect(8.6, 8.4, 1.6, 0, -.4);
      s.holes.push(rrect(4.2, 3.4, .8, 0, .2)); BH.forEach(([a,b])=>s.holes.push(circle(a,b,.45))); return s; };
    /* coletor de admissão (8) */
    const TOP = [2, 10.4, 7];            // flange de cima
    const TH = [0, 2.1, 4.2].map(a=>[TOP[0]+Math.cos(a)*3.3, TOP[2]+Math.sin(a)*3.3]);
    { const o = new THREE.Group();
      const ple = mesh(extX(rrect(7, 7, 2.2, -7, 6.5), 48, .2), alu); ple.position.x = -24; o.add(ple);
      [-15, -4, 7, 18].forEach(x=>{ const b = mesh(extX(rrect(7.5, 7.5, 2.4, -7, 6.5), .5), alu); b.position.x = x; o.add(b); });
      PORTS.forEach(x=>{ const f = mesh(extZ(portShape(false), 1.2, .05), alu); f.position.set(x, 0, 0); o.add(f);
        o.add(box(5.2, 6.4, 4.4, alu, x, 1.4, 2.8)); });
      o.add(cylX(2.2, 1.6, alu, -24.6, 6.5, 7)); o.add(cylX(1.5, 1.7, M.dark(), -24.6, 6.5, 7));
      o.add(cylY(3.8, 1.2, alu, TOP[0], 9.8, TOP[2]));
      TH.forEach(([x,z])=>o.add(cylY(1.1, 1.2, alu, x, 9.8, z)));
      P("7", o, [0,0,0], [0,0,9]); }
    PORTS.forEach(x=>{
      P("4", mesh(extZ(portShape(true), .15), M.gasket()), [x,0,-.15], [0,0,-2]);
      BH.forEach(([a,b])=>P("3", bolt(V(0,0,-1), .4, 2.5, zinc, .7), [x+a, b, 1.2], [0,0,24]));
    });
    /* junta do cotovelo (6) */
    { const s = disc(3.2, 2.3); const o = new THREE.Group(); o.add(mesh(extY(s, .12), M.gasket()));
      TH.forEach(([x,z])=>{ const e = disc(1.0, .45); const m = mesh(extY(e, .12), M.gasket()); m.position.set(x-TOP[0], 0, z-TOP[2]); o.add(m); });
      P("6", o, [TOP[0], TOP[1], TOP[2]], [0,4,9]); }
    /* cotovelo do tubo de admissão (7) */
    const EL_END = [22, 18, 7];
    { const o = new THREE.Group(), m = M.alu(), y0 = .12;
      o.add(cylY(3.6, 1.0, m, 0, y0+.5, 0));
      TH.forEach(([x,z])=>o.add(cylY(1.1, 1.0, m, x-TOP[0], y0+.5, z-TOP[2])));
      o.add(tube([[0,y0+.8,0],[0,y0+4,0],[2.5,y0+6.8,0],[8,y0+7.6,0],[EL_END[0]-TOP[0],EL_END[1]-TOP[1],0]], 3.0, m, 48));
      o.add(cylX(3.25, 1.4, m, EL_END[0]-TOP[0]-.7, EL_END[1]-TOP[1], 0));
      /* bossa da vela aquecedora */
      o.add(cylX(1.5, 2.2, m, -3.6, 3.4, 0));
      P("7", o, [TOP[0], TOP[1], TOP[2]], [0,10,9]); }
    TH.forEach(([x,z])=>P("2", bolt(V(0,-1,0), .4, 2.0, zinc, .7), [x, TOP[1]+1.12, z], [0,20,9]));
    /* vela aquecedora (15), arruela (9), capa (10) */
    const HP = [TOP[0]-4.7, TOP[1]+3.4, TOP[2]];
    P("9", wrap(annX(1.13, .75, .15, M.copper(), -.15)), HP, [-5,9,9]);
    { const o = new THREE.Group(), st = M.steel();
      const sp = spring(.62, .1, 4.5, 9, st); sp.rotation.z = -Math.PI/2; o.add(sp); o.add(cylX(.55, 4.5, st, 2.25));
      o.add(hexX(1.0, 1.0, st)); o.children[o.children.length-1].position.x = -.5;
      o.add(cylX(.55, 1.4, st, -1.7)); o.add(cylX(.2, 1.4, M.brass(), -3.0)); o.add(hexX(.4, .3, M.brass())); o.children[o.children.length-1].position.x = -2.9;
      P("15", o, HP, [-9,9,9]); }
    { const o = new THREE.Group(), m = M.sheet();
      const u = poly([[-1.8,-1],[-1.8,1.8],[1.8,1.8],[1.8,-1],[1.55,-1],[1.55,1.55],[-1.55,1.55],[-1.55,-1]]);
      const ch = mesh(extX(u, 4.5), m); ch.position.x = -4.5; o.add(ch);
      const t = rrect(2.6, 2.6, .6); t.holes.push(circle(0,0,.45)); const tab = mesh(extY(t, .25), m); tab.position.set(-1.0, 1.55, -3.0); o.add(tab);
      P("10", o, HP, [-15,9,9]); }
    P("11", bolt(V(0,-1,0), .4, 1.6, zinc, .7), [HP[0]-1, HP[1]+1.8, HP[2]+3], [-15,15,9]);
    /* mangueira (5) */
    const HPTS = [[22.5,18,7],[27,18.4,6.6],[31,19,2.5],[31.5,19,-2],[32,17.5,-7],[32,10,-12],[30.5,1,-14],[29.5,-6,-14]];
    { const o = new THREE.Group(), m = M.hose(); const C = HPTS[0];
      o.add(tube(HPTS.map(p=>[p[0]-C[0], p[1]-C[1], p[2]-C[2]]), 3.5, m, 120));
      P("5", o, C, [12,6,0]); }
    const band = (r, w, axis) => { const o = new THREE.Group(); o.add(annX(r+.15, r, w, M.zinc(), -w/2)); o.add(box(w, 1.0, 1.6, M.zinc(), 0, r+.5, 0));
      o.add(cylZ(.25, 2.0, M.zinc(), 0, r+.9, 0));
      if(axis==="y") o.rotation.z = Math.PI/2; return o; };
    P("1", band(3.55, 1.2, "x"), [24.2,18.1,7], [7,9,0]);
    P("12", band(3.55, 1.2, "y"), [29.6,-4.6,-14], [12,-6,0]);
    /* braçadeira do suporte (13) */
    const SC = [31.5, 19, -2];
    { const o = new THREE.Group(), m = M.sheet();
      const s = new THREE.Shape(); s.absarc(0,0,3.85,0,Math.PI,false); s.lineTo(-5.4,0); s.lineTo(-5.4,-.25); s.lineTo(-3.6,-.25); s.absarc(0,0,3.6,Math.PI,0,true); s.lineTo(5.4,-.25); s.lineTo(5.4,0); s.lineTo(3.85,0);
      const g = mesh(extZ(s, 2), m); g.position.z = -1; o.add(g);
      P("13", o, SC, [12,12,0]); }
    [-4.7, 4.7].forEach(dx=>P("14", bolt(V(0,-1,0), .3, 1.6, zinc, .55), [SC[0]+dx, SC[1], SC[2]], [12,18,0]));
  }});
