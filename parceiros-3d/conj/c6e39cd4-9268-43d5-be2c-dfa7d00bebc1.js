/* vira */
REG({ id:"c6e39cd4-9268-43d5-be2c-dfa7d00bebc1", onde:"Dentro do bloco do motor; volante na traseira do motor, junto à embreagem.", cam:[-.9,.55,1.2], fonte:"Torques: tabela \"Virabrequim / Volante / Motor de arranque\", Manual de Serviço Linha 6000, p. 80. Folga axial: p. 71. Seta do pistão: p. 70. Sequência do volante: p. 124. A ordem das peças segue o desenho do catálogo.",
  
  alias:{"2":["3","4","5","6"], "21":["20","22"]},
  steps:[
    {t:"Mancais de cima", d:"Casquilhos superiores (24) no bloco e a arruela de encosto superior (32) no mancal traseiro.", refs:["24","32"]},
    {t:"Virabrequim", d:"Assente o virabrequim (1) nos casquilhos lubrificados.", refs:["1"]},
    {t:"Mancais de baixo", d:"Casquilhos inferiores (23) e arruela de encosto inferior (31). Folga axial do virabrequim: <em>0,1 a 0,3 mm</em>.", refs:["23","31"]},
    {t:"Camisas", d:"Anéis de vedação (15) nas camisas (8) e camisas no bloco.", refs:["15","8"]},
    {t:"Pistões", d:"Anéis (17, 33, 18), pino (26) e travas (25). A seta no topo do pistão (16) aponta para o radiador.", refs:["16","17","33","18","26","25"]},
    {t:"Bielas", d:"Biela (4) com bucha (6), casquilhos (7), capa (5) e parafusos (3). Torque: <em>45 Nm + 90°</em>.", refs:["4","6","7","5","3"]},
    {t:"Engrenagem dianteira", d:"Engrenagem (12) com pino (29) e parafusos (14, 13). Torque da engrenagem: <em>65 ± 5 Nm</em>.", refs:["12","29","14","13"]},
    {t:"Traseira do virabrequim", d:"Engrenagem da bomba de óleo (28), pino (19) e rolamento piloto (11).", refs:["28","19","11"]},
    {t:"Retentor traseiro", d:"Vedador (10) e alojamento (27) com parafusos (9). Torque: <em>25 ± 3 Nm</em>.", refs:["10","27","9"]},
    {t:"Volante", d:"Volante (20) com cremalheira (22). Parafusos (30) em sequência cruzada: <em>168 ± 8 Nm</em>.", refs:["22","20","30"]}],
  loff:{"2":[0,0,-8], "21":[0,6,-20]},
  /* vídeo-aula, capítulo "Funcionando": biela-manivela com as medidas do build (moente 6,6 = curso 132 mm, biela 19,5),
     ordem de ignição 1-3-4-2 com brilho no topo do pistão em explosão; camisas ficam translúcidas só dentro do capítulo. */
  funcionarDur: 12,
  funcionarTexto: "O virabrequim gira e as bielas sobem e descem os pistões (curso de 132 mm). A cada meia volta um cilindro explode, na ordem 1-3-4-2 (o 1 é o da frente): o topo do pistão acende. Volante, cremalheira e engrenagens giram presos ao virabrequim. Camisas translúcidas e giro bem lento, só para enxergar.",
  funcionar: (function(){
    const ID = "c6e39cd4-9268-43d5-be2c-dfa7d00bebc1", J = [0,11,22,33,44], UP = [1,-1,-1,1], PIN = 6.6, ROD = 19.5, CX = J.slice(0,4).map(x=>x+5.5);
    const TAU = Math.PI*2, CYC = 4*Math.PI, OFF = [0, 3*Math.PI, Math.PI, 2*Math.PI];   /* PMS de compressão de cada cilindro (1-3-4-2) */
    const RPM = 34, DUR = 12, mod = (a, m) => ((a % m) + m) % m;
    const S = { prep: null, saved: null, timer: null, done: false };
    function restore(){ if(S.saved){ S.saved.forEach(([m, hex, k, op, tr, dw])=>{ const mt = m.material; mt.emissive.setHex(hex); mt.emissiveIntensity = k;
        if(op !== undefined){ mt.opacity = op; mt.depthWrite = dw; if(mt.transparent !== tr){ mt.transparent = tr; mt.needsUpdate = true; } } }); S.saved = null; } }
    function vigia(){ if(S.timer) return; S.timer = setInterval(()=>{ let on = false;
      try{ on = !!(AULA && AULA.caps[AULA.k] && AULA.caps[AULA.k].tipo === "func" && C && C.id === ID); }catch(e){}
      if(!on){ clearInterval(S.timer); S.timer = null; restore(); } }, 150); }
    const meshes = gs => { const out = []; gs.forEach(g=>g.traverse(m=>{ if(m.isMesh) out.push(m); })); return out; };
    const cylOf = x => { let k = 0, d = 1e9; CX.forEach((c,i)=>{ const e = Math.abs(c - x); if(e < d){ d = e; k = i; } }); return k; };
    return function(t, api){
      const THREE = api.THREE, crank = api.ref("1")[0];
      if(!crank) return;
      if(!S.prep || S.prep.crank !== crank){
        const P = S.prep = { crank, X: new THREE.Vector3(1,0,0), q: new THREE.Quaternion(), spin: [], rod: [[],[],[],[]], pist: [[],[],[],[]], crown: [[],[],[],[]], body: [[],[],[],[]], liner: [[],[],[],[]], lin: [] };
        ["1","12","14","13","29","28","19","11","20","22","30"].forEach(r=>api.ref(r).forEach(g=>P.spin.push(g)));
        ["4","6","7","5","3"].forEach(r=>api.ref(r).forEach(g=>P.rod[cylOf(g.userData.base.x)].push(g)));
        ["16","26","25","17","33","18"].forEach(r=>api.ref(r).forEach(g=>P.pist[cylOf(g.userData.base.x)].push(g)));
        api.ref("16").forEach(g=>{ const i = cylOf(g.userData.base.x), ch = g.children[0].children; P.crown[i].push(ch[1]); P.body[i].push(ch[0]); });
        api.ref("8").forEach(g=>{ const ms = meshes([g]); P.liner[cylOf(g.userData.base.x)].push(...ms); P.lin.push(...ms); });
        api.ref("15").forEach(g=>P.lin.push(...meshes([g])));
      }
      const P = S.prep;
      if(t < .05) S.done = false;
      if(t >= DUR - .1){ if(!S.done){ S.done = true; restore(); } return; }
      vigia();
      const glowMs = [].concat(...P.crown, ...P.body);
      if(!S.saved) S.saved = glowMs.map(m=>[m, m.material.emissive.getHex(), m.material.emissiveIntensity])
        .concat(P.lin.map(m=>{ const mt = m.material; return [m, mt.emissive.getHex(), mt.emissiveIntensity, mt.opacity, mt.transparent, mt.depthWrite]; }));
      /* camisas e anéis de vedação translúcidos para ver os pistões */
      P.lin.forEach(m=>{ const mt = m.material; if(!mt.transparent){ mt.transparent = true; mt.needsUpdate = true; } mt.opacity = .28; mt.depthWrite = false; });
      /* giro: partida suave até ~34 rpm (positivo em X = horário visto da frente) */
      const w = RPM/60*TAU, ramp = 1.5, th = t < ramp ? w*t*t/(2*ramp) : w*(t - ramp/2), q = P.q, X = P.X;
      q.setFromAxisAngle(X, th); const c0 = Math.cos(th), s0 = Math.sin(th);
      P.spin.forEach(g=>{ const b = g.userData.base; g.position.set(b.x, b.y*c0 - b.z*s0, b.y*s0 + b.z*c0); g.quaternion.copy(q).multiply(g.userData.q0); });
      for(let i=0;i<4;i++){
        const yp = UP[i]*PIN*Math.cos(th), zp = UP[i]*PIN*Math.sin(th);          /* centro do moente */
        const ys = yp + Math.sqrt(ROD*ROD - zp*zp), phi = Math.atan2(-zp, ys - yp); /* pino do pistão e ângulo da biela */
        const py0 = UP[i]*PIN, pp0 = py0 + ROD, c = Math.cos(phi), s = Math.sin(phi);
        q.setFromAxisAngle(X, phi);
        P.rod[i].forEach(g=>{ const b = g.userData.base, dy = b.y - py0, dz = b.z;
          g.position.set(b.x, yp + dy*c - dz*s, zp + dy*s + dz*c); g.quaternion.copy(q).multiply(g.userData.q0); });
        P.pist[i].forEach(g=>{ const b = g.userData.base; g.position.set(b.x, b.y + (ys - pp0), b.z); g.quaternion.copy(g.userData.q0); });
        /* explosão: logo depois do PMS de compressão, apagando em ~100° */
        const cyc = mod(th - OFF[i], CYC), burn = cyc < Math.PI ? Math.exp(-cyc/.75) : 0;
        P.crown[i].forEach(m=>{ m.material.emissive.setHex(0xffa020); m.material.emissiveIntensity = burn > .02 ? 2.2*burn : 0; });
        P.body[i].forEach(m=>{ m.material.emissive.setHex(0xff5a00); m.material.emissiveIntensity = burn > .02 ? .9*burn : 0; });
        P.liner[i].forEach(m=>{ m.material.emissive.setHex(0xff6a00); m.material.emissiveIntensity = burn > .02 ? .8*burn : 0; });
      }
    };
  })(),
  build(P){
    const J = [0,11,22,33,44], UP = [1,-1,-1,1], PIN = 6.6, ROD = 19.5;
    const steel = M.steel();
    /* virabrequim */
    { const o = new THREE.Group();
      J.forEach(x=>o.add(cylX(2.95, 3.2, steel, x)));
      const web = () => { const s = new THREE.Shape(); s.moveTo(-3.3, PIN); s.absarc(0, PIN, 3.3, Math.PI, 0, true); s.lineTo(6.8, -1); s.absarc(0, 0, 7, -.15, Math.PI+.15, true); s.lineTo(-3.3, PIN); return s; };
      for(let i=0;i<4;i++){ const d = UP[i], x0 = J[i];
        [x0+1.6, x0+7.6].forEach(xs=>{ const w = mesh(extX(web(), 1.8, .1), steel); if(d<0) w.rotation.x = Math.PI; w.position.x = xs; o.add(w); });
        o.add(cylX(2.7, 4.2, steel, x0+5.5, d*PIN, 0)); }
      o.add(cylX(2.2, 4, steel, -3.6)); o.add(cylX(6, 2, steel, 46.6));
      P("1", o, [0,0,0], [0,0,0]); }
    /* mancais principais */
    for(let i=0;i<4;i++){ P("24", halfShellX(3.05, 2.8, true, M.shell()), [J[i],0,0], [J[i],10,0], true);
                          P("23", halfShellX(3.05, 2.8, false, M.shell()), [J[i],0,0], [J[i],-10,0], true); }
    { const a = halfAnnX(4.6, 3.1, .3, true, M.shell()); P("32", wrap(a), [J[4]-1.95,0,0], [J[4]-1.95,10,0], true);
      const b = halfAnnX(4.6, 3.1, .3, false, M.shell()); P("31", wrap(b), [J[4]-1.95,0,0], [J[4]-1.95,-10,0], true); }
    /* cilindros */
    for(let i=0;i<4;i++){
      const cx = J[i]+5.5, py = UP[i]*PIN, pp = py + ROD;
      /* biela */
      { const o = new THREE.Group(), m = M.steel();
        const be = halfAnnX(4, 2.75, 2.4, true, m); be.position.x = -1.2; o.add(be);
        o.add(box(2.4, ROD-5, 1.8, m, 0, 3+(ROD-5)/2, 0));
        const se = annX(1.95, 1.55, 2.2, m, -1.1, ROD, 0); o.add(se);
        P("4", o, [cx,py,0], [cx,26,0], true); }
      P("6", cylX(1.55, 2.2, M.bronze()), [cx,pp,0], [cx,45.5,-6], true);
      { const u = halfShellX(2.75, 2.4, true, M.shell()); P("7", wrap(u), [cx,py,0], [cx,16,0], true);
        const l = halfShellX(2.75, 2.4, false, M.shell()); P("7", wrap(l), [cx,py,0], [cx,-15,0], true); }
      { const c = halfAnnX(4, 2.75, 2.4, false, M.steel()); c.position.x = -1.2; P("5", wrap(c), [cx,py,0], [cx,-21,0], true); }
      [3.35,-3.35].forEach(z=>P("3", bolt(V(0,1,0), .35, 5, M.zinc(), .6), [cx,py-4.1,z], [cx,-29,z], true));
      /* pistão */
      { const o = new THREE.Group(), m = M.alu();
        o.add(cylY(4.75, 8, m, 0, 1.5, 0)); o.add(cylY(2.3, .12, M.dark(), 0, 5.53, 0));
        [4.6,3.8,3.0].forEach(y=>{ const g = torus(4.76, .08, M.dark()); g.position.y = y; o.add(g); });
        P("16", o, [cx,pp,0], [cx,52,0], true); }
      P("26", cylX(1.45, 8.4, M.steel()), [cx,pp,0], [cx,52,10], true);
      [-4.3,4.3].forEach(dx=>P("25", torus(1.3,.12, M.zinc(), "x"), [cx+dx,pp,0], [cx+dx*1.4,52,10], true));
      [["17",4.6,64],["33",3.8,62],["18",3.0,60]].forEach(([r,y,t])=>P(r, torus(4.78,.14, M.dark()), [cx,pp+y,0], [cx,t,0], true));
      /* camisa */
      { const pts = [[4.85,0],[5.3,0],[5.3,23.5],[5.5,23.5],[5.5,25],[4.85,25],[4.85,0]].map(([x,y])=>new THREE.Vector2(x,y));
        P("8", mesh(new THREE.LatheGeometry(pts, 40), M.color(0x9aa2a6,.6,.45)), [cx,9,0], [cx,76,0], true); }
      [1.2,2.2].forEach((dy,k)=>P("15", torus(5.33,.16, M.rubber()), [cx,9+dy,0], [cx,69+k*2.5,0], true));
    }
    /* frente */
    { const g = mesh(extX(gearShape(4.0, 4.5, 38, 1.8), 1.8), M.steel()); P("12", wrap(g), [-5.4,0,0], [-15,0,0]); }
    for(let k=0;k<5;k++){ const a = k/5*Math.PI*2; P("14", bolt(V(1,0,0), .25, 1.6, M.dark(), .45), [-5.5, Math.cos(a)*1.25, Math.sin(a)*1.25], [-22,0,0]); }
    P("13", bolt(V(1,0,0), .22, 1.4, M.dark(), .4), [-5.5,0,0], [-24,0,0]);
    P("29", cylX(.25, 1.2, M.zinc()), [-5.9, 2.6, 0], [-18,0,0]);
    /* traseira */
    P("28", wrap(mesh(extX(gearShape(6.1, 6.5, 60, 3.0), .8), M.steel())), [44.8,0,0], [58,0,0]);
    P("19", cylX(.3, 1.2, M.zinc()), [48, 3.8, 0], [51,0,0]);
    P("11", wrap(annX(2.35, 1.0, 1.4, M.steel(), 0)), [46.4,0,0], [54,0,0]);
    P("10", wrap(annX(7.2, 6.05, 1.0, M.rubber(), 0)), [46.6,0,0], [62,0,0]);
    { const s = rrect(18, 16, 3); s.holes.push(circle(0,0,7.25)); const pos = [[-7.5,6.4],[0,6.6],[7.5,6.4],[-7.6,0],[7.6,0],[-7.5,-6.4],[0,-6.6],[7.5,-6.4]];
      pos.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("27", wrap(mesh(extX(s, 1.4, .05), M.cast())), [46.2,0,0], [68,0,0]);
      pos.forEach(([a,b])=>P("9", bolt(V(-1,0,0), .4, 2.4, M.zinc(), .7), [47.65,b,-a], [75,0,0])); }
    { const o = new THREE.Group(), m = M.cast(); o.add(annX(17, 2, 4, m, 0)); o.add(annX(12, 2, .5, M.steel(), 4));
      P("20", o, [48.2,0,0], [86,0,0]); }
    P("22", wrap(mesh(extX(gearShape(17, 17.9, 110, 16.3), 1.6), M.steel())), [48.4,0,0], [80,0,0]);
    for(let k=0;k<6;k++){ const a = k/6*Math.PI*2; P("30", bolt(V(-1,0,0), .7, 3.2, M.zinc(), 1.15), [52.7, Math.cos(a)*3.5, Math.sin(a)*3.5], [96,0,0]); }
  }});
