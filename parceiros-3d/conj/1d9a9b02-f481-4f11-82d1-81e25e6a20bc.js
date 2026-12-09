/* Articulações do terceiro ponto (importado) — 6075 P1 (6075G75) */
REG({ id:"1d9a9b02-f481-4f11-82d1-81e25e6a20bc", modelo:"P1",
  onde:"Traseira do trator, embaixo do levante hidráulico: braços inferiores, hastes de elevação, terceiro ponto (ligação superior), escoras estabilizadoras e seus suportes.",
  cam:[1.2,.6,1.0],
  fonte:"Desenho 6075G75 do catálogo P1. O Manual de Serviço Linha 6000 não traz a montagem do engate de três pontos: passos na ordem do desenho, sem torques. As peças vêm sem o número da bolinha; os números foram ligados pelo nome e pela forma (estimados). Os quatro suportes estabilizadores (A1, A3, A14, A15) têm a mesma descrição dois a dois e a posição de cada um no desenho (5, 6, 10, 11) é estimada. Peças que o desenho mostra dos dois lados (haste de elevação, escora, pinos) foram modeladas nos dois lados. Medidas estimadas para categoria II.",
  numDesenho:{"A10":"1","A6":"2","A13":"3","A18":"4","A2":"7","A11":"9","A4":"12","A16":"13","A17":"17"},
  steps:[
    {t:"Suportes", d:"Suportes estabilizadores esquerdo e direito (A14, A3) embaixo da carcaça, com os parafusos M18 de junção (A16); suportes laterais (A1, A15) nas laterais.", refs:["A14","A3","A1","A15","A16"]},
    {t:"Braços inferiores", d:"Ligações inferiores esquerda (A18) e direita (A13) nos pinos dos suportes, com arruela usinada (A8) e porca trava de nylon M24 (A9).", refs:["A18","A13","A8","A9"]},
    {t:"Escoras", d:"Escoras estabilizadoras (A2) entre os suportes laterais e os braços inferiores.", refs:["A2"]},
    {t:"Hastes de elevação", d:"Hastes de elevação ajustáveis (A10) nos braços do levante com o pino (A4) e o grampo mola (A12); embaixo, no braço inferior, com o pino de cabeça (A5).", refs:["A10","A4","A12","A5"]},
    {t:"Terceiro ponto", d:"Ligação superior (A6) no suporte do trator com o pino topo cat. 2 (A11); na ponta, pino cat. 1 (A17) ou pino de engate rápido (A7) conforme o implemento.", refs:["A6","A11","A17","A7"]}],
  build(P){
    const red = () => M.red(), dk = () => M.color(0x2a2d30,.35,.55), st = M.steel(), zinc = M.zinc();
    const seg = (a, b, r, m, rb) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length();
      const c = mesh(new THREE.CylinderGeometry(rb ?? r, r, L, 20), m); c.position.copy(A).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(V(0,1,0), d.normalize()); return c; };
    const eye = (p, r, w, axis, m) => { const o = axis==="z" ? annZ(r, r*.5, w, m, p[0], p[1], p[2]-w/2) : axis==="x" ? annX(r, r*.5, w, m, p[0]-w/2, p[1], p[2]) : annY(r, r*.5, w, m, p[0], p[1]-w/2, p[2]); return o; };
    const LF = [2, -6], LR = [86, -26], ZF = 30, ZR = 41;
    /* braços inferiores: A18 esquerdo (+Z), A13 direito (-Z) */
    [[1,"A18"],[-1,"A13"]].forEach(([s,ref])=>{ const o = new THREE.Group(), m = red();
      const a = [LF[0], LF[1], s*ZF], b = [LR[0], LR[1], s*ZR];
      const bar = seg([a[0]+5, a[1]-.5, a[2]+s*.3], [b[0]-8, b[1]+1.5, b[2]-s*.6], 1, m); bar.scale.set(1.5, 1, 3.6); o.add(bar);
      o.add(eye(a, 4.4, 4, "z", m)); o.add(eye(b, 4.8, 3.6, "z", m)); o.add(sphere(3.4, st, ...b));
      o.add(rbox(10, 6, 3.2, 1, m)); o.children[o.children.length-1].position.set(b[0]-9, b[1]+2.5, b[2]-s*.6);
      const mid = [44, -16.5, s*35.5]; o.add(box(5, 3, 3.4, m, mid[0], mid[1]+1.5, mid[2])); o.add(cylZ(1.2, 3.6, st, mid[0], mid[1]+2.8, mid[2]));
      P(ref, o, [0,0,0], [0, -6, s*14]); });
    /* suportes centrais (A14 esq, A3 dir) e laterais (A1 esq, A15 dir) — posição estimada */
    [[1,"A14"],[-1,"A3"]].forEach(([s,ref])=>{ const o = new THREE.Group(), m = dk();
      o.add(rbox(10, 10, 7, 1.2, m)); o.children[0].position.set(0, 4, s*ZF - s*6);
      o.add(rbox(14, 1.6, 10, .6, m)); o.children[1].position.set(0, 9.6, s*ZF - s*6);
      o.add(cylZ(2.1, 8, st, LF[0]-2, LF[1]+6, s*ZF - s*1));
      P(ref, o, [2, -6, 0], [0, -4, s*6]); });
    [[1,"A1"],[-1,"A15"]].forEach(([s,ref])=>{ const o = new THREE.Group(), m = dk();
      o.add(rbox(16, 1.8, 11, .7, m)); o.children[0].position.set(0, 8, 0);
      o.add(box(8, 9, 1.8, m, 0, 3, -s*4)); o.add(box(8, 9, 1.8, m, 0, 3, s*.6)); o.add(cylZ(1.1, 7, st, 0, 0, -s*1.7));
      [[-5,-3],[5,-3],[-5,3],[5,3]].forEach(([x,z])=>o.add(cylY(.9, .5, zinc, x, 9.1, z)));
      P(ref, o, [6, 2, s*47], [0, 6, s*12]); });
    /* parafusos M18 de junção */
    [1,-1].forEach(s=>[[-3,1],[3,1]].forEach(([dx])=>P("A16", bolt(V(0,-1,0), .9, 9, zinc, 1.5), [2+dx, 4.8, s*(ZF-6)], [0, 14, 0])));
    /* arruela usinada + porca nylon M24 (pino do braço inferior) */
    [1,-1].forEach(s=>{ P("A8", washer(V(0,0,-s), 2.6, 1.25, .4, st), [LF[0], LF[1], s*(ZF-2.3)], [0, 0, -s*8]);
      const n = new THREE.Group(); n.add(nut(V(0,0,1), 1.25, 2, zinc)); n.add(cylZ(1.5, .6, M.color(0x2b5fa8,0,.6), 0, 0, s*-1.2));
      P("A9", n, [LF[0], LF[1], s*(ZF-3.6)], [0, 0, -s*12]); });
    /* escoras estabilizadoras (A2) */
    [1,-1].forEach(s=>{ const o = new THREE.Group(), m = dk();
      const a = [6, 2, s*44.6], b = [34, -12.5, s*38.2];
      o.add(seg(a, [20, -5, s*41.4], 1.5, m)); o.add(seg([20, -5, s*41.4], b, 1.1, st));
      for(let k=0;k<5;k++) o.add(cylX(.4, 3.4, M.black(), 12 + k*1.6, 1.8 - k*.9, s*(43.4 - k*.36))).rotation.set(0, 0, 0);
      o.add(eye(a, 2.3, 2.2, "z", m)); o.add(eye(b, 2.3, 2.2, "z", m));
      P("A2", o, [0,0,0], [8, -10, s*20]); });
    /* hastes de elevação ajustáveis (A10) */
    const LT = [40, 46], LB = [44, -13.7];
    [1,-1].forEach(s=>{ const o = new THREE.Group(), m = dk(), z = s*35.5;
      o.add(eye([LT[0], LT[1], z], 2.4, 3, "z", m));
      o.add(seg([LT[0], LT[1]-2.4, z], [LT[0]+1, LT[1]-14, z], 1.6, st)); o.add(seg([LT[0]+1, LT[1]-14, z], [LT[0]+1.6, LT[1]-30, z], 2.1, m));
      o.add(seg([LT[0]+1.6, LT[1]-30, z], [LT[0]+2.4, LB[1]+12, z], 1.5, st));
      [-1.6, 1.6].forEach(dz=>o.add(box(4.4, 13, .8, m, LB[0], LB[1]+6, z+dz)));
      o.add(box(4.4, 1.6, 4, m, LB[0], LB[1]+12.4, z));
      P("A10", o, [0,0,0], [0, 18, s*8]); });
    /* pinos superiores das hastes (A4) com grampos mola (A12) */
    [1,-1].forEach(s=>{ const z = s*35.5; const o = new THREE.Group(); o.add(cylZ(1.1, 9, st, 0, 0, -s*2)); o.add(cylZ(1.9, .7, st, 0, 0, s*2.6));
      P("A4", o, [LT[0], LT[1], z], [0, 26, s*10]);
      P("A12", tube([[0,0,0],[0,2.2,0],[0,2.6,-1.5],[0,1.6,-4],[0,.4,-4.4]], .16, zinc, 40), [LT[0], LT[1]-.2, z - s*6.4], [0, 30, s*4]); });
    /* pino de cabeça na ponta inferior da haste (A5) — lado esquerdo */
    { const o = new THREE.Group(); o.add(cylZ(1.1, 6, st)); o.add(cylZ(1.9, .7, st, 0, 0, 3.3)); P("A5", o, [LB[0], LB[1]+2.8, 35.5], [0, 0, 14]); }
    /* ligação superior (A6) */
    { const o = new THREE.Group(), m = dk(); const a = [14, 44, 0], b = [80, 50, 0];
      o.add(eye(a, 2.8, 4.2, "z", m)); o.add(seg([a[0]+2.8, a[1]+.2, 0], [34, 46, 0], 1.7, st)); o.add(seg([34, 46, 0], [58, 48, 0], 3, m));
      o.add(seg([58, 48, 0], [b[0]-3, b[1]-.2, 0], 1.7, st)); o.add(eye(b, 3, 4.6, "z", m)); o.add(sphere(2.2, st, ...b));
      o.add(seg([46, 47, -6], [46, 47, 6], .7, st));
      P("A6", o, [0,0,0], [0, 18, 0]); }
    /* pinos do terceiro ponto */
    { const o = new THREE.Group(); o.add(cylZ(1.25, 12, st)); o.add(cylZ(2.1, .8, st, 0, 0, 6)); o.add(torus(1.6, .25, st, "x")); o.children[2].position.set(0, 0, -6.6);
      P("A11", o, [14, 44, 0], [-4, 22, 14]); }
    { const o = new THREE.Group(); o.add(cylZ(.95, 11, st)); o.add(cylZ(1.7, .7, st, 0, 0, 5.6)); P("A17", o, [80, 50, 0], [10, 20, 14]); }
    { const o = new THREE.Group(); o.add(cylZ(.95, 10, st)); o.add(cylZ(1.7, .7, st, 0, 0, 5.2)); o.add(torus(1.3, .2, zinc, "x")); o.children[2].position.set(0, 1.4, 5.6);
      o.add(tube([[0,-.9,-4],[0,-2,-4.3],[0,-2.2,-2.5]], .14, zinc, 20));
      P("A7", o, [96, 50, 0], [10, 10, 18]); }
  }});
