/* alavancas e tirantes da válvula auxiliar */
REG({ id:"97895336-9916-4847-bfcf-ab6b402e5a50",
  onde:"Lado direito do assento, na lateral do compartimento do levante: suporte com pino onde giram as duas alavancas do comando auxiliar; os tirantes descem até os carretéis da válvula auxiliar presa no coletor da válvula de controle.",
  cam:[-.8,.4,-1.4],
  fonte:"A montagem da válvula auxiliar e do suporte das alavancas está no Manual de Serviço Linha 6000, p. 346 a 353 (etapas 1 a 5), mas o texto não traz torque para as peças deste conjunto. Passos pela ordem do desenho do catálogo.",
  alias:{"7":["13","2","10","15","14","11","16","12"]},
  steps:[
    {t:"Suporte", d:"Conjunto suporte auxiliar (13) na lateral do compartimento com quatro parafusos M8 x 20 (2).", refs:["13","2"]},
    {t:"Primeira alavanca", d:"Espaçador (10), arruela (15) e anel trava externo (14) no pino; depois a primeira alavanca (11).", refs:["10","15","14","11"]},
    {t:"Segunda alavanca", d:"Arruela (15), segunda alavanca (11), arruela (15) e calço ABS (16). Pino graxeiro (12) na ponta do pino; engraxe até as alavancas girarem leves.", refs:["15","11","16","12"]},
    {t:"Adaptadores", d:"Adaptadores (4) nas pontas dos carretéis da válvula auxiliar, travados pelas porcas autotravantes M10 (6).", refs:["4","6"]},
    {t:"Tirantes", d:"Tirantes (1 e 3) entre o braço de cada alavanca e o adaptador, com pinos de união (5); contrapinos (8) em cima e (9) embaixo. Regule pelo garfo roscado para o carretel ficar centrado em neutro.", refs:["1","3","5","8","9"]}],
  build(P){
    const red = M.red(), steel = M.steel(), zinc = M.zinc(), black = M.black(), dark = M.dark();
    const cpin = (len) => wrap(cylY(.12, len, steel), torus(.22, .06, steel, "z"));
    /* ===== suporte (13) e parafusos (2) ===== */
    const HB = [[-3.2,3.2],[3.2,3.2],[-3.2,-3.2],[3.2,-3.2]];
    { const o = new THREE.Group();
      const s = rrect(9, 9, 1); HB.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const pl = mesh(extZ(s, .6, .05), dark); pl.position.z = -.6; o.add(pl);
      o.add(cylZ(1.7, .8, dark, 0, 0, -1)); o.add(cylZ(1, 11, steel, 0, 0, -6.4));
      P("13", o, [0, 0, 0], [0, 0, 8]); }
    HB.forEach(([x,y])=>P("2", bolt(V(0,0,1), .4, 2, zinc, .75), [x, y, -.6], [0, 0, -4]));
    P("10", annZ(1.7, 1.02, 2.4, steel, 0, 0, -1.2), [0, 0, -2.6], [0, 0, -6]);
    P("15", annZ(1.6, 1.0, .15, zinc, 0, 0, -.075), [0, 0, -3.9], [0, 0, -9]);
    P("14", wrap(new THREE.Mesh(new THREE.TorusGeometry(1.05, .09, 6, 28, Math.PI*1.8), zinc)), [0, 0, -4.15], [0, 0, -11]);
    /* ===== alavancas (11) ===== */
    const lever = (h) => { const o = new THREE.Group();
      o.add(annZ(1.6, 1.02, 2, red, 0, 0, -1));
      o.add(mesh(extZ(poly([[0,1],[-6.4,.9],[-7,0],[-6.4,-.9],[0,-1]]), .7, .05), black)); o.children[1].position.z = -.35;
      o.add(annZ(.8, .48, .9, black, -6.2, 0, -.45));
      o.add(tube([[.8,1.2,0],[2.4,6,0],[2.4,12,0],[-2,20,0],[-2.4,h,0]], .55, black, 60));
      o.add(box(1.4, 2.8, .5, black, -2.4, h+1.4, 0)); o.add(cylZ(.25, .52, black, -2.4, h+2.2, 0));
      return o; };
    const ZL = [-5.4, -8.2];
    P("11", lever(30), [0, 0, ZL[0]], [0, 0, -14]);
    P("15", annZ(1.6, 1.0, .15, zinc, 0, 0, -.075), [0, 0, -6.6], [0, 0, -17]);
    P("11", lever(26), [0, 0, ZL[1]], [0, 0, -20]);
    P("15", annZ(1.6, 1.0, .15, zinc, 0, 0, -.075), [0, 0, -9.4], [0, 0, -23]);
    P("16", annZ(1.6, 1.0, .25, M.plastic(), 0, 0, -.125), [0, 0, -9.7], [0, 0, -25]);
    P("12", wrap(cylZ(.25, .8, M.brass(), 0, 0, 0), sphere(.3, M.brass(), 0, 0, -.5)), [0, 0, -12.2], [0, 0, -28]);
    /* ===== tirantes (1, 3), pinos (5), contrapinos (8 em cima, 9 embaixo), adaptadores (4), porcas (6) ===== */
    const BOT = -44;
    [["1", ZL[0], 0], ["3", ZL[1], 1]].forEach(([ref, z, i]) => {
      const tx = -6.2, bx = -2.6;
      const o = new THREE.Group();
      const clev = (up) => { const g = new THREE.Group(); g.add(cylY(.6, 2.2, zinc, 0, up ? -2.6 : 2.6, 0)); [-1,1].forEach(k=>g.add(box(1.6, 2.8, .4, zinc, 0, up ? -.4 : .4, k*.65))); return g; };
      o.add(clev(true)); o.add(cylY(.7, 5, zinc, 0, -6, 0)); o.add(hexY(.75, .7, zinc)); o.children[o.children.length-1].position.y = -8.8;
      o.add(tube([[0,-9,0],[0,-30,0],[(bx-tx)*.5,-34,0],[bx-tx,-37,0],[bx-tx,BOT+3.4,0]], .45, steel, 60));
      const c2 = clev(false); c2.position.set(bx-tx, BOT+.6, 0); o.add(c2);
      P(ref, o, [tx, 0, z], [-8, -4, i ? -10 : -4]);
      P("5", wrap(cylZ(.48, 2.2, steel, 0, 0, 0), cylZ(.7, .3, steel, 0, 0, 1.1)), [tx, 0, z], [-14, 0, i ? -10 : -4]);
      P("8", cpin(1.9), [tx, 0, z-1.1], [-14, 4, i ? -14 : -8]);
      P("5", wrap(cylZ(.48, 2.2, steel, 0, 0, 0), cylZ(.7, .3, steel, 0, 0, 1.1)), [bx, BOT, z], [-14, -10, i ? -10 : -4]);
      P("9", cpin(2.5), [bx, BOT, z-1.1], [-14, -14, i ? -14 : -8]);
      { const a = new THREE.Group(); a.add(mesh(extZ(rrect(1.6, 2.4, .5), .5, .05), zinc)); a.children[0].position.z = -.25; a.add(cylZ(.32, .52, black));
        a.add(cylY(.5, 3, zinc, 0, -2.6, 0));
        P("4", a, [bx, BOT, z], [-6, -12, i ? -10 : -4]); }
      P("6", nut(V(0,1,0), .5, .9, zinc), [bx, BOT-3.6, z], [-6, -18, i ? -10 : -4]);
    });
  }});
