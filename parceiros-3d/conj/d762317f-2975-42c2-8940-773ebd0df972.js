/* Eixo da reversão da TDP (marcha lenta de ré) — 6075 P1 */
REG({ id:"d762317f-2975-42c2-8940-773ebd0df972", modelo:"P1",
  onde:"Dentro da carcaça da TDP, na traseira do trator: eixo de marcha lenta que inverte o giro para a TDP de ré.",
  cam:[-.7,.5,1.2],
  fonte:"Desenho do catálogo P1. Peças e ordem do subconjunto do eixo de marcha lenta da TDP de ré: Manual de Serviço Linha 6000, p. 288 (fluxo de potência) e p. 290 (lista). O manual não dá torque para estas peças. Medidas pelo rolamento de agulhas 30x40x30.",
  numDesenho:{"A4":"1","A2":"2","A5":"3","A3":"4","A1":"5"},
  steps:[
    {t:"Eixo", d:"Posicione o eixo da reversão (A1) na carcaça da TDP, com o colar encostado na parede.", refs:["A1"]},
    {t:"Rolamento de agulhas", d:"Coloque o rolamento de agulhas (A3) no eixo, lubrificado com óleo de transmissão.", refs:["A3"]},
    {t:"Engrenagem", d:"Encaixe a engrenagem da reversão (A5), engrenagem dupla, sobre o rolamento. Ela tem que girar livre.", refs:["A5"]},
    {t:"Espaçador e trava", d:"Espaçador (A2) e a peça de bloqueio (A4) no rebaixo da ponta do eixo.", refs:["A2","A4"]}],
  build(P){
    const steel = M.steel();
    /* eixo (5) */
    { const o = new THREE.Group();
      o.add(cylX(1.5, 16.2, steel, -.6));
      o.add(cylX(1.35, .4, M.dark(), -8.3));
      o.add(cylX(1.5, 1.6, steel, -9.2));
      o.add(cylX(2.0, 3.4, steel, 9.2));
      o.add(cylX(3.2, .8, steel, 11.2));
      o.add(cylX(1.4, 2.2, steel, 12.7));
      o.add(cylX(.4, .2, M.dark(), -10.05));
      P("A1", o, [0,0,0], [26,0,0]); }
    /* rolamento de agulhas (4) */
    { const o = new THREE.Group(); o.add(annX(2.0, 1.52, 3, steel, -1.5));
      for(let i=0;i<14;i++){ const a = i/14*Math.PI*2; o.add(cylX(.18, 2.6, M.dark(), 0, Math.cos(a)*1.76, Math.sin(a)*1.76)); }
      P("A3", o, [-4,0,0], [10,0,0]); }
    /* engrenagem dupla da reversão (3) */
    { const o = new THREE.Group(), g = M.steel();
      const big = mesh(extX(gearShape(5.2, 5.75, 36, 2.0), 2.6, .08), g); big.position.x = -7; o.add(big);
      const sm = mesh(extX(gearShape(3.7, 4.25, 26, 2.0), 3.2, .08), g); sm.position.x = -4.3; o.add(sm);
      o.add(annX(2.9, 2.0, 4.2, g, -1.1));
      P("A5", o, [0,0,0], [-6,0,0]); }
    /* espaçador (2) */
    P("A2", wrap(annX(2.6, 1.55, 1.0, steel, 0)), [-8.05,0,0], [-18,0,0]);
    /* peça de bloqueio (1): anel em C */
    { const s = new THREE.Shape(); s.absarc(0,0,2.4,.55,Math.PI*2-.55,false); s.absarc(0,0,1.36,Math.PI*2-.75,.75,true); s.closePath();
      const m = mesh(extX(s, .3), M.zinc()); m.rotation.x = Math.PI/2;
      P("A4", wrap(m), [-8.45,0,0], [-26,0,0]); }
  }});
