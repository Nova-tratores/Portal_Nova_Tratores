/* Conjunto Suporte — 6075 P1 (6075G80) */
REG({ id:"4eaf25be-476e-4749-aeb7-921931c332b9", modelo:"P1",
  onde:"Na frente do motor, em volta do radiador: chapas laterais vazadas de proteção do radiador (esquerda e direita), placa de baixo e o tirante que apoia o capô.",
  cam:[-1,.6,1],
  fonte:"Desenho 6075G80 do catálogo P1. O manual cita só que, para tirar o radiador, se abrem o capô e os painéis laterais e se removem as vedações (p. 137); não há montagem nem torques destas chapas. Passos na ordem do desenho. A placa inferior (A3) não aparece no desenho e foi posta embaixo, entre as chapas laterais, por suposição; o parafuso de fixação do cabo (A7) foi posto no tirante. As duas cantoneiras pequenas (nº 4 do desenho) não têm peça na lista do Portal e não foram modeladas. Medidas estimadas (chapas ~32 x 62 cm).",
  numDesenho:{"A1":"1","A8":"8","A9":"9","A6":"3","A2":"10"},
  steps:[
    {t:"Placa de baixo", d:"Prenda a placa inferior de proteção do radiador (A3) com os parafusos M8 (A10).", refs:["A3","A10"]},
    {t:"Chapas laterais", d:"Chapa esquerda (A4) e direita (A5): parafusos M6 (A9) com o espaçador (A8) entre a chapa e o suporte, e parafusos M6 (A1) nas bordas.", refs:["A4","A5","A9","A8","A1"]},
    {t:"Tirante do capô", d:"Tirante suporte do capô (A6) e suporte de ligação da proteção da ventoinha (A2) com parafusos M6 (A1); prenda o cabo com o parafuso (A7).", refs:["A6","A2","A7"]}],
  build(P){
    const st = M.color(0x24272a,.4,.5), zn = M.zinc(), ZS = 31;
    const side = (s) => { const sh = new THREE.Shape(); sh.moveTo(-16,-31); sh.lineTo(16,-31); sh.lineTo(16,22); sh.lineTo(8,31); sh.lineTo(-16,31); sh.closePath();
      for(let i=0;i<8;i++){ const y = -26 + i*6.4; if(i===4) continue; sh.holes.push(rrect(18, 1.8, .9, -1, y)); }
      sh.holes.push(circle(10,-24,.4)); sh.holes.push(circle(-12,26,.4));
      const o = new THREE.Group(); const m = mesh(extZ(sh, .25), st); m.position.z = -.125; o.add(m);
      /* aba dobrada de trás */
      o.add(box(.25, 62, 3, st, 16, 0, -s*1.5));
      return o; };
    P("A4", side(1), [0,0,ZS], [0,0,24]);
    P("A5", side(-1), [0,0,-ZS], [0,0,-24]);
    /* placa inferior */
    { const s = rrect(32, 2*ZS, 2); for(let i=0;i<4;i++) s.holes.push(rrect(20,2.2,1,-1,-18+i*12));
      P("A3", mesh(extY(s, .3), st), [0,-31.3,0], [0,-20,0]); }
    [[-12,ZS-5],[12,ZS-5],[-12,-ZS+5],[12,-ZS+5]].forEach(([x,z])=>P("A10", bolt(V(0,1,0), .4, 1.6, zn, .75), [x,-31.6,z], [0,-30,0]));
    [[-4,-10],[-8,-10]].forEach(([x,y])=>{ P("A1", bolt(V(0,0,-1), .3, 1.25, zn, .55), [x,y,ZS+.4], [0,0,40]); P("A1", bolt(V(0,0,1), .3, 1.25, zn, .55), [x,y,-ZS-.4], [0,0,-40]); });
    /* parafusos de cima com espaçador */
    [ZS, -ZS].forEach(z=>{ const s = z>0?1:-1;
      P("A9", bolt(V(0,0,-s), .3, 1.6, zn, .55), [-12,26,z+s*.8], [0,0,s*40]);
      P("A8", washer(V(0,0,s), .9, .32, .1, zn), [-12,26,z+s*.2], [0,0,s*32]); });
    /* tirante suporte do capô (nº 3) */
    { const s = new THREE.Shape(); s.moveTo(-4,0); s.lineTo(4,0); s.lineTo(4,28); s.lineTo(1,40); s.lineTo(-3,40); s.lineTo(-4,28); s.closePath();
      const o = new THREE.Group(); const pl = mesh(extZ(s, .4), st); o.add(pl);
      o.add(box(8, .4, 7, st, 0, 0, 3.5)); o.add(box(.4, 12, 7, st, 4, 6, 3.5));
      o.add(cylZ(1, 3, zn, -1, 38.5, 1.5));
      P("A6", o, [10,4,0], [12,30,0]); }
    P("A7", bolt(V(0,0,-1), .4, 1.6, zn, .75), [9,28,.9], [12,50,6]);
    /* suporte de ligação da proteção da ventoinha (nº 10) */
    { const s = new THREE.Shape(); s.moveTo(0,0); s.lineTo(6,0); s.lineTo(6,4); s.lineTo(3,4); s.lineTo(3,12); s.lineTo(8,16); s.lineTo(8,20); s.lineTo(0,20); s.closePath();
      P("A2", mesh(extX(s, .4), st), [14,0,ZS-12], [10,0,20]); }
  }});
