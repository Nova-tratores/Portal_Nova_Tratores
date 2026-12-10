/* conjunto do quadrante (alavancas PC e DC do hidráulico) */
REG({ id:"36bc1157-3366-426f-b6e8-06ae32c1033c",
  onde:"No lado direito do operador, junto ao para-lamas: o suporte (33) é aparafusado na carcaça do hidráulico e o eixo do quadrante (luva 18 e biela 19) entra nela de lado, levando o movimento das alavancas de posição (PC) e tração (DC) às articulações internas.",
  cam:[.75,.55,-1.2],
  fonte:"Remoção e desmontagem do conjunto da alavanca de controle: Manual de Serviço Linha 6000, p. 326. Inserção do eixo do quadrante: p. 319. Distância de 190 mm entre quadrantes e ajuste do êmbolo DC: p. 324. O manual não traz torque destes parafusos; a ordem das peças segue o desenho do catálogo. Os 4 batentes (1) aparecem como 3 inteiros e 1 aberto nas suas peças (2 a 7).",
  alias:{"1":["1","2","3","4","5","6","7"]},
  steps:[
    {t:"Eixo do quadrante", d:"Junta nova (9) e eixo do conjunto do quadrante no compartimento (p. 319): biela (19) dentro da luva estrela (18), com os anéis O (31 e 25), anel trava (20), anel elástico (28), alavanca da mola (34) e arruela (29). Descarte todos os anéis de vedação e arruelas de fricção e use peças novas; lubrifique todas as peças com óleo de transmissão (p. 326).", refs:["9","19","18","31","25","20","28","34","29"]},
    {t:"Suporte e placa", d:"Suporte da alavanca de controle (33) com a cupilha 11x45 (27) e a placa do quadrante inferior (23), presos pelos parafusos M10 (21) com arruelas de pressão (12) e porcas nylon (22).", refs:["33","27","23","21","12","22"]},
    {t:"Manivelas e fricção", d:"Manivela PC (17), disco de fricção (30), placa de fricção (26), alavanca de tração do disco (32) e manivela DC (16) com os conectores (11). Porca 5/8 (35) e parafusos (10). Na desmontagem o manual tira a junta de fricção depois de separar a alavanca de posição do suporte (p. 326).", refs:["17","30","26","32","16","11","35","10"]},
    {t:"Pino e alavancas", d:"Parafuso com degrau (47) e pino do quadrante (39). Nele: arruelas de fricção (37), conjunto alavanca (14), alavanca da placa de travamento (45) e conjunto da alavanca DC (15).", refs:["47","39","37","14","45","15"]},
    {t:"Mola e porca", d:"Arruela lisa 18x30x4 (41), mola do quadrante superior (36) e porca flangeada M12 (42); pino graxeiro M6 (44) e contrapinos (8). Na remoção o manual solta a porca de trava, a porca e a mola belleville (p. 326).", refs:["41","36","42","44","8"]},
    {t:"Batente superior", d:"Na ponta da placa: trava do parafuso (38) com arruela de trava (40), batente (46) e porca M12 (43).", refs:["38","40","46","43"]},
    {t:"Batentes do quadrante", d:"Batentes (1) no rasgo da placa: botão de bloqueio (2), arruela de pressão (4), arruela lisa (3), arruela do batente (5), placa de batente (6) e porca M6 (7).", refs:["1","2","3","4","5","6","7"]},
    {t:"Regulagem", d:"Mantenha <em>190 mm</em> entre centros do quadrante inferior e do superior. Leve a alavanca de tração à marca <em>5</em> (centro do setor <em>4</em>) e ajuste aí o parafuso do êmbolo DC para começar a elevação; trave com a contraporca (p. 324).", refs:["15","14"]}],
  build(P){
    const A = (ref, obj, b, e) => P(ref, obj, b, e, true);
    const zn = M.zinc(), st = M.steel(), cast = M.cast(), red = M.red(), dk = M.dark();
    const PY = 12;  /* eixo do pino do quadrante */
    /* placa do quadrante inferior (23), plano XY */
    { const o = new THREE.Group();
      const s = poly([[-4.5,-6],[4.5,-6],[4.5,30],[2.5,38],[-2.5,38],[-4.5,30]]);
      s.holes.push(circle(0,0,2.45)); s.holes.push(circle(0,PY,.95)); s.holes.push(circle(0,34,.65));
      [[-3,-3],[3,-3],[-3,3],[3,3]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      s.holes.push(rrect(1.0, 12, .5, 0, 23));
      o.add(mesh(extZ(s, .5, .03), red));
      [-4.75, 4.75].forEach(x=>o.add(box(.5, 34, 2.4, red, x, 12, 1.2)));
      A("23", o, [0,0,0], [0,0,0]); }
    /* suporte (33) com tubo e flange */
    { const o = new THREE.Group();
      const t = poly([[-5,-4],[5,-4],[4,4.5],[-4,4.5]]); [[-3,-3],[3,-3],[-3,3],[3,3]].forEach(([a,b])=>t.holes.push(circle(a,b,.55))); t.holes.push(circle(0,0,1.65));
      const f1 = mesh(extZ(t, .8, .05), cast); f1.position.z = .5; o.add(f1);
      o.add(annZ(2.6, 1.65, 9.5, cast, 0, 0, 1.3));
      const q = rrect(10, 10, 2); [[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]].forEach(([a,b])=>q.holes.push(circle(a,b,.55))); q.holes.push(circle(0,0,2.6));
      const f2 = mesh(extZ(q, 1, .05), cast); f2.position.z = 10.8; o.add(f2);
      A("33", o, [0,0,0], [0,0,10]); }
    { const s = rrect(10, 10, 2); [[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]].forEach(([a,b])=>s.holes.push(circle(a,b,.55))); s.holes.push(circle(0,0,2.7));
      const m = mesh(extZ(s, .15), M.gasket()); A("9", wrap(m), [0,0,11.85], [0,0,36]); }
    A("27", cylZ(.55, 4.5, st), [3.4,1.8,3.2], [3.4,1.8,13]);
    [[-3,-3],[3,-3],[-3,3],[3,3]].forEach(([a,b])=>{
      A("21", bolt(V(0,0,1), .5, 2.5, zn, .85), [a,b,-.25], [a,b,-11]);
      A("12", torus(.62, .1, zn, "z"), [a,b,-.1], [a,b,-7]);
      A("22", nut(V(0,0,1), .5, .9, M.dark()), [a,b,1.75], [a,b,6]); });
    /* luva estrela (18) e biela (19) */
    { const o = new THREE.Group(); o.add(cylZ(1.6, 42, st, 0, 0, 16));
      const sp = mesh(extZ(gearShape(1.6, 1.8, 16), 3), st); sp.position.z = -5; o.add(sp);
      o.add(box(3.6, 1.0, 2.2, st, 1.2, 0, 37.5)); o.add(cylY(.4, 1.6, zn, 2.3, 0, 37.5));
      A("18", o, [0,0,0], [0,0,48]); }
    { const o = new THREE.Group(); o.add(cylZ(1.0, 72, st, 0, 0, 22)); o.add(annZ(1.02, .85, .2, dk, 0, 0, 30));
      o.add(box(1.2, 2.6, 3, st, 0, 0, 58.5)); o.add(box(1.2, 2.6, 3, st, 0, 0, 58.5));
      const fk = new THREE.Group(); [-.9, .9].forEach(x=>fk.add(box(.5, 2.8, 3.5, st, x, 0, 60))); o.add(fk);
      A("19", o, [0,0,0], [0,0,100]); }
    /* anéis da luva, explodidos entre suporte e junta */
    A("31", torus(1.75, .17, M.rubber(), "z"), [0,0,12.4], [0,0,33]);
    A("20", torus(1.68, .1, dk, "z"), [0,0,12.9], [0,0,31]);
    A("25", torus(1.1, .14, M.rubber(), "z"), [0,0,39.5], [0,0,29]);
    A("25", torus(1.1, .14, M.rubber(), "z"), [0,0,40.2], [0,0,27.5]);
    A("28", torus(1.14, .09, dk, "z"), [0,0,40.8], [0,0,26]);
    A("34", annZ(2.3, 1.62, 1.4, st, 0, 0, -.7), [0,0,2.2], [0,0,23]);
    { const o = new THREE.Group(); o.add(annZ(2.5, 1.62, .25, zn, 0, 0, 0)); o.add(box(.9, 1.3, .25, zn, 0, -2.9, .12)); A("29", o, [0,0,1.3], [0,0,20]); }
    /* manivelas e pacote de fricção no eixo principal (lado de fora, -Z) */
    const crank = (lx, ly, m) => { const s = new THREE.Shape(); s.absarc(0,0,3.2, Math.atan2(ly,lx)+1.3, Math.atan2(ly,lx)-1.3+Math.PI*2, false); s.absarc(lx,ly,1.6, Math.atan2(ly,lx)-1.3, Math.atan2(ly,lx)+1.3, false); s.closePath();
      s.holes.push(circle(0,0,1.62)); s.holes.push(circle(lx,ly,.5)); const o = new THREE.Group(); const p = mesh(extZ(s, .8, .05), m); p.position.z = -.4; o.add(p); o.add(annZ(2.4, 1.62, 2, m, 0, 0, -1)); return o; };
    A("17", crank(4.5, -5, cast), [0,0,-2], [0,0,-16]);
    A("11", cylZ(.5, 2.4, st), [4.5,-5,-1.4], [4.5,-5,-12]);
    A("10", bolt(V(0,0,1), .5, 2.2, zn, .85), [-2.2,-2.6,-3.2], [-2.2,-2.6,-13]);
    A("10", bolt(V(0,0,1), .5, 2.2, zn, .85), [2.4,2.2,-3.2], [2.4,2.2,-13]);
    A("30", annZ(4.4, 1.62, .35, M.gasket(), 0, 0, -.18), [0,0,-3.6], [0,0,-21]);
    { const s = rrect(8, 8, 3); s.holes.push(circle(0,0,1.62)); s.holes.push(circle(2.4,-2.4,.45)); const m = mesh(extZ(s, .3), st); m.position.z = -.15; A("26", wrap(m), [0,0,-4], [0,0,-25]); }
    A("32", annZ(4.0, 1.62, .4, st, 0, 0, -.2), [0,0,-4.5], [0,0,-29]);
    A("16", crank(-4.5, -5, cast), [0,0,-5.8], [0,0,-34]);
    A("11", cylZ(.5, 2.4, st), [-4.5,-5,-6.4], [-4.5,-5,-30]);
    A("35", nut(V(0,0,1), .8, 1.3, zn), [0,0,-7.5], [0,0,-39]);
    A("10", bolt(V(0,0,1), .5, 2.5, zn, .85), [0,0,-8.6], [0,0,-44]);
    /* pino do quadrante e alavancas (lado de fora, -Z) */
    A("47", bolt(V(0,0,-1), .5, 4.6, zn, .85), [0,PY,1.2], [0,PY,9]);
    { const o = new THREE.Group(); o.add(cylZ(.9, 9, st, 0, 0, -4.5)); o.add(cylZ(1.2, .8, st, 0, 0, -.4)); for(let k=0;k<5;k++) o.add(annZ(.92,.75,.12,dk,0,0,-6.6-k*.35));
      A("39", o, [0,PY,-.3], [0,PY,-14]); }
    const lever = (len, m) => { const o = new THREE.Group(); o.add(annZ(1.9, 1.02, 2.2, m, 0, 0, -1.1));
      const s = poly([[0,-1.4],[len,-.9],[len,.9],[0,1.4]]); s.holes.push(circle(len-1.2, 0, .45)); const a = mesh(extZ(s, .9, .05), m); a.position.z = -.45; o.add(a); return o; };
    A("37", annZ(1.5, 1.01, .15, zn, 0, 0, 0), [0,PY,-.8], [0,PY,-19]);
    A("14", lever(18, M.black()), [0,PY,-2], [0,PY,-23]);
    A("37", annZ(1.5, 1.01, .15, zn, 0, 0, 0), [0,PY,-3.2], [0,PY,-27]);
    { const s = rrect(6, 3, 1.4, 1.8, 0); s.holes.push(circle(0,0,1.02)); s.holes.push(circle(3.6,0,.55)); const m = mesh(extZ(s, .4), zn); m.position.z = -.2; A("45", wrap(m), [0,PY,-3.6], [0,PY,-30]); }
    A("37", annZ(1.5, 1.01, .15, zn, 0, 0, 0), [0,PY,-4], [0,PY,-33]);
    A("15", lever(16, M.color(0x3a3f44,.4,.5)), [0,PY,-5.2], [0,PY,-37]);
    A("37", annZ(1.5, 1.01, .15, zn, 0, 0, 0), [0,PY,-6.4], [0,PY,-41]);
    A("37", annZ(1.5, 1.01, .15, zn, 0, 0, 0), [0,PY,-6.6], [0,PY,-43]);
    A("41", annZ(1.5, .9, .4, zn, 0, 0, -.4), [0,PY,-6.8], [0,PY,-46]);
    { const sp = rot(spring(1.1, .16, 1.8, 3, st), 90, 0, 0); A("36", wrap(sp), [0,PY,-7.2], [0,PY,-50]); }
    A("42", nut(V(0,0,1), .6, 1.1, zn), [0,PY,-9.6], [0,PY,-55]);
    { const o = new THREE.Group(); o.add(hexZ(.45, .5, M.brass())); o.add(sphere(.3, M.brass(), 0, 0, -.5)); A("44", o, [0,PY,-9.3], [0,PY,-59]); }
    /* contrapinos */
    const cot = () => { const o = new THREE.Group(); o.add(torus(.25, .06, zn, "x")); o.children[0].position.y = .2; o.add(cylY(.07, 1.9, zn, 0, -.9, .06)); o.add(cylY(.07, 1.7, zn, 0, -.8, -.06)); return o; };
    A("8", cot(), [0,PY+1.2,-8.8], [0,PY+8,-62]);
    A("8", cot(), [16.8,PY+1,-2], [16.8,PY+8,-23]);
    A("8", cot(), [14.8,PY+1,-5.2], [14.8,PY+8,-37]);
    A("8", cot(), [-4.5,-4,-7.6], [-4.5,-1,-34]);
    /* batente superior */
    A("38", bolt(V(0,0,1), .6, 3, zn, 1.0), [0,34,-.9], [0,34,-12]);
    A("40", torus(.75, .12, zn, "z"), [0,34,-.75], [0,34,-8]);
    A("46", annZ(1.2, .62, 1.6, M.rubber(), 0, 0, 0), [0,34,.5], [0,34,6]);
    A("43", nut(V(0,0,1), .6, 1.0, zn), [0,34,2.6], [0,34,10]);
    /* batentes (1): um aberto em peças, três inteiros */
    const knob = () => { const o = new THREE.Group(); o.add(cylZ(.3, 2.6, zn, 0, 0, -1.3)); const k = lathe([[0,0],[1.0,0],[1.15,.4],[1.1,1.8],[.9,2.1],[0,2.1]], M.plastic(), 24); k.rotation.x = Math.PI/2; o.add(k); for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; o.add(box(.18,.18,1.4, M.plastic(), Math.cos(a)*1.12, Math.sin(a)*1.12, .9)); } return o; };
    const stopPlate = () => { const o = new THREE.Group(); o.add(box(2.6, 2.2, .3, zn, 0, 0, 0)); o.add(box(.3, 2.2, 1.6, zn, 1.3, 0, -.8)); return o; };
    const SY0 = 26;
    A("2", knob(), [0,SY0,.55], [0,SY0,9]);
    A("4", torus(.42, .09, zn, "z"), [0,SY0,.62], [0,SY0,6.5]);
    A("3", annZ(.65, .32, .15, zn, 0, 0, 0), [0,SY0,.5], [0,SY0,5]);
    A("5", annZ(.9, .32, .2, zn, 0, 0, -.2), [0,SY0,0], [0,SY0,-3.5]);
    A("6", stopPlate(), [0,SY0,-.35], [0,SY0,-6]);
    A("7", nut(V(0,0,1), .3, .5, zn), [0,SY0,-.8], [0,SY0,-9]);
    [19, 21.5, 24].forEach(y=>{ const o = new THREE.Group(); o.add(knob()); const p = stopPlate(); p.position.z = -.9; o.add(p); const n = nut(V(0,0,1), .3, .5, zn); n.position.z = -1.35; o.add(n);
      A("1", o, [0,y,.55], [0,y,14]); });
  }});
