/* tirantes frente e ré (reversor) - 6075 P1 */
REG({ id:"6c9bd7ef-4ae3-4f0a-a1ce-041446b8444d", modelo:"P1", onde:"Alavanca do reversor (frente e ré) ao lado da coluna de direção; o eixo desce pela plataforma (com fole) até o suporte e as articulações na tampa da caixa de câmbio.", cam:[1,.45,1.1],
  fonte:"O manual de serviço da linha 6000 não traz a montagem da alavanca do reversor; a ordem dos passos segue o desenho do catálogo. Medidas aproximadas pelo desenho e pelos nomes (parafusos M10, pino elástico 8 x 35, pino 6,35 x 30).",
  numDesenho:{"A2":"1","A1":"2","A4":"3","A3":"4","A6":"5","A5":"7","A8":"9","A10":"10","A18":"11","A9":"13","A14":"15","A17":"17","A16":"19","A15":"20"},
  steps:[
    {t:"Suporte", d:"Fixe o suporte (A6) na tampa da caixa com os parafusos flangeados M10 (A5).", refs:["A6","A5"]},
    {t:"Alavanca vertical", d:"Passe a alavanca vertical (A3) pelo suporte e prenda a ligação de acionamento (A8) com o pino cilíndrico (A13), arruelas (A19) e porca (A20).", refs:["A3","A8","A13","A19","A20"]},
    {t:"Articulação", d:"Ligue a articulação (A9) entre a ligação de acionamento e o excêntrico (A2) usando a junta esférica (A18), a porca de nylon (A12), o parafuso M10 x 45 (A17) e a arruela (A7).", refs:["A9","A18","A12","A17","A7"]},
    {t:"Excêntrico", d:"Trave o excêntrico externo (A2) no eixo do reversor com o pino elástico (A1). Pino (A11) e contrapino (A14) na outra ponta da articulação.", refs:["A2","A1","A11","A14"]},
    {t:"Alavanca de mão", d:"Coloque o fole (A16) na plataforma, monte a alavanca manual (A4) no topo com o pino deslizante (A10) e encaixe a manopla (A15).", refs:["A16","A4","A10","A15"]},
    {t:"Conferir", d:"Com o motor desligado, passe de frente para neutro e ré: a alavanca deve encaixar nas três posições sem forçar.", refs:["A4","A2"]}],
  build(P){
    const st = M.steel(), zn = M.zinc(), pt = M.dark();
    /* A6 suporte (perfil U alto) */
    { const o = new THREE.Group(); o.add(box(4, 40, .5, st, 0, 0, 2)); o.add(box(4, 40, .5, st, 0, 0, -2)); o.add(box(.5, 40, 4.5, st, -2, 0, 0));
      const s = rrect(12, 10, 1.2); [[-4,-3],[4,-3],[-4,3],[4,3]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      const f = mesh(extY(s, .6, .05), st); f.position.y = -20.6; o.add(f);
      const ar = mesh(extZ(poly([[0,0],[8,6],[8,9],[0,7]]), .5), st); ar.position.set(-2,12,2.3); o.add(ar);
      P("A6", o, [0,0,0], [0,-6,0]); }
    [[-4,-3],[4,-3],[-4,3],[4,3]].forEach(([x,z])=>P("A5", bolt(V(0,-1,0), .5, 2.5, zn, .9), [x,-19.4,-z], [0,-12,0]));
    /* A3 alavanca vertical */
    P("A3", wrap(cylY(1.1, 76, st, 0, 0, 0), cylY(1.3, .8, st, 0, 22, 0)), [0,22,0], [0,10,0]);
    P("A16", lathe([[4.5,0],[4.5,.8],[3.6,1.6],[3.6,2.4],[2.6,3.2],[2.6,4],[1.6,4.8],[1.2,6],[0,6]].map(([r,y])=>[r,y]), M.rubber(), 28), [0,40,0], [0,26,0]);
    /* A4 alavanca manual + A15 manopla */
    { const o = new THREE.Group(); o.add(cylY(1.5, 3.4, st)); o.add(tube([[0,1,0],[3,4,-2],[12,10,-6],[18,12,-8]], .7, pt, 30));
      P("A4", o, [0,61,0], [0,16,0]); }
    { const k = lathe([[0,0],[1.1,0],[1.6,3],[1.9,7],[1.4,9.5],[0,9.8]], M.black(), 28); k.quaternion.setFromUnitVectors(V(0,1,0), V(6,2,-2).normalize());
      P("A15", k, [17.5,72.8,-7.8], [8,20,-4]); }
    P("A10", cylZ(.32, 3, zn), [0,61,0], [-4,16,6]);
    P("A14", wrap(tube([[0,.8,0],[0,-.8,0]], .06, zn, 4)), [0,61,1.8], [-4,16,10]);
    /* A8 ligação de acionamento (braço no pé da alavanca) */
    { const o = new THREE.Group(); o.add(cylY(1.8, 4, st)); o.add(box(12, 1, 2.4, st, 6, 0, 0)); o.add(cylY(1.2, 2.4, st, 12, 0, 0));
      P("A8", o, [0,-14,0], [0,0,-10]); }
    P("A13", wrap(cylZ(.6, 6, zn), cylZ(.9,.5,zn,0,0,3.1)), [0,-14,0], [-8,0,-14]);
    P("A19", washer(V(0,0,1), .95, .43, .3, zn), [0,-14,-2.6], [-8,0,-18]);
    P("A20", nut(V(0,0,1), .42, .66, zn), [0,-14,-3.2], [-8,0,-21]);
    /* A18 junta esférica, A9 articulação, A12 porca */
    P("A18", wrap(sphere(1.3, st), cylY(.5, 2.6, st, 0, 1.6, 0), cylX(.5, 3, st, -2, 0, 0)), [12,-16,0], [6,-6,-10]);
    P("A12", wrap(nut(V(0,1,0), .5, .9, zn), cylY(.75,.4, M.plastic(), 0,.6,0)), [12,-12.8,0], [6,0,-10]);
    P("A9", wrap(cylX(.7, 20, st, 0,0,0), box(2.4,2.4,2,st,10.5,0,0)), [3,-16,0], [-6,-10,-10]);
    P("A11", wrap(cylZ(.5, 4, zn), cylZ(.8,.4,zn,0,0,2.2)), [-8,-16,0], [-14,-10,-4]);
    P("A7", washer(V(0,0,1), 1.2, .5, .5, zn), [-8,-16,-2.3], [-14,-10,-12]);
    P("A19", washer(V(0,0,1), .95, .43, .3, zn), [-8,-16,1.6], [-14,-10,8]);
    /* A2 excêntrico externo + A1 pino elástico + A17 parafuso */
    { const o = new THREE.Group(); o.add(cylZ(2, 4, cast())); o.add(mesh(extZ(poly([[-1.4,0],[1.4,0],[1,7],[-1,7]]), 1.6, .1), cast())); o.children[1].rotation.z = Math.PI*.5; o.children[1].position.z = -.8;
      P("A2", o, [-8,-16,-4], [-14,-14,-6]); }
    function cast(){ return M.cast(); }
    P("A1", rot(cylY(.4, 3.5, zn), 0,0,0), [-8,-14,-4], [-14,-8,-6]);
    P("A17", bolt(V(0,0,-1), .5, 4.5, zn, .9), [-8,-16,-6.6], [-14,-14,-14]);
  }});
