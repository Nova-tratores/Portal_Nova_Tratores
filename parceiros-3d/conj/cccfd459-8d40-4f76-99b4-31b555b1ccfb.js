/* Tubo de Sucção — 6075 P1 */
REG({ id:"cccfd459-8d40-4f76-99b4-31b555b1ccfb", modelo:"P1",
  onde:"Lado direito do trator: a bomba tandem fica no motor; o tubo de sucção desce até o filtro de sucção preso na lateral da carcaça e segue por baixo até o elemento (tela) dentro da transmissão.",
  cam:[.2,.5,-1.2],
  fonte:"Desenho do catálogo P1. Manual de Serviço Linha 6000: bomba tandem e vazão (p. 299), anéis O 53,57x3,53, 50,39x3,53 e 40,87x3,53 (p. 301), remoção e instalação da bomba sempre com anéis O novos (p. 345), filtro de sucção obstruído causa cavitação e ruído (p. 344 e 355). A tabela de torques (p. 302 e 313) lista o parafuso flangeado M8x1,25x65,7 do filtro e o prisioneiro M8x1,25x46 da bomba, mas os números não vieram no texto. Traçado dos tubos estimado; sem fotos úteis na web.",
  numDesenho:{"A18":"1","A25":"24","A3":"3","A19":"5","A26":"26","A24":"27","A22":"25","A21":"23","A20":"22","A17":"19","A27":"30","A10":"20","A5":"9","A13":"17","A16":"15","A23":"29"},
  alias:{"A27":["A17","A9"], "A6":["A16","A13"]},
  steps:[
    {t:"Tela na transmissão", d:"Anéis O (A14, A8) no elemento do filtro (15); empurre-o no furo da carcaça. Tampa da extremidade (17) com anel O (A7) e parafusos (A15). Tela e tampa formam o conjunto filtro de sucção (A6).", refs:["A14","A8","A16","A13","A7","A15","A6"]},
    {t:"Tubo de baixo", d:"Tubo do filtro de sucção (A4) com anel O na flange, parafuso (A11) e abraçadeira do tubo (29).", refs:["A4","A11","A23"]},
    {t:"Filtro", d:"Suporte do filtro (22) com os parafusos (A11, 23). Cabeçote (19) com o copo e elemento (A9) e o anel O (20) — o conjunto cabeçote + filtro é a peça 30.", refs:["A20","A21","A17","A9","A10","A27"]},
    {t:"Mangueiras", d:"Tubo para a mangueira (A12) e mangueira de sucção (9) com braçadeiras (A1, A2). Anel O da flange (A30).", refs:["A12","A5","A1","A2","A30"]},
    {t:"Bomba", d:"Junta da tampa da bomba (24), anéis O novos no flange (p. 345) e bomba tandem (1) nos prisioneiros (25) com arruela de trava (27) e porca flangeada (26); parafusos (A28, A29).", refs:["A25","A18","A22","A24","A26","A28","A29"]},
    {t:"Tubo de sucção", d:"Tubo de sucção de 41 mm (5) com a mangueira de redução (3) e braçadeiras.", refs:["A19","A3","A2"]}],
  build(P){
    const st = () => M.steel(), zinc = () => M.zinc(), hose = () => M.hose();
    const clamp = (r) => wrap(torus(r, .18, zinc(), "x"), box(.8, .8, 1.2, zinc(), 0, r+.3, 0));
    /* bomba tandem (1) */
    const PX = -72, PY = 32, PZ = -6;
    { const o = new THREE.Group(), m = M.alu();
      o.add(rbox(10, 11, 11, 1.5, m)); const b = rbox(7, 10, 10, 1.5, m); b.position.x = 8.5; o.add(b);
      const f = rbox(1.6, 14, 14, 1, m); f.position.x = -5.6; o.add(f); o.add(cylX(2.2, 3, st(), -7.8));
      o.add(cylZ(2.6, 3, m, 0, -1, 6.5)); o.add(cylY(1.4, 3, m, 3, 6.6, 0)); o.add(cylY(1.1, 3, m, 9, 6, 0));
      const inlet = cylX(2.4, 4, m, 13.5, -1, 0); o.add(inlet);
      P("A18", o, [PX,PY,PZ], [-16,0,0]); }
    P("A25", wrap(mesh(extX((()=>{ const s = rrect(13, 13, 1.5); s.holes.push(circle(0,0,3)); return s; })(), .15), M.gasket())), [PX-6.6,PY,PZ], [-24,0,0]);
    [[-5,-5],[5,5]].forEach(([y,z])=>{
      P("A22", cylX(.4, 4.6, zinc(), -.3), [PX-7,PY+y,PZ+z], [-30,0,0]);
      P("A24", torus(.55, .12, M.dark(), "x"), [PX-4.6,PY+y,PZ+z], [-6,0,0]);
      P("A26", rot(nut(V(1,0,0), .4, .7, zinc()), 0,0,0), [PX-4.1,PY+y,PZ+z], [-2,0,0]); });
    P("A28", bolt(V(-1,0,0), .4, 3.5, zinc(), .65), [PX-4.2,PY+5,PZ-5], [-4,6,0]);
    P("A29", bolt(V(0,-1,0), .3, 4, zinc(), .5), [PX+8.5,PY+6.2,PZ+3], [0,8,0]);
    /* mangueira de redução (3) e braçadeiras */
    P("A3", tube([[0,0,0],[3,-.3,0],[6,-1.5,0]], 2.8, hose()), [PX+15.5,PY-1,PZ], [12,0,0]);
    P("A2", clamp(3.0), [PX+16.5,PY-1,PZ], [12,6,0]);
    P("A2", clamp(3.0), [PX+20.5,PY-2.5,PZ], [16,6,0]);
    /* tubo de sucção 41 mm (5) */
    P("A19", tube([[PX+19,PY-2.4,PZ],[PX+40,PY-10,PZ+2],[-20,18,3],[-4,12,0],[0,10,0]], 2.05, st(), 80), [0,0,0], [6,10,0]);
    /* suporte do filtro (22), parafusos */
    { const o = new THREE.Group(), m = M.dark(); const s = poly([[-8,0],[8,0],[8,6],[2,10],[-8,10]]);
      [[-6,2],[6,2],[-6,8]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const g = mesh(extZ(s, .5, .05), m); o.add(g); o.add(box(16, .5, 7, m, 0, .25, -3.3));
      P("A20", o, [-2,8.5,-12], [0,6,-10]); }
    [[-8,10.5],[4,10.5]].forEach(([x,y])=>P("A11", bolt(V(0,0,1), .4, 2.5, zinc(), .7), [x,y,-12.6], [0,6,-16]));
    P("A15", bolt(V(0,0,1), .4, 1.6, zinc(), .7), [-8,16.5,-12.6], [0,6,-16]);
    [[-3,-4],[3,-4]].forEach(([x,z])=>P("A21", bolt(V(0,-1,0), .4, 6.6, zinc(), .7), [x,9.5,z-4], [0,18,0]));
    /* cabeçote (19), copo com elemento (18), anel O (20) */
    { const o = new THREE.Group(), m = M.alu();
      o.add(rbox(12, 5, 12, 1.2, m)); o.add(cylY(2.6, 3, m, 0, 3.5, 0)); o.add(cylX(2.4, 4, m, 7, 0, 0));
      P("A17", o, [0,6,0], [0,8,0]); }
    P("A10", torus(5.3, .2, M.rubber()), [0,3.4,0], [0,-4,0]);
    { const o = new THREE.Group(); o.add(cylY(5.6, 17, M.color(0x2c4f8a,.3,.5), 0, -8.5, 0)); o.add(cylY(5.2, .4, M.steel(), 0, -.2, 0));
      P("A9", o, [0,3.3,0], [0,-14,0]); }
    P("A30", torus(1.8, .18, M.rubber(), "x"), [9.1,6,0], [8,8,0]);
    /* mangueira (9) e tubo (A12) para baixo */
    P("A5", tube([[0,0,0],[5,-2,0],[7,-10,1],[7,-22,2]], 2.5, hose(), 60), [9.2,6,0], [10,0,0]);
    P("A1", clamp(2.7), [10.5,6,0], [12,4,0]);
    P("A12", tube([[0,0,0],[0,-6,0],[2,-10,0]], 2.05, st()), [16.2,-17,2], [14,-6,0]);
    P("A1", clamp(2.7), [16.2,-14.5,2], [16,0,0]);
    /* tubo do filtro de sucção (A4) e abraçadeira (29) */
    P("A4", tube([[0,0,0],[4,-6,-1],[16,-12,-2],[40,-13,-2],[50,-13,-2]], 2.05, st(), 70), [18.3,-27,2], [14,-14,0]);
    { const o = new THREE.Group(), m = M.dark(); const s = poly([[-1,0],[1,0],[1,18],[-1,18]]); o.add(mesh(extZ(s, .5), m)); o.add(torus(2.3, .3, m, "x")); o.children[1].position.y = 0;
      P("A23", o, [38,-38.3,0], [0,-10,-6]); }
    /* lado da transmissão: flange, anéis O, tela, tampa */
    const TX = 68.3, TY = -40;
    { const s = rrect(8, 8, 2); s.holes.push(circle(0,0,2.1)); [[-2.9,-2.9],[2.9,2.9]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("A4", wrap(mesh(extX(s, 1, .1), st())), [TX,TY,0], [14,-14,0]); }
    [[-2.9,-2.9],[2.9,2.9]].forEach(([a,b])=>P("A11", bolt(V(1,0,0), .4, 2.5, zinc(), .7), [TX-.4,TY+b,-a], [8,-14,0]));
    P("A14", torus(2.2, .18, M.rubber(), "x"), [TX+1.3,TY,0], [20,-14,0]);
    P("A8", torus(2.7, .18, M.rubber(), "x"), [TX+1.7,TY,0], [24,-14,0]);
    { const o = new THREE.Group(); o.add(cylX(2.6, 26, M.color(0x9a9da0,.6,.4), 13)); o.add(annX(2.9, 0, .6, st(), 0)); o.add(annX(2.9, 0, .6, st(), 25.4));
      for(let i=0;i<10;i++){ const r = torus(2.62, .05, M.dark(), "x"); r.position.x = 2 + i*2.4; o.add(r); }
      P("A16", o, [TX+2,TY,0], [34,-14,0]); }
    P("A14", torus(2.2, .18, M.rubber(), "x"), [TX+28.5,TY,0], [44,-14,0]);
    P("A7", torus(2.9, .18, M.rubber(), "x"), [TX+29.2,TY,0], [48,-14,0]);
    { const s = rrect(9, 9, 2); [[-3.2,-3.2],[3.2,3.2]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const o = wrap(mesh(extX(s, 1, .1), M.cast())); o.add(cylX(2.4, 1.2, M.cast(), -.3));
      P("A13", o, [TX+29.6,TY,0], [54,-14,0]); }
    [[-3.2,-3.2],[3.2,3.2]].forEach(([a,b])=>P("A15", bolt(V(-1,0,0), .4, 1.6, zinc(), .7), [TX+31.5,TY+b,-a], [60,-14,0]));
  }});
