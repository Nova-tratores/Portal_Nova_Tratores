/* sensores */
REG({ id:"3cc3627e-7d8b-4542-bf23-9ae107e1c7b6",
  onde:"Espalhados pelo trator, mostrados nas posições aproximadas em volta do motor: indicador de restrição no filtro de ar, sensores de temperatura, pressão do óleo e fase no motor, sensor do acelerador junto à bomba e boia de nível no topo do tanque de combustível (atrás do motor).",
  cam:[-.9,.7,-1.1],
  fonte:"Torque do sensor de temperatura (latão): tabela de torques do motor, Manual de Serviço Linha 6000, p. 79. Lista de sensores no chicote: p. 358. Demais passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Indicador de restrição", d:"Indicador de restrição (1) rosqueado na saída do filtro de ar; ele avisa quando o filtro está obstruído.", refs:["1"]},
    {t:"Pressão do óleo", d:"Interruptor da pressão do óleo (2) no bloco, na galeria de óleo.", refs:["2"]},
    {t:"Sensor de temperatura", d:"Sensor de temperatura (3) com arruela de cobre nova (4). Torque do sensor de temperatura (latão): <em>27 +/- 3</em> Nm.", refs:["3","4"]},
    {t:"Sensor de fase", d:"Sensor de fase (9) na tampa da distribuição, preso pela orelha.", refs:["9"]},
    {t:"Sensor do acelerador", d:"Sensor de posição do acelerador (8) no seu suporte; ligue o conector do chicote do motor.", refs:["8"]},
    {t:"Nível de combustível", d:"Sensor de nível (7) no topo do tanque com seis parafusos M5x15 (6) e arruelas de pressão (5), apertados em cruz.", refs:["7","6","5"]}],
  build(P){
    const T = THREE, zn = M.zinc(), br = M.brass(), bk = M.plastic(), st = M.steel();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    /* 1 indicador de restrição (vertical) */
    { const o = G(cylY(1.9, 2.4, M.color(0x2b2e31,0,.6), 0, 1.6, 0), cylY(1.5, .2, M.color(0xd9e2e8,.1,.1), 0, 2.85, 0), cylY(.6, 1.0, bk, 0, 0, 0));
      o.add(box(1.4, .2, .6, M.red(), 0, 2.0, 1.8));
      P("1", o, [-72,46,8], [0,10,0]); }
    /* 2 interruptor da pressão do óleo (eixo -Z, rosca entrando no bloco) */
    { const o = G(cylZ(.45, 1.2, br, 0, 0, .6), hexZ(1.2, 1.0, br), cylZ(1.1, 1.4, br, 0, 0, -1.2), cylZ(.25, .8, br, 0, 0, -2.3)); o.children[1].position.z = -.4;
      P("2", o, [-12,-6,-14.5], [0,0,-10]); }
    /* 3 sensor de temperatura (latão), sonda longa para baixo; 4 arruela de cobre */
    { const o = G(cylY(.45, 4.2, br, 0, -2.1, 0), cylY(.55, 1.2, br, 0, -.6, 0), hexY(1.15, .9, br), cylY(.8, 1.4, bk, 0, 1.15, 0), box(1.2, 1.0, .8, bk, 0, 2.2, 0));
      o.children[2].position.y = .45;
      P("3", o, [-36,22,2], [0,14,0]); }
    P("4", annY(.95, .55, .15, M.copper()), [-36,21.85,2], [0,8,0]);
    /* 9 sensor de fase: corpo com orelha e conector */
    { const s = rrect(4.2, 1.8, .9, .9, 0); s.holes.push(circle(2.2,0,.35));
      const o = G(cylX(.9, 2.2, bk, -1.1, 0, 0), place(mesh(extX(s, .4), bk), 0, 0, 0), box(1.6, 2.4, 1.6, bk, .9, 0, -1.2), cylX(.4, .8, M.dark(), -2.5, 0, 0));
      P("9", o, [-40,4,-9], [-10,0,0]); }
    /* 8 sensor do acelerador com rabicho */
    { const o = G(cylZ(1.7, 1.5, bk, 0, 0, 0), box(1.4, 1.6, 1.4, bk, 1.6, .6, 0), cylZ(.3, 1.2, st, 0, 0, 1.3));
      { const s = rrect(5, 1.5, .7, 0, 0); s.holes.push(circle(-1.9,0,.3)); s.holes.push(circle(1.9,0,.3)); o.add(place(mesh(extZ(s, .3), bk), 0, 0, -.9)); }
      o.add(tube([[2.2,.6,0],[4,0,0],[5,-4,0],[3,-9,0],[4,-14,0]], .3, M.hose()));
      o.add(box(1.6, 2.6, 1.4, bk, 4, -15.3, 0));
      const [g,c] = C(o); P("8", g, [-18+c[0],12+c[1],-19], [0,0,-12]); }
    /* 7 sensor de nível do tanque: flange, tubos, boia e saídas */
    const FX = 62, FY = 30, FZ = 0;
    { const o = new T.Group();
      const f = new T.Shape(); f.absarc(0,0,5.6,0,Math.PI*2,false); for(let k=0;k<6;k++){ const a = k/6*Math.PI*2; f.holes.push(circle(Math.cos(a)*4.6, Math.sin(a)*4.6, .3)); }
      o.add(mesh(extY(f, .35), st));
      o.add(tube([[-1.5,.3,1],[-1.5,2.2,1],[-3.5,3.4,1],[-6,3.4,1]], .4, st));
      o.add(tube([[1,.3,-1.2],[1,2.6,-1.2],[2.6,3.6,-1.2],[2.6,3.6,-4]], .4, st));
      o.add(box(1.6, 2.2, 1.8, bk, 1.8, 1.4, 2.2));
      o.add(cylY(.4, 32, st, -1.5, -16, 1)); o.add(cylY(.4, 30, st, 1, -15, -1.2)); o.add(box(.6, 30, 1.5, st, .2, -16, 2.2));
      [-12,-24].forEach(y=>o.add(box(4.5, .6, 4.2, bk, 0, y, .2)));
      o.add(tube([[0,-30,1.5],[3,-31.5,2],[7,-33,2]], .3, st));
      const fl = cylX(1.5, 5, bk, 9, -33, 2); o.add(fl); for(let k=0;k<4;k++) o.add(cylX(1.6, .25, bk, 7.4+k*1.1, -33, 2));
      o.add(cylY(.9, 2, M.color(0x8a8f92,.2,.7), -1.5, -32.5, 1));
      const [g,c] = C(o); P("7", g, [FX+c[0], FY+c[1], FZ+c[2]], [0,6,0]); }
    for(let k=0;k<6;k++){ const a = k/6*Math.PI*2, x = FX + Math.cos(a)*4.6, z = FZ - Math.sin(a)*4.6;
      P("5", torus(.38, .1, zn, "y"), [x, FY+.45, z], [0,16,0]);
      P("6", bolt(V(0,-1,0), .25, 1.5, zn, .45), [x, FY+.55, z], [0,22,0]); }
  }});
