/* Diferencial (eixo dianteiro, códigos de 6 dígitos) — 6075 P1 */
REG({ id:"c8c1dbea-c6e6-422d-a8bf-51155dbf9345", modelo:"P1",
  onde:"Dentro da carcaça central do eixo dianteiro 4WD: caixa do diferencial com deslizamento limitado, apoiada em dois rolamentos e regulada pelas porcas castelo dos lados.",
  cam:[.9,.6,1.1],
  fonte:"Desenho do catálogo P1. Ordem pelo Manual de Serviço Linha 6000, capítulo Carraro: grupo diferencial (LS), p. 532-534 (meias caixas, discos, planetárias, aranha, satélites, arruelas, coroa com selante nos parafusos); porcas de ajuste e travas, p. 521-526 (folga coroa/pinhão G = 0,15 a 0,30 mm, p. 451). Os torques ficam na tabela C.7, que não veio no texto: nenhum torque aqui. Medidas estimadas para a carcaça central do eixo dianteiro. A coroa não faz parte deste conjunto e não foi modelada.",
  numDesenho:{},
  steps:[
    {t:"Rolamentos nas meias caixas", d:"Prense os cones dos rolamentos (4) nas duas meias caixas do alojamento (6) (p. 533).", refs:["4","6"]},
    {t:"Discos", d:"Pacotes de discos de fricção (5) em cada meia caixa (p. 533).", refs:["5"]},
    {t:"Planetárias e satélites", d:"Engrenagens planetárias e satélites do kit (1) com as arruelas de encosto (2) no eixo em cruz (3) (p. 533).", refs:["1","2","3"]},
    {t:"Fechar a caixa", d:"Junte as meias caixas pelas marcas e aperte os parafusos M10x75 (7) com o selante indicado (p. 534).", refs:["7"]},
    {t:"Porcas de ajuste", d:"Caixa no suporte, porcas castelo (10) apertadas sem forçar até zerar a folga e pré-carregar os rolamentos; acerte a folga coroa/pinhão em <em>0,15 a 0,30 mm</em> (p. 524-526 e p. 451).", refs:["10"]},
    {t:"Travas", d:"Placas de travamento (9) com os parafusos M6x40 (8) nas porcas castelo (p. 521).", refs:["9","8"]}],
  build(P){
    const cast = M.cast(), st = M.steel(), zinc = M.zinc();
    /* 6 alojamento: duas meias caixas */
    { const o = new THREE.Group();
      o.add(mesh(new THREE.LatheGeometry([[3,-10.5],[4.2,-10.5],[4.2,-8],[6.5,-6.5],[7.6,-3],[7.6,-1.6],[10,-1.6],[10,0],[3,0]].map(([r,y])=>new THREE.Vector2(r,y)), 48).rotateX(Math.PI/2), cast));
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; o.add(cylZ(.6, .3, M.dark(), Math.cos(a)*8.8, Math.sin(a)*8.8, .05)); }
      P("6", o, [0,0,0], [0,0,10]); }
    { const o = new THREE.Group();
      o.add(mesh(new THREE.LatheGeometry([[3,0],[7.6,0],[7.6,2.5],[6.5,5.5],[4.2,7.5],[4.2,10.5],[3,10.5]].map(([r,y])=>new THREE.Vector2(r,y)), 48).rotateX(-Math.PI/2), cast));
      [0,1,2,3].forEach(k=>{ const a = k/4*Math.PI*2+Math.PI/4; const w = rbox(3.2, 3.2, 3.6, .6, cast); w.position.set(Math.cos(a)*6.6, Math.sin(a)*6.6, -2.4); o.add(w); });
      P("6", o, [0,0,0], [0,0,-12]); }
    /* 7 parafusos M10x75 */
    for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; P("7", bolt(V(0,0,-1), .5, 7.5, zinc, .85), [Math.cos(a)*8.8, Math.sin(a)*8.8, .9], [0,0,24]); }
    /* 1 kit: planetárias e satélites */
    [1,-1].forEach(s=>{ const g = mesh(new THREE.CylinderGeometry(2.6, 4.6, 2.2, 22).rotateX(s*Math.PI/2), st);
      P("1", wrap(g, cylZ(2.2, 3, st, 0, 0, s*2.4)), [0, 0, s*3.2], [0, 0, s*5]); });
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(([u,v])=>{ const g = mesh(new THREE.CylinderGeometry(1.4, 2.6, 1.8, 12), st);
      g.quaternion.setFromUnitVectors(V(0,1,0), V(-u,-v,0)); P("1", wrap(g), [u*3.3, v*3.3, 0], [u*5, v*5, 0]);
      const w = washer(V(u,v,0), 2.3, .9, .15, st); P("2", w, [u*4.4, v*4.4, 0], [u*9, v*9, 0]); });
    /* 3 eixo em cruz */
    P("3", cylX(.85, 9.8, st), [0,0,0], [0,0,0]);
    P("3", wrap(cylY(.85, 4.4, st, 0, 2.6, 0), cylY(.85, 4.4, st, 0, -2.6, 0)), [0,0,0], [0,0,0]);
    /* 5 pacotes de discos (embreagem do LS) */
    [1,-1].forEach(s=>{ const o = new THREE.Group();
      for(let i=0;i<6;i++){ const d = annZ(4.4, 2.2, .22, i%2 ? M.bronze() : st, 0, 0, s*i*.38); o.add(d); }
      P("5", o, [0,0,s*5.2], [0,0,s*16]); });
    /* 4 rolamentos */
    [1,-1].forEach(s=>{ const o = new THREE.Group(); o.add(annZ(5.6, 4.6, 2.2, st, 0, 0, -1.1)); o.add(annZ(4.25, 3.05, 2.4, st, 0, 0, -1.2));
      for(let k=0;k<16;k++){ const t = k/16*Math.PI*2; o.add(cylZ(.32, 1.8, M.dark(), Math.cos(t)*4.42, Math.sin(t)*4.42, 0)); }
      P("4", o, [0,0,s*9.3], [0,0,s*24]); });
    /* 10 porcas castelo (de ajuste) */
    [1,-1].forEach(s=>{ const sh = gearShape(5.9, 6.5, 14, 4.6); P("10", wrap(mesh(extZ(sh, 1.8, .05), st)), [0, 0, s*11.3 - .9], [0,0,s*32]); });
    /* 9 placas de travamento + 8 parafusos M6x40 */
    [1,-1].forEach(s=>{
      P("9", wrap(mesh(extZ(rrect(2.2, 2.6, .4), .3), st)), [0, 7.3, s*12.4], [0, 4, s*38]);
      P("8", bolt(V(0,0,-s), .3, 4, zinc, .5), [0, 7.6, s*12.8], [0, 4, s*44]); });
  }});
