/* Eixo de Entrada e Saída da TDP e Eixo da Reversão - 3 velocidades — 6075 P1 (6075G47) */
REG({ id:"8f86f4aa-dd18-4f67-b60d-1aa558780f87", modelo:"P1",
  onde:"Na traseira do trator, dentro da carcaça da TDP: eixo de entrada (em cima), eixo de saída que sai atrás com a ponta estriada (embaixo) e eixo curto da reversão ao lado; todos paralelos ao comprimento do trator.",
  cam:[-.7,.45,1.15],
  fonte:"Desenho 6075G47 do catálogo P1. Manual de Serviço Linha 6000, p. 285 (calço de 21,9 mm), 287-292 (TDP dupla 540/540E e TDP de ré; o manual descreve a TDP de duas velocidades, a de 3 velocidades do catálogo pode ter diferenças: conferir) e 293 (porca de crimpagem e vedador). Rolamentos 6307 (35x80x21) e 6308 (40x90x23) no eixo superior e 45x100x25 no eixo de saída: p. 289 e 292. A posição dos espaçadores, dos dois rolamentos de agulhas do eixo de saída, das engrenagens 540 e 540E (itens 5 e 6) e dos adaptadores (itens 7 e 16) é aproximada. O torque de 20-24 Nm da p. 292 é do parafuso da TDP de 2 velocidades.",
  numDesenho:{"A1":"2","A4":"4","A20":"9","A5":"11","A14":"14","A16":"19","A23":"22","A21":"24","A8":"8"},
  steps:[
    {t:"Eixo de entrada", d:"Eixo da TDP 540/540E (A1) com rolamentos 40x90x23 (A2) e 35x80x21 (A6).", refs:["A1","A2","A6"]},
    {t:"Calço", d:"Adicione calços na frente do rolamento de esferas dianteiro até chegar a <em>21,9 mm</em> (p. 285).", refs:["A6"]},
    {t:"Engrenagens 540 e 540E", d:"No eixo de saída (A4): espaçador frontal (A18), engrenagem 540 z=48 (A9) e engrenagem 540E (A7) com rolamento de agulhas (A19), adaptadores ranhurados (A3, A12). A engrenagem deve girar livre (p. 292).", refs:["A4","A18","A9","A7","A19","A3","A12"]},
    {t:"Seletor", d:"Seletor da TDP (A20) e espaçador (A13). Confira o engate e desengate fácil do acoplamento em cada marcha (p. 292).", refs:["A20","A13"]},
    {t:"Reversão no eixo de saída", d:"Adaptador da reversão (A8), engrenagem da reversão 47T (A5) com rolamento de agulhas (A15), saliência de bloqueio (A10) e rolamento 45x100x25 (A14).", refs:["A8","A5","A15","A10","A14"]},
    {t:"Frente do eixo de saída", d:"Rolamento 35x80x21 (A6) e anel trava externo 35x2,5 (A17), bem encaixado na ranhura.", refs:["A6","A17"]},
    {t:"Eixo da reversão", d:"Eixo da reversão (A21), rolamento de agulhas 30x40x30 (A22), engrenagem da reversão (A23), espaçador (A11) e anel trava (A17).", refs:["A21","A22","A23","A11","A17"]},
    {t:"Tampa de segurança", d:"Porca de crimpagem com veda-rosca, crimpada (p. 292-293); vedador com a ferramenta especial (p. 293). Por fim, a tampa de segurança da TDP (A16).", refs:["A16"]}],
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
    const YI = 11.6, YR = 9.25, ZR = -7.33;
    /* eixo de saída */
    { const o = new THREE.Group();
      o.add(latheX([[0,-21],[1.6,-21],[1.75,-20.8],[1.75,-17.6],[2.25,-17.6],[2.25,13.8],[2.0,13.8],[2.0,17],[1.6,17],[1.6,30],[1.4,30.3],[0,30.3]], st()));
      o.add(splX(2.45, 22, 24, st()).translateX(-4));
      o.add(splX(1.75, 12, 6, st()).translateX(24));
      P("A4", o, [0,0,0], [10,-14,0]); }
    P("A17", clipX(1.75, .28, .25, M.dark()), [-20.4,0,0], [-30,0,0]);
    P("A6", bearingX(4.0, 1.75, 2.1, st()), [-18.7,0,0], [-26,0,0]);
    P("A18", ringX(3.0, 2.25, .8, M.zinc()), [-17.2,0,0], [-22,0,0]);
    P("A9", gearHubX(7.7, 8.05, 48, 3.0, 2.7, 4.2, 3.4, st()), [-14.6,0,0], [-17,0,0]);
    P("A19", needleX(2.7, 2.45, 2.5, st()), [-10.8,0,0], [-12,-9,0]);
    P("A7", gearHubX(7.55, 7.9, 47, 3.0, 2.7, 4.2, 3.4, st()), [-10.8,0,0], [-11,0,0]);
    P("A3", gearX(3.6, 3.9, 24, 1.6, 2.45, st()), [-8.3,0,0], [-6.5,0,0]);
    P("A12", gearX(3.6, 3.9, 24, 1.0, 2.45, st()), [-7.0,0,0], [-3.5,0,0]);
    P("A20", latheX([[3.95,-1.3],[5.2,-1.3],[5.2,-.45],[4.7,-.35],[4.7,.35],[5.2,.45],[5.2,1.3],[3.95,1.3],[3.95,-1.3]], st()), [-4.9,0,0], [-1,0,0]);
    P("A13", ringX(3.0, 2.25, .8, M.zinc()), [1.0,0,0], [3,0,0]);
    P("A8", gearX(3.6, 3.9, 24, 1.6, 2.45, st()), [4.0,0,0], [7,0,0]);
    P("A15", needleX(2.7, 2.45, 2.7, st()), [7.4,0,0], [11,-9,0]);
    P("A5", gearHubX(7.55, 7.9, 47, 3.0, 2.7, 4.2, 3.4, st()), [7.4,0,0], [11,0,0]);
    P("A10", clipX(2.25, .3, .25, M.dark()), [9.6,0,0], [15,0,0]);
    P("A14", bearingX(5.0, 2.25, 2.5, st()), [12.5,0,0], [19,0,0]);
    /* eixo de entrada com engrenagens integradas */
    { const o = new THREE.Group();
      o.add(latheX([[0,-21],[1.85,-21],[2.0,-20.8],[2.0,-17],[2.5,-17],[2.5,11.5],[1.75,11.5],[1.75,15],[1.6,15.2],[0,15.2]], st()));
      o.add(gearX(3.45, 3.95, 22, 3.0, 0, st()).translateX(-14.6));
      o.add(gearX(3.6, 4.1, 23, 3.0, 0, st()).translateX(-10.8));
      o.add(gearX(3.1, 3.55, 19, 3.0, 0, st()).translateX(7.4));
      o.add(splX(2.1, 5, 20, st()).translateX(-19));
      P("A1", o, [0,YI,0], [0,14,0]); }
    P("A2", bearingX(4.5, 2.0, 2.3, st()), [-18.9,YI,0], [-26,14,0]);
    P("A6", bearingX(4.0, 1.75, 2.1, st()), [13.3,YI,0], [20,14,0]);
    /* eixo da reversão */
    { const o = new THREE.Group(); o.add(latheX([[0,1],[1.5,1],[1.5,15],[2.6,15],[2.6,16],[0,16]], st())); P("A21", o, [0,YR,ZR], [6,YR+4,ZR-12]); }
    P("A22", needleX(2.0, 1.5, 3.0, st()), [6.4,YR,ZR], [8,YR+4,ZR-20]);
    { const o = new THREE.Group(); o.add(gearX(3.8, 4.25, 25, 3.0, 2.0, st()).translateX(-1.5)); o.add(gearX(3.0, 3.45, 20, 3.0, 2.0, st()).translateX(1.5));
      P("A23", o, [7.4,YR,ZR], [7.4,YR+4,ZR-26]); }
    P("A11", ringX(2.3, 1.5, .5, M.zinc()), [4.2,YR,ZR], [0,YR+4,ZR-24]);
    P("A17", clipX(1.5, .25, .22, M.dark()), [3.6,YR,ZR], [-3,YR+4,ZR-24]);
    /* tampa de segurança da TDP (chapa em U invertido sobre a ponta do eixo) */
    { const o = new THREE.Group(), m = M.paint();
      o.add(rbox(11, .35, 16, .15, m)); o.add(rot(rbox(11, .35, 6.5, .15, m), 90,0,0)); o.children[1].position.set(0,-3.2,7.8);
      o.add(rot(rbox(11, .35, 6.5, .15, M.paint()), 90,0,0)); o.children[2].position.set(0,-3.2,-7.8);
      P("A16", o, [25,5.5,0], [32,10,0]); }
  }});
