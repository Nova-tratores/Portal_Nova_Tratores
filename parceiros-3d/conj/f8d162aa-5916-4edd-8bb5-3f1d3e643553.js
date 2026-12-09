/* cabo puxe para parar - 6075 P1 */
REG({ id:"f8d162aa-5916-4edd-8bb5-3f1d3e643553", modelo:"P1", onde:"Botão no painel do operador; o cabo desce por dentro do capô até a alavanca de parada da bomba injetora, no lado do motor.", cam:[-.4,.4,1.4],
  fonte:"O manual de serviço da linha 6000 não traz a instalação do cabo de parada. Passos pela ordem do desenho do catálogo. Comprimento e traçado aproximados pelo desenho.",
  numDesenho:{"A1":"1","A3":"2","A2":"3"},
  steps:[
    {t:"Botão no painel", d:"Passe o cabo (A1) pelo furo do painel e aperte a porca do corpo do botão por trás do painel.", refs:["A1"]},
    {t:"Traçado", d:"Leve o cabo até a bomba injetora pelo caminho original, sem dobras fechadas e longe do escapamento.", refs:["A1"]},
    {t:"Ponta na bomba", d:"Prenda o terminal na alavanca de parada com as arruelas (A3) e o contrapino (A2).", refs:["A3","A2"]},
    {t:"Conferir", d:"Com o botão empurrado o motor deve funcionar normal; puxando o botão o motor tem que desligar.", refs:["A1"]}],
  build(P){
    const zn = M.zinc(), blk = M.black();
    { const o = new THREE.Group();
      const k = lathe([[0,0],[1.6,0],[1.8,.6],[1.6,1.4],[0,1.5]], blk, 28); k.rotation.z = -Math.PI/2; k.position.x = 3; o.add(k);
      o.add(cylX(.45, 3, zn, 1.5)); o.add(cylX(.9, 4, zn, -2)); o.add(hexX(1.2, .6, zn));
      o.add(tube([[-4,0,0],[-14,0,0],[-22,-2,0],[-24,-10,0],[-24,-45,1],[-26,-55,2],[-40,-75,4],[-70,-90,6],[-110,-100,8],[-125,-101,8]], .35, blk, 120));
      o.add(cylX(.6, 3, zn, -127, -101, 8));
      for(let i=0;i<6;i++){ const t = torus(.75,.25, M.rubber(), "x"); t.position.set(-129.5-i*.7,-101,8); o.add(t); }
      o.add(cylX(.18, 4, zn, -135.5, -101, 8));
      o.add(annY(.6, .25, .3, zn, -138, -101.1, 8));
      P("A1", o, [65,50,-4], [0,0,0]); }
    P("A3", washer(V(0,1,0), .63, .3, .15, zn), [-73,-51.3,4], [0,-3,0]);
    P("A3", washer(V(0,1,0), .63, .3, .15, zn), [-73,-50.6,4], [0,3,0]);
    P("A2", wrap(tube([[0,.6,0],[0,-.6,0]], .06, zn, 4)), [-73,-52.2,4], [0,-6,0]);
  }});
