/* Redutor final (suporte planetário da ponta do eixo dianteiro) — 6075 P1 */
REG({ id:"bf5eeeee-f1ff-4cf0-b232-a00c744092f0", modelo:"P1",
  onde:"Na ponta do eixo dianteiro, por fora do cubo da roda: a tampa do redutor planetário que se vê no centro da roda dianteira, com as três engrenagens planetárias por dentro. Os dois lados: o esquerdo e o direito (girado 180° no centro do trator), com a quantidade total do catálogo.",
  cam:[.5,.45,1.4],
  fonte:"Desenho do catálogo P1. A montagem segue a seção \"Engrenagem de redução epicíclica\" do Manual de Serviço Linha 6000, p. 488-490 (capítulo Carraro), que tem as mesmas peças do desenho: arruelas de encosto, rolamentos de agulha, engrenagens planetárias, placa triangular e anéis de pressão. Os torques dessa seção ficam na tabela C.7, que não veio no texto: nenhum torque aqui. O conjunto (1) foi modelado como a tampa com os pinos; as peças 2 a 6 aparecem separadas. Medidas estimadas: engrenagem z23 e tampa do tamanho do centro da roda nas fotos do 6075.",
  numDesenho:{},
  steps:[
    {t:"Suporte na bancada", d:"Coloque o suporte planetário (1) na bancada, pinos para cima (p. 489).", refs:["1"]},
    {t:"Arruelas de encosto", d:"Uma arruela de pressão (6) em cada pino (p. 489).", refs:["6"]},
    {t:"Planetárias", d:"Engrenagens z23 (4) nos pinos, com os rolamentos de agulhas (5) bem engraxados por dentro (p. 489).", refs:["4","5"]},
    {t:"Placa e anéis", d:"Placa triangular (3) sobre os pinos e um anel elástico (2) em cada pino (p. 489).", refs:["3","2"]},
    {t:"No cubo", d:"Monte o redutor no cubo da roda e aperte os parafusos (7) (p. 490).", refs:["7"]},
    {t:"Óleo", d:"Abasteça o redutor com o óleo indicado e coloque o bujão M30x2 (8) (p. 490; troca de óleo do redutor, p. 475).", refs:["8"]}],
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
    const P = both(P0, "z", -94, "x");   /* lado direito: giro de 180° no centro do trator (z da roda esquerda 94), o OIL LEVEL continua legível */
    const cast = M.color(0x3b3f42, .35, .55), st = M.steel(), zinc = M.zinc();
    const RP = 6.6, ang = [90, 210, 330].map(a=>a*Math.PI/180);
    /* 1 suporte planetário (tampa + pinos) */
    { const o = new THREE.Group();
      const fl = new THREE.Shape(), N = 8;
      for(let i=0;i<N;i++){ const a0 = i/N*Math.PI*2; fl.absarc(Math.cos(a0)*15.2, Math.sin(a0)*15.2, 2.0, a0-Math.PI/2, a0+Math.PI/2, false); }
      fl.closePath(); for(let i=0;i<N;i++){ const a0 = i/N*Math.PI*2; fl.holes.push(circle(Math.cos(a0)*15.2, Math.sin(a0)*15.2, .9)); }
      const f = mesh(extZ(fl, 1.4, .2), cast); o.add(f);
      o.add(cylZ(14.2, 1.4, cast, 0, 0, .7));
      o.add(mesh(new THREE.LatheGeometry([[0,6.5],[9,6.5],[11.6,5.6],[12.8,3.8],[13.2,1.4]].map(([r,y])=>new THREE.Vector2(r,y)), 48).rotateX(Math.PI/2), cast));
      /* dentro: base dos pinos */
      ang.forEach(a=>o.add(cylZ(1.45, 6, st, Math.cos(a)*RP, Math.sin(a)*RP, -2.4)));
      o.add(annZ(10.5, 4, 1.2, cast, 0, 0, -1.2));
      /* marcas OIL LEVEL */
      const d = decal(9, 2.2, (x,w,h)=>{ x.fillStyle = "#e8e8e3"; x.font = "bold "+Math.round(h*.7)+"px sans-serif"; x.fillText("OIL LEVEL", 4, h*.78); }, {fallback:0x3b3f42});
      d.position.set(-1, -4.5, 6.52); o.add(d);
      [[4,4],[-5,2],[3,-1]].forEach(([x,y])=>o.add(cylZ(1.6, .3, cast, x, y, 6.6)));
      P("1", o, [0,0,0], [0,0,0]); }
    /* planetárias, agulhas, arruelas */
    ang.forEach(a=>{ const x = Math.cos(a)*RP, y = Math.sin(a)*RP;
      P("6", annZ(2.6, 1.5, .2, st), [x, y, -1.4], [x*.25, y*.25, -6]);
      P("4", wrap(mesh(extZ(gearShape(3.35, 3.85, 23, 2.05), 2.8, .05), st)), [x, y, -4.3], [x*.45, y*.45, -12]);
      /* 5 rolamentos de agulhas: 3 carreiras curtas lado a lado em cada planetária (18 = 3 x 3 planetárias x 2 lados) */
      [0,1,2].forEach(j=>{ const o = new THREE.Group(); o.add(annZ(2.05, 1.47, .8, M.dark())); for(let k=0;k<14;k++){ const t = k/14*Math.PI*2; o.add(cylZ(.27, .74, st, Math.cos(t)*1.76, Math.sin(t)*1.76, .4)); }
        P("5", o, [x, y, -4.2 + j*.88], [x*.45, y*.45, -16 - j*2.5]); });
      P("2", torus(1.42, .12, zinc, "z"), [x, y, -5.2], [x*.25, y*.25, -30]);
    });
    /* 3 placa triangular (arruela de pressão) */
    { const s = new THREE.Shape(); const R = 9.6;
      ang.forEach((a,i)=>{ const p = [Math.cos(a)*R, Math.sin(a)*R]; i ? s.lineTo(...p) : s.moveTo(...p); }); s.closePath();
      ang.forEach(a=>s.holes.push(circle(Math.cos(a)*RP, Math.sin(a)*RP, 1.5))); s.holes.push(circle(0,0,3));
      P("3", wrap(mesh(extZ(s, .3, .1), st)), [0, 0, -4.9], [0, 0, -24]); }
    /* 7 parafusos M8x20 (cabeça escareada) */
    [0, 3, 5].forEach(i=>{ const a = (i+.5)/8*Math.PI*2;   /* 3 por lado (6 no catálogo) */ const o = new THREE.Group(); o.add(cylZ(.4, 2, zinc, 0, 0, -1)); o.add(mesh(new THREE.CylinderGeometry(.4, .8, .45, 16).rotateX(-Math.PI/2), zinc));
      P("7", o, [Math.cos(a)*13.3, Math.sin(a)*13.3, 1.6], [0, 0, 10]); });
    /* 8 bujão M30x2 */
    { const o = new THREE.Group(); o.add(cylZ(1.5, 1.6, zinc, 0, 0, -.6)); o.add(cylZ(1.9, .5, zinc, 0, 0, .3));
      const hx = mesh(new THREE.CylinderGeometry(.6, .6, .5, 6).rotateX(Math.PI/2), M.dark()); hx.position.z = .55; o.add(hx);
      P("8", o, [-5.6, 3.4, 6.5], [0, 0, 8]); }
  }});
