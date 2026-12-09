/* Conj. Radiador Nacional — 6075 P1 (FIG_13R) */
REG({ id:"d122f45e-6923-4ebd-9af1-903cc2f6fd86", modelo:"P1",
  onde:"Na frente do trator, atrás da grade: radiador entre os dois suportes laterais, tela de proteção na frente e coifa da ventoinha atrás.",
  cam:[-1.1,.5,1],
  fonte:"Desenho FIG_13R do catálogo P1 (radiador nacional). Remoção do radiador e das vedações laterais e inferior: Manual de Serviço Linha 6000, p. 137; tampa de 13 psi: p. 136; limpeza da proteção contra lixo: p. 51. Torques: tabela \"Radiador\", p. 82. Medidas estimadas pelo desenho. Os suportes laterais (11 e 19 no desenho) foram postos LD = lado direito e LE = lado esquerdo do operador; as mangueiras 22 e 23 não foram ligadas a um código com certeza.",
  alias:{"A14":["A8","A1","A15"]},
  numDesenho:{"A18":"1","A3":"2","A4":"3","A9":"4","A15":"5","A6":"6","A7":"9","A8":"10","A14":"13","A21":"20"},
  steps:[
    {t:"Tela de proteção", d:"Puxe a proteção contra impurezas (A3) pelos trilhos superior (A18) e inferior (A4) para limpar (p. 51).", refs:["A3","A18","A4"]},
    {t:"Drenar", d:"Motor frio: abra a tampa (A1) e a torneira de dreno (A15) com a mangueira (A6). Nunca abra a tampa quente; ela trabalha a 13 psi (p. 136).", refs:["A1","A15","A6"]},
    {t:"Reservatório", d:"Solte a mangueira de retorno (A5), os parafusos (A10, A12) e tire o reservatório (A9) do suporte (A7).", refs:["A5","A10","A12","A9","A7"]},
    {t:"Mangueiras do motor", d:"Solte as abraçadeiras (A19) e tire as mangueiras do radiador (A25, A26). Abraçadeiras: <em>5 ± 1 Nm</em> (p. 82).", refs:["A19","A25","A26"]},
    {t:"Suporte do tubo de admissão", d:"Solte o parafuso (A22), a braçadeira (A23), a abraçadeira (A2) e os suportes (A24, A17) de cima do radiador.", refs:["A22","A23","A2","A24","A17"]},
    {t:"Coifa", d:"Tire a proteção da ventoinha (A21).", refs:["A21"]},
    {t:"Radiador", d:"Solte os parafusos (A20) com arruelas (A13) dos suportes LD (A11) e LE (A16) e levante o radiador (A8). Parafusos de montagem do radiador: <em>25 ± 3 Nm</em> (p. 82).", refs:["A20","A13","A11","A16","A8"]}],
  build(P){
    const alu = M.alu(), dark = M.dark(), steel = M.steel(), blk = M.black(), rub = M.hose(), zinc = M.zinc();
    /* radiador */
    { const o = new THREE.Group();
      o.add(box(5, 60, 52, dark));
      for(let i=0;i<26;i++) o.add(box(5.2, 60, .35, alu, 0, 0, -25+i*2));
      o.add(box(5.4, 1.2, 52, blk)); o.add(box(5.4, 60, 1.2, blk));
      const tt = rbox(8, 7, 54, 1.4, M.plastic()); tt.position.y = 33.5; o.add(tt);
      const tb = rbox(8, 7, 54, 1.4, M.plastic()); tb.position.y = -33.5; o.add(tb);
      [-28, 28].forEach(z=>o.add(box(7, 74, 2.5, blk, 0, 0, z)));
      o.add(cylY(2.4, 4, M.plastic(), 1, 38.5, 14));
      o.add(cylX(2.4, 8, M.plastic(), 6, 33, -10)); o.add(cylX(2.4, 8, M.plastic(), 6, -33, 12));
      P("A8", o, [0,0,0], [0,0,0]); }
    P("A1", wrap(cylY(3.3, 1.5, M.black(), 0, 0, 0), box(5.8, .7, 1, M.black(), 0, 1.1, 0)), [1,41.2,14], [1,16,0]);
    P("A15", wrap(cylY(1, 2, M.brass(), 0, 0, 0), cylZ(.6, 2.5, M.brass(), 0, -.3, 1.5), box(.4, 1.6, .6, M.orange(), 0, .4, -1.2)), [-1,-38,-20], [-10,-10,0]);
    P("A6", tube([[-1,-39.3,-20],[-2,-44,-20],[-5,-50,-18],[-4,-58,-16]], .6, rub, 24), [0,0,0], [-12,-14,0]);
    /* suportes laterais */
    const side = z => { const o = new THREE.Group(), s = z>0?1:-1;
      o.add(box(9, 82, .5, blk, 0, 0, 0)); o.add(box(.5, 82, 4, blk, 4.5, 0, -s*2));
      o.add(box(18, .6, 9, blk, 0, -41, -s*4)); [-20, 5, 25].forEach(y=>o.add(box(3, 4, 3, blk, 4, y, -s*3.5))); return o; };
    P("A11", side(-1), [0,-2,-30.5], [0,0,-30]);
    P("A16", side(1), [0,-2,30.5], [0,0,30]);
    [[-20,-31],[5,-31],[-20,31],[5,31]].forEach(([y,z])=>{
      P("A20", bolt(V(0,0,z>0?-1:1), .5, 3, zinc, .9), [4,y,z+(z>0?1.5:-1.5)], [4,y,z*2.2]);
      P("A13", washer(V(0,0,z>0?1:-1), 1.2, .55, .5, zinc), [4,y,z+(z>0?.9:-.9)], [4,y,z*1.9]); });
    /* tela de proteção e trilhos */
    { const o = new THREE.Group();
      const f = rrect(56, 66, 1); f.holes.push(rrect(53, 63, .6)); o.add(mesh(extX(f, .8, .1), blk));
      o.add(box(.6, 63, .8, blk)); o.add(box(.6, .8, 53, blk));
      for(let i=0;i<26;i++) o.add(box(.1, 63, .08, M.sheet(), .4, 0, -26+i*2.08));
      P("A3", o, [-11,0,0], [-34,0,0]); }
    P("A18", wrap(box(3, .5, 58, steel, 0, 0, 0), box(.5, 2, 58, steel, -1.5, -1, 0)), [-10.5,33.5,0], [-34,14,0]);
    P("A4", wrap(box(3, .5, 58, steel, 0, 0, 0), box(.5, 2, 58, steel, -1.5, 1, 0)), [-10.5,-33.5,0], [-34,-14,0]);
    /* reservatório na frente, alto, lado direito */
    const RX = -9, RY = 24, RZ = -16;
    { const o = new THREE.Group(), w = M.color(0x34383b, 0, .6);
      o.add(rbox(9, 12, 12, 2, w)); o.add(cylY(1.8, 2, w, 0, 7, 2)); o.add(cylX(.5, 3, w, 5, -4, -4));
      o.add(cylY(2.2, 1.2, M.black(), 0, 8.4, 2));
      P("A9", o, [RX,RY,RZ], [-22,18,-10]); }
    P("A7", wrap(box(.5, 14, 10, blk, 0, 0, 0), box(8, .5, 10, blk, -4, -7, 0)), [RX+5,RY,RZ], [-14,14,-10]);
    [[3,-3],[3,3],[-3,-3],[-3,3]].forEach(([dy,dz])=>{
      P("A10", bolt(V(1,0,0), .4, 1.6, zinc, .7), [RX+4.1,RY+dy,RZ+dz], [-8,14,-10]);
      P("A12", washer(V(1,0,0), 1.25, .45, .3, zinc), [RX+4.4,RY+dy,RZ+dz], [-6,14,-10]); });
    P("A5", tube([[RX+5,RY-4,RZ-4],[0,28,-10],[1,38,10],[1,39.5,13]], .45, rub, 30), [0,0,0], [-6,10,-6]);
    /* coifa da ventoinha */
    { const sh = rrect(56, 66, 3); sh.holes.push(circle(0, 0, 26));
      const o = wrap(mesh(extX(sh, 1, .2), blk));
      o.add(rot(wrap(lathe([[26,0],[26.8,0],[27.6,9],[26.8,9]], blk, 48)), 0, 0, -90));
      P("A21", o, [5,0,0], [30,0,0]); }
    /* mangueiras para o motor */
    P("A26", tube([[10,33,-10],[16,34,-10],[22,37,-8],[28,40,-5]], 2.6, rub, 30), [0,0,0], [26,12,-6]);
    P("A25", tube([[10,-33,12],[15,-33,12],[20,-26,11],[25,-16,8]], 2.6, rub, 30), [0,0,0], [26,-12,6]);
    [[10.8,33,-10],[10.8,-33,12]].forEach(p=>P("A19", wrap(torus(2.85, .3, zinc, "x"), box(.8, 1, 1.2, zinc, 0, 3, 0)), p, [30,p[1]*.3,p[2]*.3]));
    /* suporte do tubo de admissão sobre o radiador */
    P("A17", wrap(box(14, .5, 4, blk, 0, 0, 0), box(.5, 4, 4, blk, -7, -2, 0)), [6,37.5,0], [10,20,0]);
    P("A24", wrap(box(4, 8, .5, blk, 0, 4, 0), box(4, .5, 4, blk, 0, 0, 2)), [10,37.8,0], [14,30,0]);
    P("A2", wrap(rot(wrap(mesh(extZ((()=>{ const s = new THREE.Shape(); s.absarc(0,0,4.2,0,Math.PI,false); s.lineTo(-5.5,0); s.lineTo(-5.5,-.3); s.lineTo(-3.9,-.3); s.absarc(0,0,3.9,Math.PI,0,true); s.lineTo(5.5,-.3); s.lineTo(5.5,0); s.closePath(); return s; })(), 3), steel)), 0, 0, 0)), [10,46,-1.5], [14,46,0]);
    P("A23", wrap(box(5, .4, 3, steel, 0, 0, 0), box(.4, 3, 3, steel, 2.5, 1.5, 0)), [6,38,8], [8,24,12]);
    P("A22", bolt(V(0,-1,0), .4, 1.6, zinc, .7), [10,46.2,-4.5], [14,56,0]);
  }});
