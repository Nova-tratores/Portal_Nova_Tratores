/* pedais e varões do freio */
REG({ id:"31bfa699-03b3-4e27-a7e7-cdda80203930",
  onde:"À direita da coluna de direção: os dois pedais ficam pendurados no eixo dos pedais, logo atrás do painel, com as sapatas perto do piso e a trava no pedal esquerdo para prender os dois juntos; varões descendo até o suporte na carcaça e varões horizontais até o eixo transversal embaixo da plataforma, que leva o movimento às alavancas dos freios dos dois lados.",
  cam:[-1,.45,-1.3],
  fonte:"O Manual de Serviço não traz a montagem dos pedais e varões do freio (a p. 279 só manda ajustar a folga livre do pedal, sem valor). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Pedais", d:"Buchas (34) nos cubos, espaçador (25), molas de torção (2), pedal esquerdo (4) e direito (3) no eixo, vedadores de pó (22) nos dois lados de cada cubo; anel trava (30) na ponta.", refs:["34","25","2","4","3","22","30"]},
    {t:"Suporte", d:"Suporte (29) na carcaça com parafusos M10 x 30 (20) e arruelas de pressão (23).", refs:["29","20","23"]},
    {t:"Alavancas do suporte", d:"Tirante de conexão (28), arruela (27), conector do freio esquerdo (31), arruela (27) e anel trava (30) no pino do suporte.", refs:["28","27","31","30"]},
    {t:"Varões verticais", d:"Varões (1) dos pedais até as alavancas do suporte, presos pelos pinos de travamento (14).", refs:["1","14"]},
    {t:"Eixo transversal", d:"Bucha (18) e eixo transversal (11); arruelas (19), tirante (9) travado pela cupilha (6) e luva do freio (12) com arruelas (19) e contrapino (8). Pinos graxeiros (10 e 33).", refs:["18","11","19","9","6","12","8","10","33"]},
    {t:"Varões horizontais", d:"Varões (32) das alavancas do suporte até o tirante (9) e a luva (12), com pinos (14).", refs:["32","14"]},
    {t:"Alavancas dos freios", d:"Alavanca esquerda (26) na ponta do eixo e alavanca atuadora direita (17) na luva, apertadas com parafusos M10 x 50 (16), arruelas (5), arruelas de pressão (23) e porcas autotravantes (7).", refs:["26","17","16","5","23","7"]},
    {t:"Hastes de ajuste", d:"Hastes M10 (24) com garfos (21 do lado esquerdo, 15 do lado direito) e contraporcas (13), presas com pinos (14). Regule as hastes para deixar a mesma folga nos dois pedais.", refs:["24","21","15","13","14"]}],
  build(P){
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), dark = M.dark(), black = M.black(), rub = M.rubber(), bronze = M.bronze();
    const PX = -20, PY = 40, ZL = -24, ZR = -34;
    /* pino de travamento (eixo Z), mola em L */
    const lpin = (len=3.4) => wrap(tube([[0,0,-len/2],[0,0,len/2],[0,1,len/2+.4],[0,1.8,len/2],[0,1.8,-len/2+.6]], .14, steel, 40));
    /* garfo ao longo de -Y (rosca para cima) */
    const fork = (m) => { const o = new THREE.Group(); o.add(cylY(.85, 2.4, m, 0, 1.2, 0)); o.add(box(1.8, .6, 2.4, m, 0, -.3, 0));
      [-1,1].forEach(k=>o.add(box(1.8, 3, .5, m, 0, -1.9, k*.95))); return o; };

    /* ===== pedais (4 esquerdo, 3 direito) ===== */
    const EYE = [-1.6, -20]; /* olhal do varão vertical no braço do pedal */
    const pedal = () => { const o = new THREE.Group();
      o.add(annZ(2.7, 1.95, 5, red, 0, 0, -2.5));
      /* braço pendurado: desce do eixo e curva para trás até a sapata, que fica de frente para o pé do operador */
      const s = poly([[-1.4,-1.6],[1.6,-1.6],[2.6,-16],[5.6,-28],[7.4,-32.6],[4.6,-33.4],[2.6,-28.6],[-1.2,-16]]);
      const a = mesh(extZ(s, 1.4, .15), red); a.position.z = -.7; o.add(a);
      o.add(box(2.2, 1.6, 1.4, red, 2.2, -2.4, 0)); o.add(annZ(.9, .5, 1.6, red, 3.2, -2.4, -.8)); /* braço da mola */
      o.add(annZ(1.1, .5, 2.4, red, EYE[0], EYE[1], -1.2));                                  /* olhal do varão */
      const pad = new THREE.Group(); const ps = rrect(11, 6.6, 1.2); for(let i=-2;i<=2;i++) for(let j=-1;j<=1;j++) ps.holes.push(circle(i*2, j*2, .45));
      const pm = mesh(extY(ps, .7, .1), red); pad.add(pm); pad.add(box(11, .8, 6.6, dark, 0, -.4, 0)); pad.position.set(6.4, -34.2, 0); pad.rotation.z = -.55; o.add(pad);
      return o; };
    /* pedal esquerdo leva a trava (lingueta que prende os dois pedais juntos para o freio de estacionamento) */
    { const o = pedal(); const tr = new THREE.Group();
      tr.add(box(1.4, .5, ZL-ZR+1.6, M.zinc(), 0, 0, (ZR-ZL)/2)); tr.add(box(1.4, 1.6, .5, M.zinc(), 0, -.8, ZR-ZL-.6)); tr.add(cylZ(.45, 1.2, M.zinc(), 0, 0, .6));
      tr.position.set(3.2, -24.5, 0); o.add(tr);
      P("4", o, [PX, PY, ZL], [0, 0, 6]); }
    P("3", pedal(), [PX, PY, ZR], [0, 0, -6]);
    [ZL, ZR].forEach((z, i) => {
      const s = i ? -1 : 1;
      [-1.95, 1.95].forEach(dz => P("34", annZ(1.95, 1.4, 1.6, bronze, 0, 0, -.8), [PX, PY, z+dz], [0, 0, (i ? -12 : 14) + dz*3]));
      [-2.7, 2.7].forEach(dz => P("22", torus(1.7, .28, rub, "z"), [PX, PY, z+dz], [0, 0, (i ? -10 : 10) + dz*2.6]));
      /* mola de torção ao lado */
      const zs = z + s*5.2;
      { const sp = spring(2, .22, 3, 6, steel); sp.rotation.x = Math.PI/2; sp.position.z = 1.5*s; if(s<0) sp.rotation.x = -Math.PI/2;
        const o = wrap(sp, tube([[2,0,0],[3.4,-2,0],[3.2,-2.6,0]], .22, steel, 12), tube([[-2,0,0],[-2.6,3,0],[-2,3.6,0]], .22, steel, 12));
        P("2", o, [PX, PY, zs + (s>0 ? -1.5 : 1.5)], [0, 0, s*18]); }
    });
    P("25", annZ(2.5, 1.45, 2.1, steel, 0, 0, -1.05), [PX, PY, ZL+8.6], [0, 0, 26]);
    P("30", torus(1.55, .13, zinc, "z"), [PX, PY, ZR-7.2], [0, 0, -28]);

    /* ===== suporte (29), parafusos (20), arruelas (23) ===== */
    const SX = -10, SY = -12, ZS = -14;
    { const o = new THREE.Group(); const s = poly([[-5,6],[4,6],[6,0],[3,-6],[-5,-6]]); [[-3,4],[-3,-4],[4,0]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      const pl = mesh(extZ(s, 1.4, .1), M.cast()); pl.position.z = -.7; o.add(pl);
      o.add(cylZ(2.4, 2.5, M.cast(), 0, 0, -1.8)); o.add(cylZ(1.4, 24, steel, 0, 0, -12));
      P("29", o, [SX, SY, ZS], [0, 0, 10]);
      [[-3,4],[-3,-4],[4,0]].forEach(([a,b])=>{ P("20", bolt(V(0,0,1), .5, 3, zinc, .85), [SX+a, SY+b, ZS-.8], [0, 0, -2]);
        P("23", torus(.65, .14, zinc, "z"), [SX+a, SY+b, ZS-.85], [0, 0, 1]); }); }
    /* alavancas angulares no pino do suporte: 28 (lado do pedal esquerdo) e 31 */
    const bell = (m) => { const o = new THREE.Group(); o.add(annZ(2.4, 1.45, 3, m, 0, 0, -1.5));
      o.add(mesh(extZ(poly([[-1,1.2],[-6,1],[-6.6,-.2],[-1.6,-1.4]]), 1.2, .1), m)); o.children[1].position.z = -.6;
      o.add(mesh(extZ(poly([[-1.2,-1],[1.2,-1],[.9,-8],[-.9,-8]]), 1.2, .1), m)); o.children[2].position.z = -.6;
      o.add(annZ(1, .45, 1.6, m, -6, 0, -.8)); o.add(annZ(1, .45, 1.6, m, 0, -8, -.8)); return o; };
    P("28", bell(red), [SX, SY, ZL], [0, -4, 6]);
    P("27", annZ(2.2, 1.43, .25, zinc, 0, 0, -.125), [SX, SY, -29], [0, -4, -2]);
    P("31", bell(red), [SX, SY, ZR], [0, -4, -10]);
    P("27", annZ(2.2, 1.43, .25, zinc, 0, 0, -.125), [SX, SY, -35.7], [0, -4, -16]);
    P("30", torus(1.5, .13, zinc, "z"), [SX, SY, -36.3], [0, -4, -20]);

    /* ===== varões verticais (1) e pinos (14) ===== */
    [ZL, ZR].forEach((z, i) => {
      const top = [PX+EYE[0], PY+EYE[1]], bot = [SX-6, SY];
      const o = new THREE.Group();
      o.add(tube([[0,-1.6,0],[0,-14,0],[1.5,-17,0],[bot[0]-top[0],-(top[1]-bot[1])+3.6,0]], .45, steel, 30));
      [[0,0],[bot[0]-top[0], bot[1]-top[1]]].forEach(([x,y],k)=>{ const f = fork(steel); if(k===0){ f.rotation.z = Math.PI; } f.position.set(x, y + (k ? 1.9 : -1.9), 0); o.add(f); });
      P("1", o, [top[0], top[1], z], [-8, -2, i ? -8 : 8]);
      P("14", lpin(), [top[0], top[1], z], [-12, 4, i ? -12 : 12]);
      P("14", lpin(), [bot[0], bot[1], z], [-14, -6, i ? -12 : 12]);
    });

    /* ===== eixo transversal (11), bucha (18) ===== */
    const CX = 55, CY = -26;
    { const o = new THREE.Group(); o.add(cylZ(1.75, 72, steel, 0, 0, -9.5)); o.add(box(3.2, 2.4, 6, steel, 0, 0, 26.5)); o.add(cylZ(1.95, 1.5, steel, 0, 0, 15));
      o.add(cylY(.2, 3.6, black, 0, 0, -24)); o.add(cylY(.2, 3.6, black, 0, 0, -46));
      P("11", o, [CX, CY, 0], [0, 0, 0]); }
    P("18", wrap(annZ(2.55, 1.76, 5.3, M.color(0x3d4246, .5, .5), 0, 0, -2.65)), [CX, CY, -14], [0, 0, 8]);
    P("33", wrap(cylY(.3, .9, brass()), sphere(.35, brass(), 0, .55, 0)), [CX, CY+2.55, -14], [0, 6, 8]);
    function brass(){ return M.brass(); }
    /* tirante (9) com cupilha (6) e graxeiro (10) */
    { const o = new THREE.Group(); o.add(annZ(2.8, 1.76, 4, red, 0, 0, -2));
      o.add(mesh(extZ(poly([[-1.4,1.5],[1.4,1.5],[1,8],[-1,8]]), 1, .1), red)); o.children[1].position.z = -1.8;
      o.add(mesh(extZ(poly([[-1.4,1.5],[1.4,1.5],[1,8],[-1,8]]), 1, .1), red)); o.children[2].position.z = .8;
      o.add(cylZ(.5, 3.4, black, 0, 7.4, 0));
      P("9", o, [CX, CY, ZL], [0, 0, -6]); }
    P("6", wrap(cylY(.4, 6.4, steel, 0, 0, 0), torus(.55, .15, steel, "z")), [CX, CY+.2, ZL], [0, 14, -6]);
    P("10", wrap(cylX(.25, .8, M.brass()), sphere(.3, M.brass(), .55, 0, 0)), [CX+2.8, CY, ZL], [6, 0, -6]);
    [ZL+2.15, ZL-2.15].forEach((z,k)=>P("19", annZ(2.6, 1.78, .3, zinc, 0, 0, -.15), [CX, CY, z], [0, 0, k ? -10 : -2]));
    /* luva (12) com braço */
    { const o = new THREE.Group(); o.add(annZ(2.6, 1.78, 14.5, red, 0, 0, -14.5));
      o.add(mesh(extZ(poly([[-1.5,1.5],[1.5,1.5],[1.1,8],[-1.1,8]]), 2.6, .1), red)); o.children[1].position.z = -5.3;
      o.add(cylZ(.5, 2.8, black, 0, 7.4, -4));
      P("12", o, [CX, CY, -30], [0, 0, -18]); }
    P("33", wrap(cylY(.3, .9, M.brass()), sphere(.35, M.brass(), 0, .55, 0)), [CX, CY+2.6, -38], [0, 6, -18]);
    P("19", annZ(2.6, 1.78, .3, zinc, 0, 0, -.15), [CX, CY, -29.7], [0, 0, -12]);
    P("19", annZ(2.6, 1.78, .3, zinc, 0, 0, -.15), [CX, CY, -44.8], [0, 0, -28]);
    P("8", wrap(cylY(.24, 5, steel), torus(.4, .1, steel, "z")), [CX, CY, -46], [0, 0, -34]);

    /* ===== varões horizontais (32) e pinos (14) ===== */
    [[ZL, CY+7.4], [ZR, CY+7.4]].forEach(([z, ry], i) => {
      const a = V(SX, SY-8, z), b = V(CX, ry, z), d = b.clone().sub(a), L = d.length();
      const o = new THREE.Group();
      o.add(cylX(.5, L-9, steel, L/2)); o.add(cylX(.85, 7, steel, L-9));
      [[0, 1], [L, -1]].forEach(([x, s])=>{ const f = fork(steel); f.rotation.z = s>0 ? Math.PI/2 : -Math.PI/2; f.position.x = x + s*1.9; o.add(f); });
      const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(1,0,0), d.normalize());
      P("32", g, [a.x, a.y, a.z], [0, -10, i ? -10 : 4]);
      P("14", lpin(), [a.x, a.y, z], [0, -14, i ? -14 : 8]);
      P("14", lpin(), [b.x, b.y, z], [6, -6, i ? -24 : -10]);
    });

    /* ===== alavancas dos freios: 26 (esquerda, ponta do eixo) e 17 (direita, na luva) ===== */
    const brakeLever = (m, sq) => { const o = new THREE.Group();
      const s = sq ? (()=>{ const sh = rrect(6, 6, 1.4); const h = new THREE.Path(); h.moveTo(-1.6,-1.2); h.lineTo(1.6,-1.2); h.lineTo(1.6,1.2); h.lineTo(-1.6,1.2); h.closePath(); sh.holes.push(h); return sh; })() : disc(3, 2.62);
      const hub = mesh(extZ(s, 3, .1), m); hub.position.z = -1.5; o.add(hub);
      o.add(box(2.4, 1.2, 3, m, 3.4, 1.6, 0)); o.add(box(2.4, 1.2, 3, m, 3.4, -1.6, 0));     /* orelhas do aperto */
      o.add(mesh(extZ(poly([[2.6,1],[11,.8],[11,-.8],[2.6,-1]]), 1.2, .1), m)); o.children[3].position.z = -.6;
      o.add(annZ(1, .45, 1.6, m, 10.6, 0, -.8));
      o.rotation.z = -Math.PI/2.6; return o; };
    const ends = [];
    [[26, 28.5, "21"], [17, -43, "15"]].forEach(([ref, z, fref]) => {
      const lv = brakeLever(red, ref===26);
      P(String(ref), lv, [CX, CY, z], [0, 0, ref===26 ? 12 : -38]);
      const ang = -Math.PI/2.6, c = Math.cos(ang), s = Math.sin(ang);
      const tip = [CX + 10.6*c, CY + 10.6*s];
      [[1.8,-1.2],[1.8,1.2]].forEach(([dx, dz]) => {});
      /* parafusos do aperto, eixo ao longo das orelhas */
      [-1, 1].forEach(k => {
        const lx = 3.4, lzz = k*.9; const wx = CX + lx*c, wy = CY + lx*s;
        const dir = V(-s, c, 0);
        const bo = bolt(dir.clone().negate(), .5, 5, zinc, .85);
        P("16", bo, [wx - s*2.6, wy + c*2.6, z + lzz], [-s*6, c*6, ref===26 ? 12 : -38]);
        P("5", washer(dir, 1.05, .52, .2, zinc), [wx - s*2.25, wy + c*2.25, z + lzz], [-s*4, c*4, ref===26 ? 12 : -38]);
        P("23", washer(dir, .9, .52, .2, dark), [wx + s*2.35, wy - c*2.35, z + lzz], [s*4, -c*4, ref===26 ? 12 : -38]);
        P("7", nut(dir, .5, .9, zinc), [wx + s*2.95, wy - c*2.95, z + lzz], [s*6, -c*6, ref===26 ? 12 : -38]);
      });
      /* haste de ajuste (24) com garfos e contraporca (13) */
      const ty = tip[1] - 1.9, by = tip[1] - 13.5;
      { const f = fork(zinc); P(fref, f, [tip[0], ty, z], [10, -2, ref===26 ? 14 : -40]); }
      P("14", lpin(), [tip[0], tip[1], z], [14, 2, ref===26 ? 14 : -40]);
      P("24", wrap(cylY(.5, 10, steel, 0, -5, 0)), [tip[0], ty+1, z], [10, -6, ref===26 ? 14 : -40]);
      P("13", nut(V(0,1,0), .5, .8, zinc), [tip[0], ty-1.5, z], [13, -6, ref===26 ? 14 : -40]);
      { const f = fork(zinc); P(fref, f, [tip[0], by, z], [10, -10, ref===26 ? 14 : -40]); }
      P("14", lpin(), [tip[0], by-1.9, z], [14, -14, ref===26 ? 14 : -40]);
    });
  }});
