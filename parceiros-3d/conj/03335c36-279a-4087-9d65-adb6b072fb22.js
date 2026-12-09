/* capuz parte 1: o capuz do painel (carenagem vermelha entre o fim do capô e o volante, em volta da coluna de direção) */
REG({ id:"03335c36-279a-4087-9d65-adb6b072fb22", onde:"Atrás do capô, entre o fim dele e o volante: a carenagem vermelha (17) que cobre a torre de controle, a coluna de direção, as molas, chapas e fios do painel. Na frente ela continua a forma do capô (mesma largura e cantos arredondados), sobe em curva até a frente do painel de instrumentos e desce inclinada para o operador; o painel de instrumentos fica na boca de cima e a coluna de direção sai pela traseira. A pega-mão (5) fica no lado esquerdo e os protetores contra respingos (9) com os defletores (8) ficam embaixo, nos dois lados, na frente do piso.", cam:[-1.1,.75,1.2],
  fonte:"Forma e posição pelas fotos do 6075 com toldo (lateral e 3/4: a carenagem vermelha entre o capô e o volante esconde a torre de controle e a fiação) e pelo desenho do catálogo (capuz com a boca do painel, pega-mão, protetores e defletores). O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo; a distribuição dos parafusos e arruelas pelas posições segue o desenho e é aproximada.",
  steps:[
    {t:"Suportes de baixo", d:"Suporte dianteiro inferior da escotilha (7) com parafusos M6 (26, 27) e o anel de borracha (2); suporte de montagem esquerdo (18) com parafusos M10 (1), porca M10 (28) e parafusos M6 (26).", refs:["7","26","27","2","18","1","28"]},
    {t:"Guias do capô", d:"Espaçadores de nylon guia do capô (3) nos dois lados da frente do capuz, onde o capô fecha, com parafusos M6x25 (25).", refs:["3","25"]},
    {t:"Capuz", d:"Assente o capuz (17) sobre a torre de controle, passando o painel de instrumentos pela boca de cima e a coluna de direção pela traseira, e prenda com os parafusos M8 (19) e arruelas lisas (20).", refs:["17","19","20"]},
    {t:"Pega-mão", d:"Pega-mão (5) no lado esquerdo do capuz, com parafusos M8 (19) e arruelas (20).", refs:["5"]},
    {t:"Plugues", d:"Tampe os furos da traseira do capuz com os plugues (6, 10, 11, 12, 13, 14); parafusos PHCR M6 (22) com arruelas (29) nos pontos internos.", refs:["6","10","11","12","13","14","22","29"]},
    {t:"Espumas", d:"Cole as espumas do capuz lado esquerdo (15) e lado direito (16) na borda da frente, onde o capô encosta.", refs:["15","16"]},
    {t:"Protetores laterais", d:"Protetores contra respingos de lama (9) com arruelas de borracha (23) dos dois lados de cada furo e tampas de proteção (24).", refs:["9","23","24"]},
    {t:"Defletores de calor", d:"Conjunto defletor de calor (8) por fora de cada protetor: parafusos PHCR M6 (22), arruelas de pressão (4), arruelas lisas (30) e porcas flangeadas M8 (21) nos pinos de baixo.", refs:["8","22","4","30","21"]}],
  build(P){
    const zn = M.zinc();
    /* desenhado em coordenadas do trator (cm); o conjunto entra no trator em [110,140,0] */
    const OX = 110, OY = 140, L = (x, y, z) => [x-OX, y-OY, z];
    /* seções ao longo de x: na frente (x=96) igual à traseira do capô (meia largura 37, tampo 159 + abaulado 1,2, cantos raio 12, borda de baixo 113) */
    const X0 = 96, X1 = 124, CRN = 1.2, ZC = 19.5, BL = 3.5;
    const Wd = x => 37 - 3*((x-X0)/(X1-X0))**2;
    const Yb = x => 113 + 3*(x-X0)/(X1-X0);
    const RCx = x => 12 - 5*Math.min(1, Math.max(0, (x-X0)/8));      /* raio dos cantos: 12 (igual ao capô) na frente, 7 atrás */
    /* curva suave por pontos (Hermite) */
    const spline = K => x => { let i = 0; while(i < K.length-2 && x > K[i+1][0]) i++;
      const [x0,y0] = K[i], [x1,y1] = K[i+1], sl = k => k<=0 ? (K[1][1]-K[0][1])/(K[1][0]-K[0][0]) : k>=K.length-1 ? (K[k][1]-K[k-1][1])/(K[k][0]-K[k-1][0]) : (K[k+1][1]-K[k-1][1])/(K[k+1][0]-K[k-1][0]);
      const h = x1-x0, t = Math.min(1, Math.max(0, (x-x0)/h)), m0 = sl(i)*h, m1 = sl(i+1)*h;
      return (2*t*t*t-3*t*t+1)*y0 + (t*t*t-2*t*t+t)*m0 + (-2*t*t*t+3*t*t)*y1 + (t*t*t-t*t)*m1; };
    /* meio (boca do painel, |z| < 19,5): sobe em curva até a frente do painel e desce 2 cm abaixo da face do painel de instrumentos */
    const Yc = spline([[96,159],[98,161.8],[100,165.5],[102,169.2],[104,171.9],[105.6,172.5],[108,169.3],[112,163.3],[116,157.3],[120,151.3],[124,145.3]]);
    /* ombros dos dois lados do painel: continuam altos até a traseira e escondem a torre de controle, molas, chapas e fios */
    const Ys = spline([[96,159],[98,161.8],[100,165.5],[102,169.2],[104,171.9],[108,173],[114,172.6],[119,171.6],[122,170.4],[123.3,168.6],[124,166]]);
    const topZ = (x, z, w, rc) => { const a = Math.abs(z), s = Math.min(1, Math.max(0, (a-ZC)/BL)), k = s*s*(3-2*s);
      return Yc(x) + (Ys(x)-Yc(x))*k + CRN*Math.max(0, 1-(z/(w-rc))**2); };
    const ZT = w => { const e = w, out = []; [0,1,2,3].forEach(k=>out.push(e - (e-(ZC+BL))*k/3)); [.66,.33,0].forEach(k=>out.push(ZC+BL*k)); for(let k=1;k<=4;k++) out.push(ZC*(1-k/4)); return out; };
    const section = x => { const w = Wd(x), rc = RCx(x), yb = Yb(x), cs = [], zt = ZT(w-rc).slice(1);
      const ys = topZ(x, w-rc, w, rc)-rc;
      for(let k=0;k<=4;k++) cs.push([w, yb + (ys-yb)*k/4]);
      for(let i=1;i<=8;i++){ const a = i/8*Math.PI/2; cs.push([w-rc+rc*Math.cos(a), ys+rc*Math.sin(a)]); }
      const half = zt.map(z=>[z, topZ(x, z, w, rc)]);
      half.forEach(p=>cs.push(p)); half.slice(0,-1).reverse().forEach(([z,y])=>cs.push([-z, y]));
      for(let i=0;i<8;i++){ const a = i/8*Math.PI/2; cs.push([-(w-rc)-rc*Math.sin(a), ys+rc*Math.cos(a)]); }
      for(let k=4;k>=0;k--) cs.push([-w, yb + (ys-yb)*k/4]);
      return cs; };
    { const o = new THREE.Group(), g0 = new THREE.Group(), red = M.paint(); g0.position.set(-OX, -OY, 0); o.add(g0);
      const xs = [96,97,98,99,100,101,102,103,104,105,106,107,108,110,112,114,116,118,120,121,122,122.7,123.3,123.7,124];
      const secs = xs.map(section), nC = secs[0].length, pos = [], idx = [];
      xs.forEach((x,i)=>secs[i].forEach(([z,y])=>pos.push(x, y, z)));
      for(let i=0;i<xs.length-1;i++) for(let j=0;j<nC-1;j++){ const a = i*nC+j, b = a+1, c = a+nC, d = c+1; idx.push(a,c,b, b,c,d); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      g0.add(mesh(g, red));
      /* traseira (de frente para o operador), fechada; a coluna de direção sai por ela */
      const cap = poly(secs[secs.length-1].map(([z,y])=>[-z, y]));
      const cm = mesh(new THREE.ShapeGeometry(cap, 4).rotateY(Math.PI/2), red); cm.position.x = X1; g0.add(cm);
      /* friso de borracha preta em volta da boca do painel de instrumentos */
      const rub = M.color(0x1c1e20, 0, .8), ang = Math.atan2(151.3-169.3, 120-108);
      const rim = rrect(30, 42, 3); rim.holes.push(rrect(27.6, 39.6, 2));
      const rm = mesh(new THREE.ShapeGeometry(rim, 6), rub); rm.rotation.set(-Math.PI/2, 0, 0); const rw = new THREE.Group(); rw.add(rm); rw.rotation.z = ang; rw.position.set(113.2, Yc(113.2)+CRN+.06, 0); g0.add(rw);
      P("17", o, [0,0,0], [0,0,0]); }
    /* 5: pega-mão no lado esquerdo */
    { const o = new THREE.Group(); o.add(tube([[-9,0,0],[-7.5,0,2.5],[-4,0,3.4],[4,0,3.4],[7.5,0,2.5],[9,0,0]], .9, M.black(), 60));
      P("5", o, L(109, 146, Wd(109)), [0,0,14]); }
    [-6.5,6.5].forEach(dx=>{ P("19", bolt(V(0,0,-1), .4, 2, zn, .7), L(109+dx, 146, Wd(109+dx)+.6), [0,0,22]); P("20", washer(V(0,0,1), 1.25,.43,.3, zn), L(109+dx, 146, Wd(109+dx)+.2), [0,0,19]); });
    /* plugues na traseira do capuz */
    const plug = (r) => wrap(cylX(r, .5, M.black(), 0), cylX(r*.7, 1.0, M.black(), -.6));
    P("6", plug(1.2), L(X1+.25, 137, 14), [10,4,6]);
    P("10", plug(1.2), L(X1+.25, 137, -14), [10,4,-6]);
    P("11", plug(1.4), L(X1+.25, 121, 0), [12,-6,0]);
    P("12", plug(1.0), L(X1+.25, 126, -22), [10,0,-6]);
    [14,-14].forEach(z=>P("13", plug(.8), L(X1+.25, 126, z), [10,-4,0]));
    [22,-22].forEach(z=>P("14", wrap(cylX(.6, 2, M.color(0x8a8f92,.4,.5), 0)), L(X1-.7, 133, z), [14,0,0]));
    /* parafusos internos 22 + arruelas 29 */
    [14,-6].forEach(z=>P("22", bolt(V(0,-1,0), .3, 1.6, zn, .55), L(118, Yb(118)+1, z), [6,-10,0]));
    [14,-6,8,-12,2,-2].forEach((z,k)=>P("29", washer(V(0,1,0), .75,.33,.15, zn), L(k<2?118:112, Yb(k<2?118:112)+.5, z), [6+(k<2?0:4),-14,0]));
    /* espumas na borda da frente, onde o capô encosta */
    P("15", box(1.2, 26, 4, M.color(0x333333,0,.95)), L(96.8, 130, 33), [-10,0,8]);
    P("16", box(1.2, 26, 4, M.color(0x333333,0,.95)), L(96.8, 130, -33), [-10,0,-8]);
    /* 3: espaçadores guia do capô + 25, nos dois lados da frente */
    [1,-1].forEach(sd=>{ const o = new THREE.Group(), ny = M.white(); o.add(box(5, 2.2, 1.6, ny, 0, 0, 0)); o.add(box(2.6, .9, 1.7, M.dark(), 0, 0, 0));
      P("3", o, L(99, 117, sd*(Wd(99)+.8)), [0,0,sd*10]);
      [-1.6,1.6].forEach(dx=>P("25", bolt(V(0,0,-sd), .3, 2.5, zn, .55), L(99+dx, 117, sd*(Wd(99)+1.6)), [0,0,sd*16])); });
    /* 18: suporte de montagem esquerdo, chapa dobrada com rasgo, embaixo da frente */
    { const o = new THREE.Group(), m = M.black(), bx = 98, by = 114, bz = 30;
      const s = poly([[0,0],[8,0],[8,-4],[10,-4],[10,-10],[6,-10],[6,-6],[0,-6]]); s.holes.push(circle(2,-2,.55)); s.holes.push(circle(4.5,-2,.55));
      o.add(mesh(extZ(s, .4), m));
      const f = rrect(7, 3, .3, 0, 0); f.holes.push(rrect(4, .8, .4, 0, 0)); const fm = mesh(extY(f, .4), m); fm.position.set(8, -10, -3.3); o.add(fm);
      P("18", o, L(bx, by, bz), [0,-6,14]);
      [2,4.5].forEach(dx=>P("1", bolt(V(0,0,-1), .5, 2.6, zn, .9), L(bx+dx, by-2, bz+.4), [0,-6,22]));
      P("28", nut(V(0,0,1), .5, .8, zn), L(bx+2, by-2, bz-1), [0,-6,8]);
      [3,7].forEach(dx=>P("20", washer(V(0,0,1), 1.25,.43,.3, zn), L(bx+dx, by-.5, bz+.6), [0,-6,19]));
      [3,7].forEach(dx=>P("19", bolt(V(0,0,-1), .4, 2, zn, .7), L(bx+dx, by-.5, bz+.9), [0,-6,25]));
      [[7.5,1],[9.5,-1]].forEach(([dx,dz])=>P("26", bolt(V(0,1,0), .3, 1.2, zn, .55), L(bx+dx, by-10.4, bz-3.3+dz), [0,-12,14])); }
    /* 19/20 nos dois lados de trás do capuz */
    [1,-1].forEach(sd=>{ P("19", bolt(V(0,0,-sd), .4, 2, zn, .7), L(118, 120, sd*(Wd(118)+.3)), [0,0,sd*12]); P("20", washer(V(0,0,sd), 1.25,.43,.3, zn), L(118, 120, sd*Wd(118)), [0,0,sd*9]); });
    [1,-1].forEach(sd=>{ P("20", washer(V(0,0,sd), 1.25,.43,.3, zn), L(102, 120, sd*Wd(102)), [0,0,sd*9]); });
    /* 7: suporte dianteiro inferior (em U) + 2 */
    { const o = new THREE.Group(), m = M.black(), bx = 100, by = 106;
      o.add(box(6, .4, 14, m, 0, 0, 0)); [1,-1].forEach(sd=>{ o.add(box(6, 5, .4, m, 0, 2.5, sd*7)); o.add(box(6, .4, 3, m, 0, 5, sd*8.5)); });
      P("7", o, L(bx, by, 0), [0,-16,0]);
      [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>P("26", bolt(V(0,-1,0), .3, 1.2, zn, .55), L(bx+a*1.6, by+5.4, b*8.5+b*.4), [0,-8,0]));
      [1,-1].forEach(b=>P("27", bolt(V(0,0,-b), .3, 2, zn, .55), L(bx, by+2, b*7.3), [0,-16,b*6]));
      P("2", torus(1.0,.35, M.rubber(), "y"), L(bx, by+.4, 0), [0,-22,0]); }
    /* 26 e 27 restantes ao longo da borda de baixo do capuz */
    [[100,1],[100,-1],[106,1],[106,-1],[112,1],[112,-1]].forEach(([x,sd])=>P("26", bolt(V(0,1,0), .3, 1.2, zn, .55), L(x, Yb(x)-.2, sd*(Wd(x)-1.4)), [0,-8,sd*4]));
    [[116,1],[116,-1],[121,1],[121,-1],[103,-1]].forEach(([x,sd])=>P("27", bolt(V(0,1,0), .3, 2, zn, .55), L(x, Yb(x)-.2, sd*(Wd(x)-1.4)), [0,-8,sd*4]));
    /* protetores 9 + defletores 8, um de cada lado, pendurados embaixo, na frente do piso */
    [1,-1].forEach(sd=>{
      const B = L(104, 101, sd*37.5), H = [[-4.5,8],[4.5,6],[-4.5,-4],[4.5,-8]];
      const pl = poly([[-6,13],[2,13],[6,9],[6,-13],[-6,-13],[-8,-6],[-8,6]]); H.forEach(([x,y])=>pl.holes.push(circle(x,y,.9)));
      const pm = mesh(extZ(pl, .4), M.black()); pm.position.z = -.2; P("9", wrap(pm), B, [0,0,sd*12]);
      H.forEach(([x,y])=>{
        P("23", torus(.95,.3, M.rubber(), "z"), [B[0]+x, B[1]+y, B[2]+sd*.5], [0,0,sd*16]);
        P("23", torus(.95,.3, M.rubber(), "z"), [B[0]+x, B[1]+y, B[2]-sd*.5], [0,0,sd*5]);
        P("24", wrap(cylZ(1.1, .3, M.black()), cylZ(.6, 1.0, M.black(), 0,0,sd*.6)), [B[0]+x, B[1]+y, B[2]-sd*1.0], [0,0,sd*2]); });
      { const o = new THREE.Group(), m = M.color(0x8a9196,.6,.4);
        o.add(tube([[-6,-15,0],[-6,9,0],[-5.4,12,0],[-3,13,0],[3,13,0],[5.4,12,0],[6,9,0],[6,-15,0]], .9, m, 90));
        H.forEach(([x,y])=>o.add(box(Math.abs(x)+.2, 1.6, .3, m, x/2 + (x>0?1:-1)*.5, y, -sd*1.3)));
        [-6,6].forEach(x=>o.add(cylY(.35, 2, zn, x, -16.5, 0)));
        P("8", o, [B[0], B[1], B[2]+sd*2.2], [0,0,sd*22]); }
      H.forEach(([x,y])=>{
        P("30", washer(V(0,0,sd), .65,.33,.1, zn), [B[0]+x, B[1]+y, B[2]+sd*1.1], [0,0,sd*27]);
        P("4", torus(.45,.12, M.dark(), "z"), [B[0]+x, B[1]+y, B[2]+sd*1.3], [0,0,sd*29]);
        P("22", bolt(V(0,0,-sd), .3, 1.6, zn, .55), [B[0]+x, B[1]+y, B[2]+sd*1.5], [0,0,sd*32]); });
      [-6,6].forEach(x=>P("21", nut(V(0,1,0), .4, .7, zn), [B[0]+x, B[1]-16.8, B[2]+sd*2.2], [0,-4,sd*22]));
    });
    P("21", nut(V(0,0,1), .4, .7, zn), L(104, 112, 29), [0,-6,8]);
  }});
