/* Conjunto Hidráulico - Parte A — 6075 P1 (figura sem peças cadastradas: tudo sob a ref 1) */
REG({ id:"cb0ce907-40a4-4f36-a530-5fb99af92477", modelo:"P1",
  onde:"Em cima do compartimento traseiro (diferencial), embaixo do assento: carcaça do levante hidráulico; atrás dela, o compartimento da mola sensora com o suporte da ligação superior (terceiro ponto).",
  cam:[1,.6,1],
  fonte:"Esta figura não tem peças cadastradas no Portal: o conjunto inteiro está sob a ref 1 (os números entre parênteses são as bolinhas do desenho). Manual de Serviço Linha 6000: montagem do compartimento da mola (p. 324: calços de 0,1 a 5 mm, fuso da ligação superior 70-80 Nm, mola de retorno 196 mm), êmbolo do apoio da conexão de tração 50-60 Nm (p. 320), ajuste do êmbolo DC (p. 324-325). Medidas da carcaça estimadas pela largura do compartimento traseiro e pela foto da traseira; sem fotos úteis na web.",
  steps:[
    {t:"Carcaça do levante", d:"Carcaça (1) sobre o compartimento traseiro, com os bujões (2, 3).", refs:["1"]},
    {t:"Junta e fuso", d:"Junta (17), assento (33) e arruelas (12, 13); fuso da ligação superior (34) na base da mola 1.", refs:["1"]},
    {t:"Mola sensora", d:"Base da mola 2 no compartimento, mola sensora (16) e base da mola 1 com o fuso; porca na outra ponta, apertada à mão para tirar a folga (p. 324).", refs:["1"]},
    {t:"Calços", d:"Se sobrar folga entre a base da mola 2 e o compartimento, ponha calços de <em>0,1 a 5 mm</em>. Aperte o fuso segurando a porca: <em>70-80 Nm</em> (p. 324).", refs:["1"]},
    {t:"Compartimento", d:"Compartimento da mola (35) com o bujão (18), tampa (21), porca (20) e pino (28); monte o subconjunto na carcaça (p. 324).", refs:["1"]},
    {t:"Êmbolo de tração", d:"Êmbolo do apoio da conexão de tração (7, 31, 32) com retentor (8 a 10): <em>50-60 Nm</em> (p. 320). Ele deve entrar livre, com menos de 1 kg (p. 324).", refs:["1"]},
    {t:"Suporte da ligação superior", d:"Suporte (36) com pinos (25, 23), contrapinos e travas (22, 24, 26, 27) e chapa (15).", refs:["1"]}],
  build(P){
    const cast = () => M.cast(), red = () => M.red(), st = () => M.steel(), zinc = () => M.zinc();
    /* carcaça do levante (1) */
    { const o = new THREE.Group(), m = red();
      const base = mesh(extY(rrect(64, 58, 4), 2.2, .3), m); o.add(base);
      const body = rbox(48, 18, 40, 4, m); body.position.set(-3, 10, 0); o.add(body);
      o.add(cylZ(7, 58, m, 12, 13, 0));
      [-1,1].forEach(s=>{ o.add(cylZ(8, 4, m, 12, 13, s*27)); });
      const top = rbox(22, 4, 26, 1.5, m); top.position.set(-12, 20, 0); o.add(top);
      [[-14,8],[-14,-8],[-4,8],[-4,-8]].forEach(([x,z])=>o.add(cylY(1.4, 1, M.dark(), x, 22.4, z)));
      const valvePad = rbox(18, 3, 14, 1, m); valvePad.position.set(-10, -1.5, -16); o.add(valvePad);
      for(let i=0;i<7;i++){ const x = -28 + i*9.3; [-27,27].forEach(z=>o.add(cylY(1.2, .8, M.dark(), x, 2.6, z))); }
      const rear = rbox(6, 16, 18, 2, m); rear.position.set(24, 9, 0); o.add(rear);
      P("1", o, [0,0,0], [0,0,0]); }
    /* bujões (2, 3) */
    P("1", wrap(hexX(1.1, 1, zinc()), cylX(.7, 1.2, zinc(), -1.1)), [22,16,-15], [10,4,-14]);
    P("1", annX(1.15, .72, .2, M.color(0x2a2d30,.4,.5)), [21.4,16,-15], [6,4,-14]);
    /* conjunto da mola sensora, atrás (eixo X) */
    const MY = 8;
    P("1", wrap(mesh(extX((()=>{ const s = rrect(16, 16, 3); s.holes.push(circle(0,0,4)); [[-6,-6],[6,-6],[-6,6],[6,6]].forEach(([a,b])=>s.holes.push(circle(a,b,.6))); return s; })(), .15), M.gasket())), [27,MY,0], [8,0,0]);
    P("1", annX(4.6, 1.3, 1.2, st()), [27.4,MY,0], [14,0,0]);
    P("1", annX(3.4, 1.3, .3, zinc()), [28.8,MY,0], [18,0,0]);
    P("1", annX(3.4, 1.3, .3, zinc()), [29.3,MY,0], [21,0,0]);
    { const o = new THREE.Group(), m = st(); o.add(cylX(1.2, 26, m, 13)); o.add(annX(3.2, 1.2, 1.2, m, 0)); o.add(hexX(1.6, 1.4, m)); o.children[2].position.x = 26.5;
      P("1", o, [29.8,MY,0], [26,0,0]); }
    P("1", annX(2.0, 1.25, 9, st(), 0), [31.5,MY,0], [32,0,0]);
    { const sp = spring(4.2, .8, 13, 5, M.color(0x3d4245,.6,.4)); P("1", wrap(rot(sp, 0,0,-90)), [31.2,MY,0], [40,0,0]); }
    P("1", annX(5.2, 1.3, 1.4, st(), 0), [44.4,MY,0], [48,0,0]);
    /* compartimento da mola (35) com o suporte da ligação superior */
    { const o = new THREE.Group(), m = cast();
      o.add(annX(6.6, 5.4, 17, m, 0));
      const fl = mesh(extX((()=>{ const s = rrect(17, 17, 3); s.holes.push(circle(0,0,5.4)); return s; })(), 1.6, .2), m); o.add(fl);
      const cap = annX(6.6, 1.8, 1.8, m, 17); o.add(cap);
      [-1,1].forEach(s=>{ const e = mesh(extZ((()=>{ const p = poly([[2,-6.6],[18,-6.6],[24,-2],[24,3],[18,5],[2,5]]); p.holes.push(circle(20,0,1.6)); return p; })(), 2.2, .3), m); e.position.z = s*6 - 1.1; o.add(e); });
      P("1", o, [30,MY,0], [60,0,0]); }
    P("1", wrap(hexX(1.4, 1.5, zinc())), [58,MY,0], [76,0,0]);
    P("1", annX(3.0, 1.3, .6, st(), 0), [47.8,MY,0], [70,0,0]);
    /* pino do terceiro ponto (25), trava e chapa (15) */
    { const o = wrap(cylZ(1.55, 18, st()), cylZ(2.3, 1, st(), 0, 0, 9.3)); o.add(cylX(.3, 4, st(), 0, 0, -8.5));
      P("1", o, [50,MY,0], [80,10,0]); }
    P("1", wrap(torus(1.6, .18, zinc(), "x"), cylZ(.18, 3, zinc(), 0, 1.6, 0)), [50,MY,-9.6], [80,10,-12]);
    { const s = rrect(9, 6, 1); s.holes.push(circle(-2.5,0,.7)); s.holes.push(circle(2.5,0,.7));
      P("1", wrap(mesh(extZ(s, .5, .05), st())), [36,MY-8,7.5], [60,-14,10]); }
    /* êmbolo do apoio da conexão de tração (7), mola (8), bucha (9), anel O (10) */
    { const o = wrap(cylX(1.1, 9, st(), -4.5), hexX(1.6, 1.4, st())); P("1", o, [24,MY+11,10], [6,20,14]); }
    P("1", wrap(rot(spring(.9, .14, 4, 7, M.steel()), 0,0,90)), [22,MY+11,10], [-2,20,14]);
    P("1", annX(1.5, 1.12, 2, M.bronze(), -2), [24,MY+11,10], [12,20,14]);
    P("1", torus(1.2, .14, M.rubber(), "x"), [24.6,MY+11,10], [16,20,14]);
    P("1", wrap(cylX(.45, 3.5, st(), -1.75)), [21,MY+11,10], [-8,20,14]);
  }});
