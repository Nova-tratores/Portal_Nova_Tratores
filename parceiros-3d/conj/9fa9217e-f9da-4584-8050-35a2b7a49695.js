/* conjunto do radiador importado (suportes, tanque, mangueiras e ventilador) - 6075 P1 */
REG({ id:"9fa9217e-f9da-4584-8050-35a2b7a49695", modelo:"P1",
  onde:"Frente do trator, embaixo do capô: suportes de fixação do radiador, tanque de expansão ao lado do radiador, mangueiras de entrada e saída de água e ventilador entre o radiador e o motor.",
  cam:[1,.55,1.2],
  fonte:"Arrefecimento: Manual de Serviço Linha 6000, p. 133-137 (tampa 13 psi, tanque de transbordamento 2,0 L, ventilador com anel plástico, circuito da água, remoção do radiador). Torques p. 82: parafusos de montagem da ventoinha 25 ± 3 Nm; parafusos de montagem do radiador 25 ± 3 Nm; grampo de mangueira de entrada/saída 5 ± 1 Nm (tabela em texto corrido, conferir). O manual dá 6 lâminas (p. 133) e 7 lâminas (p. 75); o desenho mostra 9, e o modelo segue o desenho. O radiador (item 21 do desenho) não tem código nesta lista e está no conjunto \"Radiador Mstar Importado\"; aqui ele não aparece. A4 é o mesmo calço que aparece na admissão; posição presumida.",
  numDesenho:{"A5":"8","A8":"10","A13":"11","A15":"15","A21":"22"},
  steps:[
    {t:"Suportes do radiador", d:"Suportes de montagem esquerdo (A9) e direito (A18) com os parafusos (A10, A12, A6). Parafusos de montagem do radiador: <em>25 ± 3 Nm</em> (p. 82, conferir).", refs:["A9","A18","A10","A12","A6"]},
    {t:"Tanque de expansão", d:"Suporte inferior (A13) e superior (A2) com o calço (A4); tanque (A8) sobre as arruelas de borracha (A5), parafusos (A1, A14) e porcas (A7, A11). Complete o líquido só pelo tanque (p. 136).", refs:["A13","A2","A4","A8","A5","A1","A14","A7","A11"]},
    {t:"Mangueiras", d:"Mangueira de entrada (A3, termostato ao tanque de cima) e de saída (A20, tanque de baixo à bomba d'água) com as abraçadeiras (A15): <em>5 ± 1 Nm</em> (p. 82). Grampo (A21) na tubulação de cima.", refs:["A3","A20","A15","A21"]},
    {t:"Ventilador", d:"Adaptador da ventoinha (A19) no cubo da bomba d'água e ventilador (A16) com os parafusos (A17): <em>25 ± 3 Nm</em> (p. 82, conferir).", refs:["A19","A16","A17"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const W = 56, H = 58, zinc = M.zinc(), dark = M.dark();
    const clampW = (r) => { const g = new THREE.Group(); g.add(torus(r, .25, zinc, "x")); g.add(box(1.2, 1.2, 2, zinc, 0, r+.5, 0)); return g; };
    /* suportes de montagem do radiador (A9 esquerdo, A18 direito) */
    [["A9",1],["A18",-1]].forEach(([ref,s])=>{ const o = new THREE.Group();
      o.add(box(10, .8, 7, dark, 0, 0, 0)); o.add(box(.8, 14, 7, dark, -4.6, 7, 0)); o.add(box(10, 3, .8, dark, 0, 1.5, s*3.1));
      PA(ref, o, [2, -H/2-1.4, s*(W/2+4)], [2, -H/2-14, s*(W/2+20)]); });
    [1,-1].forEach(s=>{ PA("A10", bolt(V(0,1,0), .4, 3.5, zinc, .75), [4, -H/2-2.2, s*(W/2+4)], [4, -H/2-30, s*(W/2+20)]);
                        PA("A12", bolt(V(1,0,0), .4, 2, zinc, .75), [-3.8, -H/2+8, s*(W/2+4)], [-16, -H/2+2, s*(W/2+20)]);
                        PA("A6", bolt(V(1,0,0), .4, 1.6, zinc, .75), [-3.8, -H/2+12, s*(W/2+4)], [-16, -H/2+6, s*(W/2+20)]); });
    /* tanque de expansão (A8) com suportes */
    const TK = [6, 8, -W/2-12];
    { const o = new THREE.Group(), m = M.color(0xe9e6dc,.05,.55);
      const t = rbox(12, 16, 9, 2.5, m); o.add(t); o.add(cylY(2, 2.4, m, 0, 9, 0)); o.add(cylY(2.4, 1.4, M.black(), 0, 10.8, 0));
      o.add(cylX(.6, 3, m, -6.5, -6, 2)); o.add(cylX(.6, 3, m, -6.5, 5, -2));
      o.add(box(10, .1, .1, M.color(0x333333), 0, 2, 4.52)); o.add(box(10, .1, .1, M.color(0x333333), 0, -4, 4.52));
      PA("A8", o, TK, [TK[0]+4, TK[1]+10, TK[2]-26]); }
    { const o = new THREE.Group(); o.add(box(14, .8, 11, dark)); o.add(box(.8, 8, 11, dark, -7, -4, 0)); PA("A13", o, [TK[0], TK[1]-8.6, TK[2]], [TK[0]+4, TK[1]-22, TK[2]-26]); }
    { const o = new THREE.Group(); o.add(box(.8, 6, 10, dark)); o.add(box(5, .8, 10, dark, 2.4, 3, 0)); PA("A2", o, [TK[0]-6.8, TK[1]+4, TK[2]], [TK[0]-10, TK[1]+18, TK[2]-26]); }
    PA("A4", box(1.4, 3, 3, M.cast()), [TK[0]-7.9, TK[1]+4, TK[2]+3.4], [TK[0]-18, TK[1]+18, TK[2]-20]);
    [[-3],[3]].forEach(([dx])=>{ PA("A5", annY(1.2, .4, .5, M.rubber()), [TK[0]+dx, TK[1]-8, TK[2]], [TK[0]+4+dx, TK[1]-14, TK[2]-26]); });
    PA("A1", bolt(V(0,-1,0), .3, 1.5, zinc, .55), [TK[0]-3, TK[1]-7.5, TK[2]+3.5], [TK[0]+1, TK[1]-4, TK[2]-36]);
    PA("A14", bolt(V(0,-1,0), .3, 2, zinc, .55), [TK[0]+3, TK[1]-7.5, TK[2]+3.5], [TK[0]+7, TK[1]-4, TK[2]-36]);
    PA("A7", nut(V(0,1,0), .3, .5, zinc), [TK[0]-3, TK[1]-9.3, TK[2]+3.5], [TK[0]+1, TK[1]-30, TK[2]-36]);
    PA("A11", nut(V(0,1,0), .3, .3, zinc), [TK[0]+3, TK[1]-9.3, TK[2]+3.5], [TK[0]+7, TK[1]-30, TK[2]-36]);
    /* mangueiras e abraçadeiras */
    { const pts = [[8.5,H/2-3.5,10],[14,H/2-3,10],[24,H/2-1,6],[36,H/2-4,2],[44,H/2-6,0]];
      PA("A3", tube(pts, 2.6, M.hose(), 50), [0,0,0], [10, 18, 14]); }
    { const pts = [[8.5,-H/2+3.5,-14],[14,-H/2+3.5,-14],[24,-H/2+8,-12],[34,-H/2+18,-10],[40,-H/2+22,-8]];
      PA("A20", tube(pts, 2.8, M.hose(), 50), [0,0,0], [10, -16, 14]); }
    PA("A15", clampW(2.85), [10.5, H/2-3.4, 10], [20, H/2+16, 26]);
    PA("A15", wrap(rot(clampW(2.85), 0, 22, 0)), [42.5, H/2-5.6, .4], [52, H/2+16, 16]);
    PA("A15", clampW(3.05), [10.5, -H/2+3.5, -14], [20, -H/2-16, 2]);
    PA("A15", wrap(rot(clampW(3.05), 0, 15, -40)), [38.5, -H/2+21, -8.4], [48, -H/2+2, 8]);
    PA("A21", wrap(halfAnnX(1.3, .9, 1.2, true, dark), box(1.2, .4, 4, dark, .6, 0, 0)), [26, H/2+1.8, 5], [26, H/2+20, 5]);
    /* ventilador (A16), adaptador (A19), parafusos (A17) */
    const FX = 17, FY = -2;
    { const o = new THREE.Group(), m = M.color(0x1f2124,.05,.6);
      o.add(cylX(6, 2.4, m)); o.add(annX(23.4, 22.4, 2, m, 0));
      for(let k=0;k<9;k++){ const a = k/9*Math.PI*2; const s = new THREE.Shape(); s.moveTo(5.5,-2.2); s.quadraticCurveTo(14,-4.4,22.6,-3.4); s.lineTo(22.6,3.6); s.quadraticCurveTo(14,4,5.5,2.2); s.closePath();
        const bl = mesh(extX(s, .4, .1), m); bl.rotation.x = a; bl.rotateZ(.35); o.add(bl); }
      PA("A16", o, [FX, FY, 0], [FX+18, FY, 0]); }
    { const o = new THREE.Group(); o.add(cylX(4.4, 5, M.cast())); o.add(cylX(5.6, .8, M.cast(), -2.1)); o.add(cylX(5.6, .8, M.cast(), 2.1)); PA("A19", o, [FX+4, FY, 0], [FX+32, FY, 0]); }
    for(let k=0;k<4;k++){ const a = k/4*Math.PI*2+.78; PA("A17", bolt(V(1,0,0), .5, 2.6, zinc, .9), [FX-1.4, FY+Math.cos(a)*4.6, Math.sin(a)*4.6], [FX-12, FY+Math.cos(a)*4.6, Math.sin(a)*4.6]); }
  }});
