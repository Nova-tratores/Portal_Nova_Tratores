/* Rolamento desligador da transmissão (mecanismo de liberação da embreagem dupla) — 6075 P1 (6075G52) */
REG({ id:"f89e314f-715a-4e61-9dca-48bde5c2cb05", modelo:"P1",
  onde:"Dentro da caixa da embreagem, entre o motor e a caixa de marchas: luvas e rolamentos que empurram os dedos da embreagem principal e da TDP, acionados por dois eixos transversais.",
  cam:[-.9,.5,1.1],
  fonte:"Desenho 6075G52 do catálogo P1. Lista do conjunto e observações (graxa Kluber L140 nas luvas, folga de 3,0 mm entre os dedos e os rolamentos, deslizamento suave): Manual de Serviço Linha 6000, p. 163; folga do mancal de liberação 2 mm, altura das alavancas 103 e 144 mm e folga do pedal 2 mm (principal) / 3 mm (TDP): p. 160. Sem torques no texto. Qual eixo é o de cima e qual luva é a de dentro foi deduzido pela altura das alavancas (p. 160): conferir.",
  numDesenho:{"A8":"13","A11":"15","A9":"17"},
  steps:[
    {t:"Luva guia", d:"Luva da carcaça principal (A12) na caixa da embreagem, com o pino graxeiro (A13).", refs:["A12","A13"]},
    {t:"Luva principal", d:"Engraxe com Kluber L140 e passe a luva de impulso principal (A5) com o rolamento desligador (A1) e o anel de retenção (A14). Ela tem que deslizar suave (p. 163).", refs:["A5","A1","A14"]},
    {t:"Luva da TDP", d:"Luva da carcaça da TDP (A15), luva de impulso da TDP (A3) e rolamento da embreagem da TDP (A4), também engraxadas.", refs:["A15","A3","A4"]},
    {t:"Eixos e garfos", d:"Eixo da embreagem principal (A6) e eixo da TDP (A16) nas buchas (A8); garfo da TDP (A7) com o pino composto (A2) e os pinos do garfo (A18) nas orelhas das luvas.", refs:["A6","A16","A8","A7","A2","A18"]},
    {t:"Mola de retorno", d:"Eixo de retorno (A10), mola (A11) e retentor da mola (A17) preso pelo parafuso (A9).", refs:["A10","A11","A17","A9"]},
    {t:"Folgas", d:"Garanta <em>3,0 mm</em> entre os dedos da embreagem e os rolamentos (p. 163). Folga do pedal: <em>2 mm</em> principal e <em>3 mm</em> TDP (p. 160).", refs:["A1","A4"]}],
  build(P){
    const st = () => M.steel(), cast = M.cast(), zinc = M.zinc();
    const bearing = (ro, ri, w) => { const o = new THREE.Group(), m = st();
      o.add(annX(ro, ro-.7, w, m, -w/2)); o.add(annX(ri+.6, ri, w, m, -w/2)); o.add(annX(ro-.7, ri+.6, w*.8, M.dark(), -w*.4)); return o; };
    /* luva guia (1) */
    { const o = new THREE.Group();
      o.add(annX(3.6, 3.0, 20, cast, -6));
      const s = rrect(18, 13, 3); s.holes.push(circle(0,0,3.0)); [[-7,4.8],[7,4.8],[-7,-4.8],[7,-4.8]].forEach(([a,b])=>s.holes.push(circle(a,b,.6)));
      const f = mesh(extX(s, 1.2, .1), cast); f.position.x = 14; o.add(f);
      o.add(annX(4.3, 3.6, 1.4, cast, 12.6));
      P("A12", o, [0,0,0], [26,0,0]); }
    P("A13", wrap(cylY(.35, .8, M.brass(), 0, .4, 0), hexY(.55, .5, M.brass())), [13,4.4,0], [30,10,0]);
    /* luva de impulso principal + rolamento */
    { const o = new THREE.Group();
      o.add(annX(4.2, 3.65, 17, cast, -9));
      [-1,1].forEach(s=>{ o.add(rbox(3.6, 3.4, 2.6, .4, cast).translateX(6).translateZ(s*5.2)); });
      o.add(annX(5.3, 4.2, 3.6, cast, 4.2));
      P("A5", o, [0,0,0], [8,0,0]); }
    P("A1", bearing(5.2, 4.2, 1.8), [-9.6,0,0], [-18,0,0]);
    P("A14", torus(4.25, .15, M.dark(), "x"), [-8.2,0,0], [-14,0,0]);
    /* luva da TDP */
    P("A15", wrap(annX(4.45, 4.22, 6, M.bronze(), -3)), [-1,0,0], [-1,0,-14]);
    { const o = new THREE.Group();
      o.add(annX(5.6, 4.45, 7, cast, -4.5));
      [-1,1].forEach(s=>{ o.add(rbox(3.2, 3.4, 2.6, .4, cast).translateX(.6).translateZ(s*7.2)); });
      o.add(annX(6.6, 5.6, 2.6, cast, -.7));
      P("A3", o, [0,0,0], [-4,0,0]); }
    P("A4", bearing(7.6, 5.6, 2.0), [-5.6,0,0], [-12,0,0]);
    /* eixo principal (em cima) com braços */
    { const o = new THREE.Group();
      o.add(cylZ(1.25, 46, st(), 0, 0, 0));
      [-1,1].forEach(s=>{ o.add(cylZ(2, 2.4, st(), 0, 0, s*6.6)); o.add(rbox(1.8, 9.5, 1.4, .3, st()).translateY(-5).translateZ(s*6.6)); });
      P("A6", o, [6,10,0], [6,22,0]); }
    /* eixo da TDP (embaixo) e garfo */
    { const o = new THREE.Group(); o.add(cylZ(1.25, 46, st(), 0, 0, 0)); o.add(box(.6, 2, 2, st(), 0, 0, 23.6));
      P("A16", o, [.6,-11,0], [.6,-24,0]); }
    { const o = new THREE.Group();
      o.add(cylZ(2, 20, cast, 0, 0, 0));
      [-1,1].forEach(s=>o.add(rbox(1.8, 10, 1.4, .3, cast).translateY(5.2).translateZ(s*8.8)));
      P("A7", o, [.6,-11,0], [.6,-17,0]); }
    P("A2", cylY(.35, 4.4, zinc), [.6,-11,5], [.6,-17,-12]);
    P("A2", cylY(.35, 4.4, zinc), [.6,-11,-5], [.6,-17,-12]);
    /* pinos do garfo nas orelhas das luvas */
    [-1,1].forEach(s=>{ P("A18", cylZ(.55, 2.2, st()), [6,1.2,s*7.2], [6,1.2,s*14]);
                       P("A18", cylZ(.55, 2.2, st()), [.6,-1.2,s*9.4], [.6,-1.2,s*16]); });
    /* buchas dos eixos */
    [-1,1].forEach(s=>{ P("A8", wrap(annZ(1.8, 1.27, 2.4, M.bronze(), 0, 0, -1.2)), [6,10,s*20.5], [6,22,s*30]);
                       P("A8", wrap(annZ(1.8, 1.27, 2.4, M.bronze(), 0, 0, -1.2)), [.6,-11,s*20.5], [.6,-24,s*30]); });
    /* retorno por mola */
    { const o = new THREE.Group(); o.add(cylZ(2, 1.6, cast, 0, 0, 0)); o.add(rbox(1.6, 6.5, 1.2, .3, cast).translateY(3.4)); o.add(cylZ(.5, 1.6, M.dark(), 0, 6.2, 0));
      P("A10", o, [.6,-11,17], [.6,-11,34]); }
    { const sp = spring(.55, .1, 10, 16, M.dark()); sp.rotation.z = -Math.PI/2;
      P("A11", wrap(sp), [1.2,-4.8,17], [4,0,40]); }
    { const s = rrect(3, 4, .6); s.holes.push(circle(0,1,.55)); s.holes.push(circle(0,-1.2,.3));
      P("A17", wrap(mesh(extX(s, .4, .05), st())), [11.4,-4.8+1.2-1.2,17], [16,0,40]); }
    P("A9", bolt(V(-1,0,0), .5, 3.5, zinc, .95), [12.4,-3.6,17], [22,0,40]);
  }});
