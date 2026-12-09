/* sistema da tampa frontal: tampa do trem de engrenagens, eixo da bomba hidráulica, engrenagem intermediária */
REG({ id:"f4eba861-ee9b-4cde-b637-3e440d6b6457",
  onde:"Frente do bloco do motor, cobrindo o trem de engrenagens sincronizadoras; o eixo da bomba hidráulica (que leva a polia principal) passa pela tampa no lado direito; a tampa da engrenagem da bomba injetora e a carcaça do eixo de comando ficam no lado esquerdo.",
  cam:[-1.1,.5,1.5],
  fonte:"Remoção, desmontagem e montagem da tampa dianteira: Manual de Serviço Linha 6000, p. 109-111. Carcaça do mancal do eixo de comando: p. 113. Torques da tabela \"Conjunto da tampa dianteira\", p. 80 (texto da tabela desalinhado na extração; valores lidos pela numeração).",
  steps:[
    {t:"Engrenagem intermediária", d:"Monte a engrenagem intermediária (20) no eixo (19) e fixe com os parafusos (21), alinhando as <em>marcas duplas na engrenagem intermediária com as marcas duplas no pinhão do virabrequim</em> (p. 111).", refs:["20","19","21"]},
    {t:"Rolamentos na tampa", d:"Na tampa (1): <em>Prense o mancal e insira o anel de retenção</em>. Rolamento grande 35x72x17 (11), anel trava (10) e vedador de óleo (14). O manual manda trocar vedação, anel de vedação e espaçador sempre que a tampa sair (p. 110).", refs:["1","11","10","14"]},
    {t:"Engrenagem da bomba hidráulica", d:"<em>Prense a engrenagem da bomba hidráulica (pinhão)</em> (9). Vire a tampa, insira o espaçador (12), prense o rolamento pequeno 35x62x14 (13) e o vedador de graxa (24). Bico de graxa (15): <em>6 +/- 1</em> Nm; bujão sextavado (16): <em>12 +/- 2</em> Nm.", refs:["9","12","13","24","15","16"]},
    {t:"Tampa no bloco", d:"Instale a tampa com <em>selante líquido (loctite ou equivalente)</em> (p. 111). Parafusos M8x45 (25) e os dois longos M8x75 (2). Parafusos de montagem da tampa dianteira: <em>25 +/- 3</em> Nm.", refs:["25","2"]},
    {t:"Carcaça do eixo de comando", d:"Anel O (17) e carcaça do mancal (18) com óleo por dentro, rebaixo para cima. Parafusos (27) a <em>2,0 - 2,5 kg.m (20,32 a 24,4 N.m)</em> (p. 113).", refs:["17","18","27"]},
    {t:"Tampa da bomba injetora", d:"Junta (4) e tampa da engrenagem da bomba injetora (3) com os parafusos (26) e o parafuso M6 (5). Parafusos da tampa da IPG: <em>25 +/- 3</em> Nm.", refs:["4","3","26","5"]},
    {t:"Bocal de abastecimento", d:"Junta (4), cotovelo de abastecimento de óleo (6) com 4 parafusos (26), tampa (8) e adaptador do blowby (7).", refs:["4","6","26","8","7"]},
    {t:"Mangueira de água", d:"Mangueira de entrada de água (22) com a abraçadeira de mola (23).", refs:["22","23"]}],
  build(P){
    const zinc = M.zinc(), cast = M.cast();
    const S = (z,y) => [z, y];                 // (z,y) -> forma de extX; z do desenho = -Z do mundo
    const H = [6, 6], I = [-7.5, 7.8], IPG = [-21, 6], CAM = [-15, 20], FIL = [13, 19];
    const OUT = [[-20,-6],[-12,-10],[10,-10],[20,-5],[28,1],[28.5,14],[24,26],[16,31],[4,32.5],[-8,31],[-16,27],[-20.5,18]].map(([z,y])=>[-z,y]).reverse();
    const C0 = [-4, 11];
    const inner = OUT.map(([z,y])=>[C0[0]+(z-C0[0])*.93, C0[1]+(y-C0[1])*.93]);
    /* parafusos do perímetro (18) */
    const per = OUT.map(([z,y])=>[C0[0]+(z-C0[0])*.965, C0[1]+(y-C0[1])*.965]);
    const segL = per.map((p,i)=>{ const q = per[(i+1)%per.length]; return Math.hypot(q[0]-p[0], q[1]-p[1]); }); const tot = segL.reduce((a,b)=>a+b,0);
    const BOLTS = []; for(let k=0;k<18;k++){ let d = (k+.3)/18*tot, i = 0; while(d > segL[i]){ d -= segL[i]; i++; } const p = per[i], q = per[(i+1)%per.length], t = d/segL[i]; BOLTS.push([p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t]); }
    /* ---- tampa frontal (1) ---- */
    { const o = new THREE.Group();
      const s = poly(OUT.map(p=>S(...p)));
      s.holes.push(circle(...S(0,0), 4.8)); s.holes.push(circle(...S(...H), 3.6)); s.holes.push(circle(...S(...IPG), 6)); s.holes.push(circle(...S(...CAM), 3.4));
      const pl = mesh(extX(s, 1.0, .1), cast); pl.position.x = -1; o.add(pl);
      const r = poly(OUT.map(p=>S(...p))); r.holes.push(poly(inner.map(p=>S(...p)).reverse()));
      o.add(mesh(extX(r, 4), cast));
      /* bossa dos rolamentos da bomba hidráulica */
      { const b = lathe([[3.6,-5],[5.2,-5],[5.4,-4.4],[5.4,2],[3.6,2]], cast, 40); b.rotation.z = -Math.PI/2; b.position.set(0, H[1], -H[0]); o.add(b); }
      { const b = lathe([[6,-1.6],[7.6,-1.6],[7.6,0],[6,0]], cast, 40); b.rotation.z = -Math.PI/2; b.position.set(0, IPG[1], -IPG[0]); o.add(b); }
      { const b = lathe([[3.4,-1.8],[5.6,-1.8],[5.6,0],[3.4,0]], cast, 40); b.rotation.z = -Math.PI/2; b.position.set(0, CAM[1], -CAM[0]); o.add(b); }
      { const b = lathe([[4.8,-1.4],[6.4,-1.4],[6.4,0],[4.8,0]], cast, 40); b.rotation.z = -Math.PI/2; o.add(b); }
      /* nervuras e bossas dos parafusos */
      const rib = (a, b) => { const dz = b[0]-a[0], dy = b[1]-a[1], L = Math.hypot(dz,dy); const m = box(.9, L, .8, cast, -1.4, (a[1]+b[1])/2, -(a[0]+b[0])/2); m.rotation.x = Math.atan2(-dz, dy); o.add(m); };
      [[H,[0,0]],[H,[8,28]],[[0,0],I],[I,CAM],[I,IPG],[[-4,31],CAM],[[16,-6],[0,-8]],[H,[18,16]]].forEach(([a,b])=>rib(a,b));
      BOLTS.forEach(([z,y])=>o.add(cylX(.95, .6, cast, -1.3, y, -z)));
      o.add(box(5, 4, 3, cast, -2, 31.5, 2)); o.add(cylY(1.3, 3, cast, -2.5, 34, 2));
      P("1", o, [0,0,0], [0,0,0]); }
    /* ---- eixo da bomba hidráulica ---- */
    const HP = [0, H[1], -H[0]];
    { const o = new THREE.Group(), st = M.steel();
      const g = mesh(extX(gearShape(3.8, 4.25, 26, 1.5), 2.6, .05), st); g.position.x = 2.4; o.add(g);
      o.add(cylX(2.1, 1.6, st, 1.6)); o.add(cylX(1.75, 6, st, -1.6));
      const sp = mesh(extX(gearShape(1.5, 1.72, 18), 3.0), st); sp.position.x = -7.6; o.add(sp);
      P("9", o, HP, [26,0,0]); }
    P("14", wrap(annX(3.6, 2.05, .8, M.rubber(), 0)), [1.15, HP[1], HP[2]], [21,0,0]);
    { const s = new THREE.Shape(); s.absarc(0,0,3.75,.2,Math.PI*2-.2,false); s.absarc(0,0,3.45,Math.PI*2-.2,.2,true);
      P("10", wrap(mesh(extX(s, .26), M.dark())), [.85, HP[1], HP[2]], [18,0,0]); }
    const bearing = (ro, ri, w) => { const o = new THREE.Group(), st = M.steel();
      o.add(annX(ro, ro-.5, w, st, 0)); o.add(annX(ri+.5, ri, w, st, 0)); o.add(annX(ro-.5, ri+.5, w*.6, M.dark(), w*.2)); return o; };
    P("11", bearing(3.6, 1.75, 1.7), [-.9, HP[1], HP[2]], [15,0,0]);
    P("12", wrap(annX(2.4, 1.75, 1.2, M.steel(), 0)), [-2.1, HP[1], HP[2]], [12,0,0]);
    P("13", bearing(3.1, 1.75, 1.4), [-3.5, HP[1], HP[2]], [9,0,0]);
    P("24", wrap(annX(3.1, 1.9, .6, M.rubber(), 0)), [-4.4, HP[1], HP[2]], [-8,0,0]);
    P("15", wrap(cylY(.3, .8, M.brass(), 0, .4, 0), hexY(.5, .5, M.brass())), [-2, HP[1]+5.4, HP[2]], [-4,6,0]);
    P("16", hexY(.5, .8, zinc), [-1.5, HP[1]-5.6, HP[2]], [-4,-6,0]);
    /* ---- engrenagem intermediária ---- */
    const IP = [0, I[1], -I[0]];
    P("19", wrap(cylX(2.4, 3.6, M.steel(), 2.2), cylX(3.2, .6, M.steel(), 3.7)), IP, [12,0,0]);
    { const o = new THREE.Group(); const g = mesh(extX(gearShape(5.9, 6.4, 44, 2.45), 2.6, .05), M.steel()); g.position.x = 1.0; o.add(g);
      o.add(annX(4.2, 2.45, 2.6, M.steel(), 1.0)); o.add(annX(2.45, 2.4, 2.6, M.bronze(), 1.0));
      P("20", o, IP, [20,0,0]); }
    [0,1,2].forEach(k=>{ const a = k*2*Math.PI/3 + .5; P("21", bolt(V(1,0,0), .4, 3.6, zinc, .7), [.4, IP[1]+Math.cos(a)*1.3, IP[2]+Math.sin(a)*1.3], [8,0,0]); });
    /* ---- tampa da engrenagem da bomba injetora (3) ---- */
    const IPGP = [-1.6, IPG[1], -IPG[0]];
    const LUG = [45, 135, 225, 315].map(a=>[Math.cos(a*Math.PI/180)*7.4, Math.sin(a*Math.PI/180)*7.4]);
    { const o = new THREE.Group(), m = M.cast();
      o.add(mesh(extX(disc(7.2), .5), m)); o.children[0].position.x = -.5;
      LUG.forEach(([a,b])=>{ const l = cylX(1.2, .5, m, -.25, b, -a); o.add(l); });
      const d = lathe([[6.6,0],[6.2,-1.4],[4,-2],[0,-2.1]], m, 40); d.rotation.z = -Math.PI/2; d.position.x = -.5; o.add(d);
      P("3", o, IPGP, [-8,0,0]); }
    { const o = new THREE.Group(), m = M.gasket(); o.add(mesh(extX(disc(7.2, 6), .12), m));
      LUG.forEach(([a,b])=>{ const l = mesh(extX(disc(1.2, .45), .12), m); l.position.set(0, b, -a); o.add(l); });
      P("4", o, [-1.72, IPG[1], -IPG[0]], [-4,0,0]); }
    LUG.forEach(([a,b],k)=>{ const pos = [-2.1, IPG[1]+b, -IPG[0]-a];
      if(k===0) P("5", bolt(V(1,0,0), .3, 1.25, zinc, .6), pos, [-14,0,0]); else P("26", bolt(V(1,0,0), .4, 2.0, zinc, .7), pos, [-14,0,0]); });
    /* ---- carcaça do mancal do eixo de comando (18) ---- */
    const CP = [-1.8, CAM[1], -CAM[0]];
    const CH = [[3.6,3.6],[-3.6,3.6],[-3.6,-3.6],[3.6,-3.6]];
    { const o = new THREE.Group(), m = M.cast();
      const d = lathe([[4.8,0],[4.8,-.8],[4.2,-2.6],[2,-3.2],[0,-3.2]], m, 40); d.rotation.z = -Math.PI/2; o.add(d);
      CH.forEach(([a,b])=>o.add(cylX(1.1, .8, m, -.4, b, -a)));
      o.add(cylX(3.3, 1.6, m, .8));
      P("18", o, CP, [-9,0,0]); }
    P("17", torus(2.5, .25, M.rubber(), "x"), [-1.0, CAM[1], -CAM[0]], [-5,0,0]);
    CH.forEach(([a,b])=>P("27", bolt(V(1,0,0), .4, 2.55, zinc, .7), [CP[0]-.8, CAM[1]+b, -CAM[0]-a], [-15,0,0]));
    /* ---- cotovelo de abastecimento (6), tampa (8), blowby (7) ---- */
    const FP = [-1.0, FIL[1], -FIL[0]];
    const FH = [[2.4,2.4],[-2.4,2.4],[-2.4,-2.4],[2.4,-2.4]];
    const flg = () => { const s = rrect(6.4, 6.4, 1.2); s.holes.push(circle(0,0,2.1)); FH.forEach(([a,b])=>s.holes.push(circle(a,b,.45))); return s; };
    P("4", mesh(extX(flg(), .12), M.gasket()), [-1.12, FIL[1], -FIL[0]], [-4,0,0]);
    { const o = new THREE.Group(), m = M.alu();
      const f = mesh(extX(flg(), .8, .05), m); f.position.x = -.92; o.add(f);
      o.add(tube([[-.5,0,0],[-3,0,0],[-4.8,1.8,0],[-5,5,0],[-5,8,0]], 2.3, m, 30));
      o.add(cylY(2.6, 1.2, m, -5, 8, 0));
      o.add(cylZ(.9, 3, m, -3.4, 1.8, -2.3));
      P("6", o, [FP[0]-.12, FP[1], FP[2]], [-9,0,0]); }
    FH.forEach(([a,b])=>P("26", bolt(V(1,0,0), .4, 2.0, zinc, .7), [FP[0]-1.05, FIL[1]+b, -FIL[0]-a], [-15,0,0]));
    { const o = new THREE.Group(), m = M.plastic();
      o.add(cylY(2.25, 3.0, M.black(), 0, -1.3, 0)); o.add(cylY(2.9, 1.6, m, 0, .8, 0));
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; o.add(box(.5, 1.6, .5, m, Math.cos(a)*2.95, .8, Math.sin(a)*2.95)); }
      P("8", o, [FP[0]-5.12, FP[1]+9.4, FP[2]], [-9,8,0]); }
    { const o = new THREE.Group(), m = M.plastic(); o.add(cylZ(.8, 1.4, m, 0, 0, -.7)); o.add(tube([[0,0,-1.3],[0,0,-2.2],[0,1.2,-2.6],[0,2.6,-2.6]], .55, m, 20));
      P("7", o, [FP[0]-3.52, FP[1]+1.8, FP[2]-3.8], [-9,3,-5]); }
    /* ---- mangueira de entrada de água (22) e abraçadeira (23) ---- */
    const WP = [-2.5, 35.5, 2];
    P("22", tube([[0,0,0],[0,3,0],[-1,6,0],[-4,8.5,0],[-8,9,0]], 1.6, M.hose(), 40), WP, [-6,8,0]);
    { const o = new THREE.Group(); o.add(torus(1.7, .14, M.steel())); o.add(box(.4, .4, 1.4, M.steel(), 1.8, 0, .6)); P("23", o, [WP[0], WP[1]+1.4, WP[2]], [-6,5,0]); }
    /* ---- parafusos da tampa (25) e longos (2) ---- */
    BOLTS.forEach(([z,y])=>P("25", bolt(V(1,0,0), .4, 4.55, zinc, .7), [-1.6, y, -z], [-24,0,0]));
    [[-9,-3],[9,-4]].forEach(([z,y])=>P("2", bolt(V(1,0,0), .4, 7.5, zinc, .7), [-1.0, y, -z], [-24,0,0]));
  }});
