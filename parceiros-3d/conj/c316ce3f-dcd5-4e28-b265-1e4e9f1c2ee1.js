/* levante de 3 pontos */
REG({ id:"c316ce3f-dcd5-4e28-b265-1e4e9f1c2ee1",
  onde:"Traseira do trator: braços inferiores presos nos suportes da carcaça do eixo traseiro, niveladores pendurados nos braços de levante e terceiro ponto no suporte superior do levante.",
  cam:[1.3,.75,1.1],
  fonte:"O Manual de Serviço não traz a montagem do levante de 3 pontos (só cita a ligação Cat-I/Cat-II com estabilizador nas especificações, p. 8). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suportes dos braços", d:"Suporte LD (13) e LE (18) nas laterais da carcaça do eixo traseiro, três parafusos M18 (5) em cada.", refs:["13","18","5"]},
    {t:"Suportes dos estabilizadores", d:"Suporte LD (14) e LE (15) presos por baixo da carcaça do eixo traseiro.", refs:["14","15"]},
    {t:"Braços inferiores", d:"Encaixe os braços inferiores (12) nos pinos dos suportes e trave com os pinos de engate rápido (6).", refs:["12","6"]},
    {t:"Niveladores", d:"Ponta de cima do nivelador (1) no braço de levante com o pino (7) e o pino de engate rápido (6); garfo de baixo no furo do meio do braço inferior.", refs:["1","7","6"]},
    {t:"Estabilizadores", d:"Olhal do estabilizador (16) no suporte com o pino (17) e pino R (10); garfo no braço inferior com o pino (11) e pino R (10). Regule o comprimento para limitar o balanço lateral.", refs:["16","17","11","10"]},
    {t:"Terceiro ponto", d:"Terceiro ponto (9) no suporte superior com o pino CAT 1 (3), travado pelo pino de engate rápido (6).", refs:["9","3","6"]},
    {t:"Gancho de descanso", d:"Gancho (2) preso com parafusos M8 (4) e arruelas de trava (19). Sem implemento, o terceiro ponto fica apoiado nele.", refs:["2","4","19"]}],
  build(P){
    const D2R = Math.PI/180;
    const orient = (o, d) => { const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(1,0,0), d.clone().normalize()); return g; };
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), dark = M.dark(), black = M.black();
    /* olhal com rótula (eixo do furo em Z, centro na origem) */
    const ballEye = (ro, ri, t) => { const o = new THREE.Group(); o.add(annZ(ro, ri, t, red, 0, 0, -t/2));
      o.add(sphere(ri*1.02, steel)); o.add(cylZ(ri*.5, t*1.25, black)); return o; };
    /* rosca: cilindro + hélice ao longo de +X */
    const thread = (r, len) => { const o = new THREE.Group(); o.add(cylX(r, len, steel, len/2));
      const h = spring(r*1.02, r*.12, len, Math.round(len*1.6), steel); h.rotation.z = -Math.PI/2; o.add(h); return o; };
    /* pino de engate rápido (eixo vertical), argola ao lado */
    const linch = () => { const o = new THREE.Group(); o.add(cylY(.32, 4.6, zinc)); o.add(cylY(.6, .5, zinc, 0, 2.4, 0));
      const r = new THREE.Mesh(new THREE.TorusGeometry(2, .17, 8, 32, Math.PI*1.6), zinc); r.position.set(0, .2, 0); r.rotation.z = Math.PI*.7; o.add(r); return o; };
    /* pino R (eixo horizontal ao longo de X local) */
    const rpin = () => { const o = new THREE.Group();
      o.add(tube([[-2.6,0,0],[2.2,0,0],[3,.5,0],[2.6,1.2,0],[1,1.3,0],[-1,1.1,0],[-2.4,.7,0]], .2, zinc, 60)); return o; };

    /* ===== braços inferiores (12), suportes (13 LD, 18 LE), parafusos (5) e pinos (6) ===== */
    const ANG = 8*D2R, cs = Math.cos(ANG), sn = Math.sin(ANG), ZA = 36;
    const arm = (s) => [s*cs, -s*sn];
    [1,-1].forEach(sd => {
      const z = sd*ZA;
      /* braço inferior */
      { const o = new THREE.Group();
        o.add(box(70, 5.6, 2.4, red, 41, 0, 0));
        o.add(annZ(4.4, 1.5, 4, red, 0, 0, -2));
        [[6.2,2.2],[6.2,-2.2]].forEach(([x,y])=>o.add(box(4.4, 1.2, 3.6, red, x, y, 0)));
        const re = ballEye(4.6, 2.6, 4.2); re.position.x = 82; o.add(re);
        [[76.2,2.4],[76.2,-2.4]].forEach(([x,y])=>o.add(box(4.6, 1.2, 3.8, red, x, y, 0)));
        o.add(cylZ(1.4, 4.3, black, 0, 0, 0));
        o.add(annZ(1.8, 1, 2.8, red, 30, 0, -1.4));            /* furo do nivelador */
        o.add(cylY(1.8, 6.4, red, 48, 0, 0)); o.add(cylY(1.05, 6.6, black, 48, 0, 0)); /* furo vertical do estabilizador */
        o.add(hexZ(1.2, 3, zinc)); o.children[o.children.length-1].position.set(60, 0, 0);
        o.rotation.z = -ANG;
        P("12", o, [0, 0, z], [6, -14, sd*14]); }
      /* suporte do braço inferior */
      { const o = new THREE.Group(); const s = rrect(18, 15, 2.2); [[-6,5],[6,5],[-6,-5]].forEach(([a,b])=>s.holes.push(circle(a,b,.95)));
        const pl = mesh(extZ(s, 1.6, .1), red); pl.position.z = sd>0 ? -1.6 : 0; o.add(pl);
        o.add(cylZ(3.2, 2.2, red, 0, 0, -sd*.3));
        o.add(cylZ(1.4, 9, steel, 0, 0, sd*4.5));
        o.add(cylY(.36, 3.2, black, 0, 0, sd*7));
        P(sd>0 ? "18" : "13", o, [0, 0, sd*(ZA-2.2)], [0, 0, -sd*4]);
        [[-6,5],[6,5],[-6,-5]].forEach(([a,b])=>
          P("5", bolt(V(0,0,-sd), .9, 4.6, zinc, 1.45), [a, b, sd*(ZA-2.2)], [0, 0, sd*7])); }
      P("6", linch(), [0, 0, sd*(ZA+5)], [0, 9, sd*28]);
      /* ===== nivelador (1), pino (7) e trava (6) ===== */
      { const T = V(22, 55, z), [bx, by] = arm(30), B = V(bx, by, z), d = B.clone().sub(T), L = d.length();
        const o = new THREE.Group();
        o.add(ballEye(2.8, 1.6, 2.6));
        o.add(box(3, 2.2, 2.2, red, 3.6, 0, 0));
        const th = thread(1.15, 12); th.position.x = 5; o.add(th);
        o.add(cylX(1.25, 2.5, zinc, 6.4));                                   /* contraporca */
        o.add(cylX(1.9, 24, red, 17+12)); o.add(box(14, 1.1, 4.1, black, 30, 0, 0)); /* corpo com janela */
        o.add(cylX(2.1, 3, red, L-13.5));
        [-1,1].forEach(k=>o.add(box(11, 5.2, .9, red, L-5.5, 0, k*2.05)));  /* garfo */
        o.add(cylZ(1, 6.2, steel, L, 0, 0));
        o.add(tube([[L-9,0,2.6],[L-8,-2.5,3.6],[L-3,-3.2,3.6],[L,0,3.2]], .12, zinc, 30));  /* corrente do pino */
        P("1", orient(o, d), [T.x, T.y, T.z], [-4, 10, sd*14]);
        P("7", wrap(cylZ(1.1, 8.5, steel, 0, 0, 0), cylZ(1.8, .8, steel, 0, 0, sd*4.4)), [T.x, T.y, T.z], [0, 18, sd*28]);
        P("6", linch(), [T.x, T.y, z - sd*3.6], [0, 22, sd*10]); }
      /* ===== suporte do estabilizador (14 LD, 15 LE), pino (17), pino R (10) ===== */
      const SB = V(-2, 0, sd*50);
      { const o = new THREE.Group(); const s = rrect(19, 13, 1.5); [[-6.5,4],[6.5,4],[-6.5,-4],[6.5,-4]].forEach(([a,b])=>s.holes.push(circle(a,b,.9)));
        const pl = mesh(extY(s, 1.2, .08), red); pl.position.y = 12; o.add(pl);
        [[-2,-1.5],[2.5,1.5]].forEach(([a,b])=>o.add(box(3.4, .1, .7, black, a, 13.25, b)));
        [-1,1].forEach(k=>{ const e = poly([[-6,12],[6,12],[4.5,4],[3,-.5],[-3,-.5],[-4.5,4]]); e.holes.push(circle(0, 2, 1.05));
          const m = mesh(extZ(e, 1.2), red); m.position.z = k*2.6 - .6; o.add(m); });
        P(sd>0 ? "15" : "14", o, [SB.x, SB.y, SB.z], [0, 12, sd*6]); }
      P("17", wrap(cylZ(1, 8, steel, 0, 0, 0), box(2.6, 2.6, .5, steel, 0, 0, sd*4.2), cylY(.3, 2.4, black, 0, 0, -sd*3.2)), [SB.x, 2, SB.z], [-10, 4, sd*14]);
      P("10", rot(rpin(), 0, 0, 90), [SB.x, 2, SB.z - sd*3.4], [-14, 0, sd*8]);
      /* ===== estabilizador (16), pino (11), pino R (10) ===== */
      { const S = V(SB.x, 2, SB.z), [ex, ey] = arm(48), E = V(ex, ey, z), d = E.clone().sub(S), L = d.length();
        const o = new THREE.Group();
        o.add(ballEye(2.6, 1.5, 2.2));
        o.add(box(3, 2, 2, red, 3.4, 0, 0));
        const th = thread(1.05, 12); th.position.x = 4.6; o.add(th);
        o.add(cylX(1.75, 20, red, 26)); o.add(cylX(2.1, 3, red, 36.5));
        o.add(tube([[22,1.8,0],[22,4.4,0],[29,4.4,0],[29,1.8,0]], .35, steel, 30));  /* alça */
        [-1,1].forEach(k=>o.add(box(12, .9, 5, red, L-5, k*3.4, 0)));             /* garfo horizontal */
        o.add(box(2.4, 7.7, 5, red, L-11, 0, 0));
        P("16", orient(o, d), [S.x, S.y, S.z], [0, -4, sd*28]);
        P("11", wrap(cylY(1, 9, steel, 0, 0, 0), cylY(1.6, .8, steel, 0, 4.7, 0), cylZ(.25, 2.4, black, 0, -3.6, 0)), [E.x, E.y, E.z], [0, 12, sd*28]);
        P("10", rpin(), [E.x, E.y - 3.6, E.z], [0, -14, sd*28]); }
    });

    /* ===== terceiro ponto (9), pino (3), trava (6) ===== */
    { const F = V(0, 46, 0), R = V(66, 50, 0), d = R.clone().sub(F), L = d.length();
      const o = new THREE.Group();
      o.add(ballEye(3.2, 1.9, 4)); o.add(box(3.6, 2.6, 2.6, red, 4, 0, 0));
      const t1 = thread(1.4, 14); t1.position.x = 5.4; o.add(t1);
      o.add(cylX(2.4, 28, red, L/2)); o.add(cylX(2.7, 3, red, L/2-15)); o.add(cylX(2.7, 3, red, L/2+15));
      o.add(tube([[L/2-8,2.4,0],[L/2-8,6.6,0],[L/2+8,6.6,0],[L/2+8,2.4,0]], .45, steel, 40));     /* alça */
      o.add(tube([[L/2-16,2.7,0],[L/2-18,4.6,.4],[L/2-23,4.4,.6]], .3, zinc, 20));             /* trava */
      const t2 = thread(1.4, 14); t2.position.x = L-19.4; o.add(t2);
      o.add(box(3.6, 2.6, 2.6, red, L-4, 0, 0));
      const re = ballEye(3.2, 1.9, 4); re.position.x = L; o.add(re);
      P("9", orient(o, d), [F.x, F.y, F.z], [0, 0, 0]);
      P("3", wrap(cylZ(.95, 10, steel, 0, 0, 0), box(2.8, 2.8, .6, steel, 0, 0, 5.2), cylY(.3, 2.4, black, 0, 0, -3.8)), [F.x, F.y, F.z], [0, 0, 16]);
      P("6", linch(), [F.x, F.y, -4], [0, 8, -14]); }

    /* ===== gancho do terceiro ponto (2), parafusos (4), arruelas (19) ===== */
    { const o = new THREE.Group();
      o.add(box(14, .6, 7, red, -2, 0, 0));
      const s = poly([[5,0],[11,-5],[11,-5.6],[5,-.6]]); const sl = mesh(extZ(s, 7), red); sl.position.z = -3.5; o.add(sl);
      o.add(box(2, 2, 7, red, 11.5, -5, 0));
      o.add(tube([[11.5,-5,2.6],[18,-5,2.6],[22,-9,2.6],[22.6,-17,2.4],[22.6,-20.5,0],[22.6,-17,-2.4],[22,-9,-2.6],[18,-5,-2.6],[11.5,-5,-2.6]], .5, steel, 120));
      P("2", o, [-8, 62, 0], [0, 14, 0]);
      [[-13,1.5],[-5,-1.5]].forEach(([x,zz])=>{
        P("4", bolt(V(0,-1,0), .4, 2, zinc, .75), [x, 62.6, zz], [0, 30, 0]);
        P("19", torus(.55, .13, zinc, "y"), [x, 62.45, zz], [0, 23, 0]); }); }
  }});
