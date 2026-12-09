/* Cubo de Roda — 6075 P1 (6075G22), eixo dianteiro 4WD do tipo Carraro */
REG({ id:"7c16fc6d-0786-4b15-b605-7b72eb806d92", modelo:"P1",
  onde:"Na ponta do eixo dianteiro 4WD, por fora da manga: o cubo onde a roda é parafusada, com a coroa da redução planetária presa no porta roda. Os dois lados com a quantidade do catálogo: o esquerdo e o direito espelhado na bitola do eixo (146 cm entre as faces dos cubos, centro do trator no meio).",
  cam:[-.6,.5,1.2],
  fonte:"Desenho 6075G22 do catálogo P1 (eixo do tipo Carraro). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro, grupo do cubo: anel de vedação no cubo sem lubrificar, capas e cones dos rolamentos 'Set Right' (sem pré-carga nem ajuste de folga), buchas forçadas no porta roda, duas buchas salientes como guia, porta roda com a coroa travados pelo anel de bloqueio e parafusos, p. 492-501. Os torques desse capítulo ficam na tabela C.7, que não veio no texto do manual: nenhum torque aqui. Os dois lados montados (lado direito espelhado no centro do trator), com a quantidade total do catálogo. Medidas estimadas.",
  steps:[
    {t:"Cubo", d:"Capas dos rolamentos (2) prensadas no kit cubo de roda (3); anel de vedação (1) sem lubrificar (p. 498-499). Prisioneiros (4) no flange.", refs:["2","3","1","4"]},
    {t:"Cubo na manga", d:"Cone do rolamento de dentro (2) na manga, cubo no lugar e cone de fora (2). Rolamentos 'Set Right': sem pré-carga nem ajuste de folga (p. 498-499).", refs:["2","3"]},
    {t:"Porta roda", d:"Buchas (8) forçadas no porta roda (7) até o nível da face; deixe duas um pouco salientes para servir de guia (p. 499-500).", refs:["8","7"]},
    {t:"Coroa", d:"Porta roda dentro da engrenagem coroa t60 (10), travado pelo anel de bloqueio (6) (p. 500).", refs:["10","6"]},
    {t:"Fixação", d:"Monte o conjunto no cubo pelas buchas guia, force todas as buchas e aperte os parafusos M10x45 (9) (p. 500-501). Anel O (5) novo antes de fechar com a redução.", refs:["9","5"]}],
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
    /* 3 kit cubo de roda */
    { const o = new THREE.Group(), m = M.cast();
      o.add(latheZ([[9.1,0],[10.8,0],[11.6,1.5],[11.6,6],[12.6,6.6],[12.6,17.6],[13.8,17.8],[13.8,19.2],[10.2,19.2],[10.2,12.8],[8.6,12.4],[8.6,9],[7.6,8.6],[7.6,2.4],[9.1,2]], m));
      const fl = disc(17, 11.6); for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; fl.holes.push(circle(Math.cos(a)*14.9, Math.sin(a)*14.9, .95)); }
      for(let i=0;i<8;i++){ const a = i/8*Math.PI*2 + Math.PI/8; fl.holes.push(circle(Math.cos(a)*13.4, Math.sin(a)*13.4, .55)); }
      const f = mesh(extZ(fl, 2.4, .2), m); f.position.z = 4.4; o.add(f);
      for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; o.add(cylZ(.5, .25, M.dark(), Math.cos(a)*13.1, Math.sin(a)*13.1, 19.3)); }
      o.add(cylZ(.6, .25, M.dark(), 0, 11.2, 19.3));
      P("3", o, [0,0,0], [0,0,0]); }
    /* 1 anel de vedação (cassete) */
    P("1", latheZ([[7.5,0],[9.1,0],[9.1,1.55],[7.7,1.55]], M.rubber()), [0,0,.2], [0,0,-14], true);
    /* 2 rolamentos */
    P("2", taper(9.1, 6.2, 3, 16), [0,0,2.2], [0,0,-8], true);
    P("2", taper(8.6, 5.6, 2.6, 15), [0,0,9.2], [0,0,26], true);
    /* 4 prisioneiros (8) */
    for(let i=0;i<8;i++){ const a = i/8*Math.PI*2, x = Math.cos(a)*14.9, y = Math.sin(a)*14.9;
      const b = new THREE.Group(); b.add(cylZ(1.6, .8, st(), 0, 0, -.4)); b.add(cylZ(.95, 2.4, st(), 0, 0, 1.2)); b.add(cylZ(.9, 5.4, st(), 0, 0, 5.1));
      P("4", b, [x,y,4], [x*1.15,y*1.15,-6], true); }
    /* 7 porta roda: estriado por dentro, dentes por fora, 6 furos */
    { const o = new THREE.Group(), m = st();
      const s = gearShape(7.75, 8.25, 60); s.holes.push(gearShape(4.2, 4.6, 24)); for(let i=0;i<6;i++){ const a = i/6*Math.PI*2; s.holes.push(circle(Math.cos(a)*6.1, Math.sin(a)*6.1, .62)); }
      [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2 + Math.PI/6; s.holes.push(circle(Math.cos(a)*6.9, Math.sin(a)*6.9, .35)); });
      o.add(mesh(extZ(s, 2.2, .05), m));
      o.add(latheZ([[4.6,2.2],[5.4,2.2],[5.4,3.2],[4.6,3.2]], m));
      P("7", o, [0,0,12.0], [0,0,40], true); }
    /* 8 buchas (6) e 9 parafusos M10x45 (6) */
    for(let i=0;i<6;i++){ const a = i/6*Math.PI*2, x = Math.cos(a)*6.1, y = Math.sin(a)*6.1;
      P("8", wrap(annZ(.62, .5, 1.6, st(), 0, 0, 0)), [x,y,11.0], [x,y,48], true);
      P("9", bolt(V(0,0,-1), .5, 4.5, zinc, .85), [x,y,14.2], [x*1.2,y*1.2,56], true); }
    /* 10 engrenagem coroa t60 (dentes internos) */
    { const s = new THREE.Shape(); s.absarc(0,0,10,0,Math.PI*2,false); s.holes.push(gearShape(8.25, 8.8, 60));
      const o = new THREE.Group(); o.add(mesh(extZ(s, 7, .08), st()));
      P("10", o, [0,0,12.2], [0,0,64], true); }
    /* 6 anel de bloqueio e 5 anel O */
    { const sh = new THREE.Shape(); sh.absarc(0,0,9.1,.15,Math.PI*2-.15,false); sh.absarc(0,0,8.8,Math.PI*2-.15,.15,true);
      P("6", wrap(mesh(extZ(sh, .3), M.dark())), [0,0,13.0], [0,0,72], true); }
    P("5", torus(11.4, .24, M.rubber(), "z"), [0,0,19.4], [0,0,80], true);
  }});
