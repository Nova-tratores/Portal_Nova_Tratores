/* Cj. Articulações Válvula Auxiliar (no desenho: embreagem dupla) — 6075 P1 (6075G37) */
REG({ id:"a6b7ced8-f128-4091-be0e-c999a2de2da6", modelo:"P1",
  onde:"Entre o motor e a transmissão, dentro da carcaça da embreagem: embreagem dupla presa no volante do motor (disco principal junto ao volante, disco da TDP atrás).",
  cam:[-.9,.45,1.0],
  fonte:"Desenho 6075G37 do catálogo P1. O nome da figura no catálogo é \"Cj. Articulações Válvula Auxiliar\", mas o desenho e as peças são da embreagem dupla. Embreagem: Manual de Serviço Linha 6000, p. 160 (LuK dupla, pastilha cerâmica, 310 mm principal e 280 mm TDP, alturas dos dedos 103 ± 1 e 144 ± 1 mm, espessura do disco 10,5 mm novo e 7,5 mm limite), p. 164 (descrição; o texto fala em 11\" e 12\", ao contrário da p. 160: conferir) e p. 165-170 (desmontagem e montagem). Ordem das peças: tampa (1), disco da TDP (2), placa de pressão da TDP (3), anel do fulcro (4), mola diafragma (5), grampos de retenção (6), placa de pressão principal (7) e disco principal (8), conforme o desenho e a p. 160/164. As peças \"não pode ser trocado separado\" (6075G3710 a 3715) foram postas na sequência dos itens 1, 3, 4, 5, 6 e 7 por suposição (conferir). Alavancas de liberação modeladas junto com a tampa.",
  numDesenho:{"A5":"2","A10":"8"},
  alias:{"A2":["A7","A5","A1","A11","A6","A9","A8","A10"]},
  semModelo:{"A4":"Kit de reparo do lado da transmissão: o catálogo não diz quais itens do desenho fazem parte do kit (os detalhes A e B do desenho mostram as alavancas).","A12":"Kit de reparo do lado do motor: o catálogo não diz quais itens do desenho fazem parte do kit."},
  steps:[
    {t:"Marcar", d:"Antes de tirar, marque a tampa e o volante para montar na mesma posição (p. 164).", refs:["A7"]},
    {t:"Alavancas", d:"Monte as alavancas principal e da TDP com o pino de articulação; insira a luva à mão (não martele) e crimpe com a ferramenta (p. 167-168).", refs:["A7"]},
    {t:"Placa principal", d:"Coloque a placa de pressão principal (A8) sobre o disco principal (A10) e fixe com o parafuso sextavado (p. 168).", refs:["A8","A10"]},
    {t:"Fulcro e diafragma", d:"Anel do fulcro (A11) sobre a placa; mola diafragma (A6) com a ranhura alinhada ao pino elástico; grampos de retenção (A9) nas ranhuras da tampa com a mola pressionada (p. 169).", refs:["A11","A6","A9"]},
    {t:"Placa da TDP", d:"Arruela e mola na alavanca da TDP; placa de pressão da TDP (A1) alinhada; aperte as três porcas a 120° em sequência (p. 165 e 169). Disco da TDP (A5) entre a placa e a tampa.", refs:["A1","A5"]},
    {t:"No volante", d:"Centralize com a ferramenta MST-TN-66 no rolamento do volante e prenda a tampa (A7) com os parafusos M8 (A3). Ajuste a altura dos dedos: <em>103 ± 1 mm</em> (principal) e <em>144 ± 1 mm</em> (TDP) (p. 160 e 170). O manual não dá o torque destes parafusos.", refs:["A7","A3"]},
    {t:"Folga do pedal", d:"Folga do pedal: <em>2 mm</em> na principal e <em>3 mm</em> na TDP; folga do rolamento para os dedos: 2 mm (p. 160).", refs:["A10","A5"]}],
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
    /* disco com pastilhas cerâmicas */
    const discC = (R, nP, hubR) => { const o = new THREE.Group();
      o.add(ringX(hubR+1.6, 1.8, 2.4, M.steel())); o.add(splX(1.8, 2.4, 20, M.dark()));
      o.add(ringX(hubR+4.5, hubR+1.4, .25, M.steel()));
      for(let i=0;i<6;i++){ const a = i/6*PI*2+.3, sp = spring(.55, .12, 2.4, 5, M.steel()); sp.rotation.z = PI/2; sp.rotation.x = 0; const g = new THREE.Group(); sp.position.set(-1.2,0,0); g.add(sp); g.position.set(0, Math.cos(a)*(hubR+2.6), Math.sin(a)*(hubR+2.6)); g.rotation.x = -a; o.add(g); }
      for(let i=0;i<nP;i++){ const a = i/nP*PI*2, g = new THREE.Group();
        const arm = box(.2, R-hubR-3.5, 3.0, M.steel()); arm.position.y = (R+hubR+2)/2-1; g.add(arm);
        const pad = rbox(1.05, 6.2, 5.6, .35, M.color(0x9b6a43,.2,.75)); pad.position.y = R-3.2; g.add(pad);
        g.rotation.x = a; o.add(g); }
      return o; };
    /* placa de pressão (anel fundido com orelhas) */
    const plate = (ro, ri, w, nEar) => { const o = new THREE.Group(); o.add(ringX(ro, ri, w, M.cast(), .15));
      for(let i=0;i<nEar;i++){ const a = i/nEar*PI*2+.2, e = rbox(w*.9, 2.2, 3.0, .4, M.cast()); e.position.set(0, Math.cos(a)*(ro+.8), Math.sin(a)*(ro+.8)); e.rotation.x = -a; o.add(e); }
      return o; };
    P("A10", discC(15.5, 6, 3.4), [0,0,0], [-14,0,0]);
    P("A8", plate(15.6, 8.6, 2.0, 3), [1.8,0,0], [-8,0,0]);
    for(let i=0;i<6;i++){ const a = i/6*PI*2+.5; P("A9", rot(box(.8, 1.0, 2.6, M.zinc()), -a*180/PI,0,0), [3.4, Math.cos(a)*11.2, Math.sin(a)*11.2], [-2, Math.cos(a)*6, Math.sin(a)*6]); }
    { const o = new THREE.Group(); const s = disc(14.2, 6.0); const g = mesh(extX(s, .28), M.dark()); g.position.x = -.14; o.add(g);
      for(let i=0;i<18;i++){ const a = i/18*PI*2; const f = box(.28, 4.5, .9, M.dark()); f.position.set(0, Math.cos(a)*7.6, Math.sin(a)*7.6); f.rotation.x = -a; o.add(f); }
      P("A6", o, [4.2,0,0], [3,0,0]); }
    P("A11", torus(12.5, .25, M.steel(), "x"), [5.0,0,0], [8,0,0]);
    P("A1", plate(14.1, 8.0, 1.8, 3), [6.6,0,0], [13,0,0]);
    P("A5", discC(14.0, 6, 3.2), [8.6,0,0], [19,0,0]);
    /* tampa com pés até o volante e alavancas de liberação */
    { const o = new THREE.Group(), m = M.cast();
      o.add(ringX(15.8, 8.5, 1.4, m).translateX(10.6));
      o.add(ringX(18.2, 16.2, .9, M.cast()).translateX(-.8));
      for(let i=0;i<6;i++){ const a = i/6*PI*2, leg = rbox(11.4, 1.6, 3.6, .5, M.cast()); leg.position.set(4.9, Math.cos(a)*16.4, Math.sin(a)*16.4); leg.rotation.x = -a; o.add(leg); }
      for(let i=0;i<6;i++){ const a = i/6*PI*2+PI/6, main = i%2===0, g = new THREE.Group();
        const L = main ? 8.5 : 6.5; const lv = box(1.4, L, 1.4, M.steel()); lv.position.set(0, -L/2, 0); g.add(lv);
        g.add(cylZ(.45, 2.2, M.zinc(), 0, 0, 0)); if(!main){ const sp = spring(.45,.1,2.4,6,M.steel()); sp.position.set(-1.4,-1.0,0); sp.rotation.z = PI/2; g.add(sp); }
        g.position.set(main ? 12.2 : 12.6, Math.cos(a)*13.6, Math.sin(a)*13.6); g.rotation.x = -a; g.rotateZ(main ? -.15 : -.35); o.add(g); }
      P("A7", o, [0,0,0], [27,0,0]); }
    for(let i=0;i<6;i++){ const a = i/6*PI*2+PI/6; P("A3", bolt(V(-1,0,0), .4, 2.4, M.zinc(), .7), [.2, Math.cos(a)*17.2, Math.sin(a)*17.2], [34, Math.cos(a)*17.2, Math.sin(a)*17.2]); }
  }});
