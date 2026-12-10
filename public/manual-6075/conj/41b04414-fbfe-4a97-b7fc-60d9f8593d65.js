/* cabo do estrangulador (parada do motor) */
REG({ id:"41b04414-fbfe-4a97-b7fc-60d9f8593d65",
  onde:"Botão de puxar no painel, lado direito da coluna de direção; o cabo desce pela coluna e segue para a frente até a alavanca da bomba injetora no lado direito do motor (trajeto provável, o desenho mostra só o cabo).",
  cam:[-.5,.4,-1.4],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Cabo no painel", d:"Passe o cabo (1) pelo furo do painel e aperte a bucha rosqueada com as porcas, botão para fora.", refs:["1"]},
    {t:"Trajeto", d:"Leve o cabo pela coluna até o motor sem dobras fechadas, longe do escapamento.", refs:["1"]},
    {t:"Ponta na alavanca", d:"Fixe a capa no suporte com as porcas do regulador. Ponta dobrada do arame na alavanca entre as duas arruelas planas (2) e trave com o contrapino (3). Puxe o botão e confira se a alavanca vai até o fim.", refs:["2","3"]}],
  build(P){
    const zinc = M.zinc(), steel = M.steel(), black = M.black(), rub = M.rubber();
    const E = [-92, 2, -25];
    { const o = new THREE.Group();
      /* botão e bucha do painel */
      const k = lathe([[0,0],[1.9,0],[2.1,.3],[2.1,1.1],[1.8,1.4],[.6,1.5],[.5,2.6],[0,2.6]], M.plastic(), 32); k.rotation.z = Math.PI/2; k.position.x = 3.4; o.add(k);
      o.add(cylX(.25, 2, steel, 1.2));
      o.add(cylX(.75, 3.6, zinc, -1.2)); o.add(hexX(1.1, .6, zinc)); o.children[o.children.length-1].position.x = -.6;
      o.add(hexX(1.1, .6, zinc)); o.children[o.children.length-1].position.x = -2.4;
      o.add(cylX(.55, 1.6, zinc, -3.6));
      /* capa do cabo */
      o.add(tube([[-4.2,0,0],[-9,3,-.5],[-15,8,-2],[-20,7,-3],[-22,-6,-5],[-24,-25,-7],[-27,-37,-10],[-36,-39,-12],[-55,-36,-13],[-63,-34,-13],[-70,-37,-13],[-76,-38,-13],[-79,-38,-13]], .38, black, 200));
      /* ponta: terminal, regulador com porcas, coifa e arame dobrado */
      const t = new THREE.Group(); t.position.set(0, -38, -13); o.add(t);
      t.add(cylX(.55, 2, zinc, -80)); t.add(cylX(.6, 3.4, zinc, -82.6));
      [-81.6, -83.6].forEach(x=>{ const h = hexX(1.05, .6, zinc); h.position.x = x; t.add(h); });
      for(let i=0;i<5;i++){ const s = sphere(.75, rub, -85 - i*1, 0, 0); s.scale.set(.6, 1, 1); t.add(s); }
      t.add(cylX(.18, 4.5, steel, -89.6));
      t.add(tube([[-91.5,0,0],[-92,0,.2],[-92,0,1],[-92,0,4.4]], .18, steel, 20));
      o.position.set(0, 0, 0);
      P("1", o, [0, 40, -12], [0, 0, 0]); }
    /* arruelas (2) e contrapino (3) na ponta dobrada */
    P("2", annZ(.62, .32, .15, zinc, 0, 0, -.075), [E[0], 2, -25+1.6], [0, 0, 4]);
    P("2", annZ(.62, .32, .15, zinc, 0, 0, -.075), [E[0], 2, -25+2.8], [0, 0, 7]);
    P("3", wrap(cylY(.12, 1.9, steel), torus(.22, .06, steel, "z")), [E[0], 2, -25+3.6], [0, 4, 10]);
  }});
