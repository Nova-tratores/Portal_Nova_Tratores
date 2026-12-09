/* trombetas do eixo traseiro (RAC) com redução planetária */
REG({ id:"74b657ce-7e79-4d85-a167-3d79cb19792f",
  onde:"Nos dois lados do compartimento traseiro da transmissão: cada porta planetárias (trombeta) é aparafusado na lateral, com o planetário por dentro, engrenado na coroa, e o flange do eixo para fora, onde vai a roda traseira.",
  cam:[1,.6,.9],
  fonte:"Montagem e remoção do eixo traseiro, Manual de Serviço Linha 6000, p. 263-268; calços disponíveis p. 260; pré-carga p. 261; conjunto planetário p. 262. Os 2 conjuntos planetários (9) aparecem um inteiro (lado direito) e o outro aberto nas suas peças 19 a 26 (lado esquerdo).",
  alias:{"9":["9","20","21","22","23","24","25","19","26"]},
  steps:[
    {t:"Conjunto planetário", d:"Espaçadores (25) nas faces de cima e de baixo; pino (22) com graxa; agulhas (23) montadas com o espaçador (19) entre dois mancais; engrenagem (21) no porta planetárias (20) e pino elástico (24) martelado no furo (p. 266). Folga axial de cada engrenagem: <em>0,35 a 0,7</em>; retrocesso com a engrenagem interna: <em>0,149 a 0,327</em> (p. 262).", refs:["20","21","22","23","19","25","24"]},
    {t:"Vedador e retentor", d:"Aplique loctite 5015 na periferia do vedador do eixo (16), vedação em cassete. Monte o retentor (4) com a junta (7) e os parafusos M10 (8) (p. 267).", refs:["16","4","7","8"]},
    {t:"Rolamento no eixo", d:"Encaixe por pressão o rolamento de rolos (1) no eixo traseiro (3) e garanta a rotação livre. Coloque o espaçador (5) com a face plana em cima (p. 268).", refs:["3","1","5"]},
    {t:"Porta planetárias", d:"Monte o transporte do eixo traseiro (6) no eixo, com o rolamento interno (1) e os bujões plásticos (2) (p. 268).", refs:["6","1","2"]},
    {t:"Calços", d:"Calços do porta planetárias disponíveis: <em>0,050</em>, <em>0,100</em>, <em>0,125</em>, <em>0,400</em> e <em>1,000 mm</em> (p. 260). Pré-carga a mais: adicione calço; a menos: remova (p. 261).", refs:["15","10","11","12","13","14"]},
    {t:"Planetário no eixo", d:"Planetário (9) no eixo com a arruela (26), parafuso de montagem e chapa trava (18): <em>270 a 300 Nm</em>. Confirme a pré-carga do rolamento: <em>2,8 a 3,8 kg</em> (p. 268). Há 3 configurações de chapa trava (p. 264).", refs:["9","26","18"]},
    {t:"Instalar no trator", d:"Coloque o anel de vedação na periferia, cavilhas nos dois furos superiores para não deixar a coroa cair e deslize a trombeta com o macaco (p. 263). Por fim, os parafusos do cubo da roda (17).", refs:["6","17"]}],
  build(P){
    const A = (ref, obj, b, e) => P(ref, obj, b, e, true);
    const st = M.steel(), cast = M.cast(), red = M.red(), zn = M.zinc(), dk = M.dark();
    const latheU = (pts, m, s, seg) => { const o = lathe(pts, m, seg); o.rotation.x = s*Math.PI/2; return wrap(o); };
    const trb = (ri, ro, w, s) => { const h = w/2, d = ro-ri, o = new THREE.Group();
      o.add(lathe([[ri+d*.62,-h],[ro,-h],[ro,h],[ri+d*.78,h],[ri+d*.62,-h]], st));
      o.add(lathe([[ri,-h],[ri+d*.28,-h],[ri+d*.42,h*.8],[ri+d*.42,h],[ri,h],[ri,-h]], st));
      o.add(lathe([[ri+d*.3,-h*.85],[ri+d*.66,-h*.85],[ri+d*.8,h*.85],[ri+d*.44,h*.85],[ri+d*.3,-h*.85]], dk, 28));
      o.rotation.x = s*Math.PI/2; return wrap(o); };
    const ringZ = (ro, ri, t, m) => annZ(ro, ri, t, m || zn, 0, 0, -t/2);
    const pl = (ang, r) => [Math.cos(ang)*r, Math.sin(ang)*r];
    /* EX: quanto a ponta do eixo sai além do desenho original; PCD: raio da furação da roda W15L x 30 (275 mm) */
    const EX = 9.3, PCD = 13.75;
    /* planetário montado (inteiro) */
    const planet = () => { const o = new THREE.Group();
      o.add(latheU([[3.0,-4],[11,-4],[11,-2.8],[3.6,-2.8],[3.6,2.8],[11,2.8],[11,4],[3.0,4],[3.0,-4]], cast, 1));
      for(let k=0;k<3;k++){ const a = k/3*Math.PI*2+Math.PI/2, [x,y] = pl(a, 8.5);
        const g = mesh(extZ(gearShape(4.3, 4.85, 23, 2.6), 5.4, .03), st); g.position.set(x, y, -2.7); o.add(g);
        o.add(cylZ(2.12, 8, st, x, y, 0));
        const b = pl(a+Math.PI/3, 8); o.add(box(4, 4, 5.6, cast, b[0], b[1], 0)); }
      o.add(mesh(extZ(gearShape(2.9, 3.05, 24, 0), 8), M.dark())); o.children[o.children.length-1].position.z = -4;
      return o; };
    [1,-1].forEach(s=>{
      const Z = u => s*u, E = s; /* E: sinal da explosão */
      /* eixo traseiro */
      { const o = new THREE.Group();
        /* eixo: a ponta sai 9,3 cm além da trombeta; flange de raio 17 com a face externa em z=75,8, onde encosta o disco da roda */
        o.add(latheU([[0,0],[3.0,0],[3.0,6],[3.25,6],[3.25,38],[3.7,38],[4.4,39.5],[4.4,43+EX],[6,43+EX],[17,43.2+EX],[17,45.5+EX],[7,45.5+EX],[7,47+EX],[0,47+EX]], st, s, 48));
        const sp = mesh(extZ(gearShape(2.85, 3.1, 24), 6), st); sp.position.z = s>0 ? 0 : -6; o.add(sp);
        for(let k=0;k<8;k++){ const [x,y] = pl(k/8*Math.PI*2+Math.PI/8, PCD); o.add(cylZ(.95, 2.4, dk, x, y, Z(44.3+EX))); }
        A("3", o, [0,0,Z(21)], [0,0,Z(92)]); }
      /* parafusos do cubo: cabeça por dentro do flange, rosca para fora atravessando o disco da roda (porcas M18 no conjunto da roda) */
      for(let k=0;k<8;k++){ const [x,y] = pl(k/8*Math.PI*2+Math.PI/8, PCD); const b = bolt(V(0,0,s), .9, 6.5, zn, 1.4); A("17", b, [x,y,Z(64.2+EX)], [x,y,Z(146)]); }
      /* rolamentos */
      A("1", trb(3.25, 6, 3.3, -s), [0,0,Z(30.5)], [0,0,Z(30)]);
      A("1", trb(3.25, 6, 3.3, s), [0,0,Z(55.5)], [0,0,Z(71)]);
      A("5", ringZ(5.2, 3.27, .8, st), [0,0,Z(57.6)], [0,0,Z(75)]);
      /* porta planetárias (trombeta) */
      { const o = new THREE.Group();
        const fl = new THREE.Shape(); for(let i=0;i<=24;i++){ const a = i/24*Math.PI*2, r = 22 + (i%2 ? -1.6 : 0); i ? fl.lineTo(Math.cos(a)*r, Math.sin(a)*r) : fl.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
        fl.holes.push(circle(0,0,13)); for(let i=0;i<12;i++){ const [x,y] = pl(i/12*Math.PI*2, 19.6); fl.holes.push(circle(x,y,.75)); }
        const f = mesh(extZ(fl, 2, .1), red); f.position.z = s>0 ? 29 : -31; o.add(f);
        o.add(latheU([[13,29],[15.5,29],[14,34],[11,44],[9.5,50],[8.5,58],[6,58],[6,52],[7,50],[11,34],[13,31],[13,29]], red, s, 40));
        [[0,1],[0,-1],[1,0],[-1,0]].forEach(([a,b])=>o.add(box(a ? 2.2 : 22, b ? 2.2 : 22, 17, red, a*11, b*11, Z(40.5))));
        o.add(box(19, 19, 10, red, 0, 0, Z(39)));
        o.position.z = -Z(44); A("6", wrap(o), [0,0,Z(44)], [0,0,Z(50)]); }
      [[6,12.1],[-6,12.1]].forEach(([x,y])=>{ const o = new THREE.Group(); o.add(cylY(.75, .5, M.plastic(), 0, .25, 0)); o.add(cylY(.55, 1, M.plastic(), 0, -.5, 0));
        A("2", o, [x,y,Z(42)], [x,y+12,Z(48)]); });
      /* junta, retentor, parafusos, vedador */
      const RB = [0,1,2,3,4,5].map(k=>pl(k/6*Math.PI*2+.26, 7.4));
      { const s2 = disc(8.6, 4.1); RB.forEach(([x,y])=>s2.holes.push(circle(x,y,.55))); const m = mesh(extZ(s2, .12), M.gasket()); m.position.z = -.06; A("7", wrap(m), [0,0,Z(58.2)], [0,0,Z(78)]); }
      { const o = new THREE.Group(); const s2 = disc(8.6, 5.05); RB.forEach(([x,y])=>s2.holes.push(circle(x,y,.55)));
        const m = mesh(extZ(s2, 1, .08), cast); m.position.z = s>0 ? 0 : -1; o.add(m); o.add(latheU([[5.05,0],[6.5,0],[6.2,2.6],[5.05,2.6]], cast, s));
        A("4", o, [0,0,Z(58.3)], [0,0,Z(81)]);
        RB.forEach(([x,y])=>A("8", bolt(V(0,0,-s), .5, 2.4, zn, .85), [x,y,Z(59.3)], [x,y,Z(85)])); }
      { const o = new THREE.Group(); o.add(ringZ(5.0, 3.72, 1.3, M.rubber())); o.add(ringZ(4.95, 4.6, 1.1, st)); A("16", o, [0,0,Z(60.2)], [0,0,Z(88)]); }
      /* calços */
      const SH = s>0 ? ["15","15","14","14","12","12","13","10","11"] : ["15","15","14","14","12","12","13","10","11"];
      SH.forEach((r,i)=>A(r, ringZ(4.6, 3.02, .1, i%2 ? M.zinc() : M.steel()), [0,0,Z(28.6-i*.12)], [0,0,Z(26-i*.7)]));
      /* chapa trava com o parafuso de montagem do planetário */
      { const o = new THREE.Group(); const t = new THREE.Shape(); for(let i=0;i<3;i++){ const a = i/3*Math.PI*2+Math.PI/2; const [x,y] = pl(a, 2.6); i ? t.lineTo(x,y) : t.moveTo(x,y); } t.closePath();
        const tp = mesh(extZ(t, .25), zn); tp.position.z = -.12; o.add(tp);
        const b = bolt(V(0,0,s), 1.0, 5, zn, 1.6); b.position.z = -s*.2; o.add(b);
        A("18", o, [0,0,Z(16.6)], [0,0,Z(15)]); }
    });
    /* lado direito: planetário inteiro */
    A("9", planet(), [0,0,-21], [0,0,-6]);
    /* lado esquerdo: planetário aberto em peças (como o detalhe do desenho) */
    const IY = 34;
    A("26", ringZ(3.0, 1.05, .5, st), [0,0,17.2], [0,IY,-2]);
    { const o = new THREE.Group();
      o.add(latheU([[3.0,-4],[11,-4],[11,-2.8],[3.6,-2.8],[3.6,2.8],[11,2.8],[11,4],[3.0,4],[3.0,-4]], cast, 1));
      for(let k=0;k<3;k++){ const b = pl(k/3*Math.PI*2+Math.PI/2+Math.PI/3, 8); o.add(box(4, 4, 5.6, cast, b[0], b[1], 0)); }
      const sp = mesh(extZ(gearShape(2.9, 3.05, 24, 0), 8), dk); sp.position.z = -4; o.add(sp);
      A("20", o, [0,0,21], [0,IY,40]); }
    for(let k=0;k<3;k++){ const a = k/3*Math.PI*2+Math.PI/2, [x,y] = pl(a, 8.5);
      const g = mesh(extZ(gearShape(4.3, 4.85, 23, 2.6), 5.4, .03), st); g.position.z = -2.7; A("21", wrap(g), [x,y,21], [x,y+IY,10]);
      A("22", cylZ(2.12, 8, st), [x,y,21], [x,y+IY,30]);
      A("24", cylX(.3, 2.4, zn), [x+1.2*Math.cos(a),y+1.2*Math.sin(a),24.2], [x+3*Math.cos(a),y+IY+3*Math.sin(a),34]);
      A("23", annZ(2.6, 2.12, 2.54, dk, 0, 0, -1.27), [x,y,19.6], [x,y+IY,15]);
      A("23", annZ(2.6, 2.12, 2.54, dk, 0, 0, -1.27), [x,y,22.4], [x,y+IY,21]);
      A("19", ringZ(2.5, 2.13, .3, st), [x,y,21], [x,y+IY,18]);
      A("25", ringZ(3.4, 2.15, .15, M.bronze()), [x,y,18.2], [x,y+IY,4]);
      A("25", ringZ(3.4, 2.15, .15, M.bronze()), [x,y,23.8], [x,y+IY,25]); }
  }});
