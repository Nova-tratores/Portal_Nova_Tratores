/* acelerador de pé */
REG({ id:"772f8aa5-b700-4020-9794-9cab09fd1ae4",
  onde:"Pedal no assoalho, à direita da coluna de direção; o varão desce até o eixo de alavancas preso por baixo da plataforma e o cabo segue para a frente até o suporte e a alavanca da bomba injetora, no lado direito do motor.",
  cam:[-.7,.45,-1.4],
  fonte:"O Manual de Serviço não traz este conjunto (só cita acelerador manual e de pé nas especificações, p. 8). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Pedal", d:"Suporte do pedal (18) no assoalho com dois parafusos M8 (6); base de borracha (2) sobre o pedal.", refs:["18","6","2"]},
    {t:"Terminal rotular", d:"Terminal rotular M10 (4) na alavanca do pedal com porca flangeada (7); varão (3) rosqueado no terminal e travado com a outra porca (7).", refs:["4","7","3"]},
    {t:"Eixo de alavancas", d:"Suporte soldado (21) por baixo da plataforma com dois parafusos M8 (6); eixo de alavancas (8) no suporte e mola de retorno (9).", refs:["21","6","8","9"]},
    {t:"Varão na alavanca", d:"Ponta dobrada do varão (3) na alavanca de baixo, arruela (5) e contrapino (1).", refs:["3","5","1"]},
    {t:"Cabo", d:"Cabo do acelerador (19) no braço da alavanca com pino (20), arruela (13) e contrapino (14); prenda o cabo com os laços (17).", refs:["19","20","13","14","17"]},
    {t:"Lado do motor", d:"Suporte de 6 mm (16) no motor; capa do cabo presa nele. Alavanca pivô (12) com arruelas (11) e contrapinos (14), ponta do cabo num furo e pivô QD (10) no outro, com arruelas (5).", refs:["16","12","11","14","10","5"]},
    {t:"Tirante até a bomba", d:"Tirante de conexão (15) do pivô (10) até a alavanca da bomba injetora, arruela (13) e contrapino (14). Confira se o pedal leva a alavanca da bomba até o batente.", refs:["15","13","14"]}],
  build(P){
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), black = M.black(), rub = M.rubber(), dark = M.dark();
    const cpin = (len=1.9) => wrap(cylY(.12, len, steel), torus(.22, .06, steel, "z"));
    /* ===== suporte do pedal (18), base de borracha (2), parafusos (6) ===== */
    const PX = -30, PZ = -25;
    { const o = new THREE.Group();
      const b = rrect(8, 5, .6); b.holes.push(circle(-2.4, 0, .45)); b.holes.push(circle(2.4, 0, .45));
      o.add(mesh(extY(b, .4), dark));
      [-1,1].forEach(k=>o.add(box(1.4, 2.4, .4, dark, -3.2, 1.2, k*2)));
      o.add(cylZ(.5, 5, steel, -3.2, 1.8, 0));
      /* pedal articulado */
      const ped = new THREE.Group(); ped.add(box(22, .5, 7, dark, 11, 0, 0)); ped.add(box(1.2, 1.6, 4.4, dark, 0, -.3, 0));
      ped.position.set(-3.2, 1.8, 0); ped.rotation.z = .5; o.add(ped);
      o.add(box(1.4, 10, 1.4, dark, -4.5, -4, 0)); o.add(box(5, 1.2, 1.4, dark, -2.8, -8.4, 0));
      P("18", o, [PX, 0, PZ], [0, 0, 0]); }
    { const g = new THREE.Group(); const pad = new THREE.Group(); pad.add(box(22, .9, 7.4, rub, 11, .7, 0));
      for(let i=0;i<9;i++) pad.add(box(.5, .4, 7, rub, 2+i*2.3, 1.3, 0));
      pad.position.set(-3.2, 1.8, 0); pad.rotation.z = .5; g.add(pad);
      P("2", g, [PX, 0, PZ], [0, 10, 0]); }
    [-2.4, 2.4].forEach(x=>P("6", bolt(V(0,-1,0), .4, 2, zinc, .75), [PX+x, .4, PZ], [0, 6, 0]));
    /* ===== terminal rotular (4), porcas (7), varão (3) ===== */
    const BJ = [PX-.3, -8.4, PZ];
    { const o = new THREE.Group(); o.add(sphere(.75, steel)); o.add(cylZ(.5, 2.4, steel, 0, 0, 1.2));
      o.add(cylY(1.1, 1.6, zinc, 0, -1.4, 0)); o.add(cylY(.5, 2, zinc, 0, -3, 0));
      P("4", o, BJ, [-6, -2, 0]); }
    P("7", nut(V(0,0,1), .5, .8, zinc), [BJ[0], BJ[1], PZ+2.6], [-6, -2, 6]);
    P("7", nut(V(0,1,0), .5, .8, zinc), [BJ[0], BJ[1]-4.6, PZ], [-6, -6, 0]);
    const SH = [-20, -24];
    { const o = new THREE.Group(); o.add(cylY(.45, 9.1, steel, 0, -4.55, 0)); o.add(tube([[0,-8.6,0],[0,-10.1,-.6],[0,-10.1,-2.6]], .45, steel, 12));
      P("3", o, [BJ[0], BJ[1]-4, PZ], [-6, -10, 0]); }
    /* ===== suporte (21) e eixo de alavancas (8), mola (9) ===== */
    { const o = new THREE.Group();
      const f = rrect(14, 6, .8); f.holes.push(circle(-4.6, 0, .45)); f.holes.push(circle(4.6, 0, .45));
      const fm = mesh(extY(f, .5), dark); fm.position.set(0, -1, 0); o.add(fm);
      [-4, 4].forEach(z=>{ const s = poly([[-5,-1],[5,-1],[3,-24],[-3,-24]]); s.holes.push(circle(0, SH[1]+1.5+.0, 1.1)); s.holes.push(circle(-2, -10, .4));
        const m = mesh(extZ(s, .5), dark); m.position.set(0, 0, z-.25); o.add(m); });
      P("21", o, [SH[0], 0, -21], [0, 6, 0]);
      [-4.6, 4.6].forEach(x=>P("6", bolt(V(0,1,0), .4, 2, zinc, .75), [SH[0]+x, -1.5, -21], [0, -8, 0])); }
    { const o = new THREE.Group();
      o.add(cylZ(1, 14, steel, 0, 0, 0));
      o.add(mesh(extZ(poly([[0,1],[-10.3,1],[-10.9,0],[-10.3,-1],[0,-1]]), .6, .05), red)); o.children[1].position.z = -5.6;
      o.add(mesh(extZ(poly([[-.9,0],[.9,0],[.8,-9],[-.8,-9]]), .6, .05), red)); o.children[2].position.z = 5.3;
      o.add(annZ(.9, .3, .6, red, -10.3, 0, -5.6)); o.add(annZ(.9, .32, .6, red, 0, -8.4, 5.3));
      o.add(cylZ(.5, .6, red, -3, 0, -6.6));
      P("8", o, [SH[0], SH[1]+1.5, -21], [0, -4, 8]); }
    P("9", rot(spring(.6, .1, 6, 12, steel), 0, 0, 90), [SH[0]-3+.0, SH[1]+1.5+.0, -27.8+.2], [-6, -4, -4]);
    P("5", annZ(.87, .44, .13, zinc, 0, 0, 0), [SH[0]-10.3, SH[1]+1.5, -27.0], [-6, -8, -4]);
    P("1", cpin(2.5), [SH[0]-10.3, SH[1]+1.5, -27.4], [-6, -10, -7]);
    /* ===== cabo (19), pino (20), arruela (13), contrapino (14), laços (17) ===== */
    const CA = [SH[0], SH[1]+1.5-8.4, -15.4];
    const CE = [-108, -4, -31];
    { const o = new THREE.Group();
      o.add(cylX(.25, 3, steel, -1.5)); o.add(annZ(.5, .3, .3, steel, 0, 0, -.15));
      o.add(cylX(.45, 3, zinc, -4.4)); o.add(hexX(.8, .8, zinc)); o.children[o.children.length-1].position.x = -6.2;
      for(let i=0;i<4;i++){ const s = sphere(.6, rub, -7.2-i*.9, 0, 0); s.scale.set(.6,1,1); o.add(s); }
      o.add(tube([[-10,0,0],[-22,0,-1],[-40,8,-4],[-55,20,-8],[-65,17,-12],[-78,6,-15],[-84,3,-15.6],[-86.5,3,-15.6]], .4, black, 160));
      o.add(cylX(.45, 2.6, zinc, -87.8, 3, -15.6)); o.add(hexX(.8, .8, zinc)); o.children[o.children.length-1].position.set(-89.4, 3, -15.6);
      o.add(cylX(.2, 4, steel, -91.8, 3, -15.6)); o.add(annZ(.5, .25, .3, steel, -94, 3, -15.75));
      P("19", o, CA, [6, -6, 4]); }
    P("20", wrap(cylZ(.28, 2, steel, 0, 0, 0), cylZ(.5, .3, steel, 0, 0, -1)), [CA[0], CA[1], CA[2]], [4, -8, 10]);
    P("13", annZ(.62, .32, .15, zinc, 0, 0, 0), [CA[0], CA[1], CA[2]+.5], [4, -8, 14]);
    P("14", cpin(), [CA[0], CA[1], CA[2]+.8], [4, -8, 17]);
    [[-40,8,-4],[-65,17,-12]].forEach(([x,y,z])=>{ const o = wrap(torus(.6, .12, M.plastic(), "x"), box(.4, .6, 1.4, M.plastic(), 0, -.9, .6));
      P("17", o, [CA[0]+x, CA[1]+y, CA[2]+z], [0, 8, 0]); });
    /* ===== lado do motor: suporte (16), alavanca pivô (12), arruelas (11), pivô QD (10), tirante (15) ===== */
    const EX = CA[0]-94, EY = CA[1]+3, EZ = CA[2]-15.6;
    { const o = new THREE.Group();
      o.add(box(.6, 10, 7, dark, 6, -2, 0));
      o.add(box(6, 4, .6, dark, 3, 1, -3.2));
      const s = rrect(3.6, 3.6, .6); s.holes.push(circle(0, 0, .5)); const e = mesh(extX(s, .6), dark); e.position.set(-7.5, 0, 0);
      o.add(box(7.4, 1.6, .6, dark, 2.4, 0, 0)); o.add(cylZ(.5, 3, steel, 2, -4, 1.2));
      P("16", o, [EX-2, EY, EZ], [-4, 0, -8]); }
    { const o = new THREE.Group(); o.add(mesh(extZ(poly([[-.7,1],[.7,1],[.6,-8],[-.6,-8]]), .5, .05), dark)); o.children[0].position.z = -.25;
      o.add(annZ(.8, .3, .5, dark, 0, .6, -.25)); o.add(annZ(.8, .3, .5, dark, 0, -7.6, -.25));
      P("12", o, [EX, EY-.6, EZ+1.7], [-8, 0, -12]); }
    [[0, .6], [0, -7.6]].forEach(([dx, dy], i)=>{
      P("11", annZ(.8, .33, .1, zinc, 0, 0, 0), [EX, EY-.6+dy, EZ+2.05], [-8, 0, -16]);
      P("14", cpin(1.6), [EX, EY-.6+dy, EZ+2.5], [-8, 0, -19]); });
    P("10", wrap(cylZ(.5, 2, zinc, 0, 0, -.8), cylX(.5, 3.5, zinc, -1.75, 0, -1.6)), [EX, EY-8.2, EZ+1.4], [-14, -4, -12]);
    P("5", annZ(.87, .44, .13, zinc, 0, 0, 0), [EX, EY-8.2, EZ+.1], [-14, -4, -16]);
    P("5", annZ(.87, .44, .13, zinc, 0, 0, 0), [EX, EY-8.2, EZ+2.4], [-14, -4, -8]);
    { const o = new THREE.Group(); o.add(tube([[-3.6,0,0],[-8,0,0],[-9.6,1.6,0],[-14,1.6,0],[-15.6,0,0],[-17,0,0],[-17,0,2.4]], .3, steel, 60));
      P("15", o, [EX, EY-8.2, EZ-1.6], [-18, -4, -12]); }
    /* arruela (13) e contrapino (14) também na ponta do tirante presa no pivô QD (3 arruelas e 5 contrapinos no catálogo) */
    P("13", annZ(.62, .32, .15, zinc, 0, 0, 0), [EX-3.6, EY-8.2, EZ-1.1], [-16, -6, -10]);
    P("14", cpin(), [EX-3.6, EY-8.2, EZ-.6], [-16, -6, -8]);
    P("13", annZ(.62, .32, .15, zinc, 0, 0, 0), [EX-17, EY-8.2, EZ-.4], [-18, -4, -10]);
    P("14", cpin(), [EX-17, EY-8.2, EZ+.3], [-18, -4, -8]);
  }});
