/* eixo dianteiro 4x4 completo */
REG({ id:"78d878f2-71e5-4b85-bdf3-869ab066ef17",
  onde:"Embaixo da frente do trator, atravessado de um lado ao outro, articulado no suporte do motor pelos blocos de apoio; a carcaça de entrada com o eixo de acionamento fica virada para trás, para receber o cardã da tração.",
  cam:[1.1,.6,.9],
  fonte:"Montagem das carcaças, cilindro de direção e tirantes: seção \"Eixo Dianteiro 4WD MAHINDRA\", Manual de Serviço Linha 6000, p. 433-436. O catálogo chama a peça de EIXO 4x4 ZF; essa seção usa ferramentas com código AZF e o desenho bate com ela. O eixo vem como peça única, por isso é um modelo só.",
  steps:[
    {t:"Carcaça de entrada", d:"Encaixe 4 pinos de cavilha <em>12,025x31,000</em> no centro da carcaça da viga, aplique selante 5188 e monte a carcaça de entrada com 10 parafusos M12 com veda-rosca 270: <em>140 Nm</em> (p. 433).", refs:["1"]},
    {t:"Carcaças laterais", d:"Coloque 2 anéis O de <em>130 mm</em> nos lados do centro da viga, selante 5188 nas faces e monte as carcaças laterais com 22 parafusos M16 com veda-rosca 270: <em>350 Nm</em> (p. 433-434).", refs:["1"]},
    {t:"Cubo e articulação", d:"Levante cubo + carcaça articulada + haste DUJ e encaixe na carcaça lateral, girando a haste de entrada para casar os dentes com a engrenagem do diferencial. Monte o pino principal primeiro no lado de baixo, depois no de cima (p. 434).", refs:["1"]},
    {t:"Tampa do pino principal", d:"Selante 5188 na tampa e 4 parafusos M12: <em>140 Nm</em>. Coloque o bico de graxa M8 em cada tampa (p. 435).", refs:["1"]},
    {t:"Cilindro de direção", d:"Fixe o cilindro de direção hidráulica na carcaça de entrada com 4 parafusos M16: <em>240 Nm</em>. Junta esférica axial M22 x 1,5: <em>210 Nm</em>; porca M24 X 1,5: <em>260 Nm</em> (p. 436).", refs:["1"]},
    {t:"Tirantes", d:"Fixe os tirantes nos dois lados do cilindro e aperte a porca M20: <em>200 Nm</em> (p. 436). Depois ajuste a convergência.", refs:["1"]}],
  build(P){
    const o = new THREE.Group(), cast = M.color(0x26292c,.35,.6) /* carcaça pintada de preto, como nas fotos */, st = M.steel(), zn = M.zinc(), dk = M.dark(), pt = M.color(0x5d6468,.45,.55);
    /* viga central */
    o.add(cylZ(9, 96, cast, 0,0,0)); o.add(cylZ(10.5, 3, cast, 0,0,-48)); o.add(cylZ(10.5, 3, cast, 0,0,48));
    [-20,20].forEach(z=>o.add(cylZ(10.2, 2.4, cast, 0,0,z)));
    o.add(sphere(15.5, cast, 0, 0, -6)); o.add(box(16, 6, 30, cast, 0, -9, -6));
    for(let k=-3;k<=3;k++) if(k) o.add(box(26, 1.4, 1.4, cast, 0, 0, k*12));
    /* carcaça de entrada (para trás, +X) */
    { const c = lathe([[0,0],[13,0],[13,4],[10.5,10],[8,20],[8,24],[0,24]], cast, 36); c.rotation.z = -Math.PI/2; c.position.set(4,-1,-6); o.add(c);
      const fl = rrect(17, 17, 3); [[6.5,6.5],[-6.5,6.5],[-6.5,-6.5],[6.5,-6.5],[0,7.6],[0,-7.6]].forEach(([a,b])=>fl.holes.push(circle(a,b,.6)));
      fl.holes.push(circle(0,0,4.2)); const f = mesh(extX(fl, 1.6, .1), cast); f.position.set(27.5,-1,-6); o.add(f);
      o.add(annX(4.2, 2.2, 1.4, M.rubber(), 29, -1, -6));
      const sp = mesh(extX(gearShape(1.95, 2.2, 20), 7), st); sp.position.set(28, -1, -6); o.add(sp);
      /* bloco de apoio traseiro (munhão) */
      o.add(cylX(10, 5, pt, 21, -1, -6)); o.add(box(5, 5, 26, pt, 21, -1, -6)); }
    /* bloco de apoio dianteiro */
    o.add(cylX(8, 9, pt, -18, 0, -6)); o.add(box(6, 14, 16, cast, -12, 0, -6));
    /* suportes de cima (batentes/fixação do cilindro) */
    [-28, 22].forEach(z=>{ const s = poly([[-6,0],[6,0],[4,9],[-4,9]]); const b = mesh(extZ(s, 4, .3), cast); b.position.set(4, 8, z-2); o.add(b);
      o.add(box(9, 1.6, 6, cast, 4, 17.8, z)); [-3,3].forEach(dx=>o.add(cylY(.9, 1, zn, 4+dx, 19, z))); });
    /* carcaças laterais, articulações e cubos (sinal s = lado) */
    [1,-1].forEach(s=>{
      const zk = s*66;
      o.add(cylZ(10, 14, cast, 0, 0, s*55, s>0 ? 11 : 11)); /* boca da carcaça lateral */
      /* carcaça articulada com pino principal */
      o.add(box(16, 28, 14, cast, 0, 0, zk));
      o.add(box(14, 2, 12, pt, 0, 15, zk)); o.add(box(14, 2, 12, pt, 0, -15, zk));
      [[-5,-4],[5,-4],[-5,4],[5,4]].forEach(([a,b])=>{ o.add(cylY(.8, 1.2, zn, a, 16.4, zk+b)); o.add(cylY(.8, 1.2, zn, a, -16.4, zk+b)); });
      o.add(cylY(.35, 1.6, M.brass(), 0, 17, zk));
      /* braço de direção */
      o.add(box(16, 4, 4, cast, 8, 6, zk-s*2)); o.add(cylY(2, 5, cast, 15, 6, zk-s*2));
      /* cubo da roda */
      o.add(cylZ(12, 8, cast, 0, 0, s*77, 11));
      /* flange do cubo (face externa em z=83,3) com 8 prisioneiros em raio 15,5; as porcas são do conjunto da roda */
      o.add(cylZ(18.5, 2.6, st, 0, 0, s*82));
      for(let k=0;k<8;k++){ const a = k/8*Math.PI*2+Math.PI/8; o.add(cylZ(.9, 7, zn, Math.cos(a)*15.5, Math.sin(a)*15.5, s*85)); }
      /* tampa da redução planetária */
      o.add(cylZ(12.5, 9, cast, 0, 0, s*88)); o.add(cylZ(10, 1.5, cast, 0, 0, s*93.2));
      for(let k=0;k<3;k++){ const a = k/3*Math.PI*2+.4; o.add(cylZ(1.1, 1.2, zn, Math.cos(a)*6.5, Math.sin(a)*6.5, s*94.4)); }
      /* tirante */
      o.add(tube([[15, 6, zk-s*2],[14, 7, s*55],[12, 7, s*42]], 1.5, st));
      o.add(sphere(2.2, dk, 15, 6, zk-s*2+0));
      o.add(cylZ(1.8, 4, st, 12, 7, s*40));
    });
    /* cilindro de direção (de lado a lado, atrás da viga) */
    o.add(cylZ(4, 56, M.paint(), 12, 7, 0)); o.add(cylZ(4.6, 3, M.paint(), 12, 7, 28)); o.add(cylZ(4.6, 3, M.paint(), 12, 7, -28));
    o.add(cylZ(1.7, 76, M.color(0xd8dde0,.9,.15), 12, 7, 0));
    [-8, 8].forEach(z=>{ o.add(box(6, 6, 4, cast, 9, 5, z)); });
    [[12,11,-18],[12,11,18]].forEach(p=>o.add(cylY(.7, 3, M.brass(), ...p)));
    /* bujões e placa de identificação */
    o.add(hexX(1.4, 1.2, zn)); o.children[o.children.length-1].position.set(15, -8, -6);
    o.add(hexY(1.4, 1.2, zn)); o.children[o.children.length-1].position.set(0, -15.8, -6);
    o.add(box(.3, 5, 8, dk, 9.3, 2, 30));
    P("1", o, [0,0,0], [0,0,0]);
  }});
