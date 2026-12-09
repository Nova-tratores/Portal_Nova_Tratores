/* capô parte 2: casca vermelha do capô (forma das fotos do 6075 com toldo), grades laterais, grade de cima, espumas, dobradiças e molas */
REG({ id:"9c40230d-9d5e-4f6b-a92b-2b8be9a41278",
  onde:"Capô sobre o motor, do nariz (acima da grade preta dos faróis) até o capuz do painel. É uma peça só: o tampo cai suavemente para a frente, os cantos de cima são bem arredondados, o nariz é arredondado visto de cima e de lado, com o emblema Mahindra, e, de cada lado, a grande janela de ventilação preta na metade de trás. Abre basculando: a frente sobe e o capô gira nas dobradiças de trás, junto do painel, ajudado pelas duas molas a gás (como na foto do trator de capô aberto).",
  cam:[-1,.7,1.3],
  fonte:"Forma da casca (tampo inclinado, cantos de raio grande, nariz arredondado), posição da janela de ventilação e abertura para a frente pelas fotos do 6075 com toldo; peças pelo desenho do catálogo. O Manual de Serviço só manda abrir ou remover o capô (p. 54, p. 137) e não detalha a montagem. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Dobradiças fixas", d:"Dobradiças fixas direita (9) e esquerda (13) no chassi, atrás, junto do painel, com porcas flangeadas M10 (16).", refs:["9","13","16"]},
    {t:"Suportes das molas", d:"Suportes das molas a gás esquerdo (5) e direito (12) com parafusos M6 (29).", refs:["5","12","29"]},
    {t:"Braços das dobradiças", d:"Braços direito (6) e esquerdo (10) presos por baixo do capô (7) com parafusos M6 (29). Pinos da dobradiça (21) com arruelas (24) e contrapinos (20).", refs:["6","10","7","21","24","20"]},
    {t:"Molas a gás", d:"Molas a gás (22) entre os suportes e os braços, presas com porcas de náilon M10 (18).", refs:["22","18"]},
    {t:"Grades", d:"Extensões (1 e 4) e grades pretas das janelas laterais direita (17) e esquerda (23); grade perfurada de cima (19); extensão frontal (8) na borda de baixo do nariz. Parafusos M6 x 12 (15) nas porcas soldadas (14) e parafusos M6 (29).", refs:["1","4","17","23","19","8","15","14","29"]},
    {t:"Isolamento", d:"Espumas de cima (11 e a dividida 25, que deixa livre a grade de cima), espumas laterais esquerdas (30, 27) e direitas (32, 33) acima e abaixo das janelas, e a proteção térmica direita (31) por dentro do capô, atrás da janela.", refs:["11","25","30","27","32","33","31"]},
    {t:"Guias traseiras e cabo", d:"Guias traseiras direita (2) e esquerda (3) com parafusos M6 (29) e M6 x 40,5 (28). Amarração do capô (26) entre o capô e o chassi, que limita a abertura.", refs:["2","3","29","28","26"]}],
  build(P){
    const zinc = M.zinc(), red = M.paint(), blk = M.plastic(), foam = M.color(0x4a4a48, 0, .95), dk = M.dark();
    const mesh0 = M.color(0x141618, .3, .8);
    /* A casca é desenhada em coordenadas do trator (cm) e levada ao conjunto (que entra no trator em [30,126,0]) por OX, OY.
       Frente do nariz x=-45 (topo da grade preta, y=143), traseira x=96 (encosta no capuz do painel), laterais z=±37.
       Tampo: 155 na frente e 159 atrás (cai para a frente), abaulado 1,2 cm no meio; cantos de cima com raio 12.
       Borda de baixo y=91, subindo atrás (de x=70 a 96) até 113 para passar por cima do piso.
       A grade preta (a2bad9d2) é inclinada 4° (embaixo mais para a frente); a lateral vermelha começa na borda de trás das abas dela. */
    const OX = 30, OY = 126;
    const XF = -45, XR = 96, WD = 37, RC = 12, CRN = 1.2, YG = 143, RN = 12, RP = 7, TILT = Math.tan(4*Math.PI/180), XL = -33;
    const Yt = x => 155 + 4*Math.max(0, x-XF)/(XR-XF);
    const Yb = x => x < 70 ? 91 : 91 + 22*((x-70)/26)**2;
    const topY = (x, z) => Yt(x) + CRN*Math.max(0, 1-(z/(WD-RC))**2);
    const XLc = y => XL - (YG-y)*TILT;                          /* borda de trás das abas da grade preta */
    /* janela lateral e abertura de cima (mundo) */
    const VXa = 14, VXb = 70, VYa = 103, VYb = 126, TXa = -20, TXb = 8, TZ = 14;
    /* as mesmas medidas no referencial do conjunto, para as peças desenhadas assim */
    const VX0 = VXa-OX, VX1 = VXb-OX, VY0 = VYa-OY, VY1 = VYb-OY, TX0 = TXa-OX, TX1 = TXb-OX;
    const YB = 91-OY, DX = -9;                                   /* DX: a traseira do capô recuou 9 cm (de 105 para 96) */
    /* 7: casca do capô, superfície contínua por seções */
    { const o = new THREE.Group(), g0 = new THREE.Group(); g0.position.set(-OX, -OY, 0); o.add(g0);
      const sideL = [97, VYa, 108.75, 114.5, 120.25, VYb, 131, 136, 140];
      const section = x => { const yb = Yb(x), yt = Yt(x), ys = yt-RC, cs = [];
        cs.push([WD, yb]); sideL.forEach(l=>cs.push([WD, Math.min(ys, Math.max(l, yb))])); cs.push([WD, ys]);
        for(let i=1;i<=8;i++){ const a = i/8*Math.PI/2; cs.push([WD-RC+RC*Math.cos(a), ys+RC*Math.sin(a)]); }
        [22,18,TZ,9,4.5,0,-4.5,-9,-TZ,-18,-22].forEach(z=>cs.push([z, topY(x,z)]));
        for(let i=0;i<8;i++){ const a = i/8*Math.PI/2; cs.push([-(WD-RC)-RC*Math.sin(a), ys+RC*Math.cos(a)]); }
        cs.push([-WD, ys]); sideL.slice().reverse().forEach(l=>cs.push([-WD, Math.min(ys, Math.max(l, yb))])); cs.push([-WD, yb]);
        return cs; };
      const xs = []; for(let i=0;i<=12;i++) xs.push(XF + RN*(1-Math.cos(i/12*Math.PI/2)));
      [-30,-26,TXa,-14,-8,-2,TXb,VXa,20,26,32,38,44,50,56,62,VXb,74,78,82,86,90,93,XR].forEach(x=>{ if(x > xs[xs.length-1]+.01) xs.push(x); });
      const map = (x, z, y) => { let xx = x, yy = y, zz = z;
        if(x < XF+RN && y > YG){ const s = (XF+RN-x)/RN; yy = YG + (y-YG)*Math.sqrt(Math.max(0, 1-s*s)); }
        if(x < XF+RP){ const d = XF+RP-x; zz = z*((WD-RP)+Math.sqrt(Math.max(0, RP*RP-d*d)))/WD; }
        if(y < YG-.01) xx = Math.max(x, XLc(y));
        return [xx, yy, zz]; };
      const pos = [], idx = [], secs = xs.map(section), nC = secs[0].length;
      xs.forEach((x,i)=>secs[i].forEach(([z,y])=>pos.push(...map(x,z,y))));
      for(let i=0;i<xs.length-1;i++) for(let j=0;j<nC-1;j++){
        const xc = (xs[i]+xs[i+1])/2, zc = (secs[i][j][0]+secs[i][j+1][0])/2, yc = (secs[i][j][1]+secs[i][j+1][1])/2;
        if(Math.abs(zc) > WD-.5 && xc > VXa && xc < VXb && yc > VYa && yc < VYb) continue;   /* janelas laterais */
        if(yc > Yt(xc)-2 && xc > TXa && xc < TXb && Math.abs(zc) < TZ) continue;             /* abertura de cima */
        const a = i*nC+j, b = a+1, c = a+nC, d = c+1; idx.push(a,c,b, b,c,d); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      g0.add(mesh(g, red));
      /* faixa vermelha de baixo do nariz (abaixo da grade preta inclinada), contornando os cantos */
      const lip = new THREE.Shape(), L0 = XLc(93)+.6, xf = XF - (YG-94)*TILT - .3, r = RP, t = .35;
      lip.moveTo(L0, -WD); lip.lineTo(xf+r, -WD); lip.absarc(xf+r, -WD+r, r, -Math.PI/2, -Math.PI, true); lip.lineTo(xf, WD-r); lip.absarc(xf+r, WD-r, r, Math.PI, Math.PI/2, true); lip.lineTo(L0, WD);
      lip.lineTo(L0, WD-t); lip.lineTo(xf+r, WD-t); lip.absarc(xf+r, WD-r, r-t, Math.PI/2, Math.PI, false); lip.lineTo(xf+t, -WD+r); lip.absarc(xf+r, -WD+r, r-t, Math.PI, 1.5*Math.PI, false); lip.lineTo(L0, -WD+t); lip.closePath();
      const lp = mesh(extY(lip, 5.2, .15), red); lp.position.y = 91; g0.add(lp);
      /* aba de reforço por dentro da borda de baixo */
      [1,-1].forEach(s=>g0.add(box(70-L0, .4, 2.2, red, (70+L0)/2, 91.2, s*(WD-1.1))));
      P("7", o, [0,0,0], [0,0,0]); }
    /* 19: grade perfurada de cima (na frente do tampo), acompanhando a inclinação do tampo */
    { const o = new THREE.Group(), xc = (TXa+TXb)/2, y0 = topY(xc, TZ)-OY-.5, ang = Math.atan(4/(XR-XF));
      const fr = rrect(TX1-TX0+3, 2*TZ+3, 2.5, (TX0+TX1)/2, 0); fr.holes.push(rrect(TX1-TX0-1, 2*TZ-1, 1.6, (TX0+TX1)/2, 0));
      const f = mesh(extY(fr, .6, .25), blk); f.position.y = y0; o.add(f);
      const mp = mesh(extY(rrect(TX1-TX0, 2*TZ, 1.6, (TX0+TX1)/2, 0), .15), mesh0); mp.position.y = y0-.9; o.add(mp);
      for(let k=0;k<9;k++){ const b = rbox(1.2, .5, 2*TZ-.6, .2, blk); b.position.set(TX0+1.6+k*3.1, y0-.2, 0); b.rotation.z = -.5; o.add(b); }
      const w = new THREE.Group(); o.position.set(-(xc-OX), -y0, 0); w.add(o); w.rotation.z = ang;
      P("19", w, [xc-OX, y0, 0], [0,22,0]); }
    [[TX0+1,-TZ-.8],[TX0+1,TZ+.8],[TX1-1,-TZ-.8],[TX1-1,TZ+.8],[XF-OX+5,0]].forEach(([x,z],i)=>{ const y = i<4 ? topY(x+OX,z)-OY+.2 : YB-.2;
      P("15", wrap(bolt(V(0,i<4?-1:1,0), .3, 1.2, zinc, .55), cylY(.75,.15,zinc,0,i<4?.08:-.08,0)), [x,y,z], [0,i<4?32:-12,0]);
      P("14", nut(V(0,1,0), .3, .5, zinc), [x,i<4?y-1.6:y+1.6,z], [0,i<4?-6:6,0]); });
    /* janelas laterais: 23 (esquerda) e 17 (direita) = moldura preta com venezianas; 4 e 1 = extensões (dutos) por dentro */
    const VXC = (VX0+VX1)/2, VYC = (VY0+VY1)/2, VW = VX1-VX0, VH = VY1-VY0;
    const grille = sd => { const o = new THREE.Group();
      const fr = rrect(VW+3, VH+3, 3.2, VXC, VYC); fr.holes.push(rrect(VW-.4, VH-.4, 1.4, VXC, VYC));
      const f = mesh(extZ(fr, .7, .2), blk); f.position.z = sd>0 ? WD-.35 : -WD-.35; o.add(f);
      const bk = mesh(extZ(rrect(VW, VH, 1.4, VXC, VYC), .3), mesh0); bk.position.z = sd*(WD-2.2)-.15; o.add(bk);
      for(let k=0;k<5;k++){ const b = rbox(VW-.8, 2.6, .5, .2, M.color(0x1f2124,.3,.6)); b.position.set(VXC, VY0+2+k*3.6, sd*(WD-1.1)); b.rotation.x = sd*.55; o.add(b); }
      return o; };
    const ext = sd => { const o = new THREE.Group();
      const s = rrect(VW+2, VH+4, 2, VXC, VYC); s.holes.push(rrect(VW-2, VH-1, 1.5, VXC, VYC));
      const m = mesh(extZ(s, 2.4), dk); m.position.z = sd>0 ? WD-5 : -WD+2.6; o.add(m);
      for(let k=0;k<3;k++) o.add(box(1, VH+2, 2.4, dk, VX0+8+k*(VW-16)/2, VYC, sd*(WD-3.8)));
      return o; };
    P("23", grille(1), [0,0,0], [0,0,20]);
    P("4", ext(1), [0,0,0], [0,0,10]);
    P("17", grille(-1), [0,0,0], [0,0,-20]);
    P("1", ext(-1), [0,0,0], [0,0,-10]);
    [[VX0+2,VY0-.6],[VX0+2,VY1+.6],[VXC,VY0-.6],[VXC,VY1+.6],[VX1-2,VY0-.6],[VX1-2,VY1+.6]].forEach(([x,y])=>[1,-1].forEach(sd=>{
      P("15", wrap(bolt(V(0,0,-sd), .3, 1.2, zinc, .55), cylZ(.75,.15,zinc,0,0,sd*.08)), [x,y,sd*(WD+.45)], [0,0,sd*28]);
      P("14", nut(V(0,0,sd), .3, .5, zinc), [x,y,sd*(WD-1.4)], [0,0,sd*5]); }));
    /* 8: extensão frontal: friso preto na borda de baixo do nariz, contornando os cantos */
    /* 8: extensão frontal: friso preto na borda de baixo do nariz (frente da faixa vermelha), contornando os cantos */
    { const r = RP, z1 = WD-.1, xf = XF - (YG-94)*TILT - .4 - OX, xb = XLc(93)+.6-OX;
      const pts = [[xb,-z1],[xf+r,-z1],[xf+r-r*Math.sin(Math.PI/4),-z1+r-r*Math.cos(Math.PI/4)],[xf,-z1+r],[xf,0],[xf,z1-r],[xf+r-r*Math.sin(Math.PI/4),z1-r+r*Math.cos(Math.PI/4)],[xf+r,z1],[xb,z1]];
      P("8", wrap(tube(pts.map(([x,z])=>[x,YB-.4,z]), .7, blk, 140)), [0,0,0], [-14,-10,0]); }
    { const xf = XF - (YG-94)*TILT - OX; [[-60-OX+30,WD],[-50-OX+30,WD],[xf,12],[xf,-12],[-60-OX+30,-WD],[-50-OX+30,-WD]].forEach(([x,z])=>{ const d = Math.abs(z)>30 ? V(0,0,-Math.sign(z)) : V(1,0,0);
      P("29", wrap(bolt(d, .3, 1.25, zinc, .55)), [x - (d.x?1.2:0), YB-.4, z + (d.z? -d.z*1.2 : 0)], [-14 + (d.x?-6:0), -10, d.z ? -d.z*6 : 0]); }); }
    /* espumas: 11 tampo de trás; 25 dividida na frente (deixa livre a grade de cima); laterais acima e abaixo das janelas */
    const ang = Math.atan(4/(XR-XF)) * 180/Math.PI;
    P("11", rot(rbox(70, 1.5, 54, .6, foam), 0, 0, ang), [29, topY(59,27)-OY-2.4, 0], [0,40,0]);
    { const o = new THREE.Group(); [1,-1].forEach(s=>o.add(rbox(34, 1.5, 11, .6, foam).translateZ(s*(TZ+7))));
      o.add(rbox(4, 1.5, 2*TZ+4, .6, foam).translateX(-15.5)); o.add(rbox(4, 1.5, 2*TZ+4, .6, foam).translateX(16.5));
      P("25", rot(o, 0, 0, ang), [-36, topY(-6,27)-OY-2.4, 0], [0,40,0]); }
    P("30", rbox(66, 14, 1.5, .5, foam), [30,8,WD-1.3], [0,0,36]);
    P("27", rbox(56, 9, 1.5, .5, foam), [20,-29,WD-1.3], [0,0,36]);
    P("32", rbox(66, 14, 1.5, .5, foam), [30,8,-WD+1.3], [0,0,-36]);
    P("33", rbox(56, 9, 1.5, .5, foam), [20,-29,-WD+1.3], [0,0,-36]);
    { const o = new THREE.Group(); o.add(box(18, 30, .4, M.alu(), 0, 0, 0)); o.add(box(18, 8, .4, M.alu(), -2, 17, 0)); P("31", o, [50,-6,-WD+2.3], [0,0,-26]); }
    /* guias traseiras 2 (dir) e 3 (esq) */
    [[-1,"2"],[1,"3"]].forEach(([sd,ref])=>{ const o = new THREE.Group(); o.add(box(10, .4, 3, dk, 0, 0, 0)); o.add(cylY(.4, 4, zinc, 0, -2, 0)); o.add(cylY(.7, 1, M.rubber(), 0, -3.6, 0));
      P(ref, o, [68+DX,topY(68+DX+OX,24)-OY-1.8,sd*24], [16,0,sd*6]);
      [65+DX,71+DX].forEach(x=>P("29", bolt(V(0,1,0), .3, 1.25, zinc, .55), [x,topY(68+DX+OX,24)-OY-2,sd*24], [16,-8,sd*6]));
      P("28", bolt(V(0,1,0), .3, 4.05, zinc, .55), [68+DX,topY(68+DX+OX,24)-OY-2,sd*24], [16,-12,sd*6]); });
    /* dobradiças, braços e molas: atrás (o capô gira junto do painel). Desenho espelhado de frente para trás. */
    const P0 = P; { const P = (ref, obj, b, off) => { const g = new THREE.Group(); g.add(obj); g.scale.x = -1; return P0(ref, g, [-b[0]+DX, b[1], b[2]], [-off[0], off[1], off[2]]); };
    /* dobradiças, braços e molas */
    const pivot = [-72,-40];
    [[-1,"9","6","12"],[1,"13","10","5"]].forEach(([sd,fix,arm,mnt])=>{ const z = sd*28;
      /* braço preso no capô */
      { const o = new THREE.Group(); const s = poly([[-74,-38],[-70,-41],[-64,-38],[-30,-36],[-30,-33],[-66,-34.5],[-74,-35]]); s.holes.push(circle(-72,-38.5,.65));
        o.add(mesh(extZ(s, .8), dk)); o.position.z = -.4; o.add(cylZ(.5, 2, zinc, -58, -36, sd*1.4));
        P(arm, wrap(o), [0,0,z], [-10,-14,sd*4]); }
      [-50,-40,-32].forEach(x=>P("29", bolt(V(0,1,0), .3, 1.25, zinc, .55), [x,-35.6,z], [-10,-20,sd*4]));
      /* dobradiça fixa */
      { const o = new THREE.Group(); [-1.6,1.6].forEach(dz=>{ const e = poly([[-75,-44],[-68,-44],[-68,-42],[-70.5,-37],[-73.5,-37],[-75,-40]]); e.holes.push(circle(-72,-38.5,.65)); const m = mesh(extZ(e,.6), dk); m.position.z = dz-.3; o.add(m); });
        o.add(box(9, .6, 6, dk, -71.5, -44.3, 0));
        P(fix, o, [0,0,z], [-10,-30,sd*4]); }
      [[-74.5,-2],[-68.5,2]].forEach(([x,dz])=>P("16", wrap(nut(V(0,-1,0), .5, .9, zinc), cylY(1.1,.2,zinc,0,.45,0)), [x,-45.1,z+dz], [-10,-40,sd*4]));
      /* pino, arruela, contrapino */
      P("21", wrap(cylZ(.6, 5, zinc, 0, 0, 0), cylZ(1, .5, zinc, 0, 0, -sd*2.6)), [pivot[0],-38.5,z], [-10,-22,sd*14]);
      P("24", washer(V(0,0,sd), 1.2, .65, .25, zinc), [pivot[0],-38.5,z+sd*2.1], [-10,-22,sd*20]);
      P("20", wrap(torus(.3,.06,zinc,"x"), cylY(.06, 2.5, zinc, 0, -1.2, 0)), [pivot[0],-38.5,z+sd*2.4], [-10,-22,sd*24]);
      /* suporte da mola */
      { const o = new THREE.Group(); o.add(box(6, 6, .5, dk, 0, 0, 0)); o.add(box(6, .5, 4, dk, 0, -3, -sd*2)); o.add(cylZ(.5, 2, zinc, 0, 1.5, sd*1.2));
        P(mnt, o, [-36,-44,z], [-6,-32,sd*6]); }
      [-38,-34].forEach(x=>P("29", bolt(V(0,1,0), .3, 1.25, zinc, .55), [x,-47.4,z-sd*2], [-6,-40,sd*6]));
      /* mola a gás */
      { const a = V(-58,-36,z+sd*2.4), b = V(-36,-42.5,z+sd*2.4); const d = b.clone().sub(a), L = d.length();
        const o = new THREE.Group(); o.add(cylY(1.1, L*.55, M.black(), 0, L*.27, 0)); o.add(cylY(.4, L*.45, M.steel(), 0, L*.75, 0));
        o.add(sphere(.8, zinc, 0, 0, 0)); o.add(sphere(.8, zinc, 0, L, 0));
        o.quaternion.setFromUnitVectors(V(0,1,0), d.normalize());
        P("22", o, [a.x,a.y,a.z], [-8,-26,sd*12]);
        P("18", wrap(nut(V(0,0,sd), .5, .9, zinc), cylZ(.6,.4,M.color(0xd8d8d0,0,.6),0,0,sd*.6)), [a.x,a.y,a.z+sd*1.3], [-8,-26,sd*18]);
        P("18", wrap(nut(V(0,0,sd), .5, .9, zinc), cylZ(.6,.4,M.color(0xd8d8d0,0,.6),0,0,sd*.6)), [b.x,b.y,b.z+sd*1.3], [-8,-26,sd*18]); }
    });
    }
    /* 26: amarração do capô */
    P("26", wrap(tube([[-66,-30,0],[-68,-38,3],[-66,-46,1],[-62,-52,0]], .25, M.steel(), 50), (()=>{ const t = torus(.8,.2,zinc,"z"); t.position.set(-66,-29.2,0); return t; })(), (()=>{ const t = torus(.8,.2,zinc,"z"); t.position.set(-62,-52.8,0); return t; })()), [0,0,0], [-20,-24,0]);
  }});
