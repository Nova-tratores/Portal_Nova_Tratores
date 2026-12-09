/* Pesos — 6075 P1 (6075_SD) */
REG({ id:"fe090a3f-610c-45d6-ba06-7105b2f06ef6", modelo:"P1",
  onde:"Frente do trator: suporte fundido preso à ponta do chassi por duas chapas laterais, com os pesos dianteiros de 27 kg pendurados em duas fileiras. O peso de roda de 37 kg vai na roda traseira (aqui aparece separado, à direita).",
  cam:[-1,.45,.9],
  fonte:"Desenho 6075_SD do catálogo P1 (só os pesos dianteiros). O Manual de Serviço Linha 6000 só cita colocar lastro adequado nos pneus traseiros (p. 69); não traz a montagem nem torques. O peso de roda traseira (A15) não aparece no desenho: foi feito como um disco de ferro fundido de cerca de 55 cm, posição apenas ilustrativa. Medidas estimadas pela foto de frente do 6075 (seis pesos por fileira, como no desenho). O pino curto e a trava pequena do desenho (5 e 6) e a porca do prisioneiro (11) não têm peça nesta lista e não foram modelados.",
  numDesenho:{"A8":"1","A2":"4","A11":"7","A12":"8","A13":"9","A14":"10","A4":"14"},
  semModelo:{},
  steps:[
    {t:"Chapas laterais", d:"Prenda as chapas de fixação esquerda (A9) e direita (A10) na ponta do chassi com parafusos M12 x 40 (A4), arruelas de trava (A5), arruelas usinadas (A6) e arruelas lisas M12 (A3).", refs:["A9","A10","A4","A5","A6","A3"]},
    {t:"Suporte", d:"Encaixe o suporte fundido (A2) entre as chapas e aperte os parafusos M16 x 50 (A7) com arruelas de pressão (A1).", refs:["A2","A7","A1"]},
    {t:"Pesos", d:"Pendure os pesos de 27 kg (A8) no suporte, um ao lado do outro, nas duas fileiras.", refs:["A8"]},
    {t:"Prisioneiro", d:"Passe o prisioneiro M20 (A13) por dentro dos pesos, com as arruelas 58 x 22 (A14) nas pontas, para os pesos não saírem.", refs:["A13","A14"]},
    {t:"Pino de engate", d:"Pino (A11) no furo de cima do suporte, travado pelo pino elástico (A12).", refs:["A11","A12"]},
    {t:"Peso de roda", d:"O peso de roda traseira de 37 kg (A15) vai preso no disco da roda traseira.", refs:["A15"]}],
  loff:{},
  build(P){
    const cast = M.color(0x232527, .35, .6);
    /* suporte fundido */
    { const o = new THREE.Group();
      o.add(rbox(24, 3, 52, 1, cast)); o.children[0].position.set(0,-8,0);
      [-24.5,24.5].forEach(z=>{ const w = rbox(24, 19, 3, 1, cast); w.position.set(0,0,z); o.add(w); });
      [-12,12].forEach(x=>{ const w = rbox(2.5, 19, 50, .8, cast); w.position.set(x,0,0); o.add(w); });
      o.add(rbox(24, 2.5, 20, .8, cast)); o.children[5].position.set(0,8.2,0);
      o.add(cylY(2.2, 2.6, M.dark(), 0, 8.4, 0));
      const hook = rbox(4, 4, 50, 1, cast); hook.position.set(-14,7.5,0); o.add(hook);
      P("A2", o, [0,0,0], [0,22,0]); }
    /* pesos dianteiros 27 kg, duas fileiras de seis */
    { const sh = poly([[0,0],[-6,0],[-8,3],[-34,3],[-38,0],[-44,0],[-46,4],[-46,18],[-40,22],[-6,22],[-2,18],[0,10]]);
      sh.holes.push(rrect(10,3.5,1.5,-26,17)); sh.holes.push(circle(-36,9,1.2));
      [[ 0, 0],[ -26, 1]].forEach(([y,row])=>{
        for(let i=0;i<6;i++){ const z = -22.5 + i*9; const o = new THREE.Group();
          const g = mesh(extZ(sh, 7.2, .4), cast); g.position.z = -3.6; o.add(g);
          [-14,-20,-32,-38].forEach(x=>{ const r = rbox(3, 2, 7.6, .6, cast); r.position.set(x,22.5,0); o.add(r); });
          if(row===0 && (i===2||i===3)){ const lab = decal(10, 3, (c,w,h)=>{ c.fillStyle="#cfd3d6"; c.font=`bold ${h*.7}px sans-serif`; c.textAlign="center"; c.fillText("Mahindra",w/2,h*.75); }, {fallback:0x6a6e70});
            lab.position.set(-20,8,3.62+.4); if(i===3) o.add(lab); }
          P("A8", o, [-12,y-8,z], [-40-row*6,y-8+(row?-12:10),z*1.5]); } }); }
    /* prisioneiro M20 atravessando a fileira de cima, com arruelas */
    P("A13", cylZ(1, 62, M.zinc()), [-48,1,0], [-75,8,0]);
    [-28,28].forEach(z=>P("A14", washer(V(0,0,Math.sign(z)), 2.9, 1.1, .4, M.zinc()), [-48,1,z], [-75,8,z*1.9]));
    /* chapas de fixação laterais (dobradas em Z) */
    [["A9",1],["A10",-1]].forEach(([r,s])=>{ const o = new THREE.Group();
      const a = rbox(22, 14, 1.2, .3, cast); a.position.set(0,0,0); o.add(a);
      const j = rbox(4, 14, 4, .3, cast); j.position.set(12,0,-s*1.6); j.rotation.y = s*.8; o.add(j);
      const b = rbox(26, 14, 1.2, .3, cast); b.position.set(26,0,-s*3.4); o.add(b);
      P(r, o, [0,0,s*26.6], [8,0,s*48]);
      /* M16 no suporte */
      [-5,5].forEach(y=>{
        P("A7", bolt(V(0,0,-s), .8, 5, M.zinc()), [-5,y,s*28.6], [-5,y,s*64]);
        P("A1", torus(1.1, .22, M.zinc(), "z"), [-5,y,s*27.6], [-5,y,s*58]); });
      /* M12 no chassi */
      [[22,4],[32,4],[32,-4]].forEach(([x,y])=>{
        const zf = s*(26.6-3.4);
        P("A4", bolt(V(0,0,s), .6, 4, M.zinc()), [x,y,zf-s*4.4], [x,y,zf-s*26]);
        P("A5", torus(.8, .18, M.zinc(), "z"), [x,y,zf-s*3.4], [x,y,zf-s*21]);
        P("A6", washer(V(0,0,s), 1.2, .65, .3, M.steel()), [x,y,zf-s*3], [x,y,zf-s*17]);
        P("A3", washer(V(0,0,s), 1.2, .65, .25, M.zinc()), [x,y,zf-s*2.7], [x,y,zf-s*13]); }); });
    /* pino de engate com pino elástico */
    { const o = new THREE.Group(); o.add(cylY(1.6, 26, M.zinc(), 0, 0, 0)); o.add(torus(1.8, .4, M.zinc(), "x")); o.children[1].position.y = 14.5;
      P("A11", o, [0,4,0], [0,40,0]); }
    P("A12", tube([[2,-4,0],[4,-4,0],[6,-3,0],[4,-2,1.4],[0,-3,1.6],[-2,-4,0]], .25, M.zinc()), [0,0,0], [10,34,0]);
    /* peso de roda traseira 37 kg */
    { const o = new THREE.Group(); const s = disc(27, 7); [0,1,2,3,4,5,6,7].forEach(k=>{ const a=k/8*Math.PI*2; s.holes.push(circle(Math.cos(a)*14, Math.sin(a)*14, 1.1)); });
      const g = mesh(extZ(s, 3.5, .5), cast); o.add(g);
      const hub = annZ(11, 7, 2, cast, 0, 0, 3.5); o.add(hub);
      P("A15", o, [95,8,0], [125,8,0]); }
  }});
