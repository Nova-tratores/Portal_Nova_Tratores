/* para-lama traseiro direito: mesma peça do esquerdo (6fb6ac77) espelhada em Z; o modelo abaixo é o do esquerdo
   com as refs trocadas pela lista do direito. Origem no centro do eixo traseiro. */
REG({ id:"034cbc34-2f72-40f6-b9ab-138098dc12c9",
  onde:"Sobre a roda traseira direita (-Z). Origem no centro do eixo traseiro. A casca vermelha tem a forma das fotos: parede interna junto ao posto do operador, tampo abaulado em arco (raio 79 cm) cobrindo todo o pneu 16.9-30 e parede externa com a moldura preta (friso) na borda. Na frente, em cima e do lado de fora, a caixa da lanterna âmbar virada para a frente; atrás, a caixa da lanterna combinada. O suporte apoia, com a sapata (6) e o espaçador de 40 mm (2), em cima da trombeta do eixo, preso pelos parafusos longos M16 x 275 (21) que atravessam a trombeta. É a mesma peça do para-lama esquerdo, espelhada; o direito leva o suporte da placa de registro atrás e não tem pega-mão.",
  cam:[-.9,.55,-1.4],
  fonte:"Forma da casca, molduras pretas e lanterna âmbar dianteira pelas fotos do 6075 com toldo (lado direito). O Manual de Serviço não traz este conjunto (p. 357 só informa que as luzes de posição e as setas traseiras ficam no para-lama traseiro; p. 263 manda remover o para-lama antes de tirar o eixo traseiro). Passos pela ordem do desenho do catálogo; a distribuição dos parafusos e arruelas pelas posições é aproximada.",
  loff:{"21":[0,6,0]},
  steps:[
    {t:"Espaçador e sapata", d:"Sobre a trombeta do eixo: espaçador de 40 mm (2, seta \"TYRE\" para o lado do pneu) e sapata inferior (6).", refs:["2","6"]},
    {t:"Para-lama no eixo", d:"Assente o painel do para-lama direito (3) por cima do pneu. Quatro parafusos M16 x 275 (21) com arruelas grossas (34), arruelas de pressão M16 (31) e porcas M16 (18).", refs:["3","21","34","31","18"]},
    {t:"Parafusos M12", d:"Quatro parafusos flangeados M12 x 95 (17) com porcas flangeadas M12 (27).", refs:["17","27"]},
    {t:"Saia interna", d:"Parafusos M8 x 45,5 (32) com arruelas de pressão (20) e arruelas lisas (33) na saia interna do para-lama.", refs:["32","20","33"]},
    {t:"Ligação ao piso", d:"Chapa de ligação ao piso (4) com parafusos M8 x 20 (11) e porcas (10). Almofadas de borracha do piso (26) com parafusos M8 x 35 (8) e arruelas (25); parafusos flangeados M8 x 20 (35) com arruelas (25).", refs:["4","11","10","26","8","25","35"]},
    {t:"Frente e topo", d:"Parafusos M8 x 25 (24) com porcas flangeadas (29) na frente do para-lama. Parafusos franceses M8 x 75 (16) com porcas (29) no alto e pino de borracha (9) no furo de cima.", refs:["24","29","16","9"]},
    {t:"Caixas das lanternas", d:"Borracha de esferas (23) e caixa da lanterna (1): a da frente, onde encaixa a lanterna dianteira (seta âmbar), e a de trás, com a boca virada para trás. Anel de borracha (28) na passagem do fio; parafusos M6 x 10 (7) com arruelas (30).", refs:["23","1","28","7","30"]},
    {t:"Molduras", d:"Moldura frontal (13) e moldura do para-lama direito (12), o friso preto da borda externa, com porcas M6 (22 e 15), arruelas (14) e arruelas (25).", refs:["13","12","22","15","14","25"]},
    {t:"Placa de registro", d:"Suporte da placa de registro (5) na ponta traseira, com parafusos especiais M6 x 14 (19), arruelas (30) e porcas M6 (22).", refs:["5","19","30","22"]}],
  build(P){
    /* ref do esquerdo -> ref do direito (null: peça que só existe no esquerdo) */
    const MAP = {"1":null,"2":"1","3":"2","4":"4","5":"3","6":"6","7":"7","8":"8","9":null,"10":"10","11":"11","12":"12","13":"13","14":"14","15":"15","16":"16","17":"17",
      "18":"18","19":"20","20":"21","21":"22","22":"23","23":"24","24":"25","25":"26","26":"27","27":"28","28":"29","29":"30","30":"31","31":"32","32":"33","33":"34","34":"35","35":null};
    /* espelho em Z embutido na geometria (sem escala negativa): cada malha recebe a transformação espelhada e tem a ordem dos
       vértices dos triângulos invertida, para a face da frente continuar para fora. Com escala -1 no objeto, quando a página junta
       as malhas do trator montado a frente e o verso trocavam e a tinta de dupla face ficava com a luz invertida (tom claro/rosado). */
    const mir = (obj) => { const g = new THREE.Group(), S = new THREE.Matrix4().makeScale(1, 1, -1); obj.updateMatrixWorld(true);
      obj.traverse(m => { if(!m.isMesh) return; const geo = m.geometry.clone(); geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(S, m.matrixWorld));
        if(geo.index){ const ix = geo.index.array; for(let i=0;i<ix.length;i+=3){ const t = ix[i+1]; ix[i+1] = ix[i+2]; ix[i+2] = t; } geo.index.needsUpdate = true; }
        else Object.values(geo.attributes).forEach(at => { const n = at.itemSize, arr = at.array; for(let i=0;i<at.count;i+=3) for(let k=0;k<n;k++){ const t = arr[(i+1)*n+k]; arr[(i+1)*n+k] = arr[(i+2)*n+k]; arr[(i+2)*n+k] = t; } at.needsUpdate = true; });
        g.add(new THREE.Mesh(geo, m.material)); });
      return g; };
    const PE5x = (r, obj, base, off) => P(r, mir(obj), [base[0], base[1], -base[2]], [off[0], off[1], -off[2]]);
    const PE5 = (obj, base, off) => PE5x("5", obj, base, off);
    const Q = (ref, obj, base, off) => { const r = MAP[ref]; if(!r) return new THREE.Group();
      return P(r, mir(obj), [base[0], base[1], -base[2]], [off[0], off[1], -off[2]]); };
    const zinc = M.zinc(), rub = M.rubber(), red = M.paint();
    const R = 79, W = 47, A0 = 20, A1 = 160, D = Math.PI/180;
    /* apoio: o espaçador assenta no topo da trombeta (11 cm acima do eixo), do lado de dentro da roda (z -14 a 4 aqui) */
    const YB = 11, ZC = 5;
    const pol = (a, r, z) => [r*Math.cos(a*D), r*Math.sin(a*D), z];
    const rad = a => V(Math.cos(a*D), Math.sin(a*D), 0);
    const onR = (o, a) => { o.rotation.z = (a-90)*D; return o; };
    /* casca varrida: perfil [[dr, z], ...] (dr = quanto sai do raio R) girado no arco a0..a1 */
    const sweep = (prof, a0, a1, m, n) => { n = n || Math.max(2, Math.round((a1-a0)/2)); const pos = [], idx = [], k = prof.length;
      for(let i=0;i<=n;i++){ const a = (a0 + (a1-a0)*i/n)*D, c = Math.cos(a), s = Math.sin(a);
        prof.forEach(([dr,z])=>pos.push((R+dr)*c, (R+dr)*s, z)); }
      for(let i=0;i<n;i++) for(let j=0;j<k-1;j++){ const p = i*k+j, q = p+k; idx.push(p, q, p+1, p+1, q, q+1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return mesh(geo, m); };
    /* perfil da casca (fotos e desenho): parede interna de 10 cm, tampo abaulado e parede externa de 14 cm com a moldura preta */
    const PROF = [[-10,0],[-2.6,0],[-.9,.4],[0,1.6],[.6,5],[1.1,13],[1.3,23.5],[1.1,34],[.6,42],[0,45.4],[-.9,46.6],[-2.6,W],[-14,W]];
    const LINER = PROF.map(([d,z])=>[d-.5, Math.min(W-.5, Math.max(.5, z))]);
    /* altura do tampo (dr) num z qualquer */
    const top = z => { for(let i=3;i<PROF.length-4;i++){ const [d0,z0] = PROF[i], [d1,z1] = PROF[i+1]; if(z>=z0 && z<=z1) return d0 + (d1-d0)*(z-z0)/(z1-z0); } return 0; };
    /* 5: painel do para-lama com suporte interno */
    { const o = new THREE.Group();
      o.add(sweep(PROF, A0, A1, red, 70));
      o.add(sweep(LINER, A0+.3, A1-.3, M.color(0x1f2123,.1,.8), 70));
      /* dois vincos transversais no tampo */
      [72,108].forEach(a=>o.add(sweep(PROF.slice(3,10).map(([d,z])=>[d+.08,z]), a-.6, a+.6, red, 1)));
      /* bordas de chapa nas pontas */
      [A0, A1].forEach(a=>o.add(sweep(PROF.map(([d,z])=>[d-.25,z]), a-.05, a+.05, red, 1)));
      /* flange da ponta dianteira */
      const ff = box(.4, 8, W, red, 0, -4, W/2); ff.position.set(...pol(A1, R-4, W/2)); ff.rotation.z = (A1-90)*D; o.add(ff);
      /* saias internas e base do suporte */
      const skirt = () => { const s = new THREE.Shape(); s.moveTo(-22, YB+5); s.lineTo(22, YB+5);
        const y22 = Math.sqrt(R*R-22*22); s.lineTo(22, y22-1); s.absarc(0,0,R-1, Math.atan2(y22-1,22), Math.atan2(y22-1,-22), false); s.closePath();
        s.holes.push(rrect(24, 18, 3, 0, 46)); return s; };
      /* saia externa (parede interna do para-lama, sob a casca) e saia curta do lado do trator */
      { const sk = mesh(extZ(skirt(), .5), M.color(0x2b2e31,.4,.6)); sk.position.z = 1.6; o.add(sk); }
      { const sk = mesh(extZ(rrect(44, 22, 2, 0, YB+16), .5), M.color(0x2b2e31,.4,.6)); sk.position.z = -12.6; o.add(sk); }
      o.add(box(44, .5, 14.7, M.color(0x2b2e31,.4,.6), 0, YB+27, -5.3));
      const base = rrect(44, 18, 1.5, 0, ZC); [[-8.5,ZC+6],[8.5,ZC+6],[-8.5,ZC-6],[8.5,ZC-6],[-15,ZC+4],[15,ZC+4],[-15,ZC-4],[15,ZC-4]].forEach(([x,y])=>base.holes.push(circle(x,y,x*x<100?.85:.65)));
      const bm = mesh(extY(base, 1, .05), M.cast()); bm.position.y = YB+4.4; o.add(bm);
      [[-17,-ZC],[17,-ZC]].forEach(([x,z])=>{ const b = cylX(2.2, 6, M.cast(), x, YB+7.8, z); o.add(b); });
      Q("5", o, [0,0,0], [0,0,0]); }
    /* 6 sapata e 3 espaçador 40 mm */
    const holes = s => { [[-8.5,ZC+6],[8.5,ZC+6],[-8.5,ZC-6],[8.5,ZC-6]].forEach(([x,y])=>s.holes.push(circle(x,y,.85))); [[-15,ZC+4],[15,ZC+4],[-15,ZC-4],[15,ZC-4]].forEach(([x,y])=>s.holes.push(circle(x,y,.65))); return s; };
    { const s = holes(rrect(40, 18, .5, 0, ZC)); s.holes.push(circle(0,ZC,3));
      Q("6", wrap(mesh(extY(s, .4, .03), M.dark())), [0,YB+4,0], [0,-14,0]); }
    { const s = holes(rrect(40, 18, .5, 0, ZC)); const o = wrap(mesh(extY(s, 4, .1), M.dark()));
      o.add(box(16, .05, 3, M.white(), 0, 4.02, -ZC));
      Q("3", o, [0,YB,0], [0,-24,0]); }
    /* 20 + 33 + 30 + 18 */
    /* M16 x 275 descem pelo suporte e atravessam a trombeta; porcas por baixo dela */
    [[-8.5,-ZC-6],[8.5,-ZC-6],[-8.5,-ZC+6],[8.5,-ZC+6]].forEach(([x,z])=>{
      Q("33", washer(V(0,1,0), 1.67, .84, .635, zinc), [x,YB+5.7,z], [0,40,0]);
      Q("20", bolt(V(0,-1,0), .8, 29.5, zinc, 1.2), [x,YB+6.05,z], [0,62,0]);
      Q("30", torus(1.07,.17, M.dark(), "y"), [x,-YB-.4,z], [0,-30,0]);
      Q("18", nut(V(0,1,0), .8, 1.3, zinc), [x,-YB-1.3,z], [0,-36,0]); });
    /* 17 + 26 */
    [[-15,-ZC-4],[15,-ZC-4],[-15,-ZC+4],[15,-ZC+4]].forEach(([x,z])=>{
      Q("17", wrap(bolt(V(0,-1,0), .6, 5.6, zinc, 1), cylY(1.3, .25, zinc, 0, .12, 0)), [x,YB+5.4,z], [0,34,0]);
      Q("26", wrap(nut(V(0,1,0), .6, 1, zinc), cylY(1.3, .25, zinc, 0, -.5, 0)), [x,YB-.2,z], [0,-26,0]); });
    /* 31 + 19 + 32 na saia interna */
    [[-15,38],[-5,38],[5,38],[15,38],[-15,60],[-5,60],[5,60],[15,60]].forEach(([x,y])=>{
      Q("32", washer(V(0,0,-1), 1.12, .36, .16, zinc), [x,y,1.5], [0,0,-6]);
      Q("19", torus(.55,.12, M.dark(), "z"), [x,y,1.25], [0,0,-9]);
      Q("31", bolt(V(0,0,1), .4, 4.55, zinc, .65), [x,y,1.1], [0,0,-13]); });
    { const p = pol(150, R-2, 0); Q("19", torus(.65,.13, M.dark(), "z"), [p[0],p[1],-.15], [0,0,-9]); Q("9", wrap(nut(V(0,0,-1), .5, .9, zinc), cylZ(1.1,.2,zinc,0,0,.1)), [p[0],p[1],-.7], [0,0,-12]); }
    /* 4: chapa de ligação ao piso + 11 + 10 */
    { const p = pol(A1, R-4, 0); const s = rrect(12, 11, .8, -5, 0); s.holes.push(rrect(1.1, 4, .5, -3, 1)); s.holes.push(rrect(1.1, 4, .5, -8, 1));
      const o = wrap(mesh(extX(s, .4), M.dark()));
      Q("4", o, [p[0]-.8, p[1]-2, 0], [-14,0,0]);
      [3,8].forEach(z=>{ Q("11", bolt(V(1,0,0), .4, 2, zinc, .65), [p[0]-.9, p[1]-1, z], [-22,0,0]);
        Q("10", wrap(nut(V(1,0,0), .4, .7, zinc), cylX(.85,.2,zinc,-.35)), [p[0]+1.4, p[1]-1, z], [10,0,0]); }); }
    /* 25 almofadas + 8 + 24 ; 34 + 24 */
    [8,30].forEach(z=>{ const p = pol(150, R-.4, z);
      const o = onR(wrap(box(6, 1.5, 8, rub, 0, .75, 0)), 150); Q("25", o, p, [-6,-4,0]);
      const q = pol(150, R-.4, z); Q("24", washer(rad(150).negate(), 1.3, .45, .2, zinc), [q[0]-.1*Math.cos(150*D),q[1]-.1*Math.sin(150*D),z], [12,-14,0]);
      Q("8", bolt(rad(150), .4, 3.5, zinc, .65), [q[0]-.3*Math.cos(150*D),q[1]-.3*Math.sin(150*D),z], [16,-18,0]); });
    [140,145,155].forEach(a=>{ const p = pol(a, R-1.5, -.2);
      Q("24", washer(V(0,0,-1), 1.3, .45, .2, zinc), p, [0,0,-6]);
      Q("34", wrap(bolt(V(0,0,1), .4, 2, zinc, .65), cylZ(.85,.2,zinc,0,0,-.1)), [p[0],p[1],-.45], [0,0,-12]); });
    /* 1: pega-mão + 23 + 28 */
    { const pts = []; for(let i=0;i<=12;i++){ const a = 136+i*1.5, h = (i===0||i===12) ? 0 : Math.min(5, Math.min(i,12-i)*2.5); pts.push(pol(a, R+top(40)+h, 0)); }
      const g = tube(pts, 1.4, M.black(), 60); const c = pol(145, R, 0);
      g.position.set(-c[0], -c[1], 0); const o = wrap(g);
      Q("1", o, [c[0], c[1], 40], [-16, 6, 6]);
      [136,154].forEach(a=>{ const q = pol(a, R+top(40)+.2, 40); Q("23", bolt(rad(a).negate(), .4, 2.5, zinc, .65), q, [-26,10,6]);
        const n = pol(a, R-1.4, 40); Q("28", wrap(nut(rad(a).negate(), .4, .7, zinc)), n, [10,-6,0]); }); }
    /* 16 parafusos franceses + 28 */
    [[100,6],[100,12]].forEach(([a,z])=>{ const o = new THREE.Group();
      o.add(lathe([[0,.45],[.6,.38],[.95,.15],[1,0],[0,0]], zinc, 20)); o.add(box(.8,.8,.8,zinc,0,-.4,0)); o.add(cylY(.4, 7.5, zinc, 0, -3.75, 0));
      onR(o, a); Q("16", o, pol(a, R+top(z)+.05, z), [0,40,0]);
      Q("28", wrap(nut(rad(a), .4, .7, zinc)), pol(a, R-6.5, z), [0,-10,0]); });
    /* 2: caixas das lanternas (fotos e desenho).
       Dianteira: corpo vermelho que sai do tampo, na frente e do lado de fora, com a lente âmbar virada para a frente (-X).
       Traseira: corpo que sai da curva de trás, com a boca virada para trás (+X), onde entra a lanterna combinada. */
    const FL = [-47.5, 66, 30], RL = [74, 46.5, 26];
    const dk = M.color(0x1c1e20,.2,.6);
    { const o = new THREE.Group();
      o.add(rbox(12, 11, 18, 2.4, red));
      const bz = rbox(1.6, 9.2, 16, .7, dk); bz.position.x = -6.1; o.add(bz);
      /* a lente âmbar e o refletor são da própria lanterna (conjunto b29eff1d), que encaixa nesta boca */
      Q("2", o, FL, [-24, 12, 0]); }
    { const o = new THREE.Group();
      const bd = rbox(11, 11.5, 22, 2.4, red); bd.position.x = -8.6; o.add(bd);
      const ring = rrect(22, 11.5, 2.4); ring.holes.push(rrect(18, 8.5, 1.2));
      const rg = mesh(extX(ring, 3.2, .3), red); rg.position.x = -3.6; o.add(rg);
      o.add(box(.3, 8.5, 18, dk, -3.4, 0, 0));
      Q("2", o, RL, [24, 8, 0]); }
    /* 22 borrachas de vedação, 27 anéis do fio, 7 + 29 parafusos, 35 */
    { const gk = rrect(18.2, 11, 1.6); gk.holes.push(rrect(16.4, 9.4, 1.1));
      Q("22", wrap(mesh(extX(gk, .35), rub)), [FL[0]-6.95, FL[1], FL[2]], [-16, 8, 0]);
      const gr = rrect(23, 12.4, 2.8); gr.holes.push(rrect(22, 11.5, 2.4));
      Q("22", wrap(mesh(extX(gr, .35), rub)), [RL[0]-3.9, RL[1], RL[2]], [14, 6, 0]); }
    Q("27", torus(.9, .3, rub, "y"), [FL[0]+3, FL[1]-5.6, FL[2]-5], [0, -8, 0]);
    Q("27", torus(.9, .3, rub, "y"), [RL[0]-7, RL[1]-5.85, RL[2]-6], [0, -8, 0]);
    [-6,6].forEach(dz=>{
      Q("29", washer(V(1,0,0), .75, .33, .15, zinc), [FL[0]-6.95, FL[1]+3.8, FL[2]+dz], [-8, 0, 0]);
      Q("7", bolt(V(1,0,0), .3, 1, zinc, .55), [FL[0]-7.1, FL[1]+3.8, FL[2]+dz], [-13, 0, 0]);
      Q("29", washer(V(0,1,0), .75, .33, .15, zinc), [RL[0]-7, RL[1]-5.9, RL[2]+dz*1.3], [0, -8, 0]);
      Q("7", bolt(V(0,1,0), .3, 1, zinc, .55), [RL[0]-7, RL[1]-6.05, RL[2]+dz*1.3], [0, -13, 0]); });
    Q("35", bolt(V(1,0,0), .3, 1.25, zinc, .55), [FL[0]-7.1, FL[1]-3.8, FL[2]], [-13, 0, 0]);
    Q("35", bolt(V(0,1,0), .3, 1.25, zinc, .55), [RL[0]-11, RL[1]-6.05, RL[2]], [0, -13, 0]);
    Q("29", washer(V(1,0,0), .75, .33, .15, zinc), [FL[0]-6.95, FL[1]-3.8, FL[2]], [-8, 0, 0]);
    /* molduras pretas da borda externa (friso das fotos): 13 na frente, 12 no resto */
    const MOLD = [[-14.6,W],[-14.6,W+1.4],[-13.9,W+1.9],[-2,W+1.9],[-.6,W+1.4],[.2,W+.4],[.35,W-.5]];
    const mm = M.color(0x1b1d1f,.15,.5);
    Q("13", wrap(sweep(MOLD, 112, A1+.5, mm, 26)), [0,0,0], [-10,4,16]);
    Q("12", wrap(sweep(MOLD, A0-.5, 112, mm, 50)), [0,0,0], [10,8,16]);
    [124,136,148,158].forEach((a,i)=>{ const p = pol(a, R-3.5, W-.5);
      Q("21", nut(V(0,0,-1), .3, .5, zinc), p, [-10,4,4]);
      if(i<3) Q("24", washer(V(0,0,-1), 1.3, .45, .2, zinc), pol(a, R-3.5, W-.8+.4), [-10,4,8]); });
    [30,50,75,100].forEach(a=>Q("21", nut(V(0,0,-1), .3, .5, zinc), pol(a, R-3.5, W-.5), [10,8,4]));
    [60,88].forEach(a=>{ Q("14", washer(V(0,0,-1), 1.12, .36, .16, zinc), pol(a, R-3.5, W-.5), [10,8,8]);
      Q("15", nut(V(0,0,-1), .3, .5, zinc), pol(a, R-3.5, W-.9), [10,8,4]); });

    /* só no direito: suporte da placa de registro (5) sob a ponta traseira, com 19, 30 e 22 */
    { const [x0, y0] = [Math.cos(A0*D)*R, Math.sin(A0*D)*R];
      const o = new THREE.Group(); o.add(box(.4, 9, 22, M.dark(), 0, -4.5, 0)); o.add(box(5, .4, 22, M.dark(), -2.5, 0, 0)); o.add(box(.1, 3, 3, M.white(), .25, -5, 0));
      PE5(o, [x0-1, y0-1.5, W/2], [16,-6,0]);
      [-8,8].forEach(dz=>{ PE5x("19", bolt(V(0,-1,0), .3, 1.4, zinc, .55), [x0-3.5, y0-.4, W/2+dz], [16,10,0]);
        PE5x("30", washer(V(0,1,0), .75,.33,.15, zinc), [x0-3.5, y0-1.7, W/2+dz], [16,-8,0]);
        PE5x("22", nut(V(0,1,0), .3, .5, zinc), [x0-3.5, y0-2.1, W/2+dz], [16,-12,0]); }); }
    /* pino de borracha (9) no furo de cima */
    { const a = 95, r = R + top(W-8) + .4, [x0, y0] = [Math.cos(a*D)*r, Math.sin(a*D)*r];
      PE5x("9", wrap(cylY(1.2,.8, rub), cylY(.7,1.6, rub,0,-.8,0)), [x0, y0, W-8], [0,22,0]); }
  }});
