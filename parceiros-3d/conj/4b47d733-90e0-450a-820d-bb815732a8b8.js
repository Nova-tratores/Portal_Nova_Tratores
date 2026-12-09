/* Conjunto válvula de controle — parte D — 6075 P1 (6075G74) */
REG({ id:"4b47d733-90e0-450a-820d-bb815732a8b8", modelo:"P1",
  onde:"Dentro do coletor da válvula de controle do levante, embaixo da tampa do levante: compensador, válvula de carga de choque e conjunto de molas do carretel de descida. O coletor é de outro conjunto e não aparece aqui.",
  cam:[.9,.55,1.2],
  fonte:"Desenho 6075G74 do catálogo P1. Lista com os mesmos nomes no Manual de Serviço Linha 6000, p. 330 (plugue e anel 20,29x2,62 do compensador, mola de 7,5 bar, luva e anéis 18,77x1,78, conjunto de molas e retentores do carretel). Montagem: compensador, p. 337-338; carga de choque, p. 332-335; carretel de descida, p. 339-340; placa de bloqueio e retentor, p. 343. As peças vêm sem o número da bolinha: os números das linhas do compensador e do carretel saem da lista da p. 330; os da linha da carga de choque (A6, A8, A9, A11, A15, A17, A18) ficaram sem número e com posição estimada. A mola nº 13 do desenho não tem peça cadastrada e não foi modelada. Medidas pelos anéis citados.",
  numDesenho:{"A1":"1","A4":"2","A2":"3","A3":"4","A5":"5","A10":"6","A7":"8","A12":"12","A16":"16","A13":"17","A14":"18","A20":"20","A19":"21"},
  steps:[
    {t:"Luva do compensador", d:"Anéis O 18,77x1,78 (A5) na luva do compensador (A3) e luva prensada no furo com uma alavanca (p. 337).", refs:["A5","A3"]},
    {t:"Compensador", d:"Pistão compensador (A10) na luva; mola de 7,5 bar (A2) no pistão; bujão M26 (A1) com o anel O 20,29x2,62 (A4): <em>70 a 80 Nm</em> — a mesma página também cita <em>100 Nm</em>, conferir (p. 338).", refs:["A10","A2","A1","A4"]},
    {t:"Carga de choque", d:"Assento (A9), anel de segurança (A8), anel O 6,86x1,78 (A12) e anéis O (A6) no alojamento ajustável da carga de choque (A7) (p. 330 e 332-335).", refs:["A9","A8","A12","A6","A7"]},
    {t:"Carretel de descida", d:"Conjunto do assento e carretel de descida (A15), carretel de redução da mola (A18) e alojamento (A11). Aperto do conjunto: <em>40 a 50 Nm</em> (p. 339-340).", refs:["A15","A18","A11"]},
    {t:"Molas do carretel", d:"Mola principal (A16), tampa (A13), retentor do pino (A14), pino (A17), mola externa (A20) e extensão do retentor (A19) (lista da p. 330).", refs:["A16","A13","A14","A17","A20","A19"]},
    {t:"Trava", d:"Confira se a extensão do retentor fica na vertical com a placa de travamento e só então aperte o parafuso Allen (p. 343).", refs:["A19"]}],
  build(P){
    const st = M.steel(), zinc = M.zinc(), rub = M.rubber();
    const ring = (r, t) => torus(r, t, rub, "x");
    const spr = (r, w, l, n) => { const s = spring(r, w, l, n, st); s.rotation.z = -Math.PI/2; s.position.x = -l/2; return wrap(s); };
    /* ---- linha 1: compensador (y = 6), entra por +X ---- */
    const Y1 = 6;
    { const o = new THREE.Group(); o.add(hexX(1.5, .8, zinc)); o.children[0].position.x = .4; o.add(cylX(1.3, 1.4, zinc, -.7)); o.add(cylX(.6, .1, M.dark(), .82));
      P("A1", o, [4, Y1, 0], [14, 0, 0]); }
    P("A4", ring(1.08, .13), [3.2, Y1, 0], [11, 0, 0]);
    P("A2", spr(.7, .1, 3.4, 9), [1.0, Y1, 0], [8, 0, 0]);
    { const o = new THREE.Group(); o.add(cylX(.95, 2.2, st)); o.add(cylX(1.1, .3, st, -1)); o.add(box(.6, .3, 2.0, M.dark(), .6, 0, 0));
      P("A3", o, [-2.4, Y1, 0], [4, 0, 0]); }
    [-1.6, -5.6].forEach((x,i)=>P("A5", ring(.98, .09), [x, Y1, 0], [i? -2 : 6, 0, 0]));
    { const o = new THREE.Group(); o.add(cylX(.9, 2.6, st)); for(let k=0;k<5;k++) o.add(cylX(.96, .14, st, -1 + k*.42));
      P("A10", o, [-4, Y1, 0], [-1, 0, 0]); }
    /* ---- linha 2: carga de choque (y = 0) ---- */
    P("A6", ring(.72, .13), [4.6, 0, 0], [14, 0, 0]);
    P("A6", ring(.72, .13), [-3.2, 0, 0], [-6, 0, 0]);
    { const o = new THREE.Group(); o.add(cylX(.9, 1.8, zinc)); const h = hexX(1.3, .9, zinc); h.position.x = -.4; o.add(h); o.add(cylX(.7, .3, zinc, 1.05));
      P("A7", o, [3.8, 0, 0], [10, 0, 0]); }
    P("A8", ring(.36, .07), [2.6, 0, 0], [7, 0, 0]);
    { const o = new THREE.Group(); o.add(cylX(.36, .6, st)); o.add(cylX(.25, .5, st, .5)); P("A9", o, [2.0, 0, 0], [5.5, 0, 0]); }
    { const o = new THREE.Group(); o.add(cylX(.2, 2.2, st)); [-.6, 0, .6].forEach(x=>o.add(cylX(.34, .3, st, x))); P("A15", o, [.8, 0, 0], [4, 0, 0]); }
    P("A12", ring(.35, .08), [-.6, 0, 0], [2, 0, 0]);
    { const o = new THREE.Group(); o.add(cylX(.25, 1.6, st)); o.add(cylX(.4, .4, st, .5)); P("A18", o, [-1.4, 0, 0], [0, 0, 0]); }
    { const o = new THREE.Group(); o.add(cylX(.95, 3.4, st)); o.add(cylX(1.08, .9, st, -1.25)); for(let k=0;k<3;k++) o.add(cylX(.2, .5, M.dark(), 1.0 - k*.8, .92, 0));
      P("A11", o, [-4.6, 0, 0], [-6, 0, 0]); }
    /* ---- linha 3: molas do carretel de descida (y = -6) ---- */
    const Y3 = -6;
    P("A16", spr(.9, .14, 2.4, 5), [3.4, Y3, 0], [10, 0, 0]);
    { const o = new THREE.Group(); o.add(cylX(.55, 2, st)); o.add(cylX(1.15, .25, st, .5)); o.add(cylX(.3, .4, st, -1.15)); P("A13", o, [1.4, Y3, 0], [6.5, 0, 0]); }
    { const o = new THREE.Group(); o.add(cylX(.24, 2.6, st)); o.add(cylX(.4, .4, st, 1.2)); P("A14", o, [0, Y3, 0], [3.5, 0, 0]); }
    { const o = new THREE.Group(); const s = new THREE.Shape(); s.absarc(0,0,.18,.4,Math.PI*2-.4,false); s.absarc(0,0,.1,Math.PI*2-.4,.4,true); s.closePath();
      const p = mesh(extX(s, 1.6), st); p.position.x = -.8; o.add(p); o.rotation.z = Math.PI/2; P("A17", o, [0, Y3+.9, 0], [3, 3, 0]); }
    P("A20", spr(1.25, .17, 2.8, 5), [-1.8, Y3, 0], [-.5, 0, 0]);
    { const o = new THREE.Group(); o.add(cylX(.9, 1.6, st)); o.add(cylX(.4, .8, st, -1.2)); const w = box(.3, 1.2, 1.8, st, .9, .5, 0); w.rotation.z = .5; o.add(w);
      P("A19", o, [-4, Y3, 0], [-4, 0, 0]); }
  }});
