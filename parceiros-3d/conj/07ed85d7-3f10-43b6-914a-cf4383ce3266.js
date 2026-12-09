/* Eixo Seletor Interno — 6075 P1 (6075G54) */
REG({ id:"07ed85d7-3f10-43b6-914a-cf4383ce3266", modelo:"P1",
  onde:"Dentro da caixa de marchas, em cima dos eixos: três trilhos paralelos ao comprimento do trator, com os garfos que empurram as luvas das marchas.",
  cam:[-.8,.6,1.1],
  fonte:"Desenho 6075G54 do catálogo P1 (a carcaça do desenho não é peça desta figura). Lista do conjunto de trilho e garfo e ordem de desmontagem: Manual de Serviço Linha 6000, p. 212-215 (sem torques; a tabela da p. 175 está sem os valores no texto). Os dois \"Bloco de marchas\" têm o mesmo nome no catálogo: o manual cita bloco 2-3 e bloco 1-R/4-5, por isso A8 ficou no trilho da 2ª/3ª e A12 nos outros dois (conferir). Pino guia (A11) posto nos furos dos trilhos e pino composto (A14) nos garfos, por suposição.",
  numDesenho:{"A3":"2","A4":"6","A16":"7","A1":"8","A9":"3","A5":"5","A10":"14"},
  steps:[
    {t:"Detentes", d:"Por baixo da carcaça: molas (A2, A13) e esferas (A6, A15) dos detentes; porca ranhurada (A10) fechando.", refs:["A2","A13","A6","A15","A10"]},
    {t:"Trilho da 4ª/5ª", d:"Monte o eixo seletor 4ª/5ª (A16) com o bloco (A12) e o garfo (A5).", refs:["A16","A12","A5"]},
    {t:"Pino de intertravamento", d:"Coloque o pino intertravado (A7) entre os trilhos: ele impede engatar duas marchas ao mesmo tempo.", refs:["A7"]},
    {t:"Trilho da 2ª/3ª", d:"Eixo seletor 2ª/3ª (A4) com o bloco (A8) e o garfo (A9).", refs:["A4","A8","A9"]},
    {t:"Trilho da 1ª e ré", d:"Eixo trambulador 1ª e ré (A3) com bloco (A12) e garfo da 1ª (A1). Desloque um pouco o garfo da 1ª para passar o trilho (p. 214).", refs:["A3","A1"]},
    {t:"Pinos", d:"Trave garfos e blocos com os pinos (A14, A11). Cuidado para o pino elástico não cair dentro da transmissão (p. 213).", refs:["A14","A11"]}],
  build(P){
    const steel = M.steel(), fm = M.cast(), zinc = M.zinc();
    const R = [{ref:"A3", z:-9, f:"A1", fx:-8, b:"A12", bx:12}, {ref:"A4", z:0, f:"A9", fx:0, b:"A8", bx:12}, {ref:"A16", z:9, f:"A5", fx:8, b:"A12", bx:12}];
    const CY = -13;
    const fork = (zr, big) => { const o = new THREE.Group(); const cx = zr, cy = CY, ro = big?7.6:7.2, ri = 6;
      const s = new THREE.Shape(), a0 = -.25, a1 = Math.PI+.25;
      s.moveTo(cx+Math.cos(a0)*ro, cy+Math.sin(a0)*ro); s.absarc(cx, cy, ro, a0, a1, false); s.lineTo(cx+Math.cos(a1)*ri, cy+Math.sin(a1)*ri); s.absarc(cx, cy, ri, a1, a0, true); s.closePath();
      const g = mesh(extX(s, 1.2, .15), fm); g.position.x = -.6; o.add(g);
      const arm = mesh(extX(poly([[-1.2,-.5],[1.2,-.5],[cx+2,cy+ro-.6],[cx-2,cy+ro-.6]]), 1.6, .2), fm); arm.position.x = -.8; o.add(arm);
      o.add(cylX(1.7, 4, fm));
      [a0, a1].forEach(a=>o.add(box(1.8, 1, 1, M.bronze(), 0, cy+Math.sin(a)*6.4, -(cx+Math.cos(a)*6.4))));
      return o; };
    R.forEach((r,i)=>{
      const rail = wrap(cylX(.8, 32, steel)); [-14,-11.5,-9].forEach(x=>rail.add(torus(.8, .12, M.dark(), "x").translateX(x)));
      P(r.ref, rail, [0,0,r.z], [0,0,r.z*1.2]);
      P(r.f, fork(r.z, i===0), [r.fx,0,r.z], [0,22+i*6,r.z*1.2]);
      P("A14", cylY(.3, 3.2, zinc), [r.fx,0,r.z], [0,30+i*6,r.z*1.2+3]);
      { const o = new THREE.Group(); const b = rbox(3, 3, 3.4, .5, fm); o.add(b); o.add(box(3.1, 1.4, 1, M.dark(), 0, 1, 0));
        P(r.b, o, [r.bx,1,r.z], [0,12,r.z*1.2]); }
      P("A11", cylY(.3, 2.4, zinc), [r.bx,1,r.z], [0,18,r.z*1.2+3]);
      /* detente embaixo do trilho */
      const ball = i<2 ? "A6" : "A15", spr = i<2 ? "A2" : "A13";
      P(ball, sphere(.4, M.steel()), [-11.5,-1.2,r.z], [0,-10,0]);
      P(spr, wrap(spring(.38, .07, 3, 7, zinc)), [-11.5,-4.8,r.z], [0,-16,0]);
    });
    P("A7", wrap(cylZ(.4, 7.4, steel, 0, 0, -4.5), cylZ(.4, 7.4, steel, 0, 0, 4.5)), [-14,0,0], [-10,-6,0]);
    P("A10", wrap(hexY(1.6, 1.2, steel), cylY(.8, 1.4, steel, 0, 1.2, 0)), [-11.5,-6.6,0], [0,-24,0]);
  }});
