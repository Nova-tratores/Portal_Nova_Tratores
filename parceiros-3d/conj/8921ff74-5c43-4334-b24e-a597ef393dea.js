/* caixa de descida da tração 4x4 */
REG({ id:"8921ff74-5c43-4334-b24e-a597ef393dea",
  onde:"Embaixo da transmissão, aparafusada pela face de cima: recebe o movimento pela engrenagem intermediária e o eixo de saída 4x4 sai para a frente, onde liga o cardã do eixo dianteiro. A alavanca de engate fica no lado direito (orientação provável).",
  cam:[-.9,.45,-1.2],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Eixo intermediário", d:"No eixo intermediário 4x4 (35): espaçador (15), rolamento cônico 62x30 (5), engrenagem intermediária T25 (3), calços (18, 29, 30, 31), espaçador de pré-carga (12) e o outro rolamento (5). Aperte a porca de travamento M20x1,5 (11).", refs:["35","15","5","3","18","29","30","31","12","11"]},
    {t:"Luva de acoplamento", d:"Pino elástico (24) e esferas de 8 mm (25) no eixo de saída (22); luva de acoplamento 4x4 (26) nas estrias.", refs:["22","24","25","26"]},
    {t:"Eixo de saída", d:"Rolamento 40x90x23 (27) na frente e engrenagem de saída T33 (23) atrás; passe o eixo pela carcaça (1).", refs:["27","23","1"]},
    {t:"Calços e rolamento traseiro", d:"Calços do eixo (2, 32, 33) e rolamento 35x80x21 (28).", refs:["2","32","33","28"]},
    {t:"Tampas", d:"Tampa de fechamento (6) atrás e tampa aberta (14) na frente com o vedador do eixo de saída (13), guiadas pelos pinos (9) e presas pelos parafusos M8 (7).", refs:["6","14","13","9","7"]},
    {t:"Eixo guia", d:"Bloco do detente (8) no eixo guia (21) com o pino guia (19); por fora, vedador (4), arruela de vedação (10), chapa de travamento (17) e parafuso M8 (7).", refs:["8","21","19","4","10","17","7"]},
    {t:"Bujão e luva guia", d:"Bujão de dreno magnético (16) com o vedador (34) embaixo e a luva guia (20) na face de cima, que centra a caixa na transmissão.", refs:["16","34","20"]}],
  build(P){
    const A = (ref, obj, b, e) => P(ref, obj, b, e, true);
    const st = M.steel(), cast = M.cast(), red = M.red(), zn = M.zinc(), dk = M.dark();
    const YI = -6, YO = -16.2;
    const latheX = (pts, m, seg) => { const o = lathe(pts, m, seg); o.rotation.z = -Math.PI/2; return wrap(o); };
    const gearX = (root, tip, n, hole, w, m) => { const g = mesh(extX(gearShape(root, tip, n, hole), w, .03), m); g.position.x = -w/2; return wrap(g); };
    const ringX = (ro, ri, t, m) => annX(ro, ri, t, m || zn, -t/2);
    const ballB = (ri, ro, w) => { const o = new THREE.Group(), t = (ro-ri)*.28; o.add(ringX(ro, ro-t, w, st)); o.add(ringX(ri+t, ri, w, st)); o.add(ringX(ro-t, ri+t, w*.5, dk)); return o; };
    const trb = (ri, ro, w, dir) => { const h = w/2, d = ro-ri, o = new THREE.Group();
      o.add(lathe([[ri+d*.62,-h],[ro,-h],[ro,h],[ri+d*.78,h],[ri+d*.62,-h]], st));
      o.add(lathe([[ri,-h],[ri+d*.28,-h],[ri+d*.42,h*.8],[ri+d*.42,h],[ri,h],[ri,-h]], st));
      o.add(lathe([[ri+d*.3,-h*.85],[ri+d*.66,-h*.85],[ri+d*.8,h*.85],[ri+d*.44,h*.85],[ri+d*.3,-h*.85]], dk, 28));
      o.rotation.z = dir>0 ? -Math.PI/2 : Math.PI/2; return wrap(o); };
    /* carcaça */
    const TB = [[-11,-9],[0,-9.5],[11,-9],[-11,9],[0,9.5],[11,9]];
    { const o = new THREE.Group();
      const top = rrect(26, 22, 3); top.holes.push(rrect(18, 13, 2)); TB.forEach(([a,b])=>top.holes.push(circle(a,b,.6)));
      const t = mesh(extY(top, 1.2, .05), red); t.position.y = -1.2; o.add(t);
      const prof = () => { const s = new THREE.Shape(); s.moveTo(-7,-1.2); s.lineTo(7,-1.2); s.lineTo(7,-12); s.absarc(0, YO, 7, 0, -Math.PI, true); s.lineTo(-7,-12); s.closePath(); return s; };
      const ring = prof(); const inner = new THREE.Path(); inner.moveTo(-5.8,-1.2); inner.lineTo(-5.8,-12); inner.absarc(0, YO, 5.8, Math.PI, 0, false); inner.lineTo(5.8,-1.2); inner.closePath(); ring.holes.push(inner);
      const r = mesh(extZ(ring, 12, .1), red); r.position.z = -6; o.add(r);
      [-6.6, 6].forEach(z=>{ const p = mesh(extZ(prof(), .6, .05), red); p.position.z = z; o.add(p); });
      [-7.2, 6.6].forEach(x=>{ o.add(annX(4.3, 3.1, .8, red, x, YI, 0)); o.add(annX(5.6, 4.5, .8, red, x, YO, 0)); });
      o.add(cylZ(1.8, 2.2, red, -3.3, YO+5.7, -7.6));
      o.add(cylY(1.6, 1, red, 3, YO-7.2, 0));
      A("1", o, [0,0,0], [0,0,0]); }
    /* eixo intermediário */
    { const o = new THREE.Group(); o.add(latheX([[0,-9.2],[1.0,-9.2],[1.0,-7.6],[1.5,-7.6],[1.5,6.5],[0,6.5]], st));
      const sp = gearX(1.5, 1.68, 20, 0, 9, st); sp.position.x = -1; o.add(sp);
      A("35", o, [0,YI,0], [-72,YI,0]); }
    A("11", nut(V(1,0,0), 1.0, 1.1, zn), [-8.6,YI,0], [-86,YI,0]);
    A("15", ringX(2.2, 1.52, 1.2, st), [-7.0,YI,0], [-61,YI,0]);
    A("5", trb(1.5, 3.1, 2.12, -1), [-5.3,YI,0], [-56,YI,0]);
    { const o = gearX(4.0, 4.6, 25, 1.7, 3, st); o.add(ringX(2.6, 1.7, 3.8, st)); A("3", o, [-1.5,YI,0], [-49,YI,0]); }
    [["18",.4],["29",.75],["30",1.0],["31",1.25]].forEach(([r,dx],i)=>A(r, ringX(2.3, 1.52, .15, i%2 ? M.zinc() : M.steel()), [.65+dx*.4,YI,0], [-43+i*2.8,YI,0]));
    A("12", ringX(2.2, 1.52, 2.4, st), [2.6,YI,0], [-31,YI,0]);
    A("5", trb(1.5, 3.1, 2.12, 1), [5.4,YI,0], [-25,YI,0]);
    /* eixo de saída */
    { const o = new THREE.Group(); o.add(latheX([[0,-13],[1.6,-13],[1.6,-7.4],[2.0,-7.4],[2.0,-5],[2.3,-5],[2.3,2],[2.0,2],[2.0,4.6],[1.75,4.6],[1.75,7],[0,7]], st));
      const s1 = gearX(1.5, 1.75, 20, 0, 6.5, st); s1.position.x = -9.8; o.add(s1);
      const s2 = gearX(2.3, 2.55, 22, 0, 4.4, st); s2.position.x = -2.6; o.add(s2);
      A("22", o, [0,YO,0], [-50,YO,0]); }
    A("24", cylY(.25, 3.2, st), [-4.3,YO,0], [-20,YO,0]);
    A("25", sphere(.4, st), [-4.3,YO+2.0,0], [-20,YO+4,0]);
    A("25", sphere(.4, st), [-4.3,YO-2.0,0], [-20,YO-4,0]);
    { const o = new THREE.Group(); o.add(latheX([[2.4,-1.3],[3.6,-1.3],[3.6,-.6],[3.0,-.6],[3.0,.3],[3.6,.3],[3.6,1.3],[2.4,1.3],[2.4,-1.3]], st));
      const d = gearX(2.35, 2.6, 22, 0, 2.6, dk); o.add(d); A("26", o, [-3.3,YO,0], [-14,YO,0]); }
    A("27", ballB(2.0, 4.5, 2.3), [-6.1,YO,0], [-26,YO,0]);
    { const o = new THREE.Group(); o.add(ringX(3.0, 1.75, 1.95, M.rubber())); o.add(ringX(2.95, 2.6, 1.6, st)); A("13", o, [-7.9,YO,0], [-31,YO,0]); }
    { const o = gearX(5.6, 6.2, 33, 2.3, 3.2, st); o.add(ringX(3.4, 2.3, 4, st)); A("23", o, [.5,YO,0], [16,YO,0]); }
    [["2",2.9],["32",3.1],["33",3.3]].forEach(([r,x],i)=>A(r, ringX(3.9, 1.77, .15, i%2 ? M.zinc() : M.steel()), [x+.4,YO,0], [21+i*2,YO,0]));
    A("28", ballB(1.75, 4.0, 2.1), [5.8,YO,0], [29,YO,0]);
    /* tampas */
    const CH = [[3.9,3.9],[-3.9,3.9],[-5.3,0],[-3.9,-3.9],[3.9,-3.9]], DW = [5.3,0];
    const cover = open => { const o = new THREE.Group(); const s = rrect(12, 12, 3); CH.forEach(([a,b])=>s.holes.push(circle(a,b,.45))); s.holes.push(circle(DW[0],DW[1],.42)); if(open) s.holes.push(circle(0,0,3.02));
      const m = mesh(extX(s, 1, .06), cast); m.position.x = -.5; o.add(m);
      o.add(open ? annX(4.4, 3.02, 1.6, cast, open>0 ? -2.1 : .5) : cylX(4.4, 1.2, cast, .9)); return o; };
    A("14", cover(1), [-7.1,YO,0], [-66,YO,0]);
    A("6", cover(0), [7.1,YO,0], [34,YO,0]);
    CH.forEach(([a,b])=>{ A("7", bolt(V(1,0,0), .4, 2.5, zn, .7), [-7.6,YO+b,-a], [-72,YO+b,-a]); A("7", bolt(V(-1,0,0), .4, 2.5, zn, .7), [7.6,YO+b,-a], [40,YO+b,-a]); });
    A("9", cylX(.4, 2.4, st), [-7.3,YO+DW[1],-DW[0]], [-77,YO+DW[1],-DW[0]]);
    A("9", cylX(.4, 2.4, st), [7.3,YO+DW[1],-DW[0]], [45,YO+DW[1],-DW[0]]);
    /* eixo guia e travamento */
    const GX = -3.3, GY = YO+5.7;
    { const o = new THREE.Group(); o.add(cylZ(.9, 9.5, st, 0, 0, -4.75)); o.add(cylZ(.6, 1.2, st, 0, 0, -10.1)); o.add(box(.9, .5, 1.2, st, 0, 0, -10.1));
      A("21", o, [GX,GY,0], [GX,GY,-24]); }
    { const o = new THREE.Group(); o.add(box(1.4, 2.4, 1.6, M.bronze(), 0, -1.2, 0)); A("8", o, [GX,GY,.6], [GX,GY,-12]); }
    A("19", cylY(.4, 3, st), [GX,GY,-1.6], [GX,GY+6,-17]);
    A("4", annZ(1.6, .92, .64, M.rubber(), 0, 0, -.32), [GX,GY,-8.4], [GX,GY,-36]);
    { const o = annZ(1.6, .92, .2, M.copper(), 0, 0, -.1); A("10", o, [GX,GY,-8.9], [GX,GY,-38.5]); }
    { const s = new THREE.Shape(); s.moveTo(-1.6,-1); s.lineTo(1.4,-1.2); s.lineTo(4.2,-.6); s.lineTo(4.2,.9); s.lineTo(1.4,1.4); s.lineTo(-1.6,1.1); s.closePath(); s.holes.push(rrect(1.1,.6,.1)); s.holes.push(circle(3.2,0,.45));
      const m = mesh(extZ(s, .3), zn); m.position.z = -.3; A("17", wrap(m), [GX,GY,-9.9], [GX,GY,-41]); }
    A("7", bolt(V(0,0,1), .4, 3.8, zn, .7), [GX+3.2,GY,-10.2], [GX+3.2,GY,-45]);
    /* bujão de dreno, vedador, luva guia */
    { const o = new THREE.Group(); const h = hexY(1.0, .9, zn); h.position.y = -.45; o.add(h); o.add(cylY(.65, 1.4, zn, 0, .7, 0)); A("16", o, [3,YO-7.7,0], [3,YO-18,0]); }
    A("34", annY(1.2, .66, .2, M.copper(), 0, -.1, 0), [3,YO-7.65,0], [3,YO-13,0]);
    A("20", cylY(.8, 2, st), [-11,.2,0], [-11,12,0]);
  }});
