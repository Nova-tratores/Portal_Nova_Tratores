/* OIL FILTER (6 CYLINDER - CENTRIFUGAL) — 6075 P1 (006010198H1) */
REG({ id:"d03866e1-1892-4f87-ad0c-1b71372f1798", modelo:"P1",
  onde:"Filtro de óleo centrífugo, em pé na lateral do bloco do motor. Só as vedações têm código no catálogo; a tampa, o rotor e o corpo não aparecem como peças.",
  cam:[-.8,.6,1],
  fonte:"Desenho 006010198H1 do catálogo P1. Nomes das partes do filtro centrífugo (tampa, porca do rotor, tampa do rotor, anel de borracha, corpo do rotor, eixo, compartimento): Manual de Serviço Linha 6000, p. 57 (sem torques). Só foram modeladas as três peças com código (24, 25 e 26); a tampa, o rotor e a base do desenho não têm peça cadastrada. Ordem dos passos pelo desenho.",
  steps:[
    {t:"Abrir o filtro", d:"Com o motor parado, solte a porca de cobertura e tire a tampa. O ruído do filtro em uso é normal (p. 57).", refs:[]},
    {t:"Anel do rotor", d:"Retire o rotor e troque o anel O do rotor (24).", refs:["24"]},
    {t:"Cobertura do anel", d:"Troque a cobertura do anel O (25) na base do filtro.", refs:["25"]},
    {t:"Junta da base", d:"Se a base for removida do bloco, troque a junta (26). Monte em ordem inversa.", refs:["26"]}],
  build(P){
    P("24", torus(5.2, .22, M.rubber()), [0,3,0], [0,14,0]);
    { const o = new THREE.Group(), m = M.steel();
      o.add(lathe([[4.2,0],[6.2,0],[6.4,.3],[6.4,1.1],[5.6,1.3],[4.6,1.3],[4.2,1]], m, 48));
      for(let k=0;k<4;k++){ const a = k/4*Math.PI*2; o.add(cylY(.25, .2, M.dark(), Math.cos(a)*5.4, 1.35, Math.sin(a)*5.4)); }
      P("25", o, [0,0,0], [0,4,0]); }
    { const s = rrect(10, 10, 2); s.holes.push(circle(0,0,2.2)); [[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]].forEach(([a,b])=>s.holes.push(circle(a,b,.5)));
      P("26", mesh(extY(s, .15), M.gasket()), [0,-1.2,0], [0,-8,0]); }
  }});
