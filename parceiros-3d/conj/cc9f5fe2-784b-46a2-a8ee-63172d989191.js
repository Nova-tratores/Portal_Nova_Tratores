/* Tanque de combustível — 6075 P1 (6065SM18) */
REG({ id:"cc9f5fe2-784b-46a2-a8ee-63172d989191", modelo:"P1",
  onde:"Embaixo do painel e da plataforma do operador, entre o motor e a transmissão: tanque plástico deitado no sentido do comprimento, com o bocal de abastecimento na frente, do lado esquerdo, preso por duas cintas e apoiado em coxins.",
  cam:[-.7,.6,1.1],
  fonte:"Desenho 6065SM18 do catálogo P1 (o tanque traz escrito MSTAR 6075 ECO). Manual de Serviço Linha 6000, p. 155: tanque plástico montado abaixo do painel, bóia elétrica de nível na tampa com sensor tipo reostato, parafuso borboleta de dreno de água no canto inferior esquerdo, filtro adicional; remoção: desligar a bateria (negativo primeiro), tirar o painel da portinhola, soltar as cintas de cima, drenar e soltar os tubos. O manual não dá torques. Volume da ficha técnica (90 L); medidas estimadas por esse volume (cerca de 100 cm de comprimento). Muitas peças do desenho não dá para ligar com certeza ao nome do Portal: a posição das proteções intermediárias (A10, A27), dos coxins e de vários parafusos é suposta. Os dois adesivos do desenho (3 e um sem número) não estão na lista.",
  numDesenho:{"A7":"10","A16":"21","A26":"26"},
  steps:[
    {t:"Desligar a bateria", d:"Solte primeiro o cabo negativo e depois o positivo (p. 155). Para tirar o tanque: remova o painel da portinhola, solte as cintas de cima, drene pelo dreno e solte os tubos com os grampos (p. 155).", refs:[]},
    {t:"Suportes", d:"Proteção dianteira (A1), suporte do degrau do lado esquerdo (A15), conjunto de montagem traseiro (A20) e placa de suporte traseira (A16), com prisioneiros M10 x 30 (A8), porcas flangeadas M10 (A12), parafusos M10 x 20 (A28) e parafusos M6 x 16 (A26).", refs:["A1","A15","A20","A16","A8","A12","A28","A26"]},
    {t:"Coxins", d:"Coxins inferiores dianteiro (A9) e traseiro (A13) e coxim dianteiro (A6) nos suportes.", refs:["A9","A13","A6"]},
    {t:"Tanque", d:"Assente o tanque (A7) nos coxins. O parafuso borboleta do dreno de água (A14) fica no canto inferior esquerdo (p. 155).", refs:["A7","A14"]},
    {t:"Bóia e filtro", d:"Filtro de sucção (A21) e sensor de nível (A23) na tampa de cima, com os parafusos M6 x 10 (A29) e a arruela de borracha (A19). Confira se a bóia ficou na posição certa (p. 155).", refs:["A21","A23","A29","A19"]},
    {t:"Cintas", d:"Coxins (A11) em cima do tanque, cinta dianteira (A4) com o tirante frontal (A18) e tirante traseiro (A5), com os pinos 8 x 86 (A3), arruelas (A24, A2), porcas M8 (A22) e contrapinos (A17).", refs:["A11","A4","A18","A5","A3","A24","A2","A22","A17"]},
    {t:"Proteções", d:"Proteções intermediárias (A10, A27) com os parafusos M6 (A25).", refs:["A10","A27","A25"]},
    {t:"Tampa", d:"Feche com a tampa do tanque (A30); ela tem respiro e junta (p. 155).", refs:["A30"]}],
  loff:{},
  build(P){
    const tankM = M.color(0x1f2123, .05, .7), blk = M.color(0x26282b, .35, .55), zinc = M.zinc(), rub = M.rubber();
    /* tanque plástico */
    { const o = new THREE.Group();
      const f = rbox(36, 40, 38, 5, tankM); f.position.set(-32,0,0); o.add(f);
      const r = rbox(68, 30, 32, 5, tankM); r.position.set(16,-4,-2); o.add(r);
      const sh = rbox(20, 34, 34, 6, tankM); sh.position.set(-10,-2,-1); o.add(sh);
      /* frisos de reforço */
      [-38,-26,4,28,40].forEach(x=>{ const b = rbox(2, x<-20?41:31, x<-20?39:33, 1, tankM); b.position.set(x, x<-20?0:-4, x<-20?0:-2); o.add(b); });
      /* bocal */
      const neck = lathe([[5.2,0],[5.2,8],[5.8,8],[5.8,10],[4.6,10]], tankM); neck.position.set(-38,19,9); neck.rotation.z = .25; o.add(neck);
      /* flange do sensor */
      o.add(cylY(5.5, .8, tankM, 10, 11.2, 0));
      /* dreno */
      o.add(cylX(2, 2, tankM, -50.5, -16, 14));
      const lab = decal(16, 6, (c,w,h)=>{ c.fillStyle="#e8e8e3"; c.font=`bold ${h*.42}px sans-serif`; c.textAlign="center"; c.fillText("MSTAR",w/2,h*.45); c.font=`bold ${h*.3}px sans-serif`; c.fillText("6075 ECO",w/2,h*.85); }, {fallback:0xbfbfbf});
      lab.position.set(36,-2,14.05); o.add(lab);
      P("A7", o, [0,0,0], [0,0,0]); }
    P("A30", wrap(cylY(6.2, 3, M.plastic()), torus(6.2, .4, M.plastic())), [-40.6,30,9], [-55,62,9]);
    { const o = new THREE.Group(); o.add(cylY(3.5, 16, M.color(0x9aa0a4,.3,.6), 0, -8, 0)); o.add(torus(4, .4, M.plastic())); o.children[1].position.y = 0;
      P("A21", o, [-39.5,26,9], [-70,48,9]); }
    /* sensor de nível com bóia */
    { const o = new THREE.Group(); o.add(cylY(5.5, 1.2, M.plastic())); o.add(cylY(2.5, 2.5, M.plastic(), 0, 1.6, 0));
      o.add(tube([[0,-.6,0],[0,-10,0],[-2,-22,0],[-10,-26,0]], .2, M.steel())); o.add(box(5, 2, 3, M.color(0xd8d8d0,0,.6), -12, -26, 0));
      P("A23", o, [10,12.2,0], [10,56,0]); }
    P("A19", torus(5.2, .35, rub), [10,11.6,0], [10,44,0]);
    [0,90,180,270].forEach(a=>{ const r = a*Math.PI/180; P("A29", bolt(V(0,-1,0), .3, 1, zinc), [10+Math.cos(r)*4.4,13.2,Math.sin(r)*4.4], [10+Math.cos(r)*4.4,64,Math.sin(r)*4.4]); });
    P("A14", wrap(cylX(.6, 2, M.brass(), -1), rbox(.4, 3, 1.2, .2, M.brass())), [-52,-16,14], [-70,-16,14]);
    /* coxins em cima e cintas */
    const band = (x, w, top, legY) => { const o = new THREE.Group();
      o.add(tube([[0,legY,-17],[0,top-1,-17],[0,top,-14],[0,top+.4,0],[0,top,14],[0,top-1,17],[0,legY,17]], .25, blk, 80));
      const fl = rbox(.5, .4, 34, .2, blk); fl.position.set(0,top+.4,0); o.add(fl); fl.scale.x = w; return o; };
    P("A4", band(0, 8, 20.4, -6), [-20,0,0], [-20,40,0]);
    P("A5", band(0, 8, 11.4, -14), [28,0,-2], [28,40,-2]);
    P("A11", wrap(rbox(5, 1, 20, .4, rub)), [28,11.8,-2], [28,30,-2]);
    P("A6", wrap(rbox(5, 1, 20, .4, rub)), [-20,20.8,0], [-20,30,0]);
    /* tirante frontal (hastes roscadas nas pontas da cinta dianteira) */
    { const o = new THREE.Group(); [-17.5,17.5].forEach(z=>o.add(cylY(.45, 14, zinc, 0, 0, z))); P("A18", o, [-20,-12,0], [-20,-30,0]); }
    [-17.5,17.5].forEach(z=>{
      P("A24", washer(V(0,1,0), 1.25, .43, .3, zinc), [-20,-19.2,z], [-20,-44,z]);
      P("A22", nut(V(0,1,0), .4, .8, zinc), [-20,-19.8,z], [-20,-48,z]); });
    /* pinos do tirante traseiro e contrapinos */
    [-19.5,15.5].forEach(z=>{
      P("A3", cylX(.4, 8.6, zinc), [28,-15,z], [50,-30,z]);
      P("A2", washer(V(1,0,0), .75, .33, .15, zinc), [32.4,-15,z], [56,-30,z]);
      P("A17", torus(.35, .08, zinc, "x"), [32.9,-15,z], [60,-30,z]); });
    /* coxins de baixo */
    P("A9", rbox(10, 1.4, 30, .5, rub), [-32,-20.7,0], [-32,-34,0]);
    P("A13", rbox(10, 1.4, 26, .5, rub), [28,-19.7,-2], [28,-36,-2]);
    /* proteção dianteira (frente do tanque) */
    { const o = new THREE.Group();
      o.add(rbox(1, 30, 26, .4, blk)); const ft = rbox(14, 1, 26, .4, blk); ft.position.set(7,-15,0); o.add(ft);
      const ear = rbox(1, 8, 6, .3, blk); ear.position.set(0,19,8); o.add(ear);
      P("A1", o, [-51.5,-4,-2], [-80,-4,-2]); }
    /* suporte do degrau do lado esquerdo */
    { const o = new THREE.Group();
      o.add(rbox(24, 1, 16, .4, blk)); const v = rbox(1, 18, 14, .4, blk); v.position.set(-12,9,0); o.add(v);
      o.add(tube([[6,0,8],[6,-2,18],[6,-6,26]], 2, blk)); const st = rbox(16, 1.2, 10, .4, blk); st.position.set(4,-7,28); o.add(st);
      P("A15", o, [-34,-22,10], [-62,-50,40]); }
    /* conjunto de montagem traseiro e placa de suporte */
    { const o = new THREE.Group(); o.add(rbox(30, 1, 30, .5, blk)); [-14,14].forEach(z=>{ const s = rbox(30, 6, 1, .3, blk); s.position.set(0,-3,z); o.add(s); });
      P("A20", o, [28,-21,-2], [28,-58,-2]); }
    { const s = poly([[-10,-8],[10,-8],[10,8],[2,8],[2,2],[-10,2]]); s.holes.push(rrect(4,3,.6,6,4)); s.holes.push(rrect(4,3,.6,-6,-3));
      P("A16", mesh(extY(s, .6, .1), blk), [44,-21,-6], [58,-66,-6]); }
    [[40,-10],[48,-2]].forEach(([x,z])=>P("A26", bolt(V(0,1,0), .3, 1.6, zinc), [x,-22.6,z], [x,-80,z]));
    /* prisioneiros e porcas M10, parafusos M10 x 20 */
    [[-44,-14],[-24,-14],[-44,10],[-24,10]].forEach(([x,z])=>{
      P("A8", cylY(.5, 3, zinc), [x,-22.5,z], [x,-74,z]);
      P("A12", nut(V(0,1,0), .5, 1.2, zinc), [x,-23.6,z], [x,-80,z]); });
    [[18,-14],[38,-14],[18,10]].forEach(([x,z])=>P("A28", bolt(V(0,1,0), .5, 2, zinc), [x,-22.1,z], [x,-86,z]));
    /* proteções intermediárias (chapas laterais junto ao bocal) */
    { const o = new THREE.Group(); const s = poly([[-15,-20],[15,-20],[15,8],[8,14],[-15,14]]);
      o.add(mesh(extZ(s, .5, .15), blk)); P("A10", o, [-30,-2,19.6], [-30,-2,46]); }
    { const o = new THREE.Group(); o.add(rbox(26, 22, .5, .2, blk)); P("A27", o, [-30,-6,-19.8], [-30,-6,-46]); }
    [[-40,-14],[-20,-14],[-40,4]].forEach(([x,y])=>P("A25", bolt(V(0,0,-1), .3, 1.25, zinc), [x,y,20.7], [x,y,56]));
  }});
