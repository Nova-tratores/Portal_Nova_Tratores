/* Eixo Propulsor (cardan da tração 4x4) — 6075 P1 (6075G86) */
REG({ id:"da84d4b9-49b4-40f8-b121-ed6bc176d603", modelo:"P1",
  onde:"Embaixo do trator, no meio: leva a força da saída 4x4 da transmissão (atrás) até o pinhão do eixo dianteiro (na frente), dentro de dois tubos de proteção, com um rolamento intermediário no meio.",
  cam:[.4,.5,1.2],
  fonte:"Desenho 6075G86 do catálogo P1. O Manual de Serviço Linha 6000 não traz o eixo propulsor: sem torques, passos na ordem do desenho. Comprimento estimado pelo entre eixos de 2220 mm da ficha técnica (cerca de 160 cm entre a transmissão e o eixo dianteiro). As coifas e abraçadeiras aparecem nas duas pontas, como no desenho, embora o Portal cadastre 1 de cada. A posição do eixo curto (A19) é suposta (ponta traseira, na saída da transmissão).",
  numDesenho:{"A5":"1","A2":"3","A1":"4","A13":"6","A16":"6","A4":"7","A17":"8","A21":"9","A8":"11","A9":"13","A15":"15","A18":"16","A11":"17"},
  semModelo:{
    "A3":"Eixo cardan da versão com eixo dianteiro ZF: troca o eixo A4 nessa versão; mesma forma, por isso não aparece junto.",
    "A6":"Luva do cardan da versão com eixo dianteiro ZF: troca a luva A13 nessa versão; mesma forma, por isso não aparece junto."},
  steps:[
    {t:"Proteção traseira", d:"Prenda a proteção traseira (A18) pela flange na transmissão com os parafusos M10 x 25 (A12) e M10 x 40 (A20), com arruelas de pressão (A14).", refs:["A18","A12","A20","A14"]},
    {t:"Suporte do rolamento", d:"Monte o rolamento intermediário (A1) no suporte (A17) e prenda o suporte com os parafusos flangeados M8 x 16 (A11).", refs:["A1","A17","A11"]},
    {t:"Eixo curto e luva traseira", d:"Encaixe o eixo curto (A19) na saída 4x4 e a luva (A16) nele; trave com o pino 8 x 45 (A2). Engraxe pelo pino graxeiro (A5).", refs:["A19","A16","A2","A5"]},
    {t:"Eixo cardan", d:"Passe o eixo cardan (A4) pelo rolamento até a luva traseira; na frente, a luva (A13) com o outro pino (A2).", refs:["A4","A13","A2"]},
    {t:"Proteção dianteira", d:"Coloque a proteção dianteira (A15) e prenda no suporte com os parafusos M10 x 85 (A9), arruelas (A10) e porcas de nylon M10 (A7).", refs:["A15","A9","A10","A7"]},
    {t:"Coifas", d:"Coifas de borracha (A8) nas pontas das proteções, presas com as abraçadeiras (A21).", refs:["A8","A21"]}],
  loff:{},
  build(P){
    const blk = M.color(0x26282b, .35, .55), steel = M.steel(), zinc = M.zinc();
    /* eixo cardan longo, com estrias nas pontas */
    { const o = new THREE.Group(); o.add(cylX(1.6, 112, steel, -6));
      [-60,48].forEach(x=>o.add(mesh(extX(gearShape(1.55, 1.8, 18), 8), steel))); o.children[1].position.x = -66; o.children[2].position.x = 44;
      P("A4", o, [0,0,0], [0,-12,0]); }
    /* luvas */
    const luva = () => { const o = new THREE.Group(); o.add(lathe([[1.7,0],[2.7,0],[2.9,.8],[2.9,9.2],[2.7,10],[1.7,10]], steel)); o.children[0].rotation.z = -Math.PI/2; o.children[0].position.x = -5; return o; };
    P("A13", luva(), [-68,0,0], [-68,-20,0]);
    P("A16", luva(), [55,0,0], [55,-20,0]);
    [-68,55].forEach(x=>P("A2", cylY(.4, 6.4, zinc), [x+1,0,0], [x+1,-32,0]));
    P("A5", wrap(hexY(.5, .6, M.brass()), cylY(.35, .9, M.brass(), 0, .7, 0), sphere(.35, M.brass(), 0, 1.3, 0)), [57,2.9,0], [57,-10,0]);
    /* eixo curto traseiro */
    { const o = new THREE.Group(); o.add(cylX(1.7, 18, steel, 9)); o.add(mesh(extX(gearShape(1.6,1.85,18), 6), steel)); o.children[1].position.x = 12;
      P("A19", o, [58,0,0], [68,-28,0]); }
    /* rolamento intermediário e suporte */
    { const o = new THREE.Group(); o.add(annX(3.6, 1.6, 2, steel, -1)); o.add(annX(3.2, 2.0, 2.05, M.rubber(), -1.02));
      P("A1", o, [30,0,0], [30,-10,-14]); }
    { const o = new THREE.Group();
      const s = rrect(14, 12, 2, 0, 1); s.holes.push(circle(0,0,3.7)); o.add(mesh(extX(s, 1, .2), blk)); o.children[0].position.x = -.5;
      const top = rbox(6, 1, 18, .3, blk); top.position.set(2.5,7.5,0); o.add(top);
      P("A17", o, [30,0,0], [30,18,-14]); }
    [-6,6].forEach(z=>{
      P("A11", bolt(V(0,-1,0), .4, 2, zinc), [32.5,8.6,z], [32.5,30,z]);
      P("A14", torus(.65, .14, zinc, "y"), [32.5,8.1,z], [32.5,26,z]); });
    /* proteção dianteira (tubo) com orelha de fixação */
    { const o = new THREE.Group();
      o.add(lathe([[4.4,0],[5,0],[5,40],[4.4,40]], blk)); o.children[0].rotation.z = -Math.PI/2;
      const ear = rbox(7, 6, 18, 1, blk); ear.position.set(37,4,0); o.add(ear);
      P("A15", o, [-76,0,0], [-76,22,10]); }
    [-5,5].forEach(z=>{
      P("A9", bolt(V(0,-1,0), .5, 8.5, zinc), [-38,8.3,z], [-38,38,z]);
      P("A10", washer(V(0,1,0), 1.2, .55, .5, zinc), [-38,7.6,z], [-38,33,z]);
      P("A7", nut(V(0,1,0), .5, 1.2, M.color(0xcfd4cf,.6,.35)), [-38,-1.7,z], [-38,-14,z]); });
    /* proteção traseira (tubo) com flange redonda */
    { const o = new THREE.Group();
      o.add(lathe([[4.4,0],[5,0],[5,34],[4.4,34]], blk)); o.children[0].rotation.z = -Math.PI/2;
      const f = disc(9, 4.4); for(let k=0;k<6;k++){ const a=k/6*Math.PI*2; f.holes.push(circle(Math.cos(a)*7, Math.sin(a)*7, .55)); }
      const fl = mesh(extX(f, 1.2, .1), blk); fl.position.x = 33.8; o.add(fl);
      const ear = rbox(6, 5, 16, 1, blk); ear.position.set(3,4,0); o.add(ear);
      P("A18", o, [44,0,0], [60,22,10]); }
    for(let k=0;k<6;k++){ const a = k/6*Math.PI*2, y = Math.cos(a)*7, z = -Math.sin(a)*7;
      const r = k%2 ? "A20" : "A12", L = k%2 ? 4 : 2.5;
      P(r, bolt(V(1,0,0), .5, L, zinc), [77.5,y,z], [100,y,z]);
      P("A14", torus(.75, .15, zinc, "x"), [78.1,y,z], [95,y,z]); }
    /* coifas de borracha e abraçadeiras nas duas pontas */
    const coifa = () => { const pts = []; for(let i=0;i<=12;i++){ pts.push([ (i%2? 4.6 : 3.4) - i*.12, i*.8 ]); }
      const o = lathe([[2.2,-1],...pts,[2.2,10.6]], M.rubber(), 32); o.rotation.z = Math.PI/2; return wrap(o); };
    [[-76,-1],[44,-1]].forEach(([x])=>{
      P("A8", coifa(), [x,0,0], [x-6,-16,10]);
      P("A21", torus(5.1, .3, zinc, "x"), [x+1.5,0,0], [x-2,-16,24]);
      P("A21", torus(2.6, .3, zinc, "x"), [x-9.5,0,0], [x-18,-16,24]); });
  }});
