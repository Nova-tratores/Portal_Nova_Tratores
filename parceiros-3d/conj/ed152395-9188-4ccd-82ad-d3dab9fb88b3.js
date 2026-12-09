/* Subconjunto seletor da TDP 3 velocidades — 6075 P1 (6075G48) */
REG({ id:"ed152395-9188-4ccd-82ad-d3dab9fb88b3", modelo:"P1",
  onde:"Na carcaça da TDP, na traseira do trator: alavanca do lado de fora e, por dentro, o eixo oscilante que move o garfo seletor 540 / 540E / reversão.",
  cam:[-.6,.5,1.2],
  fonte:"Desenho 6075G48 do catálogo P1 (a carcaça do desenho não é peça desta lista). O manual (Linha 6000) descreve o câmbio da TDP de duas marchas, parecido com este: esfera de 8 mm, mola, anéis nas ranhuras e torque de 20 a 24 Nm no parafuso M8 da placa de câmbio (p. 291-292). Este conjunto de 3 velocidades não tem página própria: torque citado só como referência, conferir.",
  numDesenho:{"A1":"1","A3":"2","A5":"3","A11":"4","A2":"5","A7":"6","A4":"7","A6":"8","A10":"9","A8":"10","A12":"11","A9":"12"},
  steps:[
    {t:"Trilho e garfo", d:"Passe o seletor (A1) pela carcaça e pelo garfo seletor (A3). Trave a ponta com o anel elástico (A4) bem assentado na ranhura.", refs:["A1","A3","A4"]},
    {t:"Detente", d:"Esfera de 8 mm (A5) e mola (A11) no furo de cima; feche com o bujão 1/8\" NPTF (A12) com veda-rosca. Confira os três cliques das posições.", refs:["A5","A11","A12"]},
    {t:"Eixo oscilante", d:"Eixo oscilante interno (A2) pela lateral, com o pino composto (A8) ligando ao garfo.", refs:["A2","A8"]},
    {t:"Vedação", d:"Vedador de óleo (A7) e arruela trava (A6) no eixo, do lado de fora.", refs:["A7","A6"]},
    {t:"Alavanca", d:"Articulação da TDP (A10) no eixo, presa com o parafuso M8x12 (A9). Referência do manual para o M8 da TDP de duas marchas: <em>20 a 24 Nm</em> (p. 292, conferir).", refs:["A10","A9"]}],
  build(P){
    const st = () => M.steel(), cast = M.cast(), zinc = M.zinc();
    /* seletor (1): trilho com 3 canais de detente */
    { const o = new THREE.Group();
      o.add(cylX(1.0, 20, st(), 0));
      [-1.5,0,1.5].forEach(x=>o.add(cylX(.82, .7, M.dark(), x+1)));
      o.add(cylX(.9, .3, M.dark(), -9.2));
      o.add(box(2, .5, 1.4, st(), 9.4, .75, 0));
      P("A1", o, [0,0,0], [-14,0,0]); }
    P("A4", wrap(mesh(extX((()=>{ const s = new THREE.Shape(); s.absarc(0,0,1.25,.4,Math.PI*2-.4,false); s.absarc(0,0,.9,Math.PI*2-.5,.5,true); s.closePath(); return s; })(), .15), M.dark())), [-9.3,0,0], [-28,0,0]);
    /* garfo seletor (2) */
    { const o = new THREE.Group();
      o.add(rbox(3.4, 2.8, 2.8, .4, cast));
      const s = new THREE.Shape(); const cy = -8.5, ro = 6.2, ri = 5.2;
      s.moveTo(-1.2, -1.2); s.lineTo(1.2, -1.2); s.lineTo(1.0, cy+ro-.2);
      s.absarc(0, cy, ro, Math.PI/2-.2, -.35, true); s.absarc(0, cy, ri, -.35, Math.PI+.35, true); s.absarc(0, cy, ro, Math.PI+.35, Math.PI/2+.2, true); s.closePath();
      const f = mesh(extX(s, 1.2, .12), cast); f.position.x = -.6; o.add(f);
      [-1,1].forEach(sd=>{ const a = sd<0 ? Math.PI+.35 : -.35; o.add(box(1.6, 1, 1, M.bronze(), 0, cy+Math.sin(a)*5.7, -Math.cos(a)*5.7)); });
      P("A3", o, [1,0,0], [1,0,0]); }
    /* detente */
    P("A5", sphere(.4, st()), [1,1.35,0], [1,9,0]);
    P("A11", spring(.35, .07, 2.6, 8, M.dark()), [1,1.75,0], [1,11,0]);
    P("A12", wrap(hexY(.75, .6, st()), cylY(.55, .8, st(), 0, -.6, 0)), [1,4.8,0], [1,15,0]);
    /* eixo oscilante (5) com braço interno */
    { const o = new THREE.Group();
      o.add(cylZ(1.0, 12, st(), 0, 0, 0));
      const arm = rbox(1.6, 4, 1.4, .3, st()); arm.position.set(-1.4, -1.6, -5.4); arm.rotation.z = .4; o.add(arm);
      o.add(box(.5, 1.6, 1.6, st(), 0, 0, 6.6));
      P("A2", o, [3.5,2.5,6], [3.5,2.5,16]); }
    P("A8", wrap(cylZ(.4, 2.4, zinc), cylZ(.25, 2.5, M.dark())), [1.2,1,.6], [1.2,-4,-6]);
    P("A7", wrap(annZ(1.7, 1.02, .9, M.rubber()), annZ(1.75, 1.5, .9, st())), [3.5,2.5,10.2], [3.5,2.5,24]);
    P("A6", wrap(annZ(1.9, 1.02, .2, zinc)), [3.5,2.5,11.4], [3.5,2.5,28]);
    /* articulação (9) */
    { const o = new THREE.Group();
      const s = new THREE.Shape(); s.absarc(0,0,1.8,Math.PI*.15,Math.PI*1.05,false); s.lineTo(-1.2,-5.5); s.absarc(0,-5.5,1.1,Math.PI,0,false); s.lineTo(1.6,-.8); s.closePath();
      s.holes.push(circle(0,0,1.02)); s.holes.push(circle(0,-5.5,.45));
      o.add(mesh(extZ(s, 1.0, .12), cast));
      o.add(box(.8, 1.2, 1.0, cast, 2.0, .4, .5));
      P("A10", o, [3.5,2.5,11.6], [3.5,2.5,32]); }
    P("A9", bolt(V(-1,0,0), .4, 2.4, zinc, .7), [6.2,3.2,12.1], [9,3.2,38]);
  }});
