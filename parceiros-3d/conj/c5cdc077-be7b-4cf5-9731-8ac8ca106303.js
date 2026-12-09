/* tirantes e articulações TDP 3 velocidades - 6075 P1 */
REG({ id:"c5cdc077-be7b-4cf5-9731-8ac8ca106303", modelo:"P1", onde:"Lado direito do operador, sobre a carcaça traseira: alavanca de seleção de velocidade da TDP, com tirante até o eixo seletor na caixa da TDP.", cam:[.6,.45,1.3],
  fonte:"O manual de serviço da linha 6000 descreve a TDP de 2 velocidades (p. 287-293) mas não a montagem destes tirantes de 3 velocidades. A ordem dos passos segue o desenho do catálogo. Medidas aproximadas pelo desenho e pelos nomes (arruela 32 x 14 x 3 mm, parafusos M8 e M10).",
  numDesenho:{"A1":"1","A2":"2","A3":"3","A4":"4","A5":"5","A10":"7","A8":"8","A9":"9","A7":"10","A11":"11"},
  steps:[
    {t:"Suporte", d:"Fixe o suporte da TDP (A7) na carcaça com os parafusos flangeados M10 (A5).", refs:["A7","A5"]},
    {t:"Alavanca", d:"Monte a alavanca (A9) no pino do suporte com a arruela (A1) e o parafuso M8 (A3).", refs:["A9","A1","A3"]},
    {t:"Articulação de baixo", d:"Encaixe a articulação (A10) no eixo seletor da caixa da TDP e trave com o pino (A4).", refs:["A10","A4"]},
    {t:"Tirante", d:"Ligue o tirante (A8) entre a alavanca e a articulação com as luvas/pinos de fixação (A6) e os contrapinos (A2).", refs:["A8","A6","A2"]},
    {t:"Manopla", d:"Coloque a manopla (A11) e confira se a alavanca entra nas três posições.", refs:["A11"]}],
  build(P){
    const st = M.steel(), zn = M.zinc(), pt = M.dark(), cs = M.cast();
    { const o = new THREE.Group();
      const s = poly([[-8,-4],[6,-4],[6,4],[10,4],[10,8],[-2,8],[-8,4]]); s.holes.push(circle(0,0,.55)); s.holes.push(circle(3,2,.4));
      o.add(mesh(extZ(s, .6, .08), st));
      const ft = mesh(extY(rrect(16, 6, 1), .6, .05), st); ft.position.set(0,-4.6,-3); o.add(ft);
      o.add(box(.6, 7, 4, st, -6, 0, -2));
      o.add(cylZ(.8, 4, st, 0, 0, 2.3));
      P("A7", o, [0,0,0], [0,0,-8]); }
    [[-5],[5]].forEach(([x])=>P("A5", bolt(V(0,-1,0), .5, 2.5, zn, .9), [x,-3.4,-3], [0,-10,-8]));
    /* A9 alavanca com cubo */
    { const o = new THREE.Group(); o.add(cylZ(1.6, 2.6, st)); o.add(box(1.4, 7, 1, st, 0, -4, 0)); o.add(cylZ(.9, 1.4, st, 0, -7.6, 0));
      o.add(tube([[0,1,0],[1,10,1],[4,24,4],[5,38,4],[5,46,4]], .65, pt, 40));
      P("A9", o, [0,0,2.8], [0,0,8]); }
    P("A1", washer(V(0,0,1), 1.6, .7, .3, zn), [0,0,4.3], [0,0,14]);
    P("A3", bolt(V(0,0,-1), .4, 1.6, zn, .7), [0,0,4.5], [0,0,18]);
    { const k = lathe([[0,0],[1.4,0],[2.3,2],[2.4,4],[1.6,5.6],[0,6]], M.black(), 28); P("A11", k, [5,46.5,6.8], [0,10,0]); }
    /* A8 tirante em Z com forquilhas */
    { const o = new THREE.Group();
      o.add(tube([[0,-1.5,0],[0,-8,0],[3,-12,0],[3,-26,0]], .55, st, 30));
      const fk = (y) => { const g = new THREE.Group(); g.add(box(2,2.4,2.2, st, 0, 0, 0)); g.add(box(2, 2.4, .4, st, 0, y>0?2.2:-2.2, .9)); g.add(box(2, 2.4, .4, st, 0, y>0?2.2:-2.2, -.9)); return g; };
      const a = fk(1); o.add(a); const b = fk(-1); b.position.set(3,-27,0); o.add(b);
      P("A8", o, [0,-9.8,2.8], [6,-4,8]); }
    P("A6", wrap(cylZ(.45, 3, zn), cylZ(.75, .3, zn, 0, 0, 1.6)), [0,-7.6,2.8], [10,-4,12]);
    P("A6", wrap(cylZ(.45, 3, zn), cylZ(.75, .3, zn, 0, 0, 1.6)), [3,-39,2.8], [10,-6,12]);
    P("A2", wrap(tube([[0,.7,0],[0,-.7,0]], .06, zn, 4)), [0,-7.6,1.1], [10,-4,4]);
    P("A2", wrap(tube([[0,.7,0],[0,-.7,0]], .06, zn, 4)), [3,-39,1.1], [10,-6,4]);
    /* A10 articulação de baixo */
    { const o = new THREE.Group(); o.add(cylZ(1.8, 3.4, cs)); o.add(tube([[0,0,0],[1.5,3,0],[0,6,0],[0,8.5,0]], .9, cs, 20)); o.add(cylZ(1, 2, cs, 0, 8.5, 0));
      P("A10", o, [3,-47.5,0], [4,-10,0]); }
    P("A4", cylX(.4, 3.2, zn), [3,-47.5,0], [10,-14,0]);
  }});
