/* Conjunto Caixa de Transferência (caixa de descida 4x4) — 6075 P1 (6075G58) */
REG({ id:"37294fb0-1460-4a8a-a94e-7c5c32d93e92", modelo:"P1",
  onde:"Embaixo da caixa de marchas, na parte de trás: desce a força do eixo de marchas até o eixo de saída que vai para a tração dianteira (4x4).",
  cam:[-.9,.4,-1.1],
  fonte:"Desenho 6075G58 do catálogo P1. O manual de serviço da linha 6000 não traz a caixa de descida 4x4 em texto (só a tabela de torques sem valores, p. 175, que cita o plugue de drenagem magnético e os parafusos M12 da caixa). Ordem dos passos pelo desenho. Formas e medidas estimadas pelo desenho e pelas medidas dos rolamentos (62x30x21,25; 40x90x23; 35x80x21).",
  semModelo:{"A11":"\"Eixo de Saída\" (006520782U01) está na lista, mas o desenho mostra um só eixo de saída, que foi ligado ao \"Eixo de saída (4X4)\" (A14); pode ser versão alternativa. Conferir.",
    "A21":"Calço do eixo do pinhão 0,2 mm: está na lista, mas não aparece no desenho e a posição não foi identificada.",
    "A26":"Calço do eixo principal (seção de velocidade): está na lista, mas não aparece no desenho e a posição não foi identificada.",
    "A30":"Calço do eixo principal (seção de velocidade): está na lista, mas não aparece no desenho e a posição não foi identificada."},
  numDesenho:{"A12":"1","A4":"2","A6":"3","A2":"5","A5":"8","A9":"9","A1":"10","A20":"12","A15":"13","A17":"15","A19":"16","A27":"17","A23":"19","A22":"21","A25":"22","A24":"23","A29":"24","A33":"25","A36":"29"},
  steps:[
    {t:"Carcaça", d:"Carcaça da caixa de descida (A17) com pinos (A31), luva guia (A34), pino guia (A35) e bujão de dreno magnético (A32).", refs:["A17","A31","A34","A35","A32"]},
    {t:"Eixo intermediário", d:"Eixo intermediário (A2) com rolamentos cônicos (A4), engrenagem intermediária T25 (A12), espaçadores (A6, A7) e porca (A10).", refs:["A2","A4","A12","A6","A7","A10"]},
    {t:"Pré-carga dos cônicos", d:"Ajuste a pré-carga dos rolamentos cônicos com os calços (A16, A3, A8, A13: 0,1 / 0,2 / 0,4 mm) e feche com a tampa (A19) e parafusos (A18).", refs:["A16","A3","A8","A13","A19","A18"]},
    {t:"Eixo de saída", d:"Eixo de saída 4x4 (A14) com rolamento 35x80x21 (A27), engrenagem de saída T33 (A5), luva de acoplamento (A9) e rolamento 40x90x23 (A20).", refs:["A14","A27","A5","A9","A20"]},
    {t:"Tampa da frente", d:"Tampa aberta (A15) com vedador do eixo de saída (A1) e parafusos (A18).", refs:["A15","A1"]},
    {t:"Engate 4x4", d:"Eixo guia (A24) com bloco do detente (A22), esfera (A23) e pino elástico (A28); por fora vedador (A33), arruela de vedação (A29) e chapa de travamento (A25).", refs:["A24","A22","A23","A28","A33","A29","A25"]},
    {t:"Fixação", d:"Prenda a caixa de descida embaixo da caixa de marchas com os parafusos M12 (A36).", refs:["A36"]}],
  build(P){
    const red = M.cast(), st = () => M.steel(), zinc = M.zinc();
    const IY = 0, OY = -12;
    const gear = (z, w, hole) => { const rt = (z+2)*.207, rr = (z-2.5)*.207; const g = mesh(extX(gearShape(rr, rt, z, hole), w, .06), st()); g.position.x = -w/2; return wrap(g); };
    const brg = (ro, ri, w, taper) => { const o = new THREE.Group(), m = st(); o.add(annX(ro, ro-.5, w, m, -w/2)); o.add(annX(ri+.5, ri, w, m, -w/2));
      o.add(annX(ro-.5, ri+.5, .12, taper ? M.bronze() : M.dark(), w/2-.15)); return o; };
    /* carcaça */
    { const o = new THREE.Group();
      [-1,1].forEach(s=>o.add(box(18, 30, 1.4, red, 0, -7, s*9.3))); o.add(box(18, 1.4, 20, red, 0, -22.3, 0));
      [-9.3, 9.3].forEach(x=>{ const w = rrect(20, 32, 3); w.holes.push(circle(0, IY+7, 3.6)); w.holes.push(circle(0, OY+7, 4.6)); const f = mesh(extX(w, 1.4, .2), red); f.position.set(x-.7, -7, 0); o.add(f); });
      const tf = rrect(22, 26, 2); tf.holes.push(rrect(16, 20, 1.5)); const t = mesh(extY(tf, 1.2), red); t.position.set(0, 8, 0); o.add(t);
      [[-11,-12],[11,-12],[-11,12],[11,12]].forEach(([x,z])=>o.add(cylY(1.8, 4, red, x, 6.5, z)));
      o.add(cylX(5.6, 3, red, 10.5, IY, 0)); o.add(cylX(6.4, 2, red, -10.3, OY, 0));
      o.add(cylZ(2, 3, red, -3, -20, -10.5));
      P("A17", o, [0,0,0], [0,8,0]); }
    [[-8,10],[8,-10]].forEach(([x,z])=>P("A31", cylY(.4, 1.8, st()), [x,9.6,z], [0,10,0]));
    P("A34", annY(1, .7, 1.4, st()), [8,9,10], [0,12,0]);
    P("A35", cylY(.4, 3, st()), [-8,9.4,-10], [0,14,0]);
    P("A32", wrap(hexY(1.1, 1, st()), cylY(.65, 1.2, st(), 0, 1, 0)), [4,-23.6,0], [0,-10,0]);
    /* eixo intermediário */
    P("A2", wrap(cylX(1.5, 22, st(), 0, 0, 0), mesh(extX(gearShape(1.7, 1.95, 20), 6), st()).translateX(-3), cylX(1.2, 2.5, st(), 12.2, 0, 0)), [0,IY,0], [30,0,0]);
    [[-6.8,"a"],[6.8,"b"]].forEach(([x])=>P("A4", brg(3.1, 1.5, 2.1, true), [x,IY,0], [x>0?22:-12,0,0]));
    P("A12", gear(25, 3, 1.95), [0,IY,0], [0,14,0]);
    P("A6", wrap(annX(2.2, 1.5, 1.5, st(), -.75)), [-3.3,IY,0], [-8,6,0]);
    P("A7", wrap(annX(2.2, 1.5, .8, st(), -.4)), [4.2,IY,0], [14,6,0]);
    P("A10", wrap(hexX(2, 1.2, st())), [13.4,IY,0], [44,0,0]);
    [["A16",.3,0],["A3",.1,1],["A8",.12,2],["A13",.16,3]].forEach(([r,t,k])=>P(r, wrap(annX(3.1, 2.2, t, M.zinc(), 0)), [8.1+k*.05,IY,0], [26+k*1.6,0,0]));
    { const o = new THREE.Group(); o.add(annX(6.5, 1.4, 1, red, 0)); o.add(cylX(4.4, 1.5, red, 1.5));
      [0,1,2,3].forEach(k=>{ const a = k/4*Math.PI*2+Math.PI/4; o.add(cylX(.8, 1.2, red, .5, Math.cos(a)*5.5, Math.sin(a)*5.5)); });
      P("A19", o, [12,IY,0], [34,0,0]); }
    /* eixo de saída */
    { const o = new THREE.Group(), m = st();
      const sp = mesh(extX(gearShape(1.7, 1.95, 22), 9), m); sp.position.x = -33; o.add(sp);
      o.add(cylX(2, 18, m, -15)); o.add(cylX(1.75, 10, m, 0.5));
      const s2 = mesh(extX(gearShape(1.95, 2.25, 24), 6), m); s2.position.x = -4; o.add(s2);
      P("A14", o, [0,OY,0], [-24,0,0]); }
    P("A27", brg(4, 1.75, 2.1), [6.5,OY,0], [16,0,0]);
    P("A5", gear(33, 3, 2.25), [1.5,OY,0], [6,-8,0]);
    P("A9", wrap(annX(3.4, 2.25, 3, st(), -1.5), annX(3.6, 3, .8, M.dark(), -.4)), [-4.5,OY,0], [-8,-10,0]);
    P("A20", brg(4.5, 2, 2.3), [-9.3,OY,0], [-20,0,0]);
    { const o = new THREE.Group(); o.add(annX(7, 2, 1, red, -1)); o.add(cylX(5, 4, red, -3)); o.add(annX(5, 2, .5, red, -5.3));
      [0,1,2,3].forEach(k=>{ const a = k/4*Math.PI*2; o.add(cylX(.8, 1.2, red, -.6, Math.cos(a)*6, Math.sin(a)*6)); });
      P("A15", o, [-10.6,OY,0], [-32,0,0]); }
    P("A1", wrap(annX(3, 1.75, 1.95, M.rubber(), -1)), [-14.5,OY,0], [-44,0,0]);
    [[IY,12.8,5.5,4],[OY,-11.8,6,4]].forEach(([y,x,r,n])=>{ for(let k=0;k<n;k++){ const a = k/n*Math.PI*2+(y===IY?Math.PI/4:0);
      P("A18", bolt(V(x>0?-1:1,0,0), .4, 2.5, zinc, .75), [x,y+Math.cos(a)*r,Math.sin(a)*r], [x>0?40:-40,0,0]); } });
    /* engate 4x4 */
    P("A24", wrap(cylZ(.9, 18, st(), 0, 0, 0), box(.6, 4, 1.2, st(), 0, -1.8, -9.6)), [-3,-20,-3], [0,-10,-10]);
    P("A22", wrap(rbox(2.6, 3, 2.6, .4, M.cast()), box(1.2, 4, .8, M.cast(), 0, 3, 0)), [-3,-20,1], [0,-16,6]);
    P("A23", sphere(.4, st()), [-3,-21.9,3], [0,-20,8]);
    P("A28", cylY(.3, 2.4, zinc), [-3,-20,-1], [0,-22,4]);
    P("A33", wrap(annZ(1.6, .92, .64, M.rubber(), 0, 0, 0)), [-3,-20,-10.8], [0,-10,-18]);
    P("A29", wrap(annZ(1.8, 1, .2, M.zinc(), 0, 0, 0)), [-3,-20,-11.6], [0,-10,-22]);
    P("A25", wrap(mesh(extZ((()=>{ const s = new THREE.Shape(); s.absarc(0,0,2,0,Math.PI*2,false); s.holes.push(circle(0,0,.95)); return s; })(), .3), st()), box(2.6, 2, .3, st(), 2.4, 1, .15)), [-3,-20,-12.1], [0,-10,-26]);
    /* fixação */
    [[-11,-12],[11,-12],[-11,12],[11,12]].forEach(([x,z])=>P("A36", bolt(V(0,1,0), .6, 3.5, zinc, 1.05), [x,4.4,z], [0,-16,0]));
  }});
