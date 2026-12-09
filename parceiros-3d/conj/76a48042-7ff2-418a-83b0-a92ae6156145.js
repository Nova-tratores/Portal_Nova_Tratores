/* tampa da caixa de distribuição - 6075 P1 (figura sem peças cadastradas: tudo na ref 1) */
REG({ id:"76a48042-7ff2-418a-83b0-a92ae6156145", modelo:"P1",
  onde:"Frente do motor: tampa de ferro fundido que cobre as engrenagens de distribuição, atrás da polia do virabrequim e do ventilador.",
  cam:[-1.3,.5,.8],
  fonte:"Tampa dianteira: Manual de Serviço Linha 6000, p. 109-111 (remoção, desmontagem, montagem com selante e engrenagens sincronizadoras). Torques: p. 80, conjunto da tampa dianteira (parafusos de montagem 25 ± 3 Nm, parafusos da tampa da IPG 25 ± 3 Nm, plugue de drenagem da graxa 12 ± 2 Nm, parafuso banjo 13 ± 2 Nm, bico de graxa 6 ± 1 Nm, polia do virabrequim 52 ± 5 Nm); carcaça do mancal do eixo de comando 20,32 a 24,4 Nm (p. 113). Tabela em texto corrido: conferir. Esta figura não tem peças cadastradas no Portal: o conjunto inteiro do desenho (tampa, mancais do eixo da bomba hidráulica, engrenagem da bomba injetora, polia, alojamento do termostato e ferragens) está na ref 1. Posições aproximadas pelo desenho.",
  steps:[
    {t:"Anéis e mancais", d:"Anéis de vedação da saída de água; prense o mancal e coloque o anel de retenção (p. 110).", refs:["1"]},
    {t:"Eixo da bomba hidráulica", d:"Prense a vedação de óleo e a engrenagem da bomba hidráulica (pinhão); vire a peça, coloque o espaçador, a polia de transmissão principal, o mancal pequeno e o bico de graxa (p. 110).", refs:["1"]},
    {t:"Engrenagens", d:"Alinhe as marcas duplas da engrenagem intermediária com as do pinhão do virabrequim, e a marca dupla da engrenagem da bomba injetora com a marca simples da intermediária (p. 111).", refs:["1"]},
    {t:"Tampa no bloco", d:"Monte a tampa com selante líquido. Parafusos de montagem: <em>25 ± 3 Nm</em>; tampa da IPG: <em>25 ± 3 Nm</em> (p. 80, conferir).", refs:["1"]},
    {t:"Carcaça do mancal", d:"Óleo dentro da carcaça do mancal e monte com a junta, rebaixo para cima: <em>20,32 a 24,4 Nm</em> (p. 113).", refs:["1"]},
    {t:"Polia e termostato", d:"Polia do virabrequim: <em>52 ± 5 Nm</em> (p. 80). Alojamento do termostato com junta nova; bico de graxa <em>6 ± 1 Nm</em>. Lubrifique o mancal a cada 600 horas (p. 109).", refs:["1"]}],
  build(P){
    const Q = (o, b, e) => P("1", o, b, e, true);
    const cast = M.cast(), steel = M.steel(), zinc = M.zinc(), rub = M.rubber();
    const HY = [0, 24, -12], IP = [0, 25, 14], WP = [0, 13, -2];
    /* tampa: forma no plano Y-Z (extX: x da forma = -Z, y = Y) */
    { const o = new THREE.Group();
      const s = new THREE.Shape(); const pts = [[-24,-6],[-10,-10],[10,-10],[24,-4],[27,12],[24,34],[12,40],[-6,40],[-22,36],[-27,22],[-27,6]];
      pts.forEach(([a,b],i)=> i ? s.lineTo(a,b) : s.moveTo(a,b)); s.closePath();
      s.holes.push(circle(0,0,5.4)); s.holes.push(circle(-IP[2],IP[1],6.5)); s.holes.push(circle(-HY[2],HY[1],4.2));
      const pl = mesh(extX(s, 1.6, .3), cast); pl.position.x = 1; o.add(pl);
      const rim = mesh(extX((()=>{ const r = new THREE.Shape(); pts.forEach(([a,b],i)=> i ? r.lineTo(a*1.0,b) : r.moveTo(a,b)); r.closePath();
        const h = new THREE.Path(); pts.slice().reverse().forEach(([a,b],i)=>{ const c = [a*.92, 15+(b-15)*.9]; i ? h.lineTo(...c) : h.moveTo(...c); }); h.closePath(); r.holes.push(h); return r; })(), 6, .2), cast);
      rim.position.x = 2.6; o.add(rim);
      o.add(annX(7.5, 5.4, 3, cast, -1.5, 0, 0)); o.add(annX(9, 6.5, 2.4, cast, -.9, IP[1], IP[2])); o.add(annX(7.5, 4.2, 4, cast, -2.5, HY[1], HY[2]));
      const wpf = mesh(extX(rrect(12, 12, 2), 2, .2), cast); wpf.position.set(-.8, WP[1], WP[2]); o.add(wpf);
      Q(o, [0,0,0], [10,0,0]); }
    /* ferragens de fixação da tampa */
    [[-6,-24],[-9,-10],[-9,10],[-4,24],[12,27],[34,24],[40,12],[40,-6],[36,-22],[22,-27],[6,-27]].forEach(([y,z])=>Q(bolt(V(1,0,0), .4, 3.5, zinc, .75), [-.6, y, z], [-22, y*1.15, z*1.15]));
    /* retentor dianteiro e polia do virabrequim */
    Q(annX(5.4, 3.4, 1.2, rub), [-2.6, 0, 0], [-14, 0, 0]);
    { const o = new THREE.Group(), m = M.cast();
      o.add(lathe([[3.3,0],[9.8,0],[10,.4],[10,3.6],[9.8,4],[6,4],[5.2,1.6],[3.3,1.6]], m, 56).rotateZ(Math.PI/2));
      for(let k=0;k<5;k++){ const g = torus(9.9, .12, M.dark(), "x"); g.position.x = -.8 - k*.6; o.add(g); }
      o.add(annX(9.8, 7.4, 1.2, rub, -2.2, 0, 0));
      Q(o, [-4, 0, 0], [-36, 0, 0]); }
    Q(washer(V(1,0,0), 2.6, 1.1, .5, steel), [-9.2, 0, 0], [-46, 0, 0]);
    Q(bolt(V(1,0,0), 1, 6, zinc, 1.7), [-9.6, 0, 0], [-54, 0, 0]);
    /* eixo de acionamento da bomba hidráulica / polia do ventilador */
    { const b = annX(4.2, 2, 1.8, steel); Q(b, [-1.6, HY[1], HY[2]], [-16, HY[1]+4, HY[2]]); }
    Q(torus(4, .12, zinc, "x"), [-2.4, HY[1], HY[2]], [-20, HY[1]+4, HY[2]]);
    Q(annX(4.2, 2, 1.8, steel), [1.6, HY[1], HY[2]], [-24, HY[1]+4, HY[2]]);
    Q(torus(4, .12, zinc, "x"), [3.6, HY[1], HY[2]], [-28, HY[1]+4, HY[2]]);
    Q(annX(2.6, 2, 1.4, steel), [.2, HY[1], HY[2]], [-31, HY[1]+4, HY[2]]);
    { const o = new THREE.Group(); o.add(cylX(2, 12, steel, 1)); const g = mesh(extX(gearShape(4.6, 5.1, 32, 1.9), 2.4), steel); g.position.x = 4.6; o.add(g);
      Q(o, [0, HY[1], HY[2]], [-40, HY[1]+4, HY[2]]); }
    { const s = new THREE.Shape(), N = 96; for(let i=0;i<=N;i++){ const a = i/N*Math.PI*2, k = Math.max(0, Math.cos(6*a)), r = 1.6 + 1.2*Math.pow(k,.6); i ? s.lineTo(Math.cos(a)*r, Math.sin(a)*r) : s.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
      Q(mesh(extX(s, 1.4, .1), M.poly()), [8.2, HY[1], HY[2]], [24, HY[1]+4, HY[2]]); }
    { const o = new THREE.Group(); o.add(cylX(3.6, 2.4, cast)); for(let k=0;k<4;k++){ const a = k/4*Math.PI*2+.78; o.add(cylX(.5, 2.2, steel, -1.6, Math.cos(a)*2.6, Math.sin(a)*2.6)); }
      Q(o, [-5.6, HY[1], HY[2]], [-50, HY[1]+4, HY[2]]); }
    Q(torus(4.3, .15, rub, "x"), [-1, HY[1], HY[2]], [-12, HY[1]+12, HY[2]-6]);
    /* engrenagem da bomba injetora e tampa da IPG */
    { const o = new THREE.Group(); const g = mesh(extX(gearShape(7.4, 8, 56, 2.4), 2.6), steel); o.add(g); o.add(annX(3.2, 1.8, 3.6, steel, -.5));
      Q(o, [4.2, IP[1], IP[2]], [34, IP[1]+6, IP[2]+8]); }
    Q(torus(3.4, .16, rub, "x"), [3.2, IP[1], IP[2]], [26, IP[1]+6, IP[2]+8]);
    { const s = disc(9, 0); Q(mesh(extX(s, .2), M.gasket()), [-2.3, IP[1], IP[2]], [-18, IP[1]+6, IP[2]+8]);
      const c = new THREE.Group(); c.add(cylX(9, 1, cast)); c.add(cylX(6, 1, cast, -.9)); Q(c, [-2.9, IP[1], IP[2]], [-26, IP[1]+6, IP[2]+8]); }
    for(let k=0;k<4;k++){ const a = k/4*Math.PI*2+.78; Q(bolt(V(1,0,0), .4, 2.5, zinc, .75), [-3.5, IP[1]+Math.cos(a)*7.6, IP[2]+Math.sin(a)*7.6], [-34, IP[1]+6+Math.cos(a)*7.6, IP[2]+8+Math.sin(a)*7.6]); }
    /* carcaça do mancal do eixo de comando */
    { const o = new THREE.Group(); o.add(cylX(4, 2.6, cast)); o.add(box(1.4, 9.6, 3, cast, 0, 0, 0)); Q(o, [-1.4, 12, 16], [-22, 8, 26]); }
    [[4.4,0],[-4.4,0]].forEach(([dy])=>Q(bolt(V(1,0,0), .4, 2.4, zinc, .75), [-2.8, 12+dy, 16], [-30, 8+dy, 26]));
    /* face da bomba d'água: junta e bujões */
    { const s = rrect(12, 12, 2); s.holes.push(circle(0,0,3.6)); [[4.6,4.6],[-4.6,4.6],[4.6,-4.6],[-4.6,-4.6]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      Q(mesh(extX(s, .2), M.gasket()), [-1, WP[1], WP[2]], [-20, WP[1]-4, WP[2]-6]); }
    [[-3,6],[3,6]].forEach(([y,z])=>Q(wrap(hexX(.8, .8, zinc), cylX(.6, 1, zinc, .8)), [-1.2, WP[1]+y-12, WP[2]+z-12], [-16, WP[1]+y-16, WP[2]+z-18]));
    /* alojamento do termostato (frente do cabeçote) */
    const TS = [6, 47, -4];
    { const o = new THREE.Group(); o.add(rbox(10, 7, 10, 2, cast)); o.add(cylY(4.4, 3, cast, 0, 4.5, 0)); o.add(cylX(1.8, 6, cast, -6, -1, 2));
      Q(o, TS, [TS[0], TS[1]+8, TS[2]-20]); }
    Q(torus(3.8, .18, rub), [TS[0], TS[1]+6.1, TS[2]], [TS[0], TS[1]+16, TS[2]-20]);
    { const o = new THREE.Group(); o.add(cylY(3.6, .6, M.brass())); o.add(cylY(1.6, 3.2, M.brass(), 0, -2, 0)); o.add(cylY(.4, 2, M.steel(), 0, 1.2, 0));
      Q(o, [TS[0], TS[1]+6, TS[2]], [TS[0], TS[1]+22, TS[2]-20]); }
    Q(torus(4.2, .18, rub), [TS[0], TS[1]+6.5, TS[2]], [TS[0], TS[1]+27, TS[2]-20]);
    { const o = new THREE.Group(); o.add(cylY(5, 1.6, cast)); o.add(tube([[0,.6,0],[0,3,0],[-2,5,0],[-7,5.5,0]], 2, cast, 20)); Q(o, [TS[0], TS[1]+7.4, TS[2]], [TS[0], TS[1]+34, TS[2]-20]); }
    [0,2.1,4.2].forEach(a=>Q(bolt(V(0,-1,0), .3, 2.2, zinc, .55), [TS[0]+Math.cos(a)*4.4, TS[1]+9, TS[2]+Math.sin(a)*4.4], [TS[0]+Math.cos(a)*4.4, TS[1]+42, TS[2]-20+Math.sin(a)*4.4]));
    Q(wrap(hexY(.9, .9, M.brass()), cylY(.5, 2, M.brass(), 0, -1.2, 0)), [TS[0]+5.4, TS[1]+1, TS[2]+3], [TS[0]+12, TS[1]+10, TS[2]-8]);
    Q(tube([[-3,-1,2],[-8,-1,2],[-12,-6,4],[-12,-14,6]], 1.4, M.hose()).translateX(0), TS.map((v,i)=>v+[-3,0,0][i]), [TS[0]-10, TS[1], TS[2]-26]);
    Q(wrap(torus(1.55, .1, zinc, "x"), box(.6,.8,.6, zinc, 0, 1.8, 0)), [TS[0]-11, TS[1]-1, TS[2]+2], [TS[0]-18, TS[1]+4, TS[2]-26]);
    /* tubo de graxa e bico */
    Q(tube([[0,0,0],[0,-4,0],[0,-8,3],[0,-10,8]], .3, steel), [-1, HY[1]+5, HY[2]+4], [-14, HY[1]+12, HY[2]+10]);
    Q(wrap(hexX(.5, .6, zinc), sphere(.4, zinc).translateX(-.5)), [-2.2, HY[1]+3.4, HY[2]-3.8], [-18, HY[1]+12, HY[2]-10]);
    /* sensor com suporte */
    { const o = new THREE.Group(); o.add(box(.4, 3, 2.6, M.dark())); o.add(cylX(.8, 2, M.plastic(), -1.2)); Q(o, [-1.2, -8, -16], [-16, -16, -22]); }
  }});
