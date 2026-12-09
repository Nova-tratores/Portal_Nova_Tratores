/* volante e retentor traseiro - 6075 P1 */
REG({ id:"22907f8f-d1fb-4d16-845d-2c37f5d075e7", modelo:"P1",
  onde:"Dentro do bloco do motor, na parte de baixo; o volante fica na traseira do motor, dentro da caixa da embreagem.",
  cam:[-.9,.55,1.2],
  fonte:"Torques: tabela \"Virabrequim / Volante / Motor de arranque\", Manual de Serviço Linha 6000, p. 80 (engrenagem do virabrequim 65 ± 5 Nm; volante 168 ± 8 Nm; retentor traseiro 25 ± 3 Nm). Montagem dos mancais, arruelas de apoio e retentor: p. 127-128. Volante, coroa e mancal piloto: p. 123-124. Desenho do catálogo P1 sem números nas peças: posições pela forma e pelo nome; medidas do motor 96 x 132 mm (nome do pistão) e embreagem de 304,8 mm (ficha técnica).",
  alias:{"A8":["A3","A4"]},
  numDesenho:{"A2":"4","A3":"8","A4":"6","A5":"10","A8":"19","A11":"5","A12":"11","A14":"7","A17":"13","A18":"3"},
  steps:[
    {t:"Mancais de cima", d:"Mancais superiores (A7) no bloco, com as pontas de localização nos entalhes. Arruelas de apoio superiores (A15) com a ranhura de óleo para fora (p. 128).", refs:["A7","A15"]},
    {t:"Virabrequim", d:"Assente o virabrequim (A2) nos mancais lubrificados (p. 128).", refs:["A2"]},
    {t:"Mancais de baixo", d:"Mancais inferiores (A10) nas tampas e arruelas de apoio inferiores (A9). Aperte as tampas com o torque da especificação; tampas numeradas de 1 a 4 a partir da frente (p. 123).", refs:["A10","A9"]},
    {t:"Engrenagens", d:"Engrenagem da bomba de óleo (A11) é termoencolhida: aqueça em óleo a 200-250 °C, chanfro para o encaixe do virabrequim (p. 127). Engrenagem do virabrequim (A18) no pino (A6) com os parafusos (A1): <em>65 ± 5 Nm</em> (p. 80).", refs:["A11","A18","A6","A1"]},
    {t:"Retentor traseiro", d:"Vedador novo (A17) no retentor (A12), com a borda para a frente do motor. Monte com junta líquida e aperte os parafusos (A19): <em>25 ± 3 Nm</em>. A face de baixo deve ficar alinhada com o bloco dentro de 0,50 mm (p. 128).", refs:["A17","A12","A19"]},
    {t:"Mancal piloto", d:"Rolamento piloto (A14) nivelado com a face da base (p. 124 e 127). Parafuso (A16) conforme o desenho.", refs:["A14","A16"]},
    {t:"Volante", d:"Coroa (A4) aquecida por igual a 400-550 °F, com os dentes para o bloco (p. 124). Volante (A3) no pino (A13); parafusos (A5) em sequência cruzada: <em>168 ± 8 Nm</em> (p. 80).", refs:["A4","A3","A13","A5"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const J = [-24,-12,0,12,24], RJ = 4.15, RP = 3.4, TH = 6.6, steel = M.steel(), sh = M.shell();
    const CYL = [[-18,1],[-6,-1],[6,-1],[18,1]];
    /* virabrequim */
    { const o = new THREE.Group();
      J.forEach(x=>o.add(cylX(RJ, 3.4, steel, x)));
      const web = () => { const s = new THREE.Shape(); s.moveTo(-3.6, TH); s.absarc(0, TH, 3.8, Math.PI, 0, true); s.lineTo(4.6, 0);
        s.absarc(0, 0, 9.2, -.25, Math.PI+.25, true); s.lineTo(-3.6, TH); return s; };
      CYL.forEach(([cx,d])=>{
        [cx-4.4, cx+2.4].forEach(xs=>{ const w = mesh(extX(web(), 2, .2), steel); if(d<0) w.rotation.x = Math.PI; w.position.x = xs; o.add(w); });
        o.add(cylX(RP, 4.4, steel, cx, d*TH, 0)); });
      o.add(cylX(3, 5, steel, -28)); o.add(cylX(2.4, 3, steel, -32));
      o.add(cylX(6.2, 3, steel, 27.2)); o.add(cylX(7, 1.6, steel, 29.4));
      PA("A2", o, [0,0,0], [0,0,0]); }
    /* mancais e arruelas de apoio */
    J.forEach(x=>{ PA("A7", halfShellX(RJ+.15, 3, true, sh), [x,0,0], [x,22,0]); PA("A10", halfShellX(RJ+.15, 3, false, sh), [x,0,0], [x,-22,0]); });
    [-1.95, 1.95].forEach(dx=>{ PA("A15", wrap(halfAnnX(6.4, RJ+.2, .3, true, sh)), [J[4]+dx-.15,0,0], [J[4]+dx*2.6,22,0]);
                                 PA("A9", wrap(halfAnnX(6.4, RJ+.2, .3, false, sh)), [J[4]+dx-.15,0,0], [J[4]+dx*2.6,-22,0]); });
    /* frente: engrenagem, pino, parafusos */
    PA("A18", wrap(mesh(extX(gearShape(5.2, 5.75, 36, 2.4), 3), steel)), [-31.5,0,0], [-46,0,0]);
    PA("A6", cylX(.4, 1.8, M.zinc()), [-31.8, 3.4, 0], [-52, 3.4, 0]);
    for(let k=0;k<4;k++){ const a = k/4*Math.PI*2 + Math.PI/4; PA("A1", bolt(V(1,0,0), .4, 2.5, M.dark(), .7), [-32, Math.cos(a)*1.6*1.2, Math.sin(a)*1.6*1.2], [-58, Math.cos(a)*3, Math.sin(a)*3]); }
    /* traseira: engrenagem da bomba de óleo */
    PA("A11", wrap(mesh(extX(gearShape(6.6, 7.2, 50, 6.2), 1.6), steel)), [25.8,0,0], [25.8,-14,-14]);
    /* retentor traseiro e vedador */
    { const o = new THREE.Group(), m = M.cast();
      const s = rrect(22, 21, 4); s.holes.push(circle(0,0,7.6)); const pts = [];
      for(let k=0;k<8;k++){ const a = k/8*Math.PI*2; pts.push([Math.cos(a)*9.2, Math.sin(a)*9.2]); s.holes.push(circle(Math.cos(a)*9.2, Math.sin(a)*9.2, .5)); }
      const pl = mesh(extX(s, 1.4, .15), m); o.add(pl); o.add(annX(9.4, 7.6, 2.4, m, -1));
      PA("A12", o, [28.6,0,0], [47,0,0]);
      pts.forEach(([a,b])=>PA("A19", bolt(V(-1,0,0), .4, 2.6, M.zinc(), .75), [30.2, b, -a], [54, b*1.5, -a*1.5])); }
    PA("A17", wrap(annX(7.6, 6.25, 1.2, M.rubber())), [28.8,0,0], [40,0,0]);
    /* volante, coroa, rolamento, pino, parafusos */
    { const o = new THREE.Group(), m = M.cast();
      const prof = [[3.4,0],[20.2,0],[20.6,.4],[20.6,7.4],[20.2,7.8],[16,7.8],[16,6.4],[7.2,6.4],[7.2,4.6],[3.4,4.6]];
      const l = lathe(prof, m, 64); l.rotation.z = -Math.PI/2; o.add(l);
      const face = annX(15.8, 7.4, .2, M.steel(), 6.4); o.add(face);
      for(let k=0;k<6;k++){ const a = k/6*Math.PI*2; const c = cylX(.95, .2, M.dark(), 4.65, Math.cos(a)*4.9, Math.sin(a)*4.9); o.add(c); }
      for(let k=0;k<6;k++){ const a = k/6*Math.PI*2 + .52; o.add(cylX(.55, .2, M.dark(), 7.85, Math.cos(a)*18.2, Math.sin(a)*18.2)); }
      PA("A3", o, [30.2,0,0], [82,0,0]); }
    PA("A4", wrap(mesh(extX(gearShape(20.55, 21.3, 126, 19.9), 1.8), steel)), [30.4,0,0], [68,0,0]);
    PA("A14", wrap(annX(2.35, 1.0, 1.4, steel, 0), annX(1.9, 1.35, 1.5, M.dark(), -.05)), [31,0,0], [88,0,0]);
    PA("A13", cylX(.5, 2, M.zinc()), [30.4, 3.2, 3.2], [82, 3.2, 3.2]);
    for(let k=0;k<6;k++){ const a = k/6*Math.PI*2; PA("A5", bolt(V(-1,0,0), .7, 3.3, M.zinc(), 1.15), [35.8, Math.cos(a)*4.9, Math.sin(a)*4.9], [100, Math.cos(a)*4.9, Math.sin(a)*4.9]); }
    PA("A16", bolt(V(0,1,0), .6, 2.5, M.dark(), .95), [12, -14, 6], [12, -36, 10]);
  }});
