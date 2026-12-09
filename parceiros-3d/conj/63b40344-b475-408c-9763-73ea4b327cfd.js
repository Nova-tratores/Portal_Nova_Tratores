/* luz do para-lamas e luz combinada - 6075 P1 */
REG({ id:"63b40344-b475-408c-9763-73ea4b327cfd", modelo:"P1", onde:"Lanternas combinadas nas bolsas da curva de trás dos dois para-lamas traseiros, luzes de posição/seta (âmbar) nas caixas da frente dos para-lamas e as duas sinaleiras redondas nas pontas do para-lama direito. Desenhado nas coordenadas do trator.", cam:[1.2,.5,.9],
  fonte:"Lâmpadas por especificação elétrica: estacionamento 5 W e setas 21 W nos para-lamas, freio 21 W (Manual de Serviço Linha 6000, p. 357). O manual não traz a montagem das lanternas; os passos seguem o desenho. A lanterna direita aparece aberta (corpo, lente, soquetes, fios e lâmpadas, como no desenho); a esquerda e as luzes da frente aparecem inteiras. Posição das luzes da frente simplificada (ao lado das traseiras, para caber na vista).",
  numDesenho:{"A3":"3","A2":"4","A8":"5","A9":"6"},
  alias:{"A10":["A15","A4","A7","A1","A3","A5"]},
  steps:[
    {t:"Lâmpadas", d:"Coloque a lâmpada de 21/5 W (A3) e a de 5 W (A5) nos soquetes (A7) da lanterna.", refs:["A3","A5","A7"]},
    {t:"Soquetes no corpo", d:"Gire os soquetes no corpo da lanterna (A15) até travar. A lente (A4) e a fiação (A1) vêm junto com a lanterna: não são vendidas separadas.", refs:["A7","A15","A4","A1"]},
    {t:"Lanterna no para-lamas", d:"Passe os prisioneiros da lanterna pelo para-lamas e prenda com arruela lisa (A2), arruela de pressão (A8) e porca (A9). Lado direito: lanterna combinada direita (A10); lado esquerdo: A13.", refs:["A2","A8","A9","A10","A13"]},
    {t:"Luzes da frente", d:"Monte as luzes de posição e seta (A11 direita, A14 esquerda) com a lâmpada de estacionamento (A6), e as sinaleiras (A16 dianteira, A12 traseira).", refs:["A11","A14","A6","A16","A12"]},
    {t:"Testar", d:"Ligue a chave e teste posição, setas, pisca-alerta e luz de freio.", refs:["A10","A13"]}],
  build(P){
    const zn = M.zinc(), blk = M.plastic(), red = M.color(0xc0201a,.1,.2), amb = M.color(0xe08a1a,.1,.2), clr = M.glass();
    const lensMat = () => canvasMat(256, 128, (x,w,h)=>{ x.fillStyle="#c0201a"; x.fillRect(0,0,w,h); x.fillStyle="#e08a1a"; x.fillRect(0,0,w/3,h); x.fillStyle="#e8e8e8"; x.fillRect(w*.66,0,w*.34,h); x.strokeStyle="#333"; x.lineWidth=4; x.strokeRect(2,2,w-4,h-4); }, {fallback:0xc0201a, transparent:false, rough:.25});
    /* corpo da lanterna (sem lente): lente em +X */
    const body = () => { const o = new THREE.Group(); const b = mesh(extX(rrect(20, 9, 2), 6, .5), blk); b.position.x = -6; o.add(b);
      [[-5],[5]].forEach(([z])=>o.add(cylX(1.8, 3, blk, -7.5, 0, z))); [[-8,3],[8,-3]].forEach(([z,y])=>o.add(cylX(.4, 4, zn, -8, y, z))); return o; };
    const lens = () => { const o = new THREE.Group(); o.add(box(1.2, 9.4, 20.4, M.color(0x8e1712,.1,.25))); const d = mesh(new THREE.PlaneGeometry(20.4, 9.4), lensMat()); d.rotation.y = Math.PI/2; d.position.x = .62; o.add(d); return o; };
    const bulb = (r) => wrap(cylX(.75, 1.4, M.brass(), -.7), sphere(r, clr, .9, 0, 0));
    /* lanterna direita aberta (z negativo) */
    /* lanternas traseiras nas bolsas da curva de trás dos para-lamas (x 297, y 124,5, z ±81); luzes da frente nas caixas da frente dos para-lamas */
    const RX = 297.4, RY = 124.5, RZ = -81, PR = (ref, o, b, off) => P(ref, o, [b[0]+RX, b[1]+RY, b[2]], off);
    PR("A15", body(), [0,0,RZ], [-10,0,0]);
    PR("A4", lens(), [.6,0,RZ], [10,0,0]);
    [[-5],[5]].forEach(([z],i)=>{ PR("A7", wrap(cylX(1.6, 1.6, M.dark()), box(1, .5, 2.4, M.dark(), -.8, 0, 0)), [-9.5,0,RZ+z], [-20,0,z*.4]);
      PR(i ? "A5" : "A3", bulb(i ? .9 : 1.25), [-6.5,0,RZ+z], [-14,0,z*.4]); });
    PR("A1", wrap(tube([[0,0,-5],[-3,-1,-5],[-6,-3,0],[-3,-1,5],[0,0,5]], .25, M.wire(0x222222), 30), tube([[-6,-3,0],[-9,3,0]], .35, M.wire(0x222222), 10)), [-6,3,RZ], [-26,-4,0]);
    [[-8,3],[8,-3]].forEach(([z,y])=>{ PR("A2", washer(V(-1,0,0), .9, .45, .15, zn), [-9.4,y,RZ+z], [-28,0,0]);
      PR("A8", torus(.5,.1, zn, "x"), [-9.6,y,RZ+z], [-30,0,0]);
      PR("A9", nut(V(1,0,0), .42, .65, zn), [-10,y,RZ+z], [-32,0,0]); });
    /* lanterna combinada esquerda inteira */
    PR("A13", wrap(body(), (()=>{ const l = lens(); l.position.x = .6; return l; })()), [0,0,81], [10,0,6]);
    /* luzes de posição e seta da frente (P & T) */
    const pt = (ref, z) => { const o = new THREE.Group(); const b = mesh(extX(rrect(11, 6, 1.8), 4, .4), blk); b.position.x = -4; o.add(b);
      const l1 = box(.8, 5.6, 5.2, amb, .4, 0, 2.7); const l2 = box(.8, 5.6, 5.2, M.color(0xf0f0ee,.1,.15), .4, 0, -2.7); o.add(l1); o.add(l2); o.rotation.y = Math.PI;
      P(ref, o, [165.8,147.6,z], [-8,0,0]); };
    pt("A11", -93); pt("A14", 93);
    P("A6", rot(bulb(.9), 0,180,0), [168.2,147.6,-90.3], [-8,6,0]);
    /* sinaleiras (seta redonda) */
    const sig = (ref, x, z, m) => { const o = new THREE.Group(); o.add(cylX(3.2, 3, blk)); const l = lathe([[0,0],[3,0],[2.6,1.4],[0,1.8]], m, 28); l.rotation.z = -Math.PI/2; l.position.x = 1.5; o.add(l);
      o.add(cylX(.5, 3, zn, -2.5)); P(ref, o, [x,89.6,z], [0,-8,0]); };
    sig("A12", 304, -81, amb);
    { const o = new THREE.Group(); o.add(cylX(3.2, 3, blk)); const l = lathe([[0,0],[3,0],[2.6,1.4],[0,1.8]], amb, 28); l.rotation.z = Math.PI/2; l.position.x = -1.5; o.add(l);
      o.add(cylX(.5, 3, zn, 2.5)); P("A16", o, [141,104,-81], [0,-8,0]); }
  }});
