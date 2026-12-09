/* Conjunto Planetária (eixo traseiro / RAC) — 6075 P1 (6075G55) */
REG({ id:"582a101b-4e54-47b9-97b8-0f5b0aa6e084", modelo:"P1",
  onde:"Na traseira do trator, de cada lado do compartimento traseiro: redução planetária dentro da boca da carcaça do eixo (trombeta) e o semieixo que sai até a flange da roda traseira. Modelado o lado esquerdo.",
  cam:[-.55,.45,1.15],
  fonte:"Desenho 6075G55 do catálogo P1. Manual de Serviço Linha 6000, p. 258-262 (transportador do eixo traseiro, tamanhos dos calços, pré-carga e conjunto planetário), 263-268 (remoção e montagem) e 177 (rolamento cônico externo aquecido). No catálogo, \"porta planetárias eixo traseiro MSTAR\" (A10) tem o mesmo código que aparece na transmissão principal como carcaça: foi modelado como a carcaça do eixo (transporte, item 15); \"retentor do porta planetárias\" = retentor do transporte (item 21). O parafuso central do eixo (item 1) não está na lista do catálogo. Medidas aproximadas (sem cotas de fábrica).",
  numDesenho:{"A1":"2","A14":"2","A20":"2","A3":"3","A2":"4","A4":"4","A13":"4","A15":"4","A16":"4","A7":"5","A5":"6","A19":"7","A11":"8","A8":"9","A12":"10","A9":"11","A17":"12","A6":"13","A18":"14","A10":"15","A29":"19","A24":"20","A22":"22","A26":"23","A27":"24","A30":"25"},
  alias:{"A30":["A7","A8","A19","A12","A9","A11","A5"]},
  semModelo:{"A14":"Outra das 3 configurações da placa de bloqueio (p. 264); usa-se uma só, mostrada como A1.","A20":"Outra das 3 configurações da placa de bloqueio (p. 264); usa-se uma só, mostrada como A1.","A28":"Outra versão do retentor do transporte do eixo (item 21); mostrada como A23."},
  steps:[
    {t:"Engrenagens planetárias", d:"Em cada planetária (A8): dois rolamentos de agulhas (A12) com o espaçador (A9) entre eles. Arruelas de encosto (A11), planetária no porta planetárias (A7), pino (A19) e cupilha (A5) martelada no furo (p. 266). Folga axial de cada planetária: <em>0,35 a 0,7 mm</em> (p. 262); a p. 267 fala em <em>0,1 a 0,7 mm</em> — conferir. Retrocesso com a coroa: 0,149 a 0,327 mm (p. 262).", refs:["A8","A12","A9","A11","A7","A19","A5"]},
    {t:"Vedação cassete", d:"Loctite 5015 na periferia da vedação do eixo (A24); monte com a alavanca de montagem. Retentor do transporte (A23) com a junta e parafusos M10 (A25) (p. 259 e 267).", refs:["A24","A23","A25"]},
    {t:"Rolamentos e eixo", d:"Encaixe por pressão o rolamento cônico (A18) no eixo traseiro (A26) e confira o giro livre. O rolamento externo deve ser aquecido a 110 °C por dois minutos (p. 177). Espaçador (A29) com a face plana para cima. Monte o eixo no transporte (A10) (p. 268).", refs:["A18","A26","A29","A10"]},
    {t:"Planetária no eixo", d:"Porta planetárias nas estrias do eixo, calços (A2, A4, A13, A15, A16), arruela (A3), placa de bloqueio (A1) e parafuso central. Torque: <em>270 a 300 Nm</em> (p. 268). Pré-carga do rolamento: <em>2,8 a 3,8 kg</em>; se for maior, adicione calço; se for menor, retire (p. 261 e 268).", refs:["A30","A2","A4","A13","A15","A16","A3","A1"]},
    {t:"Coroa e anel O", d:"Anel O (A17) e coroa (A6) entre o transporte e o compartimento traseiro. Use cavilhas nos dois furos de cima para guiar e não deixar a coroa cair (p. 263).", refs:["A17","A6"]},
    {t:"Fixação", d:"Parafusos flangeados M12 (A21) prendendo o transporte; bujão plástico (A22). Parafusos do cubo da roda (A27) na flange do eixo. A tabela de torques (p. 176) lista estes parafusos sem os valores.", refs:["A21","A22","A27"]}],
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

    const zr = o => { const g = wrap(o); g.rotation.y = -PI/2; return g; };
    const st = () => M.steel();
    const OR = 7.0, ang = [PI/2, PI/2+2*PI/3, PI/2+4*PI/3];
    /* porta planetárias */
    { const o = new THREE.Group(), m = M.cast();
      [-3.4, 3.4].forEach(z=>{ const s = disc(10.2, 3.6); ang.forEach(a=>s.holes.push(circle(-Math.cos(a)*0 + Math.cos(a)*OR, Math.sin(a)*OR, 2.1)));
        const g = mesh(extZ(s, 1.4, .12), m); g.position.z = z-.7; o.add(g); });
      ang.forEach(a=>{ const b = a+PI/3, br = rbox(4.2, 3.4, 5.4, .6, M.cast()); br.position.set(Math.cos(b)*8.2, Math.sin(b)*8.2, 0); br.rotation.z = b+PI/2; o.add(br); });
      o.add(zr(gearX(3.45, 3.65, 26, 3, 0, M.dark())).translateZ(-3.4)); o.add(cylZ(3.7, 9.6, M.cast(), 0, 0, 0));
      P("A7", o, [0,0,0], [0,0,-14]); }
    ang.forEach((a,k)=>{ const x = Math.cos(a)*OR, y = Math.sin(a)*OR, rx = Math.cos(a)*7, ry = Math.sin(a)*7;
      P("A8", zr(gearHubX(3.45, 3.9, 19, 4.4, 2.6, 2.9, 4.4, st())), [x,y,0], [rx,ry,-14]);
      [-1.15,1.15].forEach(z=>P("A12", zr(needleX(2.6, 2.12, 2.0, st(), 14)), [x,y,z], [rx*1.5, ry*1.5, -14+z*3]));
      P("A9", zr(ringX(2.55, 2.12, .3, M.zinc())), [x,y,0], [rx*1.5, ry*1.5, -14]);
      [-2.4,2.4].forEach(z=>P("A11", zr(ringX(3.3, 2.15, .25, M.bronze())), [x,y,z], [rx*1.25, ry*1.25, -14+z*2.6]));
      P("A19", cylZ(2.1, 9.4, st()), [x,y,0], [rx*2.1, ry*2.1, -14]);
      P("A5", rot(cylX(.3, 2.4, M.zinc()), 0,0,a*180/PI), [Math.cos(a)*(OR+2.6), Math.sin(a)*(OR+2.6), 3.4], [rx*2.6, ry*2.6, -10]); });
    /* coroa e anel O */
    P("A6", zr(ringGearX(14.0, 11.0, 11.5, 57, 6.0, M.steel())), [0,0,0], [0,0,10]);
    P("A17", torus(14.1, .22, M.rubber(), "z"), [0,0,3.25], [0,0,15]);
    /* calços, arruela e placa de bloqueio no topo do eixo */
    [["A16",.1],["A2",.1],["A15",.04],["A13",.01],["A4",.005]].reduce((z,[r,t],i)=>{ P(r, zr(ringX(3.3, 1.2, Math.max(.05,t), M.zinc(), .01)), [0,0,z-t/2], [0,0,-22-i*1.2]); return z - Math.max(.05,t) - .01; }, -4.4);
    P("A3", zr(ringX(3.6, 1.15, .6, st())), [0,0,-5.2], [0,0,-29]);
    { const s = new THREE.Shape(); for(let i=0;i<3;i++){ const a = i/3*PI*2+PI/2, b = a+PI/3; if(!i) s.moveTo(Math.cos(a-.35)*3.3, Math.sin(a-.35)*3.3); s.absarc(Math.cos(a)*3.0, Math.sin(a)*3.0, .9, a-PI/2, a+PI/2, false); s.lineTo(Math.cos(b)*1.8, Math.sin(b)*1.8); }
      s.closePath(); s.holes.push(circle(0,0,1.15)); const g = mesh(extZ(s, .3), M.zinc()); g.position.z = -5.85; P("A1", wrap(g), [0,0,0], [0,0,-27]); }
    /* transporte do eixo traseiro (carcaça / trombeta) */
    { const o = new THREE.Group(), m = dpaint();
      o.add(zr(latheX([[13.6,3.4],[15.8,3.4],[15.8,4.9],[15.0,5.4],[12.5,9],[9.4,14],[8.0,18],[7.8,43.2],[11.6,43.6],[11.6,45.6],[6.2,45.6],[6.2,43],[6.6,16],[8.4,12],[11.5,6],[13.6,4.9],[13.6,3.4]], m)));
      for(let i=0;i<4;i++){ const a = PI/4+i*PI/2, r = rbox(2.6, 2.6, 27, .8, dpaint()); r.position.set(Math.cos(a)*7.4, Math.sin(a)*7.4, 29.5); r.rotation.z = a; o.add(r); }
      const pad = rbox(9, 1.4, 14, .5, dpaint()); pad.position.set(0, 8.4, 30); o.add(pad);
      for(let i=0;i<12;i++){ const a = i/12*PI*2; o.add(cylZ(.75, .2, M.dark(), Math.cos(a)*14.8, Math.sin(a)*14.8, 5.0)); }
      P("A10", o, [0,0,0], [0,0,30]); }
    for(let i=0;i<12;i+=2){ const a = (i+.0)/12*PI*2; P("A21", bolt(V(0,0,-1), .6, 7.5, M.zinc(), 1.0), [Math.cos(a)*14.8, Math.sin(a)*14.8, 5.6], [Math.cos(a)*14.8, Math.sin(a)*14.8, 24]); }
    P("A22", cylY(.6, .8, M.plastic()), [0,9.4,36], [0,16,66]);
    /* rolamentos, espaçador, vedação, retentor */
    P("A18", zr(taperX(6.0, 3.25, 3.3, st(), M.bronze(), true)), [0,0,8.2], [0,0,20]);
    P("A18", zr(taperX(6.0, 3.25, 3.3, st(), M.bronze(), false)), [0,0,41.2], [0,0,72]);
    P("A29", zr(ringX(4.6, 3.3, .6, M.zinc())), [0,0,43.3], [0,0,76]);
    { const o = new THREE.Group(); o.add(ringX(5.6, 3.3, 1.2, M.rubber())); o.add(ringX(5.6, 5.0, 1.2, M.steel())); P("A24", zr(o), [0,0,44.9], [0,0,80]); }
    { const o = new THREE.Group(), m = M.cast(); o.add(zr(ringX(11.8, 3.6, 1.6, m)));
      for(let i=0;i<6;i++){ const a = i/6*PI*2+PI/6; o.add(cylZ(1.3, 1.7, M.cast(), Math.cos(a)*10.4, Math.sin(a)*10.4, 0)); }
      P("A23", o, [0,0,46.5], [0,0,84]); }
    for(let i=0;i<6;i++){ const a = i/6*PI*2+PI/6; P("A25", bolt(V(0,0,-1), .5, 2.5, M.zinc(), .85), [Math.cos(a)*10.4, Math.sin(a)*10.4, 47.5], [Math.cos(a)*10.4, Math.sin(a)*10.4, 90]); }
    /* semieixo com flange da roda */
    { const o = new THREE.Group(), m = st();
      o.add(zr(latheX([[0,-6.2],[2.9,-6.2],[3.25,-5.8],[3.25,6],[3.6,7],[3.3,10],[3.3,40],[3.7,42],[3.7,48],[5.5,49.2],[13.6,49.6],[13.8,50.2],[13.8,52.4],[4.5,52.4],[4.5,55],[0,55]], m)));
      o.add(zr(splX(3.5, 9, 26, st()).translateX(-1)));
      P("A26", o, [0,0,0], [0,0,56]); }
    for(let i=0;i<8;i++){ const a = i/8*PI*2; P("A27", bolt(V(0,0,1), .8, 6.0, M.zinc(), 1.25), [Math.cos(a)*10.8, Math.sin(a)*10.8, 49.4], [Math.cos(a)*10.8, Math.sin(a)*10.8, 115]); }
  }});
