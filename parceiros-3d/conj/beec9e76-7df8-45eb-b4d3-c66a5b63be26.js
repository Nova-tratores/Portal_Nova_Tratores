/* Luz do Para-lamas e Luz combinada — 6075 P1 (6075G96) */
REG({ id:"beec9e76-7df8-45eb-b4d3-c66a5b63be26", modelo:"P1",
  onde:"Traseira do para-lamas direito: farol de trabalho traseiro em cima, tomada de 7 polos para o implemento embaixo e tomada 12 V do carregador ao alcance do operador.",
  cam:[1.3,.6,-.9],
  fonte:"Desenho 6075G96 do catálogo P1. Funções da tomada de sete polos e da tomada do carregador móvel (12 V): Manual de Serviço Linha 6000, p. 369; lâmpada de trabalho no para-lamas direito: p. 7 (especificações). Sem procedimento de montagem nem torques no manual: passos na ordem do desenho. Medidas estimadas (farol de trabalho ~13 cm de diâmetro). O nº 8 do desenho não tem peça correspondente na lista; o adesivo (A7) não aparece no desenho e foi posto na caixa do farol, por suposição. Tomada de 7 polos = nº 6 (tem cabo e conector) e tomada do carregador = nº 9 (dois terminais): conferir.",
  numDesenho:{"A8":"1","A9":"1a","A2":"2","A1":"3","A10":"4","A3":"5","A5":"6","A4":"7","A6":"9"},
  steps:[
    {t:"Farol de trabalho", d:"Apoie o suporte do farol de trabalho traseiro (A8) no para-lamas direito.", refs:["A8"]},
    {t:"Fixação do farol", d:"Parafuso 1/2\" (A2) por cima; por baixo, arruela de trava (A1), arruela (A10) e porca (A3). Aperte depois de mirar o facho para trás.", refs:["A2","A1","A10","A3"]},
    {t:"Lâmpada", d:"Coloque a lâmpada (A9) no soquete do farol de trabalho.", refs:["A9"]},
    {t:"Tomada de 7 polos", d:"Prenda a tomada de sete polos (A5) com o parafuso flangeado M8 (A4) e ligue o conector no chicote. Ela alimenta as luzes do reboque/implemento (p. 369).", refs:["A5","A4"]},
    {t:"Tomada 12 V", d:"Encaixe a tomada do carregador (A6) no painel e ligue os dois terminais. Serve para carregar celular e acessórios 12 V (p. 369).", refs:["A6"]},
    {t:"Adesivo", d:"Cole o adesivo Mahindra (A7) com a superfície limpa e seca.", refs:["A7"]}],
  build(P){
    /* farol de trabalho redondo com suporte em U */
    { const o = new THREE.Group(), pl = M.black();
      const can = lathe([[0,-4],[5.8,-4],[6.5,-3],[6.6,1.8],[6.9,2.2],[6.9,3],[0,3]], pl, 40); can.rotation.z = -Math.PI/2; o.add(can);
      const rim = torus(6.4, .45, M.dark(), "x"); rim.position.x = 3; o.add(rim);
      const lens = mesh(new THREE.CylinderGeometry(6.1, 6.1, .5, 40).rotateZ(Math.PI/2), M.glass()); lens.position.x = 3.1; o.add(lens);
      const refl = lathe([[0,0],[2,.4],[4.5,1.6],[5.9,3]], M.zinc(), 36); refl.rotation.z = -Math.PI/2; refl.position.x = -.2; o.add(refl);
      [-7.1,6.6].forEach(z=>{ const s = mesh(extZ(rrect(3.4,10,1),.5,.05), M.dark()); s.position.set(0,-4.5,z); o.add(s); });
      o.add(box(3.4,.5,14.2, M.dark(), 0,-9.4,0));
      [-7.4,7.4].forEach(z=>o.add(hexZ(.9,.8,M.zinc()).translateZ(z)));
      P("A8", o, [0,10,0], [0,16,0]); }
    /* lâmpada (1a) */
    P("A9", wrap(tube([[0,0,0],[0,1.6,0],[.8,2.6,0]], .5, M.glass(), 16), cylY(.55, 1.2, M.brass(), 0, -.5, 0)), [-3,10.5,0], [-14,30,0]);
    /* parafuso + arruelas + porca */
    P("A2", bolt(V(0,-1,0), .63, 3.2, M.zinc(), 1.1), [0,1.6,0], [0,10,0]);
    P("A1", torus(.85, .17, M.zinc()), [0,-1.6,0], [0,-8,0]);
    P("A10", washer(V(0,1,0), 1.5, .68, .25, M.zinc()), [0,-1.1,0], [0,-5,0]);
    P("A3", nut(V(0,1,0), .63, 1.1, M.zinc()), [0,-2.4,0], [0,-11,0]);
    /* adesivo Mahindra na lateral da caixa do farol */
    P("A7", decal(6, 1.6, (c,w,h)=>{ c.fillStyle="#1c1c1c"; c.fillRect(0,0,w,h); c.fillStyle="#fff"; c.font="bold "+(h*.62)+"px sans-serif"; c.textAlign="center"; c.textBaseline="middle"; c.fillText("Mahindra", w/2, h/2); }, {fallback:0xeeeeee}), [-1.5,10,-6.95], [0,0,-10]).rotation.y = Math.PI;
    /* tomada de 7 polos com suporte e cabo */
    { const o = new THREE.Group(), pl = M.black();
      o.add(mesh(extX(rrect(8.5,8.5,1.2),.4,.05), M.dark()));
      const br = mesh(extZ(rrect(.4,5,.1),9,.0), M.dark()); br.position.set(-.2,6.5,-4.5); o.add(br);
      const top = box(9,.4,9, M.dark(), 4.3,9,0); o.add(top);
      o.add(cylX(3.6, 4, pl, 2.2)); const lid = lathe([[0,0],[4,0],[4,.7],[3.4,1.6],[0,1.8]], pl, 32); lid.rotation.z = -Math.PI/2; lid.position.x = 4.2; o.add(lid);
      o.add(cylX(2.6, 3, pl, -1.6));
      o.add(tube([[-3,0,0],[-6,-4,1],[-6,-14,3],[-4,-24,2],[-1,-30,1]], .45, M.wire(0x222222), 40));
      o.add(rbox(2.4,3.4,2.4,.4, pl).translateX(-1).translateY(-31.5).translateZ(1));
      P("A5", o, [2,-22,0], [10,-14,0]); }
    P("A4", bolt(V(0,-1,0), .4, 2, M.zinc(), .75), [6.3,-12.4,0], [10,4,0]);
    /* tomada do carregador 12 V */
    { const o = new THREE.Group(), pl = M.black();
      o.add(cylX(3, 1, pl, .5)); o.add(cylX(2.2, 5.2, pl, -2.6)); o.add(cylX(1.7, .4, M.dark(), 1.1));
      [[.9,0],[-.9,0]].forEach(([y,z])=>o.add(box(1.6,.7,.1, M.brass(), -5.8, y, z)));
      P("A6", o, [0,-6,-14], [0,0,-14]).rotation.y = Math.PI/2; }
  }});
