/* Conjunto Espelho — 6075 P1 (6075G84) */
REG({ id:"433be8e3-5daa-4aab-8499-666b615ed731", modelo:"P1",
  onde:"Retrovisor do lado direito do operador, com a base presa na coluna da estrutura de proteção (ROPS) e o espelho para fora, virado para trás.",
  cam:[1.2,.5,-1],
  fonte:"Desenho 6075G84 do catálogo P1; ficha técnica do 6075 (retrovisor direito de série) e foto do posto do operador (Revista Cultivar). O manual não cobre o espelho: passos na ordem do desenho. O espelho esquerdo (A4) tem a mesma forma, espelhada, e aparece como alias do espelho (A2). Medidas estimadas (espelho ~26 x 16 cm, braço ~35 cm).",
  alias:{"A4":["A2"]},
  numDesenho:{"A2":"1","A4":"1","A1":"2"},
  steps:[
    {t:"Suporte", d:"Apoie o suporte do espelho (A3) na coluna, com os furos alinhados.", refs:["A3"]},
    {t:"Parafusos", d:"Prenda o suporte com os quatro parafusos M6 (A1). O manual não traz torque.", refs:["A1"]},
    {t:"Espelho", d:"Encaixe a haste do espelho (A2) no suporte e trave. Para o lado esquerdo, use o espelho esquerdo (A4).", refs:["A2","A4"]},
    {t:"Ajuste", d:"Sentado no banco, gire a haste e o espelho até ver a lateral e a traseira do trator ou do implemento.", refs:["A2"]}],
  build(P){
    const bk = M.black(), zn = M.zinc();
    /* suporte (base com bucha vertical) */
    { const o = new THREE.Group();
      const s = rrect(6, 10, 1.4); [[1.6,3.2],[-1.6,3.2],[1.6,-3.2],[-1.6,-3.2]].forEach(([a,b])=>s.holes.push(circle(a,b,.35)));
      const pl = mesh(extX(s, 1, .2), bk); pl.position.x = -.5; o.add(pl);
      const web = mesh(extY(poly([[0,0],[4,0],[4,-1.8],[0,-1.8]]), 9), bk); web.position.set(.4,-4.5,.9); o.add(web);
      o.add(cylY(1.8, 9, bk, 5, 0, -0));
      [1,-1].forEach(y=>o.add(box(4,.8,.8,bk,3,y*3.8,2.4)));
      P("A3", o, [0,0,0], [0,0,10]); }
    /* parafusos */
    [[3.2,1.6],[-3.2,1.6],[3.2,-1.6],[-3.2,-1.6]].forEach(([y,z])=>P("A1", bolt(V(-1,0,0), .3, 1.6, zn, .55), [.6, y, z], [3, 0, z*4]));
    /* espelho com haste */
    { const o = new THREE.Group();
      o.add(cylY(.9, 10, M.steel(), 0, 5, 0));
      o.add(tube([[0,9.5,0],[0,11,-.5],[-.5,14,-6],[-1.5,23,-22],[-2,27,-30]], .8, M.steel(), 50));
      const head = new THREE.Group();
      const back = rbox(3, 16, 26, 2.5, bk); head.add(back);
      const gl = mesh(extX(rrect(23.5, 13.5, 2), .2), M.color(0xc9d6de, .95, .05)); gl.position.x = 1.45; head.add(gl);
      head.add(sphere(1.2, bk, -1.8, 0, 0));
      head.position.set(-1, 30, -38); head.rotation.y = -.12; o.add(head);
      P("A2", o, [5,0,0], [0,16,-6]); }
  }});
