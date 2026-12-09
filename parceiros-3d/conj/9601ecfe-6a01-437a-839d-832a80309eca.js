/* paineis de piso parte 1 */
REG({ id:"9601ecfe-6a01-437a-839d-832a80309eca", onde:"Piso traseiro do posto do operador, sobre a carcaça da transmissão e do eixo traseiro: o painel de piso (5) fica embaixo dos pés e do assento, o painel traseiro (4) sobe dele até a base do assento, as tampas auxiliares (9 com PC/DC à direita, 29 à esquerda) são os consoles dos dois lados do assento, que fecham o vão até os para-lamas e por onde saem as alavancas laterais, e o suporte (3) fica embaixo do assento, atrás do painel.", cam:[-1.0,1.0,1.0],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo; a distribuição dos parafusos, arruelas e bujões pelas posições segue o desenho e é aproximada.",
  steps:[
    {t:"Suportes de baixo", d:"Suporte do assento (13) na carcaça e o conjunto suporte MTG (12) por cima, nos prisioneiros M10 (31) com porcas flangeadas M10 (16).", refs:["13","12","31","16"]},
    {t:"Painel do piso", d:"Painel do piso (5) sobre os suportes, com o conjunto de ligação (1) e parafusos M8 (15) com arruelas (17).", refs:["5","1","15","17"]},
    {t:"Peças do piso", d:"Coifa da alavanca de grupos (11) com os dois laços de cabo (19), borracha do acesso à válvula (20), tampa 4x4 (21), bloqueio do diferencial (22), tampa plástica da TDP (7) e os bujões (18) nos furos livres.", refs:["11","19","20","21","22","7","18"]},
    {t:"Painel traseiro", d:"Painel do piso traseiro (4) atrás do piso com parafusos M8x20 (14) e M8x16 (15) com arruelas (17); conectores direito (2) e esquerdo (6) nas pontas.", refs:["4","14","2","6"]},
    {t:"Caixa e suporte", d:"Suporte da caixa de ferramentas (10) e o suporte da bateria (3) atrás do painel, com parafusos M8x20 (14).", refs:["10","3"]},
    {t:"Tampas auxiliares", d:"Tampa auxiliar com PC/DC (9) do lado direito e tampa auxiliar (29) do lado esquerdo: parafusos PHCR M6 (8), arruelas (23, 25, 26, 27) e porcas M6 (24).", refs:["9","29","8","23","25","26","27","24"]},
    {t:"Acabamento", d:"Chapa de descrição do console PC-DC (28) sobre a tampa (9) e a tampa do interruptor da TDP (30) no furo.", refs:["28","30"]}],
  build(P){
    /* piso (5), painel traseiro (4), conectores e consoles pretos como nas fotos */
    const zn = M.zinc(), red = M.paint(), pblk = M.color(0x1f2123,.35,.45), blk = M.color(0x1f2224,.05,.6), XR = 30, W = 46;
    /* 5: painel do piso, chapa com abas dobradas e recortes */
    { const o = new THREE.Group();
      const s = poly([[-30,-W],[30,-W],[30,W],[-30,W],[-30,20],[-22,14],[-22,-14],[-30,-20]]);
      [[-12,0,3],[0,10,1.6],[10,-22,1.4]].forEach(([x,z,r])=>s.holes.push(circle(x,-z,r)));
      s.holes.push(rrect(9, 3, 1, 14, 6));
      o.add(mesh(extY(s, .4, .1), pblk));
      [1,-1].forEach(sd=>{ o.add(box(60, 8, .4, pblk, 0, -4, sd*W)); });
      o.add(box(.4, 8, 2*W, pblk, -30, -4, 0));
      /* tapete de borracha com frisos sobre o painel */
      { const t = poly([[-28,-W+3],[28,-W+3],[28,W-3],[-28,W-3],[-28,18],[-20,12],[-20,-12],[-28,-18]]); /* recortes do tapete nas peças do piso: coifa (11), borracha (20), tampas (21, 7, 22) e ligação (1) */
        t.holes.push(circle(0, 10, 2.5)); t.holes.push(rrect(10.4, 6.6, .6, 18, -20)); t.holes.push(rrect(14.6, 5, .8, 14, 6)); t.holes.push(rrect(9.8, 12.6, .6, 8, 30)); t.holes.push(rrect(7, 5.4, .6, 23.5, 36));
        const tm = mesh(extY(t, .3), M.color(0x161718,0,.9)); tm.position.y = .4; o.add(tm);
        for(let i=0;i<8;i++) [1,-1].forEach(sd=>o.add(box(1.2, .25, 14, M.color(0x232526,0,.85), -22+i*6.5, .78, sd*33))); }
      P("5", o, [0,0,0], [0,0,0]); }
    /* 13 e 12: suportes de baixo */
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.4,.5);
      const s = rrect(30, 34, 1.5); s.holes.push(circle(0,0,3.5)); const pl = mesh(extY(s, .5), m); o.add(pl);
      [1,-1].forEach(sd=>{ o.add(box(30, 4, .5, m, 0, -2, sd*10)); o.add(box(30, .5, 3, m, 0, -4, sd*11.5)); });
      P("13", o, [6,-14,0], [0,-30,0]); }
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.4,.5);
      const s = poly([[-11,-9],[11,-9],[11,9],[-11,9]]); [[-5,-4],[5,-4],[-5,4],[5,4]].forEach(([x,z])=>s.holes.push(circle(x,z,2)));
      o.add(mesh(extY(s, .4), m)); [1,-1].forEach(sd=>o.add(box(22, 3, .4, m, 0, -1.5, sd*9)));
      P("12", o, [6,-6,0], [0,-20,0]); }
    [[-6,-8],[-6,8],[18,-8],[18,8]].forEach(([x,z])=>{ P("31", cylY(.5, 4.2, zn), [x,-12.2,z], [0,-26,0]); P("16", nut(V(0,1,0), .5, .9, zn), [x,-5.2,z], [0,-14,0]); });
    [[1,0],[11,0]].forEach(([x,z])=>P("16", nut(V(0,1,0), .5, .9, zn), [x,-5.2,z], [0,-14,0]));
    /* 1: ligação do piso */
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.4,.5); o.add(box(5, .4, 4, m, 0, 0, 0)); o.add(box(.4, 5, 4, m, 2.3, 2.5, 0));
      P("1", o, [24,.6,-36], [0,8,0]); }
    [[22,-37],[22,-35]].forEach(([x,z])=>{ P("17", washer(V(0,1,0), 1.4,.45,.25, zn), [x,1.05,z], [0,14,0]); P("15", bolt(V(0,-1,0), .4, 1.6, zn, .7), [x,1.3,z], [0,18,0]); });
    /* 11: coifa da alavanca de grupos + 19, em cima do console direito, onde a alavanca sai */
    const GX = 48.3, GY = 19.05, GZ = -28;
    { const o = new THREE.Group(); o.add(box(10, .4, 9, M.color(0x2b2e31,.4,.5), 0, 0, 0));
      o.add(lathe([[4,0],[3.8,1],[4,1.6],[3.2,2.2],[3.4,2.8],[2.6,3.4],[2.7,4],[1.8,4.6],[1.0,5],[.6,6.2],[0,6.2]], M.rubber()));
      P("11", o, [GX,GY,GZ], [0,20,0]); }
    [[1.3,4.0],[5.0,1.0]].forEach(([y,r],k)=>P("19", place(torus(k? 1.05 : 3.85, .15, M.plastic(), "y"), 0,0,0), [GX, GY+(k?5.0:1.3), GZ], [0,36+k*6,0]));
    /* 20, 21, 22, 7 */
    P("20", wrap(cylY(2.2, .3, M.rubber()), cylY(1.6, .8, M.rubber(), 0, -.4, 0)), [0,.55,-10], [0,10,0]);
    { const o = new THREE.Group(); o.add(box(8, .5, 6, blk)); o.add(box(4, .2, 1.2, M.white(), 0, .3, 0)); P("21", o, [18,.65,20], [0,12,0]); }
    [[15,20],[21,20]].forEach(([x,z])=>{ P("17", washer(V(0,1,0), 1.4,.45,.25, zn), [x,1.15,z], [0,16,0]); P("15", bolt(V(0,-1,0), .4, 1.6, zn, .7), [x,1.4,z], [0,20,0]); });
    { const o = new THREE.Group(), s = new THREE.Shape(); s.absarc(0,0,5,0,Math.PI,false); s.lineTo(-3.8,0); s.absarc(0,0,3.8,Math.PI,0,true); s.closePath();
      const m = mesh(extX(s, 9), blk); m.position.x = -4.5; o.add(m); o.add(box(9, .4, 12, blk, 0, 0, 0));
      P("22", o, [8,.6,-30], [0,12,0]); }
    { const o = new THREE.Group(); o.add(box(14, .5, 4.5, M.rubber())); for(let i=0;i<5;i++) o.add(box(1.2, .3, 3, M.rubber(), -5+i*2.5, .4, 0)); P("7", o, [14,.65,-6], [0,10,0]); }
    /* 18: bujões nos furos livres do piso */
    const HOLES = [];
    for(let i=0;i<6;i++) for(let j=0;j<4;j++) HOLES.push([-24+i*9, -40+j*4.6 + (j>1 ? 66 : 0)]);
    HOLES.push([-12,5],[-12,-5],[-17,0],[-7,0],[2,-22]);
    HOLES.slice(0,29).forEach(([x,z])=>P("18", wrap(cylY(.65, .2, blk, 0, .1, 0), cylY(.45, .8, blk, 0, -.4, 0)), [x,.4,z], [0,5,0]));
    /* 4: painel do piso traseiro: sobe do piso até a base do assento (18 cm), com janela rebaixada; preto como o piso */
    const HR = 18;
    { const o = new THREE.Group();
      const s = poly([[-W,0],[W,0],[W,HR-4],[W-5,HR],[-W+5,HR],[-W,HR-4]]); s.holes.push(rrect(30, 10, 2, 6, 9));
      const f = mesh(extX(s, .4), pblk); o.add(f);
      const rec = mesh(extX(rrect(30, 10, 2), .4), M.color(0x2b2e31,.3,.5)); rec.position.set(4, 9, -6); o.add(rec);
      o.add(box(4, .4, 2*W, pblk, -2, 0, 0)); o.add(box(4, .4, 2*W-10, pblk, 2, HR, 0));
      P("4", o, [XR,0,0], [16,0,0]); }
    [-40,-28,-16,-4,8,20,32,42].forEach(z=>P("14", bolt(V(0,-1,0), .4, 2, zn, .7), [XR-2,.4,z], [16,10,0]));
    [[-20,HR],[0,HR],[20,HR]].forEach(([z,y])=>{ P("17", washer(V(0,1,0), 1.4,.45,.25, zn), [XR+2,y+.65,z], [16,10,0]); P("15", bolt(V(0,-1,0), .4, 1.6, zn, .7), [XR+2,y+.9,z], [16,14,0]); });
    /* 2 e 6: conectores nas pontas */
    [["2",-1],["6",1]].forEach(([r,sd])=>{ const o = new THREE.Group(), m = pblk;
      const s = poly([[-4,0],[4,0],[4,18],[0,22],[-4,18]]); s.holes.push(circle(0,6,.5)); s.holes.push(circle(0,14,.5));
      const pl = mesh(extZ(s, .4), m); pl.position.z = -.2; o.add(pl); o.add(box(.4, 18, 6, m, -4, 9, -sd*3));
      P(r, o, [XR-4, 4, sd*(W+.4)], [0,0,sd*14]);
      [6,14].forEach(y=>{ P("17", washer(V(0,0,sd), 1.4,.45,.25, zn), [XR-4, 4+y, sd*(W+.85)], [0,0,sd*20]); P("15", bolt(V(0,0,-sd), .4, 1.6, zn, .7), [XR-4, 4+y, sd*(W+1.1)], [0,0,sd*24]); }); });
    /* 3: suporte da bateria (caixa com nervuras) e 10 */
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.2,.6);
      o.add(box(16, 22, 30, m, 8, 0, 0)); o.add(box(17, 1.2, 31, m, 8, 11, 0));
      for(let i=0;i<6;i++) o.add(box(1, 18, .6, m, 16.3, -1, -12+i*4.8));
      [[-6,-9],[-6,9],[6,-9],[6,9]].forEach(([y,z])=>o.add(cylX(1.6, .6, m, .3, y, z)));
      P("3", o, [XR+.4, 10.2, 8], [26,4,0]); }
    [[-6,-9],[-6,9],[6,-9],[6,9]].forEach(([y,z])=>P("14", bolt(V(1,0,0), .4, 2, zn, .7), [XR+16.8, 10.2+y, 8+z], [48,4,0]));
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.4,.5); o.add(box(8, .4, 10, m)); o.add(box(.4, 4, 10, m, -4, -2, 0));
      P("10", o, [XR+4.6, 6.6, 8], [20,-8,0]); }
    [-3,3].forEach(z=>P("14", bolt(V(0,-1,0), .4, 2, zn, .7), [XR+6, 7.1, 8+z], [20,-2,0]));
    /* 9: tampa auxiliar com PC-DC (direita) e 29 (esquerda): os consoles laterais do posto. Cada um vai da frente do assento até o ROPS,
       entre o assento e a parede interna do para-lama, do piso até 19 cm de altura (a altura da base do assento), e fecha por dentro
       a frente e o lado de dentro do pneu traseiro. Uma aba fina (forro) sobe junto do pneu até encontrar a parede do para-lama.
       As alavancas laterais saem por cima: no direito, câmbio, grupos, quadrante PC/DC e as duas da válvula auxiliar;
       no esquerdo, tração, TDP, TDP deslizante e o freio de mão por cima. */
    const AX = 76, AY = -42, RF = 71; /* centro do eixo traseiro neste referencial e raio até a parede do para-lama */
    const consola = (sd) => { const o = new THREE.Group();
      const s = poly([[13,0],[21,19],[89,19],[90.5,17.5],[90.5,0]]);
      const m = mesh(extZ(s, 22, .6), blk); m.position.z = sd > 0 ? 25 : -47; o.add(m);
      /* forro junto do pneu, do tampo do console até a parede do para-lama */
      const pts = [[40.4,19]]; for(let x=42; x<=90.5; x+=3) pts.push([x, AY + Math.sqrt(RF*RF - (x-AX)*(x-AX))]); pts.push([90.5, AY + Math.sqrt(RF*RF - (90.5-AX)*(90.5-AX))]); pts.push([90.5,19]);
      const fr = mesh(extZ(poly(pts), .5), blk); fr.position.z = sd > 0 ? 46.3 : -46.8; o.add(fr);
      return o; };
    const ring = (o, x, z, r) => { o.add(place(torus(r, .45, M.rubber(), "y"), x, 19.15, z)); o.add(cylY(r*.8, .3, M.color(0x111213,0,.9), x, 19.1, z)); };
    { const o = consola(-1);
      ring(o, 82.4, -41.1, 1.8); ring(o, 82.5, -44, 1.8); /* alavancas da válvula auxiliar */
      P("9", o, [0, 0, 0], [0, 40, -16]); }
    { const o = consola(1);
      ring(o, 34.6, 29.6, 2.2);                    /* alavanca da tração */
      ring(o, 66.6, 33.5, 2.4);                    /* alavanca de velocidades da TDP */
      P("29", o, [0, 0, 0], [0, 40, 16]); }
    /* 28: chapa de descrição PC-DC em cima do console direito, com o rasgo por onde passam as duas alavancas do quadrante */
    { const o = new THREE.Group(), s = rrect(16, 8, .8); s.holes.push(rrect(11, 4.6, 1.6, 0, 0));
      o.add(mesh(extY(s, .25), M.color(0x8a9196,.6,.4))); o.add(box(11, .1, 4.6, M.color(0x111213,0,.9), 0, -.2, 0));
      o.add(box(2.6, .05, 1.2, M.white(), -6.5, .27, 2.6)); o.add(box(2.6, .05, 1.2, M.white(), 6.5, .27, 2.6));
      P("28", o, [59.9, 19.1, -37.1], [0, 66, -16]); }
    P("30", wrap(cylY(1.5, .3, M.rubber()), cylY(1.1, 1.0, M.rubber(), 0, -.5, 0)), [26, 19.4, -40], [0, 50, -16]);
    /* fixação das tampas: 8 + 23 (4 por tampa) nos cantos do tampo; 27/26/24 por baixo de dois na direita; 25 em quatro na esquerda */
    [-1, 1].forEach(sd=>[[26,29],[26,43],[86,29],[86,43]].forEach(([x,az],k)=>{
      const z = sd*az;
      P("23", washer(V(0,1,0), .75,.33,.15, zn), [x, 19.1, z], [0,48,sd*16]);
      if(sd>0) P("25", torus(.45,.12, M.dark(), "y"), [x, 19.3, z], [0,51,sd*16]);
      P("8", bolt(V(0,-1,0), .3, 1.6, zn, .55), [x, 19.45, z], [0,54,sd*16]);
      if(sd<0 && k<2){ P("27", washer(V(0,-1,0), 1.1,.36,.16, zn), [x,18.3,z], [0,-6,-10]); P("26", torus(.45,.12, M.dark(), "y"), [x,18.05,z], [0,-9,-10]); P("24", nut(V(0,1,0), .3, .5, zn), [x,17.65,z], [0,-12,-10]); } }));
    /* 14 restantes nas tampas e na ligação */
    [[XR-36,-34],[XR-36,34],[XR+12,-34],[XR+12,34]].forEach(([x,z])=>P("14", bolt(V(0,-1,0), .4, 2, zn, .7), [x,.4,z+ (z>0?-5:5)], [0,18,0]));
    P("14", bolt(V(-1,0,0), .4, 2, zn, .7), [24.6,3,-36], [-6,8,0]);
  }});
