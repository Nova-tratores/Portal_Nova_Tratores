/* Conjunto Para-lamas Direito — 6075 P1 (6075G79) */
REG({ id:"9027e5dc-6a16-4296-917e-daf813368d0e", modelo:"P1",
  onde:"Sobre a roda traseira direita: preso na carcaça do eixo traseiro por baixo e ligado à estrutura de proteção (ROPS) atrás; caixa das luzes na frente e caixa com tampa presa no suporte do painel interno (lado do operador).",
  cam:[-.7,.55,-1.2],
  fonte:"Desenho 6075G79 do catálogo P1. A figura não tem peças cadastradas no Portal: o conjunto inteiro (para-lamas, extensões, caixa das luzes e borracha, bases, suporte, caixa com tampa, parafusos) aparece sob a ref única 1. É o espelho do para-lamas esquerdo (6075G78): o modelo é o mesmo corpo do esquerdo espelhado em z (gen-p1/gen-fender-p1.js), todas as partes na ref única 1: o modelo é o mesmo corpo do esquerdo espelhado em z (gen-p1/gen-fender-p1.js), todas as partes na ref única 1, com a caixa (nº 9 do desenho) no suporte (nº 10). O manual não traz montagem nem torques do para-lamas (p. 263 só manda remover antes do eixo traseiro; p. 357: luzes de posição e seta no para-lamas). Passos na ordem do desenho. Fotos de referência: Revista Cultivar (teste do 6075).",
  steps:[
    {t:"Bases no eixo", d:"Coloque as placas de base (nº 6 e 7 do desenho) sobre a carcaça do eixo traseiro direito.", refs:["1"]},
    {t:"Para-lamas", d:"Apoie o para-lamas direito (nº 1) e passe os parafusos longos (nº 22) com arruelas e porcas por baixo (nº 18 a 21). O manual não traz torque.", refs:["1"]},
    {t:"Extensões", d:"Prenda a extensão traseira (nº 2) e a frontal (nº 3) na borda externa com parafusos pequenos (nº 32) e porcas (nº 17).", refs:["1"]},
    {t:"Suporte e caixa", d:"Fixe o suporte (nº 10) na lateral e, nele, a caixa com tampa (nº 9) com os parafusos (nº 12 a 14).", refs:["1"]},
    {t:"Caixa das luzes", d:"Borracha (nº 5), caixa das luzes (nº 4) e parafusos (nº 24, 26, 27). Ligue o conector e teste posição e seta.", refs:["1"]}],
  build(P){
    /* espelho em z embutido na geometria (sem escala negativa) e ordem dos triângulos invertida, para a face da frente continuar para fora */
    const mir = (obj) => { const g = new THREE.Group(), S = new THREE.Matrix4().makeScale(1, 1, -1); obj.updateMatrixWorld(true);
      obj.traverse(m => { if(!m.isMesh) return; const geo = m.geometry.clone(); geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(S, m.matrixWorld));
        if(geo.index){ const ix = geo.index.array; for(let i=0;i<ix.length;i+=3){ const t = ix[i+1]; ix[i+1] = ix[i+2]; ix[i+2] = t; } geo.index.needsUpdate = true; }
        else Object.values(geo.attributes).forEach(at => { const n = at.itemSize, arr = at.array; for(let i=0;i<at.count;i+=3) for(let k=0;k<n;k++){ const t = arr[(i+1)*n+k]; arr[(i+1)*n+k] = arr[(i+2)*n+k]; arr[(i+2)*n+k] = t; } at.needsUpdate = true; });
        geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, m.material)); });
      return g; };
    const Q = (ref, obj, base, off) => P("1", mir(obj), [base[0], base[1], -base[2]], [off[0], off[1], -off[2]]);
    /* referencial: origem no centro do eixo traseiro, z = 0 na parede de dentro do para-lama (lado do operador), z = W na borda de fora */
    const zn = M.zinc(), rub = M.rubber(), red = M.paint(), dk = M.color(0x26292b,.4,.55), mm = M.color(0x1b1d1f,.15,.5);
    const R = 83, W = 52, A0 = 8, A1 = 163, D = Math.PI/180;
    const YB = 13;                                   /* topo da trombeta do eixo (y 91 no trator) */
    const pol = (a, r, z) => [r*Math.cos(a*D), r*Math.sin(a*D), z];
    const rad = a => V(Math.cos(a*D), Math.sin(a*D), 0);
    const onR = (o, a) => { o.rotation.z = (a-90)*D; return o; };
    /* casca varrida: perfil [[dr, z], ...] (dr = quanto sai do raio R) girado no arco a0..a1 */
    const sweep = (prof, a0, a1, m, n) => { n = n || Math.max(2, Math.round((a1-a0)/2)); const pos = [], idx = [], k = prof.length;
      for(let i=0;i<=n;i++){ const a = (a0 + (a1-a0)*i/n)*D, c = Math.cos(a), s = Math.sin(a);
        prof.forEach(([dr,z])=>pos.push((R+dr)*c, (R+dr)*s, z)); }
      for(let i=0;i<n;i++) for(let j=0;j<k-1;j++){ const p = i*k+j, q = p+k; idx.push(p, q, p+1, p+1, q, q+1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return mesh(geo, m); };
    /* perfil da casca (fotos): dobra de dentro curta, tampo abaulado e parede de fora de 14 cm com o friso preto */
    const PROF = [[-9,0],[-2.6,0],[-.9,.4],[0,1.6],[.6,5],[1.2,14],[1.45,26],[1.2,38],[.6,47],[0,50.4],[-.9,51.6],[-2.6,W],[-14,W]];
    const LINER = PROF.map(([d,z])=>[d-.5, Math.min(W-.5, Math.max(.5, z))]);
    const top = z => { for(let i=3;i<PROF.length-4;i++){ const [d0,z0] = PROF[i], [d1,z1] = PROF[i+1]; if(z>=z0 && z<=z1) return d0 + (d1-d0)*(z-z0)/(z1-z0); } return 0; };
    /* A1: conjunto do para-lamas = casca vermelha, forro escuro por dentro, vincos, bolsa da lanterna traseira e estrutura de apoio */
    const RL = [76, 46.5, 26];
    { const o = new THREE.Group();
      o.add(sweep(PROF, A0, A1, red, 72));
      o.add(sweep(LINER, A0+.3, A1-.3, M.color(0x1f2123,.1,.8), 72));
      [74,106].forEach(a=>o.add(sweep(PROF.slice(3,10).map(([d,z])=>[d+.08,z]), a-.6, a+.6, red, 1)));
      [A0, A1].forEach(a=>o.add(sweep(PROF.map(([d,z])=>[d-.25,z]), a-.05, a+.05, red, 1)));
      /* bolsa da lanterna combinada na curva de trás, boca virada para trás */
      const bd = rbox(11, 11.5, 22, 2.4, red); bd.position.set(RL[0]-8.6, RL[1], RL[2]); o.add(bd);
      const ring = rrect(22, 11.5, 2.4); ring.holes.push(rrect(18.4, 8.6, 1.2));
      const rg = mesh(extX(ring, 3.2, .3), red); rg.position.set(RL[0]-3.6, RL[1], RL[2]); o.add(rg);
      o.add(box(.3, 8.6, 18.4, mm, RL[0]-3.4, RL[1], RL[2]));
      /* estrutura: duas colunas da base até o arco, por dentro da parede (lado do operador), e travessa */
      [-24, 24].forEach(x=>{ const y1 = Math.sqrt((R-2)*(R-2)-x*x); o.add(box(3, y1-YB-4, 3, dk, x, (y1+YB+4)/2, -3)); });
      o.add(box(51, 3, 3, dk, 0, YB+5.5, -3));
      Q("A1", o, [0,0,0], [0,30,0]); }
    /* A3: painel do para-lamas = parede de dentro, vermelha, do piso até o arco (esconde o pneu de quem está no posto) */
    { const s = new THREE.Shape(), yf = 33, a0 = Math.asin((yf)/(R-1))/D; s.moveTo((R-1)*Math.cos(a0*D), yf);
      for(let i=0;i<=40;i++){ const a = (a0 + (180-2*a0)*i/40)*D; s.lineTo((R-1)*Math.cos(a), (R-1)*Math.sin(a)); }
      s.closePath();
      const m = mesh(extZ(s, .5), red); m.position.z = -.5; Q("A3", wrap(m), [0,0,0], [0,10,-28]); }
    /* A5 (traseira) e A7 (frontal): extensões pretas da borda de fora = friso */
    const MOLD = [[-14.6,W],[-14.6,W+1.4],[-13.9,W+1.9],[-2,W+1.9],[-.6,W+1.4],[.2,W+.4],[.35,W-.5]];
    Q("A7", wrap(sweep(MOLD, 112, A1+.5, mm, 26)), [0,0,0], [-10,4,16]);
    Q("A5", wrap(sweep(MOLD, A0-.5, 112, mm, 50)), [0,0,0], [10,8,16]);
    [20,48,76,100,124,140,156].forEach(a=>{ const p = pol(a, R-3.5, W-.5);
      Q("A6", bolt(V(0,0,-1), .3, 1, zn, .55), [p[0],p[1],W+2], [0,0,30]);
      Q("A33", washer(V(0,0,1), .75, .33, .15, zn), [p[0],p[1],W+1.9], [0,0,26]);
      Q("A18", nut(V(0,0,1), .3, .5, zn), p, [0,0,-8]); });
    /* caixa da luz de posição/seta na frente, em cima e do lado de fora: console vermelho (A25), caixa preta (A27) e borracha (A23) */
    const FL = pol(125.5, R+2.5, 38);
    { const o = new THREE.Group(); o.add(rbox(12, 11, 18, 2.4, red)); Q("A25", o, FL, [-24,16,0]); }
    { const o = new THREE.Group(); const s = rrect(16.6, 9.8, 1.4); s.holes.push(rrect(13, 6.6, 1));
      o.add(mesh(extX(s, 1.8, .3), mm));
      Q("A27", o, [FL[0]-7.6, FL[1], FL[2]], [-30,10,0]); }
    { const s = rrect(18.2, 11, 1.6); s.holes.push(rrect(16.4, 9.4, 1.1)); Q("A23", wrap(mesh(extX(s, .35), rub)), [FL[0]-6.3, FL[1], FL[2]], [-18,8,0]); }
    [[-6],[6]].forEach(([dz])=>Q("A29", bolt(V(0,-1,0), .3, 1.2, zn, .55), [FL[0], FL[1]+5.6, FL[2]+dz], [-14,30,0]));
    /* A31 pega-mão, no alto da frente do lado de dentro, com A35 */
    { const pts = []; for(let i=0;i<=12;i++){ const a = 134+i*1.5, h = (i===0||i===12) ? 0 : Math.min(5, Math.min(i,12-i)*2.5); pts.push(pol(a, R+top(9)+h, 0)); }
      const g = tube(pts, 1.4, M.black(), 60); const c = pol(143, R, 0); g.position.set(-c[0], -c[1], 0);
      Q("A31", wrap(g), [c[0], c[1], 9], [-16,6,-6]);
      [134,152].forEach(a=>Q("A35", bolt(rad(a).negate(), .4, 1.6, zn, .75), pol(a, R+top(9)+.2, 9), [-26,10,-6])); }
    /* A4 parafusos franceses no tampo + A2 arruelas + A14 porcas */
    [[96,10],[96,18]].forEach(([a,z])=>{ const o = new THREE.Group();
      o.add(lathe([[0,.45],[.6,.38],[.95,.15],[1,0],[0,0]], zn, 20)); o.add(box(.8,.8,.8,zn,0,-.4,0)); o.add(cylY(.4, 7.5, zn, 0, -3.75, 0));
      onR(o, a); Q("A4", o, pol(a, R+top(z)+.05, z), [0,40,0]);
      Q("A2", washer(rad(a), .95, .43, .3, zn), pol(a, R-1.2, z), [0,-14,0]);
      Q("A14", wrap(nut(rad(a), .4, .8, zn)), pol(a, R-6.5, z), [0,-18,0]); });
    /* A13 suporte de ligação com a ROPS: chapa entre a coluna da estrutura e a parede de dentro, com parafusos */
    { const s = rrect(12, 24, 1.5); [[-3,8],[3,8],[-3,-8],[3,-8]].forEach(([a,b])=>s.holes.push(circle(a,b,.5)));
      const m = mesh(extZ(s,.6), dk); m.position.z = -.6; Q("A13", wrap(m), [10,52,-4.5], [20,0,-16]); }
    [[7,60],[13,60]].forEach(([x,y])=>{ Q("A8", bolt(V(0,0,1), .4, 2.5, zn, .75), [x,y,-5.6], [20,0,-26]); Q("A10", washer(V(0,0,1), 1.1, .36, .16, zn), [x,y,-5.3], [20,0,-22]); });
    [[7,44],[13,44]].forEach(([x,y])=>{ Q("A9", bolt(V(0,0,1), .4, 2, zn, .75), [x,y,-5.6], [20,0,-26]); Q("A19", torus(.6,.12,zn,"z"), [x,y,-5.3], [20,0,-22]); });
    Q("A15", bolt(V(0,0,1), .4, 4.5, zn, .75), [10,52,-5.6], [24,0,-26]);
    Q("A12", washer(V(0,0,1), 1.2, .45, .2, zn), [10,52,-5.3], [24,0,-22]);
    Q("A11", bolt(V(0,-1,0), .4, 7, zn, .75), [24,YB+7.4,-3], [0,24,0]);
    Q("A30", bolt(V(0,-1,0), .4, 3.5, zn, .75), [-24,YB+7.4,-3], [0,24,0]);
    /* bases sobre a trombeta: borracha (A17) e base (A24) */
    { const s = rrect(28, 16, 1.5); [[-11,-5],[11,-5],[-11,5],[11,5],[0,0],[-5,0],[5,0]].forEach(([a,b])=>s.holes.push(circle(a,b,.9)));
      Q("A17", wrap(mesh(extY(s, 1.2), rub)), [0,YB,-3], [0,-14,0]);
      Q("A24", wrap(mesh(extY(s, .8, .1), dk)), [0,YB+1.2,-3], [0,-26,0]); }
    [[-11,2],[11,2],[-11,-8],[11,-8]].forEach(([x,z])=>{
      Q("A21", bolt(V(0,-1,0), .8, 16, zn, 1.4), [x,YB+2.6,z], [0,40,0]);
      Q("A20", washer(V(0,1,0), 1.66, .83, .6, zn), [x,YB+2.1,z], [0,32,0]);
      Q("A26", torus(1.05,.2,zn), [x,YB-12.6,z], [0,-34,0]);
      Q("A32", nut(V(0,1,0), .8, 1.3, zn), [x,YB-13.6,z], [0,-40,0]); });
    [-5,5].forEach(x=>{
      Q("A34", bolt(V(0,-1,0), .6, 9.5, zn, 1.1), [x,YB+2.6,-3], [0,46,0]);
      Q("A28", cylY(1.3, 3, M.steel(), 0, 0, 0), [x,YB-1.6,-3], [0,-30,0]);
      Q("A16", nut(V(0,1,0), .6, 1.1, zn), [x,YB-3.7,-3], [0,-44,0]); });
    Q("A22", nut(V(0,1,0), .5, .9, zn), [0,YB-3.6,-3], [0,-50,0]);
  }});
