/* Sistema de Escape e Turbocompressor — 6075 P1 (6075G02-1) */
REG({ id:"f7385e4f-0523-4410-a457-78c03e1fca3d", modelo:"P1",
  onde:"Lado esquerdo do motor: coletor de escape preso no cabeçote e turbocompressor montado na saída do coletor, com os tubos de óleo descendo para o bloco.",
  cam:[-.7,.5,1.2],
  fonte:"Desenho 6075G02-1 do catálogo P1 (turbo 75 cv, motor 96 x 132). Torques: Manual de Serviço Linha 6000, p. 79 (pino do coletor de escape 13 ± 2 Nm; porcas do coletor de escape 25 ± 3 Nm) e p. 82 (braçadeira do tubo de escape do turbo 25 ± 3 Nm). Formas do turbo e do coletor tiradas do desenho; sem medidas de fábrica. Lado do motor estimado; conferir.",
  numDesenho:{"A2":"2","A4":"3","A11":"4","A10":"7","A5":"8","A20":"9","A12":"10","A6":"11","A7":"13","A18":"14","A9":"15","A19":"16","A17":"17","A14":"18","A16":"19","A15":"20"},
  steps:[
    {t:"Juntas e prisioneiros", d:"Prisioneiros (A9) no cabeçote: <em>13 ± 2 Nm</em>. Juntas novas do coletor (A14).", refs:["A9","A14"]},
    {t:"Coletor de escape", d:"Coletor (A15) com parafusos (A16) e porcas Cleveloc (A5): <em>25 ± 3 Nm</em>. Junta do tubo EGR (A19) na saída de cima.", refs:["A15","A16","A5","A19"]},
    {t:"Turbocompressor", d:"Junta do flange (A17) e turbo (A20) com porcas (A5) e parafusos (A1).", refs:["A17","A20","A1"]},
    {t:"Retorno de óleo", d:"Junta de dreno (A10) embaixo do turbo, tubo de dreno (A11) com parafusos (A8) e arruela de trava (A3), extremidade do tubo (A2) com junta (A4) no bloco.", refs:["A10","A11","A8","A3","A2","A4"]},
    {t:"Alimentação de óleo", d:"Tubo de alimentação (A18) com parafusos banjo (A6, A7) e arruelas de selagem novas (A12, A13). Encha o turbo de óleo antes da primeira partida.", refs:["A18","A6","A7","A12","A13"]}],
  build(P){
    const cast = M.cast(), steel = M.steel(), zinc = M.zinc(), dk = M.color(0x5d5f5c,.5,.6);
    const XS = [-16.5,-5.5,5.5,16.5];
    /* coletor de escape */
    { const o = new THREE.Group();
      const log = rbox(44, 6.5, 6.5, 2.5, dk); log.position.set(2, 0, 7); o.add(log);
      XS.forEach(x=>{ const r = rbox(5.5, 5, 6, 2, dk); r.position.set(x, 0, 3); o.add(r);
        const f = mesh(extZ(rrect(8, 6.5, 1.5), 1.2), dk); f.position.set(x, 0, 0); o.add(f); });
      const fo = mesh(extZ(rrect(9, 9, 1.5), 1.2), dk); fo.position.set(-14, 0, 9.8); o.add(fo);
      o.add(cylZ(3, 2, dk, -14, 0, 10)); o.add(cylY(1.5, 3, dk, 6, 4, 7));
      const ft = mesh(extY(poly([[-3,-2.6],[3,-2.6],[0,2.6]]), .8), dk); ft.position.set(6, 5.2, -7); o.add(ft);
      P("A15", o, [0,0,0], [0,0,14]); }
    XS.forEach(x=>{ const s = rrect(8, 6.5, 1.5); s.holes.push(rrect(4, 3, 1));
      P("A14", mesh(extZ(s, .15), M.shell()), [x,0,-.2], [0,0,6]);
      [-2.8, 2.8].forEach(dx=>{ P("A9", cylZ(.4, 5, steel), [x+dx,0,.5], [0,0,8]);
        P("A5", nut(V(0,0,1), .4, .8, zinc), [x+dx,0,1.6], [0,0,22]); }); });
    [-1, 2].forEach(i=>P("A16", bolt(V(0,0,-1), .4, 6, zinc, .75), [XS[i+1]+0,3.6,2], [0,8,24]));
    P("A19", mesh(extY((()=>{ const s = poly([[-3,-2.6],[3,-2.6],[0,2.6]]); s.holes.push(circle(0,0,1.2)); return s; })(), .15), M.shell()), [6,6.1,7], [0,8,0]);
    /* turbo */
    const TX = -14, TY = 3, TZ = 14;
    { const o = new THREE.Group(), ti = M.color(0x6e6a64,.6,.55), co = M.alu();
      const tb = mesh(new THREE.TorusGeometry(4.4, 2.6, 12, 32, Math.PI*1.7), ti); tb.rotation.y = Math.PI/2; tb.position.x = 3; o.add(tb);
      o.add(cylX(3.6, 5, ti, 3)); o.add(cylX(2.6, 4, ti, 7)); o.add(annX(4.2, 2.3, 1, ti, 8.5));
      o.add(cylY(2.6, 6, ti, 3, -4, -2.5).translateZ(0));
      o.add(cylX(3, 5, M.steel(), -2));
      const cb = mesh(new THREE.TorusGeometry(4.6, 2.4, 12, 32, Math.PI*1.8), co); cb.rotation.y = Math.PI/2; cb.position.x = -6.5; o.add(cb);
      o.add(cylX(4.3, 4.5, co, -6.5)); o.add(cylX(3, 4, co, -10)); o.add(cylY(1.9, 6, co, -6.5, 6, 3));
      o.add(box(2.5, 1.5, 3, ti, 0, -3.5, 0)); o.add(box(2.5, 1.5, 2.5, ti, 0, 3.5, 0));
      o.add(cylY(.4, 6, steel, 4, 1, 5)); o.add(cylY(1.5, 3, M.color(0xb0a080,.6,.4), 4, 5, 6));
      P("A20", o, [TX,TY,TZ], [0,6,20]); }
    P("A17", mesh(extZ((()=>{ const s = rrect(9, 9, 1.5); s.holes.push(circle(0,0,3)); return s; })(), .15), M.shell()), [TX,0,11.1], [0,0,10]);
    [[-3.5,3.5],[3.5,3.5],[-3.5,-3.5],[3.5,-3.5]].forEach(([dx,dy])=>P("A1", bolt(V(0,0,-1), .4, 3, zinc, .75), [TX+dx,dy,13.6], [0,0,30]));
    /* dreno de óleo */
    P("A10", mesh(extY((()=>{ const s = rrect(3.6, 2.4, .6); s.holes.push(circle(0,0,.8)); return s; })(), .12), M.gasket()), [TX,TY-4.6,TZ], [0,-6,20]);
    [-1.2, 1.2].forEach(dx=>{ P("A8", bolt(V(0,1,0), .3, 2, zinc, .55), [TX+dx,TY-5.6,TZ], [0,-12,20]);
      P("A3", torus(.4, .09, zinc), [TX+dx,TY-5.4,TZ], [0,-9,20]); });
    P("A11", tube([[TX,TY-4.8,TZ],[TX,-6,TZ],[TX+2,-14,TZ-2],[TX+3,-22,TZ-6],[TX+3,-26,TZ-8]], .9, steel, 40), [0,0,0], [0,-14,22]);
    P("A2", tube([[TX+3,-26,TZ-8],[TX+3,-30,TZ-9],[TX+3,-33,TZ-12],[TX+3,-33,6]], .9, steel, 30), [0,0,0], [0,-22,18]);
    P("A4", mesh(extZ((()=>{ const s = rrect(4, 3, .6); s.holes.push(circle(0,0,.9)); return s; })(), .12), M.gasket()), [TX+3,-33,4.8], [0,-24,8]);
    /* alimentação de óleo */
    P("A18", tube([[TX+4,TY+6.5,TZ+6],[TX+4,TY+10,TZ+6],[TX+8,TY+12,TZ+3],[TX+12,6,TZ-2],[TX+14,-8,TZ-4],[TX+16,-20,TZ-6],[TX+18,-24,8]], .4, steel, 60), [0,0,0], [0,26,24]);
    P("A6", wrap(hexY(1.1, 1, zinc), cylY(.6, 2.4, zinc, 0, -1, 0)), [TX+4,TY+11.2,TZ+6], [0,36,24]);
    P("A12", torus(.75, .15, M.copper()), [TX+4,TY+10.5,TZ+6], [0,32,24]);
    P("A7", wrap(hexZ(1, 1, zinc), cylZ(.5, 2.4, zinc, 0, 0, -1)), [TX+18,-24,6.6], [0,-4,16]);
    P("A13", torus(.65, .14, M.copper(), "z"), [TX+18,-24,7.4], [0,-4,13]);
  }});
