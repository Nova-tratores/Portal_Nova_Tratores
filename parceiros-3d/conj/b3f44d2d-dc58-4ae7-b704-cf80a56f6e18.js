/* Conjunto da TDP - 3 velocidades — 6075 P1 (6075G49) */
REG({ id:"b3f44d2d-dc58-4ae7-b704-cf80a56f6e18", modelo:"P1",
  onde:"Na traseira do trator, presa atrás do compartimento traseiro, embaixo do engate de três pontos: carcaça da TDP com a ponta do eixo de saída saindo para trás.",
  cam:[.9,.45,1.0],
  fonte:"Desenho 6075G49 do catálogo P1 (as engrenagens, eixos e o seletor do desenho são de outras figuras). Manual de Serviço Linha 6000, p. 285 (calço: 21,9 mm), p. 291-292 (TDP dupla: carcaça, junta, vareta, placa de câmbio; torque de 20-24 Nm do parafuso M8x1,25x16 flangeado) e p. 293 (remoção, porca de crimpagem e ferramenta do vedador). O manual descreve a TDP de 2 velocidades; a de 3 velocidades pode ter diferenças: conferir. Tabela da p. 176: parafuso M12x1,75x35 da carcaça da TDP sem valor. Formato da carcaça aproximado pelo desenho; posição do selo de 30 mm (A4), do calço (A12) e do alojamento do pino (A9) por suposição.",
  numDesenho:{"A11":"1","A1":"2","A6":"3","A2":"4","A5":"5","A10":"6","A7":"7","A8":"11"},
  steps:[
    {t:"Calço do rolamento", d:"Coloque calços (A12) na frente do rolamento de esferas dianteiro até chegar a <em>21,9 mm</em> (p. 285).", refs:["A12"]},
    {t:"Junta", d:"Junta da TDP de 3 velocidades (A7) na face do compartimento traseiro. Nas faces de carcaças sem junta, o manual indica selante 515 (p. 177).", refs:["A7"]},
    {t:"Carcaça", d:"Carcaça da TDP (A11) com os parafusos M12x1,75x35 (A3). Segure a carcaça firme para não sujar (p. 293).", refs:["A11","A3"]},
    {t:"Vedador do eixo", d:"Vedador do eixo de saída 34,9x60x19,5 (A1) com a ferramenta especial (p. 293); chapa de cobertura (A6) com parafusos M8x16 (A8): <em>20 a 24 Nm</em> (p. 292, conferir na de 3 velocidades).", refs:["A1","A6","A8"]},
    {t:"Chapa superior e câmbio", d:"Chapa superior (A2) com parafusos M8x12 (A5); alojamento do pino (A9) e selo de 30 mm (A4) no eixo da alavanca.", refs:["A2","A5","A9","A4"]},
    {t:"Visor", d:"Visor de nível (A10) na lateral da carcaça.", refs:["A10"]}],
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

    const m = dpaint();
    /* carcaça */
    { const o = new THREE.Group();
      const fl = rbox(1.6, 36, 34, 2.5, dpaint()); fl.position.set(.8, 8, 0); o.add(fl);
      const b = rbox(13, 30, 28, 5, m); b.position.set(7.5, 8.5, 0); o.add(b);
      o.add(latheX([[0,13],[6.6,13],[6.6,18],[5.6,19.2],[3.2,19.2],[0,19.2]], dpaint()));
      const up = latheX([[0,13],[5.6,13],[5.6,16.8],[4.8,17.6],[0,17.6]], dpaint()); up.position.y = 11.6; o.add(up);
      const side = rbox(7, 7, 4, 1.5, dpaint()); side.position.set(8, 15, -15.2); o.add(side);
      o.add(cylZ(2.2, 3, dpaint(), 8, 15, -17.2));
      const top = rbox(12, 2, 10, .6, dpaint()); top.position.set(7, 23.4, 0); o.add(top);
      for(let i=0;i<4;i++){ const r = box(10, 1.2, 1.2, dpaint()); r.position.set(8.5, -2+i*7, 14.2); o.add(r); }
      P("A11", o, [0,0,0], [10,0,0]); }
    /* junta (placa fina com furos) */
    { const s = rrect(34, 36, 2.5, 0, 0); s.holes.push(circle(0,-8,5.0)); s.holes.push(circle(0,3.6,4.6)); s.holes.push(rrect(14, 6, 2, 0, 12));
      [[-16,15],[-16,0],[-16,-15],[16,15],[16,0],[16,-15],[0,16],[0,-16]].forEach(([a,b])=>s.holes.push(circle(a,b,.7)));
      const g = mesh(extX(s, .12), M.gasket()); g.position.set(-.15, 8, 0); P("A7", wrap(g), [0,0,0], [-6,0,0]); }
    [[-15,15],[0,15],[15,15],[-15,0],[15,0],[-15,-15],[0,-15],[15,-15]].forEach(([z,y])=>P("A3", bolt(V(-1,0,0), .6, 3.5, M.zinc(), 1.0), [2.4, 8+y*1.05, z*.98], [22, 8+y*1.05, z*.98]));
    /* vedador, chapa de cobertura e parafusos */
    { const o = new THREE.Group(); o.add(ringX(3.0, 1.75, 1.95, M.rubber())); o.add(ringX(3.0, 2.7, 1.95, M.steel())); P("A1", o, [18.2,0,0], [30,0,0]); }
    { const s = disc(6.2, 2.0); [0,1,2].forEach(i=>{ const a = i/3*PI*2+PI/2; s.holes.push(circle(Math.cos(a)*4.8, Math.sin(a)*4.8, .45)); }); const g = mesh(extX(s, .5, .05), M.steel()); g.position.x = 19.2; P("A6", wrap(g), [0,0,0], [16,0,0]); }
    [0,1,2].forEach(i=>{ const a = i/3*PI*2+PI/2; P("A8", bolt(V(-1,0,0), .4, 1.6, M.zinc(), .7), [19.9, Math.sin(a)*4.8, -Math.cos(a)*4.8], [40, Math.sin(a)*4.8, -Math.cos(a)*4.8]); });
    P("A12", ringX(4.0, 2.0, .15, M.zinc(), .02), [15.4,11.6,0], [30,16,0]);
    /* chapa superior */
    { const s = rrect(11, 9, 1.2); [[-4.3,3.3],[4.3,3.3],[-4.3,-3.3],[4.3,-3.3]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const g = mesh(extY(s, .6, .05), M.steel()); g.position.set(7, 24.4, 0); P("A2", wrap(g), [0,0,0], [0,10,0]); }
    [[-4.3,3.3],[4.3,3.3],[-4.3,-3.3],[4.3,-3.3]].forEach(([x,z])=>P("A5", bolt(V(0,-1,0), .4, 1.2, M.zinc(), .7), [7+x, 25.2, z], [7+x, 40, z]));
    /* visor de nível, selo e alojamento do pino */
    { const o = new THREE.Group(); o.add(ringX(1.8, 1.2, .5, M.steel()).rotateY(-PI/2)); const gl = cylZ(1.2, .3, M.glass()); o.add(gl);
      P("A10", o, [8, 4, 14.3], [8, 4, 24]); }
    P("A4", ringX(1.9, 1.5, .5, M.rubber()).rotateY(-PI/2), [8, 15, -18.8], [8, 15, -28]);
    P("A9", cylY(1.0, 2.0, M.steel(), 0, 0, 0), [12, -6.8, 8], [12, -14, 8]);
  }});
