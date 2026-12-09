/* tomada */
REG({ id:"5e4ae0a5-e412-46b6-8adb-1a6f1763d3fa", onde:"Na traseira do trator, sob o para-lama direito: a tomada de sete polos olha para trás, para o engate do reboque; a luz de placa fica ao lado e a tomada do carregador vai no console do operador.", cam:[1.3,.7,-1.0],
  fonte:"Funções da tomada de sete polos e da tomada do carregador: Manual de Serviço Linha 6000, p. 369. O manual não traz torque nem passo a passo de montagem; a ordem segue o desenho do catálogo.",
  steps:[
    {t:"Tomada de sete polos", d:"Encoste o suporte da tomada (5) por baixo da chapa traseira e prenda com o parafuso flangeado M8 (4). A tampa com mola fica para cima, voltada para trás.", refs:["5","4"]},
    {t:"Ligação dos pinos", d:"Pinos conforme p. 369: <em>1 amarela – indicador de direção esquerdo; 3 branco – aterramento; 4 verde – indicador de direção direito; 6 vermelho – posição traseira direita/parada; 7 preto – posição traseira esquerda</em>; pino 2 vazio.", refs:["5"]},
    {t:"Abraçadeiras", d:"Prenda o chicote da tomada com as duas abraçadeiras (3), sem deixar o fio esticado nem encostado em quina viva.", refs:["3"]},
    {t:"Luz de placa", d:"Fixe a luz de placa (1) no suporte da placa e encaixe o conector no chicote traseiro.", refs:["1"]},
    {t:"Tomada do carregador", d:"Encaixe a tomada do carregador de celular (2) no furo do console e ligue os dois fios. É uma tomada de <em>12V</em> (p. 369).", refs:["2"]}],
  build(P){
    /* 5: tomada de sete polos com flange quadrado e suporte em L */
    { const o = new THREE.Group(), pl = M.black(), st = M.zinc();
      const fl = rrect(8.4, 8.4, .8); fl.holes.push(circle(0,0,2.6));
      const f = mesh(extX(fl, .35), pl); f.position.x = -.35; o.add(f);
      o.add(cylX(3.3, 1.0, pl, .5, 0, 0, 3.6));
      o.add(cylX(2.9, 2.6, pl, 2.3));
      o.add(cylX(2.2, 3.0, pl, -1.7));
      /* tampa articulada */
      const cap = new THREE.Group(); cap.add(cylX(3.05, .6, pl, 0)); cap.add(box(.6, 1.2, 2.2, pl, 0, 2.9, 0)); cap.add(cylZ(.45, 2.6, st, -.1, 3.4, 0));
      cap.position.x = 3.9; o.add(cap);
      o.add(box(1.4, 1.0, 2.6, pl, 3.1, 3.2, 0));
      o.add(cylZ(.35, .8, st, 2.2, 0, 3.0));
      /* suporte em L, aço zincado */
      o.add(box(.3, 8.4, 8.4, st, -.85, 0, 0).translateX(0));
      const tab = rrect(9, 3.2, .4, -5.5, 0); tab.holes.push(circle(-8, 0, .45));
      const t = mesh(extY(tab, .3), st); t.position.y = 3.9; o.add(t);
      o.add(box(1.2, 1.4, .3, st, -2.2, 3.2, 1.45));
      P("5", o, [0,0,0], [0,0,0]); }
    P("4", wrap(bolt(V(0,-1,0), .4, 2.0, M.zinc(), .75), annY(1.0,.42,.15, M.zinc(), 0,-.15,0)), [-8,4.35,0], [0,12,0]);
    /* 3: abraçadeiras no chicote (anel + parafuso) */
    const clamp = () => { const o = new THREE.Group(), z = M.zinc(); o.add(annX(.95, .75, .9, z, -.45)); o.add(box(.9, .9, .5, z, 0, 1.15, 0)); o.add(cylY(.25, .9, z, 0, 1.6, 0)); o.add(hexY(.4,.3, z).translateY(2.1)); return o; };
    [-4.5,-8].forEach((x,k)=>P("3", clamp(), [x,-1.2,0], [0,-6-k*3,-9]));
    /* chicote da tomada (desenhado junto do 5) */
    /* 2: tomada do carregador 12V com fios */
    { const o = new THREE.Group(), pl = M.plastic();
      o.add(annX(2.0, 1.2, .35, pl, -.35)); o.add(cylX(1.5, 3.2, pl, 1.6)); o.add(cylX(1.2, 1.6, pl, 4.0));
      o.add(cylX(.9, .2, M.dark(), -.36));
      o.add(tube([[4.8,.4,.3],[7,.8,1],[10,0,3],[13,-6,4],[14,-12,3]], .12, M.wire(0xc0392b)));
      o.add(tube([[4.8,-.4,-.3],[7,-.4,.5],[10,-1,2.5],[13,-7,3.5],[14,-12.5,2.5]], .12, M.wire(0x222222)));
      P("2", o, [-2,-9,-14], [-6,-4,-8]); }
    /* 1: luz de placa com conector */
    { const o = new THREE.Group(), pl = M.black();
      o.add(cylX(2.4, 2.4, pl, 1.2)); o.add(cylX(2.0, .4, M.glass(), 2.6)); o.add(cylX(1.2, 2.0, pl, -1.0));
      o.add(sphere(.8, M.white(), -2.3, 0, 0));
      o.add(box(.5, 3.6, 1.0, M.zinc(), .2, 0, 2.6));
      o.add(tube([[-1.6,-.6,0],[-3,-2,1],[-4,-3,3],[-5,-2.5,5]], .15, M.wire(0x222222)));
      o.add(box(1.4, 1.0, 2.2, M.color(0x3d3d3d,0,.7), -5.2, -2.4, 6));
      P("1", o, [0,-11,9], [5,-8,10]); }
  }});
