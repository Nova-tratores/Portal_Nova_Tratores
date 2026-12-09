/* Conjunto Capuz - Parte B — 6075 P1 (6075G77) */
REG({ id:"1e4576cc-2b2b-4f08-b69a-9d09eab1fe81", modelo:"P1",
  onde:"Capô do motor e tampa do painel: grade preta de baixo da frente (com as fendas), grades pretas das janelas laterais, moldura intermediária vermelha (a tampa entre a traseira do capô e o volante, que cobre o tanque, a coluna, as molas, as chapas e os fios), dobradiças e molas a gás na traseira do capô e guias de encaixe.",
  cam:[-1.1,.6,1],
  fonte:"Desenho 6075G77 do catálogo P1 (mesmo desenho do 6075G76, Parte A, com outra numeração; a casca do capô está na Parte A). Fotos do 6075 (frente, diagonal, lateral). O manual só manda abrir o capô antes de vários serviços (p. 50, 137); sem montagem nem torques. Passos na ordem do desenho. Medidas iguais às da Parte A (capô de x -47 a 117, meia largura 36, topo 168 a 172), desenhado nas coordenadas do trator. A moldura intermediária (A5, da mesma família de códigos das grades do capô) foi feita como a tampa vermelha entre o capô e o volante, que nas fotos continua a lataria do capô até o painel de instrumentos e desce até o piso — suposição, o catálogo não mostra essa chapa separada. A17 (conjunto da mola a gás) aparece uma vez na lista; foram desenhadas as duas molas.",
  numDesenho:{"A19":"50","A9":"47","A16":"47","A8":"40","A10":"41","A4":"44","A11":"46","A26":"35","A2":"34","A3":"34","A6":"38","A7":"39"},
  steps:[
    {t:"Dobradiças fixas", d:"Prenda os conjuntos fixos das dobradiças esquerdo (A6) e direito (A7) na traseira, junto do painel, com parafusos M8 (A20) e porcas (A12).", refs:["A6","A7","A20","A12"]},
    {t:"Dobradiças do capô", d:"Dobradiça esquerda (A8) e direita (A10) com o pino (A18), arruela M12 (A24) e porca de nylon M10 (A23).", refs:["A8","A10","A18","A24","A23"]},
    {t:"Molas a gás", d:"Montagens das molas a gás esquerda (A16) e direita (A9) e as molas (A17). Com o capô apoiado, para não fechar de repente.", refs:["A16","A9","A17"]},
    {t:"Guias traseiras", d:"Guias de localização traseira esquerda (A14) e direita (A15) com parafusos M6 (A13, A21).", refs:["A14","A15","A13","A21"]},
    {t:"Grade da frente", d:"Extensão superior (A1), grade frontal do capô (A19, a parte de baixo com as fendas), espuma dos faróis (A27), com parafusos M6 (A25) e arruelas dentadas (A22). Borracha da frente (A26) na borda de cima.", refs:["A1","A19","A27","A25","A22","A26"]},
    {t:"Moldura intermediária", d:"Moldura intermediária (A5): a tampa vermelha entre a traseira do capô e o volante, por cima do tanque e da coluna de direção, até o piso.", refs:["A5"]},
    {t:"Trava de baixo", d:"Suporte inferior da trava (A11) e cabo da bucha (A4).", refs:["A11","A4"]},
    {t:"Grades laterais", d:"Grade lateral esquerda (A2) e direita (A3) nas janelas do capô. Feche e confira o alinhamento.", refs:["A2","A3"]}],
  build(P){
    const zn = M.zinc(), st = M.dark(), rb = M.rubber(), blk = M.plastic();
    const face = M.color(0x18191b,.25,.42), deep = M.color(0x0e0f10,.2,.8), mesh0 = M.color(0x141618,.3,.8);
    /* medidas do capô (iguais às da Parte A) */
    const XF = -47, XR = 117, WD = 36, RC = 13, CRN = 1.2, YG = 158, RP = 8, TILT = Math.tan(4*Math.PI/180), XL = -35;
    const Yt = x => 168 + 4*Math.max(0, x-XF)/(XR-XF);
    const topY = (x, z) => Yt(x) + CRN*Math.max(0, 1-(z/(WD-RC))**2);
    const VXa = 30, VXb = 92, VYa = 121, VYb = 145, YLIP = 110, Y1a = 137, LY = 148.5, LZ = 17;
    const sm = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); };
    const tiltP = (ref, obj, off) => { const inner = new THREE.Group(), g = new THREE.Group(); inner.add(obj); inner.position.set(-XF, -YG, 0); g.add(inner); g.rotation.z = -4*Math.PI/180; return P(ref, g, [XF, YG, 0], off); };
    /* A19: grade frontal de baixo — placa preta com as fendas horizontais e fundo escuro recuado */
    { const o = new THREE.Group(), y0 = YLIP+.4, y1 = Y1a-.2;
      const s = poly([[WD-RP,y0],[-(WD-RP),y0],[-(WD-RP),y1],[WD-RP,y1]]);
      for(let r=0;r<6;r++) [-1,1].forEach(c=>s.holes.push(rrect(25, 2.2, .9, c*13.6, y0+3.2+r*3.6)));
      const m = mesh(extX(s, .9, .15), face); m.position.x = XF-.15; o.add(m);
      for(let r=0;r<6;r++){ const b = box(1.6, .35, 2*(WD-RP)-1, face, XF+.9, y0+2.1+r*3.6, 0); b.rotation.z = -.35; o.add(b); }
      o.add(box(.5, y1-y0, 2*(WD-RP)+2, deep, XF+6, (y0+y1)/2, 0));
      tiltP("A19", o, [-46,-6,0]); }
    /* A27: espumas atrás das aberturas dos faróis */
    [LZ,-LZ].forEach(z=>{ const s = rrect(24, 17, 3); s.holes.push(rrect(20, 13, 2));
      tiltP("A27", wrap(mesh(extX(s, 1.5), M.color(0x2d2f30,0,.95))).translateX(XF+5).translateY(LY).translateZ(z), [-26,0,Math.sign(z)*6]); });
    /* A1: extensão superior — faixa preta por dentro do nariz, logo acima da grade */
    tiltP("A1", wrap(box(3, 1.2, 2*(WD-RP), face, XF+2.5, YG+.7, 0)), [-24,18,0]);
    /* A26: borracha da frente, na borda de cima da grade, onde encosta o nariz */
    { const r = RP+.6, w = WD-.8, x0 = XF+1.4, pts = [[XL,w],[x0+r,w],[x0+r-r*.707,w-r+r*.707],[x0,w-r],[x0,0],[x0,-w+r],[x0+r-r*.707,-w+r-r*.707],[x0+r,-w],[XL,-w]];
      tiltP("A26", tube(pts.map(([x,z])=>[x, YG-.2, z]), .55, rb, 140), [-20,24,0]); }
    [[-24],[24]].forEach(([z])=>{ P("A25", bolt(V(1,0,0), .3, 1.25, zn, .55), [XF-(YG-120)*TILT-.6,120,z], [-56,0,0]);
      P("A22", washer(V(1,0,0), .6, .2, .05, zn), [XF-(YG-120)*TILT+.4,120,z], [-52,0,0]); });
    /* A2 (esquerda) e A3 (direita): grades das janelas laterais = moldura preta com venezianas inclinadas e fundo escuro */
    const VXC = (VXa+VXb)/2, VYC = (VYa+VYb)/2, VW = VXb-VXa, VH = VYb-VYa;
    const grille = sd => { const o = new THREE.Group();
      const fr = rrect(VW+3, VH+3, 3.2, VXC, VYC); fr.holes.push(rrect(VW-.4, VH-.4, 1.4, VXC, VYC));
      const f = mesh(extZ(fr, .7, .2), blk); f.position.z = sd>0 ? WD-.35 : -WD-.35; o.add(f);
      const bk = mesh(extZ(rrect(VW, VH, 1.4, VXC, VYC), .3), mesh0); bk.position.z = sd*(WD-2.4)-.15; o.add(bk);
      for(let k=0;k<6;k++){ const b = rbox(VW-.8, 2.6, .5, .2, M.color(0x1f2124,.3,.6)); b.position.set(VXC, VYa+2+k*3.9, sd*(WD-1.1)); b.rotation.x = sd*.55; o.add(b); }
      return o; };
    P("A2", grille(1), [0,0,0], [0,0,24]);
    P("A3", grille(-1), [0,0,0], [0,0,-24]);
    /* ===== A5: moldura intermediária = tampa vermelha entre o capô e o volante ===== */
    { const X0 = XR, X1 = 162, ZC = 20, BL = 4;
      const Wd = x => WD - 2*((x-X0)/(X1-X0))**2;
      const Ybc = x => 122 - 10*sm((x-X0)/9);
      /* traseira inclinada (de frente para o operador): x 149 no piso até x 162 em cima, para os pedais saírem por ela na frente dos pés */
      const XFa = 149, XFb = 162, YFa = 112, YFb = 180, yFace = x => YFa + Math.max(0, x-XFa)*(YFb-YFa)/(XFb-XFa), xFace = y => XFa + (y-YFa)*(XFb-XFa)/(YFb-YFa);
      const RCx = x => RC - 6*sm((x-X0)/10);
      const spline = K => x => { let i = 0; while(i < K.length-2 && x > K[i+1][0]) i++;
        const [x0,y0] = K[i], [x1,y1] = K[i+1], sl = k => k<=0 ? (K[1][1]-K[0][1])/(K[1][0]-K[0][0]) : k>=K.length-1 ? (K[k][1]-K[k-1][1])/(K[k][0]-K[k-1][0]) : (K[k+1][1]-K[k-1][1])/(K[k+1][0]-K[k-1][0]);
        const h = x1-x0, t = Math.min(1, Math.max(0, (x-x0)/h)), m0 = sl(i)*h, m1 = sl(i+1)*h;
        return (2*t*t*t-3*t*t+1)*y0 + (t*t*t-2*t*t+t)*m0 + (-2*t*t*t+3*t*t)*y1 + (t*t*t-t*t)*m1; };
      /* meio (onde assenta o painel de instrumentos) e ombros dos lados, que sobem em volta do painel */
      const Yc = spline([[117,172],[121,175.4],[126,178.2],[131,179.6],[136,180],[150,180],[156,180.4],[162,181]]);
      const Ys = spline([[117,172],[122,176.8],[128,181.5],[134,185],[142,186.5],[152,186.5],[158,185.6],[162,183.5]]);
      const top = (x, z, w, rc) => { const a = Math.abs(z), s = sm((a-ZC)/BL); return Yc(x) + (Ys(x)-Yc(x))*s + CRN*Math.max(0, 1-(z/(w-rc))**2); };
      const ZT = w => { const out = []; [0,1,2,3].forEach(k=>out.push(w - (w-(ZC+BL))*k/3)); [.66,.33,0].forEach(k=>out.push(ZC+BL*k)); for(let k=1;k<=4;k++) out.push(ZC*(1-k/4)); return out; };
      const section = x => { const w = Wd(x), rc = RCx(x), yb = Math.max(Ybc(x), yFace(x)), cs = [], zt = ZT(w-rc).slice(1);
        const ys = top(x, w-rc, w, rc)-rc;
        for(let k=0;k<=5;k++) cs.push([w, yb + (ys-yb)*k/5]);
        for(let i=1;i<=8;i++){ const a = i/8*Math.PI/2; cs.push([w-rc+rc*Math.cos(a), ys+rc*Math.sin(a)]); }
        const half = zt.map(z=>[z, top(x, z, w, rc)]);
        half.forEach(p=>cs.push(p)); half.slice(0,-1).reverse().forEach(([z,y])=>cs.push([-z, y]));
        for(let i=0;i<8;i++){ const a = i/8*Math.PI/2; cs.push([-(w-rc)-rc*Math.sin(a), ys+rc*Math.cos(a)]); }
        for(let k=5;k>=0;k--) cs.push([-w, yb + (ys-yb)*k/5]);
        return cs; };
      const o = new THREE.Group(), red = M.paint();
      const xs = [117,118,119,120,121,122,123,124,125,126,128,130,133,136,140,144,147,149,150.5,152,153.5,155,156.5,158,159,160,160.8,161.4,161.8,162];
      const secs = xs.map(section), nC = secs[0].length, pos = [], idx = [];
      xs.forEach((x,i)=>secs[i].forEach(([z,y])=>pos.push(x, y, z)));
      for(let i=0;i<xs.length-1;i++) for(let j=0;j<nC-1;j++){ const a = i*nC+j, b = a+1, c = a+nC, d = c+1; idx.push(a,c,b, b,c,d); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      o.add(mesh(g, red));
      /* traseira fechada, de frente para o operador (a coluna e os pedais saem por ela) */
      /* face de trás: fileiras em y; em cada uma, a largura da seção naquele x */
      { const halfW = (x, y) => { const sec = section(x); let zr = 0; for(let i=0;i<sec.length-1;i++){ const [z0,y0] = sec[i], [z1,y1] = sec[i+1]; if(z0 < 0 || z1 < 0) continue;
            if((y0-y)*(y1-y) <= 0 && y0 !== y1){ const zz = z0 + (z1-z0)*(y-y0)/(y1-y0); zr = Math.max(zr, zz); } else if(y0 >= y && y1 >= y) zr = Math.max(zr, Math.max(z0, z1)); } return zr; };
        const pos = [], idx = []; let rows = 0;
        for(let k=0;k<=34;k++){ const y = YFa + (YFb+1-YFa)*k/34, x = Math.min(XFb, xFace(y)), zr = halfW(x, y); if(zr <= .2) break;
          for(let j=0;j<=12;j++){ const z = -zr + 2*zr*j/12; pos.push(x, y, z); } rows++; }
        for(let k=0;k<rows-1;k++) for(let j=0;j<12;j++){ const a = k*13+j, b = a+1, c = a+13, d = c+1; idx.push(a,c,b, b,c,d); }
        const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals();
        o.add(mesh(g2, M.paint(THREE.DoubleSide))); }
      /* friso de borracha na emenda com o capô e bujões pretos na traseira */
      [1,-1].forEach(s=>o.add(cylX(1.4, .8, M.black(), xFace(160)+.4, 160, s*16)));
      P("A5", o, [0,0,0], [24,10,0]); }
    /* ===== dobradiças, molas a gás e guias: traseira do capô, junto da tampa do painel ===== */
    const HX = 108, HY = 152;
    [1,-1].forEach(s=>{ const z = s*(WD-6);
      { const o = new THREE.Group(); o.add(box(6, 10, .5, st, 0, 0, 0)); o.add(box(6, .5, 5, st, 0, -5, s*2.5)); o.add(box(2, 4, 4, st, 0, 4, -s*1.8));
        P(s>0 ? "A6" : "A7", o, [HX+2,HY-6,z], [16,0,s*14]); }
      { const o = new THREE.Group(); o.add(tube([[0,0,0],[-6,5,0],[-20,9,0],[-34,10,0]], 1, st, 40));
        o.add(box(10, .5, 4, st, -32, 10.5, 0)); o.add(box(3, 5, 1, st, -1, 1, 0));
        P(s>0 ? "A8" : "A10", o, [HX+2,HY-2,z-s*1.6], [10,22,s*10]); }
      P("A18", cylZ(.6, 5, zn), [HX+2,HY-2,z-s*1.2], [26,10,s*22]);
      P("A24", washer(V(0,0,s), 1.2, .65, .25, zn), [HX+2,HY-2,z+s*1.4], [26,10,s*26]);
      P("A23", nut(V(0,0,s), .5, .9, zn), [HX+2,HY-2,z+s*2], [26,10,s*28]);
      { const o = new THREE.Group(); const a = V(0,0,0), b = V(16,-20,0), d = b.clone().sub(a), L = d.length();
        const gg = new THREE.Group(); gg.add(cylY(1.1, L*.55, M.black(), 0, L*.28, 0)); gg.add(cylY(.4, L*.5, M.steel(), 0, L*.75, 0));
        gg.add(sphere(.8, zn, 0, 0, 0)); gg.add(sphere(.8, zn, 0, L, 0)); gg.quaternion.setFromUnitVectors(V(0,1,0), d.normalize()); o.add(gg);
        P("A17", o, [HX-26,HY+5,z-s*4], [0,30,s*18]); }
      { const o = new THREE.Group(); o.add(box(4, 6, .5, st)); o.add(box(4, .5, 4, st, 0, -3, -s*2)); o.add(cylZ(.4, 2, zn, 0, 1.5, s*1));
        P(s>0 ? "A16" : "A9", o, [HX-10,HY-15,z-s*4.5], [0,-14,s*22]); }
      [-3,3].forEach(dx=>{ P("A20", bolt(V(0,0,-s), .4, 2, zn, .75), [HX+2+dx,HY-9,z+s*.6], [16,0,s*24]);
        P("A12", nut(V(0,0,s), .4, .8, zn), [HX+2+dx,HY-9,z-s*.7], [16,0,s*4]); });
      { const o = new THREE.Group(); o.add(box(5, 4, .5, st)); o.add(cylX(.8, 4, zn, -2.5, 0, s*.8)); o.add(sphere(.8, zn, -4.5, 0, s*.8));
        P(s>0 ? "A14" : "A15", o, [112,126,s*(WD-2)], [14,-10,s*16]); }
      P(s>0 ? "A13" : "A21", bolt(V(0,0,-s), .3, s>0?1:1.6, zn, .55), [113,126,s*(WD-1.5)], [14,-10,s*26]);
    });
    /* A11: suporte inferior da trava, no berço atrás da grade */
    { const o = new THREE.Group(); o.add(box(10, .5, 14, st)); o.add(box(.5, 9, 14, st, 5, 4.5, 0)); o.add(tube([[-5,0,-5],[-8,3,-3],[-8,6,0],[-8,3,3],[-5,0,5]], .4, st, 24));
      P("A11", o, [-34,103,0], [-10,-26,0]); }
    /* A4: cabo da bucha com puxador, por baixo da frente */
    { const o = new THREE.Group(); o.add(tube([[0,0,0],[6,-1,2],[14,-2,6],[22,-1,10]], .35, M.black(), 40));
      o.add(wrap(rbox(2, 4, 4, .6, M.black())).translateX(-1)); o.add(cylX(.6, 3, zn, 23.5, -1, 10));
      P("A4", o, [-42,106,-18], [-24,-30,-14]); }
  }});
