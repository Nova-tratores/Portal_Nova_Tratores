/* Conjunto Estribo — 6075 P1 (6075G83) */
REG({ id:"bf963cf3-76c1-48a8-876e-2aca24a61cf1", modelo:"P1",
  onde:"Lado esquerdo do trator, à frente do pneu traseiro, embaixo da plataforma do operador: degrau de subida com dois pisos, preso ao chassi por um braço tubular.",
  cam:[.55,.35,1.2],
  fonte:"Desenho 6075G83 do catálogo P1. O Manual de Serviço Linha 6000 não traz o estribo: sem torques, passos na ordem do desenho. O nome do braço (A2) diz \"conjunto esquerdo\". Medidas estimadas (degrau de cerca de 30 x 20 cm, dois pisos); as quantidades de parafusos e porcas seguem o desenho, embora o Portal cadastre 1 de cada.",
  numDesenho:{"A4":"1","A5":"2","A1":"3","A2":"4","A3":"5"},
  steps:[
    {t:"Braço do estribo", d:"Encoste a placa do braço (A2) no suporte do chassi, lado esquerdo, e prenda com os parafusos.", refs:["A2"]},
    {t:"Degrau no braço", d:"Apresente o degrau (A3) por baixo do braço e passe os parafusos flangeados M10 (A1).", refs:["A3","A1"]},
    {t:"Parafusos de cabeça redonda", d:"Na lateral do degrau, parafusos de cabeça redonda M8 (A5) com as porcas flangeadas M8 (A4). Aperte por igual.", refs:["A5","A4"]}],
  loff:{},
  build(P){
    const paint = M.color(0x24272a, .35, .5), steel = M.zinc();
    /* degrau: duas laterais em chapa dobrada e dois pisos perfurados */
    { const o = new THREE.Group();
      const side = poly([[-11,24],[9,24],[9,20],[11,-22],[11,-26],[-9,-26],[-11,-22]]);
      [-15.5,15.5].forEach(x=>{ const g = mesh(extX(side, .4, .15), paint); g.position.x = x-.2; o.add(g);
        /* aba dobrada na frente */
        const fl = rbox(.4, 48, 2.5, .15, paint); fl.position.set(x - Math.sign(x)*1.2, -1, 9.6); fl.rotation.x = -.05; o.add(fl); });
      /* pisos */
      [[6,-3],[ -22,1]].forEach(([y,zc])=>{
        const tr = rbox(31, 1.2, 19, .4, paint); tr.position.set(0,y,zc); o.add(tr);
        const lip = rbox(31, 3, .5, .2, paint); lip.position.set(0,y-1.2,zc-9.5); o.add(lip);
        for(let i=0;i<4;i++) for(let j=0;j<3;j++){ const h = cylY(1.1, .3, M.dark(), -10.5+i*7, y+.62, zc-6+j*6); o.add(h); } });
      /* reforço de trás */
      o.add(rbox(31, 4, .5, .2, paint, 0, 0, 0)); o.children[o.children.length-1].position.set(0,21,10.6);
      P("A3", o, [0,0,0], [0,-14,10]); }
    /* braço tubular do estribo (esquerdo) */
    { const o = new THREE.Group();
      o.add(tube([[0,30,-46],[0,31,-30],[0,30.5,-12],[0,26,-2]], 2.1, paint));
      const pl = rbox(3, 16, 12, .5, paint); pl.position.set(0,32,-47.5); o.add(pl);
      o.add(rbox(12, 2.5, 7, .4, paint, 0, 0, 0)); o.children[2].position.set(0,25,-1);
      const cross = rbox(34, 3, 3, .5, paint); cross.position.set(0,24.5,0); o.add(cross);
      P("A2", o, [0,0,0], [0,22,-26]); }
    /* parafusos M10 ligando degrau e braço (3) */
    [-11,11].forEach(x=>P("A1", bolt(V(0,-1,0), .5, 3.5, steel), [x,26.4,0], [x,48,0]));
    /* parafusos de cabeça redonda M8 (2) na lateral, com porcas M8 (1) */
    [[16.2,14,6],[16.2,-12,6],[-16.2,14,6],[-16.2,-12,6]].forEach(([x,y,z])=>{
      const s = Math.sign(x);
      const b = new THREE.Group(); b.add(rot(sphere(.75, steel),0,0,0)); b.children[0].scale.set(.5,1,1); b.add(cylX(.4, 2.2, steel, -s*1.1));
      P("A5", b, [x,y,z], [x+s*14,y,z]);
      P("A4", nut(V(-s,0,0), .4, .8, steel), [x-s*2.3,y,z], [x-s*10,y,z]); });
  }});
