/* sistema de lubrificação: suporte do filtro, resfriador de óleo, filtro, tubos e vareta */
REG({ id:"f9d9b200-1256-42fd-b9ec-0bb852af011a",
  onde:"Lateral do bloco do motor (modelado no lado direito, o mais provável; o manual não diz o lado): suporte do filtro com resfriador de óleo e filtro por baixo; filtro de sucção e luvas da bomba de óleo dentro do cárter, sob o virabrequim.",
  cam:[-.6,.35,-1.5],
  fonte:"Bomba de óleo no cárter: Manual de Serviço Linha 6000, p. 131-132. Ligação da bomba de água ao resfriador de óleo: p. 139. Torques das tabelas \"Bomba de óleo/coletor de óleo\" e \"Subconjunto do suporte do filtro de óleo\", p. 80 (texto da tabela desalinhado na extração; valores lidos pela numeração). A bomba de óleo (26) e o filtro centrífugo (25) aparecem no desenho mas não estão na lista de peças deste conjunto.",
  alias:{"18":["19","20"]},
  steps:[
    {t:"Luvas e parafusos da bomba", d:"<em>Instale a bomba de óleo no cárter alinhando as duas luvas com a bomba</em> (luvas 6, parafusos M10 7). Parafusos de montagem da bomba de óleo: <em>49 +/- 5</em> Nm (p. 80, 132).", refs:["6","7"]},
    {t:"Filtro de sucção", d:"Junta (28) e filtro da bomba de óleo (27), com parafusos M6x20 (29) e arruelas de pressão (30).", refs:["28","27","29","30"]},
    {t:"Suporte do filtro", d:"Junta (1) e suporte do filtro de óleo (23) no bloco, com o parafuso longo M8x95 (3) e dois parafusos M8 (2). Parafusos de montagem do suporte do filtro de óleo: <em>25 +/- 3</em> Nm. Bujões M18 (17) nas saídas laterais; junta (24) e parafusos (2) na face de cima.", refs:["1","23","3","2","17","24"]},
    {t:"Resfriador e filtro", d:"Resfriador de óleo de 5 placas (14) sob o suporte, preso pelo bujão do resfriador (15): <em>10 +/- 1</em> Nm (plugue de conexão do resfriador). Rosqueie o conjunto do filtro de óleo (16): filtro de óleo lubrificante <em>10 +/- 1</em> Nm.", refs:["14","15","16"]},
    {t:"Proteção do filtro", d:"Proteção perfurada (32) em volta do filtro, com 2 parafusos M8x16 (33).", refs:["32","33"]},
    {t:"Água do resfriador", d:"Tubo do cárter ao resfriador (31) com junta (9) e parafusos Allen M6 (8); mangueira (13) até o resfriador. Do outro bico, mangueira de entrada de água (4) e tubo do resfriador para a bomba d'água (5). Abraçadeiras de mola (12) nas quatro pontas.", refs:["31","9","8","13","4","5","12"]},
    {t:"Tubo de lubrificação do turbo", d:"Tubo de lubrificação (22) do suporte ao turbocompressor, com parafusos banjo M10x1 (11) e uma arruela (10) de cada lado de cada olhal.", refs:["22","11","10"]},
    {t:"Vareta e adaptador", d:"Adaptador do cárter (21) com anel O (20) e o conjunto da vareta de nível (18): vareta (19) com o outro anel O (20). Junta (35) e adaptador da bomba alimentadora mecânica (34) com 2 parafusos M8 (2).", refs:["21","20","18","19","35","34","2"]}],
  build(P){
    const zinc = M.zinc(), cast = M.cast(), alu = M.alu();
    /* ---- suporte do filtro (23) ---- */
    const B = [4, 6, 0];
    const FH = [[-4,4],[4,4],[-4,-4],[4,-4]];               // furos do flange (x,y)
    { const o = new THREE.Group();
      const s = rrect(11, 11, 1.5); FH.slice(0,3).forEach(([a,b])=>s.holes.push(circle(a,b,.45))); s.holes.push(circle(0,0,1.4));
      const fl = mesh(extZ(s, 1.2, .05), alu); fl.position.z = -1.35; o.add(fl);
      o.add(box(8, 9, 7, alu, 0, 0, -4.8));
      o.add(cylY(5.2, 1.2, alu, 0, -4.4, -6));
      o.add(box(7, 1, 7, alu, 0, 4.5, -5));
      o.add(cylX(1.6, 1.4, alu, 4.6, 1.5, -3)); o.add(cylX(1.6, 1.4, alu, 4.6, 1.5, -7));
      o.add(cylX(1.3, 1.0, alu, -4.4, 2, -5));
      P("23", o, B, [0,0,-8]); }
    { const s = rrect(11, 11, 1.5); FH.slice(0,3).forEach(([a,b])=>s.holes.push(circle(a,b,.45))); s.holes.push(circle(0,0,1.4)); s.holes.push(circle(2.5,-2,1.0));
      P("1", mesh(extZ(s, .15), M.gasket()), [B[0], B[1], B[2]-.15], [0,0,-2]); }
    P("3", bolt(V(0,0,1), .4, 9.5, zinc, .7), [B[0]+FH[3][0], B[1]+FH[3][1], -8.3], [0,0,-22]);
    FH.slice(0,2).forEach(([a,b])=>P("2", bolt(V(0,0,1), .4, 2.55, zinc, .7), [B[0]+a, B[1]+b, -1.35], [0,0,-16]));
    P("2", bolt(V(0,0,1), .4, 2.55, zinc, .7), [B[0]+FH[2][0], B[1]+FH[2][1], -1.35], [0,0,-16]);
    [-3,-7].forEach(z=>P("17", hexX(1.2, 1.0, zinc), [B[0]+5.8, B[1]+1.5, z], [5,0,-8]));
    /* face de cima: junta 24 + 4 parafusos 2 */
    const TF = [B[0], B[1]+5, B[2]-5], TH = [[2.6,2.6],[-2.6,2.6],[-2.6,-2.6],[2.6,-2.6]];
    { const s = rrect(7, 7, 1); s.holes.push(circle(0,0,1.6)); TH.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("24", mesh(extY(s, .15), M.gasket()), TF, [0,4,-8]); }
    TH.forEach(([a,b])=>P("2", bolt(V(0,-1,0), .4, 2.55, zinc, .7), [TF[0]+a, TF[1]+.15, TF[2]-b], [0,10,-8]));
    /* ---- resfriador (14), bujão (15), filtro (16), proteção (32) ---- */
    const AX = [B[0], B[2]-6];      // eixo vertical (x,z)
    const CY = B[1]-5;               // face de baixo do suporte
    { const o = new THREE.Group(), m = M.color(0x8d9498,.45,.45);
      o.add(cylY(6, .8, m, 0, -.4, 0));
      for(let k=0;k<5;k++) o.add(cylY(5.6, .7, M.steel(), 0, -1.3-k*1.0, 0));
      o.add(cylY(6, .8, m, 0, -6.2, 0));
      o.add(box(2.6, 6, 3, m, -5.6, -3.2, 0));
      o.add(cylX(1.0, 3, m, -7.6, -1.6, 2)); o.add(cylX(1.0, 3, m, -7.6, -4.6, -2.5));
      P("14", o, [AX[0], CY, AX[1]], [0,-6,-8]); }
    { const o = new THREE.Group(); o.add(cylY(1.1, 9, M.steel(), 0, 4.5, 0)); o.add(hexY(1.5, 1.0, zinc)); P("15", o, [AX[0], CY-7.1, AX[1]], [0,-14,-8]); }
    { const o = new THREE.Group(), m = M.color(0x1f5aa6,.3,.45);
      o.add(cylY(4.7, 13, m, 0, -6.5, 0)); o.add(cylY(4.5, .8, M.dark(), 0, -.4, 0)); o.add(cylY(4.75, .4, M.dark(), 0, -12.6, 0));
      P("16", o, [AX[0], CY-6.6, AX[1]], [0,-18,-8]); }
    { const o = new THREE.Group(), m = M.sheet();
      const g = mesh(new THREE.CylinderGeometry(5.6, 5.6, 12, 32, 1, true, Math.PI*.5, Math.PI), m); g.position.y = -6; o.add(g);
      for(let r=0;r<5;r++) for(let k=0;k<6;k++){ const a = Math.PI*(.6+k*.16); const d = cylY(.35, .06, M.black()); d.rotation.set(Math.PI/2, 0, 0); d.position.set(Math.sin(a)*5.62, -1.5-r*2.2, Math.cos(a)*5.62); d.lookAt(0, d.position.y, 0); o.add(d); }
      [-1,1].forEach(s=>{ const t = box(2.4, .2, 2, m, s*6.6, 0, 0); o.add(t); });
      P("32", o, [AX[0], CY-7.4, AX[1]], [0,-18,-18]); }
    [-1,1].forEach(s=>P("33", bolt(V(0,1,0), .4, 1.6, zinc, .7), [AX[0]+s*6.6, CY-7.6, AX[1]], [0,-24,-18]));
    /* ---- água: tubo 31, mangueira 13; mangueira 4, tubo 5 ---- */
    const steelP = M.color(0xa0a6a9,.45,.45);
    { const o = new THREE.Group(); const C = [-14,-12,0];
      o.add(tube([[-14,-12,-.6],[-14,-12,-3],[-11,-12,-4],[-8.5,-11,-4],[-8,-8.6,-4]].map(p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]]), .75, steelP, 40));
      const s = rrect(5, 2.6, 1.2); s.holes.push(circle(-1.6,0,.35)); s.holes.push(circle(1.6,0,.35)); const f = mesh(extZ(s, .5), steelP); f.position.z = -.6; o.add(f);
      P("31", o, C, [-6,-6,-6]); }
    { const s = rrect(5, 2.6, 1.2); s.holes.push(circle(-1.6,0,.35)); s.holes.push(circle(1.6,0,.35)); s.holes.push(circle(0,0,.7));
      P("9", mesh(extZ(s, .1), M.gasket()), [-14,-12,-.1], [-6,-6,-2]); }
    [-1.6,1.6].forEach(dx=>P("8", wrap(cylZ(.5, .6, M.dark(), 0, 0, -.3), cylZ(.3, 1.6, M.dark(), 0, 0, .8)), [-14+dx, -12, -1.1], [-6,-6,-12]));
    P("13", tube([[-4.6,-3.6,-8.5],[-6.5,-3.7,-8.5],[-8,-5,-6],[-8,-8,-4.2]].map(p=>[p[0],p[1],p[2]]), 1.1, M.hose(), 36), [0,0,0], [-4,-3,-8]);
    P("4", tube([[-4.6,-0.6,-4],[-6.5,-0.5,-4],[-8,2,-6],[-8,4.5,-8.5]], 1.1, M.hose(), 36), [0,0,0], [-4,3,-8]);
    { const o = new THREE.Group(); const C = [-8,4,-8.5];
      o.add(tube([[-8,4,-8.5],[-8,10,-8.5],[-11,15,-8.5],[-18,17.5,-8.5],[-27,18,-7.5],[-31,18,-6]].map(p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]]), .75, steelP, 70));
      const t = rrect(2, 3, .5); t.holes.push(circle(0,-.6,.4)); const tab = mesh(extZ(t, .2), M.sheet()); tab.position.set(-18-C[0], 16.4-C[1], -8.5-C[2]); o.add(tab);
      P("5", o, C, [-8,10,-8]); }
    [[[-4.8,-3.6,-8.5],"x"],[[-8,-7.6,-4.2],"y"],[[-4.8,-0.6,-4],"x"],[[-8,4.1,-8.5],"y"]].forEach(([p,ax],k)=>{
      const o = new THREE.Group(); o.add(torus(1.2, .13, M.steel(), ax)); P("12", o, p, [k<2?-4:-4, k<2?-3:3, -8]); });
    /* ---- tubo de lubrificação do turbo (22), banjo 11, arruelas 10 ---- */
    const E1 = [B[0]+5.8, B[1]-1, B[2]-5], E2 = [14, 30, -13];
    { const o = new THREE.Group(), m = M.steel(); const C = E1;
      o.add(tube([[E1[0],E1[1],E1[2]],[E1[0]+1.5,E1[1]+3,E1[2]-1],[11,16,-9],[13,25,-12],[E2[0]-1,E2[1]-1.5,E2[2]],[E2[0]-.6,E2[1],E2[2]]].map(p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]]), .4, m, 60));
      o.add(cylX(1.0, 1.2, m, .6, 0, 0)); o.add(cylX(1.0, 1.2, m, E2[0]-C[0]+.6, E2[1]-C[1], E2[2]-C[2]));
      P("22", o, C, [10,6,-8]); }
    [[E1,[10,6,-8]],[E2,[10,6,-8]]].forEach(([e,off])=>{
      P("10", washer(V(1,0,0), .95, .52, .15, M.copper()), [e[0]-.1, e[1], e[2]], [off[0]-2, off[1], off[2]]);
      P("10", washer(V(1,0,0), .95, .52, .15, M.copper()), [e[0]+1.3, e[1], e[2]], [off[0]+2, off[1], off[2]]);
      P("11", bolt(V(-1,0,0), .5, 1.94, zinc, .75), [e[0]+1.4, e[1], e[2]], [off[0]+5, off[1], off[2]]); });
    /* ---- vareta (19), anéis (20), adaptador (21) ---- */
    const DA = [16, -9, -2.5];
    { const o = new THREE.Group(); o.add(hexY(1.2, 1.0, zinc)); o.add(cylY(.8, 2.2, zinc, 0, -1.4, 0)); o.add(cylY(.75, 1.4, zinc, 0, 1.2, 0)); P("21", o, DA, [0,0,-8]); }
    P("20", torus(.68, .11, M.rubber()), [DA[0], DA[1]-.6, DA[2]], [0,-3,-8]);
    P("20", torus(.68, .11, M.rubber()), [DA[0], DA[1]+1.6, DA[2]], [0,6,-8]);
    { const o = new THREE.Group(); o.add(cylY(.25, 30, M.steel(), 0, -14, 0)); o.add(cylY(.7, 1.2, M.steel(), 0, 1.4, 0));
      o.add(mesh(new THREE.TorusGeometry(1.4, .35, 10, 24), M.orange())); o.children[2].position.y = 3.8;
      P("19", o, [DA[0], DA[1]+30, DA[2]], [0,14,-8]); }
    /* ---- adaptador da bomba alimentadora (34) + junta (35) ---- */
    const AD = [-20, 3, 0];
    const adShape = (h) => { const s = new THREE.Shape(); s.absarc(-2.6,0,1.3,Math.PI/2,Math.PI*1.5,false); s.absarc(2.6,0,1.3,-Math.PI/2,Math.PI/2,false); s.lineTo(-2.6,1.3);
      s.holes.push(circle(-2.6,0,.45)); s.holes.push(circle(2.6,0,.45)); if(h) s.holes.push(circle(0,0,1.0)); return s; };
    P("35", mesh(extZ(adShape(true), .15), M.gasket()), [AD[0], AD[1], -.15], [0,0,-4]);
    { const o = new THREE.Group(); const p = mesh(extZ(adShape(false), .6, .05), cast); p.position.z = -.75; o.add(p); o.add(cylZ(1.4, 1.6, cast, 0, 0, -1.4)); P("34", o, AD, [0,0,-8]); }
    [-2.6, 2.6].forEach(dx=>P("2", bolt(V(0,0,1), .4, 2.55, zinc, .7), [AD[0]+dx, AD[1], -.75], [0,0,-14]));
    /* ---- dentro do cárter: luvas (6), parafusos (7) da bomba, filtro de sucção (27) ---- */
    const PU = [24, -13, 14];
    [[-4,0],[4,0]].forEach(([dx,dz])=>{
      P("6", cylY(.8, 1.2, M.steel()), [PU[0]+dx, PU[1]+.6, PU[2]+dz], [0,5,0]);
      P("7", bolt(V(0,1,0), .5, 6.57, zinc, .85), [PU[0]+dx, PU[1]-5, PU[2]+dz], [0,-10,0]); });
    const SF = [PU[0]-9, PU[1]-3, PU[2]];
    { const o = new THREE.Group(), m = M.steel();
      const s = rrect(5, 2.8, 1.3); s.holes.push(circle(-1.7,0,.35)); s.holes.push(circle(1.7,0,.35)); const f = mesh(extX(s, .5), m); f.position.x = -.5; o.add(f);
      o.add(tube([[-.5,0,0],[-4,0,0],[-6.5,-1.5,0],[-7.5,-5,0],[-7.5,-8,0]], .9, m, 30));
      o.add(lathe([[0,0],[4.5,0],[4.5,.6],[1,1.8],[1,2.2],[0,2.2]], m, 32)); o.children[2].position.set(-7.5,-10.2,0);
      o.add(cylY(4.4, .1, M.dark(), -7.5, -10.25, 0));
      P("27", o, SF, [-8,-6,0]); }
    { const s = rrect(5, 2.8, 1.3); s.holes.push(circle(-1.7,0,.35)); s.holes.push(circle(1.7,0,.35)); s.holes.push(circle(0,0,.9));
      P("28", mesh(extX(s, .12), M.gasket()), [SF[0]+.02, SF[1], SF[2]], [-3,-6,0]); }
    [-1.7, 1.7].forEach(dz=>{
      P("30", torus(.42, .1, M.dark(), "x"), [SF[0]-.6, SF[1], SF[2]-dz], [-14,-6,0]);
      P("29", bolt(V(1,0,0), .3, 2.0, zinc, .55), [SF[0]-.7, SF[1], SF[2]-dz], [-18,-6,0]); });
  }});
