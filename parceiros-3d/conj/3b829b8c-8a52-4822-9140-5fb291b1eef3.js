/* motor de partida e alternador - 6075 P1 */
REG({ id:"3b829b8c-8a52-4822-9140-5fb291b1eef3", modelo:"P1", onde:"Motor de partida preso na carcaça do volante, atrás no motor, com a proteção por cima; alternador na frente do motor, tocado pela correia da ventoinha.", cam:[-.8,.5,1.2],
  fonte:"Torque dos parafusos de montagem do motor de arranque: 49 ± 5 Nm (Manual de Serviço Linha 6000, p. 80). Remoção do motor de arranque e distância mínima de 0,32 cm entre o pinhão e o volante: p. 54. Partes do motor de arranque: p. 376-377. Alternador: suporte e parafuso de montagem 49 ± 5 Nm (p. 81); tensão da correia, deflexão de 7 a 9 mm e porca do tensor 36 Nm (p. 138). Foto de referência do alternador Mahindra 55 A achada na web (fridayparts.com).",
  numDesenho:{"A1":"1","A2":"2","A4":"3","A3":"4","A6":"5","A5":"6"},
  steps:[
    {t:"Desligar a bateria", d:"Desligue o cabo negativo da bateria antes de mexer no motor de partida ou no alternador (p. 54).", refs:["A4","A5"]},
    {t:"Motor de partida", d:"Encaixe o motor de partida (A4) na carcaça do volante e aperte os parafusos (A1) a <em>49 ± 5 Nm</em> (p. 80). O pinhão não pode ficar a menos de 0,32 cm do volante (p. 54).", refs:["A4","A1"]},
    {t:"Solenoide e cabos", d:"Confira o solenoide (A3) e ligue os cabos; aperte a porca de cabeça arredondada (A6) no terminal.", refs:["A3","A6"]},
    {t:"Proteção", d:"Coloque a proteção do motor de partida (A2) por cima.", refs:["A2"]},
    {t:"Alternador", d:"Monte o alternador (A5) no suporte: parafusos de montagem a <em>49 ± 5 Nm</em> (p. 81). Ajuste a correia até a deflexão de <em>7 a 9 mm</em> no meio e aperte a porca do tensor a <em>36 Nm</em> (p. 138).", refs:["A5"]}],
  build(P0){ const P = (r,o,b,f) => P0(r,o,[b[0]+28,b[1]-14,b[2]+12],f);
    const st = M.steel(), zn = M.zinc(), alu = M.alu(), blk = M.black(), cs = M.cast();
    /* A4 motor de partida: eixo em X, flange na carcaça do volante (x=0) */
    { const o = new THREE.Group();
      const fl = poly([[-6,-4],[-2,-7],[3,-7],[6,-3],[6,3],[3,7],[-2,7],[-6,4]]); [[0,5.5],[0,-5.5],[4.5,0]].forEach(([a,b])=>fl.holes.push(circle(a,b,.6)));
      o.add(mesh(extX(fl, 1.4, .15), cs));
      o.add(lathe([[0,0],[4.2,0],[4.2,3],[3.4,6],[2.2,8],[0,8]], alu, 32));
      o.children[1].rotation.z = -Math.PI/2; o.children[1].position.x = 1.4;
      o.add(cylX(1.6, 2, st, 9)); o.add(mesh(extX(gearShape(1.5, 1.85, 10), 2), st)); o.children[3].position.x = 8;
      o.add(cylX(5.4, 3, alu, -1.5)); o.add(cylX(5.6, 15, blk, -10.5)); o.add(cylX(5.4, 2.5, alu, -19.3));
      o.add(cylX(.8, 2, alu, -21.2)); [[3.8,3.8],[-3.8,-3.8]].forEach(([y,z])=>o.add(cylX(.35, 22, zn, -9.5, y, z)));
      P("A4", o, [0,0,0], [0,0,0]); }
    { const o = new THREE.Group(); o.add(cylX(3, 12, M.dark(), 0)); o.add(cylX(3.2, 1, alu, -6.2)); o.add(cylX(.6, 2, M.copper(), -7.6, 1.2, 0)); o.add(cylX(.4, 1.6, M.copper(), -7.4, -1.6, 0));
      P("A3", o, [-5,8.4,0], [0,8,6]); }
    P("A6", wrap(cylX(1.2, .9, zn), sphere(.9, zn, -.4, 0, 0)), [-13.6,9.6,0], [-10,10,6]);
    [[0,5.5],[0,-5.5],[4.5,0]].forEach(([z,y])=>P("A1", bolt(V(1,0,0), .55, 6, zn, 1), [-.9,y,-z], [-12,0,0]));
    /* A2 proteção (chapa dobrada sobre o motor) */
    { const s = new THREE.Shape(); s.absarc(0,0,9.5,.15,Math.PI-.15,false); s.absarc(0,0,9,Math.PI-.15,.15,true);
      const m = mesh(extX(s, 20, 0), M.sheet()); m.position.x = -20; const tab = box(.4, 8, 6, M.sheet(), 1.2, 6, 0);
      P("A2", wrap(m, tab), [0,3,0], [0,14,0]); }
    /* A5 alternador (frente do motor, lado direito) */
    { const o = new THREE.Group();
      o.add(cylX(6.2, 10, alu, 0));
      for(let i=0;i<14;i++){ const a = i/14*Math.PI*2; o.add(box(10.4, .5, 1.2, M.dark(), 0, Math.cos(a)*6.1, Math.sin(a)*6.1)).children; }
      o.add(cylX(5.8, 1.2, alu, -5.6)); o.add(cylX(5.2, 1.2, alu, 5.6));
      const fan = mesh(extX(gearShape(3, 5.6, 12, 1), .4), zn); fan.position.x = -7; o.add(fan);
      o.add(lathe([[1,0],[3.9,0],[3.9,.4],[2.8,1.1],[3.9,1.8],[3.9,2.2],[1,2.2]], blk, 32)); o.children[o.children.length-1].rotation.z = Math.PI/2; o.children[o.children.length-1].position.x = -7.3;
      o.add(hexX(1, 1.2, zn, 0)); o.children[o.children.length-1].position.x = -10.2;
      [[1,-1],[-1,-1]].forEach(([a])=>{ const e = mesh(extX(poly([[-1.6,0],[1.6,0],[1,4],[-1,4]]), 2.4, .1), alu); e.rotation.x = Math.PI; e.position.set(a>0?-6:3.6, -5.8, 0); o.add(e); });
      const ear = mesh(extX(poly([[-1.3,0],[1.3,0],[.9,3.6],[-.9,3.6]]), 2, .1), alu); ear.position.set(-6, 5.8, 0); o.add(ear);
      o.add(rbox(3, 2.4, 4, .4, M.plastic())); o.children[o.children.length-1].position.set(6.6, 2, 3);
      P("A5", o, [-60,32,-26], [-12,6,-8]); }
  }});
