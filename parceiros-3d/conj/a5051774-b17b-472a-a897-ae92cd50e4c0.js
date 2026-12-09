/* manipulos */
REG({ id:"a5051774-b17b-472a-a897-ae92cd50e4c0", onde:"Nas pontas das alavancas do posto do operador. No trator montado cada manípulo fica na ponta da sua alavanca: à direita do assento, o de bola do câmbio, o do super-redutor na alavanca de grupos (M-H-L-C), os blocos PC e DC no quadrante e as duas pás do controle remoto nas alavancas da válvula auxiliar; à esquerda, o da tração, o KNOB PTO na alavanca de velocidades da TDP e o botão da TDP deslizante; junto do volante, a empunhadura do reversor (FR), à esquerda da coluna, e a manopla do acelerador de mão, à direita. As posições são as das pontas das alavancas no trator (origem do conjunto no referencial do trator).", cam:[-.5,1.2,1.0],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Câmbio e super-redutor", d:"Porca M12 (8) na rosca da alavanca como contraporca; rosqueie o manípulo do seletor de marchas (11) e o do super-redutor (3) e trave com a porca.", refs:["8","11","3"]},
    {t:"Controle remoto", d:"Dois manípulos da alavanca do controle remoto (1), cada um com parafuso PHCR M4 (9) e arruela M4 (10) pela lateral.", refs:["1","9","10"]},
    {t:"Hidráulico PC/DC", d:"Alavanca PC (12) e alavanca DC (13) nas pontas das alavancas do levante, com parafuso M4 (9) e arruela (10).", refs:["12","13","9","10"]},
    {t:"TDP", d:"Manípulo TDP (7) e conjunto da alavanca TDP (14) encaixados sob pressão.", refs:["7","14"]},
    {t:"Demais manípulos", d:"Manípulo da alavanca FR (4), manopla do acelerador de mão (5) e manípulo da tração 4WD (2).", refs:["4","5","2"]}],
  build(P){
    const zn = M.zinc(), K = M.color(0x1c1e20,.05,.55), Kr = M.color(0x2a2d30,.05,.5);
    /* posições: pontas das alavancas no trator montado (referencial do trator; calculadas com place-spec.js) */
    const TIP = { gear:[176.6,174.65,-28], group:[190.45,166.4,-37.8], fr:[125.57,164.86,27.71], thr:[125.5,161.5,-38.4],
      pc:[202.15,147.45,-35.45], dc:[202.15,145.45,-38.65], aux1:[225.5,159,-41.15], aux2:[225.5,155,-43.95],
      wd:[176.95,153.7,29.4], pto:[215.24,149.91,35.17], desl:[220.9,164.65,29] };
    const add = (a, d) => [a[0]+d[0], a[1]+d[1], a[2]+d[2]];
    /* gira o objeto para o eixo dele (Y) ficar na direção da alavanca */
    const orient = (o, d) => { const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(0,1,0), V(...d).normalize()); return g; };
    const knobBall = (top) => { const o = new THREE.Group();
      o.add(lathe([[0,0],[1.1,0],[1.15,1.6],[1.4,3.2],[2.1,5.2],[2.45,6.4],[2.3,7.4],[1.4,8.0],[0,8.1]], K));
      o.add(cylY(1.15, .3, M.color(0xb9c0c4,.8,.3), 0, 1.5, 0));
      const t = cylY(1.7, .1, top, 0, 8.05, 0); o.add(t); return o; };
    const paddle = () => { const o = new THREE.Group();
      const s = poly([[-1.5,0],[1.5,0],[2.2,5],[1.8,6.4],[0,7],[-1.8,6.4],[-2.2,5]]); const m = mesh(extZ(s, 2.2, .3), K); m.position.z = -1.1; o.add(m);
      o.add(box(3.2, .3, 2.6, Kr, 0, 5.4, 0)); return o; };
    const block = () => { const o = new THREE.Group();
      const s = rrect(5.2, 3.4, 1.2); const m = mesh(extX(s, 2.6, .3), K); m.position.x = -1.3; m.rotation.y = .2; o.add(m);
      o.add(box(.1, 1.6, 1.6, M.white(), -1.75, .4, -1.2)); return o; };
    /* 1: as duas pás do controle remoto, nas alavancas da válvula auxiliar; parafuso 9 + arruela 10 pela lateral */
    [TIP.aux1, TIP.aux2].forEach(t=>{ const p = add(t, [0,-2.2,0]);
      P("1", paddle(), p, [0,10,0]);
      P("10", washer(V(0,0,-1), .38,.22,.1, zn), [p[0], p[1]+2.5, p[2]-1.45], [0,10,-2.5]);
      P("9", bolt(V(0,0,1), .2, 1.0, zn, .35), [p[0], p[1]+2.5, p[2]-1.55], [0,10,-4.5]); });
    /* 12 e 13: blocos das alavancas PC e DC do quadrante */
    [["12",TIP.pc],["13",TIP.dc]].forEach(([r,t])=>{ const p = add(t, [0,1.1,0]);
      P(r, block(), p, [0,10,0]);
      P("10", washer(V(0,0,-1), .38,.22,.1, zn), [p[0]+.3, p[1], p[2]-1.8], [0,10,-2.5]);
      P("9", bolt(V(0,0,1), .2, 1.0, zn, .35), [p[0]+.3, p[1], p[2]-1.9], [0,10,-4.5]); });
    /* 11 (câmbio) e 3 (super-redutor, na alavanca de grupos): manípulos de bola com porca 8 */
    [["11",TIP.gear],["3",TIP.group]].forEach(([r,t])=>{ const p = add(t, [0,-3,0]);
      P(r, knobBall(M.color(0x9aa0a4,.6,.4)), p, [0,10,0]);
      P("8", nut(V(0,1,0), .6, 1.0, zn), [p[0], p[1]-.5, p[2]], [0,6,0]); });
    /* 7: manípulo TDP com topo anelado (alavanca de velocidades da TDP) */
    { const o = new THREE.Group();
      o.add(lathe([[0,0],[.9,0],[.95,2],[1.2,3.5],[1.9,5.2],[2.0,6.2],[0,6.3]], K));
      for(let i=0;i<3;i++) o.add(place(torus(1.95-i*.03,.12, Kr), 0, 5.3+i*.35, 0));
      o.add(cylY(1.5, .1, M.orange(), 0, 6.3, 0));
      P("7", o, add(TIP.pto, [0,-2.5,0]), [0,10,0]); }
    /* 14: conjunto da alavanca TDP (botão ovoide) no alto da luva da alavanca da TDP deslizante */
    P("14", lathe([[0,0],[1.4,0],[1.9,1.4],[2.0,2.6],[1.6,3.8],[.8,4.4],[0,4.5]], K), add(TIP.desl, [0,-.5,0]), [0,10,0]);
    /* 4: empunhadura do reversor, na direção da alavanca; 5: manopla do acelerador de mão, para a direita */
    { const d = [0,.835,.55], o = lathe([[0,0],[.8,0],[.85,1.4],[1.3,2.2],[1.6,5],[1.5,7.4],[.9,8.3],[0,8.4]], K);
      P("4", orient(o, d), add(TIP.fr, [0,-.835*2.5,-.55*2.5]), [0,8,8]); }
    { const o = lathe([[0,0],[.7,0],[.75,1.5],[1.1,2.4],[1.35,6],[1.25,8.8],[.7,9.6],[0,9.7]], K);
      P("5", orient(o, [0,0,-1]), add(TIP.thr, [0,0,2.2]), [0,0,-10]); }
    /* 2: manípulo da tração 4WD (em T) */
    { const o = new THREE.Group(); o.add(mesh(extX(rrect(2.0, 1.8, .6), 4.2, .3), K).translateX(-2.1));
      o.add(box(2.4, .05, 1.0, M.white(), 0, 1.22, 0));
      P("2", o, add(TIP.wd, [0,.2,0]), [0,10,0]); }
  }});
