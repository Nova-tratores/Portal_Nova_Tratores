/* exaustão */
REG({ id:"21a87794-a757-4a1f-bcdf-4940ffbbd865",
  onde:"Lado esquerdo do cabeçote (p. 102: coletor de escape de ferro fundido no lado esquerdo, por pinos e porcas). Assumido: flange do tubo EGR na ponta dianteira do coletor e saída principal para o abafador em cima.",
  cam:[-.55,1.0,.75],
  fonte:"Coletor de escape: Manual de Serviço Linha 6000, p. 102 e 103 (junta usada deve ser descartada). Ligação do tubo de entrada do EGR no coletor: p. 148. Torques: tabela da p. 79 (leitura na ordem dos itens).",
  steps:[
    {t:"Prisioneiros do EGR", d:"Rosqueie os prisioneiros (2) no flange do EGR do coletor. Pino do coletor de escape: <em>13 +/- 2</em> Nm (tabela da p. 79).", refs:["2"]},
    {t:"Juntas novas", d:"Coloque juntas novas (4) nos prisioneiros de cada janela do cabeçote. A junta usada deve ser descartada (p. 103).", refs:["4"]},
    {t:"Coletor", d:"Encaixe o coletor de escape (1) nos prisioneiros do cabeçote, com as janelas alinhadas às juntas. Antes, limpe e verifique se há rachaduras e distorções (p. 102).", refs:["1"]},
    {t:"Porcas", d:"Porcas Cleveloc (5), apertando do centro para as pontas. Porcas do coletor de escape: <em>25 +/- 3</em> Nm (tabela da p. 79).", refs:["5"]},
    {t:"Junta do tubo EGR", d:"Junta metálica (3) no flange do EGR; o tubo de entrada do EGR vai com arruela lisa e porcas autotravantes e é o último a receber torque na sequência do EGR (p. 148).", refs:["3"]}],
  build(P){
    const CX = [-17.4,-5.8,5.8,17.4], cast = M.color(0x5f5a55,.45,.7), EXM = 13;
    const portShape = (w,h) => { const s = rrect(w, h, .9); return s; };
    const holesP = [[-2.0,2.6],[2.0,-2.6]];
    /* coletor */
    { const o = new THREE.Group();
      CX.forEach(x=>{
        const f = portShape(5.6, 6.8); f.holes.push(rrect(3.0, 3.8, .7)); holesP.forEach(([a,b])=>f.holes.push(circle(a,b,.48)));
        const fm = mesh(extZ(f, 1.5, .08), cast); fm.position.set(x,0,0); o.add(fm);
        const r = rrect(4.2, 4.8, 1.4); r.holes.push(rrect(3.0, 3.6, 1.0));
        const rm = mesh(extZ(r, 4.2), cast); rm.position.set(x,0,1.5); o.add(rm);
        o.add(sphere(2.5, cast, x, 0, 6.4)); });
      o.add(cylX(2.6, 37.6, cast, -2.4, 0, 6.6));
      o.add(sphere(2.6, cast, 17.4, 0, 6.6));
      /* bocal e flange do EGR (frente) */
      o.add(cylX(1.9, 2.4, cast, -22.2, 0, 6.6));
      { const s = rrect(8.0, 3.8, 1.9); s.holes.push(circle(0,0,1.25)); [2.8,-2.8].forEach(a=>s.holes.push(circle(a,0,.42)));
        const fl = mesh(extX(s, 1.2, .06), cast); fl.position.set(-24.6,0,6.6); o.add(fl); }
      /* saída principal em cima */
      o.add(cylY(2.4, 4.5, cast, -11.6, 3.6, 6.6, 2.7));
      { const s = new THREE.Shape(); [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+Math.PI/2; s.absarc(Math.cos(a)*3.0, Math.sin(a)*3.0, 1.2, a-Math.PI/3, a+Math.PI/3, false); });
        s.closePath(); s.holes.push(circle(0,0,2.0)); [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+Math.PI/2; s.holes.push(circle(Math.cos(a)*3.0, Math.sin(a)*3.0, .45)); });
        const fl = mesh(extY(s, 1.0, .06), cast); fl.position.set(-11.6,5.9,6.6); o.add(fl); }
      /* bossa fundida em cima */
      o.add(box(5.5, 1.4, 3.0, cast, 11.6, 2.6, 6.6));
      P("1", o, [0,0,0], [0,0,EXM]); }
    /* juntas das janelas */
    CX.forEach(x=>{ const s = new THREE.Shape(); s.moveTo(-2.8,-3.4); s.lineTo(1.2,-3.4); s.absarc(2.0,-2.6,1.0,-Math.PI*.75,Math.PI*.25,false); s.lineTo(2.8,3.4);
      s.lineTo(-1.2,3.4); s.absarc(-2.0,2.6,1.0,Math.PI*.25,Math.PI*1.25,false); s.lineTo(-2.8,-3.4);
      s.holes.push(rrect(3.4, 4.2, .8)); holesP.forEach(([a,b])=>s.holes.push(circle(a,b,.48)));
      P("4", mesh(extZ(s, .15), M.color(0x9aa0a4,.7,.4)), [x,0,-.18], [0,0,5]); });
    /* porcas Cleveloc */
    CX.forEach(x=>holesP.forEach(([a,b])=>{
      const n = wrap(nut(V(0,0,1), .4, .8, M.zinc()), cylZ(1.0, .2, M.zinc(), 0, 0, -.45));
      P("5", n, [x+a,b,2.05], [0,0,EXM+7]); }));
    /* prisioneiros e junta do EGR */
    [2.8,-2.8].forEach(a=>{ const st = wrap(cylX(.4, 3.8, M.zinc()), cylX(.42,.15, M.dark(), -.2));
      P("2", st, [-25.5,0,6.6-a], [-10,0,EXM]); });
    { const s = rrect(8.0, 3.8, 1.9); s.holes.push(circle(0,0,1.3)); [2.8,-2.8].forEach(a=>s.holes.push(circle(a,0,.45)));
      const g = mesh(extX(s, .15), M.color(0x9aa0a4,.7,.4)); g.position.x = -.15;
      P("3", wrap(g), [-24.6,0,6.6], [-6,0,EXM]); }
  }});
