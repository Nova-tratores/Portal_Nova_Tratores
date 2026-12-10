/* roda traseira W15L x 30 (aro + disco) e porcas M18. Cores pelas fotos do 6075: aro cinza-claro, disco central grafite. */
REG({ id:"259a1946-450d-4e83-95fb-88b7e1cfecf7",
  onde:"Nos flanges do eixo traseiro, um de cada lado do trator; o disco grafite encosta no flange da ponta do eixo e é preso nos 8 parafusos do cubo (furação de raio 13,75 cm) por porcas do lado de fora. O aro cinza-claro é preso ao disco pelas orelhas soldadas e parafusadas (posição de bitola).",
  cam:[-.9,.5,1.4],
  fonte:"Procedimento de montagem das rodas: \"Porcas da roda de bloqueio\", Manual de Serviço Linha 6000, p. 466-467 (seção do eixo dianteiro Carraro, vale como orientação geral) e verificação das porcas, p. 43. O manual não traz o valor de torque das porcas. Cores e forma do disco pelas fotos do 6075.",
  steps:[
    {t:"Segurança", d:"Trator em solo firme e nivelado, freio de estacionamento puxado, calços nas rodas e eixo bem apoiado (p. 466).", refs:[]},
    {t:"Limpar", d:"Limpe parafusos e porcas (8 por roda) com escova de aço, tire a ferrugem e troque as peças danificadas (p. 466). Limpe as faces de contato entre o disco e o flange do eixo (p. 467).", refs:["1","2"]},
    {t:"Roda no flange", d:"Coloque a roda (2) no flange do eixo, com o disco encostado em toda a volta e a válvula do pneu para fora (p. 467).", refs:["2"]},
    {t:"Encostar as porcas", d:"Porcas M18x1,5 (1) com a mão. Aperte em cruz até <em>50% do torque solicitado</em> e confira se a roda ficou centrada (p. 467).", refs:["1"]},
    {t:"Torque final", d:"Torque final em cruz com chave de torque; <em>não use chave de impacto pneumática</em> no aperto final. Marque cada porca apertada (p. 467).", refs:["1"]},
    {t:"Reaperto", d:"Confira o aperto das porcas <em>após as primeiras 4/8 horas</em> (p. 467). Nunca opere o trator com a roda solta (p. 43).", refs:["1"]}],
  build(P){
    const ZW = 72, BEAD = 38.1, HALF = 19.05, PCD = 13.75, N = 8;
    /* tinta cinza-claro do aro (com verniz) e grafite do disco */
    const rimMat = () => new THREE.MeshPhysicalMaterial({color:0xc4c8cb, metalness:.35, roughness:.38, clearcoat:.6, clearcoatRoughness:.2, side:THREE.DoubleSide});
    const discMat = () => new THREE.MeshPhysicalMaterial({color:0x33373a, metalness:.3, roughness:.5, clearcoat:.4, clearcoatRoughness:.3, side:THREE.DoubleSide});
    const wheel = () => { const o = new THREE.Group(), gr = rimMat(), dk = discMat(), st = M.zinc();
      /* aro: perfil de chapa com abas (flanges), assentos do talão e canal central */
      const F1 = BEAD+2.9, F2 = BEAD+3.3, F3 = BEAD+2.1, WL = BEAD-1.7, WD = HALF*.4;
      const out = [[F1,-HALF-.4],[F2,-HALF+.3],[F3,-HALF+1.2],[BEAD,-HALF+1.7],[BEAD,-HALF+WD*.65],[WL,-HALF+WD],[WL,HALF-WD],[BEAD,HALF-WD*.65],[BEAD,HALF-1.7],[F3,HALF-1.2],[F2,HALF-.3],[F1,HALF+.4]];
      const pts = out.concat(out.slice().reverse().map(([r,y])=>[r-.5,y]));
      const rim = lathe(pts, gr, 72); rim.rotation.x = Math.PI/2; o.add(rim);
      /* anel de apoio soldado por dentro do canal, onde ficam as orelhas */
      { const r = lathe([[WL-.5,-2.2],[WL-3.2,-2.2],[WL-3.2,2.2],[WL-.5,2.2]], gr, 64); r.rotation.x = Math.PI/2; r.position.z = 4.2; o.add(r); }
      /* disco central (grafite) com furo do cubo e 8 furos de PCD 13,75 */
      const d = disc(19, 11); for(let i=0;i<N;i++){ const a = i/N*Math.PI*2+Math.PI/8; d.holes.push(circle(Math.cos(a)*PCD, Math.sin(a)*PCD, .95)); }
      const dm = mesh(extZ(d, 1.2, .15), dk); dm.position.z = 3.8; o.add(dm);
      /* prato do disco: cone abaulado até a aba externa, com 8 janelas ovais de alívio */
      const cone = lathe([[18.8,0],[19.5,-.2],[24,-1.6],[27,-3.5],[31,-4.2],[33.5,-4.2],[33.5,-3],[31,-3],[27,-2.3],[24,-.4],[19.5,1],[18.8,1.2]], dk, 72);
      cone.rotation.x = -Math.PI/2; cone.position.z = 3.8; o.add(cone);
      for(let i=0;i<8;i++){ const a = (i+.5)/8*Math.PI*2; const w = mesh(extZ(rrect(2.6, 5.4, 1.2), .2), M.color(0x0e0f10,.2,.8)); w.rotation.y = -.564;
        const g = wrap(w); g.rotation.z = a; g.position.set(Math.cos(a)*25.5, Math.sin(a)*25.5, 6.42); o.add(g); }
      /* frisos de reforço */
      [17.5,22.5].forEach(r=>{ const t = torus(r, .16, dk, "z"); t.position.z = r<20 ? 5.1 : 4.85; o.add(t); });
      /* orelhas do disco presas às orelhas do aro: 8 pares, parafuso e porca */
      for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; const c = Math.cos(a), s = Math.sin(a);
        const lug = rbox(4.2, 3.4, 4, .5, gr); lug.rotation.z = a; lug.position.set(c*34.6, s*34.6, 5.4); o.add(lug);
        const tab = rbox(4.6, 2.6, .9, .3, dk); tab.rotation.z = a; tab.position.set(c*32.6, s*32.6, 8.45); o.add(tab);
        const h = hexZ(1.3, 1.2, st); h.position.set(c*33, s*33, 9.5); o.add(h);
        const sh = cylZ(.55, .8, st, c*33, s*33, 10.3); o.add(sh); }
      /* válvula do pneu */
      { const v = new THREE.Group(); v.add(cylZ(.55, 2.6, M.rubber(), 0, 0, 0)); v.add(cylZ(.38, 1, M.brass(), 0, 0, 1.7)); v.position.set(36.2, 0, -4); o.add(v); }
      return o; };
    [1,-1].forEach(sd=>{
      const w = wheel(); if(sd<0) w.rotation.y = Math.PI;
      P("2", w, [0,0,sd*ZW], [0,0,sd*24]);
      for(let i=0;i<N;i++){ const a = i/N*Math.PI*2+Math.PI/8, x = Math.cos(a)*PCD, y = Math.sin(a)*PCD;
        const n = new THREE.Group(), m = M.zinc();
        n.add(nut(V(0,0,1), .82, 1.5, m).translateZ(1.25)); n.add(cylZ(1.25, .5, m, 0, 0, .25, 1.55));
        n.add(cylZ(.62, .9, M.steel(), 0, 0, 2.2));
        const g = wrap(n); if(sd<0) g.rotation.y = Math.PI;
        P("1", g, [x,y,sd*(ZW+5.1)], [x*.4,y*.4,sd*44]); } });
  }});
