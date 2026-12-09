/* Conjunto Eixo Estriado — 6075 P1 (6075G45) */
REG({ id:"8eb0e3a1-b50d-4ae5-8fd1-d389fc5a7a7e", modelo:"P1",
  onde:"No compartimento traseiro da transmissão, no centro do trator: engrenagens de grupo (baixa, média, super-redutor), cubos e acoplamentos montados no eixo estriado do pinhão; acima, o eixo de acionamento da TDP com seu amortecedor.",
  cam:[-.75,.55,1.05],
  fonte:"Desenho 6075G45 do catálogo P1 (a carcaça e o eixo estriado do desenho, item 25, são de outras figuras). Lista e ordem das peças no eixo: Manual de Serviço Linha 6000, p. 226 (numeração parecida com a do desenho do catálogo); espaçador graduado do eixo estriado: p. 229-230, 234 e 248; porca de crimpagem: p. 177 e 240; eixo da TDP: p. 250; amortecedor: p. 251. Sem torques no manual (tabela da p. 175 sem valores). Os itens 15 a 24 são os 10 tamanhos do espaçador graduado (3,8 a 5,6 mm): na montagem usa-se um só; o modelo mostra todos empilhados como no desenho. A posição do acoplamento z=34 (A16), da bucha (A5), do anel interno (A28) e das peças do suporte do amortecedor (A22, A32, A33, A35) é aproximada.",
  numDesenho:{"A6":"1","A8":"2","A1":"3","A7":"4","A10":"5","A19":"6","A18":"8","A11":"9","A20":"11","A17":"12","A2":"13","A37":"38","A29":"28","A36":"30","A21":"33","A41":"37"},
  semModelo:{"A25":"Engrenagem acionadora 4x4: não aparece no desenho desta figura e o manual não mostra onde ela fica neste eixo."},
  steps:[
    {t:"Espaçador graduado", d:"Escolha o espaçador (um dos itens 15 a 24) para que a distância até o calço fique entre <em>34,24 e 34,44 mm</em> (p. 234). Espessura = 34,34 − T − Z (p. 248). Tamanhos: 3,8 a 5,6 mm.", refs:["A27","A24","A26","A23","A14","A4","A3","A13","A15","A12"]},
    {t:"Bucha e engrenagem z=25", d:"Bucha (A5) com rolamento de agulhas 55x60x30 (A40) e anel interno (A28); acoplamento z=34 (A16) e engrenagem z=25 (A2).", refs:["A5","A40","A28","A16","A2"]},
    {t:"Cubo médio e acoplamento", d:"Cubo acionado médio (A17), acoplamento z=26 (A20) e espaçador (A9).", refs:["A17","A20","A9"]},
    {t:"Super-redutor e baixa", d:"Bucha (A39) com a engrenagem do super-redutor de 43 dentes (A37); bucha da baixa (A11) com a engrenagem da baixa (A18). As engrenagens devem girar livres nas buchas (p. 177).", refs:["A39","A37","A11","A18"]},
    {t:"Cubo da TDP", d:"Acoplamento da TDP (A34) e cubo de engrenamento constante (A19).", refs:["A34","A19"]},
    {t:"Porca e piloto", d:"Espaçador 3,0 (A10) e porca de crimpagem (A7) com veda-rosca, crimpada; nunca reutilize a porca (p. 177 e 240). Depois espaçadores 30x40x3 (A8), rolamento de agulhas 30x40x30 (A1) e anel V (A6).", refs:["A10","A7","A8","A1","A6"]},
    {t:"Eixo da TDP", d:"Eixo de acionamento da TDP (A29) com rolamento 30x62x16 (A36) e anéis de retenção (A32, A31); acoplamento (A38) na frente e amortecedor (A30) atrás. Coloque o anel de retenção depois de montar o eixo (p. 250).", refs:["A29","A36","A32","A31","A38","A30"]},
    {t:"Suporte do amortecedor", d:"Prisioneiro M12 (A41), espaçador 12,5x20x21 (A21), porca flangeada M12 (A35), parafuso allen M6x45 (A22) com porca trava M6 (A33). Mantenha a medida de <em>22 mm</em> (p. 251).", refs:["A41","A21","A35","A22","A33"]}],
  build(P){
    /* ---- formas auxiliares (eixo X, centradas na origem) ---- */
    const T = THREE, PI = Math.PI, DS = T.DoubleSide;
    const latheX = (pts, m, seg=40) => { const g = new T.LatheGeometry(pts.map(([r,x])=>new T.Vector2(Math.max(r,.001),x)), seg); g.rotateZ(-PI/2); m.side = DS; return mesh(g, m); };
    const ringX = (ro, ri, w, m, c) => { c = c ?? Math.min(.08, w/4, (ro-ri)/4); const h = w/2;
      return latheX([[ri+c,-h],[ro-c,-h],[ro,-h+c],[ro,h-c],[ro-c,h],[ri+c,h],[ri,h-c],[ri,-h+c],[ri+c,-h]], m); };
    const gearX = (rr, rt, n, w, bore, m, bev=.06) => { const g = mesh(extX(gearShape(rr, rt, n, bore), Math.max(.05,w-2*bev), bev), m); g.position.x = -w/2+bev; return wrap(g); };
    /* engrenagem com cubo e alma rebaixada */
    const gearHubX = (rr, rt, n, w, bore, hubR, hubW, m) => { const o = gearX(rr, rt, n, w, rr*.82, m); o.add(ringX(rr*.86, bore, w*.55, m)); o.add(ringX(hubR, bore, hubW, m)); return o; };
    const splX = (r, len, n, m) => { const g = mesh(extX(gearShape(r*.9, r, n), len), m); g.position.x = -len/2; return wrap(g); };
    const bearingX = (ro, ri, w, ms, md) => { const d = (ro-ri)*.3, o = new T.Group();
      o.add(ringX(ro, ro-d, w, ms)); o.add(ringX(ri+d, ri, w, ms)); o.add(ringX(ro-d+.01, ri+d-.01, w*.72, md || M.dark())); return o; };
    const taperX = (ro, ri, w, ms, md, flip) => { const o = new T.Group(), d = (ro-ri), s = flip ? -1 : 1;
      o.add(latheX([[ro-d*.32, -w/2],[ro, -w/2],[ro, w/2],[ro-d*.22, w/2],[ro-d*.32,-w/2]].map(([r,x])=>[r,x*s]), ms));
      o.add(latheX([[ri, -w/2],[ri+d*.42, -w/2],[ri+d*.3, w/2],[ri, w/2],[ri,-w/2]].map(([r,x])=>[r,x*s]), ms.clone()));
      o.add(latheX([[ri+d*.4, -w*.4],[ro-d*.3, -w*.4],[ro-d*.22, w*.38],[ri+d*.32, w*.38],[ri+d*.4,-w*.4]].map(([r,x])=>[r,x*s]), md || M.bronze()));
      return o; };
    const needleX = (ro, ri, w, ms, n) => { const o = new T.Group(); n = n || Math.min(28, Math.max(10, Math.round(ro*7)));
      o.add(ringX(ro, ro-(ro-ri)*.35, w*.16, ms, .02).translateX(-w*.42)); o.add(ringX(ro, ro-(ro-ri)*.35, w*.16, ms, .02).translateX(w*.42));
      const rn = (ro-ri)*.42, rc = (ro+ri)/2, g = new T.CylinderGeometry(rn, rn, w*.7, 8).rotateZ(-PI/2), im = new T.InstancedMesh(g, M.steel(), n), q = new T.Object3D();
      for(let i=0;i<n;i++){ const a = i/n*PI*2; q.position.set(0, Math.cos(a)*rc, Math.sin(a)*rc); q.updateMatrix(); im.setMatrixAt(i, q.matrix); }
      o.add(im); o.add(ringX(rc-rn*.6, ri, w*.8, M.dark(), .02)); return o; };
    const clipX = (r, t, w, m, gap=.35) => { const s = new T.Shape(); s.absarc(0,0,r+t,gap,2*PI-gap,false); s.absarc(0,0,r,2*PI-gap,gap,true); s.closePath();
      const g = mesh(extX(s, w), m); g.position.x = -w/2; const o = wrap(g);
      [gap, -gap].forEach(a=>{ const e = mesh(extX(disc(t*.95, t*.4), w), m); e.position.set(-w/2, Math.sin(a)*(r+t*.4), -Math.cos(a)*(r+t*.4)); o.add(e); }); return o; };
    /* anel com dentes internos (coroa / luva) */
    const ringGearX = (ro, rTip, rRoot, n, w, m) => { const s = new T.Shape(); s.absarc(0,0,ro,0,PI*2,false); const h = new T.Path();
      for(let i=0;i<n;i++){ const a = i/n*PI*2, d = PI*2/n; [[rRoot,a],[rTip,a+d*.2],[rTip,a+d*.5],[rRoot,a+d*.7]].forEach(([r,t],j)=>{ const x = Math.cos(t)*r, y = Math.sin(t)*r; (i===0&&j===0) ? h.moveTo(x,y) : h.lineTo(x,y); }); }
      h.closePath(); s.holes.push(h); const g = mesh(extX(s, w), m); g.position.x = -w/2; return wrap(g); };
    /* porca castelo/ranhurada no eixo X */
    const slotNutX = (ro, ri, w, n, m) => { const s = new T.Shape(); for(let i=0;i<n;i++){ const a0 = i/n*PI*2, a1 = a0 + PI*2/n*.75, a2 = a0 + PI*2/n;
        const p = (r,a)=>[Math.cos(a)*r, Math.sin(a)*r]; if(i===0) s.moveTo(...p(ro,a0)); s.absarc(0,0,ro,a0,a1,false); s.lineTo(...p(ro*.9,a1)); s.absarc(0,0,ro*.9,a1,a2,false); s.lineTo(...p(ro,a2)); }
      s.holes.push(circle(0,0,ri)); const g = mesh(extX(s, w, .03), m); g.position.x = -w/2; return wrap(g); };
    const dpaint = () => M.color(0x30343a, .3, .5);

    const st = () => M.steel();
    const ex = (x, y=0) => [x*0.8, y, 0];
    const sleeve = (ri, ro, w, m) => latheX([[ri,-w/2],[ro,-w/2],[ro,-w*.18],[ro-.5,-w*.12],[ro-.5,w*.12],[ro,w*.18],[ro,w/2],[ri,w/2],[ri,-w/2]], m);
    const flBush = (ri, ro, rf, w, m) => latheX([[ri,-w/2],[ro,-w/2],[ro,w/2-.4],[rf,w/2-.4],[rf,w/2],[ri,w/2],[ri,-w/2]], m);
    /* pilha no eixo estriado (frente = -X) */
    P("A6", latheX([[1.5,-.3],[1.9,-.3],[2.25,.3],[1.9,.3],[1.5,-.3]], M.rubber()), [-20.8,0,0], ex(-20.8));
    P("A8", ringX(2.0, 1.5, .3, M.zinc()), [-20.3,0,0], ex(-20.3));
    P("A1", needleX(2.0, 1.5, 3.0, st()), [-18.6,0,0], ex(-18.6));
    P("A8", ringX(2.0, 1.5, .3, M.zinc()), [-16.9,0,0], ex(-16.9));
    P("A7", slotNutX(2.7, 1.75, 1.2, 6, st()), [-16.0,0,0], ex(-16.0));
    P("A10", ringX(2.8, 1.75, .3, M.zinc()), [-15.2,0,0], ex(-15.2));
    P("A19", gearX(3.35, 3.65, 24, 2.0, 1.75, st()), [-14.0,0,0], ex(-14.0));
    P("A34", sleeve(3.7, 4.8, 2.2, st()), [-11.8,0,0], ex(-11.8, 6));
    P("A11", ringX(3.3, 2.75, 3.2, M.bronze()), [-8.6,0,0], ex(-8.6, -8));
    P("A18", gearHubX(7.95, 8.4, 40, 3.0, 3.3, 4.5, 3.0, st()), [-8.6,0,0], ex(-8.6));
    P("A37", gearHubX(8.55, 9.0, 43, 2.6, 3.0, 4.3, 2.6, st()), [-4.9,0,0], ex(-4.9));
    P("A39", flBush(2.75, 3.0, 4.0, 3.0, M.bronze()), [-2.2,0,0], ex(-2.2, -8));
    P("A9", ringX(3.3, 2.75, .5, M.zinc()), [-0.3,0,0], ex(-0.3));
    { const o = ringGearX(5.0, 3.95, 4.2, 26, 1.8, st()); o.add(latheX([[4.6,-.4],[4.95,-.4],[4.95,.4],[4.6,.4],[4.6,-.4]], M.dark()));
      P("A20", o, [1.2,0,0], ex(1.2, 7)); }
    P("A17", gearX(3.85, 4.15, 26, 2.0, 2.75, st()), [3.3,0,0], ex(3.3));
    P("A2", gearHubX(5.0, 5.5, 25, 3.2, 3.0, 3.8, 3.2, st()), [6.2,0,0], ex(6.2));
    P("A16", gearX(4.45, 4.75, 34, 1.2, 3.3, st()), [8.5,0,0], ex(8.5, 6));
    P("A28", ringX(2.75, 2.5, 2.8, st()), [10.4,0,0], ex(10.4, -12));
    P("A40", needleX(3.0, 2.75, 2.8, st()), [10.4,0,0], ex(10.4, -9));
    P("A5", flBush(3.0, 3.3, 4.3, 3.0, st()), [10.4,0,0], ex(10.4));
    /* espaçadores graduados (um só é usado) */
    [["A27",.38],["A24",.40],["A26",.42],["A23",.44],["A14",.46],["A4",.48],["A3",.50],["A13",.52],["A15",.54],["A12",.56]].reduce((x,[r,t],i)=>{
      P(r, ringX(3.4, 2.5, t, i%2 ? M.zinc() : M.steel(), .03), [x+t/2,0,0], [ (x+t/2)*0.8 + 4 + i*1.3, 0, 0]); return x + t + .02; }, 12.2);
    /* eixo de acionamento da TDP, acima */
    const Y = 15;
    { const o = new THREE.Group();
      o.add(latheX([[0,-25],[1.1,-25],[1.25,-24.8],[1.25,6.5],[1.5,6.5],[1.5,13],[1.3,13.2],[0,13.2]], st()));
      o.add(splX(1.3, 4, 14, st()).translateX(-23));
      o.add(splX(1.4, 3, 14, st()).translateX(11.5));
      P("A29", o, [0,Y,0], [0,10,0]); }
    P("A38", sleeve(1.3, 2.0, 3.2, st()), [-23,Y,0], [-25,10,0]);
    P("A31", clipX(1.1, .18, .15, M.dark()), [-21.2,Y,0], [-19,10,0]);
    P("A32", clipX(1.5, .25, .2, M.dark()), [6.9,Y,0], [3,10,0]);
    P("A36", bearingX(3.1, 1.5, 1.6, st()), [7.9,Y,0], [6,10,0]);
    P("A32", clipX(1.5, .25, .2, M.dark()), [8.9,Y,0], [9,10,0]);
    { const o = new THREE.Group(); o.add(ringX(2.4, 2.0, 3.0, st())); o.add(ringX(2.0, 1.5, 3.0, M.rubber())); P("A30", o, [11.5,Y,0], [12,10,0]); }
    P("A31", clipX(1.25, .18, .15, M.dark()), [13.3,Y,0], [15,10,0]);
    /* suporte do amortecedor */
    const BX = 11.5, BY = Y + 2.4;
    P("A41", cylY(.6, 6.5, M.zinc(), 0, 3.25, 0), [BX, BY, 3.2], [BX+2, BY+16, 3.2]);
    P("A21", ringX(1.0, .63, 2.1, M.zinc()).rotateZ(PI/2), [BX, BY+1.05, 3.2], [BX+2, BY+12, 3.2]);
    P("A35", nut(V(0,1,0), .6, 1.0, M.zinc()), [BX, BY+2.6, 3.2], [BX+2, BY+20, 3.2]);
    P("A22", bolt(V(0,0,-1), .3, 4.5, M.dark(), .5), [BX, BY+.8, 1.4], [BX+6, BY+8, 4]);
    P("A33", nut(V(0,0,1), .3, .6, M.dark()), [BX, BY+.8, -3.4], [BX+6, BY+8, -7]);
  }});
