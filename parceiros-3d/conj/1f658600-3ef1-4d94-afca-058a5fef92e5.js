/* acelerador manual - 6075 P1 */
REG({ id:"1f658600-3ef1-4d94-afca-058a5fef92e5", modelo:"P1", onde:"No posto do operador, preso ao suporte da coluna de direção, logo abaixo do volante, lado direito; o cabo desce até a alavanca da bomba injetora.", cam:[.9,.6,-1.2],
  fonte:"O manual de serviço da linha 6000 não traz a montagem do acelerador manual (só cita o cabo preso no diagnóstico, p. 90 e p. 92). Ordem dos passos segue o desenho do catálogo. Medidas aproximadas pelo desenho e pelos nomes das peças (parafuso 1/4\" x 1 3/4\", arruela 7,14 x 22,35 mm, pino 5,7 x 20 mm).",
  numDesenho:{"A2":"1","A1":"2","A14":"3","A5":"4","A4":"5","A3":"6","A8":"7","A7":"8","A6":"9","A13":"10","A10":"11","A9":"12","A11":"13","A12":"14"},
  steps:[
    {t:"Suporte", d:"Fixe o suporte (A1) no suporte da coluna de direção com os parafusos M6 (A14) e as porcas (A6).", refs:["A1","A14","A6"]},
    {t:"Alavanca", d:"Coloque a alavanca com o setor (A2) sobre o suporte e passe o parafuso de 1/4\" (A5) pelo pivô.", refs:["A2","A5"]},
    {t:"Pacote de atrito", d:"Por cima do pivô: arruela (A3), arruela de fricção (A8), arruela (A3), mola (A4), arruela (A3) e porca autotravante (A7). O aperto da porca regula a força para mover a alavanca: ela deve ficar parada na posição sem precisar de força exagerada.", refs:["A3","A8","A4","A7"]},
    {t:"Manopla", d:"Encaixe a manopla (A12) na ponta da alavanca.", refs:["A12"]},
    {t:"Cabo", d:"Prenda o olhal do cabo (A13) no braço do setor com o pino (A9), as arruelas (A10) e o contrapino (A11). A outra ponta vai na alavanca da bomba injetora.", refs:["A13","A9","A10","A11"]},
    {t:"Conferir", d:"Com o motor desligado, leve a alavanca de mínimo a máximo e confira se a alavanca da bomba faz o curso todo sem o cabo forçar.", refs:["A2","A13"]}],
  loff:{"A13":[0,4,0]},
  build(P){
    const st = M.steel(), zn = M.zinc(), blk = M.black();
    const dirQ = (o, d) => { o.quaternion.setFromUnitVectors(V(0,1,0), d.clone().normalize()); return o; };
    /* A1 suporte em L com bucha do pivô */
    { const o = new THREE.Group();
      const s = rrect(10, 7, 1); s.holes.push(circle(-3,1.5,.4)); s.holes.push(circle(3,1.5,.4));
      const v = mesh(extZ(s, .4, .03), st); v.position.set(0,-4,3.2); o.add(v);
      o.add(box(10, .4, 6.6, st, 0, -7.3, 0));
      o.add(cylY(1.1, 2.4, st, 0, -6, 0));
      P("A1", o, [0,0,0], [0,-10,4]); }
    [-3,3].forEach(x=>{ P("A14", bolt(V(0,0,-1), .3, 1.6, zn, .5), [x,-2.5,3.6], [0,0,8]);
                        P("A6", nut(V(0,0,1), .32, .5, zn), [x,-2.5,2.4], [0,0,-6]); });
    /* A2 alavanca com setor */
    { const o = new THREE.Group();
      const sec = new THREE.Shape(); sec.moveTo(0,0); sec.absarc(0,0,7,-.2,1.6,false); sec.lineTo(0,0);
      const sl = new THREE.Path(); sl.absarc(0,0,5.6,.05,1.35,false); sl.absarc(0,0,4.6,1.35,.05,true); sec.holes.push(sl);
      sec.holes.push(circle(0,0,.35));
      const pl = mesh(extY(sec, .35, .03), st); pl.rotation.y = Math.PI*.15; o.add(pl);
      o.add(cylY(.9, 3, st, 0, 1.6, 0));
      o.add(box(1.4, .35, 4, st, -3.6, .17, 4.5));
      o.add(tube([[0,2.8,0],[0,4,0],[.6,4.8,-.8],[6,6,-6],[18,8,-14],[28,9,-20]], .55, st, 60));
      P("A2", o, [0,-4.8,0], [0,0,0]); }
    P("A5", bolt(V(0,-1,0), .32, 4.4, zn, .55), [0,-8.7,0], [0,-12,0]);

    P("A3", washer(V(0,1,0), 1.12, .36, .16, zn), [0,-1.7,0], [0,3,0]);
    P("A8", annY(1.1, .36, .2, M.bronze()), [0,-1.6,0], [0,4.5,0]);
    P("A3", washer(V(0,1,0), 1.12, .36, .16, zn), [0,-1.2,0], [0,6,0]);
    P("A4", spring(.65, .12, 1.8, 5, M.color(0x4a4f52,.6,.4)), [0,-1.1,0], [0,8,0]);
    P("A3", washer(V(0,1,0), 1.12, .36, .16, zn), [0,.75,0], [0,10.5,0]);
    P("A7", wrap(nut(V(0,1,0), .34, .6, zn), cylY(.55,.35, M.plastic(),0,.45,0)), [0,1.15,0], [0,12.5,0]);
    /* A12 manopla na ponta */
    { const k = lathe([[0,0],[1.1,0],[1.5,2],[1.7,6],[1.5,9],[1,9.6],[0,9.7]], blk, 32);
      const d = V(10,1,-6); dirQ(k, d); P("A12", k, [25.4,4.0,-18.8], [9,2,-6]); }
    /* A13 cabo do acelerador */
    { const o = new THREE.Group();
      o.add(annY(1, .4, .3, st));
      o.add(tube([[0,0,0],[-4,-.5,0],[-9,-1,0]], .2, zn, 12));
      o.add(cylX(.6, 4, M.rubber(), -11, -1, 0));
      for(let i=0;i<5;i++){ const t = torus(.7, .22, M.rubber(), "x"); t.position.set(-13.5-i*.8, -1, 0); o.add(t); }
      o.add(tube([[-16,-1,0],[-28,-4,1],[-45,-14,3],[-60,-30,4]], .45, blk, 40));
      P("A13", o, [-3.6,-4.6,4.5], [-6,-2,6]); }
    P("A9", cylY(.285, 2, zn), [-3.6,-4.4,4.5], [-6,6,6]);
    P("A10", washer(V(0,1,0), .63, .3, .15, zn), [-3.6,-4.95,4.5], [-6,-5,6]);
    P("A10", washer(V(0,1,0), .63, .3, .15, zn), [-3.6,-5.15,4.5], [-6,-7,6]);
    P("A11", wrap(rot(tube([[-.6,0,0],[.6,0,0]], .07, zn, 4), 0,0,0)), [-3.6,-5.4,4.5], [-6,-9,6]);
  }});
