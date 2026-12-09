/* Sub-conjunto Eixo Ranhurado (eixo do pinhão) — 6075 P1 (6075G46) */
REG({ id:"979c0093-979a-44a7-b6c0-9aa03ba1cf94", modelo:"P1",
  onde:"No compartimento traseiro da transmissão, no centro do trator: eixo estriado que termina no pinhão cônico (T13) engrenado na coroa do diferencial. A gaiola de rolamentos é presa por 4 parafusos na parede do compartimento.",
  cam:[-.75,.5,1.05],
  fonte:"Desenho 6075G46 do catálogo P1. Lista, ordem dos itens, calços e pré-carga: Manual de Serviço Linha 6000, p. 225, 227, 243 e 245-249 (a numeração da p. 227 é igual à do desenho do catálogo; o código 006509905U1 é o calço de 0,075 mm na p. 246, embora o catálogo escreva 0.002). O manual não dá torque dos parafusos M12x40 nem das porcas (a tabela da p. 175-176 está sem valores). O pinhão vem em par com a coroa (p. 177): A15 é o conjunto de dois 13x48 e foi modelado como o pinhão.",
  numDesenho:{"A13":"1","A14":"2","A1":"3","A6":"4","A18":"5","A3":"6","A2":"7","A10":"8","A4":"9","A9":"10","A5":"11","A17":"12","A11":"13","A12":"14","A7":"15","A15":"16"},
  semModelo:{"A8":"Código interno da figura (\"não pode ser trocado separado\"); faz parte do par pinhão/coroa e não há peça própria no desenho.","A16":"Código interno da figura (\"não pode ser trocado separado\"); faz parte do par pinhão/coroa (a coroa não aparece neste desenho)."},
  steps:[
    {t:"Calços da gaiola", d:"Meça X (gravado no eixo) e Y. Calço = <em>X + Y − 197,5 mm</em> (p. 246). Calços disponíveis: 0,075 / 0,1 / 0,2 / 0,4 / 0,8 mm (A17, A5, A11, A7, A12).", refs:["A17","A5","A11","A7","A12"]},
    {t:"Rolamento traseiro", d:"Rolamento de rolos cônicos (A1) no eixo do pinhão (A15). As capas externas devem ficar com o mesmo cone: rolamentos especiais, não troque entre si (p. 225).", refs:["A15","A1"]},
    {t:"Gaiola e espaçador", d:"Gaiola (A9), espaçador (A10) e calços de pré-carga 0,05 / 0,07 / 0,10 / 0,25 mm (A2, A3, A18, A6) conforme necessário.", refs:["A9","A10","A2","A3","A18","A6"]},
    {t:"Rolamento dianteiro e porcas", d:"Segundo rolamento cônico (A1), porca (A13), placa de bloqueio (A14) e a outra porca (A13). Pré-carga do eixo: <em>7 a 9 lbf</em>; faça o bloqueio positivo em extremidades opostas das duas porcas (p. 225). Meça com medidor de tração (p. 247).", refs:["A1","A13","A14"]},
    {t:"No compartimento", d:"Coloque o conjunto com os calços da gaiola e aperte os 4 parafusos M12x40 (A4). Sem graxa na montagem; confira a rotação livre (p. 225).", refs:["A4"]}],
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

    /* eixo do pinhão: ponta dianteira roscada, assento dos rolamentos, estrias longas e pinhão cônico atrás (+X) */
    { const o = new THREE.Group(), m = M.steel();
      o.add(latheX([[0,-14],[1.9,-14],[2.0,-13.8],[2.0,-8],[2.38,-8],[2.38,1.5],[2.5,1.5],[2.5,32],[3.2,32.5],[3.2,33.4],[0,33.4]], m));
      o.add(splX(2.75, 28, 26, M.steel()).translateX(17.5));
      /* pinhão cônico espiral T13 */
      const p = latheX([[3.0,33.2],[5.3,34.4],[3.4,38.6],[1.2,38.6],[0,38.6]], M.steel()); o.add(p);
      for(let i=0;i<13;i++){ const a = i/13*PI*2, t = new THREE.Group(); const b = box(4.4, .75, .9, M.steel()); b.rotation.z = -.42; b.rotation.x = .35; b.position.set(36.4, 4.25, 0); t.add(b); t.rotation.x = a; o.add(t); }
      P("A15", o, [0,0,0], [10,-14,0]); }
    /* rolamentos cônicos */
    P("A1", taperX(4.76, 2.38, 3.0, M.steel(), M.bronze(), true), [-6.2,0,0], [-12,0,0]);
    P("A1", taperX(4.76, 2.38, 3.0, M.steel(), M.bronze(), false), [3.4,0,0], [6,-6,0]);
    /* calços do eixo (pré-carga) e espaçador */
    [["A6",.0254],["A18",.0102],["A3",.0076],["A2",.0051]].forEach(([r,t],i)=>P(r, ringX(3.3, 2.4, Math.max(.06,t), M.zinc(), .01), [-4.4+i*.07,0,0], [-9.5+i*1.1,0,0]));
    P("A10", ringX(3.0, 2.4, 6.2, M.steel()), [-1.2,0,0], [-3,0,0]);
    /* gaiola do rolamento do eixo estriado */
    { const o = new THREE.Group(), m = M.cast();
      o.add(latheX([[4.7,-7.8],[6.1,-7.8],[6.3,-7.4],[6.3,3.2],[4.7,3.2],[4.7,-7.8]], m));
      const s = rrect(15, 15, 3.2); s.holes.push(circle(0,0,6.2)); [[-5.6,5.6],[5.6,5.6],[-5.6,-5.6],[5.6,-5.6]].forEach(([a,b])=>s.holes.push(circle(a,b,.7)));
      const f = mesh(extX(s, 1.6, .1), m); f.position.x = 3.2; o.add(f);
      o.add(ringX(6.35, 4.7, .5, M.cast()).translateX(-3));
      P("A9", o, [0,0,0], [0,9,0]); }
    [[-5.6,5.6],[5.6,5.6],[-5.6,-5.6],[5.6,-5.6]].forEach(([z,y])=>P("A4", bolt(V(1,0,0), .6, 4.0, M.zinc(), 1.0), [2.9, y, -z], [-6,16,0]));
    /* calços da gaiola: arruela com orelhas, entre a flange e o compartimento */
    const shim = (m) => { const s = rrect(14.6, 14.6, 3.2); s.holes.push(circle(0,0,6.3)); [[-5.6,5.6],[5.6,5.6],[-5.6,-5.6],[5.6,-5.6]].forEach(([a,b])=>s.holes.push(circle(a,b,.7)));
      return wrap(mesh(extX(s, .08), m)); };
    ["A5","A17","A11","A12","A7"].forEach((r,i)=>P(r, shim(M.zinc()), [5.0+i*.09,0,0], [5.5+i*1.6,0,0]));
    /* porcas de bloqueio e placa */
    P("A13", slotNutX(3.4, 2.0, 1.1, 6, M.steel()), [-9.3,0,0], [-18,0,0]);
    { const s = disc(3.6, 2.0); const g = mesh(extX(s, .15), M.zinc()); const o = wrap(g);
      for(let i=0;i<6;i++){ const a = i/6*PI*2, t = box(.15, 1.0, .7, M.zinc()); t.position.set(.1, Math.cos(a)*3.6, Math.sin(a)*3.6); t.rotation.x = -a; o.add(t); }
      P("A14", o, [-10.0,0,0], [-20.5,0,0]); }
    P("A13", slotNutX(3.4, 2.0, 1.1, 6, M.steel()), [-10.8,0,0], [-23,0,0]);
  }});
