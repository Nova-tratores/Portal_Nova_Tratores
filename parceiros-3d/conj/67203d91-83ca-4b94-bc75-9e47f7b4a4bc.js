/* Coroa pinhão — 6075 P1 (ZFCP), eixo dianteiro 4WD (peças ZF) */
REG({ id:"67203d91-83ca-4b94-bc75-9e47f7b4a4bc", modelo:"P1",
  onde:"No centro do eixo dianteiro 4WD: o pinhão entra por trás, ligado ao cardã da tração, e gira a coroa presa na caixa do diferencial.",
  cam:[1,.6,1.1],
  fonte:"Desenho ZFCP do catálogo P1 (a carcaça aparece só como referência). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. A ordem segue o desenho; o ajuste por calço sob a cabeça do pinhão e a pré-carga dos rolamentos seguem a mesma ideia do grupo pinhão Carraro, p. 545-555. Coroa e pinhão (Z = 31/13) só são vendidos em par. Medidas estimadas.",
  steps:[
    {t:"Calço do pinhão", d:"Arruela de ajuste (30) na cabeça do pinhão (10), com a espessura medida para a posição do pinhão.", refs:["10","30"]},
    {t:"Rolamento de dentro", d:"Rolamento de rolos (40) prensado no pinhão.", refs:["40"]},
    {t:"Anel de ajuste", d:"Anel de ajuste (50) entre os rolamentos: a espessura define a pré-carga.", refs:["50"]},
    {t:"Rolamento de fora", d:"Pinhão na carcaça e rolamento de rolos cônicos (60) por trás.", refs:["60"]},
    {t:"Vedação e porca", d:"Retentor (70) novo, chapa defletora (100) e porca (102). Meça o torque de giro do pinhão antes de travar a porca.", refs:["70","100","102"]},
    {t:"Coroa", d:"A coroa (10) vai parafusada na caixa do diferencial; confira a folga entre dentes depois de montar o diferencial.", refs:["10"]}],
  build(P){
    const st = () => M.steel();
    const latheX = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 40), 0, 0, -90)); };
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    const R = 10.2, r = 4.3;   /* raios primitivos: coroa e pinhão (31/13) */
    /* 10 coroa: corpo em Z, dentes virados para o pinhão (z menor) */
    { const o = new THREE.Group(), m = st();
      const body = disc(R-1.2, 5.6); for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; body.holes.push(circle(Math.cos(a)*7.4, Math.sin(a)*7.4, .55)); }
      const b = mesh(extZ(body, 2.4, .12), m); b.position.z = r+1.4; o.add(b);
      [[0,R+.7,R-.9],[.8,R+.35,R-1.15],[1.5,R,R-1.4]].forEach(([dz,tip,root],k)=>{ const g = mesh(extZ(gearShape(root, tip, 31, R-2.6), .75), m); g.position.z = r + 1.4 - dz - .75; g.rotation.z = k*.012; o.add(g); });
      o.add(latheZ([[5.6,r+1.4],[6.6,r+1.4],[6.6,r+3.8],[5.6,r+3.8]], m));
      P("10", o, [0,0,0], [0,0,14], true); }
    /* 10 pinhão (mesmo item do par) */
    { const o = new THREE.Group(), m = st();
      [[0,r+.85,r-.75],[.9,r+.55,r-.95],[1.8,r+.25,r-1.15]].forEach(([dx,tip,root],k)=>{ const g = mesh(extX(gearShape(root, tip, 13), .9), m); g.position.x = R - 2.6 + dx; o.add(g); });
      o.add(latheX([[0,R-2.6],[2.6,R-2.6],[2.6,R+.2],[3.2,R+.2],[3.2,R+1.6],[2.55,R+1.8],[2.55,R+9.4],[2.2,R+9.6],[2.2,R+15.5],[2.05,R+16],[2.05,R+20.5],[1.6,R+21],[0,R+21]], m));
      for(let i=0;i<16;i++){ const a = i/16*Math.PI*2; const sp = box(4.5, .25, .3, m); sp.position.set(R+18.5, Math.cos(a)*2.1, Math.sin(a)*2.1); sp.rotation.x = a; o.add(sp); }
      P("10", o, [0,0,0], [10,0,0], true); }
    /* 30 arruela de ajuste sob a cabeça */
    P("30", annX(3.9, 2.6, .15, st()), [R+1.6,0,0], [R+14,0,0], true);
    /* rolamento de rolos (40), de dentro */
    const brg = (ro, ri, w, n) => { const o = new THREE.Group();
      o.add(latheX([[ro-.8,0],[ro,0],[ro,w],[ro-.55,w]], st())); o.add(latheX([[ri,0],[ri+.8,0],[ri+.55,w],[ri,w]], st()));
      const rm = (ro+ri)/2; for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylX(.42, w*.75, st(), w/2, Math.cos(a)*rm, Math.sin(a)*rm, .5)); }
      return o; };
    P("40", brg(5.4, 2.55, 2.6, 15), [R+1.8,0,0], [R+20,0,0], true);
    /* 50 anel de ajuste (espaçador) */
    P("50", latheX([[2.55,0],[3.3,0],[3.3,4.6],[2.55,4.6]], st()), [R+4.6,0,0], [R+26,0,0], true);
    /* 60 rolamento de rolos cônicos, de fora */
    P("60", brg(4.6, 2.2, 2.2, 13), [R+9.3,0,0], [R+32,0,0], true);
    /* 70 retentor, 100 chapa defletora, 102 porca */
    P("70", latheX([[2.2,0],[4.2,0],[4.2,1.2],[3.8,1.4],[2.4,1.4]], M.rubber()), [R+12,0,0], [R+38,0,0], true);
    P("100", wrap(annX(5, 2.1, .2, st()), latheX([[2.1,.2],[2.7,.2],[2.7,1.6],[2.1,1.6]], st())), [R+13.6,0,0], [R+44,0,0], true);
    { const o = new THREE.Group(); o.add(hexX(3.2, 1.6, st()).translateX(.8)); o.add(latheX([[2.05,1.6],[2.7,1.6],[2.7,2.6],[2.05,2.6]], st()));
      P("102", o, [R+15.4,0,0], [R+50,0,0], true); }
  }});
