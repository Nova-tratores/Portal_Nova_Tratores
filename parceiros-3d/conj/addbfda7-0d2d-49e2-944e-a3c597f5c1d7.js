/* roda dianteira W10x24 (aro + disco) e porcas M18. Pelas fotos do 6075: aro e disco cinza-claro, disco de quatro pontas soldadas no aro. */
REG({ id:"addbfda7-0d2d-49e2-944e-a3c597f5c1d7",
  onde:"Nos cubos do eixo dianteiro (4WD Carraro), um de cada lado do trator; o disco cinza-claro de quatro pontas, perto da borda externa do aro, encosta no flange do cubo e é preso nos 8 prisioneiros por porcas do lado de fora; a tampa da redução planetária passa pelo furo central do disco.",
  cam:[-.9,.5,1.4],
  fonte:"Procedimento de montagem das rodas: \"Porcas da roda de bloqueio\", Manual de Serviço Linha 6000, p. 466-467 (seção do eixo dianteiro 4WD Carraro) e verificação das porcas, p. 43. O manual não traz o valor de torque das porcas. Cores e forma do disco pelas fotos do 6075.",
  steps:[
    {t:"Segurança", d:"Trator em solo firme e nivelado, freio de estacionamento puxado, calços nas rodas e eixo bem apoiado (p. 466).", refs:[]},
    {t:"Limpar", d:"Limpe parafusos e porcas (8 por roda) com escova de aço, tire a ferrugem e troque as peças danificadas (p. 466). Limpe as faces de contato entre o disco e o cubo da roda (p. 467).", refs:["1","2"]},
    {t:"Roda no flange", d:"Coloque a roda (2) no cubo da roda, com o disco encostado em toda a volta e a válvula do pneu para fora (p. 467).", refs:["2"]},
    {t:"Encostar as porcas", d:"Porcas M18x1,5 (1) com a mão. Aperte em cruz até <em>50% do torque solicitado</em> e confira se a roda ficou centrada (p. 467).", refs:["1"]},
    {t:"Torque final", d:"Torque final em cruz com chave de torque; <em>não use chave de impacto pneumática</em> no aperto final. Marque cada porca apertada (p. 467).", refs:["1"]},
    {t:"Reaperto", d:"Confira o aperto das porcas <em>após as primeiras 4/8 horas</em> (p. 467). Nunca opere o trator com a roda solta (p. 43).", refs:["1"]}],
  build(P){
    /* ZW: centro do aro; DZ: o disco fica perto da borda externa do aro e encosta no flange do cubo (face em z=83,3);
       PCD 15,5 = prisioneiros do cubo; furo central 13,2 deixa passar a tampa da redução planetária (raio 12,5) */
    const ZW = 72, DZ = 11.3, BEAD = 30.5, HALF = 12.7, PCD = 15.5, N = 8;
    const grey = () => new THREE.MeshPhysicalMaterial({color:0xc9cdd0, metalness:.35, roughness:.38, clearcoat:.6, clearcoatRoughness:.2, side:THREE.DoubleSide});
    const wheel = () => { const o = new THREE.Group(), gr = grey(), st = M.zinc();
      const F1 = BEAD+2.9, F2 = BEAD+3.3, F3 = BEAD+2.1, WL = BEAD-1.7, WD = HALF*.4;
      const out = [[F1,-HALF-.4],[F2,-HALF+.3],[F3,-HALF+1.2],[BEAD,-HALF+1.7],[BEAD,-HALF+WD*.65],[WL,-HALF+WD],[WL,HALF-WD],[BEAD,HALF-WD*.65],[BEAD,HALF-1.7],[F3,HALF-1.2],[F2,HALF-.3],[F1,HALF+.4]];
      const pts = out.concat(out.slice().reverse().map(([r,y])=>[r-.5,y]));
      const rim = lathe(pts, gr, 72); rim.rotation.x = Math.PI/2; o.add(rim);
      /* disco de quatro pontas (lados côncavos, pontas arredondadas a 45°) que vão até o aro; entre as pontas, janelas abertas */
      const R0 = 20.6, R1 = 29.5, sh = new THREE.Shape();
      for(let i=0;i<=120;i++){ const t = i/120*Math.PI*2, k = Math.pow(Math.abs(Math.cos(2*(t-Math.PI/4))), 2.6);
        const r = R0 + (R1-R0)*k; const x = Math.cos(t)*r, y = Math.sin(t)*r; i ? sh.lineTo(x,y) : sh.moveTo(x,y); }
      sh.holes.push(circle(0, 0, 13.2));
      for(let i=0;i<N;i++){ const a = i/N*Math.PI*2+Math.PI/8; sh.holes.push(circle(Math.cos(a)*PCD, Math.sin(a)*PCD, .95)); }
      const dm = mesh(extZ(sh, 1.0, .2), gr); dm.position.z = DZ; o.add(dm);
      /* ressalto estampado em volta da furação e friso de reforço */
      { const ring = mesh(extZ(disc(19, 17.6), .5, .15), gr); ring.position.z = DZ+1.2; o.add(ring); }
      { const t = torus(14.2, .2, gr, "z"); t.position.z = DZ+1.3; o.add(t); }
      /* nas quatro pontas: nervura estampada e cordão de solda no aro */
      for(let i=0;i<4;i++){ const a = i/4*Math.PI*2+Math.PI/4, c = Math.cos(a), s = Math.sin(a);
        const rib = rbox(7, 1.6, .7, .3, gr); rib.rotation.z = a; rib.position.set(c*24.5, s*24.5, DZ+1.35); o.add(rib);
        const wd = rbox(1.2, 7, 1.6, .5, gr); wd.rotation.z = a; wd.position.set(c*29.6, s*29.6, DZ+.3); o.add(wd); }
      /* válvula do pneu */
      { const v = new THREE.Group(); v.add(cylZ(.5, 2.4, M.rubber(), 0, 0, 0)); v.add(cylZ(.35, .9, M.brass(), 0, 0, 1.6)); v.position.set(0, 28.6, 6); o.add(v); }
      return o; };
    [1,-1].forEach(sd=>{
      const w = wheel(); if(sd<0) w.rotation.y = Math.PI;
      P("2", w, [0,0,sd*ZW], [0,0,sd*24]);
      for(let i=0;i<N;i++){ const a = i/N*Math.PI*2+Math.PI/8, x = Math.cos(a)*PCD, y = Math.sin(a)*PCD;
        const n = new THREE.Group(), m = M.zinc();
        n.add(nut(V(0,0,1), .82, 1.5, m).translateZ(1.25)); n.add(cylZ(1.25, .5, m, 0, 0, .25, 1.55));
        n.add(cylZ(.62, .9, M.steel(), 0, 0, 2.2));
        const g = wrap(n); if(sd<0) g.rotation.y = Math.PI;
        P("1", g, [x,y,sd*(ZW+DZ+1.3)], [x*.4,y*.4,sd*44]); } });
  }});
