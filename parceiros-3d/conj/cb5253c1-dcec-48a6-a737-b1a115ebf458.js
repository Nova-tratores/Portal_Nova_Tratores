/* Diferencial (eixo dianteiro, códigos 006514...) — 6075 P1 */
REG({ id:"cb5253c1-dcec-48a6-a737-b1a115ebf458", modelo:"P1",
  onde:"Dentro da carcaça central do eixo dianteiro 4WD: caixa do diferencial de deslizamento limitado, com pacotes de discos dos dois lados, apoiada em dois rolamentos e regulada pelas porcas castelo.",
  cam:[.9,.6,1.1],
  fonte:"Desenho do catálogo P1. Ordem pelo Manual de Serviço Linha 6000: grupo diferencial (LS), p. 532-534 (meias caixas, discos, planetárias, satélites, arruelas; selante nos parafusos); porcas de ajuste e travas, p. 521-526; folga coroa/pinhão 0,15 a 0,30 mm, p. 432 e 451; pacote de discos (placas de pressão e discos de fricção), p. 446; pino do eixo dos satélites, p. 429 e 445. Torques do capítulo Carraro ficam na tabela C.7, que não veio no texto: nenhum torque aqui. A coroa não faz parte deste conjunto.",
  numDesenho:{},
  steps:[
    {t:"Rolamentos", d:"Prense os rolamentos (11) nas meias caixas do alojamento (6) (p. 533).", refs:["11","6"]},
    {t:"Pacotes de discos", d:"Placas de acionamento e discos (5) em cada meia caixa, na ordem da p. 446.", refs:["5"]},
    {t:"Planetárias e satélites", d:"Planetárias e satélites do kit (1) com as arruelas de pressão (2) no eixo (3); trave o eixo com o pino (4) (p. 429 e 533).", refs:["1","2","3","4"]},
    {t:"Fechar a caixa", d:"Junte as meias caixas pelas marcas e aperte os parafusos M10x75 (7) com o selante indicado (p. 534).", refs:["7"]},
    {t:"Porcas castelo", d:"Porcas castelo (10) sem forçar até pré-carregar os rolamentos; folga coroa/pinhão <em>0,15 a 0,30 mm</em> (p. 524-526 e p. 432).", refs:["10"]},
    {t:"Travas", d:"Placas de travamento (9) e parafusos M6x40 (8) (p. 521).", refs:["9","8"]}],
  build(P){
    const cast = M.cast(), st = M.steel(), zinc = M.zinc();
    /* 6 alojamento: duas meias caixas */
    { const o = new THREE.Group();
      o.add(mesh(new THREE.LatheGeometry([[3,-11.5],[4.2,-11.5],[4.2,-9],[6.6,-7.5],[7.6,-3],[7.6,-1.6],[10,-1.6],[10,0],[3,0]].map(([r,y])=>new THREE.Vector2(r,y)), 48).rotateX(Math.PI/2), cast));
      P("6", o, [0,0,0], [0,0,10]); }
    { const o = new THREE.Group();
      o.add(mesh(new THREE.LatheGeometry([[3,0],[7.6,0],[7.6,3],[6.6,7.5],[4.2,8.5],[4.2,11.5],[3,11.5]].map(([r,y])=>new THREE.Vector2(r,y)), 48).rotateX(-Math.PI/2), cast));
      [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2+.5; const w = rbox(3.4, 3, 4, .6, cast); w.position.set(Math.cos(a)*6.8, Math.sin(a)*6.8, -3.2); o.add(w); });
      P("6", o, [0,0,0], [0,0,-12]); }
    for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; P("7", bolt(V(0,0,-1), .5, 7.5, zinc, .85), [Math.cos(a)*8.8, Math.sin(a)*8.8, .9], [0,0,26]); }
    /* 1 kit: planetárias + satélites */
    [1,-1].forEach(s=>{ const g = mesh(new THREE.CylinderGeometry(2.6, 4.4, 2.2, 22).rotateX(s*Math.PI/2), st);
      P("1", wrap(g, cylZ(2.2, 2.6, st, 0, 0, s*2.3)), [0, 0, s*3.1], [0, 0, s*5]); });
    [1,-1].forEach(v=>{ const g = mesh(new THREE.CylinderGeometry(1.4, 2.6, 1.8, 12), st);
      g.quaternion.setFromUnitVectors(V(0,1,0), V(0,-v,0)); P("1", wrap(g), [0, v*3.3, 0], [0, v*6, 0]);
      P("2", washer(V(0,v,0), 2.3, .9, .15, st), [0, v*4.4, 0], [0, v*10, 0]); });
    P("3", cylY(.85, 10.4, st), [0,0,0], [-8,0,0]);
    /* 4 pinos (2): um em cada ponta do eixo dos satélites */
    [1,-1].forEach(v=>P("4", cylX(.3, 2.6, M.zinc()), [0, v*4.6, 0], [-14, v*6, 0]));
    /* 5 pacotes de placas e discos */
    [1,-1].forEach(s=>{ const o = new THREE.Group();
      for(let i=0;i<11;i++){ const d = i%2 ? annZ(4.5, 2.4, .2, M.bronze(), 0, 0, s*i*.34) : wrap(mesh(extZ(gearShape(4.3, 4.7, 8, 2.4), .2), st)); if(!(i%2)) d.position.z = s*i*.34; o.add(d); }
      P("5", o, [0,0,s*4.6], [0,0,s*16]); });
    /* 11 rolamentos */
    [1,-1].forEach(s=>{ const o = new THREE.Group(); o.add(annZ(5.6, 4.6, 2.2, st, 0, 0, -1.1)); o.add(annZ(4.25, 3.05, 2.4, st, 0, 0, -1.2));
      for(let k=0;k<16;k++){ const t = k/16*Math.PI*2; o.add(cylZ(.32, 1.8, M.dark(), Math.cos(t)*4.42, Math.sin(t)*4.42, 0)); }
      P("11", o, [0,0,s*10.3], [0,0,s*26]); });
    [1,-1].forEach(s=>{ P("10", wrap(mesh(extZ(gearShape(5.9, 6.5, 14, 4.6), 1.8, .05), st)), [0, 0, s*12.3 - .9], [0,0,s*34]);
      P("9", wrap(mesh(extZ(rrect(2.2, 2.6, .4), .3), st)), [0, 7.3, s*13.4], [0, 4, s*40]);
      P("8", bolt(V(0,0,-s), .3, 4, zinc, .5), [0, 7.6, s*13.8], [0, 4, s*46]); });
  }});
