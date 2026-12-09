/* caixa de ferramentas */
REG({ id:"1d4f9e27-6b4a-43ed-a7f8-1adddf532464",
  onde:"Lado esquerdo do trator, presa por um suporte em cantoneira na lateral da estrutura, abaixo da plataforma do operador (posição mais provável pelo desenho; o suporte encosta na lateral e a caixa fica para fora).",
  cam:[-.8,.65,1.4],
  fonte:"O Manual de Serviço não traz este conjunto (só cita a caixa de ferramentas na p. 28, sobre o uso do macaco). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte na estrutura", d:"Encoste o suporte (3) na lateral do trator, alinhando os dois furos lisos da ponta.", refs:["3"]},
    {t:"Fixar o suporte", d:"Em cada furo: arruela lisa grossa (6), arruela de pressão M16 (4) e parafuso M16 x 40 (1). Aperte por igual.", refs:["6","4","1"]},
    {t:"Caixa no suporte", d:"Apoie a caixa de ferramentas (2) na aba do suporte, com a tampa abrindo para fora.", refs:["2"]},
    {t:"Fixar a caixa", d:"Por dentro da caixa, dois parafusos flangeados M12 x 25 (5) atravessam o fundo e rosqueiam nos furos roscados do suporte.", refs:["5"]}],
  build(P){
    const zinc = M.zinc();
    /* 3: suporte em cantoneira (chapa vertical + aba inferior) */
    { const o = new THREE.Group(), m = M.dark();
      const s = poly([[-40,-7],[-36,-9],[32,-9],[32,4],[22,9],[-18,9],[-24,6],[-40,6]]);
      s.holes.push(circle(-36,1.5,.85)); s.holes.push(circle(-31,2,1.8)); s.holes.push(circle(-26,1.5,.85));
      s.holes.push(circle(-5,-4,.6)); s.holes.push(circle(25,-4,.6));
      o.add(mesh(extZ(s, .5, .05), m));
      const f = mesh(extY(rrect(66, 5, .6, -3, -2.5), .5, .05), m); f.position.y = -9.5; o.add(f);
      o.add(box(66, .8, .8, m, -3, -9.1, .4));
      P("3", o, [0,0,0], [0,0,0]); }
    /* 2: caixa de ferramentas (chapa preta com pintura epóxi, cantos arredondados, tampa com aba e trinco) */
    { const o = new THREE.Group(), m = M.color(0x1e2022,.3,.5), L = 50, H = 18, D = 16;
      o.add(place(rbox(L, H-1.2, D, .9, m), 0, -.6, D/2));
      /* vincos de reforço na frente e nas pontas */
      [-3.5, 2.5].forEach(y=>o.add(place(rbox(L-6, 1.1, .6, .25, m), 0, y-.6, D+.05)));
      [1,-1].forEach(sd=>o.add(place(rbox(.6, H-6, D-5, .25, m), sd*(L/2+.05), -1.2, D/2)));
      /* tampa */
      const lid = place(rbox(L+.8, 2.6, D+.8, .7, m), 0, H/2-.9, D/2); o.add(lid);
      o.add(place(rbox(L-4, .5, D-4, .2, m), 0, H/2+.55, D/2));
      o.add(cylX(.4, L, M.steel(), 0, H/2-.6, -.2));
      [-L/2+6, L/2-6].forEach(x=>o.add(box(4, 1.4, .3, M.steel(), x, H/2-1.2, -.35)));
      /* trinco com furo para cadeado */
      const tab = rrect(4, 3.2, .6); tab.holes.push(circle(0,.4,.5));
      const tb = mesh(extZ(tab, .25, .05), zinc); tb.position.set(0, H/2-1.6, D+.45); o.add(tb);
      o.add(place(rbox(2.8, 1, .8, .2, zinc), 0, H/2-3.4, D+.3));
      P("2", o, [5,0.5,0.5], [0,0,22]); }
    /* 1, 4, 6: fixação do suporte (M16) */
    [-36,-26].forEach(x=>{ const y = 1.5;
      P("6", washer(V(0,0,1), 1.67, .84, .635, zinc), [x,y,.82], [0,0,6]);
      P("4", torus(1.07, .17, M.dark(), "z"), [x,y,1.32], [0,0,9]);
      P("1", bolt(V(0,0,-1), .8, 4, zinc, 1.2), [x,y,1.5], [0,0,13]); });
    /* 5: parafusos flangeados M12 por dentro da caixa */
    [-5,25].forEach(x=>{ const o = bolt(V(0,0,-1), .6, 2.5, zinc, .95);
      const g = wrap(o, cylZ(1.25, .25, zinc, 0, 0, .12));
      P("5", g, [x,-4,.65], [0,0,42]); });
  }});
