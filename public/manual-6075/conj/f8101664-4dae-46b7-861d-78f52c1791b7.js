/* eixo ranhurado (pinhão) com engrenagens do grupo e coroa */
REG({ id:"f8101664-4dae-46b7-861d-78f52c1791b7",
  onde:"No compartimento traseiro da transmissão: o eixo ranhurado (pinhão) corre no sentido do comprimento, preso pela gaiola de rolamentos na parede do compartimento, com a cabeça cônica atrás engrenando na coroa do diferencial.",
  cam:[-.55,.6,1.35],
  fonte:"Montagem do eixo do pinhão: Manual de Serviço Linha 6000, p. 225 a 227 (pré-carga, calços e espaçador calibrado), p. 233 e 234 (espaçador: 34,24 - 34,44 mm), p. 245 a 249 (calço = X + Y - 197,5 mm) e p. 247 (quatro parafusos da gaiola). Regras gerais: p. 177.",
  steps:[
    {t:"Par coroa e pinhão", d:"O eixo ranhurado e a coroa (14) vêm em conjunto e devem ser montados juntos (p. 177 e p. 273). Calços do eixo ranhurado (32, 31, 28, 23) e espaçador (13).", refs:["14","32","31","28","23","13"]},
    {t:"Rolamentos", d:"Rolamentos de rolos cônicos (1) na gaiola (8). As capas externas devem ser montadas no mesmo cone: são rolamentos especiais e não devem ser trocados (p. 225).", refs:["1","8"]},
    {t:"Porcas e pré-carga", d:"Espaçador calibrado (24), porcas de bloqueio (6) e chapa de bloqueio (17). Pré-carga do eixo estriado: <em>7-9 LBF</em> (p. 225), medida girando a gaiola com barbante e balança: <em>3 - 4 Kg</em> (p. 273). Bloqueio positivo nas extremidades opostas das duas porcas.", refs:["24","6","17"]},
    {t:"Calços da gaiola", d:"Calços de posicionamento do pinhão (18, 20, 25, 29, 30): <em>Calço = (X + Y) - 197,50 mm</em>, X puncionado no eixo e Y medido (p. 246). Gaiola no compartimento com os quatro parafusos M12x40 (33) (p. 247).", refs:["18","20","25","29","30","33"]},
    {t:"Grupo médio", d:"Bucha (27) com a engrenagem z=25 (7), cubo acionado médio (10) e acoplamento z=34 (9).", refs:["27","7","10","9"]},
    {t:"Super-redutor", d:"Bucha (12) com rolamento de agulhas 55x60x30 (21) e engrenagem do super-redutor de 43 dentes (22), espaçador calibrado 3,0 (26).", refs:["12","21","22","26"]},
    {t:"Grupo baixo", d:"Engrenagem 4x4 (11), bucha da baixa (15) com a engrenagem da baixa (4) e cubo da TDP (5). As engrenagens devem ter movimentação livre nas buchas (p. 177).", refs:["11","15","4","5"]},
    {t:"Ponta dianteira", d:"Porca (16), crimpada e nunca reaproveitada (p. 177); espaçadores 30x40x3 (19), rolamento de agulhas 30x40x30 (3) e anel tipo V (2). Sem graxa na montagem (p. 225).", refs:["16","19","3","2"]}],
  build(P){
    const ST = M.steel(), ZN = M.zinc();
    const latheX = (pts, m) => wrap(rot(lathe(pts, m, 32), 0, 0, -90));
    const ring = (ro, ri, t, m) => wrap(annX(ro, ri, t, m || ST, 0));
    const gearX = (root, tip, n, hole, t) => wrap(mesh(extX(gearShape(root, tip, n, hole), t, .04), ST));
    const needle = (ro, ri, t) => { const o = new THREE.Group(), rm = (ro+ri)/2, rr = (ro-ri)*.42;
      o.add(annX(ro-.02, rm+rr*.5, t*.15, M.brass(), 0)); o.add(annX(ro-.02, rm+rr*.5, t*.15, M.brass(), t*.85));
      const n = Math.min(26, Math.round(rm*2*Math.PI/(rr*2.4))); for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylX(rr, t*.9, ST, t/2, Math.cos(a)*rm, Math.sin(a)*rm)); } return o; };
    const tpr = (ro, ri, t) => { const o = new THREE.Group();
      o.add(latheX([[ro*.8,0],[ro,0],[ro,t],[ro*.88,t]].concat([[ro*.8,0]]), ST));
      o.add(latheX([[ri,0],[ri*1.25,0],[ri*1.42,t],[ri,t],[ri,0]], ST));
      o.add(latheX([[ri*1.3,.15],[ro*.84,.15],[ro*.9,t-.2],[ri*1.45,t-.2],[ri*1.3,.15]], M.dark())); return o; };
    const plate = (t, m) => { const s = rrect(15, 15, 3.5); s.holes.push(circle(0,0,5.8)); [[5.3,5.3],[-5.3,5.3],[5.3,-5.3],[-5.3,-5.3]].forEach(([a,b])=>s.holes.push(circle(a,b,.65))); return wrap(mesh(extX(s, t), m || ZN)); };
    /* 14: eixo ranhurado (pinhão 13 dentes) e coroa 48 dentes */
    { const o = latheX([[0,-20],[1.4,-20],[1.5,-19.6],[1.5,-15.8],[1.75,-15.8],[1.75,-14.2],[2.4,-14.2],[2.4,15.9],[3.75,15.9],[4.0,16.3],[2.5,20.2],[0,20.2]], ST);
      const sp = mesh(extX(gearShape(2.25, 2.42, 26), 17, 0), ST); sp.position.x = -14; o.add(sp);
      for(let i=0;i<13;i++){ const g = new THREE.Group(); g.rotation.x = i/13*Math.PI*2; const t = box(4.3, .7, .9, ST, 18.2, 3.4, 0); t.rotation.set(0, .25, -.36); g.add(t); o.add(g); }
      const cr = new THREE.Group();
      const back = disc(14.6, 9.5); for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; back.holes.push(circle(Math.cos(a)*11, Math.sin(a)*11, .55)); }
      const b = mesh(extZ(back, 1.6, .1), ST); cr.add(b);
      const tt = mesh(extZ(gearShape(13.4, 15.2, 48, 11.8), 1.6, .08), ST); tt.position.z = 1.6; cr.add(tt);
      cr.position.set(33, 0, -7.4); o.add(cr);
      P("14", o, [0,0,0], [0,0,0]); }
    /* peças ao longo do eixo: [ref, objeto, x da face dianteira, comprimento] na ordem do desenho */
    const L = [];
    const add = (r, o, x0, len, side) => L.push([r, o, x0, len, side]);
    [["32",.10],["31",.07],["28",.06],["23",.06]].forEach(([r,t],k)=>add(r, ring(3.5, 2.42, t, ZN), 15.6-k*.12, t));
    add("13", ring(3.2, 2.42, 3.4, ST), 9.1, 3.4);
    add("1", tpr(4.76, 2.38, 3.0), 12.5, 3.0);
    [["30",.12],["25",.06],["29",.08],["20",.16],["18",.10]].forEach(([r,t],k)=>add(r, plate(t), 16.65+k*.17, t));
    { const o = new THREE.Group(), m = M.cast();
      const s = rrect(15, 15, 3.5); s.holes.push(circle(0,0,4.77)); [[5.3,5.3],[-5.3,5.3],[5.3,-5.3],[-5.3,-5.3]].forEach(([a,b])=>s.holes.push(circle(a,b,.65)));
      const fl = mesh(extX(s, 1.4, .08), m); fl.position.x = 9.6; o.add(fl);
      o.add(annX(5.7, 4.77, 10.4, m, 0)); o.add(annX(6.0, 4.77, .6, m, 0));
      add("8", o, 5.6, 11.4); }
    add("1", tpr(4.76, 2.38, 3.0), 6.0, 3.0);
    for(let k=0;k<4;k++){ const a = Math.PI/4+k*Math.PI/2, y = Math.cos(a)*7.5, z = Math.sin(a)*7.5;
      add("33", bolt(V(1,0,0), .6, 4, ZN, 1.0), 15.2, 0, [y, z]); }
    add("24", ring(3.4, 2.42, .45, ZN), 5.45, .45);
    add("6", wrap(hexX(4.1, 1.0, ST)), 4.4, 1.0);
    { const s = rrect(2.6, 3.4, .5, 0, 5.4); s.holes.push(circle(0, 6.2, .4)); const o = mesh(extX(s, .2), ZN); add("17", wrap(o), 4.1, .2); }
    add("6", wrap(hexX(4.1, 1.0, ST)), 3.0, 1.0);
    add("27", ring(2.8, 2.42, 2.6, M.bronze()), .2, 2.6);
    add("7", gearX(3.45, 3.8, 25, 2.8, 2.4), .3, 2.4);
    { const o = new THREE.Group(); o.add(mesh(extX(gearShape(3.95, 4.2, 34, 2.42), 2.4, .04), M.cast())); add("10", o, -2.3, 2.4); }
    { const o = new THREE.Group(); const h = () => { const s = disc(5.4); s.holes.push(gearShape(4.22, 4.45, 34)); return s; };
      o.add(mesh(extX(h(), .9, .05), ST)); const g = disc(4.8); g.holes.push(gearShape(4.22, 4.45, 34)); const m2 = mesh(extX(g, .8), ST); m2.position.x = .9; o.add(m2);
      const m3 = mesh(extX(h(), .9, .05), ST); m3.position.x = 1.7; o.add(m3); add("9", o, -2.6, 2.6); }
    add("21", needle(3.0, 2.75, 3.0), -5.7, 3.0);
    add("12", ring(2.75, 2.42, 3.0, M.bronze()), -5.7, 3.0);
    { const o = gearX(6.15, 6.5, 43, 3.0, 2.6); add("22", o, -5.5, 2.6); }
    add("26", ring(3.3, 2.42, .3, ZN), -6.1, .3);
    add("11", gearX(4.25, 4.6, 30, 2.42, 2.2), -8.4, 2.2);
    add("15", ring(2.95, 2.42, 3.4, M.bronze()), -12.0, 3.4);
    { const o = gearX(5.65, 6.0, 40, 2.95, 2.0); const s2 = mesh(extX(gearShape(3.6, 3.9, 26, 2.95), 1.4, .04), ST); s2.position.x = -1.4; o.add(s2); add("4", o, -10.6, 2.0); }
    { const o = new THREE.Group(); o.add(mesh(extX(gearShape(3.25, 3.5, 24, 2.42), 1.8, .04), M.cast())); o.add(annX(2.9, 2.42, 2.0, M.cast(), -.1)); add("5", o, -14.2, 1.8); }
    { const o = new THREE.Group(); o.add(annX(2.6, 1.76, .5, ST, .6)); o.add(annX(2.25, 1.76, .6, ST, 0)); add("16", o, -15.4, 1.1); }
    add("19", ring(2.0, 1.51, .3, ST), -15.75, .3);
    add("3", needle(2.0, 1.5, 3.0), -18.8, 3.0);
    add("19", ring(2.0, 1.51, .3, ST), -19.15, .3);
    { const g = mesh(new THREE.TorusGeometry(1.6, .16, 8, 30), M.rubber()); g.rotation.y = Math.PI/2; add("2", wrap(g), -19.5, .3); }
    /* explosão em fila para a frente, como no desenho; os parafusos da gaiola ficam ao lado dela */
    let cur = -24, cage = 0;
    L.forEach(([ref, o, x0, len, side])=>{
      if(side){ P(ref, o, [x0, side[0], side[1]], [cage-1, side[0]*1.5, side[1]*1.5], true); return; }
      const ex = cur - len; P(ref, o, [x0,0,0], [ex,0,0], true); if(ref==="8") cage = ex; cur = ex - 1.6; });
  }});
