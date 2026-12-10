/* acelerador de mão */
REG({ id:"acb58e07-30c8-4c41-a689-ccd4c8e11781",
  onde:"Lado direito da coluna de direção, abaixo do volante: alavanca girando num pino vertical com arruelas de fricção; o cabo desce pela coluna até a alavanca da bomba injetora (trajeto provável).",
  cam:[-.6,.6,-1.3],
  fonte:"O Manual de Serviço não traz este conjunto (só cita acelerador manual nas especificações, p. 8). Passos pela ordem do desenho do catálogo. As peças seguem o número da bolinha no desenho: a bolinha 10 marca a alavanca e a 8 o suporte do cabo, ao contrário dos nomes da lista.",
  steps:[
    {t:"Suporte na coluna", d:"Suporte de travamento (13) na coluna com dois parafusos M8 x 45 (7).", refs:["13","7"]},
    {t:"Suporte do cabo", d:"Peça (8) no braço do suporte com parafusos M6 (1) e porca (9).", refs:["8","1","9"]},
    {t:"Alavanca", d:"Parafuso especial (15) por baixo com arruela (5); arruela de fricção (14), alavanca (10) e outra arruela de fricção (14).", refs:["15","5","14","10"]},
    {t:"Fricção", d:"Arruela (5), mola do governador (12), arruela (5) e porca autotravante (6). Aperte a porca até a alavanca parar em qualquer posição sem voltar sozinha.", refs:["5","12","6"]},
    {t:"Cabo", d:"Capa do cabo (17) presa no suporte (8) com o parafuso M6 x 30 (11) e porca (9); ponta do arame na alavanca com o pino (16), arruelas (4) e contrapino (3).", refs:["17","11","9","16","4","3"]},
    {t:"Manopla", d:"Porca M12 (2) na ponta da alavanca.", refs:["2"]}],
  build(P){
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), black = M.black(), dark = M.dark();
    const Z0 = -8;
    /* ===== suporte de travamento (13) e parafusos (7) ===== */
    { const o = new THREE.Group();
      const s = rrect(7, 6, 1); s.holes.push(circle(0, 0, .35));
      const t = mesh(extY(s, .5), dark); t.position.y = -.5; o.add(t);
      const f = rrect(8, 7, .8, -1, 3); f.holes.push(circle(-3, 4.4, .45)); f.holes.push(circle(1, 4.4, .45));
      const fm = mesh(extZ(f, .5), dark); fm.position.z = 2.5; o.add(fm);
      o.add(box(10, .5, 2, dark, -8, -.25, 1.6));
      P("13", o, [0, 0, Z0], [0, -6, 0]);
      [-3, 1].forEach(x=>P("7", bolt(V(0,0,1), .4, 4.5, zinc, .75), [x, 4.4, Z0+2.3], [0, 0, -8])); }
    /* ===== suporte do cabo (8), parafusos M6 (1), porcas (9) ===== */
    { const o = new THREE.Group();
      const b = rrect(5, 3, .4); b.holes.push(circle(-1.4, 0, .33)); b.holes.push(circle(1.4, 0, .33));
      o.add(mesh(extY(b, .4), dark));
      const u = rrect(3.4, 3.4, .4, 0, 1.3); u.holes.push(circle(0, 1.35, .5));
      const um = mesh(extX(u, .4), dark); um.position.x = -1.7; o.add(um);
      P("8", o, [-10.5, -.9, Z0+1.6], [-6, -4, 0]);
      [-1.4, 1.4].forEach(x=>P("1", bolt(V(0,-1,0), .3, 1.6, zinc, .55), [-10.5+x, .1, Z0+1.6], [-6, 4, 0])); }
    P("9", nut(V(0,1,0), .3, .5, zinc), [-9.1, -1.25, Z0+1.6], [-6, -8, 0]);
    P("11", bolt(V(0,0,1), .3, 3, zinc, .55), [-12, 1.9, Z0-.6], [-6, -4, -6]);
    P("9", nut(V(0,0,1), .3, .5, zinc), [-12, 1.9, Z0+2.6], [-6, -4, 6]);
    /* ===== alavanca (10) ===== */
    { const o = new THREE.Group();
      const s = new THREE.Shape(); s.absarc(0, 0, 1.6, Math.PI/2, -Math.PI/2, true); s.lineTo(-5, -.8); s.absarc(-5, 0, .8, -Math.PI/2, Math.PI/2, true); s.lineTo(0, 1.6);
      s.holes.push(circle(0, 0, .35)); s.holes.push(circle(-5, 0, .3));
      const m = mesh(extY(s, .5, .05), red); o.add(m);
      o.add(box(1.4, 3, .5, red, .9, 1.5, -1.3));
      o.add(tube([[.9,2.8,-1.3],[.9,9,-1.3],[.9,11,-2.6],[.9,11.6,-6],[.9,11.6,-19]], .55, red, 60));
      o.add(cylZ(.6, 1.6, steel, .9, 11.6, -19.6));
      P("10", o, [0, .6, Z0], [0, 6, -4]); }
    P("2", nut(V(0,0,-1), .6, 1, zinc), [.9, 12.2, Z0-20.6], [0, 6, -10]);
    /* parafuso (15), arruelas de fricção (14), arruelas (5), mola (12), porca (6) */
    P("15", bolt(V(0,1,0), .32, 5.6, zinc, .6), [0, -1.4, Z0], [0, -10, 0]);
    P("5", annY(1.1, .36, .16, zinc), [0, -.7, Z0], [0, -8, 0]);
    P("14", annY(1.3, .36, .1, M.color(0x6b5b45, 0, .8)), [0, .5, Z0], [0, 2, 0]);
    P("14", annY(1.3, .36, .1, M.color(0x6b5b45, 0, .8)), [0, 1.15, Z0], [0, 10, 0]);
    P("5", annY(1.1, .36, .16, zinc), [0, 1.3, Z0], [0, 12, 0]);
    P("12", spring(.75, .12, 2.2, 5, steel), [0, 1.5, Z0], [0, 14, 0]);
    P("5", annY(1.1, .36, .16, zinc), [0, 3.75, Z0], [0, 17, 0]);
    P("6", nut(V(0,1,0), .32, .7, zinc), [0, 4.3, Z0], [0, 20, 0]);
    /* ===== pino (16), arruelas (4), contrapino (3) ===== */
    P("16", wrap(cylY(.28, 2.4, steel, 0, -.6, 0), cylY(.5, .3, steel, 0, .6, 0)), [-5, 1.4, Z0], [0, 8, 0]);
    P("4", annY(.62, .32, .15, zinc), [-5, .45, Z0], [0, -4, 0]);
    P("4", annY(.62, .32, .15, zinc), [-5, -.6, Z0], [0, -6, 0]);
    P("3", rot(wrap(cylY(.08, 1.2, steel), torus(.15, .04, steel, "z")), 0, 0, 90), [-5, -1.3, Z0], [0, -8, 0]);
    /* ===== cabo (17) ===== */
    { const o = new THREE.Group();
      o.add(annY(.5, .3, .25, steel, 0, -.12, 0)); o.add(cylX(.2, 4.5, steel, -2.6));
      o.add(cylX(.45, 3.4, zinc, -6.6)); [-6, -8].forEach(x=>{ const h = hexX(.8, .5, zinc); h.position.x = x; o.add(h); });
      o.add(tube([[-8.4,0,0],[-11,-.5,0],[-12.5,-3,0],[-12,-20,.5],[-10,-36,1],[-6,-44,1],[-18,-60,-2],[-30,-75,-6],[-32,-82,-8]], .38, black, 200));
      for(let i=0;i<5;i++){ const s = sphere(.6, M.rubber(), -32.2, -83 - i*.9, -8); s.scale.set(1, .6, 1); o.add(s); }
      o.add(cylY(.2, 3, steel, -32.2, -88.5, -8));
      P("17", o, [-5, .45, Z0], [-8, -10, 0]); }
  }});
