/* bateria */
REG({ id:"ab438b35-733a-46fd-9c7b-17e655043aaf", onde:"Na caixa da bateria do lado esquerdo do trator, junto ao estribo e ao piso do operador (posição provável pelo catálogo, que traz o suporte da bateria nos painéis de piso); o cabo positivo segue para a frente até o motor de arranque.", cam:[-.9,1.0,1.1],
  fonte:"Ordem dos cabos e cuidados: Manual de Serviço Linha 6000, p. 371 e p. 59. O manual não traz torque dos terminais.",
  steps:[
    {t:"Desligar", d:"Antes de mexer na parte elétrica, desconecte o cabo de aterramento da bateria. Ao remover os cabos, <em>desconecte primeiro o fio negativo</em> (p. 371).", refs:["4"]},
    {t:"Bateria", d:"Assente a bateria (1) na caixa, firme no compartimento, sem apertar demais (p. 59).", refs:["1"]},
    {t:"Cabo positivo", d:"Ao instalar, <em>conecte o positivo primeiro</em> (p. 371): cabo positivo (3) no borne + e a outra ponta no motor de arranque.", refs:["3"]},
    {t:"Laços de cabo", d:"Prenda o cabo positivo com os dois laços de cabo (2) longe de quinas e do escapamento.", refs:["2"]},
    {t:"Cabo negativo", d:"Cabo negativo (4) no borne − e o terminal de olhal no chassi com o parafuso (5).", refs:["4","5"]},
    {t:"Proteger os terminais", d:"Aplique graxa de petróleo nos terminais e instale firmemente as tampas (p. 371). Verifique o nível do eletrólito a cada <em>50 horas</em> de operação (p. 59).", refs:["1"]}],
  build(P){
    const BX = 17.4, BH = 23, BZ = 33, PP = [-4.8, BH/2+2.2, -13], NP = [-4.8, BH/2+2.2, 13];
    { const o = new THREE.Group(), cs = M.color(0x30343a,.05,.65), lid = M.color(0x24272b,.05,.6);
      o.add(box(BX, BH-2, BZ, cs, 0, -1, 0));
      o.add(box(BX+.6, 2.2, BZ+.6, lid, 0, BH/2-1, 0));
      o.add(box(BX+.4, 1.2, BZ+.4, cs, 0, -BH/2+.6, 0));
      for(let i=0;i<11;i++) o.add(box(.5, BH-6, .7, cs, BX/2+.2, -1.5, -13.5+i*2.7));
      o.add(box(5.5, .1, 10, M.white(), -2.5, BH/2+.15, 6)); o.add(box(5.5, .1, 10, M.white(), 3.5, BH/2+.15, -7));
      [PP, NP].forEach((p,k)=>{ o.add(cylY(1.6, .8, lid, p[0], BH/2+.5, p[2])); o.add(cylY(.9, 2, M.color(0x7a7f80,.7,.4), p[0], BH/2+1.4, p[2], 1.05)); });
      o.add(box(1, .1, .3, M.red(), -1.5, BH/2+.2, -13)); o.add(box(.3,.1,1, M.red(), -1.5, BH/2+.2, -13)); o.add(box(1,.1,.3, M.white(), -1.5, BH/2+.2, 13));
      P("1", o, [0,0,0], [0,0,0]); }
    const term = (cover) => { const o = new THREE.Group(); o.add(cylY(1.25, 1.6, M.copper(), 0, 0, 0)); o.add(box(3.2, 1.2, 1.4, M.copper(), -1.8, 0, 0));
      if(cover) o.add(box(4.5, 2.8, 3.2, cover, -1.6, .4, 0)); return o; };
    /* 3: cabo positivo, longo, até o motor de arranque */
    const C3 = [[-3.2,0,0],[-9,1,-1],[-14,3,-5],[-22,6,-10],[-34,9,-12],[-48,10,-12],[-62,6,-12],[-72,-4,-12],[-78,-12,-13]];
    { const o = new THREE.Group(); o.add(term(M.red()));
      o.add(tube(C3, .55, M.hose(), 160));
      const ring = annY(1.1, .45, .2, M.copper(), 0, 0, 0); ring.position.set(-78.5,-13.4,-13); o.add(ring);
      P("3", o, PP, [0,16,-4]); }
    /* 2: laços de cabo em volta do cabo positivo */
    [[3,4],[5,6]].forEach(([a,b],k)=>{ const p = C3[a].map((v,i)=>(v+C3[b][i])/2), d = V(...C3[b]).sub(V(...C3[a])).normalize();
      const t = new THREE.Group(); const r = torus(.85,.14, M.plastic(), "y"); t.add(r); t.add(box(.6,.5,.6, M.plastic(), .95, 0, 0));
      const g = new THREE.Group(); g.add(t); g.quaternion.setFromUnitVectors(V(0,1,0), d);
      P("2", g, [PP[0]+p[0], PP[1]+p[1], PP[2]+p[2]], [0,24,-12-k*2]); });
    /* 4: cabo negativo, curto, até o chassi */
    const C4 = [[-3.2,0,0],[-9,.5,1],[-12,-1,3],[-15,-4,5],[-18,-5,7.5]];
    { const o = new THREE.Group(); o.add(term(M.black()));
      o.add(tube(C4, .5, M.hose(), 60));
      o.add(box(1.6,.3,1.2, M.copper(), -18.7,-5,8)); o.add(annY(1.1,.45,.2, M.copper(), -19.8,-5.2,8.6));
      P("4", o, NP, [0,14,4]); }
    P("5", wrap(bolt(V(0,-1,0), .5, 1.6, M.zinc(), .9), annY(1.3,.52,.2, M.zinc(), 0,-.2,0)), [NP[0]-19.8, NP[1]-4.75, NP[2]+8.6], [0,24,8]);
  }});
