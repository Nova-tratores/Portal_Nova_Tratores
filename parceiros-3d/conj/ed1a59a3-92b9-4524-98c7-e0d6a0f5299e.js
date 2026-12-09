/* articulações de freio - 6075 P1 */
REG({ id:"ed1a59a3-92b9-4524-98c7-e0d6a0f5299e", modelo:"P1", onde:"Debaixo da plataforma do operador: luvas no eixo dos pedais de freio, eixo de articulação transversal e tirantes que levam o movimento até as alavancas dos freios na carcaça traseira; o cabo do freio de mão chega na alavanca esquerda.", cam:[.9,.5,1.2],
  fonte:"Folga livre do pedal de freio 20 a 25 mm, ajustada pela conexão telescópica dos pedais (Manual de Serviço Linha 6000, p. 63). Remoção das conexões de atuação do freio: p. 281. O manual não traz a ordem de montagem destas articulações; os passos seguem o desenho. O traçado dos tirantes e o comprimento são aproximados.",
  numDesenho:{"A6":"4","A13":"14"},
  steps:[
    {t:"Luvas dos pedais", d:"No eixo dos pedais: bucha (A7), eixo espaçador (A16), luva pivotante do freio esquerdo (A10) e do direito (A12) com as buchas sinterizadas (A14, A28), arruelas (A1) e anel trava (A6). Coloque os pinos graxeiros (A9).", refs:["A7","A16","A10","A12","A14","A28","A1","A6","A9"]},
    {t:"Conectores", d:"Monte os conectores da ligação do freio esquerdo (A17) e direito (A5) nos braços das luvas.", refs:["A17","A5"]},
    {t:"Eixo de articulação", d:"Instale o eixo transversal (A11) com o eixo de articulação (A18), a arruela grande (A13) e a cupilha (A15). Ligue a ligação vertical (A2) do conector esquerdo ao braço do eixo.", refs:["A11","A18","A13","A15","A2"]},
    {t:"Alavancas dos freios", d:"Alavanca de atuação do freio direito (A3) e alavanca de freio esquerda (A25), presas com parafusos M10 x 30 (A20), arruelas de mola (A21) e arruelas de pressão (A19).", refs:["A3","A25","A20","A21","A19"]},
    {t:"Tirantes", d:"Ligação horizontal (A8) do lado direito e ligação de giro (A29) do lado esquerdo, com forquilhas (A31, A22), porcas M10 x 1,25 (A26), pinos de bloqueio (A4) e contrapinos (A27).", refs:["A8","A29","A31","A22","A26","A4","A27"]},
    {t:"Cabo do freio de mão", d:"Prenda o cabo (A24) com o parafuso M10 x 55 (A30) e a porca de nylon (A23).", refs:["A24","A30","A23"]},
    {t:"Regular", d:"Gire as forquilhas até a folga livre dos pedais de freio ficar entre <em>20 e 25 mm</em> (p. 63), igual nos dois pedais. Trave as porcas (A26).", refs:["A31","A22","A26"]}],
  build(P0){ const P = (r,o,b,f) => P0(r,o,[b[0]-42,b[1]+18,b[2]-2],f);
    const st = M.steel(), zn = M.zinc(), cs = M.cast(), br = M.bronze();
    /* eixo dos pedais em Z, x=0 y=0 (o eixo pertence ao suporte da direção) */
    P("A7", cylZ(1.6, 2.5, br), [0,0,-8], [0,0,10]);
    P("A16", cylZ(1.75, 8, st), [0,0,-13], [0,0,4]);
    const sleeve = (zc, ref, bush, bref) => { const o = new THREE.Group(); o.add(cylZ(2.4, 5, cs)); o.add(mesh(extZ(poly([[-1.4,0],[1.4,0],[1.1,-11],[-1.1,-11]]), 1.6, .1), cs)); o.children[1].position.z = -.8;
      P(ref, o, [0,0,zc], [0,-4,ref==="A10"?-6:-12]);
      P(bref, cylZ(1.8, bush, br), [0,0,zc], [0,6,ref==="A10"?-6:-12]); };
    sleeve(-19.5, "A10", 4, "A14"); sleeve(-25.5, "A12", 2.5, "A28");
    P("A9", wrap(hexY(.5, .5, zn), sphere(.35, zn, 0, .55, 0)), [0,2.6,-19.5], [0,8,-6]);
    P("A9", wrap(hexY(.5, .5, zn), sphere(.35, zn, 0, .55, 0)), [0,2.6,-25.5], [0,8,-12]);
    P("A1", washer(V(0,0,1), 2.2, 1.43, .25, zn), [0,0,-28.2], [0,0,-18]);
    P("A6", torus(1.45, .1, zn, "z"), [0,0,-28.6], [0,0,-22]);
    /* conectores nos braços */
    const conn = () => wrap(box(2.4, 2.4, 2.6, st), cylZ(.5, 3.2, zn));
    P("A17", conn(), [0,-11,-19.5], [-6,-6,-6]);
    P("A5", conn(), [0,-11,-25.5], [6,-6,-12]);
    /* lado esquerdo: ligação vertical até o eixo de articulação */
    P("A2", wrap(cylY(.6, 36, st), box(1.6,2.4,1.4,st,0,18,0), box(1.6,2.4,1.4,st,0,-18,0)), [0,-30,-19.5], [-10,-8,-6]);
    P("A18", wrap(cylZ(2, 52, st), box(3,10,1.6,cs,0,4,-25), box(3,10,1.6,cs,0,4,25)), [0,-48,4], [-14,-14,0]);
    P("A11", cylZ(1.2, 58, st), [0,-48,4], [-14,-20,0]);
    P("A13", washer(V(0,0,1), 2.86, 1.77, .1, zn), [0,-48,-22.2], [-14,-14,-10]);
    P("A15", cylY(.4, 6.3, zn), [0,-48,-23.5], [-14,-20,-14]);
    P("A15", cylY(.4, 6.3, zn), [0,-48,32.5], [-14,-20,14]);
    /* alavancas dos freios na carcaça traseira */
    const lever = () => { const o = new THREE.Group(); o.add(cylZ(2.2, 3, cs)); o.add(mesh(extZ(poly([[-1.6,0],[1.6,0],[1,14],[-1,14]]), 1.4, .1), cs)); o.children[1].position.z = -.7; return o; };
    { const o = lever(); o.rotation.z = Math.PI*.5; P("A3", o, [86,-56,-25.5], [8,0,-8]); }
    { const o = lever(); o.rotation.z = Math.PI*.5; P("A25", o, [86,-56,29], [8,0,8]); }
    [[86,-56,-27.5,-1],[86,-56,31,1]].forEach(([x,y,z,s])=>{ P("A20", bolt(V(0,0,-s), .5, 3, zn, .9), [x,y+1.8,z+s*.8], [12,0,s*12]);
      P("A21", torus(.65,.12, zn, "z"), [x,y+1.8,z+s*.4], [12,0,s*9]);
      P("A19", washer(V(0,0,s), 1, .52, .2, zn), [x,y+1.8,z+s*.2], [12,0,s*7]); });
    /* tirante direito: ligação horizontal até a alavanca direita */
    P("A8", wrap(tube([[0,0,0],[3,-12,0],[10,-30,0],[30,-40,0],[64,-44,0]], .6, st, 40)), [0,-11,-25.5], [0,-16,-10]);
    P("A26", nut(V(1,0,0), .5, .8, zn), [65,-55,-25.5], [4,-16,-10]);
    P("A31", wrap(box(3,2.4,2.4,st,0,0,0), box(3,2.4,.4,st,2.6,0,1), box(3,2.4,.4,st,2.6,0,-1)), [68,-55.5,-25.5], [6,-16,-10]);
    P("A4", cylZ(.5, 3.2, zn), [71.5,-55.5,-25.5], [10,-16,-14]);
    P("A27", wrap(tube([[0,.7,0],[0,-.7,0]], .06, zn, 4)), [71.5,-55.5,-27.4], [10,-16,-18]);
    /* tirante esquerdo: ligação de giro (rosca dir/esq) do eixo de articulação até a alavanca esquerda */
    P("A29", wrap(tube([[0,0,0],[30,-4,0],[62,-8,0]], .5, st, 30), hexX(.8, 1.4, st).translateX(31).translateY(-4)), [6,-44,29], [0,-10,12]);
    P("A26", nut(V(1,0,0), .5, .8, zn), [69,-52,29], [4,-10,12]);
    P("A22", wrap(box(3,2.4,2.4,st,0,0,0), box(3,2.4,.4,st,2.6,0,1), box(3,2.4,.4,st,2.6,0,-1)), [71,-52.5,29], [8,-10,12]);
    P("A4", cylZ(.5, 3.2, zn), [74.5,-52.5,29], [10,-10,16]);
    P("A27", wrap(tube([[0,.7,0],[0,-.7,0]], .06, zn, 4)), [74.5,-52.5,30.9], [10,-10,20]);
    /* cabo do freio de mão */
    { const o = new THREE.Group(); o.add(tube([[0,0,0],[-10,-2,0],[-46,-2,0],[-82,0,-18],[-88,10,-50],[-89,24,-54]], .4, M.black(), 60));
      o.add(cylY(.7, 5, zn, 0, -2, 0)); o.add(box(5, 1, 3, st, 0, 2, 0)); o.add(cylY(.3, 6, zn, 0, -7, 0));
      P("A24", o, [84,-50,32], [10,14,8]); }
    P("A30", bolt(V(0,0,-1), .5, 5.5, zn, .9), [84,-48,34.5], [10,14,16]);
    P("A23", wrap(nut(V(0,0,1), .5, .9, zn), cylZ(.75,.4,M.plastic(),0,0,-.5)), [84,-48,29], [10,14,0]);
  }});
