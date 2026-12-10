/* frente e reverso */
REG({ id:"ad37b141-aa8e-49e4-a15f-8a90b0ee9811",
  onde:"Junto à coluna de direção, do lado esquerdo: a alavanca (22) fica abaixo do volante e o eixo vertical desce até a tampa da transmissão, onde o tirante (2) gira o came externo (28) do reversor.",
  cam:[-1,.3,1.15],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte F-R", d:"Fixe o suporte F-R (8) com os parafusos M10x55 (21) em cima e, embaixo, os parafusos M10 (13) com arruelas (7).", refs:["8","21","13","7"]},
    {t:"Cubo vertical", d:"Passe o cubo vertical (26) pelas buchas do suporte e monte o suporte de intertravamento (6) com a porca M10 (29).", refs:["26","6","29"]},
    {t:"Alojamento guia", d:"Alojamento guia (25) sobre o cubo, com 4 parafusos M6 (14) e porcas (3). Graxeiro (19) em cima; batente (4) na lateral, travado pelo contrapino (12).", refs:["25","14","3","19","4","12"]},
    {t:"Trava do intertravamento", d:"Mola (16) e êmbolo (11) no furo lateral do cubo; braço (27) no êmbolo. Parafusos (30) prendem o cubo.", refs:["16","11","27","30"]},
    {t:"Eixo e alavanca", d:"Eixo da alavanca 4x4 (20) no alojamento; alavanca (22) no topo com os parafusos M8 (23). Porca (24) na ponta roscada.", refs:["20","22","23","24"]},
    {t:"Tirante de atuação", d:"Tirante (31) na ponta de baixo do cubo, travado pelo pino cilíndrico (10).", refs:["31","10"]},
    {t:"Ligação à transmissão", d:"Terminal rotular (1) no tirante com porca autotravante (15); contraporca (15) na articulação (2). Came externo (28) no eixo da transmissão com o pino elástico (9); pino (17), arruela (18) e contrapino (5) ligam a articulação ao came.", refs:["1","15","2","28","9","17","18","5"]}],
  build(P){
    const T = THREE, st = M.steel(), zn = M.zinc(), pt = M.black(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    /* 20 eixo tubular */
    { const o = G(cylY(1.1, 42, st, 0, 21, 0), cylY(1.3, .6, st, 0, 27, 0));
      [39.2, 40.8].forEach(y=>o.add(cylX(.3, 2.3, dk, 0, y, 0)));
      const [g,c] = C(o); P("20", g, c, [0,16,0]); }
    /* 22 alavanca: cubo de fixação + haste curvada */
    { const s = rrect(3.6, 3.6, .5); s.holes.push(circle(0,0,1.12));
      const o = G(place(mesh(extY(s, 4.2, .08), M.black()), 0, 38, 0));
      o.add(tube([[0,40,1.6],[0,41.5,3.5],[0,46,6.5],[0,54,11],[0,61.5,15.3]], .75, M.black()));
      o.add(tube([[0,61.5,15.3],[0,63.2,16.3]], .55, st));
      const [g,c] = C(o); P("22", g, c, [0,30,0]); }
    P("24", nut(V(0,.87,.5), .6, 1.0, zn), [0,63.4,16.4], [0,45,0]);
    [39.2, 40.8].forEach(y=>P("23", bolt(V(-1,0,0), .4, 2.8, zn, .75), [1.85,y,0], [7,30,0]));
    /* 25 alojamento guia */
    { const s = rrect(6, 5, .4); s.holes.push(circle(0,0,1.15));
      const o = G(place(mesh(extY(s, 2, .06), M.cast()), 0, -2, 0), box(1.6, 1.6, 1.6, M.cast(), -3.6, -1, 0));
      const [g,c] = C(o); P("25", g, c, [0,7,0]); }
    [[-2.3,1.9],[-2.3,-1.9],[2.3,1.9],[2.3,-1.9]].forEach(([x,z])=>{
      P("14", bolt(V(0,-1,0), .3, 2.6, zn, .5), [x,0,z], [0,12,0]);
      P("3", nut(V(0,1,0), .3, .5, zn), [x,-2.3,z], [0,4,0]); });
    P("19", G(cylY(.25, .5, M.brass(), 0, .25, 0), cylY(.3, .3, M.brass(), 0, .6, 0), sphere(.25, M.brass(), 0, .9, 0)), [-2.3,0,0], [0,15,0]);
    { const o = G(cylX(.3, 4.2, st, -2.1, 0, 0), cylX(.5, .4, st, -1, 0, 0)); const [g,c] = C(o);
      P("4", g, [c[0]-3.4, c[1]-1, c[2]], [-7,7,0]); }
    P("12", rot(cotter(1.9, .24, zn), 0, 0, 0), [-5.1,-.6,0], [-7,10,0]);
    /* 26 cubo vertical: cubo com furo lateral + haste que desce às buchas */
    { const o = G(cylY(2.0, 3.6, st, 0, -4.8, 0), cylY(1.1, 30, st, 0, -20, 0), box(1.2, 1.4, 1.4, st, -2.2, -4.8, 0));
      o.add(cylX(.72, .2, dk, -2.85, -4.8, 0));
      const [g,c] = C(o); P("26", g, c, [0,0,0]); }
    [-4.1, -5.5].forEach(y=>P("30", bolt(V(0,0,-1), .3, 1.8, zn, .5), [0,y,2.05], [0,0,5]));
    /* trava: mola 16, êmbolo 11, braço 27 */
    P("16", rot(spring(.5, .08, 2.4, 7, zn), 0, 0, 90), [-2.9,-4.8,0], [-3,0,0]);
    P("11", G(cylX(.7, 2.0, st, 0, 0, 0), cylX(.45, .9, st, -1.4, 0, 0), cylZ(.18, 1.5, dk, -.3, 0, 0)), [-6.2,-4.8,0], [-6,0,0]);
    { const sh = poly([[0,.6],[2.8,.6],[3.8,-.6],[6.5,-.6],[6.9,-1.2],[6.5,-1.8],[3.4,-1.8],[2.4,-.6],[0,-.6]]); sh.holes.push(circle(5.7,-1.2,.35));
      const m = mesh(extZ(sh, .5, .05), pt); m.position.z = -.25; m.rotation.y = Math.PI;
      P("27", G(m), [-7.6,-4.8,0], [-10,0,0]); }
    /* 6 suporte de intertravamento (cantoneira) */
    { const s = rrect(5.5, 4.4, .4); s.holes.push(circle(1.2,0,1.25));
      const o = G(place(mesh(extY(s, .4), M.paint()), -2.8, -8.6, 0), box(.4, 3.4, 4.4, M.paint(), -5.35, -10, 0));
      o.add(cylX(.5, .6, dk, -5.35, -10.3, 0));
      const [g,c] = C(o); P("6", g, c, [-5,-1,0]); }
    P("29", nut(V(1,0,0), .5, .8, zn), [-4.75,-10.3,0], [-1,-1,7]);
    /* 8 suporte F-R */
    { const m = M.paint(), o = new T.Group();
      o.add(box(1.4, 21, 3.2, m, -3.3, -21.5, 0));                 // longarina
      [-13, -31].forEach(y=>{ o.add(annY(2.0, 1.15, 2, m, 0, y-1, 0)); o.add(box(2.0, 2, 1.2, m, -2.2, y, 0)); });
      o.add(tube([[-3.6,-12],[-6,-10.8],[-9,-10]], .7, m));       // braço superior
      { const s = rrect(5, 2.8, .5, 0, 0); s.holes.push(circle(-1.5,0,.55)); s.holes.push(circle(1.5,0,.55));
        o.add(place(mesh(extZ(s, .8, .05), m), -12, -9.8, -1.6)); }
      { const s = rrect(5, 6.6, .6, 0, 0); s.holes.push(circle(-1,1.5,.55)); s.holes.push(circle(-1,-1.5,.55)); s.holes.push(rrect(2.2, .8, .4, 1.2, 0));
        o.add(place(mesh(extZ(s, .7, .04), m), -6.2, -27, -2.3)); }
      const [g,c] = C(o); P("8", g, c, [-10,0,0]); }
    [-13.5, -10.5].forEach(x=>P("21", bolt(V(0,0,1), .5, 5.5, zn, .85), [x,-9.8,-1.6], [-10,0,-9]));
    [-25.5, -28.5].forEach(y=>{
      P("7", washer(V(0,0,-1), 1.2, .5, .5, zn), [-7.2,y,-2.3], [-10,0,-5]);
      P("13", bolt(V(0,0,1), .5, 2.55, zn, .85), [-7.2,y,-2.8], [-10,0,-8]); });
    /* 31 tirante de atuação */
    { const m = M.paint(), o = new T.Group();
      o.add(cylY(1.8, 3, m, 0, -35.5, 0));
      o.add(tube([[1.4,-35.5,0],[3.2,-36.6,0],[4.6,-38.4,0],[5.6,-38.9,0]], .55, m));
      o.add(annY(1.2, .5, .8, m, 6, -39.4, 0));
      const [g,c] = C(o); P("31", g, c, [0,-8,0]); }
    P("10", cylX(.4, 3.8, zn), [0,-35.5,0], [-6,-8,0]);
    /* 1 terminal rotular */
    { const o = G(sphere(1.1, st, 6, -41, 0), cylY(.5, 3, st, 6, -38.9, 0), cylX(.85, 2.4, st, 7.4, -41, 0), hexY(.9, .5, st));
      o.children[3].position.set(6,-40,0);
      const [g,c] = C(o); P("1", g, c, [0,-16,0]); }
    P("15", nut(V(0,1,0), .5, .9, M.color(0xcfd4cf,.7,.35)), [6,-38.1,0], [0,-4,0]);
    P("15", nut(V(1,0,0), .5, .7, zn), [9.0,-41,0], [3,-16,0]);
    /* 2 articulação */
    { const o = G(cylX(.5, 12.5, st, 15.4, -41, 0), box(2, 1.8, 1.8, st, 22.4, -41, 0), cylZ(.9, 1.8, st, 23.2, -41, 0));
      o.add(cylZ(.4, 1.9, dk, 23.2, -41, 0));
      const [g,c] = C(o); P("2", g, c, [8,-16,0]); }
    /* 28 came externo */
    { const m = M.cast(), o = new T.Group();
      o.add(annZ(1.2, .42, .8, m, 23.2, -41, -1.75));
      o.add(box(1.6, 5, .8, m, 23.2, -43.6, -1.35));
      o.add(annZ(1.8, 1.0, 4, m, 23.2, -47, -4.5));
      const [g,c] = C(o); P("28", g, c, [8,-24,-4]); }
    P("9", cylY(.4, 3.5, zn), [23.2,-47,-2.5], [8,-31,-4]);
    P("17", G(cylZ(.4, 4.2, st, 0, 0, -2.1), cylZ(.6, .4, st, 0, 0, .2)), [23.2,-41,1.0], [8,-16,7]);
    P("18", washer(V(0,0,1), .87, .44, .13, zn), [23.2,-41,-2.05], [8,-24,-9]);
    P("5", cotter(1.9, .24, zn), [23.2,-40.2,-2.6], [8,-24,-11]);
  }});
