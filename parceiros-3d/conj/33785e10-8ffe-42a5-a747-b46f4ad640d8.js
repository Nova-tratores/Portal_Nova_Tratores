/* Carcaça da articulação — 6075 P1 (FIG89), eixo dianteiro 4WD (peças ZF) */
REG({ id:"33785e10-8ffe-42a5-a747-b46f4ad640d8", modelo:"P1",
  onde:"Nas duas pontas do eixo dianteiro 4WD: a carcaça da articulação (manga) vira com a roda nos pinos mestres; o cubo gira na ponta dela sobre dois rolamentos cônicos e recebe a roda pelos parafusos.",
  cam:[.6,.5,1.3],
  fonte:"Desenho FIG89 do catálogo P1 (os pinos e a viga do eixo aparecem só como referência; os pinos estão na figura FIG91). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. Passos na ordem do desenho. Medidas estimadas pela bitola dianteira da ficha técnica.",
  steps:[
    {t:"Mangas", d:"Carcaça da articulação direita (10) e esquerda (20), presas na viga pelos pinos mestres (figura FIG91).", refs:["10","20"]},
    {t:"Retentor", d:"Retentor (60) novo na base da ponta de eixo da manga.", refs:["60"]},
    {t:"Rolamentos", d:"Capas dos rolamentos de rolos cônicos (40) no cubo e cone de dentro na manga.", refs:["40"]},
    {t:"Cubo", d:"Parafusos de roda (70) prensados no cubo (50); monte o cubo na ponta de eixo e o cone de fora do rolamento (40).", refs:["70","50","40"]},
    {t:"Anel O", d:"Anel O (30) novo na face do cubo, antes de montar o redutor planetário.", refs:["30"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    const KZ = 62, OUT = 34;
    const taper = (ro, ri, w, s) => { const o = new THREE.Group();
      o.add(latheZ([[ro-1,-w/2],[ro,-w/2],[ro,w/2],[ro-.7,w/2]].map(([r,z])=>[r, z*s]), st()));
      o.add(latheZ([[ri,-w/2],[ri+1,-w/2],[ri+.6,w/2],[ri,w/2]].map(([r,z])=>[r, z*s]), st()));
      const rm = (ro+ri)/2, n = Math.round(rm*3.6), mr = M.steel();
      for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylZ(.55, w*.75, mr, Math.cos(a)*rm, Math.sin(a)*rm, 0, .45)); }
      return o; };
    [1,-1].forEach(s=>{ const Z = s*KZ, W = w => Z + s*w, E = k => s*(KZ + OUT*k);
      /* carcaça da articulação (10 = direita, 20 = esquerda) */
      { const o = new THREE.Group(), m = M.cast();
        o.add(rbox(17, 21, 13, 3.5, m));
        [1,-1].forEach(u=>{ const pad = rbox(12, 3.2, 12, 1.2, m); pad.position.y = u*10.9; o.add(pad);
          o.add(annY(4.2, 3.2, .2, M.dark(), 0, u>0 ? 12.5 : -12.7, 0)); });
        o.add(latheZ([[5,0],[11.5,0],[13.2,1],[13.2,2.6],[7.4,3],[6.4,4.4],[6.4,9.5],[5.6,10],[5.6,15],[5.2,15.6],[3.4,15.6],[3.4,0]].map(([r,z])=>[r, s*(z+6.4)]), m));
        for(let i=0;i<6;i++){ const a = i/6*Math.PI*2; o.add(cylZ(.45, .25, M.dark(), Math.cos(a)*4.4, Math.sin(a)*4.4, s*22.05)); }
        o.add(latheZ([[5.6,0],[7.6,0],[7.6,-4],[5.6,-4]].map(([r,z])=>[r, s*(z-6.4)]), m));
        o.add(tube([[6,0,-s*2],[12,1,-s*4],[17,1.5,-s*7.5]], 2.3, m, 18));
        o.add(cylY(3, 4, m, 17.4, 1.5, -s*7.5));
        P(s>0 ? "20" : "10", o, [0,0,Z], [0,0,E(0)], true); }
      /* retentor (60) */
      P("60", latheZ([[6.4,0],[9.2,0],[9.2,1.4],[8.6,1.6],[6.6,1.6]].map(([r,z])=>[r, s*z]), M.rubber()), [0,0,W(9.6)], [0,0,E(.55)], true);
      /* rolamentos de rolos cônicos (40): de dentro e de fora */
      P("40", taper(10.2, 6.4, 2.8, -1*s), [0,0,W(12.6)], [0,0,E(.8)], true);
      P("40", taper(9, 5.6, 2.4, s), [0,0,W(19.6)], [0,0,E(1.7)], true);
      /* cubo (50) com 8 parafusos de roda (70) */
      { const o = new THREE.Group(), m = M.cast();
        o.add(latheZ([[9.2,0],[12.2,0],[12.4,4.5],[11.2,5],[11.2,13.6],[12.4,14],[12.4,15.6],[8.9,15.6],[8.9,11],[10.1,10.6],[10.1,3],[9.2,2.6]].map(([r,z])=>[r, s*z]), m));
        const fl = new THREE.Shape(); const N = 8;
        for(let i=0;i<=N*12;i++){ const a = i/(N*12)*Math.PI*2, k = Math.pow(Math.max(0, Math.cos(N*a/2*2/2*1)),2), r = 14.2 + 2.2*Math.pow(Math.abs(Math.cos(N*a/2)),6); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? fl.lineTo(x,y) : fl.moveTo(x,y); }
        fl.holes.push(circle(0,0,11.5));
        for(let i=0;i<N;i++){ const a = i/N*Math.PI*2; fl.holes.push(circle(Math.cos(a)*14.6, Math.sin(a)*14.6, .95)); }
        const f = mesh(extZ(fl, 2.6, .2), m); f.position.z = s>0 ? 4.2 : -6.8; o.add(f);
        [0,1].forEach(k=>{ const a = k*Math.PI + .4; o.add(cylZ(.55, .3, M.dark(), Math.cos(a)*11.7, Math.sin(a)*11.7, s*15.7)); });
        P("50", o, [0,0,W(8.4)], [0,0,E(1.25)], true);
        for(let i=0;i<N;i++){ const a = i/N*Math.PI*2, x = Math.cos(a)*14.6, y = Math.sin(a)*14.6;
          const b = new THREE.Group(); b.add(cylZ(1.6, .8, st(), 0, 0, -s*.4)); b.add(cylZ(.95, 2.8, st(), 0, 0, s*1.4)); b.add(cylZ(.85, 4.8, st(), 0, 0, s*5.2));
          P("70", b, [x,y,W(12.6)], [x*1.2,y*1.2,E(1.25)+s*24], true); } }
      /* anel O (30) entre o cubo e o redutor */
      P("30", torus(11.3, .22, M.rubber(), "z"), [0,0,W(24.1)], [0,0,E(2.2)], true);
    });
  }});
