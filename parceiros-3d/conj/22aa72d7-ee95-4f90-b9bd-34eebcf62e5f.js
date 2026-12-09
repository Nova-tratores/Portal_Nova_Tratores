/* trocador de calor de óleo - 6075 P1 */
REG({ id:"22aa72d7-ee95-4f90-b9bd-34eebcf62e5f", modelo:"P1",
  onde:"Lateral direita do bloco do motor: suporte do filtro preso no bloco, arrefecedor de placas embaixo dele e o filtro de óleo pendurado por baixo; filtro centrífugo em cima.",
  cam:[-.8,.35,-1.3],
  fonte:"Torques: Manual de Serviço Linha 6000, p. 80 (suporte do filtro de óleo: parafusos 25 ± 3 Nm, filtro de óleo 10 ± 1 Nm, plugue de conexão do resfriador de óleo 10 ± 1 Nm) e p. 81 (resfriamento: tubo do cárter para o resfriador 10 ± 1 Nm, suporte do tubo do resfriador para a bomba d'água 25 ± 3 Nm, parafuso de suporte do resfriador de óleo 23 ± 1 Nm, grampo da mangueira no resfriador e bomba d'água 5 ± 1 Nm). A tabela do manual é um texto corrido e as colunas se misturam: conferir no manual impresso. Circuito do óleo e da água: p. 99, 101 e 135. Desenho do catálogo P1 sem números nas peças; A8 e A9 (\"não pode ser trocado separado\") foram postos nos parafusos banjo/arruelas e na junta do flange do tubo, que não têm código próprio na lista (posição presumida).",
  numDesenho:{"A1":"2","A3":"11","A4":"16","A5":"3","A6":"18","A10":"10","A14":"22","A15":"1","A16":"5","A17":"6","A18":"9","A20":"8","A21":"23"},
  steps:[
    {t:"Junta e suporte", d:"Junta nova (A12) na face do bloco e suporte do filtro de óleo (A17) com os parafusos longos (A6) e o parafuso (A16): <em>25 ± 3 Nm</em> (p. 80, conferir). Bujões (A4) nos furos laterais.", refs:["A12","A17","A6","A16","A4"]},
    {t:"Arrefecedor de placas", d:"Junta (A19) e arrefecedor de 12 placas (A1) por baixo do suporte, preso pelo bujão de ligação (A20): <em>10 ± 1 Nm</em> (p. 80).", refs:["A19","A1","A20"]},
    {t:"Filtro de óleo", d:"Unte a borracha e rosqueie o filtro (A15) no bujão de ligação. Tabela: <em>10 ± 1 Nm</em> (p. 80, conferir).", refs:["A15"]},
    {t:"Tubos de água", d:"Junta (A9) e tubo do cárter ao resfriador (A5) com os parafusos (A2): <em>10 ± 1 Nm</em>. Tubo do resfriador para a bomba d'água (A7): suporte <em>25 ± 3 Nm</em> (p. 81, conferir).", refs:["A9","A5","A2","A7"]},
    {t:"Mangueiras", d:"Mangueira de entrada de água (A13) e mangueiras do resfriador (A11) com as abraçadeiras de mola (A3). Grampos: <em>5 ± 1 Nm</em> (p. 81).", refs:["A13","A11","A3"]},
    {t:"Filtro centrífugo", d:"Junta (A18), cabeçote do filtro centrífugo (A10), anel O do rotor (A22) e cobertura (A21).", refs:["A18","A10","A22","A21"]},
    {t:"Tubo de lubrificação", d:"Tubo de lubrificação (A14) com os parafusos banjo e arruelas (A8). Ligue o motor e confira vazamentos.", refs:["A14","A8"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const cast = M.cast(), alu = M.alu(), zinc = M.zinc(), steel = M.steel();
    const clampS = (r, axis) => { const g = new THREE.Group(); g.add(torus(r, .12, zinc, axis)); const t = box(.6,.9,.6, zinc); t.position.set(0, r+.4, 0); g.add(t); return g; };
    /* junta da face do bloco (A12) e suporte (A17) */
    { const s = rrect(15, 12, 2); s.holes.push(circle(-3,1,1.6)); s.holes.push(circle(3,1,1.6)); [[-6,4.5],[6,4.5],[-6,-4.5],[6,-4.5]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      PA("A12", mesh(extZ(s, .2), M.gasket()), [0,1,-.2], [0,1,-14]); }
    { const o = new THREE.Group();
      const fl = mesh(extZ(rrect(15, 12, 2), 1.6, .15), cast); fl.position.z = -1.8; o.add(fl);
      const b = rbox(12, 10, 9, 2, cast); b.position.set(0, 0, -6.5); o.add(b);
      o.add(cylY(5.8, 1.6, cast, 0, -5.4, -7)); o.add(cylX(1.4, 2, cast, 6.8, 2, -6)); o.add(cylX(1.4, 2, cast, -6.8, 2, -6));
      o.add(cylY(3.8, 2, cast, 0, 5.6, -7));
      PA("A17", o, [0,1,0], [0,1,-26]); }
    [[-6,5.5],[6,5.5],[-6,-3.5],[6,-3.5]].forEach(([x,y],i)=>{ if(i<2) PA("A6", bolt(V(0,0,1), .4, 11, zinc, .75), [x, y, -11.6], [x, y, -40]); else PA("A16", bolt(V(0,0,1), .4, 2.5, zinc, .75), [x, y, -2.3], [x, y, -36]); });
    [-1,1].forEach(s=>PA("A4", wrap(hexX(1.1, .8, zinc), cylX(.9, 1, zinc, -s*.8)), [s*8.4, 3, -6], [s*14, 3, -26]));
    /* arrefecedor de placas (A1), junta (A19), bujão (A20) */
    PA("A19", annY(5.8, 3.6, .2, M.gasket()), [0,-4.6,-7], [0,-8,-34]);
    { const o = new THREE.Group(), m = M.color(0x9ea6aa,.6,.4);
      for(let i=0;i<12;i++){ const p = rbox(11.5, .55, 11.5, .25, m); p.position.y = -i*.62; o.add(p); }
      const top = rbox(12.5, 1.4, 12.5, .4, cast); top.position.y = .9; o.add(top);
      const bot = rbox(12.5, 1, 12.5, .4, cast); bot.position.y = -7.6; o.add(bot);
      [[4.2,-4],[-4.2,-4]].forEach(([x,z])=>{ const c = cylZ(1.25, 4, cast, x, -3, z-6.5); o.add(c); });
      PA("A1", o, [0,-5.9,-7], [0,-14,-40]); }
    PA("A20", wrap(cylY(1.4, 13, steel, 0, -6.5, 0), place(hexY(1.6, 1, steel), 0, -.3, 0)), [0,-4.2,-7], [0,-12,-52]);
    { const o = new THREE.Group();
      o.add(lathe([[0,0],[5.2,0],[5.4,.4],[5.4,13.4],[5,14.2],[3.6,14.4],[0,14.4]], M.color(0x1f4f9a,.3,.45), 48));
      o.add(annY(4.4, 1.2, .5, steel, 0, 14.4, 0)); o.add(torus(4.2, .25, M.rubber(), "y"));
      o.children[2].position.y = 14.9;
      const lab = decal(10, 6, (x,w,h)=>{ x.fillStyle="#f2f2f2"; x.fillRect(0,0,w,h); x.fillStyle="#1f4f9a"; x.font="bold "+(h*.28)+"px sans-serif"; x.fillText("FILTRO",w*.1,h*.45); x.font=(h*.18)+"px sans-serif"; x.fillText("ÓLEO DO MOTOR",w*.1,h*.75); }, {fallback:0xe6e6e6});
      lab.position.set(0, 6.5, -5.45); lab.rotation.y = Math.PI; o.add(lab);
      PA("A15", o, [0,-29.6,-7], [0,-44,-60]); }
    /* tubos de água */
    { const s = rrect(6, 4, 1.2); s.holes.push(circle(0,0,1.2)); s.holes.push(circle(-2,0,.35)); s.holes.push(circle(2,0,.35));
      PA("A9", mesh(extZ(s, .2), M.gasket()), [26,6,-.2], [26,6,-10]); }
    { const o = new THREE.Group(); const f = mesh(extZ(rrect(6, 4, 1.2), .8, .1), steel); f.position.z = -1; o.add(f);
      o.add(tube([[0,0,-1],[0,0,-4],[-3,-6,-8],[-10,-12,-12],[-17,-12,-12],[-21,-9,-12]], 1.1, steel, 50));
      PA("A5", o, [26,6,0], [26,6,-24]); }
    [-2,2].forEach(dx=>PA("A2", bolt(V(0,0,1), .3, 1.6, zinc, .55), [26+dx, 6, -1.3], [26+dx, 6, -32]));
    PA("A13", tube([[5,-3,-13],[5.5,-3,-15],[4.5,-5,-18],[5,-8,-19],[5,-9,-12]], 1.5, M.hose()), [0,0,0], [6,-6,-28]);
    { const pts = [[-4.2,-9,-15],[-7,-9,-17],[-12,-6,-17],[-14,-2,-15]];
      PA("A11", tube(pts, 1.45, M.hose()), [0,0,0], [-6,-6,-28]); }
    PA("A7", tube([[-14,-2,-15],[-18,1,-14],[-30,6,-12],[-44,9,-10],[-48,9,-6]], 1.05, steel, 50), [0,0,0], [-8,6,-30]);
    PA("A3", clampS(1.55,"z"), [4.2,-8.9,-15.4], [8,-14,-46]);
    PA("A3", clampS(1.55,"z"), [-4.2,-8.9,-15.4], [-8,-14,-46]);
    /* filtro centrífugo */
    PA("A18", annY(5.2, 2, .2, M.gasket()), [0,7.6,-7], [0,12,-30]);
    { const o = new THREE.Group(); o.add(cylY(5.6, 3.2, alu, 0, 1.6, 0)); o.add(cylY(1.4, 2.2, alu, 0, 4, 0));
      o.add(box(3, 2.4, 3, alu, 6, 1.2, 0));
      PA("A10", o, [0,7.8,-7], [0,18,-34]); }
    PA("A22", torus(5.1, .22, M.rubber()), [0,11.1,-7], [0,26,-34]);
    { const o = new THREE.Group(); o.add(lathe([[5.4,0],[5.6,.6],[5.6,9],[4.8,11.6],[2.2,12.4],[0,12.5]], M.color(0x2b2e31,.2,.5), 44));
      o.add(place(hexY(1.2, 1.2, zinc), 0, 13, 0));
      PA("A21", o, [0,11.2,-7], [0,34,-34]); }
    /* tubo de lubrificação (A14) com banjos e arruelas (A8) */
    { const pts = [[6.8,3,-11],[9,3,-14],[16,8,-14],[26,14,-10],[32,20,-6],[34,22,-2]];
      const o = new THREE.Group(); o.add(tube(pts, .45, steel, 60)); o.add(cylY(1, 1.6, steel, 6.8, 3, -11)); o.add(cylY(1, 1.6, steel, 34, 22, -2));
      PA("A14", o, [0,0,0], [8,10,-24]); }
    [[6.8,4.3,-11],[34,23.3,-2]].forEach(([x,y,z])=>{ const o = new THREE.Group(); o.add(place(hexY(.95, .9, zinc), 0, .45, 0)); o.add(annY(1.1, .55, .15, M.copper(), 0, -.15, 0)); o.add(annY(1.1, .55, .15, M.copper(), 0, -1.75, 0));
      PA("A8", o, [x,y,z], [x+8,y+20,z-24]); });
  }});
