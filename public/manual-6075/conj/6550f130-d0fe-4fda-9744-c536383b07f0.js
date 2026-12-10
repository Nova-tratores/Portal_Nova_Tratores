/* tirantes da tração dianteira (4x4) */
REG({ id:"6550f130-d0fe-4fda-9744-c536383b07f0",
  onde:"Junto ao assento, sob a plataforma (posição provável): suporte com pino onde gira a luva da alavanca 4x4; o tirante desce até o atuador no eixo de engate da tração, na carcaça da transmissão.",
  cam:[-1,.35,-1.3],
  fonte:"O Manual de Serviço não traz a montagem destes tirantes (só cita o indicador verde de 4WD engatado no painel, p. 367). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte", d:"Suporte (12) preso sob a plataforma, com o pino para fora.", refs:["12"]},
    {t:"Trava de posição", d:"Mola (13) e esfera de aço (1) no furo da luva; elas encaixam nos furos do suporte e seguram a alavanca em 2x4 ou 4x4.", refs:["13","1"]},
    {t:"Luva no pino", d:"Luva (8) no pino do suporte, arruela (4) e anel trava externo (18). Pino graxeiro (6) na luva.", refs:["8","4","18","6"]},
    {t:"Alavanca", d:"Alavanca (11) no ressalto quadrado da luva, presa pelo parafuso M6 x 40 (10) com a arruela (3). Porca flangeada (14) na ponta da alavanca.", refs:["11","10","3","14"]},
    {t:"Atuador", d:"Atuador (7) no eixo de engate da tração, travado pelo pino elástico 8 x 28 (16).", refs:["7","16"]},
    {t:"Tirante", d:"Tirante (15) entre a luva e o atuador, pinos (5) com arruelas (17) e contrapinos (2) nas duas pontas. Regule a luva roscada do tirante para a alavanca engatar por completo.", refs:["15","5","17","2"]},
    {t:"Interruptor", d:"Suporte do interruptor (9) ao lado do tirante; a chapa soldada no tirante aciona o interruptor que acende o indicador 4WD.", refs:["9"]}],
  build(P){
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), black = M.black(), dark = M.dark();
    const ZC = -3.4;
    /* ===== suporte (12) ===== */
    { const o = new THREE.Group();
      const s = rrect(22, 6, .8, 9, 0); s.holes.push(circle(14, 1, .55)); s.holes.push(circle(4, -1.5, .55));
      const pl = mesh(extY(s, .6), dark); pl.position.set(0, 3.6, 2.4); o.add(pl);
      const up = mesh(extZ(rrect(6, 7.2, .6, 0, 0), .8), dark); up.position.z = -.4; o.add(up);
      o.add(box(6, .8, 3, dark, 0, 3.2, 1.2));
      o.add(cylZ(2.2, 1, dark, 0, 0, -.9)); o.add(cylZ(1.25, 9.4, steel, 0, 0, -5.8));
      [[3,1.8],[3,-1.8]].forEach(([x,y])=>o.add(cylZ(.4, .1, black, x*.9, y, -.46)));
      P("12", o, [0, 0, 0], [6, 0, 6]); }
    P("1", sphere(.4, steel), [2.7, 0, -1.5], [6, 0, 2]);
    P("13", rot(spring(.38, .07, 2.4, 8, steel), 90, 0, 0), [2.7, 0, -1.9], [6, 0, -1]);
    /* ===== luva (8) ===== */
    { const o = new THREE.Group();
      o.add(annZ(2.3, 1.27, 4.4, red, 0, 0, -4.4));
      o.add(cylZ(.8, 4, red, 2.7, 0, -2.2));
      o.add(box(2.6, 2.6, 2.4, red, -1, 3.2, -2.4));
      o.add(mesh(extZ(poly([[-1,1],[-15,1],[-15.6,0],[-15,-3.6],[-13,-3.6],[-13,-1.4],[-1,-1.4]]), 1.6, .15), red)); o.children[3].position.z = -3;
      o.add(cylZ(.5, 1.8, black, -14, -2.6, -2.2));
      P("8", o, [0, 0, -1.2], [-4, 0, -6]); }
    P("4", annZ(2, 1.0, .2, zinc, 0, 0, -.1), [0, 0, -5.8], [-4, 0, -12]);
    P("18", wrap(new THREE.Mesh(new THREE.TorusGeometry(1.0, .09, 6, 28, Math.PI*1.8), zinc)), [0, 0, -6.2], [-4, 0, -15]);
    P("6", wrap(cylZ(.25, .8, M.brass()), sphere(.3, M.brass(), 0, 0, -.5)), [-6, 0, -4.6], [-6, -2, -14]);
    /* ===== alavanca (11), parafuso (10), arruela (3), porca (14) ===== */
    { const o = new THREE.Group();
      const s = rrect(9, 3, .6, -3, 0); const h = new THREE.Path(); h.moveTo(-.65,-.65); h.lineTo(.65,-.65); h.lineTo(.65,.65); h.lineTo(-.65,.65); h.closePath(); s.holes.push(h);
      const f = mesh(extY(s, .7, .05), black); o.add(f);
      o.add(box(.8, 3, 3, black, -7.1, 1.1, 0));
      o.add(tube([[-7.1,2.4,0],[-7.1,14,0],[-6,22,0],[-3,30,0],[-2.6,34,0]], .8, black, 60));
      o.add(cylY(.55, 2.4, steel, -2.6, 35, 0));
      P("11", o, [-1, 4.5, -3.6], [0, 12, -8]); }
    P("10", bolt(V(0,-1,0), .3, 4, zinc, .55), [-1, 5.6, -3.6], [0, 24, -8]);
    P("3", annY(1.1, .32, .15, zinc), [-1, 5.25, -3.6], [0, 19, -8]);
    P("14", wrap(lathe([[0,0],[1.2,0],[1.2,.4],[.9,.5],[.9,1.6],[0,1.6]], M.plastic(), 6)), [-3.6, 40.5, -3.6], [0, 34, -8]);
    /* ===== tirante (15) ===== */
    const TX = -14.2, TY = -2.6, BY = -58;
    { const o = new THREE.Group();
      const clev = (y, up) => { const g = new THREE.Group(); g.add(cylY(.75, 2.4, zinc, 0, up ? -2.8 : 2.8, 0)); [-1,1].forEach(k=>g.add(box(2, 3, .45, zinc, 0, up ? -.6 : .6, k*1.1))); g.position.y = y; return g; };
      o.add(clev(0, true)); o.add(clev(BY-TY, false));
      o.add(cylY(.45, 22, steel, 0, -15, 0)); o.add(cylY(.85, 9, steel, 0, -32, 0)); o.add(hexY(.9, 1, zinc)); o.children[o.children.length-1].position.y = -27;
      o.add(cylY(.45, 15, steel, 0, -44, 0));
      o.add(mesh(extZ(poly([[0,-20],[-6,-18.6],[-7,-17.6],[0,-19]]), .5), steel)); o.children[o.children.length-1].position.z = -.25;
      P("15", o, [TX, TY, ZC], [-10, -6, -10]); }
    [[TY, -10], [BY, -16]].forEach(([y, ex], i)=>{
      P("5", wrap(cylZ(.45, 4, steel, 0, 0, 0), cylZ(.7, .3, steel, 0, 0, -2.1), cylY(.13, 1.2, black, 0, 0, 1.6)), [TX, y, ZC], [ex, i ? -8 : -4, -16]);
      P("17", annZ(.95, .45, .3, zinc, 0, 0, -.15), [TX, y, ZC+1.5], [ex, i ? -8 : -4, -6]);
      P("17", annZ(.95, .45, .3, zinc, 0, 0, -.15), [TX, y, ZC+1.85], [ex, i ? -8 : -4, -3]);
      P("2", wrap(cylY(.12, 2.5, steel), torus(.25, .07, steel, "z")), [TX, y, ZC+2.3], [ex, i ? -8 : -4, 2]); });
    /* ===== suporte do interruptor (9) ===== */
    { const o = new THREE.Group();
      const s = rrect(6, 7, .6); [[-2,2.4],[2,2.4],[-2,-2.4],[2,-2.4]].forEach(([a,b])=>s.holes.push(circle(a,b,.35)));
      o.add(mesh(extX(s, .5), dark));
      const t = rrect(6, 3, .5, -3, -1.4); t.holes.push(circle(-2.5, -1.4, .7)); t.holes.push(circle(-4.5, -1.4, .4));
      const tm = mesh(extZ(t, .5), dark); tm.position.set(0, 0, 0); tm.rotation.y = 0; o.add(tm);
      o.add(cylX(.65, 1.6, M.plastic(), -2.4, -1.4, .9)); o.children[o.children.length-1].rotation.z = 0;
      P("9", o, [TX-4.4, -21, ZC+1], [-10, 0, 6]); }
    /* ===== atuador (7) e pino elástico (16) ===== */
    { const o = new THREE.Group(), m = M.cast();
      o.add(annZ(1.9, 1.1, 3, m, 0, 0, -3.4));
      o.add(mesh(extZ(poly([[0,1.2],[8,.9],[8.6,0],[8,-.9],[0,-1.4]]), .9, .1), m)); o.children[1].position.z = -.45;
      o.add(annZ(.9, .45, 1, m, 8, 0, -.5));
      P("7", o, [TX-8, BY, ZC], [-8, -14, -6]); }
    P("16", wrap(cylY(.4, 2.8, steel), cylY(.2, 2.9, black)), [TX-8, BY+1.9, ZC-1.9], [-8, -8, -6]);
  }});
