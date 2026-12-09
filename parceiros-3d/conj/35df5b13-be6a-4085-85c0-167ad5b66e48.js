/* integração arrefecimento: radiador, ventoinha, mangueiras */
REG({ id:"35df5b13-be6a-4085-85c0-167ad5b66e48",
  onde:"Frente do trator, sob o capô: radiador em pé à frente do motor, preso por suportes laterais no chassi dianteiro, com coifa e ventoinha atrás dele (lado do motor) e reservatório de expansão no lado direito. Tela contra impurezas assumida na frente do radiador.",
  cam:[1.1,.55,-1.0],
  fonte:"Radiador e tampa: Manual de Serviço Linha 6000, p. 136 e 137. Torques: tabela da p. 82 (ventoinha e radiador, leitura na ordem dos itens). A ordem dos suportes e da fixação superior segue o desenho do catálogo.",
  loff:{"3":[0,8,-20]},
  steps:[
    {t:"Suportes laterais", d:"Suportes LE (18) e LD (26) no chassi dianteiro com parafusos (20) e arruelas (17).", refs:["18","26","20","17"]},
    {t:"Radiador", d:"Assente o radiador (3) entre os suportes e prenda com os parafusos (16). Parafusos de montagem do radiador: <em>25 +/- 3</em> Nm (tabela da p. 82).", refs:["3","16"]},
    {t:"Fixação superior", d:"Almofada de borracha (21) sobre o tanque superior, suporte (25), arruela (1), arruela de pressão (28) e parafuso (15); suporte da mangueira (22) com parafusos (16).", refs:["21","25","1","28","15","22","16"]},
    {t:"Tela contra impurezas", d:"Guia inferior (5), tela com trilho superior (7) e retentor (9). Lave o núcleo com água pressurizada entre as aletas e os tubos (p. 137).", refs:["5","7","9"]},
    {t:"Coifa e ventoinha", d:"Coifa (14) atrás do radiador. Ventoinha (23) na placa de montagem (24) com parafusos (16, 15). Parafusos de montagem da ventoinha: <em>25 +/- 3</em> Nm (tabela da p. 82).", refs:["14","23","24","16","15"]},
    {t:"Mangueiras", d:"Mangueira de entrada (19) do termostato ao tanque superior e mangueira de saída (27) do tanque inferior à bomba d'água, com abraçadeiras (2). Grampo de mangueira de entrada/saída do radiador: <em>5 +/- 1</em> Nm (tabela da p. 82).", refs:["19","27","2"]},
    {t:"Reservatório", d:"Suporte (11), reservatório (13), mangueira de retorno (4) com abraçadeira (6). A tampa (12) é de pressão: alivia acima de <em>13 PSI</em> para o tanque de compensação; só complete o nível no tanque de compensação (p. 136).", refs:["11","13","4","6","12"]},
    {t:"Dreno", d:"Torneira de dreno (10) e mangueira (8). Para drenar, abra a tampa do radiador e a torneira (p. 137).", refs:["10","8"]}],
  build(P){
    const add = (a,b) => a.map((v,i)=>v+b[i]);
    const zinc = M.zinc(), FY = -4;
    /* radiador */
    { const o = new THREE.Group(), tank = M.color(0x2f3336,.2,.6), met = M.color(0x7a8084,.6,.45);
      o.add(box(4.8, 54, 52, M.color(0x3a3f42,.4,.6)));
      const fin = new THREE.MeshStandardMaterial({color:0x8a9094, metalness:.6, roughness:.5, wireframe:true});
      [-2.45,2.45].forEach(x=>{ const pl = mesh(new THREE.PlaneGeometry(52, 54, 40, 30), fin); pl.rotation.y = Math.PI/2; pl.position.x = x; o.add(pl); });
      [-27,27].forEach(z=>o.add(box(7.4, 54, 2, met, 0, 0, z)));
      [-30,30].forEach(y=>o.add(box(7.4, 6, 56, tank, 0, y, 0)));
      o.add(cylY(2.0, 3, met, 0, 34.5, 10)); o.add(cylZ(.4, 2, met, 0, 35, 7.6));
      o.add(cylX(2.4, 4, met, 5.7, 30, -16)); o.add(cylX(2.4, 4, met, 5.7, -30, -16));
      o.add(box(2, 1.6, 2, met, 1, -33.6, 18));
      P("3", o, [0,0,0], [0,0,0]); }
    P("12", wrap(cylY(2.6, 1.2, M.dark(), 0, 0, 0), box(4.6, .7, .9, M.dark(), 0, .8, 0)), [0,36.4,10], [0,8,0]);
    { const o = new THREE.Group(), b = M.brass(); o.add(cylY(.6, 1.6, b, 0, 0, 0)); o.add(box(2.4, .3, .5, b, .6, .2, 0));
      P("10", o, [1,-35.2,18], [0,-6,0]); }
    P("8", tube([[1,-36,18],[1,-38.5,18.4],[1.5,-41.5,19]], .45, M.hose(), 12), [0,0,0], [0,-10,0]);
    /* tela contra impurezas e trilhos */
    { const o = new THREE.Group(), fr = M.color(0x5c6266,.5,.5);
      const mesh1 = mesh(new THREE.PlaneGeometry(50, 52, 34, 36), new THREE.MeshStandardMaterial({color:0x6c7276, metalness:.5, roughness:.5, wireframe:true}));
      mesh1.rotation.y = Math.PI/2; o.add(mesh1);
      [[0,26.5,0,52,1.2],[0,-26.5,0,52,1.2]].forEach(([x,y,z,w,h])=>o.add(box(.5, h, w, fr, x, y, z)));
      [-25.5,25.5].forEach(z=>o.add(box(.5, 54, 1.2, fr, 0, 0, z)));
      o.add(box(.5, 52, .8, fr, 0, 0, 0)); o.add(box(.5, .8, 50, fr, 0, 0, 0));
      o.add(box(1.5, 1.2, 52, fr, -.5, 27.4, 0));
      [[-15],[15]].forEach(([z])=>o.add(box(.4, 2, 1.4, fr, 0, 29, z)));
      P("7", o, [-4.0,0,0], [-14,0,0]); }
    { const s = poly([[0,0],[1.8,0],[1.8,1.6],[1.4,1.6],[1.4,.4],[0,.4]]); const m = mesh(extZ(s, 52), M.color(0x5c6266,.5,.5)); m.position.set(-5,-28.2,-26);
      P("5", wrap(m), [0,0,0], [-14,-5,0]); }
    { const s = poly([[0,0],[3,0],[3,.4],[.4,.4],[.4,3],[0,3]]); const m = mesh(extZ(s, 4), M.zinc()); m.position.set(-4.6,33,-24);
      P("9", wrap(m), [0,0,0], [-14,6,0]); }
    /* coifa */
    { const o = new THREE.Group(), pl = M.color(0x2b2e31,0,.7);
      const s = rrect(56, 60, 3); s.holes.push(circle(0, FY, 23.5)); const p = mesh(extX(s, .4), pl); p.position.x = 3.8; o.add(p);
      const ring = lathe([[23.5,0],[23.5,6],[24.6,6.6]], pl, 48); ring.rotation.z = -Math.PI/2; ring.position.set(4.2, FY, 0); o.add(ring);
      for(let k=0;k<4;k++){ const a = k/4*Math.PI*2+Math.PI/4; const rb = box(5, .4, 1.6, pl, 6, FY+Math.sin(a)*25, Math.cos(a)*25); rb.rotation.x = -a; o.add(rb); }
      P("14", o, [0,0,0], [16,0,0]); }
    /* ventoinha */
    { const o = new THREE.Group(), pl = M.color(0x2a2c2e,0,.65);
      o.add(annZ(7, 3.2, 1.6, pl, 0, 0, -.8));
      for(let k=0;k<10;k++){ const g = extZ(poly([[6.5,-1.8],[21.6,-3.6],[22.2,0],[21.6,3.6],[6.5,1.8]]), .3).translate(0,0,-.15).rotateX(.5);
        const b = mesh(g, pl); b.rotation.z = k/10*Math.PI*2; o.add(b); }
      rot(o, 0, 90, 0); P("23", wrap(o), [11.6,FY,0], [30,0,0]); }
    P("24", wrap(annX(6, 1.5, .6, M.steel(), 0)), [12.6,FY,0], [40,0,0]);
    for(let k=0;k<4;k++){ const a = k/4*Math.PI*2+Math.PI/4; P("16", bolt(V(1,0,0), .4, 2.4, zinc, .65), [10.6, FY+Math.sin(a)*4.8, Math.cos(a)*4.8], [24,0,0]); }
    for(let k=0;k<3;k++){ const a = k/3*Math.PI*2; P("15", bolt(V(1,0,0), .4, 2.0, zinc, .65), [12.4, FY+Math.sin(a)*2.4, Math.cos(a)*2.4], [36,0,0]); }
    /* mangueiras e abraçadeiras */
    const O19 = [20,8,0], O27 = [20,-8,0];
    P("19", tube([[5,30,-16],[12,30,-16],[22,27.4,-10.5],[30,24.6,-6.6],[33,24,-6]], 2.3, M.hose(), 50), [0,0,0], O19);
    P("27", tube([[5,-30,-16],[12,-30,-16],[21,-23,-12],[27,-15,-8.4],[29,-11,-8]], 2.3, M.hose(), 50), [0,0,0], O27);
    P("2", torus(2.55, .18, zinc, "x"), [7,30,-16], add(O19,[-4,3,0]));
    P("2", torus(2.55, .18, zinc, "x"), [31.4,24.3,-6.3], add(O19,[4,3,0]));
    P("2", torus(2.55, .18, zinc, "x"), [7,-30,-16], add(O27,[-4,-3,0]));
    P("2", rot(torus(2.55, .18, zinc, "y"), 0, 0, -25), [28.4,-12.4,-8.1], add(O27,[4,-3,0]));
    /* suportes laterais */
    const sideBr = (s) => { const pts = [[28,18],[28,-35.6],[34,-35.6],[34,-36],[28.4,-36],[28.4,18]].map(([a,b])=>[a*s,b]);
      const sh = poly(s>0 ? pts : pts.reverse()); const m = mesh(extX(sh, 6, .03), M.paint()); m.position.x = -3; return wrap(m); };
    P("18", sideBr(-1), [0,0,0], [0,0,14]); P("26", sideBr(1), [0,0,0], [0,0,-14]);
    [[1,"18"],[-1,"26"]].forEach(([s])=>{
      [-26,-18,-10,-2,6,14].forEach(y=>P("16", bolt(V(0,0,-s), .4, 1.6, zinc, .65), [0,y,s*28.5], [0,0,s*20]));
      [-1.5,1.5].forEach(x=>{ P("17", annY(1.2, .55, .5, zinc), [x,-35.6,s*31.5], [0,6,s*14]);
        P("20", bolt(V(0,-1,0), .5, 3.0, zinc, .8), [x,-35.0,s*31.5], [0,9,s*14]); }); });
    /* fixação superior */
    P("21", box(4, 1, 4, M.rubber()), [2,33.5,-4], [0,5,0]);
    { const s = poly([[-2,0],[9,0],[9,3.5],[9.4,3.5],[9.4,-.4],[-2,-.4]]); const m = mesh(extZ(s, 3), M.paint()); m.position.z = -1.5;
      P("25", wrap(m), [2,34.5,-4], [0,9,0]); }
    P("1", annY(1.25, .42, .3, zinc), [2,34.5,-4], [0,13,0]);
    P("28", torus(.55, .12, zinc, "y"), [2,34.95,-4], [0,15,0]);
    P("15", bolt(V(0,-1,0), .4, 2.0, zinc, .65), [2,35.1,-4], [0,18,0]);
    { const s = poly([[0,0],[.4,0],[.4,5],[6,5],[6,5.4],[0,5.4]]); const m = mesh(extZ(s, 4), M.paint()); m.position.z = -2;
      P("22", wrap(m), [11.4,34.6,-4], [10,14,0]); }
    [-.9,.9].forEach(dz=>P("16", bolt(V(-1,0,0), .4, 1.6, zinc, .65), [12.1,36.6,-4+dz], [14,14,0]));
    [14,16].forEach(x=>P("16", bolt(V(0,-1,0), .4, 1.6, zinc, .65), [x,40.4,-4], [10,20,0]));
    /* reservatório */
    { const s = poly([[28.4,30],[28.8,30],[28.8,20],[35.8,20],[35.8,19.6],[28.4,19.6]]); const m = mesh(extX(s, 5, .03), M.paint()); m.position.x = -1.5;
      P("11", wrap(m), [0,0,0], [0,6,-6]); }
    { const o = new THREE.Group(), w = M.color(0xe9e6d8,0,.5);
      const b = mesh(extX(rrect(5.4, 12, 1.6), 8, .3), w); b.position.x = -4; o.add(b);
      o.add(cylY(1.6, 1.4, M.dark(), 0, 6.6, 1.5)); o.add(cylY(.4, 1.6, w, 0, -6.6, -2)); o.add(cylZ(.45, 1.2, w, 0, 5, 3.2));
      P("13", o, [1,26,-32.9], [0,10,-12]); }
    P("4", tube([[0,35,6.6],[0,36.6,3],[0,36.8,-18],[.6,35.4,-27.6],[1,31,-29.6]], .5, M.hose(), 60), [0,0,0], [0,14,-4]);
    P("6", torus(.75, .12, zinc, "z"), [.8,33.2,-29.4], [0,14,-9]);
  }});
