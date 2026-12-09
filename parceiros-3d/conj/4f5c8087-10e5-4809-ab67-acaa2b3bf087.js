/* espelho */
REG({ id:"4f5c8087-10e5-4809-ab67-acaa2b3bf087", onde:"No lado esquerdo do posto do operador: o suporte de tubo quadrado é preso por dois parafusos verticais na borda do para-lama esquerdo, sai para fora (+Z) e sobe; o espelho fica no alto, virado para trás, para o operador ver a traseira.", cam:[-.6,.6,1.4],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte", d:"Apoie a ponta do suporte do espelho (2) sobre a borda do para-lama, com a curva para fora.", refs:["2"]},
    {t:"Parafusos", d:"Passe os dois parafusos flangeados M8x120 (1) de cima para baixo pelo tubo e pelo para-lama.", refs:["1"]},
    {t:"Por baixo", d:"Arruelas planas (3) e porcas flangeadas M8 (5) por baixo; aperte sem amassar o tubo.", refs:["3","5"]},
    {t:"Espelho", d:"Encaixe o espelho esquerdo (4) no pino com rosca da ponta do suporte e regule a posição de visão antes de apertar.", refs:["4"]}],
  build(P0){
    /* assentado no tampo abaulado do para-lama, um pouco para dentro da borda (2,5 cm acima e 2,5 cm para fora da posição anterior) */
    const P = (r, o, b, e) => P0(r, o, [b[0], b[1]+2.5, b[2]+2.5], e);
    const zn = M.zinc(), TB = 3.6;
    /* 2: suporte de tubo quadrado */
    { const o = new THREE.Group(), m = M.black();
      const seg = (a, b) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length();
        const g = rbox(L+TB*.5, TB, TB, .6, m); g.position.copy(A.clone().add(B).multiplyScalar(.5)); g.quaternion.setFromUnitVectors(V(1,0,0), d.normalize()); return g; };
      const K = [[-5,0,0],[4,0,0],[4,0,6],[-6,0,40],[-10,30,58]];
      o.add(seg(K[0],K[1])); o.add(seg(K[1],K[2])); o.add(seg(K[2],K[3])); o.add(seg(K[3],K[4]));
      [[-3.5,0,0],[2.5,0,0]].forEach(([x])=>{ o.add(place(annY(.9,.45,.15, zn), x, TB/2, 0)); });
      /* chapa da ponta e pino com olhal */
      const tp = box(5, .4, 5, m); tp.position.set(-10, 30+TB/2+.2, 58); o.add(tp);
      o.add(cylY(.6, 4, zn, -10, 34, 58));
      const eye = torus(1.5, .45, zn, "x"); eye.position.set(-10, 37.5, 58); o.add(eye);
      o.add(cylY(.5, 4, M.color(0x111111,.3,.6), -10, 39, 59.6));
      P("2", o, [0,0,0], [0,0,0]); }
    [[-3.5],[2.5]].forEach(([x],k)=>{
      P("1", bolt(V(0,-1,0), .4, 12, zn, .7), [x, TB/2+.15, 0], [0, 14+k*4, 0]);
      P("3", washer(V(0,-1,0), 1.4,.45,.3, zn), [x, -TB/2-6.3, 0], [0, -6-k*3, 0]);
      P("5", nut(V(0,-1,0), .4, .8, zn), [x, -TB/2-7.0, 0], [0, -10-k*3, 0]); });
    /* 4: espelho retangular com moldura, virado para trás */
    { const o = new THREE.Group();
      const fr = mesh(extX(rrect(19, 26, 3), 2.2, .4), M.color(0x1c1e20,.1,.6)); fr.position.x = -2.2; o.add(fr);
      const gl = mesh(extX(rrect(17, 24, 2.4), .2), M.color(0xdfe7ec,1,.05)); gl.position.x = .2; o.add(gl);
      o.add(cylX(1.2, 2, M.color(0x1c1e20,.1,.6), -3.2, 0, 0));
      P("4", o, [-6, 40, 64], [-6, 6, 18]); }
  }});
