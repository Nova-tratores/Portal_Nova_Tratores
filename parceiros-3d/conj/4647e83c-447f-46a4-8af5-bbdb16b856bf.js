/* freio de estacionamento (trava dos pedais) - 6075 P1 */
REG({ id:"4647e83c-447f-46a4-8af5-bbdb16b856bf", modelo:"P1", onde:"No posto do operador, junto ao suporte dos pedais: botão de puxar, tirante e trava que segura os pedais de freio acionados.", cam:[.7,.6,1.2],
  fonte:"O manual de serviço da linha 6000 não traz a montagem da trava de estacionamento; a folga do pedal de freio (20 a 25 mm) é da p. 63. Ordem dos passos segue o desenho do catálogo. Medidas aproximadas pelo desenho e pelos nomes (porcas M8, anel elástico 12 mm, arruela 10,5 x 21 mm).",
  numDesenho:{"A12":"1","A13":"2","A15":"3","A16":"4","A8":"6","A3":"7","A4":"9","A7":"10","A2":"12","A9":"13","A11":"15","A14":"16"},
  steps:[
    {t:"Placa", d:"Fixe a placa de travamento (A12) com os parafusos M6 (A13).", refs:["A12","A13"]},
    {t:"Botão", d:"Passe o tirante (A15) pela placa e prenda o botão (A14) com a porca flangeada (A11).", refs:["A15","A14","A11"]},
    {t:"Trava", d:"Monte a trava (A4) no seu pino com a arruela (A2) e o anel elástico (A9); coloque a arruela (A8) do outro lado.", refs:["A4","A2","A9","A8"]},
    {t:"Pivô e mola", d:"Pivô (A16) na trava, preso com contrapino (A6). Na ponta do tirante: mola (A10), arruela M8 (A7), porca autotravante (A3) e contrapino (A5).", refs:["A16","A6","A10","A7","A3","A5"]},
    {t:"Mola de retorno", d:"Engate a mola da alavanca (A1) entre a trava e a placa.", refs:["A1"]},
    {t:"Conferir", d:"Pise nos freios, puxe o botão: os pedais devem ficar presos. Ao soltar, a mola tem que devolver a trava.", refs:["A14","A4"]}],
  build(P){
    const st = M.steel(), zn = M.zinc(), sp = M.color(0x3d4246,.6,.4);
    { const s = rrect(8, 9, 1); s.holes.push(circle(0,1,.7)); s.holes.push(circle(-2.5,-3,.35)); s.holes.push(circle(2.5,-3,.35));
      const m = mesh(extX(s, .4, .04), st); const o = wrap(m, box(4, 9, .4, st, -2, 0, 4)); P("A12", o, [16,0,0], [6,0,0]); }
    [[-3,2.5],[-3,-2.5]].forEach(([y,z])=>P("A13", bolt(V(-1,0,0), .3, 1.6, zn, .5), [16.9,y,z], [12,0,0]));
    { const o = new THREE.Group(); o.add(rbox(3, 3.4, 6, .8, M.black())); o.add(decal(3, 1, (x,w,h)=>{ x.fillStyle="#fff"; x.font="bold "+Math.round(h*.9)+"px sans-serif"; x.fillText("P", w*.38, h*.85); }, {fallback:0x333333}));
      o.children[1].rotation.y = Math.PI/2; o.children[1].position.x = 1.52;
      P("A14", o, [22,1,0], [18,0,0]); }
    P("A11", nut(V(1,0,0), .4, .8, zn), [19.7,1,0], [12,0,0]);
    P("A15", tube([[20,1,0],[0,1,0],[-6,1,0],[-10,-2,0],[-14,-3,0],[-26,-3,0]], .5, st, 40), [0,0,0], [0,-4,0]);
    { const s = new THREE.Shape(); s.moveTo(-2,4); s.lineTo(3,5); s.lineTo(5,3); s.lineTo(3,-10); s.lineTo(0,-11); s.lineTo(-2,-9); s.lineTo(-2,4);
      s.holes.push(circle(0,2,.65)); s.holes.push(circle(1.4,-8.5,.5));
      const m = mesh(extZ(s, .6, .05), st); const o = wrap(m, box(2.5,2,1.6, st, 4,3.5,.8)); P("A4", o, [-27.4,5.5,-1.4], [-6,4,-8]); }
    P("A2", washer(V(0,0,1), 1.05, .6, .2, zn), [-27.4,7.5,-.6], [-6,4,-3]);
    P("A9", torus(.65, .08, zn, "z"), [-27.4,7.5,-.3], [-6,4,-1]);
    P("A8", washer(V(0,0,1), 1.1, .6, .25, zn), [-27.4,7.5,-1.7], [-6,4,-12]);
    P("A16", wrap(hexX(1.1, 1.8, st), cylZ(.45, 2.8, st)), [-26,-3,0], [-8,-4,0]);
    P("A6", wrap(tube([[0,1.6,0],[0,-1.6,0]], .07, zn, 4)), [-26,-3,1.6], [-8,-4,6]);
    P("A10", rot(spring(.8, .14, 4, 7, sp), 0,0,90), [-27,-3,0], [-14,-4,0]);
    P("A7", washer(V(1,0,0), .85, .43, .16, zn), [-31.2,-3,0], [-18,-4,0]);
    P("A3", nut(V(1,0,0), .42, .8, zn), [-31.8,-3,0], [-21,-4,0]);
    P("A5", wrap(tube([[0,.8,0],[0,-.8,0]], .06, zn, 4)), [-32.5,-3,0], [-24,-4,0]);
    { const s = spring(.55, .1, 5, 14, sp); const g = wrap(s); g.rotation.z = -Math.PI/2.3; P("A1", g, [-24.6,9,-.9], [0,10,-4]); }
  }});
