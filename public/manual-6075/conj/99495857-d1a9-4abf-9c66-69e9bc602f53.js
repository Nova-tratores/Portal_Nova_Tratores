/* farol */
REG({ id:"99495857-d1a9-4abf-9c66-69e9bc602f53", onde:"Na frente do trator, na grade preta do nariz do capô: dois faróis quadrados lado a lado, perto do centro, com o botão da trava do capô entre eles e a lente rente à grade.", cam:[-1.2,.8,.9],
  fonte:"Posição e formato dos faróis pelas fotos do 6075 (frente e 3/4). Troca da lâmpada: Manual de Serviço Linha 6000, p. 373. Potência das lâmpadas: p. 357. Ajuste do facho: p. 372. O manual não traz torque dos parafusos.",
  steps:[
    {t:"Faróis no suporte", d:"Posicione o farol esquerdo (1) e o direito (2) no suporte da grade. São <em>dois faróis de 55/60 W, lente transparente</em> (p. 357).", refs:["1","2"]},
    {t:"Parafusos", d:"Prenda cada farol com quatro parafusos flangeados M6 (3), oito no total.", refs:["3"]},
    {t:"Lâmpada", d:"Pela traseira do farol, encaixe a lâmpada (5) no soquete e trave com a tira elástica da trava (p. 373). Não toque no vidro da lâmpada.", refs:["5"]},
    {t:"Capa de borracha", d:"Recoloque a capa de borracha (4) e confirme o encaixe correto da capa (p. 373).", refs:["4"]},
    {t:"Ajuste do facho", d:"Parafuso amarelo: ajuste vertical; parafuso vermelho: ajuste horizontal. Trator em terreno plano a <em>3 m (9,8 pés)</em> da parede; marque um ponto a <em>127 mm (5 polegadas)</em> de cada lado da linha central (p. 372).", refs:["1","2"]}],
  build(P){
    /* lente quadrada 20 x 13 cm, rente à grade (x=+0,6 aqui = frente da grade no trator); centro a 18,5 cm do meio */
    const ZL = 18.5, OX = 9.2, OY = -8, SCREWS = [[-2,6.3,6.5],[-2,6.3,-6.5],[-2,-6.3,7.5],[-2,-6.3,-7.5]];
    const S = (x,y,z) => [x+OX, y+OY, z];
    const lamp = sd => { const o = new THREE.Group(), hs = M.black(), ch = M.color(0xdddddd,1,.08);
      /* lente de vidro com moldura preta, cantos arredondados */
      const L = mesh(extX(rrect(19.6, 12.6, 1.6), .6, .2), M.glass()); L.position.x = -8.6; o.add(L);
      const fs = rrect(21.2, 14.2, 2); fs.holes.push(rrect(19.4, 12.4, 1.5));
      const fr = mesh(extX(fs, 1.2, .15), hs); fr.position.x = -8.4; o.add(fr);
      const hb = mesh(extX(rrect(20.4, 13.4, 1.8), 3.4, .3), hs); hb.position.x = -7.2; o.add(hb);
      /* refletor metálico: fundo espelhado e duas parábolas (luz alta e baixa) */
      o.add(box(.3, 12, 19, ch, -7.6, 0, 0));
      [-4.6, 4.6].forEach((z,k)=>{ const p = lathe([[0,0],[1.4,.15],[2.6,.6],[3.6,1.3],[4.4,2.1],[4.9,2.8]], ch, 32); p.rotation.z = Math.PI/2; p.position.set(-4.6, 0, z*sd); o.add(p);
        o.add(cylX(.9, 1.6, M.color(0xbfc4c8,.9,.2), -5.2, 0, z*sd));
        o.add(sphere(.55, M.glass(), -6.2, 0, z*sd)); });
      /* friso cromado horizontal no meio, como na foto */
      o.add(box(.2, .5, 19, ch, -7.9, -1.5, 0));
      /* cúpula traseira com o furo da lâmpada */
      o.add(cylX(3.2, 4.4, hs, -.6, 0, 2*sd, 5.6));
      o.add(annX(2.6, 1.6, .6, hs, 1.6, 0, 2*sd));
      /* parafusos de ajuste (amarelo e vermelho) e orelhas de fixação */
      o.add(cylX(.45, 2.5, M.color(0xe0b419,.3,.5), -2.2, 4, -6*sd)); o.add(cylX(.45, 2.5, M.color(0xb3261e,.3,.5), -2.2, -4, 8*sd));
      SCREWS.forEach(([x,y,z])=>{ o.add(box(2.4, .5, 2.2, hs, x, y > 0 ? 6.9 : -6.9, z*sd)); });
      return o; };
    P("1", lamp(1), S(0,0,ZL), [0,0,10]);
    P("2", lamp(-1), S(0,0,-ZL), [0,0,-10]);
    [1,-1].forEach(sd=>{
      const z0 = sd*ZL, ez = sd*10;
      SCREWS.forEach(([x,y,z])=>{ const up = y > 0;
        P("3", bolt(V(0, up ? -1 : 1, 0), .3, 1.6, M.zinc(), .55), S(x, up ? 7.15 : -7.15, z0 + z*sd), [0, up ? 13 : -13, ez]); });
      /* lâmpada H4: base com flange, três pinos e bulbo de vidro para dentro */
      { const o = new THREE.Group(), st = M.steel();
        o.add(annX(1.7, .6, .2, st, -.1)); o.add(cylX(.75, 1.4, st, .6));
        [[.35,0],[-.25,.35],[-.25,-.35]].forEach(([y,z])=>o.add(box(.9,.12,.45, M.brass(), 1.7, y, z)));
        o.add(cylX(.55, 2.6, M.glass(), -1.4)); o.add(sphere(.55, M.glass(), -2.7, 0, 0)); o.add(cylX(.2, 2.2, M.color(0x888888,.6,.4), -1.4));
        P("5", o, S(1.9, 0, z0 + 2*sd), [11, 0, ez]); }
      /* capa de borracha octogonal com saída do fio */
      { const o = new THREE.Group(), rb = M.rubber();
        o.add(mesh(new THREE.CylinderGeometry(3.6, 4.2, 2.2, 8).rotateZ(-Math.PI/2), rb)); o.add(cylX(1.4, 1.2, rb, 1.5, 0, 0, 1.8)); o.add(cylX(.8, 1.4, rb, 2.6));
        P("4", o, S(2.7, 0, z0 + 2*sd), [19, 0, ez]); }
    });
  }});
