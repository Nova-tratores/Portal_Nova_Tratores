/* Pesos dianteiros — 6075 P1 (6075G24) */
REG({ id:"e1de32ba-e62b-44a8-a318-d1b2d2afd39c", modelo:"P1",
  onde:"Na frente do trator, embaixo da grade e à frente do suporte do eixo dianteiro: suporte fundido aparafusado na frente do berço, com os oito pesos de 27 kg em pé, lado a lado (bloco preto de ~53 cm de largura), pendurados na aba do suporte e travados pelo prisioneiro e pelas chapas laterais.",
  cam:[-1.1,.55,1.0],
  fonte:"Desenho 6075G24 do catálogo P1; ficha técnica do 6075: contrapesos dianteiros 8 x 27 kg. O Manual de Serviço Linha 6000 não tem procedimento dos pesos dianteiros: passos na ordem do desenho, sem torques. Forma pelas fotos da frente do 6075 (pesos em pé, lado a lado, alça em cima, suporte embaixo). Cada peso com ~6,1 cm de espessura num passo de 6,6 cm (bloco de 52,8 cm), 30 cm de fundo e 26 cm de altura: ~600 cm² de perfil, o que dá ~27 kg de ferro fundido.",
  numDesenho:{},
  steps:[
    {t:"Suporte", d:"Suporte fundido (4) na frente do berço do eixo dianteiro com arruelas de mola (5) e parafusos M16x50 (6).", refs:["4","5","6"]},
    {t:"Pesos", d:"Pendure os oito pesos (1) na aba de cima do suporte, um ao lado do outro.", refs:["1"]},
    {t:"Prisioneiro", d:"Passe o prisioneiro (9) pelos furos de baixo dos pesos.", refs:["9"]},
    {t:"Chapas laterais", d:"Suportes esquerdo (2) e direito (3) nas pontas do prisioneiro, com as arruelas de montagem (10) e as arruelas usinadas M12 (11).", refs:["2","3","10","11"]},
    {t:"Fixação das chapas", d:"Arruela lisa (12), arruela de trava (13) e parafuso M12x40 (14): três em cada chapa, no suporte.", refs:["12","13","14"]},
    {t:"Trava", d:"Pino (7) de cima para baixo no suporte, preso pelo pino elástico (8).", refs:["7","8"]}],
  build(P){
    /* referencial: origem no meio do bloco de pesos (no trator: x -80, y 83); -x para a frente; pesos em pé (perfil no plano x-y), lado a lado em z.
       Face de trás dos pesos em x +14 (encosta no suporte, que fica na frente do berço em x +16) */
    const blk = M.color(0x1b1c1e, .35, .62), cast = M.color(0x232527, .35, .6), zinc = M.zinc(), st = M.steel();
    const NW = 8, TW = 6.1, PITCH = 6.6, HW = NW*PITCH/2;
    /* 1 pesos: frente arredondada, alça (furo) em cima, gancho atrás que apoia na aba do suporte, furo do prisioneiro embaixo */
    const prof = () => { const s = poly([[14,-11],[14,6],[10,6],[10,10],[14,10],[14,12],[11,13],[-8,13],[-13,11],[-15.5,6],[-16,0],[-15.5,-6],[-13,-11],[-8,-13],[11,-13]]);
      s.holes.push(rrect(13, 3.6, 1.6, -3, 8.2)); s.holes.push(circle(4,-7,1.1)); return s; };
    for(let i=0;i<NW;i++){ const z0 = -HW + i*PITCH + (PITCH-TW)/2;
      const o = new THREE.Group(), g = mesh(extZ(prof(), TW-.6, .3), blk); g.position.z = .3; o.add(g);
      /* nervuras de cima */
      [-11,5].forEach(x=>o.add(box(2.2, .6, TW-.2, M.color(0x232628,.3,.55), x, 13.1, TW/2)));
      if(i===NW-1){ const d = decal(14, 3, (x,w,h)=>{ x.clearRect(0,0,w,h); x.fillStyle = "#cfd0cc"; x.font = "bold italic "+Math.round(h*.8)+"px sans-serif"; x.fillText("Mahindra", 3, h*.8); }, {fallback:0x2a2d30});
        d.position.set(-3, -1.5, TW+.02); o.add(d);
        const k = decal(6, 2.4, (x,w,h)=>{ x.clearRect(0,0,w,h); x.fillStyle = "#cfd0cc"; x.font = "bold "+Math.round(h*.75)+"px sans-serif"; x.fillText("27 kg", 2, h*.78); }, {fallback:0x2a2d30});
        k.position.set(-3, -6, TW+.02); o.add(k); }
      P("1", o, [0, 0, z0], [-30, 0, (i-3.5)*4]); }
    /* 4 suporte fundido: placa aparafusada na frente do berço, aba de cima onde os pesos se penduram e caixa de baixo com o furo do pino */
    { const o = new THREE.Group();
      o.add(box(2.4, 26, 2*HW-4, cast, 15.2, -1, 0));
      o.add(box(5, 3.2, 2*HW-2, cast, 12.2, 8.6, 0));
      o.add(rbox(10, 6, 24, 1, cast).translateX(14).translateY(-15));
      [-1,1].forEach(s=>o.add(box(4, 20, 1.2, cast, 14.5, -3, s*12)));
      P("4", o, [0, 0, 0], [14, 0, 0]); }
    [[-16, 4],[16, 4],[-16,-8],[16,-8]].forEach(([z,y])=>{
      P("6", bolt(V(1,0,0), .8, 5, zinc, 1.3), [16.4, y, z], [34, 0, 0]);
      P("5", torus(1.05, .2, zinc, "x"), [16.6, y, z], [28, 0, 0]); });
    /* 7 pino vertical na caixa de baixo + 8 pino elástico */
    { const o = new THREE.Group(); o.add(cylY(1.1, 14, st, 0, 0, 0)); const t = torus(1.6, .3, st, "z"); t.position.y = 7.6; o.add(t);
      P("7", o, [11, -13, 0], [0, 24, 0]); }
    { const o = new THREE.Group(); o.add(tube([[0,0,-2],[0,0,2],[0,-1,2.1],[0,-1.2,0],[0,-.8,-1.9]], .14, zinc, 40)); P("8", o, [11, -20.4, 0], [0, -10, 6]); }
    /* 9 prisioneiro pelos furos de baixo */
    P("9", cylZ(1.0, 2*HW+7, st), [4, -7, 0], [-34, -14, 0]);
    /* 2 / 3 chapas laterais: por fora da pilha, do prisioneiro até o suporte */
    [[1,"2"],[-1,"3"]].forEach(([s,ref])=>{ const o = new THREE.Group();
      o.add(box(7, 7, .8, cast, 4, -7, 0)); o.add(box(10, 5, .8, cast, 11, -7, 0));
      P(ref, o, [0, 0, s*(HW+.5)], [-8, 0, s*12]); });
    [1,-1].forEach(s=>{
      P("10", washer(V(0,0,s), 2.6, 1.1, .4, st), [4, -7, s*(HW+1.1)], [-34, -14, s*10]);
      P("11", washer(V(0,0,s), 2.0, 1.05, .9, zinc), [4, -7, s*(HW+1.8)], [-34, -14, s*16]);
      [[10,-5],[13,-9],[14,-4.5]].forEach(([X,Y])=>{
        P("12", washer(V(0,0,s), 1.3, .7, .2, zinc), [X, Y, s*(HW+1)], [0, 0, s*8]);
        P("13", torus(.9, .18, zinc, "z"), [X, Y, s*(HW+1.3)], [0, 0, s*12]);
        P("14", bolt(V(0,0,-s), .6, 4, zinc, 1), [X, Y, s*(HW+1.6)], [0, 0, s*16]); });
    });
  }});
