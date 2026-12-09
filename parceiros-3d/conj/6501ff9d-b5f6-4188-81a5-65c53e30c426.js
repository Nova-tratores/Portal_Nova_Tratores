/* Barra de tração oscilante — 6075 P1 */
REG({ id:"6501ff9d-b5f6-4188-81a5-65c53e30c426", modelo:"P1",
  onde:"Embaixo da traseira do trator, sob a carcaça do eixo traseiro: o suporte fica preso por baixo da carcaça e a barra sai para trás, no centro, entre os braços inferiores.",
  cam:[1,.55,1.1],
  fonte:"Desenho do catálogo P1 (barra de tração oscilante). O Manual de Serviço Linha 6000 não tem capítulo da barra de tração: sem torques, a ordem segue o desenho. Medidas estimadas pelo tamanho dos parafusos M16 e do pino de 24,9 x 110 mm e pela foto da traseira do 6075. Pesquisa na web sem fotos úteis da peça.",
  numDesenho:{"A1":"3","A2":"4","A3":"7","A4":"13","A5":"8","A6":"9","A7":"10","A8":"14","A9":"15","A10":"16","A11":"6","A12":"12","A13":"1","A14":"2","A16":"11"},
  semModelo:{"A15":"Arruela usinada M10: o desenho do catálogo não mostra onde ela é montada."},
  steps:[
    {t:"Suporte", d:"Encoste o suporte da barra (10) por baixo da carcaça traseira. Prisioneiros (15) com arruela grossa (16), arruela de pressão (4) e porca (14).", refs:["A7","A9","A10","A2","A8"]},
    {t:"Parafusos do suporte", d:"Parafusos M16 (5 e 7) com arruela lisa (3) e de pressão (4).", refs:["A3","A1","A2"]},
    {t:"Barra", d:"Passe a barra oscilante (11) por dentro do suporte e prenda a ponta da frente com o pino (6) e a cupilha (12).", refs:["A16","A11","A12"]},
    {t:"Pinos de posição", d:"Escolha a posição lateral e trave a barra com os dois pinos (8) e os grampos (2).", refs:["A5","A14"]},
    {t:"Garfo", d:"Garfo (9) na ponta de trás com os parafusos M16x50 (13), arruelas (3 e 4) e porcas (14).", refs:["A6","A4","A1","A2","A8"]},
    {t:"Pino de engate", d:"Pino de engate (1) pelo garfo e pela barra, travado com a cupilha (12).", refs:["A13","A12"]}],
  build(P){
    const yBar = -17.5, H = 3, Wd = 7;
    /* suporte (10): duas laterais com reforço, chapa de baixo e chapa de cima furadas, alças para os prisioneiros */
    { const o = new THREE.Group(), m = M.red();
      [-19,17.4].forEach(z=>{ const s = poly([[-24,-21],[6,-21],[6,30],[-3,30],[-3,6],[-24,-12]]);
        s.holes.push(circle(1.5,22,1)); s.holes.push(circle(1.5,12,1));
        const g = mesh(extZ(s, 1.6, .15), m); g.position.z = z; o.add(g); });
      const holes = s => { [-8,0].forEach(x=>[-12,-6,6,12].forEach(z=>s.holes.push(circle(x,-z,.9)))); return s; };
      const bot = mesh(extY(holes(rrect(29,37,1.5,-9,0)), 1.6, .1), m); bot.position.y = yBar-H/2-1.7; o.add(bot);
      const top = mesh(extY(holes(rrect(29,37,1.5,-9,0)), 1.4, .1), m); top.position.y = yBar+H/2+.1; o.add(top);
      o.add(box(1.6, 16, 37, m, 6.8, -12, 0));
      /* flanges de topo */
      [-21,21].forEach(z=>{ const f = rbox(12, 1.6, 6, .4, m); f.position.set(1.5, 30.8, z*1); o.add(f); });
      P("A7", o, [0,0,0], [0,0,0]); }
    /* barra oscilante (11) */
    { const s = rrect(102, Wd, 1.2, 0, 0); [-46,-38].forEach(x=>s.holes.push(circle(x,0,1.3))); s.holes.push(circle(46,0,1.6)); s.holes.push(circle(32,0,.9)); s.holes.push(circle(26,0,.9));
      const g = mesh(extY(s, H, .3), M.red()); g.position.y = -H/2;
      P("A16", wrap(g), [-4,yBar,0], [0,-14,0]); }
    /* pino dianteiro (6), 24,9 x 110 mm */
    { const o = wrap(cylY(1.25, 11, M.steel(), 0, -1.5, 0), cylY(1.9, .9, M.steel(), 0, 4.3, 0));
      o.add(cylZ(.3, 3, M.zinc(), 0, -6, 0));
      P("A11", o, [-50,yBar,0], [0,18,0]); }
    /* cupilhas tipo argola (12) */
    const ring = () => { const o = wrap(torus(1.4, .15, M.zinc(), "x")); o.add(cylZ(.15, 3, M.zinc(), 0, 1.4, 0)); return o; };
    P("A12", ring(), [-50,yBar-6.5,0], [-6,-14,0]);
    P("A12", ring(), [42,yBar-7,0], [6,-18,0]);
    /* pinos de posição (8) */
    [-6,6].forEach(z=>{ const o = wrap(cylY(.85, 9, M.steel(), 0, -4.5, 0), cylY(1.4, .8, M.steel(), 0, .4, 0));
      P("A5", o, [0, yBar+H/2+1.5, z], [0,28,0]); });
    /* grampos R (2) */
    [-6,6].forEach(z=>{ const o = wrap(tube([[0,0,-.4],[2.5,0,-.4],[3.5,-.4,0],[2.5,-.8,.6],[-1,-.8,.6]], .15, M.zinc()));
      P("A14", o, [0,yBar-H/2-3.4,z], [-6,-24,0]); });
    /* garfo (9) parafusado em cima da ponta traseira */
    { const s = poly([[0,-3.6],[10,-3.6],[13,0],[20,0],[20,3.6],[0,3.6]]);
      const o = new THREE.Group(), m = M.cast();
      const pl = mesh(extZ(rrect(11,1.8,.5,5.5,0), 7, .2), m); pl.position.set(-3, 0, -3.5); o.add(pl);
      const dn = mesh(extZ(rrect(8,1.8,.5,0,0), 7, .2), m); dn.position.set(5.6, 1.6, -3.5); dn.rotation.z = -.6; o.add(dn);
      const ey = mesh(extZ(rrect(9,1.8,.5,0,0), 7, .2), m); ey.position.set(11.5, -1.4, -3.5); o.add(ey);
      P("A6", o, [32,yBar+H/2+.9,0], [10,22,0]); }
    /* parafusos M16x50 (13), arruelas e porcas por baixo */
    [26,32].forEach((x,i)=>{
      P("A4", bolt(V(0,-1,0), .8, 5, M.zinc(), 1.2), [x,yBar+H/2+2.2,0], [0,34,0]);
      P("A1", washer(V(0,-1,0), 1.5, .85, .2, M.zinc()), [x,yBar-H/2-.1,0], [0,-20,0]);
      P("A2", torus(1.15, .25, M.dark(), "y"), [x,yBar-H/2-.6,0], [0,-24,0]);
      P("A8", nut(V(0,1,0), .8, 1.3, M.zinc()), [x,yBar-H/2-1.5,0], [0,-28,0]); });
    /* pino de engate (1) com argola */
    { const o = wrap(cylY(1.55, 14, M.steel(), 0, -4, 0), cylY(2.2, 1, M.steel(), 0, 3.5, 0));
      o.add(torus(2, .25, M.steel(), "z")); o.children[2].position.y = 6;
      P("A13", o, [42,yBar+1,0], [0,40,0]); }
    /* prisioneiros (15), arruela grossa (16), pressão (4), porca (14) nas laterais */
    [[1.5,22]].forEach(([x,y])=>[-1,1].forEach(sd=>{
      const z = sd>0 ? 19 : -19;
      P("A9", cylZ(.8, 7, M.zinc()), [x,y,z+sd*1.8], [0,0,sd*14]);
      P("A10", washer(V(0,0,sd), 1.67, .83, .64, M.zinc()), [x,y,z+sd*2.4], [0,0,sd*20]);
      P("A2", torus(1.15, .25, M.dark(), "z"), [x,y,z+sd*3.1], [0,0,sd*23]);
      P("A8", nut(V(0,0,sd), .8, 1.3, M.zinc()), [x,y,z+sd*3.9], [0,0,sd*26]); }));
    /* parafusos M16x40 (5) com arruelas (3 e 4), e parafusos de baixo (7) */
    [-1,1].forEach(sd=>{ const z = sd>0 ? 19 : -19;
      P("A3", bolt(V(0,0,-sd), .8, 4, M.zinc(), 1.2), [1.5,12,z+sd*3.4], [0,0,sd*20]);
      P("A1", washer(V(0,0,sd), 1.5, .85, .2, M.zinc()), [1.5,12,z+sd*1.9], [0,0,sd*12]);
      P("A2", torus(1.15, .25, M.dark(), "z"), [1.5,12,z+sd*2.3], [0,0,sd*16]);
      P("A3", bolt(V(0,1,0), .8, 4, M.zinc(), 1.2), [1.5,29.5,sd*21], [0,-12,0]);
      P("A1", washer(V(0,1,0), 1.5, .85, .2, M.zinc()), [1.5,29.9,sd*21], [0,-8,0]); });
  }});
