/* Conjunto Assento — 6075 P1 (6075G85) */
REG({ id:"d9371163-546e-438e-b1f8-696031530b01", modelo:"P1",
  onde:"Posto do operador, em cima da carcaça traseira, entre os para-lamas: assento com encosto, trilhos de regulagem e cinto de segurança, apoiado num suporte de chapa estampada.",
  cam:[.9,.5,1.1],
  fonte:"Desenho 6075G85 do catálogo P1. O Manual de Serviço Linha 6000 não traz a montagem do assento: sem torques, passos na ordem do desenho. Medidas estimadas (almofada de cerca de 48 x 45 cm). Parafusos e porcas em quatro, como no desenho, embora o Portal cadastre 1 de cada.",
  numDesenho:{"A3":"1","A2":"2","A4":"3","A1":"4"},
  steps:[
    {t:"Suporte", d:"Coloque o suporte do assento (A1) sobre a carcaça traseira, com as abas para os lados.", refs:["A1"]},
    {t:"Assento", d:"Apoie o assento (A3) com os trilhos sobre o suporte, alinhando os furos.", refs:["A3"]},
    {t:"Fixação", d:"Parafusos flangeados M10 x 25 (A4) e porcas flangeadas M10 (A2). Aperte em cruz e confira se a regulagem do trilho corre livre.", refs:["A4","A2"]},
    {t:"Cinto", d:"Confira se o cinto de segurança do assento (A3) está preso e travando.", refs:["A3"]}],
  loff:{},
  build(P){
    const blk = M.color(0x26282b, .35, .5);
    /* suporte estampado */
    { const o = new THREE.Group();
      const top = rbox(26, 1, 30, .4, blk); top.position.set(0,10,0); o.add(top);
      [-14,14].forEach(z=>{ const s = mesh(extZ(poly([[-13,10.5],[13,10.5],[16,0],[20,0],[20,-.6],[-20,-.6],[-20,0],[-16,0]]), .6, .1), blk); s.position.z = z - .3; o.add(s); });
      [-14.8,14.8].forEach(z=>{ const f = rbox(40, .6, 5, .2, blk); f.position.set(0,0,z+Math.sign(z)*2); o.add(f); });
      const win = rbox(10, .3, 8, .1, M.dark()); win.position.set(0,10.55,0); o.add(win);
      P("A1", o, [0,0,0], [0,-30,0]); }
    /* assento completo */
    { const o = new THREE.Group(), foam = M.color(0x1c1e20, 0, .85), fr = M.dark();
      /* trilhos e base */
      [-10,10].forEach(z=>{ o.add(box(40, 2, 3, fr, 0, 12.5, z)); });
      o.add(rbox(44, 3, 44, .8, fr)); o.children[2].position.set(1,15,0);
      /* almofada */
      const cu = rbox(46, 9, 48, 4, foam); cu.position.set(0,21,0); o.add(cu);
      [-8,8].forEach(z=>o.add(tube([[-22,25.6,z],[0,25.9,z*1.1],[22,25.6,z]], .35, M.rubber())));
      o.add(tube([[-12,25.8,-23],[-12,26,0],[-12,25.8,23]], .35, M.rubber()));
      /* encosto */
      const bk = rbox(10, 42, 44, 4, foam); bk.position.set(25,45,0); bk.rotation.z = .2; o.add(bk);
      const sh = rbox(4, 44, 46, 1.5, M.plastic()); sh.position.set(30.5,45.5,0); sh.rotation.z = .2; o.add(sh);
      const logo = decal(14, 9, (c,w,h)=>{ c.strokeStyle="#9aa"; c.lineWidth=h*.08; c.beginPath(); c.ellipse(w/2,h/2,w*.45,h*.4,0,0,Math.PI*2); c.stroke(); c.fillStyle="#9aa"; c.font=`bold ${h*.35}px sans-serif`; c.textAlign="center"; c.fillText("M",w/2,h*.62); }, {fallback:0x55595c});
      logo.position.set(19.8,55,0); logo.rotation.set(0,-Math.PI/2,0); logo.rotateX(.2); o.add(logo);
      /* alavanca de regulagem e cinto */
      o.add(tube([[-20,13,-6],[-26,13,-6],[-27,13.5,4]], .5, steel()));
      o.add(tube([[18,22,25],[10,8,26],[6,-8,26],[6,-14,25]], .3, M.color(0x111214,0,.9)));
      o.add(rbox(4, 6, 1.5, .5, M.color(0x8a1a12,.2,.5))); o.children[o.children.length-1].position.set(6,-14,25.2);
      o.add(tube([[18,22,-25],[16,12,-26],[14,4,-26]], .3, M.color(0x111214,0,.9)));
      o.add(rbox(3, 5, 2, .5, M.steel())); o.children[o.children.length-1].position.set(14,3,-26);
      P("A3", o, [0,0,0], [0,25,0]); }
    function steel(){ return M.steel(); }
    /* parafusos M10 x 25 por baixo e porcas por cima do trilho */
    [[-12,-10],[12,-10],[-12,10],[12,10]].forEach(([x,z])=>{
      P("A4", bolt(V(0,1,0), .5, 2.5, M.zinc()), [x,9.3,z], [x,-14,z]);
      P("A2", nut(V(0,1,0), .5, .9, M.zinc()), [x,14.2,z], [x,7,z]); });
  }});
