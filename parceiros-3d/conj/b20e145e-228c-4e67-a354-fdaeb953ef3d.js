/* Farol de serviço — 6075 P1 (6075G94) */
REG({ id:"b20e145e-228c-4e67-a354-fdaeb953ef3d", modelo:"P1",
  onde:"Na frente do trator, dentro da grade do capô: os dois faróis principais, lado a lado, logo acima da moldura inferior da grade.",
  cam:[-1.3,.5,.9],
  fonte:"Desenho 6075G94 do catálogo P1 (mostra um farol; o outro é o espelho). Troca da lâmpada: Manual de Serviço Linha 6000, p. 373 (e p. 61); ajuste do facho: p. 372; lâmpada 55/60 W, dois faróis no suporte da grade dianteira, lente transparente: p. 357. Sem torques no manual. Os faróis de moldura preta (A2, A3) têm a mesma forma dos claros e aparecem como alias. Medidas estimadas pela foto da frente (farol ~22 x 14 cm).",
  alias:{"A2":["A1"],"A3":["A6"]},
  numDesenho:{"A1":"1","A6":"1","A2":"1","A3":"1","A4":"2","A7":"3","A8":"4","A5":"5"},
  steps:[
    {t:"Farol na grade", d:"Encaixe o farol esquerdo (A1) e o direito (A6) no suporte da grade dianteira. Os de moldura preta (A2, A3) montam igual.", refs:["A1","A6","A2","A3"]},
    {t:"Fixação", d:"Prenda cada farol com os parafusos M6 (A5) nas orelhas da carcaça. O manual não traz torque para eles.", refs:["A5"]},
    {t:"Tubos de ventilação", d:"Coloque os tubos de ventilação (A8) nos respiros da carcaça; eles evitam que a lente embace.", refs:["A8"]},
    {t:"Lâmpada", d:"Pela traseira do farol (p. 373): solte a tira elástica da trava, coloque a lâmpada halógena 55/60 W (A4) no soquete sem tocar no vidro e trave de novo.", refs:["A4"]},
    {t:"Tampa de borracha", d:"Recoloque o tampão contra poeiras (A7) e confirme o encaixe correto da tampa (p. 373).", refs:["A7"]},
    {t:"Ajuste do facho", d:"Retire a placa acima do farol; o parafuso amarelo ajusta na vertical e o vermelho na horizontal (p. 372). Mire numa parede a 3 m, trator em piso plano.", refs:["A1","A6"]}],
  build(P){
    const lamp = (side) => { const o = new THREE.Group(), pl = M.plastic(), chrome = M.zinc();
      /* carcaça traseira */
      const body = rbox(13, 13, 21, 3, pl); body.position.set(5.5, 0, 0); o.add(body);
      /* moldura frontal */
      const fr = mesh(extX(rrect(22, 14.5, 3), 1.6, .4), M.color(side==="L"?0xd8dcdc:0xd0d4d4, .4, .35)); fr.position.x = -1.6; o.add(fr);
      /* refletor */
      const refl = lathe([[0,0],[2,.3],[5,1.6],[6.4,3.4],[6.6,4]], chrome, 36); refl.rotation.z = Math.PI/2; refl.position.x = 2.8; refl.scale.set(1,1,1.45); o.add(refl);
      /* lente */
      const lens = mesh(extX(rrect(20.6, 13, 2.6), .6, .15), M.glass()); lens.position.x = -2.2; o.add(lens);
      /* mancha da lâmpada atrás da lente */
      o.add(sphere(1.2, M.white(), -.8, 0, 0));
      /* boss traseiro do soquete */
      o.add(cylX(5, 4, pl, 13.5, 0, 0));
      /* orelhas de fixação */
      [[-5.5,9.5],[4.8,-9.5]].forEach(([y,z])=>{ const e = mesh(extX(rrect(3.4,3.4,1),1.2,.1), pl); e.position.set(4, y, z); o.add(e); });
      /* respiros */
      o.add(cylY(.45, 1.4, pl, 8, 7, 3)); o.add(cylY(.45, 1.4, pl, 8, -7, -3));
      return o; };
    [["A1","L",17],["A6","R",-17]].forEach(([ref,s,z])=>{
      const sg = s==="L"?1:-1;
      P(ref, lamp(s), [0,0,z], [0,0,sg*14]);
      /* lâmpada H4 */
      { const b = new THREE.Group(); b.add(cylX(1.25, 1.6, M.glass(), -1.6)); b.add(sphere(1.25, M.glass(), -2.4)); b.add(cylX(.5, 1.5, M.steel(), -1.6));
        b.add(mesh(extX(rrect(3.6,3.6,.6),.5,.05), M.steel())); b.add(cylX(1.4, 1.8, M.plastic(), 1.4));
        [-.6,.6].forEach(y=>b.add(box(.9,.6,.15, M.brass(), 2.8, y, 0))); b.add(box(.9,.15,.6, M.brass(), 2.8, 0, .6));
        P("A4", b, [14,0,z], [22,0,0]); }
      /* tampão contra poeiras */
      { const c = lathe([[0,0],[5.6,0],[5.6,.8],[5.2,1.6],[4.4,2.6],[0,2.8]], M.rubber(), 36); c.rotation.z = -Math.PI/2;
        P("A7", wrap(c), [15.5,0,z], [34,0,0]); }
      /* tubos de ventilação (capinhas) */
      [[7,3],[-7,-3]].forEach(([y,dz])=>{ const t = wrap(cylY(.65, 1.6, M.rubber()), sphere(.65, M.rubber(), 0, .8, 0)); if(y<0) t.rotation.x = Math.PI;
        P("A8", t, [8, y+Math.sign(y)*1.4, z+dz], [0, Math.sign(y)*8, 0]); });
      /* parafusos */
      [[-5.5,9.5],[4.8,-9.5]].forEach(([y,dz])=>P("A5", bolt(V(1,0,0), .3, 1.6, M.zinc(), .55), [3.6, y, z+dz], [-14,0,0]));
    });
  }});
