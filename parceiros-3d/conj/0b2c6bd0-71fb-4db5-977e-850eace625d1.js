/* alojamento do elevador (unidade de levante hidráulico, VTU) e fixações */
REG({ id:"0b2c6bd0-71fb-4db5-977e-850eace625d1",
  onde:"Em cima do compartimento traseiro da transmissão, debaixo do banco: a tampa fundida do levante hidráulico, com o cilindro na frente e os mancais do eixo dos braços de levante atrás, saindo pelos dois lados.",
  cam:[-1.0,1.0,1.15],
  fonte:"A VTU sai e entra com dispositivo de elevação: Manual de Serviço Linha 6000, p. 238. Selante 515 nas faces das carcaças: p. 177. Os parafusos aparecem na tabela de torques da hidráulica (p. 302 e 303: M12 x 35 da montagem superior do cilindro, M10 x 1,5 x 28 da montagem dianteira do cilindro, M8 da placa de cobertura inferior, plugue M22 x 1,5, parafuso de montagem da VTU), mas o texto da tabela não traz os valores.",
  steps:[
    {t:"Preparar as faces", d:"Limpe a face do compartimento traseiro e da unidade de levante e aplique selante líquido 515 nas faces de acoplamento (p. 177).", refs:["1"]},
    {t:"Assentar a unidade", d:"Abaixe o conjunto da unidade de levante (1) com dispositivo de elevação, como o manual faz na remoção (p. 238), acertando os alojamentos da cupilha (17).", refs:["1","17"]},
    {t:"Parafusos da base", d:"Parafusos M12x40 (12) em volta da base e o parafuso flangeado M12 comprido (5).", refs:["12","5"]},
    {t:"Montagem da VTU", d:"Parafuso de montagem da VTU (9) com o anel O (10) e a arruela de borracha (11).", refs:["9","10","11"]},
    {t:"Cilindro", d:"Parafusos M12x35 (13) da montagem superior do cilindro e M10x28 (14) da montagem dianteira (p. 302). Por baixo, parafusos M8 (15) da placa de cobertura inferior.", refs:["13","14","15"]},
    {t:"Bujões e respiro", d:"Bujões M12 (6) com arruelas Dowty (3), bujão M20 (7) com arruela Dowty (8), plugue oco M22 (16), bujões plásticos M8 (4) e respiro H3 (2).", refs:["6","3","7","8","16","4","2"]}],
  build(P){
    const RED = M.red(), ZN = M.zinc(), ST = M.steel();
    const BH = []; [-21,-12,-3,6,15,22].forEach(x=>{ BH.push([x,20.5]); BH.push([x,-20.5]); }); [-9,0,9].forEach(z=>BH.push([-26.5,z]));   /* furos M12x40 [x,z] */
    const FX = [[-26.5,-18.5],[-26.5,18.5],[26.5,-18.5],[26.5,18.5]];
    /* 1: unidade de levante */
    { const o = new THREE.Group();
      const fl = rrect(56, 44, 3); fl.holes.push(rrect(46, 34, 2)); BH.concat(FX).forEach(([x,z])=>fl.holes.push(circle(x, -z, .65)));
      const f = mesh(extY(fl, 1.6, .08), RED); o.add(f);
      const side = poly([[-23,1.6],[23,1.6],[23,9.5],[17,13.8],[-13,13.8],[-23,9]]);
      const b = mesh(extZ(side, 34, .3), RED); b.position.z = -17; o.add(b);
      o.add(cylX(6.6, 24, RED, -14, 9.6, 0)); o.add(lathe([[0,0],[6.6,0],[6.4,1.6],[5,2.8],[0,3.2]], RED)); o.children[o.children.length-1].rotation.z = Math.PI/2; o.children[o.children.length-1].position.set(-26, 9.6, 0);
      o.add(cylZ(5.4, 40, RED, 18, 9.8, 0));
      const oct = []; for(let i=0;i<8;i++){ const a = i/8*Math.PI*2+Math.PI/8; oct.push([Math.cos(a)*3.7, Math.sin(a)*3.7]); }
      [-1,1].forEach(s=>{ const sh = disc(6.6); const h = new THREE.Path(); oct.forEach(([a,c],i)=> i ? h.lineTo(a,c) : h.moveTo(a,c)); h.closePath(); sh.holes.push(h);
        const m = mesh(extZ(sh, 4, .2), RED); m.position.set(18, 9.8, s>0 ? 19 : -23); o.add(m);
        o.add(cylZ(3.7, .2, M.dark(), 18, 9.8, s*19.5)); });
      [[-8,10],[-8,-10],[8,10],[8,-10]].forEach(([x,z])=>o.add(cylY(1.8, 1.4, RED, x, 14.3, z)));
      [[-21,20.5],[-21,-20.5],[-3,20.5],[-3,-20.5],[15,20.5],[15,-20.5]].forEach(([x,z])=>o.add(box(1.2, 8, 3.4, RED, x+2.8, 5.6, z*.83)));
      const top = rrect(16, 7, 3.5); top.holes.push(rrect(11, 3, 1.5)); const tp = mesh(extY(top, 1), RED); tp.position.set(2, 13.8, 0); o.add(tp);
      o.add(box(10, .3, 2.6, M.dark(), 2, 13.95, 0));
      o.add(cylY(1.6, 1.2, RED, -20, 14.3, 12)); o.add(cylY(1.6, 1.2, RED, -16, 14.3, -12));
      o.add(cylY(2, 1.4, RED, 4, 14.4, -10));
      [[16,6],[16,-6],[20,6],[20,-6]].forEach(([x,z])=>o.add(cylY(1.1, 1.2, RED, x, 15.0, z)));
      P("1", o, [0,0,0], [0,0,0]); }
    /* parafusos */
    BH.forEach(([x,z])=>P("12", bolt(V(0,-1,0), .6, 4, ZN, 1.0), [x, 1.6, z], [0,26,0]));
    [[-8,10],[-8,-10],[8,10],[8,-10]].forEach(([x,z])=>P("13", bolt(V(0,-1,0), .6, 3.5, ZN, 1.0), [x, 15.0, z], [0,18,0]));
    { const o = bolt(V(0,-1,0), .6, 16.3, ZN, 1.0); P("5", wrap(o), [-16, 14.9, -12], [0,22,0]); }
    { const o = new THREE.Group(); o.add(bolt(V(0,-1,0), .6, 15, ST, 1.0)); o.add(cylY(.95, 9, ST, 0, -5, 0)); o.add(cylY(1.05, .3, M.dark(), 0, -1, 0));
      P("9", o, [-20, 15.6, 12], [0,30,0]); }
    P("10", torus(.83, .13, M.rubber()), [-20, 15.0, 12], [0,20,0]);
    P("11", wrap(annY(1.5, .95, .5, M.rubber(), 0, 0, 0)), [-20, 14.9, 12], [0,16,0]);
    [[6,10],[6,-10],[3.4,-14]].forEach(([y,z])=>P("14", bolt(V(1,0,0), .5, 2.8, ZN, .85), [-23, y, z], [-14,0,0]));
    [[14,-6],[14,-2]].forEach(([x,z])=>P("15", bolt(V(0,1,0), .4, 2, ZN, .7), [x, 0, z], [0,-10,0]));
    /* bujões, Dowty e respiro */
    { const plug = (r) => { const o = new THREE.Group(); o.add(hexX(r*1.6, r*.9, ZN)); o.add(cylX(r, r*1.2, ZN, r*1.05)); return o; };
      P("6", plug(.6), [-24.4, 5, 12], [-12,0,0]); P("3", wrap(annX(1.0, .62, .2, M.dark(), 0)), [-23.6, 5, 12], [-8,0,0]);
      const p2 = new THREE.Group(); p2.add(hexY(1.0, .6, ZN)); p2.add(cylY(.6, .8, ZN, 0, -.6, 0)); P("6", p2, [4, 15.6, -10], [0,12,0]);
      P("3", wrap(annY(1.0, .62, .2, M.dark(), 0, 0, 0)), [4, 15.1, -10], [0,8,0]);
      const p7 = new THREE.Group(); p7.add(hexZ(1.6, 1.0, ZN)); p7.add(cylZ(1.0, 1.4, ZN, 0, 0, -1.1)); P("7", p7, [-10, 6, 18.3], [0,0,14]);
      P("8", wrap(annZ(1.6, 1.02, .25, M.dark(), 0, 0, 0)), [-10, 6, 17.55], [0,0,9]);
      const p16 = new THREE.Group(); p16.add(hexX(1.7, 1.0, ZN)); p16.add(cylX(1.1, 1.4, ZN, -1.1)); p16.add(cylX(.55, 1.1, M.dark(), .1)); P("16", p16, [23.6, 6, -10], [12,0,0]); }
    [[-2,6],[6,6]].forEach(([x,z])=>{ const o = new THREE.Group(); o.add(cylY(.6, .4, M.plastic())); o.add(cylY(.4, .8, M.plastic(), 0, -.5, 0)); P("4", o, [x, 14.05, z], [0,12,0]); });
    { const o = new THREE.Group(); o.add(hexY(1.0, .7, ZN)); o.add(cylY(.9, 1.6, M.plastic(), 0, 1.1, 0)); o.add(cylY(1.1, .3, M.plastic(), 0, 2.0, 0)); o.add(cylY(.45, .8, ZN, 0, -.7, 0));
      P("2", o, [8, 15.2, 4], [0,14,0]); }
    [[16,6],[16,-6],[20,6],[20,-6]].forEach(([x,z])=>{ const o = new THREE.Group(); o.add(annY(.75, .35, 1.6, ST, 0, 0, 0)); P("17", o, [x, 15.6, z], [0,10,0]); });
  }});
