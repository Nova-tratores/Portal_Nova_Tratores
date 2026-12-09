/* Articulações externas do bloqueio do diferencial — 6075 P1 */
REG({ id:"d398c5c5-b2b7-485f-8a15-23751bd3d551", modelo:"P1",
  onde:"Lado direito da carcaça traseira (compartimento hidráulico): pedal no estribo direito, articulação e eixo vertical que desce até o garfo do bloqueio do diferencial.",
  cam:[-1,.6,-1.3],
  fonte:"Desenho do catálogo P1 (a carcaça e a junta 13 do desenho não são peças desta lista). Lista \"Conexões do diferencial\" e nomes das posições 1 a 12: Manual de Serviço Linha 6000, p. 276; comprimento de 72 mm da articulação e porca flangeada: p. 277. O manual não traz torques para estas peças. Arruela A1, luva A8 e contrapino A15 não têm número no desenho: posição suposta.",
  numDesenho:{"A9":"1","A10":"2","A14":"3","A6":"4","A2":"5","A3":"6","A7":"7","A16":"8","A12":"9","A4":"10","A11":"11","A13":"12"},
  semModelo:{"A5":"LOCTITE 515 é selante líquido (junta formada no local); não tem forma própria para modelar."},
  steps:[
    {t:"Eixo do garfo", d:"Desça o eixo do garfo atuador (A13) pelo furo do compartimento hidráulico até o garfo do bloqueio.", refs:["A13","A8"]},
    {t:"Came", d:"Encaixe o came do pedal (A4) no topo do eixo e trave com o pino (A11).", refs:["A4","A11"]},
    {t:"Pedal", d:"Monte o pedal (A14) com a arruela (A1), a arruela lisa (A10) e o parafuso do pedal (A9).", refs:["A14","A1","A10","A9"]},
    {t:"Articulação", d:"Rosqueie os garfos (A2 e A7) no tirante de giro (A3) e trave com a porca (A17). Deixe <em>72 mm</em> na articulação de conexão, de uma extremidade a outra do flange (p. 277).", refs:["A2","A7","A3","A17"]},
    {t:"Pinos dos garfos", d:"Ligue um garfo ao pedal e o outro ao came com os pinos de bloqueio (A6); trave com o contrapino (A15).", refs:["A6","A15"]},
    {t:"Mola de retorno", d:"Engate a mola de retorno (A16) na placa de retenção (A12). Teste: o pedal tem que voltar sozinho.", refs:["A16","A12"]}],
  build(P){
    const steel = M.steel(), zinc = M.zinc(), cast = M.cast(), red = M.red();
    const CY = 8;            /* altura da articulação */
    /* eixo do garfo atuador (12) */
    { const o = new THREE.Group();
      o.add(cylY(1.1, 44, steel, 0, -14, 0));
      [-30,-12,4].forEach(y=>o.add(cylY(1.15, .5, M.dark(), 0, y, 0)));
      o.add(box(.6, 3, 2.2, steel, .8, -34, 0));
      P("A13", o, [0,0,0], [0,-14,0]); }
    P("A8", wrap(annY(1.5, 1.12, 2.4, zinc, 0, 0, 0)), [0,-4,0], [0,-20,8]);
    /* came (10) */
    { const o = new THREE.Group();
      o.add(cylY(2.1, 3, cast, 0, 0, 0));
      const s = new THREE.Shape(); s.moveTo(-1.6,-.2); s.lineTo(1.6,-.2); s.lineTo(1.2,-6.4); s.absarc(0,-6.4,1.2,0,Math.PI,true); s.closePath();
      s.holes.push(circle(0,-6.4,.55));
      const a = mesh(extY(s, 1.6, .1), cast); a.position.y = -.8; o.add(a);
      P("A4", o, [0,CY,0], [0,CY+14,0]); }
    P("A11", cylZ(.5, 2.9, zinc), [0,CY,0], [0,CY+14,7]);
    /* garfo padrão LE (7), junto ao came */
    const clevis = () => { const o = new THREE.Group();
      o.add(rot(rbox(1.8, 1.8, 2.6, .3, steel), 0,0,0));
      [ .75, -.75].forEach(y=>o.add(box(1.8, .5, 2.4, steel, 0, y, 2.4)));
      return o; };
    { const c = clevis(); c.rotation.y = Math.PI; P("A7", c, [-6.4,CY,-3.6], [-6.4,CY+6,-3]); }
    /* garfo padrão LD (5), junto ao pedal */
    { const c = clevis(); P("A2", c, [-6.4,CY,-18.4], [-6.4,CY+6,-24]); }
    /* articulação de conexão (6) e porca (17) */
    P("A3", cylZ(.5, 13, steel), [-6.4,CY,-11], [-6.4,CY+6,-13]);
    P("A17", wrap(hexZ(.95, .9, zinc)), [-6.4,CY,-16.6], [-6.4,CY+6,-19]);
    /* pinos de bloqueio do garfo (4): pino com trava de arame */
    const lockPin = () => { const o = new THREE.Group();
      o.add(cylY(.5, 3, zinc, 0, 0, 0)); o.add(cylY(.75, .4, zinc, 0, 1.6, 0));
      o.add(tube([[0,1.6,0],[1.6,1.6,0],[1.8,0,0],[1.6,-1.6,0],[.5,-1.5,0]], .12, zinc, 24)); return o; };
    P("A6", lockPin(), [-6.4,CY,-6.4], [-6.4,CY-10,-6.4]);
    P("A6", lockPin(), [-6.4,CY,-21.2], [-6.4,CY-10,-21.2]);
    P("A15", tube([[0,0,0],[0,0,.9],[0,.15,1.2],[0,.3,.9],[0,.3,0]], .07, zinc, 16), [-6.4,CY-1.7,-21.6], [-6.4,CY-14,-21.6]);
    /* pedal (3) */
    { const o = new THREE.Group();
      o.add(cylY(2, 3.2, cast, 0, 0, 0));
      o.add(box(1.6, 4.8, 1.8, cast, -2.4, -2.6, 2.2));
      o.add(tube([[0,0,0],[-8,1,-4],[-18,4,-9],[-26,4,-14],[-30,3,-16]], 1.1, red, 40));
      const pad = rbox(10, 1.4, 7, .4, M.rubber()); pad.position.set(-32.5, 3.2, -17); pad.rotation.y = .45; o.add(pad);
      const gr = rbox(10.4, .8, 7.4, .3, red); gr.position.set(-32.5, 2.3, -17); gr.rotation.y = .45; o.add(gr);
      o.add(cylY(.5, .9, M.brass(), 0, 2, 1.6));
      P("A14", o, [-4,CY+5.2,-22], [-4,CY+16,-30]); }
    P("A1", wrap(annY(2.1, 1.05, .3, zinc)), [-4,CY+3.3,-22], [-4,CY+10,-30]);
    P("A10", wrap(annY(1.2, .52, .5, zinc)), [-4,CY+6.8,-22], [-4,CY+24,-30]);
    P("A9", bolt(V(0,-1,0), .5, 7, zinc, .9), [-4,CY+7.3,-22], [-4,CY+30,-30]);
    /* mola (8) e placa de retenção (9) */
    { const s = spring(.55, .1, 11, 18, M.dark()); s.rotation.x = -Math.PI/2;
      const o = wrap(s);
      P("A16", o, [-9.6,CY+1.8,-7.7], [-12,CY+3,-12]); }
    { const s = rrect(2.6, 2, .4); s.holes.push(circle(0,0,.4)); s.holes.push(circle(0,.0,.2));
      P("A12", wrap(mesh(extZ(s, .3), steel)), [-9.6,CY+1.8,-7.4], [-12,CY+3,-4]); }
  }});
