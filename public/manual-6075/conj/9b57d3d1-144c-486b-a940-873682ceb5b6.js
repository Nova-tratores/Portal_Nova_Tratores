/* sistema de alimentação: polia principal + suporte do alternador */
REG({ id:"9b57d3d1-144c-486b-a940-873682ceb5b6",
  onde:"Frente do motor: a polia principal fica no eixo de acionamento da bomba hidráulica, na tampa frontal; o suporte do alternador fica no lado direito do bloco (lado mais provável, oposto à bomba injetora).",
  cam:[-1,.6,-1.3],
  fonte:"Torques: tabela \"Bomba de água/correia da ventoinha\", Manual de Serviço Linha 6000, p. 81 (texto da tabela desalinhado na extração; valores lidos pela numeração). Polia montada na tampa frontal: p. 109-110. Demais passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte no bloco", d:"Encoste o suporte do alternador (11) no lado do bloco e coloque os parafusos flangeados (3) e (2). Parafusos de montagem do suporte do alternador: <em>49 +/- 5</em> Nm.", refs:["11","3","2"]},
    {t:"Parafuso de cima", d:"Arruela grossa (8) sob o parafuso M16 (1), passando pela orelha horizontal do suporte.", refs:["8","1"]},
    {t:"Pino do alternador", d:"Passe o parafuso longo M10x100 (4) pelas orelhas do suporte e do alternador. Arruela lisa (6), arruela de pressão (7) e porca (5) do outro lado. Parafuso de montagem do alternador: <em>49 +/- 5</em> Nm.", refs:["4","6","7","5"]},
    {t:"Polia principal", d:"Encaixe a polia principal (12) nas estrias do eixo de acionamento da bomba hidráulica. Na montagem da tampa: <em>Insira a polia de transmissão principal</em> (p. 110).", refs:["12"]},
    {t:"Parafuso da polia", d:"Arruela plana grossa (9) e parafuso da polia (10). Parafuso de montagem da polia de transmissão principal: <em>168 +/- 8</em> Nm. Depois monte a correia e ajuste a tensão.", refs:["9","10"]}],
  build(P){
    const zinc = M.zinc();
    /* ---- suporte do alternador (11) ---- */
    const BR = [4, 3, -12];            // face do bloco em z=-12
    const H3 = [[-4.5,-7.5],[4.5,1.5]], H2 = [-4.5,1.5];
    { const o = new THREE.Group(), m = M.paint();
      const s = poly([[-6.5,-11],[-3.5,-11],[-3.5,-8.6],[-3,-8.4],[-3,-5],[2,-2],[7.5,-2],[7.5,6],[-6.5,6],[-6.5,-3]]);
      H3.forEach(([a,b])=>s.holes.push(circle(a,b,.55))); s.holes.push(circle(H2[0],H2[1],.55)); s.holes.push(circle(2.5,3.2,1.2));
      const pl = mesh(extZ(s, 1.2, .05), m); pl.position.z = -1.2; o.add(pl);
      /* orelha horizontal de cima */
      const t = rrect(5, 6, 1.2, 0, 3); t.holes.push(circle(0, 3.2, .85));
      const tab = mesh(extY(t, 1.0, .04), m); tab.position.set(2.5, 6, -1.2); o.add(tab);
      /* nervura */
      const rib = mesh(extX(poly([[1.2,6],[6.4,6],[1.2,1.5]]), .8), m); rib.position.x = -.2; o.add(rib);
      /* orelhas do pino do alternador */
      [-4.6, 3.0].forEach(x=>{ const e = rrect(5.5, 3.6, 1.6, 2.75, 0); e.holes.push(circle(3.6, 0, .55));
        const ear = mesh(extX(e, .8, .04), m); ear.position.set(x, 4.2, -1.2); o.add(ear); });
      P("11", o, BR, [0,0,-5]); }
    H3.forEach(([a,b])=>P("3", bolt(V(0,0,1), .5, 2.0, zinc, .85), [BR[0]+a, BR[1]+b, -13.2], [0,0,-16]));
    P("2", bolt(V(0,0,1), .5, 2.55, zinc, .85), [BR[0]+H2[0], BR[1]+H2[1], -13.2], [0,0,-16]);
    /* parafuso de cima M16 + arruela */
    const TY = BR[1]+7, TX = BR[0]+2.5, TZ = -13.2-3.2;
    P("8", washer(V(0,1,0), 1.67, .84, .64, zinc), [TX, TY+.64, TZ], [0,7,-5]);
    P("1", bolt(V(0,-1,0), .8, 4.0, zinc, 1.3), [TX, TY+.64, TZ], [0,14,-5]);
    /* pino do alternador M10x100 */
    const PY = BR[1]+4.2, PZ = -13.2-3.6;
    P("4", bolt(V(1,0,0), .5, 10.07, zinc, .8), [BR[0]-4.6, PY, PZ], [-12,0,-5]);
    P("6", washer(V(1,0,0), 1.05, .53, .2, zinc), [BR[0]+3.9, PY, PZ], [6,0,-5]);
    P("7", torus(.72, .11, M.dark(), "x"), [BR[0]+4.1, PY, PZ], [8,0,-5]);
    P("5", nut(V(1,0,0), .5, .8, zinc), [BR[0]+4.62, PY, PZ], [10,0,-5]);
    /* ---- polia principal (12) no eixo da bomba hidráulica ---- */
    const PC = [-2, -14, -2];
    { const o = new THREE.Group(), m = M.cast();
      const prof = [[3.0,1.8],[3.0,.4],[5.6,.4],[6.2,1.0],[8.6,1.0],[8.7,1.25],[7.3,2.1],[8.7,2.95],[8.6,3.2],[6.2,3.2],[5.6,2.8],[3.0,2.8],[3.0,1.8]];
      const l = lathe(prof, m, 56); const g = wrap(l); g.rotation.z = -Math.PI/2; o.add(g);
      /* cubo estriado */
      const sh = disc(3.0); sh.holes.push(gearShape(1.55, 1.75, 22));
      const hub = mesh(extX(sh, 3.6, .05), M.steel()); hub.position.x = -.2; o.add(hub);
      /* 4 parafusos do cubo */
      for(let k=0;k<4;k++){ const a = Math.PI/4 + k*Math.PI/2; const h = hexX(.65, .6, zinc); h.position.set(.1, Math.cos(a)*4.4, Math.sin(a)*4.4); o.add(h); }
      P("12", o, PC, [-8,0,0]); }
    P("9", wrap(annX(2.25, .73, .8, M.steel(), -.8)), [PC[0]-.2, PC[1], PC[2]], [-16,0,0]);
    P("10", bolt(V(1,0,0), .7, 10.0, zinc, 1.2), [PC[0]-1.0, PC[1], PC[2]], [-26,0,0]);
  }});
