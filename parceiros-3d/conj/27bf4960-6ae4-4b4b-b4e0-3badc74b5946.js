/* Tampa do diferencial — 6075 P1 (FIG88), eixo dianteiro 4WD (peças ZF) */
REG({ id:"27bf4960-6ae4-4b4b-b4e0-3badc74b5946", modelo:"P1",
  onde:"No centro do eixo dianteiro 4WD, dentro da carcaça: a tampa (flange) fecha um lado da caixa do diferencial e os dois rolamentos cônicos apoiam o diferencial na carcaça, com as arruelas de ajuste por fora.",
  cam:[.9,.5,1.2],
  fonte:"Desenho FIG88 do catálogo P1 (a carcaça do eixo e a caixa do diferencial aparecem no desenho só como referência e não estão nesta lista). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. Passos na ordem do desenho. A espessura da arruela de ajuste (0,65 a 1,60 mm) é escolhida na montagem. Medidas estimadas.",
  steps:[
    {t:"Tampa", d:"Encoste a tampa (flange) (10) na caixa do diferencial.", refs:["10"]},
    {t:"Parafusos", d:"Aperte os 12 parafusos de cabeça cilíndrica (50) em cruz. O manual não traz o torque deste eixo.", refs:["50"]},
    {t:"Rolamentos", d:"Monte os cones dos rolamentos de rolos cônicos (30) nos dois lados do diferencial.", refs:["30"]},
    {t:"Arruelas de ajuste", d:"Coloque as arruelas de ajuste (40) por fora das capas dos rolamentos, nos dois lados. A espessura (0,65 a 1,60 mm) define a pré-carga e a folga da coroa: meça antes de escolher.", refs:["40"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    /* rolamento de rolos cônicos com eixo em Z; s = lado da face larga da capa */
    const taper = (ro, ri, w, s) => { const o = new THREE.Group();
      o.add(latheZ([[ro-.9,-w/2],[ro,-w/2],[ro,w/2],[ro-.6,w/2]].map(([r,z])=>[r, z*s]), st()));
      o.add(latheZ([[ri,-w/2],[ri+.9,-w/2],[ri+.55,w/2],[ri,w/2]].map(([r,z])=>[r, z*s]), st()));
      const rm = (ro+ri)/2, n = Math.round(rm*4.2), mr = M.steel();
      for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; const c = cylZ(.42, w*.78, mr, Math.cos(a)*rm, Math.sin(a)*rm, 0, .34); o.add(c); }
      o.add(latheZ([[rm-.5,-w*.42],[rm+.55,-w*.42],[rm+.55,w*.42],[rm-.5,w*.42]], M.color(0x9a8a5c,.6,.45)));
      return o; };
    /* 10 flange (tampa da caixa do diferencial) */
    { const o = new THREE.Group(), m = M.cast();
      const s = disc(9.6, 2.6); for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; s.holes.push(circle(Math.cos(a)*7.9, Math.sin(a)*7.9, .5)); }
      const f = mesh(extZ(s, 1.6, .15), m); o.add(f);
      o.add(latheZ([[2.6,1.6],[6.2,1.6],[5.2,3],[3.65,3.6],[3.65,10],[2.6,10]], m));
      o.add(latheZ([[5.5,-.6],[8.6,-.6],[8.6,0],[5.5,0]], m));
      P("10", o, [0,0,7], [0,0,20], true); }
    /* 50 parafusos de cabeça cilíndrica (12) */
    for(let i=0;i<12;i++){ const a = i/12*Math.PI*2, x = Math.cos(a)*7.9, y = Math.sin(a)*7.9;
      const b = new THREE.Group(); b.add(cylZ(.72, .9, M.dark(), 0, 0, .45)); b.add(cylZ(.48, 4, M.dark(), 0, 0, -2));
      P("50", b, [x,y,8.6], [x*1.15,y*1.15,30], true); }
    /* 30 rolamentos (um em cada lado) e 40 arruelas de ajuste */
    P("30", taper(6.2, 3.65, 2.4, 1), [0,0,15.8], [0,0,40], true);
    P("30", taper(6.2, 3.65, 2.4, -1), [0,0,-12.2], [0,0,-32], true);
    P("40", annZ(6.6, 5.3, .14, st()), [0,0,17.05], [0,0,48], true);
    P("40", annZ(6.6, 5.3, .14, st()), [0,0,-13.55], [0,0,-40], true);
  }});
