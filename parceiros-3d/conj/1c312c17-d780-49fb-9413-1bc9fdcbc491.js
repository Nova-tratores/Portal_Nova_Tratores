/* subconjunto carcaça traseira e de grupos */
REG({ id:"1c312c17-d780-49fb-9413-1bc9fdcbc491",
  onde:"Parte traseira da transmissão, atrás da caixa de marchas: a carcaça traseira guarda o diferencial e a seção de grupos; dos lados saem os eixos das engrenagens solares e as coroas da redução final, onde encaixam as trombetas do eixo traseiro.",
  cam:[-1.3,.8,1.2],
  fonte:"O Manual de Serviço não traz a montagem deste conjunto. Passos pela ordem do desenho do catálogo. Coroa com anel de vedação no eixo traseiro: Manual de Serviço Linha 6000, p. 258; folga das planetárias com a engrenagem interna (coroa): p. 262.",
  steps:[
    {t:"Carcaça e bujões", d:"Carcaça traseira (9): bujões de dreno magnéticos (28) com vedadores (30), bujão M22 (14), tampões de galeria (32), tampões plásticos (7) e tampa (39).", refs:["9","28","30","14","32","7","39"]},
    {t:"Prisioneiros e guias", d:"Prisioneiros M12 (34) e alojamentos da cupilha (23) na face dianteira, para casar com a caixa de marchas. Porcas flangeadas (31) na montagem.", refs:["34","23","31"]},
    {t:"Trilhos e garfos de grupos", d:"Buchas (20 e 4) nos furos dos trilhos. Eixo seletor alta-baixa (18) com garfo (22) e seção do seletor (3); eixo seletor médio (1) com garfo médio (15) e seção do seletor (10). Esferas (2), molas de detente (36) e pino intertravado (27). Arame de vedação (6) no parafuso do garfo.", refs:["20","4","18","22","3","1","15","10","2","36","27","6"]},
    {t:"Eixo intermediário de grupos", d:"Espaçador (5) e porca de bloqueio (17) na ponta traseira do eixo intermediário; coletor de óleo (37) com o parafuso M12x20 (16) e a cupilha (13).", refs:["5","17","37","16","13"]},
    {t:"Tampa lateral e parafusos de baixo", d:"Tampa do alojamento traseiro lateral (12) com 4 parafusos M8x16 (24). Parafusos M12x35 (19) por baixo.", refs:["12","24","19"]},
    {t:"Tubo de retorno do freio", d:"Tubo de retorno do óleo do freio (11) com parafusos banjo M12x1,5 (29) e arruelas Dowty (40) dos dois lados de cada olhal.", refs:["11","29","40"]},
    {t:"Eixos solares", d:"Eixos das engrenagens solares z=15 (8 e 33), um de cada lado, entrando nas engrenagens do diferencial.", refs:["8","33"]},
    {t:"Coroas", d:"Anéis O (26), parafusos-guia (25) e coroas (35) nas duas laterais, fixas com os parafusos flangeados M12 (21). Folga de cada planetária com a engrenagem interna: <em>0,149 A 0,327</em> (p. 262).", refs:["26","25","35","21"]}],
  build(P){
    const cast = M.color(0x8f989d,.5,.6), st = M.steel(), zinc = M.zinc(), dk = M.dark();
    const AX = [6, -4];                        // eixo das rodas (x, y)
    const oct = (r) => { const pts = []; for(let k=0;k<8;k++){ const a = (k+.5)/8*Math.PI*2; pts.push([Math.cos(a)*r, Math.sin(a)*r]); } return poly(pts); };
    /* ---- carcaça traseira (9) ---- */
    { const o = new THREE.Group();
      o.add(mesh(extZ(rrect(44, 38, 3, 0, 0), 36, .3), cast)); o.children[0].position.z = -18;
      /* flange dianteiro */
      const ff = mesh(extX(rrect(40, 42, 2.5), 2, .1), cast); ff.position.x = -24; o.add(ff);
      for(let k=0;k<14;k++){ const t = k/14*Math.PI*2; const zz = Math.cos(t)*19, yy = Math.sin(t)*20; o.add(cylX(.55, .3, dk, -24.1, Math.max(-19.5,Math.min(19.5,yy)), Math.max(-18.5,Math.min(18.5,zz)))); }
      /* moldura de cima (abertura do levante) */
      [[0, 15],[0, -15]].forEach(([x,z])=>o.add(box(40, 2, 3, cast, x, 20, z)));
      [[-18.5,0],[18.5,0]].forEach(([x,z])=>o.add(box(3, 2, 33, cast, x, 20, z)));
      o.add(box(34, .2, 27, dk, 0, 19.2, 0));
      /* campânulas laterais e flanges octogonais */
      [1,-1].forEach(s=>{ const b = cylZ(13, 6.5, cast, AX[0], AX[1], s*21); o.add(b);
        const f = mesh(extZ(oct(16.5), 1.5, .1), cast); f.position.set(AX[0], AX[1], s>0 ? 24 : -25.5); o.add(f);
        for(let k=0;k<4;k++){ const a = k*Math.PI/2+.4; const r = box(1.2, 6, 6, cast, AX[0]+Math.cos(a)*14, AX[1]+Math.sin(a)*14, s*20.5); r.rotation.z = a; o.add(r); } });
      /* nervuras traseiras e bossa do eixo intermediário */
      o.add(cylX(5, 2, cast, 23, 4, -8)); o.add(box(1.5, 30, 2, cast, 22.5, 0, 8));
      P("9", o, [0,0,0], [0,0,0]); }
    /* ---- coroas (35), anéis O (26), guias (25), parafusos (21) ---- */
    const BOLT_A = [0,1,2,3,4,5].map(k=>k/6*Math.PI*2 + Math.PI/6);
    [1,-1].forEach(s=>{
      const o = new THREE.Group(); const sh = oct(16.5); sh.holes.push(gearShape(12.6, 12.0, 72));
      BOLT_A.forEach(a=>sh.holes.push(circle(Math.cos(a)*14.6, Math.sin(a)*14.6, .65)));
      o.add(mesh(extZ(sh, 4, .1), M.color(0x9aa1a5,.6,.4)));
      const z0 = s>0 ? 25.5 : -29.5;
      P("35", o, [AX[0], AX[1], z0], [0,0,s*16]);
      P("26", torus(13.0, .22, M.rubber(), "z"), [AX[0], AX[1], s*25.6], [0,0,s*10]);
      P("26", torus(13.0, .22, M.rubber(), "z"), [AX[0], AX[1], s*29.4], [0,0,s*22]);
      [Math.PI/2, Math.PI*1.5].forEach(a=>P("25", cylZ(.6, 3.0, st), [AX[0]+Math.cos(a)*14.6, AX[1]+Math.sin(a)*14.6, s*26.0], [0,0,s*12]));
      BOLT_A.forEach(a=>P("21", bolt(V(0,0,-s), .6, 6.0, zinc, 1.0), [AX[0]+Math.cos(a)*14.6, AX[1]+Math.sin(a)*14.6, s*29.5], [0,0,s*30]));
    });
    /* ---- eixos das engrenagens solares (8 esquerdo, 33 direito) ---- */
    const sun = (s) => { const o = new THREE.Group();
      const sp = mesh(extZ(gearShape(2.3, 2.55, 24), 8), st); sp.position.z = s>0 ? 3 : -11; o.add(sp);
      o.add(cylZ(2.3, 22, st, 0, 0, s*22));
      const g = mesh(extZ(gearShape(3.4, 4.1, 15, 0), 6, .05), st); g.position.z = s>0 ? 31 : -37; o.add(g); return o; };
    P("8", sun(1), [AX[0], AX[1], 0], [0,0,46]);
    P("33", sun(-1), [AX[0], AX[1], 0], [0,0,-46]);
    /* ---- trilhos e garfos de grupos ---- */
    const R18 = [-6, 10], R1 = [-12, 6];       // (y, z) dos trilhos
    P("18", wrap(cylX(.75, 40, st, 0), (()=>{ const g = cylX(.78, 1.2, dk, -14); return g; })()), [0, R18[0], R18[1]], [-30,-10,0]);
    P("1", wrap(cylX(.75, 38, st, 0)), [0, R1[0], R1[1]], [-26,-10,0]);
    [[R18,-20.5],[R1,-20.5]].forEach(([r,x])=>P("20", wrap(annX(1.02, .76, 1.5, M.bronze(), -.75)), [x, r[0], r[1]], [-40,-10,0]));
    [[R18,20.5],[R1,20.5]].forEach(([r,x])=>P("4", wrap(annX(1.4, 1.2, 1.76, M.bronze(), -.88)), [x, r[0], r[1]], [16,-10,0]));
    const fork = (span) => { const o = new THREE.Group(), m = M.color(0xb9a96a,.5,.45);
      o.add(cylX(1.4, 4, m)); const s = new THREE.Shape(); s.absarc(0, -span, span+1.2, 0, Math.PI, false); s.absarc(0, -span, span, Math.PI, 0, true);
      const f = mesh(extX(s, 1.0), m); f.position.x = -.5; o.add(f); o.add(box(1.2, 1, 1.4, m, 0, 1.6, 0)); return o; };
    P("22", fork(5), [-6, R18[0], R18[1]], [-30,-22,6]);
    P("15", fork(4), [6, R1[0], R1[1]], [-18,-22,6]);
    P("3", wrap(box(3, 2.8, 2.4, st, 0, 1.6, 0), cylX(1.2, 3, st)), [-14, R18[0], R18[1]], [-34,-14,0]);
    P("10", wrap(box(3, 2.8, 2.4, st, 0, 1.6, 0), cylX(1.2, 3, st)), [-10, R1[0], R1[1]], [-30,-14,0]);
    P("27", cylY(.4, 3.2, st), [-18, (R18[0]+R1[0])/2, 8], [-26,-10,-6]);
    [R18, R1].forEach(r=>{ P("2", sphere(.4, st), [-17, r[0]+1.2, r[1]], [-24,-8,0]); P("36", spring(.38, .08, 2.2, 7, st), [-17, r[0]+1.6, r[1]], [-24,-5,0]); });
    P("6", tube([[-6,R18[0]+2.2,R18[1]-.6],[-4,R18[0]+3,R18[1]-1.5],[-1,R18[0]+2.6,R18[1]-1],[1,R18[0]+3.4,R18[1]-2],[3,R18[0]+3,R18[1]-1.4]], .05, M.wire(0xb0b0b0), 30), [0,0,0], [-30,-24,6]);
    /* ---- eixo intermediário: espaçador (5), porca (17), coletor (37), parafuso (16), cupilha (13) ---- */
    const IC = [24, 4, -8];
    P("5", wrap(annX(3.4, 2.4, .8, st, 0)), IC, [8,0,0]);
    P("17", wrap(hexX(3.6, 1.2, st), annX(2.6, 2.2, 1.3, st, -.05)), [IC[0]+1.4, IC[1], IC[2]], [13,0,0]);
    P("13", cylX(.25, 2, zinc), [IC[0]+1.8, IC[1]+2.6, IC[2]], [16,4,0]);
    { const o = new THREE.Group(), m = M.sheet(); const s = poly([[0,0],[5,0],[5,2],[2,3],[2,8],[0,8]]); s.holes.push(circle(1,6.5,.65));
      const p = mesh(extX(s, .3), m); o.add(p); o.add(box(.3, 1, 5, m, .2, 0, -2.5));
      P("37", o, [IC[0]+1, IC[1]+3, IC[2]-4], [20,6,0]); }
    P("16", bolt(V(-1,0,0), .6, 2.0, zinc, 1.0), [IC[0]+1.3, IC[1]+9.5, IC[2]-5], [26,6,0]);
    /* ---- tampa lateral (12) com parafusos (24) ---- */
    const SC = [-14, -12, -18];
    { const s = rrect(7, 6, 1); [[-2.6,-2],[2.6,-2],[-2.6,2],[2.6,2]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const m = mesh(extZ(s, .5), M.cast()); m.position.z = -.5; P("12", wrap(m), SC, [0,0,-8]); }
    [[-2.6,-2],[2.6,-2],[-2.6,2],[2.6,2]].forEach(([a,b])=>P("24", bolt(V(0,0,1), .4, 1.6, zinc, .7), [SC[0]+a, SC[1]+b, SC[2]-.5], [0,0,-13]));
    /* ---- bujões ---- */
    P("14", wrap(hexZ(1.6, 1.0, zinc), cylZ(1.75, .2, M.copper(), 0, 0, -.6)), [-14, -12, 18.6], [0,0,8]);
    [[-14,0],[12,10],[12,-10]].forEach(([x,z])=>{
      P("28", wrap(hexY(1.25, 1.0, zinc), cylY(.65, 1.4, zinc, 0, .9, 0)), [x, -19.5-.5, z], [0,-10,0]);
      P("30", torus(.9, .15, M.copper()), [x, -19.4, z], [0,-6,0]); });
    [[14,-4],[14,4],[-14,-4],[-14,4]].forEach(([x,z])=>P("19", bolt(V(0,1,0), .6, 3.5, zinc, 1.0), [x, -19.4, z], [0,-16,0]));
    [[-6,8],[6,-8]].forEach(([x,z])=>P("32", cylY(1.2, .2, M.zinc()), [x, 19.3, z], [0,8,0]));
    [[-10,-12],[10,12]].forEach(([x,z])=>P("7", wrap(cylY(1.0, .5, M.black(), 0, .25, 0), cylY(.65, 1, M.black(), 0, -.5, 0)), [x, 21, z], [0,8,0]));
    P("39", wrap(cylX(1.6, .4, M.black(), .2)), [22, -10, 8], [6,0,0]);
    /* ---- frente: prisioneiros (34), porcas (31), alojamentos da cupilha (23) ---- */
    [-10,0,10].forEach(z=>{ P("34", cylX(.6, 5, st, -2.5), [-24, -16, z], [-14,0,0]); P("31", wrap(hexX(1.1, 1.1, zinc), cylX(1.3, .2, zinc, .45)), [-27.5, -16, z], [-24,0,0]); });
    [[17,-16],[-17,16]].forEach(([y,z])=>P("23", wrap(annX(.9, .6, 2, st, -1)), [-24, y, z], [-10,0,0]));
    /* ---- tubo de retorno do freio (11), banjo (29), arruelas (40) ---- */
    const T1 = [-4, 22.4, 12], T2 = [10, 22.4, 15];
    { const o = new THREE.Group(), m = M.steel(); const C = T1;
      o.add(tube([[0,0,0],[2,1.2,.4],[8,1.4,1.8],[T2[0]-C[0]-1,1,3],[T2[0]-C[0],0,T2[2]-C[2]]], .3, m, 40));
      o.add(cylY(.9, 1.2, m)); const e = cylY(.9, 1.2, m, T2[0]-C[0], 0, T2[2]-C[2]); o.add(e);
      P("11", o, C, [0,10,0]); }
    [T1, T2].forEach(t=>{
      P("40", washer(V(0,1,0), 1.0, .62, .2, M.copper()), [t[0], t[1]-.7, t[2]], [0,7,0]);
      P("40", washer(V(0,1,0), 1.0, .62, .2, M.copper()), [t[0], t[1]+.7, t[2]], [0,13,0]);
      P("29", bolt(V(0,-1,0), .6, 2.5, zinc, 1.0), [t[0], t[1]+.8, t[2]], [0,17,0]); });
  }});
