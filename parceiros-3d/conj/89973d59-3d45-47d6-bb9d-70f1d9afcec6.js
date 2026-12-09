/* conjunto sensibilidade DC (sensor de tração do terceiro ponto) */
REG({ id:"89973d59-3d45-47d6-bb9d-70f1d9afcec6",
  onde:"Na traseira da carcaça do hidráulico, no ponto do terceiro ponto: o braço superior do engate prende na alavanca de sensibilidade (11), que empurra as extensões (18) contra as duas molas do sensor no alojamento (2).",
  cam:[.8,.65,1.2],
  fonte:"Processo de montagem do compartimento da mola e ajuste do controle de tração DC, Manual de Serviço Linha 6000, p. 324-325. O manual descreve o compartimento com uma mola sensora; este conjunto tem duas, e a ordem das peças segue o desenho do catálogo.",
  steps:[
    {t:"Molas do sensor", d:"Em cada furo do alojamento: assento inferior (22), mola do sensor de sensibilidade (24), mola de batente (6) e eixo do sensor (23).", refs:["22","24","6","23"]},
    {t:"Calço e assento", d:"Calço do sensor de tração 0,5 mm (17) e assento externo (25). Use o calço entre a mola sensora e a base da mola; se houver folga entre a base da mola e o compartimento, elimine com calços de <em>0,1-5 mm</em> (p. 324). Flutuação medida: <em>0,1-0,2 (máx)</em> (p. 325).", refs:["17","25"]},
    {t:"Chapas e alojamento", d:"Alojamento da mola da chapa (19), chapa da junta de expansão (1) e parafusos M10x28 (3). Coloque o subconjunto na carcaça do hidráulico (p. 324) com os parafusos M12x35 (21) e os bujões 1/8 NPTF (13).", refs:["19","1","3","2","21","13"]},
    {t:"Extensões", d:"Extensões DC (18) nas pontas dos eixos, travadas com contrapinos (16), e os foles (15). O manual aperta o fuso da articulação superior da extensão segurando a porca: <em>70-80 Nm</em> (p. 324).", refs:["18","16","15"]},
    {t:"Suporte da manivela", d:"Suporte manivela (7) na traseira com os parafusos M16x45 (10).", refs:["7","10"]},
    {t:"Alavanca de sensibilidade", d:"Alavanca (11) com o suporte (12) e parafusos M10 (14); pino do terceiro ponto (8) com o pino graxeiro (9) e o parafuso M8 (20).", refs:["11","12","14","8","9","20"]},
    {t:"Terceiro ponto", d:"Pino com cabeça (4) no furo escolhido da alavanca e contrapino (5). Depois ajuste o êmbolo DC com a alavanca de tração na marca 5 (p. 324).", refs:["4","5"]}],
  build(P){
    const A = (ref, obj, b, e) => P(ref, obj, b, e, true);
    const st = M.steel(), cast = M.cast(), red = M.red(), zn = M.zinc(), dk = M.dark();
    const ZS = [3.6, -3.6], PIV = [16,-4.5];
    const latheX = (pts, m, seg) => { const o = lathe(pts, m, seg); o.rotation.z = -Math.PI/2; return wrap(o); };
    const cot = () => { const o = new THREE.Group(); o.add(torus(.25, .06, zn, "x")); o.children[0].position.y = .2; o.add(cylY(.07, 1.9, zn, 0, -.9, .06)); o.add(cylY(.07, 1.7, zn, 0, -.8, -.06)); return o; };
    /* alojamento do controle de profundidade (2) */
    { const o = new THREE.Group();
      const s = rrect(16, 8, 2.5); ZS.forEach(z=>s.holes.push(circle(-z, 0, 3.2)));
      const b = mesh(extX(s, 10, .1), red); b.position.x = -10; o.add(b);
      o.add(box(10, 1.6, 21, red, -5, -4.8, 0));
      o.add(box(4, 2, 4, red, -5, 4.6, 0));
      A("2", o, [0,0,0], [-46,0,0]); }
    [[-7.5,9],[-2.5,9],[-7.5,-9],[-2.5,-9]].forEach(([x,z])=>{ const o = new THREE.Group(); o.add(cylY(.95, 1.2, dk, 0, .6, 0)); o.add(cylY(.6, 3.5, dk, 0, -1.75, 0));
      A("21", o, [x,-4,z], [x-46,10,z]); });
    [[-6.5,0],[-3.5,0]].forEach(([x,z])=>{ const o = new THREE.Group(); o.add(hexY(.55, .5, zn)); o.children[0].position.y = .25; A("13", o, [x,5.6,z], [x-46,10,z]); });
    ZS.forEach((z,i)=>{
      /* assento inferior, mola, mola de batente, eixo */
      { const o = new THREE.Group(); o.add(annX(2.9, .85, .4, st, -.2)); o.add(annX(1.4, .85, .8, st, .2)); A("22", o, [-8.8,0,z], [-43,0,z]); }
      { const s = rot(spring(2.35, .42, 6.6, 5, M.color(0x3b4246,.5,.45)), 0, 0, -90); s.position.x = -3.3; A("24", wrap(s), [-5,0,z], [-36,0,z]); }
      A("6", annX(1.3, .85, 3, M.steel(), -1.5), [-4.5,0,z], [-11,0,z]);
      { const o = latheX([[0,0],[1.1,0],[1.1,.6],[.8,.6],[.8,13],[0,13]], st); const sp = mesh(extX(gearShape(.72, .82, 10), 1.5), st); sp.position.x = 11.5; o.add(sp);
        A("23", o, [-9.2,0,z], [-30,0,z]); }
      A("17", annX(2.8, .85, .1, zn, -.05), [-.9,0,z], [-8,0,z]);
      A("25", annX(2.9, .85, .4, st, -.2), [-.5,0,z], [-6,0,z]);
      /* extensão DC, contrapino e fole */
      { const o = latheX([[0,0],[1.8,0],[1.8,.8],[1.3,.8],[1.3,10.4],[1.1,10.5],[0,10.5]], st); A("18", o, [3,0,z], [12,0,z]); }
      A("16", cot(), [4.6,1.4,z], [16,7,z]);
      { const pts = [[1.35,0],[2.4,0],[2.4,.6]]; for(let k=0;k<5;k++){ pts.push([2.7, .9+k*.9]); pts.push([2.3, 1.35+k*.9]); } pts.push([2.4,5.4],[1.35,5.4]);
        const b = lathe(pts.map(([r,y])=>[r,y]), M.rubber(), 28); b.rotation.z = -Math.PI/2; A("15", wrap(b), [3.4,0,z], [25,0,z]); }
    });
    /* chapas e parafusos */
    const PB = [[8.5,0],[-8.5,0],[0,3.4],[0,-3.4]];
    { const s = rrect(21, 9, 4.4); ZS.forEach(z=>s.holes.push(circle(-z,0,1.0))); PB.forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      const m = mesh(extX(s, .8, .05), cast); A("19", wrap(m), [0,0,0], [-3,0,0]); }
    { const o = new THREE.Group(); const s = rrect(21, 9, 4.4); ZS.forEach(z=>s.holes.push(circle(-z,0,2.0))); PB.forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      o.add(mesh(extX(s, .3), zn)); ZS.forEach(z=>{ const t = torus(1.9, .14, M.rubber(), "x"); t.position.set(.15,0,z); o.add(t); });
      A("1", o, [.8,0,0], [.5,0,0]); }
    PB.forEach(([a,b])=>A("3", bolt(V(-1,0,0), .5, 2.8, zn, .85), [1.1,b,-a], [5,b,-a]));
    /* suporte manivela (7) */
    { const o = new THREE.Group();
      const ch = poly([[9,-7],[14,-7],[18,-6],[18,-3],[14,4],[9,5]]); ch.holes.push(circle(PIV[0],PIV[1],1.3));
      [6.5,-6.5].forEach(z=>{ const c = mesh(extZ(ch, 1.6, .1), cast); c.position.z = z-.8; o.add(c); o.add(cylZ(2.1, 1.8, cast, PIV[0], PIV[1], z)); });
      const fl = rrect(16, 11, 1.5); ZS.forEach(z=>fl.holes.push(circle(-z,0,2.0))); [[4.8,4],[-4.8,4],[4.8,-4],[-4.8,-4]].forEach(([a,b])=>fl.holes.push(circle(a,b,.85)));
      const f = mesh(extX(fl, 1.6, .1), cast); f.position.x = 9; o.add(f);
      o.add(box(5, 1.6, 11.4, cast, 11.5, -6.2, 0));
      o.position.set(-13,1,0); A("7", wrap(o), [13,-1,0], [35,-1,0]); }
    [[4.8,4],[-4.8,4],[4.8,-4],[-4.8,-4]].forEach(([a,b])=>A("10", bolt(V(-1,0,0), .8, 4.5, zn, 1.3), [10.6,b,-a], [47,b,-a]));
    /* alavanca de sensibilidade (11) */
    { const o = new THREE.Group(), m = M.color(0x3a3f44,.45,.5);
      const s = poly([[14.5,2.5],[17.5,2.5],[17.5,-6],[18.6,-17],[13.4,-17],[14.5,-6]]); s.holes.push(circle(PIV[0],PIV[1],1.3)); [-9,-12,-15].forEach(y=>s.holes.push(circle(16,y,1.05)));
      [2.2,-2.2].forEach(z=>{ const p = mesh(extZ(s, 1.2, .08), m); p.position.z = z-.6; o.add(p); });
      o.add(box(1, 4.5, 3.2, m, 15, .2, 0)); o.add(box(4, 1.4, 3.2, m, 16, -17.5+.7, 0));
      o.position.set(-16,7,0); A("11", wrap(o), [16,-7,0], [54,-7,0]); }
    { const s = rrect(9.2, 3.5, .8); [[0,1],[0,-1]].forEach(([a,b])=>s.holes.push(circle(a,b,.55))); const m = mesh(extX(s, 1, .05), st); m.position.x = -.5; A("12", wrap(m), [14,0,0], [45,0,0]); }
    [1,-1].forEach(y=>A("14", bolt(V(1,0,0), .5, 2.2, zn, .85), [13.3,y,0], [41,y,0]));
    { const o = new THREE.Group(); o.add(cylZ(1.25, 16, st, 0, 0, 0)); o.add(cylZ(1.8, .8, st, 0, 0, 8.4)); o.add(box(2.4, 1.2, .8, st, 1.4, 0, 8.4)); o.add(annZ(1.26, 1.1, .2, dk, 0, 0, -7));
      A("8", o, [PIV[0],PIV[1],0], [PIV[0]+22,PIV[1],-26]); }
    { const o = new THREE.Group(); o.add(hexZ(.45, .5, M.brass())); o.add(cylZ(.3, .6, M.brass(), 0, 0, .55)); o.add(sphere(.32, M.brass(), 0, 0, .95)); A("9", o, [PIV[0],PIV[1],9.05], [PIV[0]+22,PIV[1],-14]); }
    A("20", bolt(V(0,0,-1), .4, 1.6, zn, .7), [PIV[0]+2,PIV[1],8.8], [PIV[0]+24,PIV[1],-12]);
    { const o = new THREE.Group(); o.add(cylZ(1.0, 8, st, 0, 0, 0)); o.add(cylZ(1.6, .6, st, 0, 0, 4.3)); A("4", o, [16,-12,0], [54,-12,22]); }
    A("5", rot(cot(), 0, 0, 0), [16,-10.8,-3.5], [54,-8,14]);
  }});
