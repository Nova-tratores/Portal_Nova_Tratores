/* tubos hidráulicos parte 1: sucção e filtro */
REG({ id:"f11e8293-e837-45b4-b2e9-d28eea9244f4",
  onde:"Lado direito do trator: filtro de sucção atravessado no fundo da carcaça traseira da transmissão (flange na parede direita, tampa na esquerda), cabeçote com filtro preso na lateral da carcaça e tubo de sucção indo para a bomba na frente do motor; tubos de pressão de 16 mm da bomba até a válvula de controle.",
  cam:[.6,.55,-1.4],
  fonte:"O Manual de Serviço não traz passos para este conjunto; a tabela de torques da p. 313 só cita as fixações (parafuso M8 x 1,25 x 65,7 do suporte do filtro, braçadeira 16 x 20 OD do tubo de pressão) sem valor legível. Passos pela ordem do desenho do catálogo.",
  alias:{"26":["27","28","29","30"]},
  steps:[
    {t:"Filtro de sucção", d:"Anel O (17) no flange e filtro de sucção (13) atravessado na carcaça; parafusos (16) no flange.", refs:["17","13","16"]},
    {t:"Tampa do outro lado", d:"Anel O (17) e tampa da extremidade (18) do lado oposto da carcaça, com parafusos (16).", refs:["17","18","16"]},
    {t:"Suporte e cabeçote", d:"Suporte (8) na carcaça com parafusos M10 (7). Cabeçote (10) por baixo do suporte, anel O (14) na entrada de cima.", refs:["8","7","10","14"]},
    {t:"Tubo de sucção do filtro", d:"Anel O (15) na saída lateral do cabeçote e tubo (11) aparafusado; mangueira (12) com dois clips (3) ligando ao tubo do filtro de sucção (13), que corre pelo lado direito da caixa de marchas.", refs:["15","11","12","3"]},
    {t:"Tubo para a bomba", d:"Tubo (4) sobre o suporte: parafusos curtos (6) e longos (5) passam pelo flange do tubo e pelo suporte até o cabeçote. Redutor (2) na entrada da bomba com clip (3) e abraçadeira (1).", refs:["4","6","5","2","3","1"]},
    {t:"Filtro", d:"Copo com elemento (9) rosqueado por baixo do cabeçote. Lubrifique a vedação com óleo limpo antes.", refs:["9"]},
    {t:"Tubos de pressão", d:"Tubo (19) na saída da bomba e tubo (20) até a válvula de controle, com anéis O (21) nas conexões.", refs:["19","20","21"]},
    {t:"Fixação dos tubos", d:"Abraçadeiras (23) com chapas (22), arruelas de trava (25) e parafusos M5 (24). Perto da válvula, abraçadeira de 16 mm (26): parte A (30), parte B (27), parafuso (28) e porca (29).", refs:["23","22","25","24","26","30","27","28","29"]}],
  build(P){
    const steel = M.steel(), zinc = M.zinc(), cast = M.cast(), alu = M.alu(), rub = M.rubber(), black = M.black(), red = M.red();
    const PATH = (pts, r, m) => tube(pts, r, m, pts.length*16);
    /* abraçadeira de mangueira (eixo ao longo de d) */
    const hclamp = (r, d) => { const o = new THREE.Group(); o.add(annY(r+.25, r, 1.1, zinc, 0, -.55, 0)); o.add(box(1, .9, 1.4, zinc, r+.5, 0, 0)); o.add(cylZ(.25, 2.4, zinc, r+.9, 0, 0));
      const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(0,1,0), d.clone().normalize()); return g; };
    const flangeBolt = (dir) => bolt(dir, .4, 2.5, zinc, .75);

    /* ===== cabeçote (10) e filtro (9) ===== */
    { const o = new THREE.Group();
      o.add(cylY(6.4, 1.2, alu, 0, -1.4, 0)); o.add(cylY(5.6, .5, alu, 0, -2.2, 0));
      o.add(cylY(1.5, 1.6, steel, 0, -2.8, 0));
      o.add(box(8, 2.8, 8, alu, 0, .6, 0));
      [[2.9,2.9],[-2.9,2.9],[2.9,-2.9],[-2.9,-2.9]].forEach(([x,z])=>o.add(cylY(.45, 2.9, black, x, .65, z)));
      o.add(cylY(2.3, .6, alu, 0, 2.1, 0)); o.add(cylY(1.7, .62, black, 0, 2.15, 0));
      o.add(cylX(2.6, 3, alu, 4.6, -.2, 0));
      const fl = rrect(4.6, 9.6, 1.6); fl.holes.push(circle(0, 3.5, .45)); fl.holes.push(circle(0, -3.5, .45));
      const f = mesh(extX(fl, .9), alu); f.position.set(5.6, -.2, 0); o.add(f);
      P("10", o, [0, 0, 0], [0, -6, 0]); }
    { const g = new THREE.Group();
      g.add(lathe([[0,-26.2],[4.4,-26],[5.5,-25.6],[6,-24.4],[6,-.6],[5.6,0],[0,0]], M.color(0x1f4f8f, .3, .45), 48));
      g.add(annY(6, 5.2, .3, steel, 0, 0, 0)); g.add(annY(1.5, .9, .3, steel, 0, 0, 0));
      for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; g.add(cylY(.6, .32, black, Math.cos(a)*3.2, .1, Math.sin(a)*3.2)); }
      P("9", g, [0, -2.9, 0], [0, -20, 0]); }

    /* ===== suporte (8), parafusos M10 (7), anel O (14) ===== */
    { const o = new THREE.Group();
      const s = rrect(11, 11, 1); [[2.9,2.9],[-2.9,2.9],[2.9,-2.9],[-2.9,-2.9]].forEach(([a,b])=>s.holes.push(circle(a,b,.5))); s.holes.push(circle(0,0,2));
      o.add(mesh(extY(s, .6), M.dark()));
      const l = rrect(11, 14, 1, 0, -6.4); l.holes.push(circle(-3, -9.5, .6)); l.holes.push(circle(3, -9.5, .6));
      const lg = mesh(extZ(l, .6), M.dark()); lg.position.z = 5.5; o.add(lg);
      P("8", o, [0, 2.6, 0], [0, 5, 0]);
      [-3,3].forEach(x=>P("7", bolt(V(0,0,1), .5, 2.6, zinc, .85), [x, 2.6-9.5, 5.3], [0, 0, -9])); }
    P("14", torus(1.9, .16, rub, "y"), [0, 2.45, 0], [0, 2.5, 0]);

    /* ===== tubo (4) com flange, parafusos (6) e (5) ===== */
    const T4 = [[0,4.2,0],[0,8,0],[-3,12.5,-.5],[-15,16,-2],[-55,22,-4],[-85,27,-4],[-94,31,-4],[-97,35,-4]];
    { const o = new THREE.Group();
      const s = rrect(9, 9, 1.4); [[2.9,2.9],[-2.9,2.9],[2.9,-2.9],[-2.9,-2.9]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const f = mesh(extY(s, 1.4, .08), cast); f.position.y = 3.2; o.add(f);
      o.add(box(5, 3.6, 3, cast, 0, 6.2, 0)); o.add(cylY(2.3, 3, cast, 0, 5.6, 0));
      o.add(PATH(T4, 1.9, steel));
      o.add(cylY(2, 1.4, steel)); o.children[o.children.length-1].position.set(-97, 35.5, -4);
      P("4", o, [0, 0, 0], [0, 12, 0]); }
    [[2.9,2.9],[-2.9,2.9],[2.9,-2.9],[-2.9,-2.9]].forEach(([x,z])=>P("6", bolt(V(0,-1,0), .4, 2.5, zinc, .75), [x, 4.65, z], [0, 20, 0]));
    [[-2,1.5],[2,-1.5]].forEach(([x,z])=>P("5", bolt(V(0,-1,0), .4, 6.6, zinc, .75), [x, 8.05, z], [0, 26, 0]));
    /* redutor (2), clip (3) e abraçadeira (1) na entrada da bomba */
    { const d = V(-.5, 1, 0).normalize();
      const o = lathe([[2.15,0],[2.55,0],[2.55,3.4],[2.1,4.8],[2.1,7.6],[1.7,7.6],[1.7,4.8],[2.15,3.4]], rub, 36);
      const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(0,1,0), d);
      P("2", g, [-97, 34, -4], [-6, 12, 0]);
      P("3", hclamp(2.55, d), [-96.4, 35.4, -4], [-4, 8, 0]);
      P("1", hclamp(2.1, d), [-99.6, 39.4, -4], [-8, 18, 0]); }

    /* ===== tubo (11) do cabeçote ao filtro de sucção, anel O (15), mangueira (12) e clips (3) ===== */
    P("15", torus(2.3, .2, rub, "x"), [6.75, -.2, 0], [5, 0, 0]);
    { const o = new THREE.Group();
      const fl = rrect(4.6, 9.6, 1.6); fl.holes.push(circle(0, 3.5, .45)); fl.holes.push(circle(0, -3.5, .45));
      const f = mesh(extX(fl, 1), cast); o.add(f);
      o.add(cylX(2.6, 2, cast, 1.8));
      o.add(PATH([[1.5,0,0],[4,0,0],[7,-.8,-2.5],[11,-1.8,-6.2],[16,-2,-7],[40.5,-2,-7]], 2, steel));
      [3.5,-3.5].forEach(y=>{ const h = hexX(.75, .55, zinc); h.position.set(1.3, y, 0); o.add(h); });
      P("11", o, [7, -.2, 0], [10, 0, 0]); }
    /* mangueira (12) horizontal ao lado da caixa de marchas, até o tubo do filtro de sucção */
    const HD = V(1,0,0);
    { const g = new THREE.Group(); g.add(annY(2.6, 2.05, 8, rub, 0, -8, 0)); g.quaternion.setFromUnitVectors(V(0,1,0), HD.clone().negate());
      P("12", g, [47, -2.2, -7], [0, -10, -6]); }
    P("3", hclamp(2.65, HD), [48.6, -2.2, -7], [0, -6, -6]);
    P("3", hclamp(2.65, HD), [54.4, -2.2, -7], [0, -14, -6]);

    /* ===== filtro de sucção (13), anéis O (17), tampa (18): atravessado no fundo da carcaça traseira (1c312c17),
       flange na parede direita e tampa na parede esquerda; eixo a 5,6 cm do fundo da carcaça ===== */
    const ZF = -2.7, FX = 67.5, FY = 1.5, L = 12.3;
    { const o = new THREE.Group();
      o.add(PATH([[54,-2.2,-7],[60,-2.2,-7],[64,-.6,-7],[66.6,1.1,-6.6],[FX,FY,-5.6],[FX,FY,ZF-1]], 2.05, steel));
      const s = rrect(12, 9, 2.6); s.holes.push(circle(-4.3, 2.6, .45)); s.holes.push(circle(4.3, -2.6, .45));
      const f = mesh(extZ(s, 1.1, .06), cast); f.position.set(FX, FY, ZF-1); o.add(f);
      o.add(cylZ(3.3, 2, cast, FX, FY, ZF+1));
      const el = mesh(extZ(gearShape(3.2, 3.6, 28, 1.2), 34+L), M.color(0x8a8f8c, .4, .6)); el.position.set(FX, FY, ZF+2); o.add(el);
      o.add(cylZ(3.6, .8, steel, FX, FY, ZF+2.4)); o.add(cylZ(3.6, .8, steel, FX, FY, ZF+35.6+L));
      P("13", o, [0, 0, 0], [0, -14, -22]);
      [[-4.3,2.6],[4.3,-2.6]].forEach(([a,b])=>P("16", flangeBolt(V(0,0,1)), [FX+a, FY+b, ZF-1.1], [0, -14, -36])); }
    P("17", torus(3.4, .18, rub, "z"), [FX, FY, ZF+.2], [0, -14, -27]);
    P("17", torus(3.4, .18, rub, "z"), [FX, FY, ZF+38.6+L], [0, -14, 16]);
    { const o = new THREE.Group(); const s = rrect(10, 10, 2.4); [[3.5,3.5],[-3.5,3.5],[3.5,-3.5],[-3.5,-3.5]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      o.add(mesh(extZ(s, 1, .06), cast)); o.add(cylZ(3.3, 1.6, cast, 0, 0, -.6)); o.add(cylZ(2, .8, cast, 0, 0, 1.3));
      P("18", o, [FX, FY, ZF+39+L], [0, -14, 24]);
      [[3.5,3.5],[-3.5,3.5],[3.5,-3.5],[-3.5,-3.5]].forEach(([a,b])=>P("16", flangeBolt(V(0,0,-1)), [FX+a, FY+b, ZF+40.1+L], [0, -14, 30])); }

    /* ===== tubos de pressão (19, 20) e anéis O (21) ===== */
    const fit = (dir) => { const o = new THREE.Group(); o.add(hexX(1.3, 1.8, zinc)); o.add(cylX(.95, 1.2, zinc, 1.4)); const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(1,0,0), dir.clone().normalize()); return g; };
    const P19 = [[-101,30,-11],[-100,26,-11],[-97,24,-12],[-88,23,-12],[-80,21,-12],[-72,21,-12],[-64,19,-12]];
    { const o = new THREE.Group(); o.add(PATH(P19, .8, steel));
      const a = fit(V(0,1,0)); a.position.set(-101, 31, -11); o.add(a);
      const b = fit(V(1,0,0)); b.position.set(-63.6, 19, -12); o.add(b);
      P("19", o, [0, 0, 0], [0, 8, -10]); }
    P("21", torus(.78, .09, rub, "x"), [-61.9, 19, -12], [3, 8, -10]);
    const P20 = [[-61,19,-12],[-40,15,-12],[-10,10,-12],[4,8,-12],[8,8,-12],[10,4.5,-12],[13,3.5,-12],[16,3.5,-12]];
    { const o = new THREE.Group(); o.add(PATH(P20, .8, steel));
      const a = fit(V(-1,0,0)); a.position.set(-61.2, 19, -12); o.add(a);
      const b = fit(V(1,0,0)); b.position.set(16.2, 3.5, -12); o.add(b);
      P("20", o, [0, 0, 0], [0, 4, -16]); }
    P("21", torus(.78, .09, rub, "x"), [18.6, 3.5, -12], [5, 4, -16]);

    /* abraçadeiras (23) com chapa (22), arruela (25) e parafuso M5 (24): tubo ao longo de X, aba para cima, parafuso em +Z */
    const clamp23 = () => { const s = new THREE.Shape(); s.absarc(0, 0, 1.05, Math.PI/2, -Math.PI/2, true); s.lineTo(0, -1.05); s.lineTo(0, -.85);
      s.absarc(0, 0, .85, -Math.PI/2, Math.PI/2, false); s.lineTo(0, 2.6); s.lineTo(-.2, 2.6); s.lineTo(-.2, .85); s.lineTo(0, .85);
      const m = mesh(extX(s, 1.6), zinc); m.position.x = -.8; return wrap(m); };
    const CL = [[-82,21.3,-12],[-40,15,-12],[-15,10.8,-12]];
    CL.forEach(([x,y,z])=>{
      P("23", clamp23(), [x, y, z], [0, 3, -6]);
      P("22", box(1.8, 2.4, .3, zinc), [x, y+1.9, z+.35], [0, 3, 3]);
      P("25", torus(.32, .08, zinc, "z"), [x, y+2.1, z-.1], [0, 3, -10]);
      P("24", bolt(V(0,0,1), .25, 1.5, zinc, .45), [x, y+2.1, z-.25], [0, 3, -13]); });
    /* abraçadeira de 16 mm (26): parte A (30), parte B (27), parafuso (28), porca (29) */
    { const x = 6, y = 8, z = -12;
      const a = new THREE.Group(); a.add(box(1.6, .3, 4, M.dark(), 0, -1, 2.6)); a.add(box(1.6, 3.2, .3, M.dark(), 0, -2.6, 4.5));
      const sa = new THREE.Shape(); sa.absarc(0, 0, 1.05, Math.PI, 0, false); sa.lineTo(.85, 0); sa.absarc(0, 0, .85, 0, Math.PI, true); sa.lineTo(-1.05, 0);
      const ma = mesh(extZ(sa, 1.6), M.dark()); ma.rotation.y = Math.PI/2; ma.position.x = -.8; ma.rotation.z = 0; a.add(ma);
      P("30", rot(a, 180, 0, 0), [x, y, z], [0, -10, 0]);
      const b = new THREE.Group(); const sb = new THREE.Shape(); sb.absarc(0, 0, 1.05, Math.PI, 0, true); sb.lineTo(.85, 0); sb.absarc(0, 0, .85, 0, Math.PI, false); sb.lineTo(-1.05, 0);
      const mb = mesh(extZ(sb, 1.6), zinc); mb.rotation.y = Math.PI/2; mb.position.x = -.8; b.add(mb); b.add(box(1.6, .3, 1.6, zinc, 0, 1, 1.6));
      P("27", b, [x, y, z], [0, 6, 0]);
      P("28", bolt(V(0,-1,0), .4, 1.6, zinc, .7), [x, y+1.3, z+1.9], [0, 12, 0]);
      P("29", nut(V(0,1,0), .4, .7, zinc), [x, y-2, z+1.9], [0, -16, 0]);
      P("22", box(1.8, .3, 2.4, zinc), [x, y-3.3, z+4.6], [0, -20, 4]);
      P("24", bolt(V(0,0,1), .25, 1.5, zinc, .45), [x, y-3.5, z+4.3], [0, -20, -2]); }
  }});
