/* tirantes do controle de tração (DC) */
REG({ id:"b13b14b4-a970-432c-b56d-090b8e3cee35",
  onde:"Dentro da carcaça do levante hidráulico, sob a tampa: o êmbolo (6) sai pela parede traseira até a manivela do 3º ponto, e os tirantes levam o movimento até a válvula de controle à frente.",
  cam:[.9,.6,1.2],
  fonte:"Pontos de verificação e ajuste do controle de tração (DC): Manual de Serviço Linha 6000, p. 324-325. Funcionamento: p. 305. A ordem das peças segue o desenho do catálogo.",
  steps:[
    {t:"Apoio e êmbolo", d:"Apoio do êmbolo (12) na parede traseira da carcaça. O conjunto do êmbolo (6), com vedador (15) e o-ring (16), deve entrar livremente no apoio: <em>(&lt;1 kg)</em>.", refs:["12","6","15","16"]},
    {t:"Presilha de ligação", d:"Presilha (17) na ponta do êmbolo com o pino (9) e contrapino (8).", refs:["17","9","8"]},
    {t:"Tirante e mola de retorno", d:"Tirante de profundidade (2) dentro da mola de retorno (11). Comprimento da mola de retorno de tração: <em>196 mm</em>.", refs:["2","11"]},
    {t:"Placa de cobertura", d:"Placa de cobertura inferior (14) apoia a mola; mola do sensor de sensibilidade (13) enganchada.", refs:["14","13"]},
    {t:"Atuador e rolo", d:"Atuador (5) e rolo de ligação (1) no parafuso pivô (18) com a arruela Dowty (7) e contrapino (8). Garanta rotação livre das articulações.", refs:["5","1","18","7","8"]},
    {t:"Tirante atuador", d:"Tirante atuador (4) entre o atuador e o tirante de profundidade, com anéis trava (10) e contrapinos (8). Ângulo entre o virabrequim DC e a manivela da alavanca DC: <em>98 graus</em>.", refs:["4","10","8"]},
    {t:"Corrente de segurança", d:"Corrente de segurança (3): confira o comprimento e que não dobre ao girar o braço de elevação.", refs:["3"]},
    {t:"Ajuste do êmbolo DC", d:"Alavanca de tração na posição mais baixa; leve até a marca <em>“5”</em> (centro do setor “4”) e ajuste o parafuso do êmbolo DC para começar a elevar. Trave com a porca.", refs:["6","12"]}],
  build(P){
    const T = THREE, st = M.steel(), zn = M.zinc(), ct = M.cast(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    /* 12 apoio do êmbolo: sextavado com pescoço roscado */
    { const o = G(hexX(2.9, 2.6, st), cylX(2.1, 2.6, st, -2.4, 0, 0)); o.children[0].position.x = .6; o.add(annX(1.6, 1.3, .1, dk, 1.85, 0, 0));
      const [g,c] = C(o); P("12", g, [40,0,0], [26,0,0]); }
    P("15", annX(1.8, 1.27, .9, M.rubber()), [36.6,0,0], [18,0,0]);
    P("16", torus(.875, .11, M.rubber(), "x"), [37.8,0,0], [14,0,0]);
    /* 6 êmbolo */
    { const o = G(lathe([[0,0],[1.25,0],[1.25,15],[1.0,15.3],[1.0,16.3],[1.25,16.6],[1.25,18],[.9,18.4],[0,18.4]], st));
      o.children[0].rotation.z = -Math.PI/2;
      o.add(box(2.4, 2.4, 2.2, st, -.2, 0, 0)); o.add(cylZ(.34, 2.5, dk, -.2, 0, 0));
      [5,9].forEach(x=>o.add(torus(1.26, .04, dk, "x")) && (o.children[o.children.length-1].position.x = x));
      const [g,c] = C(o); P("6", g, [25.7,0,0], [10,0,0]); }
    /* 17 presilha de ligação (luva com rasgo) */
    { const o = G(annX(1.3, 1.0, 8, st, 0, 0, 0), box(2.5, .3, 2.7, dk, 6.5, 1.15, 0));
      o.add(cylZ(.36, 2.8, dk, 7.0, 0, 0)); o.add(box(.6, 2.6, .8, st, 8, 0, 0));
      const [g,c] = C(o); P("17", g, [12.2,0,0], [4,0,0]); }
    P("9", G(cylZ(.32, 3.4, zn, 0, 0, -1.7), cylZ(.5, .3, zn, 0, 0, .15)), [16,0,1.4], [6,0,7]);
    P("8", rot(cotter(1.9, .3, zn), 90, 0, 0), [16,0,-2.1], [6,0,-6]);
    /* 2 tirante de profundidade */
    { const o = G(cylX(.8, 38, st, -9.5, 0, 0), box(1.2, 5, 3, st, -28, 0, 0));
      { const s = rrect(8, 2.2, 1.1, 0, 0); s.holes.push(circle(-2.9,0,.55)); const m = mesh(extY(s, .8), st); m.position.set(-32.5,-.4,0); o.add(m); }
      o.add(cylZ(.22, 1.7, dk, 9.1, 0, 0));
      const [g,c] = C(o); P("2", g, c, [-4,0,0]); }
    P("8", cotter(1.9, .3, zn), [9.1,1.4,0], [0,5,0]);
    P("11", rot(spring(1.5, .3, 19.6, 13, M.color(0x3a4044,.6,.4)), 0, 0, -90), [-12,0,0], [-1,0,0]);
    /* 13 mola do sensor de sensibilidade com ganchos */
    { const o = G(rot(spring(.45, .07, 10, 22, zn), 0, 0, -90));
      o.add(tube([[0,0,0],[-2,.3,0],[-7,.6,0],[-7.6,.9,0],[-7.2,1.2,0]], .07, zn));
      o.add(tube([[10,0,0],[11,.2,0],[11.5,.6,0],[11.2,.9,0]], .07, zn));
      const [g,c] = C(o); P("13", g, [-14,-2.4,4.2], [-2,-4,6]); }
    /* 14 placa de cobertura inferior (cantoneira) */
    { const m = M.paint(), o = new T.Group();
      { const s = rrect(4, 8, .5); s.holes.push(circle(0,2.4,.55)); s.holes.push(circle(0,-2.4,.55)); o.add(place(mesh(extY(s, .5), m), 0, -4.5, 0)); }
      o.add(box(.5, 5, 2.4, m, -1.7, -1.8, 0)); o.add(cylX(.4, .6, dk, -1.7, -.6, 0));
      const [g,c] = C(o); P("14", g, [-1,-2.3,0], [0,-8,0]); }
    /* 4 tirante atuador (vertical) */
    { const s = rrect(2.4, 14, 1.2); s.holes.push(circle(0,5.8,.4)); s.holes.push(circle(0,-5.8,.4));
      const o = G(mesh(extZ(s, .6, .05), st), cylZ(.4, 2.2, st, 0, 5.8, .9), cylZ(.4, 2.2, st, 0, 1.5, 1.0));
      const [g,c] = C(o); P("4", g, [-30.6,6.5,-2.0], [-3,6,-9]); }
    P("8", rot(cotter(1.9, .3, zn), 90, 0, 0), [-30.6,.7,-3.0], [-6,4,-12]);
    P("10", torus(.32, .07, zn, "z"), [-30.6,12.3,-.4], [-3,10,-12]);
    P("10", torus(.32, .07, zn, "z"), [-30.6,8.0,-.3], [-5,6,-12]);
    /* 5 atuador (placa) */
    { const sh = poly([[-2,9],[2,9],[3.6,4],[3.2,-4],[1.5,-6],[-.3,-5],[-1.8,-6],[-2.2,-2],[-3.2,6]]);
      sh.holes.push(circle(-.8,7.2,.42)); sh.holes.push(circle(.6,-1.5,1.0));
      const o = G(mesh(extZ(sh, .8, .05), st)); o.add(cylZ(.4, 2, st, -.8, 7.2, -.6));
      const [g,c] = C(o); P("5", g, [-30.2,10.6,-.9], [-2,10,-5]); }
    P("8", rot(cotter(1.9, .3, zn), 90, 0, 0), [-31,15.2,-1.8], [-4,16,-10]);
    /* 1 rolo de ligação: placa com rolo e cubo */
    { const sh = poly([[-3,4.5],[-1,5],[1.5,3],[3.5,2.6],[4,-.6],[2.8,-3.5],[0,-4.2],[-2.5,-2.6],[-3.6,1]]);
      sh.holes.push(circle(0,0,1.0)); sh.holes.push(circle(-1.5,2.8,.5));
      const o = G(mesh(extZ(sh, .7, .05), st), annZ(1.6, 1.0, 1.6, st, 0, 0, .7), cylZ(1.5, 2, M.color(0x9aa2a6,.7,.3), 2.2, -2.6, -2));
      o.add(cylZ(.6, 1.2, st, -2.4, -1.3, .7));
      const [g,c] = C(o); P("1", g, [-28.5,10.6,1.4], [0,12,3]); }
    P("7", G(annZ(1.25, .65, .15, st, 0, 0, 0), annZ(.95, .62, .25, M.rubber(), 0, 0, .1)), [-28.5,11.2,4.6], [0,12,8]);
    P("18", G(hexZ(1.6, 1.0, st), cylZ(.62, 7.2, st, 0, 0, -4.1), cylZ(.9, 1.2, st, 0, 0, -1.1)), [-28.5,11.2,5.4], [0,12,13]);
    P("8", rot(cotter(1.9, .3, zn), 0, 0, 0), [-28.5,12.3,-2.3], [0,16,-9]);
    /* 3 corrente de segurança */
    { const o = new T.Group(), m = zn, a = V(-34.5,-.6,-3.2), b = V(-24,-15,-3.2), n = 11;
      for(let i=0;i<n;i++){ const p = a.clone().lerp(b, (i+.5)/n); const t = mesh(new T.TorusGeometry(.7, .18, 8, 18), m); t.scale.set(1.5,1,1);
        t.position.copy(p); t.rotation.z = Math.atan2(b.y-a.y, b.x-a.x); if(i%2) t.rotation.x = Math.PI/2; o.add(t); }
      const s = rrect(3.6, 1.4, .7); s.holes.push(circle(-1.1,0,.4)); const e = mesh(extZ(s, .4), st); e.position.set(-35.2,.3,-3.4); e.rotation.z = -.9; o.add(e);
      o.add(place(rot(box(4, 1.6, 1.2, st), 0, 0, -54), -22.8,-16.7,-3.2)); o.add(place(rot(box(2,1.6,.4,dk),0,0,-54), -22,-17.8,-3.2));
      const [g,c] = C(o); P("3", g, c, [-6,-6,-8]); }
  }});
