/* acessórios: toldo (capota) sobre o arco de segurança */
REG({ id:"e237d4cd-a1a4-4eb4-87ba-ff4616295a8f",
  onde:"No alto do arco de segurança (ROPS), cobrindo o posto do operador. É o toldo preto das fotos: casca de plástico com a aba vertical em volta e o tampo levemente abaulado, avançando bem para a frente do arco. Por baixo, os suportes laterais presos no alto das duas colunas pretas do arco, os suportes da armação e a armação de tubos onde o toldo é aparafusado nos seis pontos.",
  cam:[-1.1,.8,1.2],
  fonte:"Forma e cor pelas fotos do 6075 com toldo (o toldo apoia só nas duas colunas do ROPS; não há colunas dianteiras). O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  semModelo:{"8":"No catálogo a ref. 8 é o kit de ferramentas, que não aparece montado no desenho (a bolinha 8 do desenho marca os parafusos de fixação); por isso não foi modelado."},
  steps:[
    {t:"Suportes laterais", d:"Suporte do toldo lado direito (3) e lado esquerdo (4) no lado de fora do alto das colunas do arco de segurança.", refs:["3","4"]},
    {t:"Suportes da armação", d:"Um suporte (2) sobre a aba de cada suporte lateral.", refs:["2"]},
    {t:"Armação", d:"Estrutura do toldo (1) sobre os suportes (2).", refs:["1"]},
    {t:"Espuma", d:"Tiras de espuma adesiva (9) em cima da armação, onde o toldo apoia.", refs:["9"]},
    {t:"Toldo", d:"Toldo / capota (6) sobre a armação, com a aba virada para baixo.", refs:["6"]},
    {t:"Buchas", d:"Nos seis furos: bucha de borracha (5) no toldo e bucha do suporte (7) por cima; depois os parafusos de fixação até a armação.", refs:["5","7"]}],
  build(P){
    const PTS = [[-38,-32],[-38,32],[2,-32],[2,32],[38,-32],[38,32]];
    const rub = M.rubber(), zinc = M.zinc();
    /* casca: contorno superelíptico (lados retos, cantos arredondados) de 125 x 115 cm, centro em x 1;
       aba vertical de y -3 a 4 (as faixas vermelhas do conjunto de gráficos colam em z ±57,5 e x 280,5) */
    const A = 62.5, B = 57.5, CX = 1, N = 8, Y0 = -3, Y1 = 4, H = 4.5;
    const edge = (u, v) => { const k = Math.pow(Math.pow(Math.abs(u),N) + Math.pow(Math.abs(v),N), 1/N) || 1; return [u/k, v/k]; };
    /* altura do tampo em (x, z) local: abaulado, 4,5 cm mais alto no meio */
    const dome = (x, z) => { const u = (x-CX)/A, v = z/B; const s = Math.max(1e-6, Math.pow(Math.pow(Math.abs(u),N) + Math.pow(Math.abs(v),N), 1/N));
      return Y1 + H*(1 - Math.pow(Math.min(1, s), 2.2)); };
    const geoFrom = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    /* tampo: grade quadrada levada para o contorno */
    const top = (m, dy, sc) => { const n = 40, pos = [], idx = [];
      for(let i=0;i<=n;i++) for(let j=0;j<=n;j++){ const u = -1+2*i/n, v = -1+2*j/n, s = Math.max(Math.abs(u), Math.abs(v));
        const [eu, ev] = edge(u, v); const x = CX + eu*s*A*sc, z = ev*s*B*sc; pos.push(x, dome(x, z)+dy, z); }
      for(let i=0;i<n;i++) for(let j=0;j<n;j++){ const p = i*(n+1)+j, q = p+n+1; idx.push(p, p+1, q, p+1, q+1, q); }
      return mesh(geoFrom(pos, idx), m); };
    /* aba: faixa vertical no contorno */
    const band = (m, sc, y0, y1) => { const n = 160, pos = [], idx = [];
      for(let i=0;i<=n;i++){ const t = i/n*Math.PI*2, [eu, ev] = edge(Math.cos(t), Math.sin(t)); const x = CX + eu*A*sc, z = ev*B*sc; pos.push(x, y0, z, x, y1, z); }
      for(let i=0;i<n;i++){ const p = i*2; idx.push(p, p+2, p+1, p+1, p+2, p+3); }
      return mesh(geoFrom(pos, idx), m); };
    /* aba de baixo virada para dentro (borda da casca) */
    const lip = (m, y, s0, s1) => { const n = 160, pos = [], idx = [];
      for(let i=0;i<=n;i++){ const t = i/n*Math.PI*2, [eu, ev] = edge(Math.cos(t), Math.sin(t)); pos.push(CX+eu*A*s0, y, ev*B*s0, CX+eu*A*s1, y, ev*B*s1); }
      for(let i=0;i<n;i++){ const p = i*2; idx.push(p, p+2, p+1, p+1, p+2, p+3); }
      return mesh(geoFrom(pos, idx), m); };
    /* 1 estrutura do toldo: tubos retangulares */
    { const o = new THREE.Group(), m = M.color(0x26282b,.4,.5);
      [-33,33].forEach(z=>{ const r = rbox(90, 3, 3, .6, m); r.position.z = z; o.add(r); });
      [-43.5,2,43.5].forEach(x=>{ const r = rbox(3, 3, 63, .6, m); r.position.x = x; o.add(r); });
      PTS.forEach(([x,z])=>o.add(cylY(.8, .2, M.dark(), x, 1.6, z)));
      P("1", o, [0,-4,0], [0,0,0]); }
    /* 9 espuma adesiva (tiras) */
    { const o = new THREE.Group(), m = M.color(0x2d2f30,0,.95);
      [-28,-12,12,28].forEach(x=>[-33,33].forEach(z=>o.add(box(10, .5, 2.6, m, x, 0, z))));
      [-20,20].forEach(z=>o.add(box(2.6, .5, 10, m, 2, 0, z)));
      P("9", o, [0,-2.25,0], [0,10,0]); }
    /* 6 toldo / capota: casca preta com verniz fosco, forro cinza-escuro por baixo */
    { const o = new THREE.Group();
      const shell = new THREE.MeshPhysicalMaterial({color:0x1d1f21, metalness:.05, roughness:.5, clearcoat:.35, clearcoatRoughness:.4, side:THREE.DoubleSide});
      const under = M.color(0x34373a,.05,.85);
      o.add(top(shell, 0, 1));
      o.add(band(shell, 1, Y0, Y1));
      /* canto arredondado entre a aba e o tampo */
      o.add(band(shell, .995, Y1, Y1+.35));
      o.add(lip(shell, Y0, 1, .965));
      o.add(band(under, .965, Y0, Y1-.6));
      o.add(top(under, -1.2, .965));
      /* ressaltos por baixo, nos seis pontos de fixação, descendo até a armação */
      PTS.forEach(([x,z])=>{ const y1 = dome(x,z)-1.1, y0 = -2.4; o.add(cylY(2.2, y1-y0, under, x, (y0+y1)/2, z, 2.8)); o.add(cylY(1.6, .5, M.dark(), x, dome(x,z)+.1, z)); });
      P("6", o, [0,0,0], [0,26,0]); }
    /* 5 buchas de borracha e 7 buchas do suporte (por cima do tampo) */
    PTS.forEach(([x,z])=>{ const y = dome(x,z);
      P("5", lathe([[.5,0],[1.3,0],[1.3,.8],[1.7,.8],[1.7,1.6],[.5,1.6]], rub, 20), [x,y-.2,z], [0,40,0]);
      P("7", lathe([[.45,0],[1.1,0],[1.1,.3],[.7,.3],[.7,1.6],[.45,1.6]], zinc, 20), [x,y+1.4,z], [0,50,0]); });
    /* 3 e 4 suportes laterais (direito e esquerdo): chapa no lado de fora do alto da coluna do ROPS (x 248, z ±43,5)
       e aba de cima virada para dentro, até a armação */
    const XP = 31, ZP = 43.6;
    const side = sd => { const o = new THREE.Group(), m = M.color(0x26282b,.4,.5);
      const s = poly([[-10,-18],[10,-18],[10,-6],[16,0],[-16,0],[-10,-6]]);
      [[-5,-14],[5,-14],[-5,-9],[5,-9]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      const p = mesh(extZ(s, .6, .05), m); p.position.z = sd>0 ? 0 : -.6; o.add(p);
      const ledge = box(32, .6, 13.2, m, 0, -.3, -sd*6.3); o.add(ledge);
      return o; };
    P("3", side(-1), [XP,-8,-ZP], [0,-14,-22]);
    P("4", side(1), [XP,-8,ZP], [0,-14,22]);
    /* 2 suportes da armação: cantoneira entre a aba do suporte lateral e o tubo lateral da armação */
    [-1,1].forEach(s=>{ const o = new THREE.Group(), m = M.color(0x26282b,.4,.5);
      o.add(box(6, .5, 5, m, 0, 0, 0)); o.add(box(6, 6, .5, m, 0, -3, s*2.5)); o.add(box(.5, 6, 5, m, -2.8, -3, 0));
      P("2", o, [XP,-5.75,s*33], [0,-6,s*12]); });
  }});
