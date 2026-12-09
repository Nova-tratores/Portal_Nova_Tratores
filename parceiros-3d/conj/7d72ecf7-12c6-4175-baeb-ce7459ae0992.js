/* bloco do motor */
REG({ id:"7d72ecf7-12c6-4175-baeb-ce7459ae0992",
  onde:"Corpo principal do motor, no centro do trator: bloco de 4 cilindros com capas dos mancais embaixo e o cárter de óleo de ferro fundido, que também é peça estrutural (p. 99). Árvore de cames assumida no lado direito.",
  cam:[-.9,.45,1.2],
  fonte:"Capas e mancais: Manual de Serviço Linha 6000, p. 123 a 126. Buchas do eixo de comando e bujão traseiro: p. 112. Bujão do cárter: p. 52. Torques: tabelas das p. 79, 80 e 81 (leitura na ordem dos itens).",
  alias:{"1":["2","3","4","7","9","8"]},
  loff:{"1":[0,12,14]},
  steps:[
    {t:"Bujões e galerias", d:"No bloco (2), bujões de vedação (5, 6), soquetes sextavados (16, 30) e bujões M14 (20). Plugue da galeria de óleo lateral: <em>20 +/- 3</em> Nm; plugue da galeria principal: <em>25 +/- 4</em> Nm (tabela da p. 79).", refs:["2","5","6","16","30","20"]},
    {t:"Buchas do eixo de comando", d:"Prense as buchas dianteira (7) e demais (9) com os furos de óleo coincidindo em até 80% da área; as traseiras rentes ao furo. Peças de reposição vêm semiacabadas e são alargadas em linha (p. 112).", refs:["7","9"]},
    {t:"Bujão de expansão traseiro", d:"Instale o bujão de expansão (26) do mancal traseiro com selante de boa qualidade no bujão e na base (p. 112).", refs:["26"]},
    {t:"Pinos, luvas e conectores", d:"Pinos (11, 12), pinos guia (29), luvas guia (15), prisioneiro (28), conectores (24) e pino de marcação do ponto de injeção (25).", refs:["11","12","29","15","28","24","25"]},
    {t:"Bicos de resfriamento", d:"Bicos de resfriamento do pistão (13) com parafusos Allen (14): <em>10 +/- 1</em> Nm (p. 81).", refs:["13","14"]},
    {t:"Capas dos mancais", d:"Capas dianteiras (4) e traseira (3) nas posições numeradas de 1 a 4 a partir da frente; capas não são vendidas avulsas (p. 123). Parafusos (8): <em>202 +/- 10 Nm</em> (tabela da p. 79, item 1 do cárter, “Parafusos principais da tampa do mancal”; o texto dessa tabela sai embaralhado na extração: conferir no manual). Folga de óleo do mancal principal: <em>0.038</em> a <em>0.093</em> mm (p. 126).", refs:["4","3","8"]},
    {t:"Dreno de água", d:"Junta (17), chapa da carcaça do dreno (19) e parafusos (18).", refs:["17","19","18"]},
    {t:"Cárter de óleo", d:"Cárter de óleo (23) com os parafusos longos (22) e os curtos (21). Parafusos de montagem do coletor de óleo: <em>25 +/- 3</em> Nm (tabela da p. 80).", refs:["23","22","21"]},
    {t:"Bujão de dreno", d:"Bujão (10) com arruela de vedação nova (27): <em>60 Nm</em> (p. 52, troca do óleo do motor). A tabela de torques da p. 80 traz para o plugue de drenagem de óleo (coletor de óleo) <em>85 +/- 5 Nm</em>; conferir: o manual traz dois valores.", refs:["10","27"]}],
  build(P){
    const CX = [-17.4,-5.8,5.8,17.4], J = [-23.2,-11.6,0,11.6,23.2], DECK = 31, CAMY = 9, CAMZ = -10.5;
    const zinc = M.zinc(), steel = M.steel();
    /* bloco */
    { const o = new THREE.Group(), c = M.color(0x8f989d,.45,.6), dk = M.color(0x4b5155,.4,.6);
      const top = rrect(52, 25, 1.2); CX.forEach(x=>top.holes.push(circle(x,0,4.85)));
      const t = mesh(extY(top, DECK-12), c); t.position.y = 12; o.add(t);
      J.forEach(x=>[-7.5,7.5].forEach(z=>o.add(cylY(.75, .04, M.black(), x, DECK+.02, z))));
      [-12.9,12.9].forEach(z=>{ [15,28].forEach(y=>o.add(box(52, .6, .8, c, 0, y, z))); });
      [-13.4,13.4].forEach(z=>o.add(box(52, 19, 1.2, c, 0, 2.5, z)));
      J.forEach(x=>{ const s = new THREE.Shape(); s.moveTo(12.8,0); s.lineTo(12.8,12); s.lineTo(-12.8,12); s.lineTo(-12.8,0); s.lineTo(-3.25,0);
        s.absarc(0,0,3.25,Math.PI,0,true); s.lineTo(12.8,0); const b = mesh(extX(s, 2.4), c); b.position.x = x-1.2; o.add(b); });
      { const s = rrect(28, 40, 2, 0, 11); s.holes.push(circle(0,0,4.2)); s.holes.push(circle(-CAMZ, CAMY, 3.0));
        const f = mesh(extX(s, 1.6, .05), c); f.position.x = -27.6; o.add(f); }
      { const s = rrect(40, 46, 3, 0, 9); s.holes.push(circle(0,0,7.3)); s.holes.push(circle(-CAMZ, CAMY, 2.8));
        const r = mesh(extX(s, 1.6, .05), c); r.position.x = 26; o.add(r); }
      { const s = rrect(54, 30, 1.5); s.holes.push(rrect(50, 26, 1)); const p = mesh(extY(s, 1), c); p.position.y = -7; o.add(p); }
      o.add(cylX(3.2, 52, dk, 0, CAMY, CAMZ));
      o.add(box(8, 8, 1, c, 8, 4, -14.5)); o.add(cylZ(2.4, .6, M.black(), 8, 4, -15.1));
      o.add(box(10, 6, 1.4, c, -4, 6, 14.6)); o.add(box(10, 6, 1.4, c, 16, 6, 14.6));
      P("2", o, [0,0,0], [0,0,0]); }
    /* capas e parafusos dos mancais */
    const cap = (w) => { const s = new THREE.Shape(); s.moveTo(-6,0); s.lineTo(-3.25,0); s.absarc(0,0,3.25,Math.PI,Math.PI*2,false);
      s.lineTo(6,0); s.lineTo(6,-5); s.lineTo(4.5,-6.5); s.lineTo(-4.5,-6.5); s.lineTo(-6,-5); s.lineTo(-6,0);
      const m = mesh(extX(s, w, .06), M.cast()); m.position.x = -w/2; return wrap(m); };
    J.forEach((x,i)=>{ P(i===4 ? "3" : "4", cap(i===4 ? 3.4 : 2.6), [x,0,0], [0,-14,0]);
      [-4.6,4.6].forEach(z=>P("8", bolt(V(0,1,0), .7, 10, M.dark(), 1.15), [x,-6.5,z], [0,-30,0])); });
    /* buchas do eixo de comando e bujão traseiro */
    J.forEach((x,i)=>P(i===0 ? "7" : "9", annX(2.65, 2.45, i===0 ? 2.15 : 1.5, M.bronze(), -(i===0 ? 2.15 : 1.5)/2), [x,CAMY,CAMZ], [-34-(4-i)*3.5,CAMY,CAMZ], true));
    P("26", wrap(rot(lathe([[0,0],[2.8,0],[2.8,.2],[2.4,.3],[0,.5]], M.steel(), 32), 0, 0, -90)), [27.6,CAMY,CAMZ], [8,0,-12]);
    /* bujões */
    const disc = (r, dir) => { const d = lathe([[0,0],[r,0],[r,.22],[r-.25,.16],[0,.1]], M.steel(), 28); d.quaternion.setFromUnitVectors(V(0,1,0), V(...dir)); return wrap(d); };
    [-11.6,0,11.6].forEach(x=>P("5", disc(2.0,[0,0,1]), [x,20,12.5], [0,0,6]));
    [-20,20].forEach(x=>P("6", disc(1.25,[0,0,-1]), [x,22,-12.5], [0,0,-6]));
    const hexPlug = (r, dir) => { const h = hexY(r, .6, M.steel()); const g = wrap(h); g.quaternion.setFromUnitVectors(V(0,1,0), V(...dir)); return g; };
    [[20,9],[6,5],[26,-6]].forEach(([y,z])=>P("20", hexPlug(1.0,[-1,0,0]), [-27.9,y,z], [-6,0,0]));
    [[24,12],[-4,-14]].forEach(([y,z])=>P("20", hexPlug(1.0,[1,0,0]), [27.9,y,z], [6,0,0]));
    [[16,-12],[28,11],[2,-6],[30,0]].forEach(([y,z])=>P("30", hexPlug(.5,[-1,0,0]), [-27.8,y,z], [-6,0,0]));
    [[18,-16],[30,-10]].forEach(([y,z])=>P("16", hexPlug(.55,[1,0,0]), [27.8,y,z], [6,0,0]));
    /* pinos, luvas, conectores */
    [-11,11].forEach(z=>P("11", cylX(.63, 5.4, steel), [-28.4,-3,z], [-8,0,0]));
    [-17,17].forEach(z=>P("12", cylX(.4, 1.8, steel), [28.1,28,z], [6,0,0]));
    [-15,15].forEach(z=>P("29", cylX(.4, 1.6, steel), [28.0,-12,z], [6,0,0]));
    [[-24,10],[24,-10]].forEach(([x,z])=>P("15", annY(.85, .55, 1.4, steel), [x,DECK-.6,z], [0,8,0]));
    P("28", cylX(.4, 4.5, zinc), [-28.6,22,-11], [-8,0,0]);
    P("24", wrap(cylZ(.6, 1.2, M.brass(), 0, 0, .6), (()=>{ const h = hexZ(.9, .7, M.brass()); h.position.z = 1.4; return h; })()), [20,26,12.5], [0,0,6]);
    P("24", wrap(cylX(.6, 1.2, M.brass(), -.6, 0, 0), (()=>{ const h = hexX(.9, .7, M.brass()); h.position.x = -1.4; return h; })()), [-27.6,-4,3], [-6,0,0]);
    P("25", wrap(cylX(.4, 3, steel, 1.5, 0, 0), cylX(.7, .6, M.red(), 3.2, 0, 0)), [27.6,-10,-18], [8,0,0]);
    /* bicos de resfriamento do pistão */
    CX.forEach(cx=>{ const o = new THREE.Group(), b = M.brass();
      o.add(box(2.2, 1.0, 1.6, M.steel())); o.add(tube([[-.6,.4,-.4],[-1.4,1.6,-1.4],[-1.8,3.0,-2.4]], .18, b, 14));
      P("13", o, [cx+3.5,10.5,6.5], [0,32,0]);
      P("14", bolt(V(0,1,0), .3, 2.5, zinc, .5), [cx+4.2,9.8,6.5], [0,26,0]); });
    /* dreno de água */
    { const s = rrect(6, 3.2, .8); [[-1.9,0],[1.9,0]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("17", mesh(extZ((()=>{ const g = rrect(6, 3.2, .8); g.holes.push(circle(0,0,.9)); [[-1.9,0],[1.9,0]].forEach(([a,b])=>g.holes.push(circle(a,b,.45))); return g; })(), .15), M.gasket()), [-16,14,12.5], [0,0,3]);
      P("19", mesh(extZ(s, .5, .04), M.cast()), [-16,14,12.65], [0,0,6]); }
    [-1.9,1.9].forEach(dx=>P("18", bolt(V(0,0,-1), .4, 2.55, zinc, .65), [-16+dx,14,13.2], [0,0,9]));
    /* cárter de óleo */
    const OP = [0,-40,0];
    { const o = new THREE.Group(), c = M.color(0x7f878b,.45,.6);
      const s = rrect(54, 30, 2); s.holes.push(rrect(50, 26, 1.5)); const w = mesh(extY(s, 14, .05), c); w.position.y = -21; o.add(w);
      o.add(box(54, 1, 30, c, 0, -21.5, 0));
      for(let i=0;i<10;i++){ const x = -23.4+i*5.2; [-14,14].forEach(z=>o.add(cylY(.95, 14, c, x, -14, z))); }
      o.add(cylY(.95, 14, c, -26.5, -14, 0));
      [-14,0,14].forEach(x=>o.add(box(.6, 13, 26, c, x, -14.5, 0)));
      o.add(cylY(1.6, .8, c, 12, -22.2, 0));
      P("23", o, [0,0,0], OP); }
    for(let i=0;i<10;i++){ const x = -23.4+i*5.2; [-14,14].forEach(z=>P("22", bolt(V(0,1,0), .4, 14.6, zinc, .65), [x,-22.2,z], [0,-55,0])); }
    P("22", bolt(V(0,1,0), .4, 14.6, zinc, .65), [-26.5,-22.2,0], [0,-55,0]);
    [-8,8].forEach(z=>{ P("21", bolt(V(-1,0,0), .4, 4.55, zinc, .65), [27.3,-12,z], [6,-40,0]); P("21", bolt(V(1,0,0), .4, 4.55, zinc, .65), [-27.3,-12,z], [-6,-40,0]); });
    P("27", annY(1.8, 1.3, .15, M.copper()), [12,-22.75,0], [0,-58,0]);
    P("10", wrap(hexY(1.4, .9, M.steel()), cylY(1.3, 1.5, M.steel(), 0, 1.0, 0)), [12,-23.3,0], [0,-62,0]);
  }});
