/* engates 4x4 (alavanca da tração dianteira) - 6075 P1 */
REG({ id:"ce989e33-8c92-4d5a-8bc1-4073f04a10bd", modelo:"P1", onde:"Plataforma do operador, à esquerda do assento: alavanca da tração 4x4 no suporte sobre a caixa, com tirante que desce até o garfo de engate na parte de baixo da transmissão.", cam:[.8,.6,1.1],
  fonte:"O manual de serviço da linha 6000 não traz a montagem dos engates 4x4. A ordem dos passos segue o desenho do catálogo. Medidas aproximadas pelo desenho e pelos nomes (pino elástico 8 x 28, parafusos M6, M8 e M10).",
  numDesenho:{"A1":"1","A17":"4","A2":"6","A3":"7","A8":"8","A15":"9","A11":"10","A5":"11","A9":"14","A20":"16","A16":"17","A13":"19","A7":"20","A14":"21"},
  steps:[
    {t:"Suporte", d:"Fixe o conjunto do suporte 4x4 (A9) com os parafusos flangeados M8 (A10).", refs:["A9","A10"]},
    {t:"Alavanca", d:"Monte a alavanca (A1) com a luva (A2) no eixo do suporte, com o parafuso M6 (A6) e a arruela (A12). Coloque a esfera (A20) e a haste com mola (A4) do posicionador.", refs:["A1","A2","A6","A12","A20","A4"]},
    {t:"Manopla", d:"Rosqueie a manopla (A17) e trave com a porca M10 (A18).", refs:["A17","A18"]},
    {t:"Interruptor", d:"Monte o suporte do interruptor (A16) e o interruptor (A7), que acende a luz de 4x4 no painel.", refs:["A16","A7"]},
    {t:"Tirante", d:"Ligue o tirante (A8) entre a alavanca e o atuador (A19) com pinos (A15), arruelas (A5) e contrapinos (A11). Prenda a placa do atuador com a porca flangeada (A13). Trave o braço no eixo do garfo com o pino elástico (A3).", refs:["A8","A19","A15","A5","A11","A13","A3"]},
    {t:"Tampa", d:"Coloque a tampa 4x4 (A14) na plataforma e confira as duas posições: 2WD e 4WD.", refs:["A14"]}],
  build(P){
    const st = M.steel(), zn = M.zinc(), cs = M.cast(), pt = M.dark();
    /* A9 suporte 4x4 (base fundida com torre) */
    { const o = new THREE.Group();
      const s = rrect(44, 26, 2); const b = mesh(extY(s, 1.2, .2), cs); o.add(b);
      const hs = mesh(extY(rrect(30, 16, 3), 9, .6), cs); hs.position.set(-2,1.2,0); o.add(hs);
      o.add(cylZ(4.2, 8, cs, 14, 6, 0)); o.add(cylZ(3.2, 8.2, M.dark(), 14, 6, 0));
      o.add(box(6, 6, 4, cs, -16, 7, 4));
      P("A9", o, [0,0,0], [0,-6,0]); }
    [[-20,-11],[-20,11],[20,-11],[20,11],[0,-11],[0,11]].forEach(([x,z])=>P("A10", bolt(V(0,-1,0), .4, 1.6, zn, .75), [x,1.7,z], [0,4,0]));
    /* A1 alavanca */
    { const o = new THREE.Group(); o.add(box(4, 2, 3, st, 0, 0, 0)); o.add(tube([[0,1,0],[0,6,0],[2,12,-2],[3,22,-3]], .7, pt, 30));
      P("A1", o, [-16,11,4], [0,12,0]); }
    P("A17", lathe([[0,0],[1.2,0],[2,1.5],[2.2,4],[1.6,5.6],[0,5.8]], M.black(), 28), [-13,33.4,1], [0,22,0]);
    P("A18", nut(V(0,1,0), .5, .8, zn), [-13,33,1], [0,18,0]);
    P("A2", wrap(cylZ(1.6, 5, st), box(1.4, 6, 1.2, st, 0, -3, 0)), [-16,8,8], [0,0,10]);
    P("A6", bolt(V(0,0,-1), .3, 4, zn, .55), [-16,8,10.8], [0,0,18]);
    P("A12", washer(V(0,0,1), .9, .33, .2, zn), [-16,8,10.6], [0,0,15]);
    P("A20", sphere(.5, M.steel()), [-10,8.5,0], [0,10,6]);
    P("A4", wrap(cylX(.35, 5, st, 0,0,0), rot(spring(.45, .08, 3, 8, M.color(0x3d4246,.6,.4)), 0,0,-90)), [-6,8.5,0], [0,10,6]);
    /* interruptor */
    { const o = new THREE.Group(); const s = poly([[0,0],[8,0],[8,1],[2,1],[2,6],[0,6]]); o.add(mesh(extZ(s, 4, .05), st)); P("A16", o, [-8,10.2,-6], [0,8,-10]); }
    { const o = new THREE.Group(); o.add(hexX(1.3, 1.2, M.brass())); o.add(cylX(.6, 1.6, M.brass(), -1.4)); o.add(rbox(3.4, 2.6, 2.4, .5, M.plastic())); o.children[2].position.x = 2.2;
      P("A7", o, [-3,13,-4], [6,8,-12]); }
    /* A8 tirante */
    { const o = new THREE.Group(); o.add(cylY(.5, 36, st)); o.add(box(1.6, 3, 1.4, st, 0, 18, 0)); o.add(box(1.6, 3, 1.4, st, 0, -18, 0)); o.add(box(4, .4, 1.4, st, -2, 6, 0)); o.add(cylY(.75, 7, st, 0, -10, 0));
      P("A8", o, [6,-24,14], [10,-10,10]); }
    [[-5.5],[-42.5]].forEach(([y],i)=>{ P("A15", wrap(cylZ(.45, 3.2, zn), cylZ(.75,.3,zn,0,0,1.7)), [6,y,14], [10,-10+(i?-6:6),16]);
      P("A5", washer(V(0,0,1), .95, .43, .3, zn), [6,y,12.4], [10,-10+(i?-6:6),8]);
      P("A11", wrap(tube([[0,.7,0],[0,-.7,0]], .06, zn, 4)), [6,y,11.8], [10,-10+(i?-6:6),4]); });
    /* A19 atuador (placa de apoio) e A13 porca */
    { const o = new THREE.Group(); o.add(box(5, 5, .5, st)); o.add(box(5, .5, 3, st, 0, 2.5, 1.5)); P("A19", o, [2,-18,14.8], [-8,-10,10]); }
    P("A13", nut(V(0,0,1), .42, .8, zn), [2,-18,15.6], [-8,-10,14]);
    /* braço inferior do garfo: representado pela luva do braço com pino elástico */
    P("A3", cylY(.4, 2.8, zn), [8,-47,14], [10,-24,10]);
    /* A14 tampa 4x4 com marcação */
    { const o = new THREE.Group(); o.add(rbox(18, .8, 12, .4, M.plastic()));
      const d = decal(10, 8, (x,w,h)=>{ x.fillStyle="#ddd"; x.font="bold "+(h*.2)+"px sans-serif"; x.textAlign="center"; x.fillText("4WD", w/2, h*.22); x.fillText("2WD", w/2, h*.95); x.fillRect(w*.47,h*.32,w*.06,h*.4); x.beginPath(); x.moveTo(w*.38,h*.38); x.lineTo(w/2,h*.25); x.lineTo(w*.62,h*.38); x.fill(); }, {fallback:0x555555});
      d.rotation.x = -Math.PI/2; d.position.y = .42; o.add(d);
      P("A14", o, [-16,14,4], [-14,16,0]); }
  }});
