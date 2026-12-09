/* Conj. Radiador Importado — 6075 P1 (6075G14) */
REG({ id:"b2c10e3c-3de1-4785-8643-c65e9a0e5da2", modelo:"P1",
  onde:"Na frente do trator, atrás da grade do capô e à frente da ventoinha do motor. O tanque de expansão fica no alto, do lado direito.",
  cam:[-1.1,.55,.9],
  fonte:"Desenho 6075G14 do catálogo P1. Remoção do radiador: Manual de Serviço Linha 6000, p. 137; tampa de 13 psi e tanque de compensação: p. 136; capacidade 10 L e tanque de 2 L: p. 133. Torques: tabela \"Radiador\", p. 82. Medidas do núcleo estimadas pelo desenho (sem medida de fábrica). As peças \"Não pode ser trocado separado\" (A15 e A4) foram ligadas ao radiador e à coifa da ventoinha pela posição no desenho; conferir.",
  alias:{"A11":["A2","A10"]},
  numDesenho:{"A13":"13","A16":"17","A17":"16","A18":"18","A8":"4","A9":"2","A10":"6","A6":"7","A14":"9","A3":"10","A2":"5"},
  steps:[
    {t:"Proteção da frente", d:"Solte os parafusos (A16) e tire a tela de proteção (A13) da frente do radiador para limpar.", refs:["A13","A16"]},
    {t:"Drenar", d:"Com o motor frio, abra a tampa do radiador (A17) e o bujão do dreno (A18). A tampa trabalha a 13 psi; nunca abra com o motor quente (p. 136).", refs:["A17","A18"]},
    {t:"Mangueiras", d:"Solte as abraçadeiras e tire as mangueiras de entrada (A8) e de saída (A9). Torque das abraçadeiras: <em>5 ± 1 Nm</em>.", refs:["A8","A9"]},
    {t:"Tanque de expansão", d:"Solte o tubo (A6) com o clipe (A1), os parafusos (A12, A5) e retire o tanque (A2) com a tampa (A10) e os suportes (A14, A3).", refs:["A6","A1","A12","A5","A2","A10","A14","A3"]},
    {t:"Coifa da ventoinha", d:"Tire a estrutura da coifa (A7) com o anel (A4) e o batente de proteção.", refs:["A7","A4"]},
    {t:"Radiador", d:"Solte os parafusos de fixação e levante o radiador (A15). Parafusos de montagem do radiador: <em>25 ± 3 Nm</em>. Na montagem, inverta a ordem e complete o líquido só pelo tanque de expansão.", refs:["A15"]}],
  build(P){
    const alu = M.alu(), dark = M.dark(), steel = M.steel(), rub = M.hose();
    /* radiador: núcleo, tanques e laterais */
    { const o = new THREE.Group();
      o.add(box(4.6, 62, 54, dark));
      for(let i=0;i<27;i++) o.add(box(4.8, 62, .35, alu, 0, 0, -26+i*2));
      for(let j=0;j<12;j++) o.add(box(4.9, .25, 54, M.sheet(), 0, -28+j*5.1, 0));
      const tt = rbox(7, 6, 56, 1.2, alu); tt.position.set(0, 34, 0); o.add(tt);
      const tb = rbox(7, 6, 56, 1.2, alu); tb.position.set(0, -34, 0); o.add(tb);
      [-29.5, 29.5].forEach(z=>{ o.add(box(6, 78, 3, steel, 0, 0, z));
        [-20, 0, 20].forEach(y=>o.add(box(4, 5, 1.2, steel, 4, y, z+(z>0?1:-1)*1.5))); });
      o.add(cylY(2.4, 4, alu, 0, 38.5, -12)); o.add(cylY(3, .8, alu, 0, 40.5, -12));
      o.add(cylX(2.3, 7, alu, 5, 33.5, 12)); o.add(cylX(2.3, 7, alu, 5, -33.5, -14));
      o.add(cylX(.4, 4, alu, 2, 39, -12.8));
      P("A15", o, [0,0,0], [0,0,0]); }
    P("A17", wrap(cylY(3.4, 1.4, steel, 0, 0, 0), cylY(1, .6, steel, 0, .9, 0), box(5.8, .6, .9, steel, 0, 1.2, 0)), [0,41.6,-12], [0,16,0]);
    P("A18", wrap(hexY(1.1, 1, steel, 0, 0, 0), cylY(.7, 1.6, steel, 0, 1, 0)), [0,-38.5,18], [0,-12,0]);
    /* tela de proteção da frente */
    { const o = new THREE.Group(), s = M.sheet();
      const f = rrect(58, 72, 2); f.holes.push(rrect(54, 68, 1.2));
      o.add(mesh(extX(f, 1, .2), steel));
      for(let i=0;i<18;i++) o.add(box(.15, 68, .12, s, .5, 0, -26+i*3.05));
      for(let j=0;j<22;j++) o.add(box(.15, .12, 54, s, .5, -33+j*3.1, 0));
      P("A13", o, [-9,0,0], [-30,0,0]); }
    [[33,26],[33,-26],[-33,26],[-33,-26]].forEach(([y,z])=>P("A16", bolt(V(1,0,0), .4, 2, M.zinc(), .75), [-9.6,y,z], [-38,0,0]));
    /* coifa: estrutura e anel */
    { const sh = rrect(62, 76, 4); sh.holes.push(circle(0, 0, 26.5));
      const o = wrap(mesh(extX(sh, 1.2, .3), M.black()));
      [[-28,34],[28,34],[-28,-34],[28,-34]].forEach(([z,y])=>o.add(cylX(.6, 1.8, steel, .6, y, z)));
      P("A7", o, [5.5,0,0], [22,0,0]); }
    { const r = lathe([[26.6,0],[27.4,0],[27.4,9],[28.6,11],[27.8,11],[26.6,9.5]], M.plastic(), 48);
      P("A4", rot(wrap(r), 0, 0, -90), [6.7,0,0], [34,0,0]); }
    [[0,27.8],[0,-27.8],[27.8,0]].forEach(([y,z])=>P("A1", box(1.8, 1.4, .8, M.zinc()), [11,y,z], [40,y*.1,z*.1]));
    /* mangueiras */
    P("A8", tube([[8.5,33.5,12],[14,34,12],[20,37,9],[26,40,6],[32,41,4]], 2.6, rub, 40), [0,0,0], [14,10,8]);
    P("A9", tube([[8.5,-33.5,-14],[14,-33,-14],[20,-26,-13],[24,-16,-10],[29,-10,-8]], 2.6, rub, 40), [0,0,0], [14,-10,-8]);
    /* tanque de expansão */
    const TX = 18, TY = 46, TZ = -24;
    { const o = new THREE.Group(), w = M.color(0xeae6da, 0, .55);
      const b = rbox(12, 14, 11, 2.2, w); o.add(b);
      o.add(cylY(2, 2.2, w, 0, 8, 1)); o.add(cylX(.6, 4, w, -7, -5.5, 0));
      o.add(box(10.5, .2, .2, M.color(0x9a8f74), 0, -1, 5.55)); o.add(box(10.5, .2, .2, M.color(0x9a8f74), 0, 3.5, 5.55));
      P("A2", o, [TX,TY,TZ], [0,20,-14]); }
    P("A10", wrap(cylY(2.6, 1.6, M.black(), 0, 0, 0), box(4, .9, .7, M.black(), 0, 1.1, 0)), [TX,TY+10.1,TZ+1], [0,34,-14]);
    P("A14", wrap(box(13, .5, 4, steel, 0, 0, 0), box(.5, 6, 4, steel, -6.5, -3, 0)), [TX,TY+7.3,TZ-3.6], [0,26,-24]);
    P("A3", wrap(box(13, .5, 12, steel, 0, 0, 0), box(.5, 7, 6, steel, -6.5, -3.5, 0)), [TX,TY-7.3,TZ], [0,12,-22]);
    P("A12", bolt(V(0,-1,0), .3, 1.6, M.zinc(), .55), [TX+4,TY+7.8,TZ-3.6], [0,30,-26]);
    P("A5", bolt(V(1,0,0), .5, 2, M.zinc(), .9), [TX-7.6,TY-10,TZ], [-8,8,-22]);
    P("A6", tube([[TX-11,TY-5.5,TZ],[TX-14,TY-6,TZ+4],[8,42,-10],[1.8,39,-12.8]], .45, M.color(0xd9d5c8,0,.5), 40), [0,0,0], [-4,16,-8]);
  }});
