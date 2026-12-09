/* subconjunto TDP 3 velocidades */
REG({ id:"2772b3f3-e435-452c-8be4-0f198b80f9de",
  onde:"Na traseira do trator: a carcaça da TDP é aparafusada na face traseira do compartimento traseiro da transmissão, com a ponta estriada do eixo de saída para trás, embaixo do engate de três pontos.",
  cam:[.9,.55,1.2],
  fonte:"Calço do rolamento: \"Seleção de calço da PTO dupla\", Manual de Serviço Linha 6000, p. 285. Rolamentos dos eixos: p. 289. Observações de montagem: p. 292. Remoção da carcaça e vedador: p. 293. O manual descreve a TDP de duas marchas (540/540E) e a de ré (p. 290); a ordem das peças desta TDP de 3 velocidades segue o desenho do catálogo.",
  loff:{"41":[0,14,0]},
  steps:[
    {t:"Eixo superior", d:"Monte os rolamentos 35x80x21 (6) e 40x90x23 (13) no eixo da TDP 540/540E (38), apoiando só na pista interna (p. 289).", refs:["38","6","13"]},
    {t:"Engrenagens do eixo de saída", d:"No eixo de saída (18): rolamentos de agulhas (12 e 20), engrenagem da reversão 47T (22), adaptadores ranhurados (23, 28 e 24), engrenagem 540E (39), seletor (21) e engrenagem 540 z=48 (40). A engrenagem deve ter <em>movimento livre na bucha</em> depois de montada; não aplique graxa (p. 292).", refs:["18","12","22","23","28","39","24","21","40","20"]},
    {t:"Rolamentos e calço", d:"Espaçadores (19 e 25), rolamento traseiro 45x100x25 (43) e rolamento dianteiro (6). Adicione calços (14) na frente do rolamento de esferas dianteiro até chegar a <em>21,9 mm</em> (p. 285). Trave com o anel (3).", refs:["19","25","43","6","14","3"]},
    {t:"Reversão", d:"Eixo da reversão (26) com os dois rolamentos de agulhas 30x40x30 (1), engrenagem da reversão (30), espaçador (27) e saliência de bloqueio (10).", refs:["26","1","30","27","10"]},
    {t:"Trilho e garfo", d:"Seletor de 3 velocidades (32) com o garfo 540/540E (31) e o anel elástico (8). Esfera de 8 mm (5), mola (29) e bujão 1/8 NPTF (11) fazem o travamento. Verifique o engate e o desengate fácil do acoplamento em cada marcha usando o câmbio (p. 292).", refs:["32","31","8","5","29","11"]},
    {t:"Eixo de câmbio interno", d:"Eixo de câmbio interno (33) com a articulação (37) presa pela luva de fixação (2). Por fora, arruela trava (34) com parafuso M8 (9).", refs:["33","37","2","34","9"]},
    {t:"Carcaça", d:"Junta nova (35), carcaça da TDP (41) guiada pelos alojamentos do pino (15) e os 10 parafusos M12x35 (7). Segure a carcaça com firmeza ao tirar e pôr, para não sujar (p. 293).", refs:["35","41","15","7"]},
    {t:"Vedador e tampa", d:"Instale o vedador do eixo de saída (17) com a ferramenta especial (p. 293), o trilho de alojamento (45) e a chapa de cobertura (16) com parafusos M8 (9).", refs:["17","45","16","9"]},
    {t:"Acabamento", d:"Chapa superior (44) com parafusos M8 (9), plug M22 (4), visores de nível (36) e tampões plásticos (42).", refs:["44","4","36","42","9"]}],
  build(P){
    const A = (ref, obj, b, e) => P(ref, obj, b, e, true);
    const latheX = (pts, m, seg) => { const o = lathe(pts, m, seg); o.rotation.z = -Math.PI/2; return wrap(o); };
    const gearX = (root, tip, n, hole, w, m) => { const g = mesh(extX(gearShape(root, tip, n, hole), w, .03), m); g.position.x = -w/2; return wrap(g); };
    const ballB = (ri, ro, w) => { const o = new THREE.Group(), st = M.steel(), t = (ro-ri)*.28;
      o.add(annX(ro, ro-t, w, st, -w/2)); o.add(annX(ri+t, ri, w, st, -w/2)); o.add(annX(ro-t, ri+t, w*.5, M.dark(), -w*.25)); return o; };
    const needle = (ri, ro, w) => { const o = new THREE.Group(); o.add(annX(ro, ri, w, M.dark(), -w/2));
      [-w/2, w/2-.15].forEach(x=>o.add(annX(ro+.03, ri, .15, M.steel(), x))); return o; };
    const ring = (ro, ri, t, m) => annX(ro, ri, t, m || M.zinc(), -t/2);
    const snap = (ro, ri, t) => { const s = new THREE.Shape(); s.absarc(0,0,ro,.25,Math.PI*2-.25,false); s.absarc(0,0,ri,Math.PI*2-.25,.25,true);
      const r = mesh(extX(s, t), M.dark()); r.position.x = -t/2; return wrap(r); };
    const st = M.steel();
    const YU = 13, RY = 9.48, RZ = -5.87, RAILY = 6.5, RAILZ = 9;
    /* ===== eixo de saída (y=0) ===== */
    { const o = new THREE.Group();
      o.add(latheX([[0,-16],[1.75,-16],[1.75,-11.6],[2.25,-11.6],[2.25,-2.5],[3.2,-2.5],[3.2,-1],[2.45,-1],[2.45,13.6],[2.25,13.6],[2.25,16.2],[1.75,16.2],[1.75,20.5],[1.5,20.5],[1.5,28],[0,28]], st));
      const s1 = gearX(2.45, 2.65, 26, 0, 6, st); s1.position.x = 2; o.add(s1);
      const s2 = gearX(1.5, 1.76, 6, 0, 7.5, st); s2.position.x = 24.25; o.add(s2);
      A("18", o, [0,0,0], [-60,0,0]); }
    A("3", snap(2.1, 1.7, .25), [-15.6,0,0], [-122,0,0]);
    A("14", ring(2.6, 1.76, .3), [-15.1,0,0], [-119,0,0]);
    A("6", ballB(1.75, 4.0, 2.1), [-13.7,0,0], [-115,0,0]);
    A("19", ring(2.7, 1.76, 1), [-12.1,0,0], [-110,0,0]);
    { const o = gearX(7.6, 8.1, 47, 2.5, 2.4, st); o.add(annX(4.2, 2.5, 3.4, st, -1.7)); A("22", o, [-10.2,0,0], [-104,0,0]); }
    A("12", needle(2.25, 2.5, 2.7), [-10.2,0,0], [-83,0,0]);
    { const o = new THREE.Group(); o.add(ring(3.6, 2.27, 1.6, st)); const d = gearX(3.6, 4.0, 30, 0, 1.0, st); d.position.x = .3; o.add(d); A("23", o, [-8,0,0], [-87,0,0]); }
    { const o = new THREE.Group(); o.add(ring(3.6, 2.27, 1.6, st)); const d = gearX(3.6, 4.0, 30, 0, 1.0, st); d.position.x = -.3; o.add(d); A("28", o, [-6.2,0,0], [-91,0,0]); }
    { const o = gearX(7.95, 8.5, 50, 2.5, 2.4, st); o.add(annX(4.4, 2.5, 3.2, st, -1.6)); A("39", o, [-3.9,0,0], [-96.5,0,0]); }
    A("12", needle(2.25, 2.5, 2.7), [-3.9,0,0], [-79,0,0]);
    { const o = new THREE.Group(); o.add(ring(3.6, 2.47, 1.6, st)); const d = gearX(3.6, 4.0, 30, 0, 1.0, st); o.add(d); A("24", o, [.2,0,0], [-30,0,0]); }
    { const o = new THREE.Group(), m = M.steel(); o.add(latheX([[3.0,-1.6],[4.6,-1.6],[4.6,-.5],[3.9,-.5],[3.9,.5],[4.6,.5],[4.6,1.6],[3.0,1.6],[3.0,-1.6]], m));
      A("21", o, [2.6,0,0], [-25.5,0,0]); }
    { const o = gearX(7.9, 8.4, 48, 2.7, 2.4, st); o.add(annX(4.3, 2.7, 3, st, -1.5)); A("40", o, [6.4,0,0], [-20.5,0,0]); }
    A("20", needle(2.45, 2.7, 2.5), [6.4,0,0], [-16.5,0,0]);
    A("25", ring(3.1, 2.47, 5.6, st), [10.65,0,0], [-11.5,0,0]);
    A("43", ballB(2.25, 5.0, 2.5), [14.9,0,0], [-6,0,0]);
    /* ===== eixo superior 540/540E (y=13) ===== */
    { const o = new THREE.Group();
      o.add(latheX([[0,-15],[1.75,-15],[1.75,-12.6],[2.3,-12.6],[2.3,13.8],[2.0,13.8],[2.0,16.4],[0,16.4]], st));
      const g1 = gearX(3.3, 3.8, 18, 0, 2.4, st); g1.position.x = -10.2; o.add(g1);
      const g2 = gearX(4.4, 5.0, 24, 0, 2.6, st); g2.position.x = -3.9; o.add(g2);
      const g3 = gearX(4.5, 5.05, 24, 0, 2.6, st); g3.position.x = 6.4; o.add(g3);
      A("38", o, [0,YU,0], [-38,31,0]); }
    A("6", ballB(1.75, 4.0, 2.1), [-13.7,YU,0], [-62,31,0]);
    A("13", ballB(2.0, 4.5, 2.3), [15,YU,0], [-16,31,0]);
    /* ===== reversão ===== */
    { const o = new THREE.Group(); o.add(latheX([[0,-15],[1.5,-15],[1.5,-2.5],[2.2,-2.5],[2.2,-2],[0,-2]], st)); A("26", o, [0,RY,RZ], [-18,-24,0]); }
    A("1", needle(1.5, 2.0, 3), [-11.7,RY,RZ], [-40,-24,0]);
    A("1", needle(1.5, 2.0, 3), [-8.7,RY,RZ], [-36,-24,0]);
    { const o = gearX(3.05, 3.55, 18, 2.0, 5.5, st); A("30", o, [-10.2,RY,RZ], [-47,-24,0]); }
    A("27", ring(2.4, 1.52, .5), [-13.2,RY,RZ], [-53,-24,0]);
    { const s = rrect(2.2, 4.2, .6, 0, 1.2); s.holes.push(circle(0,0,1.52)); const m = mesh(extX(s, .3), M.zinc()); m.position.x = -.15; A("10", wrap(m), [-14.6,RY,RZ], [-57,-24,0]); }
    /* ===== câmbio ===== */
    { const o = new THREE.Group(); o.add(cylX(.8, 16, st, 0));
      [-2,-.8,.4].forEach(x=>o.add(annX(.81, .65, .35, M.dark(), x))); o.add(annX(.81,.65,.2,M.dark(), 6.2));
      A("32", o, [7,RAILY,RAILZ], [-40,RAILY,34]); }
    A("8", snap(1.1, .8, .2), [13.4,RAILY,RAILZ], [-27,RAILY,34]);
    { const o = new THREE.Group(), m = M.color(0x9aa2a6,.6,.45);
      const s = new THREE.Shape(); const a0 = 1.0, a1 = 3.9; s.absarc(0,0,5.5,a0,a1,false); s.absarc(0,0,4.75,a1,a0,true);
      const f = mesh(extX(s, .7), m); f.position.x = -.35; o.add(f);
      o.add(box(2.4, 2.2, 2.2, m, 0, RAILY, RAILZ));
      o.add(tube([[0, 3.6, 4.0],[0, 5.4, 7.4],[0, RAILY, RAILZ]], .55, m));
      A("31", o, [2.6,0,0], [-12,0,25]); }
    A("5", sphere(.4, M.steel()), [9,RAILY,10.3], [9,RAILY,24]);
    { const sp = rot(spring(.38, .07, 4.4, 8, M.steel()), 90, 0, 0); A("29", wrap(sp), [9,RAILY,10.8], [9,RAILY,27]); }
    { const o = new THREE.Group(); const h = hexZ(.75, .6, M.zinc()); h.position.z = .3; o.add(h); o.add(cylZ(.55, 1, M.zinc(), 0,0,-.5));
      A("11", o, [9,RAILY,19], [9,RAILY,33]); }
    { const o = new THREE.Group(); o.add(cylZ(.9, 11, st, 0, 0, 5.5)); o.add(annZ(.92, .75, .15, M.dark(), 0, 0, 8.6));
      A("33", o, [11.5,2,10.5], [11.5,2,38]); }
    { const o = new THREE.Group(), m = M.color(0x9aa2a6,.6,.45); o.add(cylZ(1.5, 1.6, m)); o.add(box(1.2, 4.2, 1.0, m, 0, 2.1, 0)); o.add(sphere(.65, m, 0, 4.3, 0));
      A("37", o, [11.5,2,11.5], [11.5,2,32]); }
    A("2", cylY(.25, 3.2, M.zinc()), [11.5,2,11.5], [11.5,-4,32]);
    { const s = rrect(5.2, 1.8, .8, 1.6, 0); s.holes.push(circle(0,0,.95)); s.holes.push(circle(3.4,0,.45));
      const m = mesh(extZ(s, .3), M.zinc()); A("34", wrap(m), [11.5,2,19.6], [11.5,2,46]); }
    /* ===== carcaça ===== */
    const FL = [[-12,25.5],[0,25.5],[12,25.5],[-12,-17.5],[0,-17.5],[12,-17.5],[20.5,-3],[20.5,11],[-20.5,-3],[-20.5,11]];
    { const o = new THREE.Group(), c = M.red();
      const fl = rrect(44, 46, 4, 0, 4); fl.holes.push(rrect(34, 36, 3, 0, 4)); FL.forEach(([a,b])=>fl.holes.push(circle(a,b,.65)));
      const f = mesh(extX(fl, 2, .1), c); f.position.x = -2; o.add(f);
      const bd = rrect(38, 40, 4, 0, 4); bd.holes.push(rrect(34, 36, 3, 0, 4));
      const b = mesh(extX(bd, 14, .1), c); o.add(b);
      const rw = rrect(38, 40, 4, 0, 4); rw.holes.push(circle(0,0,5.0)); rw.holes.push(circle(0,YU,4.5));
      const r = mesh(extX(rw, 2, .1), c); r.position.x = 14; o.add(r);
      o.add(annX(7, 5.0, 2, c, 16)); o.add(cylX(5.6, 2, c, 17, YU, 0));
      o.add(cylZ(2.2, 3, c, 11.5, 2, 18)); o.add(cylZ(1.8, 2.6, c, 9, RAILY, 18));
      o.add(box(13, .6, 10, c, 6, 23.7, 0));
      [-14, 14].forEach(z=>o.add(box(14, 2, 2.4, c, 7, -15.6, z)));
      [[17, -1],[17, 10]].forEach(([y,s])=>{});
      A("41", o, [0,0,0], [0,0,0]); }
    { const g = rrect(44, 46, 4, 0, 4); g.holes.push(rrect(34, 36, 3, 0, 4)); FL.forEach(([a,b])=>g.holes.push(circle(a,b,.65)));
      const m = mesh(extX(g, .15), M.gasket()); m.position.x = -2.2; A("35", wrap(m), [0,0,0], [-135,0,0]); }
    FL.forEach(([a,b])=>A("7", bolt(V(-1,0,0), .6, 3.5, M.zinc(), 1.0), [0, b, -a], [46, b, -a]));
    [[6,16],[6,-16]].forEach(([y,z])=>A("15", cylX(.5, 2.5, M.steel()), [17.2,y,z], [26,y,z]));
    /* tampa traseira, vedador, trilho */
    { const s = disc(7.5, 3.02); [0,1,2,3].forEach(k=>{ const a = Math.PI/4+k*Math.PI/2; s.holes.push(circle(Math.cos(a)*6.1, Math.sin(a)*6.1, .45)); });
      const m = mesh(extX(s, .6, .05), M.sheet()); A("16", wrap(m), [18,0,0], [34,0,0]);
      [0,1,2,3].forEach(k=>{ const a = Math.PI/4+k*Math.PI/2, y = Math.sin(a)*6.1, z = -Math.cos(a)*6.1;
        A("9", bolt(V(-1,0,0), .4, 1.6, M.zinc(), .7), [18.6, y, z], [39, y, z]); }); }
    { const o = new THREE.Group(); o.add(ring(3.0, 1.76, 1.95, M.rubber())); o.add(ring(2.95, 2.6, 1.6, M.steel())); A("17", o, [18.6,0,0], [28,0,0]); }
    A("45", ring(1.95, 1.76, 1.4, M.zinc()), [20.3,0,0], [23,0,0]);
    /* chapa superior, bujões, visores */
    { const s = rrect(12, 9, 1); const H = [[-5,3.5],[5,3.5],[-5,-3.5],[5,-3.5]]; H.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const m = mesh(extY(s, .5, .04), M.sheet()); A("44", wrap(m), [6,24,0], [6,36,0]);
      H.forEach(([a,b])=>A("9", bolt(V(0,-1,0), .4, 1.6, M.zinc(), .7), [6+a, 24.5, -b], [6+a, 41, -b])); }
    A("9", bolt(V(0,0,-1), .4, 1.6, M.zinc(), .7), [11.5+3.4,2,19.9], [11.5+3.4,2,50]);
    { const o = new THREE.Group(); const h = hexY(1.6, 1.2, M.zinc()); h.position.y = .6; o.add(h); o.add(cylY(1.1, 1.2, M.zinc(), 0, -.6, 0)); A("4", o, [1,24,-10], [1,34,-10]); }
    [[-8,11],[-8,-11]].forEach(([y,z])=>{ const o = new THREE.Group(); o.add(annX(1.9, 1.3, .5, M.zinc(), 0)); o.add(cylX(1.3, .3, M.glass(), .15)); o.add(cylX(.6, .32, M.red(), .2));
      A("36", o, [16,y,z], [23,y,z]); });
    [[18,12],[18,-12],[-11,14],[-11,-14]].forEach(([y,z])=>{ const o = new THREE.Group(); o.add(cylX(.75, .4, M.plastic(), .2)); o.add(cylX(.6, .8, M.plastic(), -.4));
      A("42", o, [16,y,z], [22,y,z]); });
  }});
