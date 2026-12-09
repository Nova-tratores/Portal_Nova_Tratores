/* subconjunto carcaça do diferencial */
REG({ id:"187ff038-1ee8-4554-981b-38f81c6cd6fd",
  onde:"No compartimento traseiro (carcaça do eixo traseiro), atravessado no trator: eixo do diferencial no sentido lateral, apoiado em dois rolamentos de rolos cônicos; a coroa (fora desta lista) é parafusada no flange da carcaça.",
  cam:[-1.2,.8,1.1],
  fonte:"Montagem da caixa do diferencial: Manual de Serviço Linha 6000, p. 269 (desenho com observações) e p. 270-271 (passos com fotos). Descrição: p. 272.",
  steps:[
    {t:"Arruelas e engrenagem de baixo", d:"<em>Aplique óleo na superfície interna da caixa.</em> Arruela de encosto (9) e engrenagem cônica 18T (4) na carcaça (14) (p. 270).", refs:["14","9","4"]},
    {t:"Cruzeta e pinos", d:"Suporte da cruzeta (10), pino comprido (3) e pinos curtos (2): <em>Insira o eixo comprido e o curto</em> (p. 270).", refs:["10","3","2"]},
    {t:"Pinhões", d:"Pinhões 10T (5) com arruelas de encosto (6) nos pinos. <em>Verifique o retrocesso dos pinhões com a ajuda do relógio comparador</em>. Folga entre as engrenagens: <em>0,2-0,28</em> (p. 269-270).", refs:["5","6"]},
    {t:"Engrenagem de cima e tampa", d:"<em>Monte a engrenagem superior do diferencial</em> (4) com a arruela (9) e feche com a outra metade da carcaça (14), parafusos M10x95 (12) e M10x40 (4 unid., 13) com chapas de travamento (7) (p. 271).", refs:["4","9","14","12","13","7"]},
    {t:"Parafusos da coroa", d:"Coroa no flange com os 12 parafusos (1) e chapas de bloqueio (11): <em>aplicar torque na diagonal</em>, <em>120 Nm</em> (p. 271). As placas de bloqueio <em>devem ser dobradas depois de aplicar torque de aperto no parafuso</em> (p. 269).", refs:["1","11"]},
    {t:"Rolamentos", d:"Cones dos rolamentos 69,85x120x29,79 (8): <em>aquecidos a 110°C por 2 min</em> e prensados (p. 269). Pré-carga do TRB do diferencial: <em>2,0-3,0 KG-M</em>.", refs:["8"]}],
  build(P){
    const st = M.color(0xa9b0b4,.6,.4), cast = M.color(0x8f989d,.5,.6), zinc = M.zinc();
    /* ---- carcaça (14): metade principal com flange da coroa + metade tampa ---- */
    const FL_Z = -3, BC = 11.5;
    { const o = new THREE.Group();
      const body = lathe([[3.5,-11],[4.6,-11],[4.6,-8.4],[7.6,-7.2],[8.6,-5],[8.6,FL_Z+1.4],[13,FL_Z+1.4],[13,FL_Z],[8.6,FL_Z],[8.8,3],[3.5,3]].map(([r,y])=>[r,-y]), cast, 56);
      body.rotation.x = -Math.PI/2; o.add(body);
      /* janelas: escurecidas */
      for(let k=0;k<4;k++){ const a = Math.PI/4 + k*Math.PI/2; const w = box(3.2, .3, 4.6, M.dark(), Math.cos(a)*8.75, Math.sin(a)*8.75, .4); w.rotation.z = a + Math.PI/2; o.add(w); }
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; o.add(cylZ(.55, 1.5, M.dark(), Math.cos(a)*BC, Math.sin(a)*BC, FL_Z+.7)); }
      P("14", o, [0,0,0], [0,0,-6]); }
    const BC2 = 7.4;
    { const o = new THREE.Group();
      const c = lathe([[3.5,3.1],[9,3.1],[9,4.6],[6.5,5.4],[4.6,7.2],[4.6,10],[3.5,10]].map(([r,y])=>[r,-y]), cast, 48); c.rotation.x = -Math.PI/2; o.add(c);
      for(let k=0;k<8;k++){ const a = (k+.5)/8*Math.PI*2; o.add(cylZ(1.0, 1.6, cast, Math.cos(a)*BC2, Math.sin(a)*BC2, 4.0)); }
      const sp = mesh(extZ(gearShape(3.0, 3.25, 20, 0), 1), M.dark()); sp.position.z = 9.2; o.add(sp);
      P("14", o, [0,0,0], [0,0,18]); }
    /* ---- rolamentos (8) ---- */
    const trb = (dir) => { const o = new THREE.Group();
      const cup = lathe([[5.4,0],[6,0],[6,2.98],[4.9,2.98]].map(([r,y])=>[r,-y*dir]), st, 48);
      const cone = lathe([[3.49,0],[4.4,0],[4.9,2.6],[3.49,2.6]].map(([r,y])=>[r,-y*dir]), M.color(0x3a4044,.4,.55), 48);
      [cup, cone].forEach(m=>{ m.rotation.x = -Math.PI/2; o.add(m); }); return o; };
    P("8", trb(-1), [0,0,-11], [0,0,-30]);
    P("8", trb(1), [0,0,10], [0,0,34]);
    /* ---- engrenagens laterais (4) e arruelas (9) ---- */
    const sideGear = (dir) => { const o = new THREE.Group();
      const b = lathe([[2.0,0],[5.2,0],[5.2,1.0],[3.4,2.6],[2.0,2.6]].map(([r,y])=>[r,-y*dir]), st, 40); b.rotation.x = -Math.PI/2; o.add(b);
      const t = mesh(extZ(gearShape(4.6, 5.4, 18, 2.6), 1.0), st); t.position.z = dir>0 ? -1.0 : 0; o.add(t);
      o.add(mesh(extZ(gearShape(2.0, 2.2, 20, 0), .1), M.dark())); return o; };
    P("4", sideGear(-1), [0,0,-4.6], [0,0,-14]);
    P("4", sideGear(1), [0,0,4.6], [0,0,10]);
    const tw = () => { const s = disc(5.4, 2.6); return mesh(extZ(s, .25), M.bronze()); };
    P("9", tw(), [0,0,-5.85], [0,0,-17]);
    P("9", tw(), [0,0,5.6], [0,0,13]);
    /* ---- cruzeta: suporte (10), pino comprido (3), pinos curtos (2) ---- */
    { const o = new THREE.Group(); o.add(box(3.4, 3.4, 3.4, st)); o.add(cylX(1.15, 3.6, M.dark())); o.add(cylY(1.15, 3.6, M.dark()));
      P("10", o, [0,0,0], [0,0,0]); }
    P("3", cylX(1.1, 17.4, st), [0,0,0], [24,0,0]);
    [1,-1].forEach(s=>P("2", cylY(1.1, 7.2, st), [0, s*5.3, 0], [0, s*16, 0]));
    /* ---- pinhões (5) e arruelas (6) ---- */
    const pin = () => { const o = new THREE.Group();
      const b = lathe([[1.15,0],[3.0,0],[3.0,.7],[1.9,2.0],[1.15,2.0]], st, 32); o.add(b);
      const t = mesh(extY(gearShape(2.6, 3.1, 10, 1.15), .7), st); o.add(t); return o; };
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
      const dir = V(dx,dy,0); const q = new THREE.Quaternion().setFromUnitVectors(V(0,-1,0), dir);
      const g = pin(); const w = new THREE.Group(); w.add(g); w.quaternion.copy(q);
      P("5", w, [dx*5.4, dy*5.4, 0], [dx*6, dy*6, 0]);
      const ws = washer(dir, 3.0, 1.15, .2, M.bronze());
      P("6", ws, [dx*7.0, dy*7.0, 0], [dx*9, dy*9, 0]); });
    /* ---- parafusos da coroa (1) com chapas (11) ---- */
    for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; P("1", bolt(V(0,0,1), .6, 3.2, zinc, 1.0), [Math.cos(a)*BC, Math.sin(a)*BC, FL_Z-.2], [0,0,-22]); }
    for(let k=0;k<6;k++){ const a = (2*k+.5)/12*Math.PI*2; const o = new THREE.Group();
      const s = rrect(5.6, 2.2, .9); s.holes.push(circle(-1.5,0,.62)); s.holes.push(circle(1.5,0,.62));
      const p = mesh(extZ(s, .2), M.zinc()); p.position.z = -.2; o.add(p); o.add(box(1.4, .2, 1.0, M.zinc(), 0, 1.1, -.6));
      o.rotation.z = a + Math.PI/2; P("11", o, [Math.cos(a)*BC, Math.sin(a)*BC, FL_Z], [0,0,-18]); }
    /* ---- parafusos da tampa (12 longos, 13 curtos) com chapas (7) ---- */
    for(let k=0;k<8;k++){ const a = (k+.5)/8*Math.PI*2, long = k%2===0;
      P(long ? "12" : "13", bolt(V(0,0,-1), .5, long ? 9.5 : 4.0, zinc, .85), [Math.cos(a)*BC2, Math.sin(a)*BC2, 5.0], [0,0,28]); }
    for(let k=0;k<4;k++){ const a = (2*k+1)/8*Math.PI*2; const o = new THREE.Group();
      const d = 2*BC2*Math.sin(Math.PI/8);
      const s = rrect(d+2, 2.0, .8); s.holes.push(circle(-d/2,0,.55)); s.holes.push(circle(d/2,0,.55));
      o.add(mesh(extZ(s, .2), M.zinc())); o.add(box(1.2, .2, 1.0, M.zinc(), 0, 1.0, .6));
      o.rotation.z = a + Math.PI/2; P("7", o, [Math.cos(a)*BC2*Math.cos(Math.PI/8), Math.sin(a)*BC2*Math.cos(Math.PI/8), 4.8], [0,0,24]); }
  }});
