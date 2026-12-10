/* partida */
REG({ id:"4775b8ba-5932-4064-b670-2988329982b5", onde:"Motor de partida: lado esquerdo do motor, encaixado no alojamento do volante (traseira do motor). Alternador: na frente do motor, lado direito, no suporte acima da polia do virabrequim, acionado pela correia.", cam:[-1,.6,1.3], fonte:"Torque: tabela \"Virabrequim / Volante / Motor de arranque\", Manual de Serviço Linha 6000, p. 80. Folga do pinhão: p. 54. Instalação: inverso da remoção, p. 54.",
  
  steps:[
    {t:"Motor de partida", d:"Desligue a bateria antes. Encaixe o motor de partida (5) no alojamento do volante.", refs:["5"]},
    {t:"Fixação", d:"Parafusos (1). Torque: <em>49 ± 5 Nm</em>. Distância do pinhão ao volante: <em>não menor que 0,32 cm</em>.", refs:["1"]},
    {t:"Proteção", d:"Proteção térmica (4) presa pela porca (2). Religue os cabos e a bateria.", refs:["4","2"]},
    {t:"Alternador", d:"O alternador (3) aparece no mesmo desenho, mas monta na frente do motor, no suporte do alternador, com a polia alinhada à polia do virabrequim e acionado pela correia. Por isso fica longe do motor de partida.", refs:["3"]}],
  build(P){
    { const o = new THREE.Group(), c = M.cast(), b = M.black(), st = M.steel();
      const s = rrect(9.2, 13.4, 4.6); s.holes.push(circle(0,5.3,.55)); s.holes.push(circle(0,-5.3,.55));
      o.add(mesh(extX(s, 1.0, .05), c)); o.add(box(1, 2.4, 3, c, .5, 0, -4.4));
      o.add(cylX(3.8, 3.5, c, -1.75, 0, 0, 2.8)); o.add(mesh(extX(gearShape(1.2, 1.45, 11), 1.4), st).translateX(-4.9));
      o.add(cylX(4.2, 11, b, 6.5)); o.add(cylX(3.6, 1.2, c, 12.6));
      [5,8].forEach(x=>{ const t = torus(4.22,.1, st, "x"); t.position.x = x; o.add(t); });
      o.add(cylX(2.1, 8, b, 5.2, 5.8, 0)); o.add(cylX(.3,.9, M.brass(), 9.6, 6.6, 0)); o.add(cylX(.25,.8, M.brass(), 9.6, 5, 0));
      P("5", o, [0,0,0], [0,0,0]); }
    { const o = new THREE.Group(), m = M.sheet();
      const sh = mesh(new THREE.CylinderGeometry(3.2,3.2,9,28,1,true, Math.PI*1.05, Math.PI*.9).rotateZ(-Math.PI/2), m); sh.position.set(5.2,5.8,0); o.add(sh);
      o.add(box(.4, 2.6, 2.2, m, 9.9, 8, 0));
      P("4", o, [0,0,0], [12,6,0]); }
    P("2", hexX(.65,.9, M.zinc()), [10.55,8.2,0], [20,8,0]);
    [[5.3,0],[-5.3,0],[0,-4.4]].forEach(([y,z])=>P("1", bolt(V(-1,0,0), .5, 3.2, M.zinc(), .85), [1.0,y,z], [22,0,0]));
    { const o = new THREE.Group(), a = M.alu(), d = M.dark();
      o.add(cylX(5.5, 6.5, a)); for(let k=0;k<5;k++){ const t = torus(5.55,.22, d, "x"); t.position.x = -2.6+k*1.3; o.add(t); }
      o.add(cylX(4.8, 1.5, d, 4)); o.add(cylX(2.2, 1.4, d, -4.2)); o.add(cylX(.6, 1.2, a, -5.4));
      o.add(box(2, 3.2, 2.2, a, -1.5, -6.2, 0)); o.add(box(2, 3.2, 2.2, a, 2.2, -6.2, 0)); o.add(box(2.2, 2.6, 1.6, d, 4.3, 3.2, 3.6));
      /* polia virada para a frente do trator: o conjunto entra girado 180° em Y, então aqui ela fica para +X */
      o.rotation.y = Math.PI;
      P("3", wrap(o), [68,15,48], [0,8,6]); }
  }});
