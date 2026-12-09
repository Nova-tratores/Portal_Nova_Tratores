/* Conjunto Diferencial (traseiro) — 6075 P1 (6075G38) */
REG({ id:"ebd64c8f-87cf-41be-b8f5-62577e10d11a", modelo:"P1",
  onde:"No compartimento traseiro, entre os dois freios: a caixa do diferencial gira em dois rolamentos cônicos presos pelas gaiolas dos lados direito e esquerdo.",
  cam:[-1.1,.6,.9],
  fonte:"Desenho 6075G38 do catálogo P1 (a coroa do desenho não está nesta lista de peças). Montagem da caixa do diferencial, pré-carga 2,0 a 3,0 kg·m, retrocesso 0,20 a 0,28 mm, aquecer os cones a 110 °C e dobrar as placas de bloqueio: Manual de Serviço Linha 6000, p. 269; sequência e torque de 120 Nm dos parafusos da coroa: p. 270-271; descrição, remoção (6 parafusos por gaiola) e calços: p. 272-274. O lado de cada gaiola (A3 direita, A11 esquerda) e a posição da chapa A13 são supostos. Carcaça A26 representada pelas duas metades A6 e A10.",
  alias:{"A26":["A6","A10"]},
  numDesenho:{"A4":"2","A5":"3","A19":"9","A8":"10","A16":"17","A12":"18","A21":"19"},
  steps:[
    {t:"Engrenagens satélites", d:"Óleo na caixa. Arruela graduada (A20) e engrenagem cônica (A15) na caixa direita (A10); arruelas de apoio (A21), pinhões 10T (A12), suporte da cruzeta (A8), pino comprido (A16) e pinos curtos (A25). Confira o retrocesso dos pinhões com relógio (p. 270).", refs:["A20","A15","A10","A21","A12","A8","A16","A25"]},
    {t:"Fechar a caixa", d:"Engrenagem cônica de cima e a caixa esquerda (A6) com os parafusos (A24, A14) e a chapa de bloqueio (A13).", refs:["A6","A24","A13","A14"]},
    {t:"Parafusos da coroa", d:"Parafusos da caixa e coroa (A9) com as chapas de travamento (A22), em diagonal: <em>120 Nm</em> (p. 271). Dobre as chapas depois do torque (p. 269).", refs:["A9","A22"]},
    {t:"Rolamentos", d:"Aqueça os cones dos rolamentos (A19) a <em>110 °C por 2 min</em> e encaixe sob pressão. O rolamento tem que girar livre (p. 269 e 271).", refs:["A19"]},
    {t:"Gaiolas e calços", d:"Calços (A18, A23, A17, A7, A2, A1) e as estruturas do diferencial e freio (A3, A11) com 6 parafusos de cada lado (A4, A5). Pré-carga: <em>2 a 3 kg</em> na balança de mola (p. 273).", refs:["A18","A23","A17","A7","A2","A1","A3","A11","A4","A5"]},
    {t:"Retrocesso", d:"Passe calços de um lado para o outro até o retrocesso coroa/pinhão de <em>0,20 a 0,28 mm</em> e o contato correto com tinta (p. 274).", refs:["A1","A2","A7","A17","A18","A23"]}],
  build(P){
    const st = () => M.steel(), cast = M.cast();
    const latheZ = (pts, m) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, 48), 90, 0, 0)); };
    const holesRing = (ro, ri, n, rh, hr) => { const s = disc(ro, ri); for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; s.holes.push(circle(Math.cos(a)*rh, Math.sin(a)*rh, hr)); } return s; };
    /* caixa direita (12) */
    { const o = new THREE.Group();
      o.add(latheZ([[2.6,-15.2],[3.5,-15.2],[3.5,-12],[5.2,-12],[5.2,-9],[9,-7.5],[10.5,-4],[10.5,-2],[12.5,-2],[12.5,0],[8.5,0],[8.5,-3],[6,-6.5],[2.6,-7],[2.6,-15.2]], cast));
      [0,1,2,3].forEach(k=>{ const a = k*Math.PI/2+Math.PI/4; o.add(box(1.4, 1.4, 4, cast, Math.cos(a)*9, Math.sin(a)*9, -4)); });
      P("A10", o, [0,0,0], [0,0,-8]); }
    /* caixa esquerda: anel com flange (sem número) */
    { const o = new THREE.Group();
      o.add(latheZ([[4.2,0],[13,0],[13,2.2],[8,2.6],[5.4,4],[5.2,11],[3.5,11],[3.5,14.2],[2.6,14.2],[2.6,4],[4.2,3]], cast));
      P("A6", o, [0,0,0], [0,0,14]); }
    /* cruzeta, pinos e satélites */
    const ZC = -3.2;
    { const o = new THREE.Group(); o.add(rbox(3, 3, 2.4, .4, st()));
      P("A8", o, [0,0,ZC], [0,0,ZC-2]); }
    P("A16", cylX(.9, 17, st()), [0,0,ZC], [0,0,ZC+18]);
    [1,-1].forEach(s=>P("A25", cylY(.9, 6.5, st()), [0,s*5.2,ZC], [0,s*12,ZC+18]));
    const pin = () => { const o = latheZ([[1,-.4],[2.3,-.4],[3.1,.6],[3.1,1],[1.6,2.2],[1,2.2]], st()); return o; };
    [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]].forEach(([x,y])=>{
      const g = pin(); g.quaternion.setFromUnitVectors(V(0,0,1), V(-x,-y,0));
      P("A12", wrap(g), [x*6.4,y*6.4,ZC], [x*11,y*11,ZC+18]);
      const w = washer(V(x,y,0), 2.4, .95, .2, M.bronze()); P("A21", w, [x*7.9,y*7.9,ZC], [x*14,y*14,ZC+18]); });
    const side = dir => { const o = latheZ([[2.2,0],[5.2,0],[5.2,1.2],[4,2.8],[2.6,3.2],[2.2,3.2]], st());
      for(let i=0;i<18;i++){ const a = i/18*Math.PI*2; const t = box(.55, .7, 1.8, st(), Math.cos(a)*4.4, Math.sin(a)*4.4, 1.9); t.rotation.z = a; o.add(t); }
      o.add(cylZ(2.6, 3, st(), 0, 0, -1.4));
      if(dir<0) o.rotation.y = Math.PI; return o; };
    P("A15", side(1), [0,0,ZC-6.6], [0,0,-22]);
    P("A15", side(-1), [0,0,ZC+6.6], [0,0,26]);
    P("A20", wrap(annZ(5.4, 2.7, .25, M.bronze())), [0,0,ZC-7.1], [0,0,-25]);
    /* parafusos de união e chapa de bloqueio */
    [0,1,2,3].forEach(k=>{ const a = k*Math.PI/2+Math.PI/4;
      P("A24", bolt(V(0,0,1), .5, 9.5, st(), .85), [Math.cos(a)*9,Math.sin(a)*9,-8.4], [Math.cos(a)*9,Math.sin(a)*9,-30]); });
    { const s = holesRing(7.6, 5.3, 4, 6.4, .55); [0,1,2,3].forEach(k=>{ const a = k*Math.PI/2; s.holes.push(circle(Math.cos(a)*5.9, Math.sin(a)*5.9, .5)); });
      P("A13", wrap(mesh(extZ(s, .5), st())), [0,0,-9.2], [0,0,-34]);
      [0,1,2,3].forEach(k=>{ const a = k*Math.PI/2+.0; P("A14", bolt(V(0,0,1), .5, 4, st(), .85), [Math.cos(a)*6.4+0, Math.sin(a)*6.4, -9.3], [Math.cos(a)*6.4, Math.sin(a)*6.4, -38]); }); }
    /* parafusos da coroa com chapas de travamento */
    for(let k=0;k<12;k++){ const a = k/12*Math.PI*2+.13, r = 11.3;
      P("A9", bolt(V(0,0,1), .55, 5, st(), .95), [Math.cos(a)*r, Math.sin(a)*r, -2.8], [Math.cos(a)*r, Math.sin(a)*r, -20]); }
    for(let k=0;k<6;k++){ const a = k/6*Math.PI*2+.13+Math.PI/12, r = 11.3;
      const pl = rbox(3.6, 1.6, .15, .1, M.zinc()); pl.rotation.z = a+Math.PI/2;
      P("A22", pl, [Math.cos(a)*r, Math.sin(a)*r, -2.15], [Math.cos(a)*r, Math.sin(a)*r, -16]); }
    /* rolamentos cônicos */
    const trb = () => { const o = new THREE.Group();
      o.add(latheZ([[5.2,0],[6,0],[6,2.4],[5.6,2.4]], st()));
      o.add(latheZ([[3.5,0],[4.6,0],[4.9,3],[3.5,3]], st()));
      o.add(latheZ([[4.5,.3],[5.4,.3],[5.4,2.6],[4.7,2.6]], M.dark())); return o; };
    { const b = trb(); b.rotation.y = Math.PI; P("A19", wrap(b), [0,0,-12.1], [0,0,-44]); }
    P("A19", trb(), [0,0,11.1], [0,0,36]);
    /* gaiolas: estrutura do diferencial e freio */
    const cage = () => { const o = new THREE.Group();
      const s = holesRing(14.5, 6, 6, 12.6, .7); o.add(mesh(extZ(s, 1.6, .15), cast));
      o.add(latheZ([[6,-3.4],[7.2,-3.4],[7.2,0],[8.2,1.6],[8.2,7.5],[7.2,8.5],[6,8.5]], cast));
      [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+Math.PI/2; const lg = box(3, 6, 2.4, cast, Math.cos(a)*15.2, Math.sin(a)*15.2, 3); lg.rotation.z = a; o.add(lg);
        o.add(cylZ(.9, 4, cast, Math.cos(a)*16.4, Math.sin(a)*16.4, 5.6)); });
      return o; };
    { const c = cage(); c.rotation.y = Math.PI; P("A3", wrap(c), [0,0,-15.3], [0,0,-64]); }
    P("A11", cage(), [0,0,14.3], [0,0,56]);
    /* calços: os dois lados */
    const SH = [["A18",.0],["A23",1],["A17",2],["A7",3],["A2",4],["A1",5]];
    SH.forEach(([r,i])=>{
      P(r, wrap(mesh(extZ(holesRing(14, 8.4, 6, 12.6, .7), .1), M.zinc())), [0,0,-15.3+.12*i], [0,0,-50+2*i]);
      P(r, wrap(mesh(extZ(holesRing(14, 8.4, 6, 12.6, .7), .1), M.zinc())), [0,0,13.6+.12*i], [0,0,44+2*i]); });
    /* parafusos das gaiolas: 6 por lado */
    for(let k=0;k<6;k++){ const a = k/6*Math.PI*2, x = Math.cos(a)*12.6, y = Math.sin(a)*12.6, ref = k%2 ? "A5" : "A4";
      P(ref, bolt(V(0,0,1), .6, 3.5, st(), 1.05), [x,y,-17.1], [x,y,-74]);
      P(ref, bolt(V(0,0,-1), .6, 3.5, st(), 1.05), [x,y,16.1], [x,y,66]); }
  }});
