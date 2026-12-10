/* paineis de piso parte 2 */
REG({ id:"26f48bbe-a022-45db-962d-2fa8d31bef79", onde:"Piso dianteiro do posto do operador, onde ficam os pés, entre a traseira do motor e o piso traseiro: estruturas laterais direita (6) e esquerda (5), tampa central (7) sobre a transmissão, tapetes por cima e os suportes dos defletores de calor e o estribo por baixo.", cam:[-1.0,1.1,1.1],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo; a distribuição dos parafusos, porcas e bujões pelas posições é aproximada.",
  steps:[
    {t:"Suportes de baixo", d:"Suportes do defletor de calor LD (1) e LE (2) e o suporte BKT direito (3): parafusos M8x45 (16), M8x16 (30), M6x20 (31) com arruela (21), M10x45 (24), M10x25 (26), clip (29) e porcas M10 (32).", refs:["1","2","3","16","30","31","21","24","26","29","32"]},
    {t:"Estruturas laterais", d:"Estrutura do painel direito (6) e esquerdo (5) com parafusos M10x25 (13) e arruelas G10 (18); prisioneiros M10x30 (15) com porcas M10 (10).", refs:["6","5","13","18","15","10"]},
    {t:"Estribo", d:"Estribo esquerdo (4) sob a estrutura esquerda, com parafusos M8x45 (16) e porcas M10 (10).", refs:["4"]},
    {t:"Cantoneiras dos para-lamas", d:"Pisos do para-lamas BKT direito (17) e esquerdo (23) com parafusos M8x20 (25) e arruelas M10 (9).", refs:["17","23","25","9"]},
    {t:"Tampa central", d:"Tampa do piso (7) sobre a transmissão com parafusos flangeados M8x20 (8) e as sapatas de borracha intermediárias (27).", refs:["7","8","27"]},
    {t:"Alavanca baixa", d:"Coifa da alavanca de marchas baixa (19) com clips triangulares (14) e o laço de cabo (12).", refs:["19","14","12"]},
    {t:"Tapetes", d:"Painel do tapete ECO (22) no centro, tapete direito (20) e esquerdo (28) nas bordas, presos com os bujões (11).", refs:["22","20","28","11"]}],
  build(P){
    /* piso preto (fotos): estruturas com pintura preta semibrilho, tapetes de borracha */
    const zn = M.zinc(), red = M.color(0x1f2123,.35,.45), dk = M.color(0x2b2e31,.4,.5), rb = M.color(0x18191a,0,.85);
    /* 6 e 5: estruturas laterais do piso */
    const frame = (sd) => { const o = new THREE.Group();
      const s = poly([[-32,10],[30,10],[30,46],[-20,46],[-32,36]].map(([x,z])=>[x,-z*sd]));
      for(let i=0;i<3;i++) for(let j=0;j<3;j++) s.holes.push(circle(-22+i*6, -sd*(22+j*6), 1.4));
      o.add(mesh(extY(s, .4), red));
      o.add(box(62, 9, .4, red, -1, -4.5, sd*46)); o.add(box(62, 9, .4, red, -1, -4.5, sd*10));
      o.add(box(.4, 9, 36, red, 30, -4.5, sd*28)); o.add(box(10, 12, 8, red, -26, -6, sd*14));
      return o; };
    P("6", frame(-1), [0,0,0], [0,0,-12]);
    P("5", frame(1), [0,0,0], [0,0,12]);
    /* 7: tampa central com sapatas 27 */
    { const o = new THREE.Group(); const s = rrect(56, 22, 1); [[-20,0],[0,0],[20,0],[-10,5],[10,-5]].forEach(([x,z])=>s.holes.push(circle(x,z,.8)));
      o.add(mesh(extY(s, .4), dk)); [1,-1].forEach(sd=>o.add(box(56, 2.5, .4, dk, 0, -1.25, sd*11)));
      P("7", o, [0,.45,0], [0,8,0]); }
    [-18,-9,0,9,18].forEach(x=>P("27", wrap(mesh(extY(rrect(3.4, 14, 1.4), .8, .2), rb)), [x,.85,0], [0,14,0]));
    /* 8: parafusos da tampa e outros */
    const B8 = [[-26,-9.5],[-26,9.5],[-9,-9.5],[-9,9.5],[9,-9.5],[9,9.5],[26,-9.5],[26,9.5]];
    B8.forEach(([x,z])=>P("8", bolt(V(0,-1,0), .4, 2, zn, .7), [x,.85,z], [0,20,0]));
    [[24,-40],[24,-16],[-26,-40],[-14,-44],[24,40],[24,16],[-26,40],[-14,44],[12,-30],[12,30],[-4,-30]].forEach(([x,z])=>P("8", bolt(V(0,-1,0), .4, 2, zn, .7), [x,.4,z], [0,10,z>0?12:-12]));
    /* 19 + 14 + 12: coifa da alavanca de câmbio, onde ela sai pelo tampo do console direito (alavancas laterais) */
    const CX19 = 60.4, CY19 = 20.1, CZ19 = -28;
    { const o = new THREE.Group(); o.add(mesh(extY(poly([[-7,-5],[6,-6],[7,5],[-5,6]]), .3), dk));
      o.add(lathe([[4.2,0],[4,1.2],[4.3,2],[3.3,2.8],[3.5,3.6],[2.5,4.4],[2.6,5.2],[1.6,6],[1.3,7.5],[0,7.6]], rb));
      P("19", o, [CX19,CY19,CZ19], [0,18,0]); }
    [[-5,4],[4,-4],[5,4]].forEach(([dx,dz])=>P("14", wrap(cylY(.5,.2, M.plastic()), cylY(.3,.8, M.plastic(),0,-.4,0)), [CX19+dx,CY19+.35,CZ19+dz], [0,22,0]));
    /* 12 laços de cabo (2): um apertando a coifa na alavanca, em cima, e outro na base da coifa */
    P("12", torus(1.4,.15, M.plastic(), "y"), [CX19,CY19+7,CZ19], [0,26,0]);
    P("12", torus(3.45,.15, M.plastic(), "y"), [CX19,CY19+3.2,CZ19], [0,24,0]);
    /* 22, 20, 28: tapetes */
    { const o = new THREE.Group(); const s = poly([[-30,-38],[28,-38],[28,38],[-30,38],[-30,14],[-24,8],[-24,-8],[-30,-14]]);
      o.add(mesh(extY(s, .5), rb)); for(let i=0;i<9;i++) o.add(box(4, .35, 22, M.color(0x2a2c2e,0,.9), -18+i*5.5, .6, -22)); for(let i=0;i<9;i++) o.add(box(4, .35, 22, M.color(0x2a2c2e,0,.9), -18+i*5.5, .6, 22));
      P("22", o, [0,1.3,0], [0,36,0]); }
    P("20", wrap(box(58, .6, 6, rb), box(50, .3, 1, M.color(0x2a2c2e,0,.9), 0, .4, 0)), [0,.7,-42], [0,30,-10]);
    P("28", wrap(box(58, .6, 6, rb), box(50, .3, 1, M.color(0x2a2c2e,0,.9), 0, .4, 0)), [0,.7,42], [0,30,10]);
    /* 11: bujões no tapete */
    const H = []; for(let i=0;i<5;i++) for(let j=0;j<5;j++) H.push([-24+i*12, -32+j*16]); H.push([-20,-42],[20,-42],[-20,42],[20,42]);
    H.forEach(([x,z])=>P("11", wrap(cylY(.7,.25, M.plastic(), 0,.12,0), cylY(.45,1, M.plastic(),0,-.5,0)), [x, Math.abs(z)>40 ? 1.0 : 1.8, z], [0, Math.abs(z)>40 ? 34 : 42, Math.abs(z)>40 ? Math.sign(z)*10 : 0]));
    /* 13 + 18 nas laterais, 15 + 10, 32 */
    [-1,1].forEach(sd=>{ [-12,8].forEach(x=>{ P("18", washer(V(0,0,sd), 1.2,.52,.5, zn), [x,-4,sd*46.6], [0,0,sd*20]); P("13", bolt(V(0,0,-sd), .5, 2.5, zn, .9), [x,-4,sd*47.1], [0,0,sd*24]);
      P("32", nut(V(0,0,1), .5, .9, zn), [x,-4,sd*44.8], [0,0,sd*4]); }); });
    [-2,14].forEach(x=>{ P("15", cylZ(.5, 3, zn), [x,-6,47], [0,-6,22]); P("10", nut(V(0,0,1), .5, .9, zn), [x,-6,48.8], [0,-6,27]); });
    /* 1 e 2: suportes do defletor de calor, embaixo na frente */
    const beam = () => { const o = new THREE.Group(); o.add(box(4, .4, 30, dk, 0, 0, 0)); o.add(box(.4, 3, 30, dk, -2, -1.5, 0)); o.add(box(3, 5, .4, dk, -1, -2.5, -15)); return o; };
    P("1", beam(), [-28,-12.4,-26], [-14,-12,0]);
    P("2", beam(), [-28,-12.4,26], [-14,-12,0]);
    [-34,-20].forEach(z=>P("16", bolt(V(0,-1,0), .4, 4.5, zn, .7), [-28,-11.9+4,z].map((v,i)=>i===1?-7.6:v), [-14,0,0]));
    P("30", bolt(V(0,-1,0), .4, 1.6, zn, .7), [-28,-11.9,-14], [-14,-4,0]);
    [-36,-18].forEach(z=>P("32", nut(V(0,1,0), .5, .9, zn), [-28,-13.2,z], [-14,-20,0]));
    [18,34].forEach(z=>P("26", bolt(V(0,-1,0), .5, 2.5, zn, .9), [-28,-11.9,z], [-14,-4,0]));
    P("29", wrap(cylY(.6,.2, M.plastic()), cylY(.35,1.2, M.plastic(),0,-.6,0)), [-29,-11.8,30], [-14,-2,4]);
    /* 3: suporte BKT direito sob o 1 */
    { const o = new THREE.Group(); o.add(box(6, .4, 7, dk, 0, 0, 0)); [1,-1].forEach(s=>o.add(box(6, 6, .4, dk, 0, -3, s*3.5))); o.add(cylX(1, 2.4, zn, -1.5, -4, 0));
      P("3", o, [-28,-17,-26], [-14,-26,0]); }
    P("21", washer(V(-1,0,0), .95,.43,.3, zn), [-31.2,-21,-26], [-24,-26,0]);
    P("31", bolt(V(1,0,0), .3, 2, zn, .55), [-31.5,-21,-26], [-28,-26,0]);
    P("24", bolt(V(0,-1,0), .5, 4.5, zn, .9), [-28,-16.4,-26], [-14,-16,0]);
    /* 4: estribo esquerdo */
    { const o = new THREE.Group(); const s = poly([[-14,0],[14,0],[18,-6],[18,-22],[14,-26],[-14,-26],[-18,-22],[-18,-6]]);
      o.add(mesh(extZ(s, .5), dk)); o.add(box(30, .5, 10, dk, 0, -26, 5)); for(let i=0;i<5;i++) o.add(box(26, .3, 1, M.color(0x777d82,.6,.4), 0, -25.6, 1.5+i*1.8));
      P("4", o, [6,-6,49], [0,-10,26]); }
    [[-2,-8],[14,-8]].forEach(([x,y])=>{ P("16", bolt(V(0,0,-1), .4, 4.5, zn, .7), [x,y,50], [0,-10,34]); P("10", nut(V(0,0,1), .5, .9, zn), [x,y,44.6], [0,-10,8]); });
    [[-2,-14],[14,-14]].forEach(([x,y])=>P("10", nut(V(0,0,1), .5, .9, zn), [x,y,48.6], [0,-10,30]));
    /* 17 e 23: cantoneiras dos para-lamas + 25 + 9 */
    [["17",-1],["23",1]].forEach(([r,sd])=>{ const o = new THREE.Group(); o.add(box(7, .4, 6, dk, 0, 0, 0)); o.add(box(.4, 6, 6, dk, 3.5, 3, 0)); o.add(box(2, .2, 3, M.white(), 0, .3, 0));
      P(r, o, [33,0,sd*44], [12,4,sd*10]);
      [-1.6,1.6].forEach(dz=>{ P("9", washer(V(0,1,0), 1.3,.55,.23, zn), [32,.43,sd*44+dz], [12,10,sd*10]); P("25", bolt(V(0,-1,0), .4, 2, zn, .7), [32,.66,sd*44+dz], [12,14,sd*10]); }); });
  }});
