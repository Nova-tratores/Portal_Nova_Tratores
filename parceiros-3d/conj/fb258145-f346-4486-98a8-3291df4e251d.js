/* Articulações do Terceiro Ponto NACIONAL — 6075 P1 */
REG({ id:"fb258145-f346-4486-98a8-3291df4e251d", modelo:"P1",
  onde:"Traseira do trator: braços inferiores presos nos suportes embaixo da carcaça do eixo traseiro, niveladores pendurados nos braços de levante, terceiro ponto no suporte atrás da carcaça do levante e estabilizadores nas laterais.",
  cam:[1.1,.5,.9],
  fonte:"Desenho do catálogo P1 (versão nacional). O Manual de Serviço Linha 6000 só diz que o engate é de três pontos Cat-I/Cat-II com braços inferiores telescópicos e estabilizador (p. 6-8); a tabela de torques da p. 302 cita a montagem do suporte da ligação inferior, mas sem os números no texto. Sem manual para a ordem: segue o desenho. Comprimentos estimados pela bitola, pela categoria II e pela foto da traseira do 6075. Qual suporte é o lado direito e qual é o esquerdo no desenho não dá para confirmar; aqui LD fica em -Z e LE em +Z.",
  numDesenho:{"A1":"1","A2":"2","A9":"7","A5":"8","A13":"12","A7":"13"},
  steps:[
    {t:"Suportes dos braços", d:"Suportes dos braços inferiores LD (A3) e LE (A4) embaixo da carcaça do eixo traseiro.", refs:["A3","A4"]},
    {t:"Braços inferiores", d:"Braços inferiores (A11) nos suportes com o parafuso M18 de junção (13).", refs:["A11","A7"]},
    {t:"Estabilizadores", d:"Suportes dos estabilizadores LD (A6) e LE (A8); estabilizadores (7) com o pino do garfo (A10) e pinos de engate rápido (8).", refs:["A6","A8","A9","A10","A5"]},
    {t:"Niveladores", d:"Niveladores (1) nos braços de levante com o pino do tirante (12) e pino de engate rápido (8); a ponta de baixo no braço inferior.", refs:["A1","A13","A5"]},
    {t:"Terceiro ponto", d:"Terceiro ponto (2) no suporte da carcaça do levante com o pino do terceiro ponto (A12) e pino de engate rápido (8).", refs:["A2","A12","A5"]}],
  build(P){
    const red = () => M.red(), st = () => M.steel(), zinc = () => M.zinc();
    const lpin = () => { const o = new THREE.Group(), m = zinc(); o.add(cylY(.25, 4, m, 0, 0, 0)); o.add(torus(1.4, .18, m, "z")); o.children[1].position.set(0, -1.4, 0); return o; };
    const LZ = 40, AX = 86, AY = -12;
    [-1,1].forEach(s=>{
      const z = s*LZ;
      /* suporte do braço inferior */
      { const o = new THREE.Group(), m = M.cast();
        o.add(rbox(14, 2, 12, .6, m)); o.children[0].position.y = 6;
        [-3.2,3.2].forEach(dz=>{ const p = mesh(extZ((()=>{ const sh = poly([[-6,6],[6,6],[4,-2],[0,-4],[-4,-2]]); sh.holes.push(circle(0,0,1)); return sh; })(), 1.6, .2), m); p.position.z = dz-.8; o.add(p); });
        P(s<0 ? "A3" : "A4", o, [0,0,z], [0,8,s*6]); }
      P("A7", wrap(cylZ(.9, 10, st()), hexZ(1.7, 1.2, zinc())), [0,0,z], [0,0,s*16]);
      P("A5", lpin(), [0,0,z+s*5.3], [0,-4,s*22]);
      /* braço inferior (telescópico, ponta com olhal) */
      { const o = new THREE.Group(), m = red();
        const L = Math.hypot(AX, AY), ang = Math.atan2(AY, AX);
        const g = new THREE.Group();
        g.add(rbox(L*.62, 6, 3, 1, m)); g.children[0].position.x = L*.31;
        g.add(rbox(L*.45, 5, 2.4, .8, M.color(0x8d1810,.3,.5))); g.children[1].position.x = L*.72;
        g.add(annZ(3, 1, 3.2, m, 0, 0, -1.6));
        const eye = new THREE.Group(); eye.add(annZ(4.2, 2.8, 4, m, 0,0,-2)); eye.add(sphere(2.8, M.steel())); eye.position.x = L; g.add(eye);
        for(let i=0;i<5;i++) g.add(cylZ(.45, 3.4, M.dark(), L*.55 + i*3, 0, 0));
        g.rotation.z = ang; o.add(g);
        P("A11", o, [0,0,z], [6,-10,s*14]); }
      /* suporte do estabilizador */
      { const o = new THREE.Group(), m = M.cast();
        const p = mesh(extX((()=>{ const sh = rrect(10, 10, 1.2); [[-3,-3],[3,3]].forEach(([a,b])=>sh.holes.push(circle(a,b,.6))); return sh; })(), 1.4, .1), m); o.add(p);
        [-1.6,1.6].forEach(dy=>{ const e = rbox(6, 1, 4, .3, m); e.position.set(3.5, dy, 0); o.add(e); });
        P(s<0 ? "A6" : "A8", o, [6,10,s*(LZ-6)], [-4,10,s*10]); }
      P("A10", wrap(cylY(.8, 5.5, st()), cylY(1.3, .6, st(), 0, 3, 0)), [11,10,s*(LZ-6)], [-4,20,s*10]);
      /* estabilizador (7): telescópico com furos */
      { const o = new THREE.Group(), m = M.dark();
        const a = V(11,10,s*(LZ-6)), b = V(48,-6.5,s*(LZ+1.5)), d = b.clone().sub(a), L = d.length();
        const g = new THREE.Group();
        g.add(cylX(1.6, L*.55, m, L*.28)); g.add(cylX(1.25, L*.5, st(), L*.7));
        for(let i=0;i<6;i++) g.add(cylZ(.35, 3.4, M.black(), L*.12 + i*3.5, 0, 0));
        g.add(cylY(1.4, 3, m, 0, 0, 0)); g.add(cylZ(1.5, 3, m, L, 0, 0));
        g.quaternion.setFromUnitVectors(V(1,0,0), d.clone().normalize());
        o.add(g);
        P("A9", o, [a.x,a.y,a.z], [8,0,s*22]); }
      P("A5", lpin(), [11,13.5,s*(LZ-6)], [-4,26,s*10]);
      /* nivelador (1): tirante com rosca, tubo e garfo com rasgo */
      { const o = new THREE.Group(), m = red();
        const top = V(28, 67, s*34), bot = V(46, -5, s*LZ), d = bot.clone().sub(top), L = d.length();
        const g = new THREE.Group();
        g.add(cylY(2.1, 10, m, 0, -4, 0)); g.add(cylY(1.5, 3, st(), 0, -10.5, 0));
        g.add(cylY(1.6, 22, m, 0, -23, 0)); g.add(cylY(2.2, 22, m, 0, -45, 0));
        const fork = new THREE.Group(); [-1.8,1.8].forEach(dz=>{ const p = mesh(extZ((()=>{ const sh = rrect(4.4, 22, 1.5); sh.holes.push(rrect(1.4, 9, .7, 0, -4)); return sh; })(), 1.2, .15), m); p.position.set(0, -(L-8), dz-.6); fork.add(p); }); g.add(fork);
        g.add(annZ(2.6, 1.3, 3, m, 0, 0, -1.5));
        g.add(cylZ(1.1, 6, st(), 0, -(L-3.5), 0));
        g.quaternion.setFromUnitVectors(V(0,-1,0), d.clone().normalize());
        o.add(g);
        P("A1", o, [top.x,top.y,top.z], [0,24,s*6]); }
      P("A13", wrap(cylZ(1.25, 9, st()), cylZ(1.9, .8, st(), 0, 0, s*4.6)), [28,67,s*34], [0,34,s*16]);
      P("A5", lpin(), [28,67,s*29.5], [0,34,s*10]); });
    /* terceiro ponto (2) */
    { const o = new THREE.Group(), m = red(), A = 12, B = 76, Y = 56;
      o.add(annZ(2.8, 1.3, 4, m, 0, 0, -2)); o.add(cylX(1.8, 10, st(), 6)); o.add(cylX(2.6, 26, m, 24)); o.add(cylX(.8, 4, st(), 24, 3, 0));
      o.add(cylX(1.8, 18, st(), 46)); const e = new THREE.Group(); e.add(annZ(3, 1.3, 4, m, 0,0,-2)); e.add(sphere(2.2, M.steel())); e.position.x = B-A-6; o.add(e);
      o.add(cylZ(.6, 6, M.dark(), 24, 3, 0));
      P("A2", o, [A,56,0], [10,28,0]); }
    P("A12", wrap(cylZ(1.25, 12, st()), cylZ(1.9, .8, st(), 0, 0, 6.2)), [12,56,0], [0,40,8]);
    P("A5", lpin(), [12,56,-6.6], [0,40,-6]);
  }});
