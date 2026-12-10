/* integração do sistema de escape: silencioso UHM, tubo com proteção, suportes e blindagens do alternador */
REG({ id:"c8a8feb7-4c14-4f8d-9cf5-103cceca2b76",
  onde:"Lado direito do motor, sob o capô: o silencioso (UHM) recebe o gás do turbocompressor por baixo e o tubo com proteção passa por baixo e sai pela lateral direita do capô, onde a ponteira preta com protetor perfurado sobe por fora do capô até acima dele, com a ponta curvada para a direita; as blindagens ficam atrás do silencioso, protegendo o alternador.",
  cam:[-1.1,.55,-1.4],
  fonte:"Torques: tabela \"Abafador por baixo do capô (UHM)\", Manual de Serviço Linha 6000, p. 82 (texto da tabela desalinhado na extração; valores lidos pela numeração). A p. 83 traz outra tabela do UHM com 25 +/- 3 Nm na porca de montagem e 20 +/- 2 Nm nas braçadeiras. O manual não descreve a montagem passo a passo: ordem pelo desenho do catálogo.",
  steps:[
    {t:"Silencioso no turbo", d:"Junta nova (10) entre a saída do turbocompressor e o flange de entrada do silencioso (6). Parafusos soquete (9), parafuso longo (21) e porca (19). Braçadeira do tubo de escape TC: <em>25 +/- 3</em> Nm (p. 82).", refs:["10","6","9","21","19"]},
    {t:"Pé do silencioso", d:"Arruelas grossas (11) e parafusos M8x16 (12) no suporte traseiro. Parafusos de suporte do UHM (lado do volante): <em>25 +/- 3</em> Nm.", refs:["11","12"]},
    {t:"Suporte do tubo", d:"Suporte de tubo (20) com o espaçador (13), preso pelos parafusos M6x40 (1) de baixo.", refs:["20","13","1"]},
    {t:"Tubo com proteção", d:"Duas juntas (7) no flange de saída do silencioso e o tubo do escapamento com proteção (8), com dois parafusos M6x40 (1). O desenho mostra a ponteira vertical separada, presa pela braçadeira traseira (2).", refs:["7","8","1","2"]},
    {t:"Abraçadeira do tubo", d:"Abraçadeira (5) sobre o tubo, com 3 parafusos M6x25 (15) e arruelas (14); prisioneiro (3) com arruela (14) e porca M6 (4). Parafuso de tubo de braçadeira: <em>18 +/- 3</em> Nm.", refs:["5","15","14","3","4"]},
    {t:"Blindagens do alternador", d:"Blindagem (18), proteção do alternador (17) e proteção do suporte (16) atrás do silencioso, presas pelos outros dois parafusos (12).", refs:["18","17","16","12"]},
    {t:"Ponteira", d:"Braçadeira do tubo de saída para o tubo do escapamento (2): <em>25 +/- 3</em> Nm. Ligue o motor e confira vazamentos nas juntas.", refs:["2"]}],
  build(P){
    const zinc = M.zinc(), blk = M.black();
    /* ---- silencioso (6) ---- */
    const FL_IN = [-6, -15, 2];          // flange de entrada (face de baixo)
    const FL_OUT = [-17, 3.5, 0];        // flange de saída (face para -X)
    const TRI = [90, 210, 330].map(a=>[Math.cos(a*Math.PI/180)*3.6, Math.sin(a*Math.PI/180)*3.6]);
    { const o = new THREE.Group(), m = M.color(0x7d8487,.35,.55);
      const drum = lathe([[0,-13],[10.2,-13],[11,-12.2],[11,12.2],[10.2,13],[0,13]], m, 48); drum.rotation.z = -Math.PI/2; o.add(drum);
      [-11.5, 11.5].forEach(x=>{ const t = torus(11.05, .35, m, "x"); t.position.x = x; o.add(t); });
      /* saída */
      o.add(cylX(3.2, 4, m, -15, 3.5, 0));
      { const s = rrect(3, 9, 1.4); s.holes.push(circle(0, 3.2, .4)); s.holes.push(circle(0, -3.2, .4)); const f = mesh(extX(s, .9), m); f.position.set(-17, 3.5, 0); o.add(f); }
      /* entrada: cotovelo para baixo */
      o.add(tube([[-6,-8,2],[-6,-11.5,2],[-6,-14.2,2]], 2.8, m, 12));
      { const s = poly(TRI.map(([a,b])=>[a*1.45, b*1.45])); TRI.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
        const f = mesh(extY(s, .9, .3), m); f.position.set(-6, -15, 2); o.add(f); }
      /* pé traseiro */
      { const s = rrect(5, 6, 1); s.holes.push(circle(0, 1.5, .45)); s.holes.push(circle(0, -1.5, .45));
        const f = mesh(extX(s, .5), M.sheet()); f.position.set(13, -10, 0); o.add(f); o.add(box(5, .5, 6, M.sheet(), 10.5, -10.6, 0)); }
      /* letreiro em relevo */
      o.add(box(10, 3, .4, M.dark(), 0, 0, -11.1));
      P("6", o, [0,0,0], [0,0,0]); }
    /* junta de entrada (10), parafusos 9 e 21, porca 19 */
    { const s = poly(TRI.map(([a,b])=>[a*1.45, b*1.45])); s.holes.push(circle(0,0,2.3)); TRI.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("10", mesh(extY(s, .15), M.gasket()), [FL_IN[0], FL_IN[1]-.15, FL_IN[2]], [0,-6,0]); }
    TRI.slice(0,2).forEach(([a,b])=>{ const o = new THREE.Group(); o.add(cylY(.65, .8, M.dark(), 0, .4, 0)); o.add(cylY(.4, 2.5, M.dark(), 0, -1.25, 0));
      P("9", o, [FL_IN[0]+a, FL_IN[1]+.9, FL_IN[2]-b], [0,8,0]); });
    { const [a,b] = TRI[2]; P("21", bolt(V(0,1,0), .4, 6.0, zinc, .7), [FL_IN[0]+a, FL_IN[1]-4.5, FL_IN[2]-b], [0,-10,0]);
      P("19", nut(V(0,1,0), .4, .66, zinc), [FL_IN[0]+a, FL_IN[1]+1.25, FL_IN[2]-b], [0,10,0]); }
    /* pé: arruelas 11 e parafusos 12 */
    [1.5,-1.5].forEach(z=>{ P("11", washer(V(1,0,0), 1.5, .9, .4, zinc), [13.7, -10, z], [6,0,0]); P("12", bolt(V(-1,0,0), .4, 1.6, zinc, .7), [13.9, -10, z], [11,0,0]); });
    /* ---- tubo do escapamento com proteção (8) ----
       Pelas fotos: o tubo sai por baixo da lateral direita do capô e sobe por fora dela (preto),
       com protetor perfurado no trecho do meio e a ponta curvada para fora (para a direita do trator). */
    const R = 3.2, VX = -26, VZ = -28, TOP = 104;
    const PATH = [[-17.9,3.5,0],[-22,3.5,0],[-25,0,0],[-26,-6,0],[-26,-26,0],[-26,-31,-3],[-26,-31,-8],[-26,-31,-14],[-26,-30.5,-20],[-26,-27,-26],[-26,-21,-28],[-26,-4,-28]];
    const pblk = M.color(0x1c1e20,.35,.55);
    /* chapa perfurada: canvas com furos transparentes (no teste em Node fica lisa) */
    const perf = (wcm, hcm) => canvasMat(Math.round(wcm*10), Math.round(hcm*10), (c,w,h)=>{ c.clearRect(0,0,w,h); c.fillStyle = "#1a1c1e"; c.fillRect(0,0,w,h);
      c.globalCompositeOperation = "destination-out"; const sp = 13, r = 4.2;
      for(let y=sp; y<h-sp*.6; y+=sp) for(let x=(y/sp%2)*sp/2+sp/2; x<w; x+=sp){ c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); }
      c.globalCompositeOperation = "source-over"; }, {fallback: 0x1a1c1e, side: THREE.DoubleSide, metal: .4, rough: .5});
    { const o = new THREE.Group(), m = M.color(0x3b3f42,.5,.5); const C = PATH[0];
      o.add(tube(PATH.map(p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]]), R, m, 140));
      { const s = rrect(3, 9, 1.4); s.holes.push(circle(0, 3.2, .4)); s.holes.push(circle(0, -3.2, .4)); s.holes.push(circle(0, 0, R)); const f = mesh(extX(s, .9), M.steel()); f.position.set(-1.2, 0, 0); o.add(f); }
      /* proteção perfurada no trecho vertical de baixo (lado de fora) */
      const sh = mesh(new THREE.CylinderGeometry(4.6, 4.6, 18, 28, 1, true, Math.PI*.5, Math.PI), perf(14.5, 18)); sh.position.set(VX-C[0], -14-C[1], VZ-C[2]); o.add(sh);
      [-22.6,-5.4].forEach(y=>{ const b = mesh(new THREE.CylinderGeometry(4.75, 4.75, .9, 28, 1, true, Math.PI*.5, Math.PI), pblk); b.position.set(VX-C[0], y-C[1], VZ-C[2]); o.add(b); });
      P("8", o, C, [-10,0,0]); }
    /* ponteira vertical preta (mesma ref 8 no catálogo): sobe rente à lateral do capô até acima do teto do capô */
    { const o = new THREE.Group();
      o.add(cylY(3.6, TOP, pblk, 0, TOP/2, 0));
      o.add(tube([[0,TOP-2,0],[0,TOP+3,0],[0,TOP+6.5,-2.5],[0,TOP+7.6,-7],[0,TOP+6.4,-11]], 3.5, pblk, 40));
      o.add(place(torus(3.5, .3, pblk, "z"), 0, TOP+6.4, -11).rotateX(-.35));
      /* protetor perfurado envolvendo o tubo, com cintas nas pontas */
      const SH0 = 12, SHL = 70;
      o.add(place(mesh(new THREE.CylinderGeometry(4.8, 4.8, SHL, 36, 1, true), perf(30.2, SHL)), 0, SH0+SHL/2, 0));
      [SH0, SH0+SHL/2, SH0+SHL].forEach(y=>{ o.add(annY(5.15, 4.75, 1.6, pblk, 0, y-.8, 0)); const n = hexZ(.5, .6, zinc); n.position.set(0, y, -5.4); o.add(n); });
      /* presilha que segura o tubo na lateral do capô */
      [SH0+SHL*.3].forEach(y=>{ o.add(box(1.2, 3, 4.5, pblk, 0, y, 6.6)); o.add(box(4, 3, .5, pblk, 0, y, 8.8)); });
      [4].forEach(y=>{ const n = hexZ(.5,.5,zinc); n.position.set(0, y, -3.8); o.add(n); });
      P("8", o, [VX, -6, VZ], [-10,18,0]); }
    /* braçadeira traseira (2) */
    { const o = new THREE.Group(); o.add(annY(3.95, 3.6, 2, zinc, 0, -1, 0)); o.add(box(1.6, 1.8, 3, zinc, 0, 0, -4.8)); o.add(cylX(.4, 4, zinc, 0, 0, -5.6));
      P("2", o, [VX, -4.5, VZ], [-10,9,0]); }
    /* juntas (7) no flange de saída */
    [0, .16].forEach(dx=>{ const s = rrect(3, 9, 1.4); s.holes.push(circle(0, 3.2, .4)); s.holes.push(circle(0, -3.2, .4)); s.holes.push(circle(0,0,R));
      P("7", mesh(extX(s, .15), M.gasket()), [FL_OUT[0]-.32+dx, FL_OUT[1], FL_OUT[2]], [-5-dx*12,0,0]); });
    [3.2,-3.2].forEach(y=>P("1", bolt(V(1,0,0), .3, 4.05, zinc, .55), [FL_OUT[0]-2.1, FL_OUT[1]+y, FL_OUT[2]], [-16,0,0]));
    /* abraçadeira (5), suporte (20), espaçador (13) no trecho horizontal */
    const SC = [VX, -31, -8];
    { const o = new THREE.Group(), m = M.cast();
      const s = new THREE.Shape(); s.moveTo(-5.5,-R); s.lineTo(-R,-R); s.absarc(0,0,R,Math.PI,0,true); s.lineTo(5.5,-R); s.lineTo(5.5,-R+1.2); s.lineTo(4.4,R+1.2); s.lineTo(-4.4,R+1.2); s.lineTo(-5.5,-R+1.2);
      const g = mesh(extZ(s, 4.4, .1), m); g.position.z = -2.2; o.add(g);
      P("5", o, SC, [0,9,0]); }
    const SB = [[-4.6,-1.3],[4.6,-1.3],[-4.6,1.3],[4.6,1.3]];   // furos (x,z)
    { const s = rrect(12, 6, .8); SB.forEach(([a,b])=>s.holes.push(circle(a,-b,.35))); [[-2.5,0],[2.5,0]].forEach(([a,b])=>s.holes.push(circle(a,b,.35)));
      const o = wrap(mesh(extY(s, .4), M.sheet())); P("20", o, [SC[0], SC[1]-R-.4, SC[2]], [0,-7,0]); }
    { const o = new THREE.Group(); o.add(box(8, 1.4, 4, M.steel(), 0, -.7, 0)); P("13", o, [SC[0], SC[1]-R-.4, SC[2]], [0,-11,0]); }
    [-2.5, 2.5].forEach(dx=>P("1", bolt(V(0,1,0), .3, 4.05, zinc, .55), [SC[0]+dx, SC[1]-R-3, SC[2]], [0,-17,0]));
    SB.slice(0,3).forEach(([a,b])=>{
      P("14", washer(V(0,1,0), .9, .33, .16, zinc), [SC[0]+a, SC[1]-R+1.36, SC[2]+b], [0,13,0]);
      P("15", bolt(V(0,-1,0), .3, 2.5, zinc, .55), [SC[0]+a, SC[1]-R+1.44, SC[2]+b], [0,17,0]); });
    { const [a,b] = SB[3];
      P("3", cylY(.3, 3.4, zinc), [SC[0]+a, SC[1]-R+.9, SC[2]+b], [0,11,0]);
      P("14", washer(V(0,1,0), .9, .33, .16, zinc), [SC[0]+a, SC[1]-R+1.36, SC[2]+b], [0,13,0]);
      P("4", nut(V(0,1,0), .3, .6, zinc), [SC[0]+a, SC[1]-R+1.74, SC[2]+b], [0,17,0]); }
    /* ---- blindagens atrás do silencioso ---- */
    const shield = (w, h, foot, notch) => { const o = new THREE.Group(), m = M.sheet();
            const s = new THREE.Shape(); s.moveTo(-w/2,-h/2); s.lineTo(w/2,-h/2); s.lineTo(w/2, h/2-w/2); s.absarc(0, h/2-w/2, w/2, 0, Math.PI, false);
      if(notch){ s.lineTo(-w/2, 2); s.lineTo(-w/2+3, 2); s.lineTo(-w/2+3, -1); s.lineTo(-w/2, -1); }
      s.lineTo(-w/2,-h/2);
      const p = mesh(extX(s, .15), m); o.add(p);
      const f = box(foot, .15, w, m, foot/2, -h/2, 0); o.add(f); return o; };
    P("18", shield(18, 22, 4, true), [16, -1, 0], [8,0,0]);
    P("17", shield(20, 24, 5, false), [17.5, 0, 0], [14,0,0]);
    { const o = new THREE.Group(), m = M.sheet(); const s = rrect(12, 6, 1); s.holes.push(circle(-3, 0, .45)); s.holes.push(circle(3, 0, .45));
      o.add(mesh(extY(s, .2), m)); o.add(box(.2, 4, 6, m, 6, 2, 0));
      P("16", o, [21, -12.4, 0], [20,0,0]); }
    [-3, 3].forEach(dx=>P("12", bolt(V(0,-1,0), .4, 1.6, zinc, .7), [21+dx, -12.2, 0], [20,5,0]));
  }});
