/* Cubo da roda e redução final — 6075 P1 (6075CR06), eixo dianteiro 4WD do tipo Carraro */
REG({ id:"69c10444-e37d-4b99-8f9e-2e495f762323", modelo:"P1",
  onde:"Na ponta do eixo dianteiro 4WD, por fora da manga: o cubo onde a roda é parafusada e, dentro dele, a redução planetária. Os dois lados com a quantidade do catálogo: o esquerdo e o direito espelhado na bitola do eixo (146 cm entre as faces dos cubos).",
  cam:[.7,.55,1.2],
  fonte:"Desenho 6075CR06 do catálogo P1 (eixo do tipo Carraro). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro: redução epicíclica (porta-planetárias, arruelas, agulhas, engrenagens, anel O, parafusos e bujão), p. 488-490; grupo do cubo (anel de trava, suporte da roda com anel epicicloidal, buchas de centralização, parafusos, rolamentos 'Set Right' sem pré-carga, vedação sem lubrificar), p. 492-501; óleo da redução, p. 475. Os torques desse capítulo ficam na tabela C.7, que não veio no texto do manual: nenhum torque aqui. Os dois lados montados (direito espelhado no centro do trator). As agulhas (14, vendidas por dezenas, 32 no catálogo) aparecem como uma carreira de 16 agulhas em cada planetária: representativo. Medidas estimadas (vedação 150x180 citada na p. 441).",
  steps:[
    {t:"Cubo", d:"Capas dos rolamentos (3) e vedação cassete (2) no cubo (1), sem lubrificar a vedação; prisioneiros (4) no flange (p. 498-499).", refs:["3","2","1","4"]},
    {t:"Cubo na manga", d:"Cone do rolamento de dentro na manga, cubo no lugar e cone do rolamento de fora (3). Rolamentos 'Set Right': sem ajuste de pré-carga (p. 498-499).", refs:["3","1"]},
    {t:"Suporte da coroa", d:"Buchas centralizadoras (8) no porta coroa (7); porta coroa dentro da coroa (10) travado pelo anel (6) (p. 499-500).", refs:["8","7","10","6"]},
    {t:"Parafusos", d:"Monte o conjunto no cubo usando duas buchas como guia e aperte os parafusos M10x45 (9) (p. 500-501). Anel O (5) no cubo.", refs:["9","5"]},
    {t:"Planetárias", d:"No porta-planetárias (11): arruelas de encosto (15), engrenagens Z17 (16) com as agulhas (14) bem engraxadas, arruelas (13) e anéis O (12) (p. 489).", refs:["11","15","16","14","13","12"]},
    {t:"Fechar", d:"Porta-planetárias no cubo com os parafusos M8x20 (17); óleo pelo furo e bujão M24x1,5 (18) (p. 490 e 475).", refs:["17","18"]}],
  build(P0){
    /* outro lado: copia a peça no lado oposto do plano ax = c, com geometria espelhada de verdade (nunca escala negativa: normais e ordem dos
       triângulos corrigidas). Com rot, inverte também esse eixo (= giro de 180°, mantém letreiros legíveis). O explodido da cópia vai para o lado oposto.
       Devolve o grupo do lado original. */
    const both = (P, ax, c, rot) => { const K = {x:0, y:1, z:2}, k = K[ax], r = rot ? K[rot] : -1, sc = [0,1,2].map(i => i===k || i===r ? -1 : 1);
      const R = new THREE.Matrix4().makeScale(...sc), inv = sc[0]*sc[1]*sc[2] < 0;
      const flip = obj => { obj.updateMatrixWorld(true); const o = new THREE.Group();
        obj.traverse(m => { if(!m.isMesh) return; const g = m.geometry.clone().applyMatrix4(m.matrixWorld).applyMatrix4(R);
          if(inv && g.index){ const a = g.index.array; for(let i=0;i<a.length;i+=3){ const t = a[i+1]; a[i+1] = a[i+2]; a[i+2] = t; } }
          else if(inv) Object.values(g.attributes).forEach(at => { const s = at.itemSize, a = at.array; for(let i=0;i+2<at.count;i+=3) for(let j=0;j<s;j++){ const t = a[(i+1)*s+j]; a[(i+1)*s+j] = a[(i+2)*s+j]; a[(i+2)*s+j] = t; } });
          o.add(new THREE.Mesh(g, m.material)); }); return o; };
      return (ref, obj, base, off, abs) => { const fo = flip(obj), b = base.slice(), f = off.slice(); b[k] = 2*c - b[k]; f[k] = abs ? 2*c - f[k] : -f[k];
        if(r >= 0){ b[r] = -b[r]; f[r] = -f[r]; }
        const g = P(ref, obj, base, off, abs); P(ref, fo, b, f, abs); return g; }; };
    const P = both(P0, "z", -73);
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    const taper = (ro, ri, w, n) => { const o = new THREE.Group();
      o.add(latheZ([[ro-1,0],[ro,0],[ro,w],[ro-.7,w]], st())); o.add(latheZ([[ri,0],[ri+1,0],[ri+.6,w],[ri,w]], st()));
      const rm = (ro+ri)/2; for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylZ(.55, w*.75, st(), Math.cos(a)*rm, Math.sin(a)*rm, w/2, .45)); }
      return o; };
    const EX = 1;   /* fator da vista explodida */
    /* 1 cubo da roda */
    { const o = new THREE.Group(), m = M.cast();
      o.add(latheZ([[9.1,0],[10.6,0],[11.4,1.5],[11.4,7.5],[12.3,8],[12.3,18.2],[13.6,18.4],[13.6,19.6],[10,19.6],[10,13],[8.6,12.6],[8.6,9],[7.6,8.6],[7.6,2.4],[9.1,2]], m));
      const fl = new THREE.Shape(); const N = 6;
      for(let i=0;i<=N*16;i++){ const a = i/(N*16)*Math.PI*2, r = 13.6 + 2.6*Math.pow(Math.abs(Math.cos(N*a/2)),5); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? fl.lineTo(x,y) : fl.moveTo(x,y); }
      fl.holes.push(circle(0,0,11.3)); for(let i=0;i<N;i++){ const a = i/N*Math.PI*2; fl.holes.push(circle(Math.cos(a)*14.4, Math.sin(a)*14.4, .95)); }
      const f = mesh(extZ(fl, 2.4, .2), m); f.position.z = 4.6; o.add(f);
      for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; o.add(cylZ(.5, .25, M.dark(), Math.cos(a)*12.9, Math.sin(a)*12.9, 19.7)); }
      P("1", o, [0,0,0], [0,0,0]); }
    /* 2 vedação cassete 150x180 */
    P("2", latheZ([[7.5,0],[9.1,0],[9.1,1.55],[7.7,1.55]], M.rubber()), [0,0,.2], [0,0,-14*EX], true);
    /* 3 rolamentos (de dentro e de fora) */
    P("3", taper(9.1, 6.2, 3, 16), [0,0,2.2], [0,0,-8*EX], true);
    P("3", taper(8.6, 5.6, 2.6, 15), [0,0,9.2], [0,0,26*EX], true);
    /* 4 prisioneiros (6) */
    for(let i=0;i<6;i++){ const a = i/6*Math.PI*2, x = Math.cos(a)*14.4, y = Math.sin(a)*14.4;
      const b = new THREE.Group(); b.add(cylZ(1.6, .8, st(), 0, 0, -.4)); b.add(cylZ(.95, 2.4, st(), 0, 0, 1.2)); b.add(cylZ(.9, 5.4, st(), 0, 0, 5.1));
      P("4", b, [x,y,4.2], [x*1.15,y*1.15,-6*EX], true); }
    /* 7 porta coroa: estriado por dentro, dentes por fora */
    { const o = new THREE.Group(), m = st();
      const s = gearShape(7.6, 8.15, 54); s.holes.push(gearShape(4.2, 4.6, 24)); for(let i=0;i<4;i++){ const a = i/4*Math.PI*2+Math.PI/4; s.holes.push(circle(Math.cos(a)*6.2, Math.sin(a)*6.2, .6)); }
      o.add(mesh(extZ(s, 2.2, .05), m));
      o.add(latheZ([[4.6,2.2],[5.6,2.2],[5.6,3.4],[4.6,3.4]], m));
      P("7", o, [0,0,12.0], [0,0,40*EX], true); }
    /* 8 buchas centralizadoras (4) e 9 parafusos M10x45 (4) */
    for(let i=0;i<4;i++){ const a = i/4*Math.PI*2+Math.PI/4, x = Math.cos(a)*6.2, y = Math.sin(a)*6.2;
      P("8", cylZ(.6, 1.6, st(), 0, 0, .8), [x,y,11.0], [x,y,48*EX], true);
      P("9", bolt(V(0,0,-1), .5, 4.5, zinc, .85), [x,y,14.2], [x*1.2,y*1.2,56*EX], true); }
    /* 10 coroa (dentes internos) */
    { const s = new THREE.Shape(); s.absarc(0,0,9.9,0,Math.PI*2,false); s.holes.push(gearShape(8.2, 8.75, 66));
      P("10", wrap(mesh(extZ(s, 7.4, .08), st())), [0,0,12.2], [0,0,64*EX], true); }
    /* 6 anel de trava de aço */
    P("6", torus(8.9, .15, M.dark(), "z"), [0,0,13.1], [0,0,72*EX], true);
    /* 5 anel O do cubo */
    P("5", torus(11.2, .24, M.rubber(), "z"), [0,0,19.8], [0,0,80*EX], true);
    /* 11 porta-planetárias (tampa da redução com 3 pinos) */
    const PR = 5.6, PZ = 14.2;
    { const o = new THREE.Group(), m = M.cast();
      o.add(latheZ([[0,26.4],[4.5,26.4],[10.6,25.4],[12.4,23.6],[12.6,20],[13.6,20],[13.6,19.8],[9.8,19.8],[9.8,20.8],[3,22],[0,22]].map(([r,z])=>[r,z-19.8]), m));
      const fl = new THREE.Shape(); const N = 8;
      for(let i=0;i<=N*16;i++){ const a = i/(N*16)*Math.PI*2 + Math.PI/8, r = 13.6 + 1.3*Math.pow(Math.abs(Math.cos(N*a/2)),5); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? fl.lineTo(x,y) : fl.moveTo(x,y); }
      fl.holes.push(circle(0,0,9.8)); const f = mesh(extZ(fl, 1.4, .12), m); o.add(f);
      for(let i=0;i<3;i++){ const a = i/3*Math.PI*2; o.add(cylZ(1.3, 8.6, st(), Math.cos(a)*PR, Math.sin(a)*PR, -2.6)); }
      o.add(cylZ(1.8, .5, M.dark(), 7.2, 0, 6.65));
      P("11", o, [0,0,19.8], [0,0,104*EX], true); }
    /* engrenagens Z17 (16), agulhas (14), arruelas de encosto (15) e arruelas (13), anéis O (12) */
    for(let i=0;i<3;i++){ const a = i/3*Math.PI*2, x = Math.cos(a)*PR, y = Math.sin(a)*PR, ex = 88*EX;
      P("16", wrap(mesh(extZ(gearShape(2.3, 2.75, 17, 1.75), 3.8, .04), st())), [x,y,PZ+1.4], [x*1.4,y*1.4,ex], true);
      { const o = new THREE.Group(), n = 16; for(let k=0;k<n;k++){ const b = k/n*Math.PI*2; o.add(cylZ(.2, 3.4, st(), Math.cos(b)*1.52, Math.sin(b)*1.52, 0)); }
        P("14", o, [x,y,PZ+3.3], [x*1.4,y*1.4,ex-8], true); }
      P("15", annZ(2.3, 1.35, .2, M.bronze()), [x,y,PZ+1.1], [x*1.4,y*1.4,ex-14], true);
      P("15", annZ(2.3, 1.35, .2, M.bronze()), [x,y,PZ+5.25], [x*1.4,y*1.4,ex+6], true);
      P("13", annZ(2.2, 1.35, .18, st()), [x,y,PZ+.9], [x*1.4,y*1.4,ex-18], true);
      P("13", annZ(2.2, 1.35, .18, st()), [x,y,PZ+5.42], [x*1.4,y*1.4,ex+9], true);
      P("12", torus(1.25, .16, M.rubber(), "z"), [x,y,19.6], [x*1.4,y*1.4,ex+12], true); }
    /* 17 parafusos M8x20 (2) e 18 bujão M24x1,5 */
    [0,1].forEach(k=>{ const a = Math.PI/8 + k*Math.PI, x = Math.cos(a)*14.4, y = Math.sin(a)*14.4;
      P("17", bolt(V(0,0,-1), .4, 2, zinc, .7), [x,y,21.2], [x,y,118*EX], true); });
    P("18", wrap(hexZ(1.4, .8, zinc).translateZ(.4), cylZ(1.2, 1, zinc, 0, 0, -.5)), [7.2,0,26.5], [7.2,0,124*EX], true);
  }});
