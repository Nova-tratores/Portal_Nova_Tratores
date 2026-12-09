/* rele pisca */
REG({ id:"adb5f22a-bfd7-414a-beb5-bbc7e9b5ecb5", onde:"Atrás do painel de instrumentos, na chapa de suporte presa à parede lateral sob o painel; os relés ficam voltados para o lado esquerdo (+Z), que é o lado de acesso.", cam:[.5,.6,1.4],
  fonte:"O Manual de Serviço não traz a montagem deste conjunto (p. 367 só informa que os indicadores de curva piscam 60-120 vezes por minuto e que acima de 140 há lâmpada queimada; p. 384 e 386 citam a unidade intermitente na resolução de problemas). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Chapa de suporte", d:"Chapa do suporte do relé (2) presa no painel, com as janelas para os conectores.", refs:["2"]},
    {t:"Suporte em Z", d:"Suporte (5) na chapa com o parafuso flangeado M6 (4) de baixo.", refs:["5","4"]},
    {t:"Relé do pisca", d:"Relé do pisca (3) preso pela orelha no suporte (5) com o outro parafuso M6 (4) e a porca.", refs:["3","4"]},
    {t:"Temporizador de calor", d:"Temporizador de calor (6) na chapa com o parafuso M6x10 (1).", refs:["6","1"]},
    {t:"Teste", d:"Ligue o pisca: o indicador deve piscar <em>60-120 contagens/minuto</em>; acima de <em>140 por minuto</em> há lâmpada que não funciona (p. 367).", refs:["3"]}],
  build(P){
    const st = M.zinc(), pl = M.plastic();
    /* 2: chapa com janelas e aba dobrada */
    { const o = new THREE.Group();
      const s = rrect(12, 16, .6);
      [[-2.5,4,2.4],[2,4,2.4],[2,-1,2.4],[-2.5,-1,2.4]].forEach(([x,y,w])=>s.holes.push(poly([[x-w/2,y-w/2],[x+w/2,y-w/2],[x+w/2,y+w/2],[x-w/2,y+w/2]])));
      [[-4.3,-5.5],[3.6,-5.5]].forEach(([x,y])=>s.holes.push(poly([[x-.3,y-.9],[x+.3,y-.9],[x+.3,y+.9],[x-.3,y+.9]])));
      o.add(mesh(extZ(s, .2), M.sheet()));
      o.add(box(.2, 16, 1.6, M.sheet(), 6.1, 0, -.7)); o.add(box(1.6, 16, .2, M.sheet(), 6.9, 0, -1.4));
      P("2", o, [0,0,0], [0,0,0]); }
    /* 6: temporizador de calor com 3 lâminas e orelha */
    { const o = new THREE.Group();
      o.add(box(3.6, 4.2, 3.0, pl, 0, 0, 0));
      [[-.9,.6],[0,-.6],[.9,.6]].forEach(([x,z])=>o.add(box(.65, 1.2, .1, M.brass(), x, 2.7, z)));
      o.add(box(1.6, 1.6, .2, st, 2.4, -1.4, -1.3));
      P("6", o, [1.5,-4.5,1.7], [2,-5,9]); }
    P("1", wrap(bolt(V(0,0,-1), .3, 1.0, M.zinc(), .55)), [3.9,-5.9,.5], [2,-5,16]);
    /* 5: suporte em Z */
    { const o = new THREE.Group(), m = M.color(0x5b6166,.5,.5);
      const f1 = rrect(2.6, 2.6, .5); f1.holes.push(circle(0,0,.35));
      const a = mesh(extZ(f1, .25), m); a.position.set(0,0,0); o.add(a);
      o.add(box(2.6, .25, 3.0, m, 0, 1.3, 1.5));
      const b = mesh(extZ(f1, .25), m); b.position.set(0, 2.6, 2.75); o.add(b);
      P("5", o, [-3,2,.2], [-7,0,8]); }
    /* parafusos 4; a porca do parafuso de cima vai junto */
    P("4", wrap(bolt(V(0,0,-1), .3, 1.2, M.zinc(), .55)), [-3,2,.45], [-7,0,13]);
    P("4", wrap(bolt(V(0,0,-1), .3, 1.6, M.zinc(), .55), place(nut(V(0,0,1), .3, .5, M.zinc()), 0, 0, -1.15)), [-3,4.6,3.65], [-9,5,23]);
    /* 3: relé do pisca com conector em cima e orelha dobrada */
    { const o = new THREE.Group();
      o.add(box(4.2, 6.0, 3.2, pl, 0, 0, 1.6));
      const c = box(2.4, 1.4, 1.8, pl, .3, 3.7, 1.6); o.add(c);
      [-.6,0,.6].forEach(x=>o.add(box(.15, .9, .5, M.brass(), .3+x, 3.9, 1.6)));
      const t = rrect(2.4, 3.0, .5); t.holes.push(circle(0,0,.35)); const tb = mesh(extZ(t, .2), st); o.add(tb); tb.position.set(-3.1, -1.2+ .0, 0);
      o.add(box(1.2, 3.0, .2, st, -2.0, -1.2, .1));
      P("3", o, [0,5.8,3.45], [-9,5,16]); }
  }});
