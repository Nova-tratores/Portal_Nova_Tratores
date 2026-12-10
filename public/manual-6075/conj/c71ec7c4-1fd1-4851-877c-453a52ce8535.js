/* pesos dianteiros: 8 placas de ferro fundido de 27 kg, em pilha larga na frente do trator */
REG({ id:"c71ec7c4-1fd1-4851-877c-453a52ce8535", onde:"Na frente do trator, logo abaixo da grade preta do nariz: o suporte fundido (3) sai do chassi para a frente e os oito pesos de 27 kg (2), de pé, um ao lado do outro, formam um bloco preto de uns 53 cm de largura, 46 cm de comprimento e 30 cm de altura, pendurados no prisioneiro (6) entre as duas chapas laterais (5 e 13).", cam:[-1.1,.7,-1.2], fonte:"O Manual de Serviço não traz este conjunto. Forma dos pesos (placa com alça em cima e boca atrás que encaixa no suporte) pelo desenho do catálogo; tamanho e posição pela foto da frente do 6075 e pelo peso de cada placa (27 kg, ficha técnica: 8 x 27 kg). Passos montados pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte no chassi", d:"Suporte fundido (3) na frente do trator com parafusos M16 (8) e arruelas de pressão (1).", refs:["3","1","8"]},
    {t:"Pino de engate", d:"Pino (14) no suporte, travado pelo pino elástico (9).", refs:["14","9"]},
    {t:"Chapas laterais", d:"Chapas LD (13) e LE (5) nas laterais do suporte, com arruelas (4), arruelas de trava (11) e parafusos (10).", refs:["13","5","4","11","10"]},
    {t:"Pesos", d:"Oito pesos de 27 kg (2), 216 kg no total, encaixados pela boca de trás no suporte e pendurados no prisioneiro (6).", refs:["2","6"]},
    {t:"Travar as pontas", d:"Arruelas (7) e (12) nas duas pontas do prisioneiro.", refs:["7","12"]}],
  build(P){
    /* referencial: origem no furo do prisioneiro; -x para a frente do trator; os pesos ficam de pé (perfil no plano x-y) e empilhados em z */
    const blk = M.color(0x1b1c1e, .35, .62), cast = M.color(0x232527, .35, .6), zn = M.zinc();
    const N = 8, T = 6.1, PITCH = 6.6, HW = N*PITCH/2;            /* espessura de cada peso e passo da pilha: bloco de 52,8 cm */
    /* 3: suporte fundido (caixa aberta em cima) que entra na boca dos pesos e vai até o chassi */
    { const o = new THREE.Group(), xa = -5, xb = 34, y0 = -7, y1 = 3.2, hz = 12.5;
      o.add(box(xb-xa, 1.4, 2*hz, cast, (xa+xb)/2, y0+.7, 0));
      [1,-1].forEach(s=>o.add(box(xb-xa, y1-y0, 1.6, cast, (xa+xb)/2, (y0+y1)/2, s*(hz-.8))));
      o.add(box(1.8, y1-y0, 2*hz, cast, xa+.9, (y0+y1)/2, 0)); o.add(box(2.2, y1-y0+4, 2*hz+4, cast, xb-1.1, (y0+y1)/2+1, 0));
      o.add(box(6, 1.6, 2*hz, cast, 20, y1-.8, 0));
      P("3", o, [0,0,0], [8,-14,0]); }
    [[-6,-2],[6,-2],[-6,4],[6,4]].forEach(([z,y])=>{
      P("8", bolt(V(1,0,0), .8, 5, zn, 1.3), [33.3,y,z], [16,0,0]);
      P("1", torus(1.0,.2, zn, "x"), [32.9,y,z], [12,0,0]); });
    /* 14: pino de engate vertical no suporte + 9 pino elástico */
    { const o = new THREE.Group(); o.add(cylY(1.2, 16, zn, 0, 0, 0)); const t = torus(1.3,.2, zn, "z"); t.position.y = 8.8; o.add(t);
      P("14", o, [20,1,0], [0,20,0]); }
    P("9", wrap(torus(.7,.1, zn, "x")), [20,7.5,1.4], [0,26,6]);
    /* chapas laterais 5 (LE) e 13 (LD): presas no suporte e levando o prisioneiro até fora da pilha */
    [[1,"5"],[-1,"13"]].forEach(([s,ref])=>{ const o = new THREE.Group();
      o.add(box(6, 8, .8, cast, 0, 0, 0));                                   /* olhal do prisioneiro, por fora da pilha */
      o.add(box(9.8, 5, .8, cast, 4.5, -4.5, 0));                            /* desce e vai para trás pela lateral */
      o.add(box(.8, 5, HW-12.1, cast, 9, -4.5, -s*(HW-12.1)/2));             /* entra pela boca dos pesos */
      o.add(box(16, 5, .8, cast, 17, -4.5, -s*(HW-12.5)));                   /* aparafusada na lateral do suporte */
      P(ref, o, [0,0,s*(HW+.4)], [0,0,s*8]); });
    [[17,-3],[17,-6],[21,-4.5]].forEach(([x,y])=>[1,-1].forEach(s=>{
      P("4", torus(.75,.15, zn, "z"), [x,y,s*13.6], [0,0,s*6]);
      P("11", torus(.7,.17, M.dark(), "z"), [x,y,s*13.9], [0,0,s*8]);
      P("10", bolt(V(0,0,-s), .6, 3.6, zn, 1.0), [x,y,s*14.2], [0,0,s*11]); }));
    /* 6: prisioneiro M20 atravessando a pilha */
    P("6", cylZ(1, 2*HW+7, zn), [0,0,0], [-6,4,0]);
    /* 2: pesos. Perfil: frente arredondada, alça em cima (furo), boca atrás onde entra o suporte; "27 kg" e Mahindra fundidos na lateral */
    const prof = () => { const s = poly([[12,3.6],[12,11],[8.5,15],[2,16],[-20,16],[-27.5,13.5],[-32.5,8],[-34,0],[-32.5,-8],[-28.5,-12.8],[-22,-14],[7,-14],[10,-12],[10,-8.2],[-2,-8],[-6,-5],[-6,.8],[-2,3.6]]);
      s.holes.push(rrect(15, 4, 1.8, -13, 11.5)); s.holes.push(circle(0,0,1.1)); return s; };
    for(let k=0;k<N;k++){ const o = new THREE.Group(), z0 = -HW + k*PITCH + (PITCH-T)/2;
      const m = mesh(extZ(prof(), T-.6, .3), blk); m.position.z = .3; o.add(m);
      P("2", o, [0,0,z0], [-10 - k*1.5,-2,(k-3.5)*4]); }
    [1,-1].forEach(s=>{ P("7", annZ(2.9,1.1,.4, zn, 0,0,s>0?0:-.4), [0,0,s*(HW+1)], [0,0,s*12]);
      P("12", hexZ(1.6,1.4, zn), [0,0,s*(HW+2.1)], [0,0,s*16]); });
  }});
