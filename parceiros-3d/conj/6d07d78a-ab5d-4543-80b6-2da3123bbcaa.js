/* Conjunto Vedação — 6075 P1 (6075G81) */
REG({ id:"6d07d78a-ab5d-4543-80b6-2da3123bbcaa", modelo:"P1",
  onde:"Em volta do radiador, embaixo do capô: borrachas e espumas que fecham as frestas entre radiador, capô e defletor de calor, para o ar passar só pela colmeia.",
  cam:[-.9,.6,1.1],
  fonte:"Desenho 6075G81 do catálogo P1. Remoção do radiador: Manual de Serviço Linha 6000, p. 137 (\"remova as vedações laterais esquerda e direita do radiador\" e \"remova a placa de vedação inferior\"); sem torques. Passos: o inverso dessa remoção, na ordem do desenho. Posição exata de cada borracha é aproximada; quadro do radiador ~62 x 60 cm (não faz parte desta figura).",
  numDesenho:{"A1":"1","A3":"3","A4":"4","A5":"5","A7":"7","A8":"8","A10":"10","A18":"18"},
  steps:[
    {t:"Placa de vedação de baixo", d:"Coloque a vedação inferior de espuma (A15) embaixo do radiador (p. 137 manda tirar a placa de vedação inferior na remoção).", refs:["A15"]},
    {t:"Suportes laterais do radiador", d:"Suporte lateral esquerdo (A1) e direito (A11) com parafusos M6 x 20 (A7), arruelas (A6) e porcas M6 (A4).", refs:["A1","A11","A7","A6","A4"]},
    {t:"Vedações laterais", d:"Vedação lateral superior (A2) no lado esquerdo e borracha do defletor RH (A3) no direito.", refs:["A2","A3"]},
    {t:"Vedação de cima", d:"Suporte da borracha superior (A5) com a borracha de vedação superior (A16); parafusos M6 (A17).", refs:["A5","A16","A17"]},
    {t:"Suportes do capô", d:"Suportes laterais de vedação do capô esquerdo (A9) e direito (A19) com porcas M8 (A8) e arruelas (A10, A13); borracha do corta-fogo (A14) e borracha intermediária (A12).", refs:["A9","A19","A8","A10","A13","A14","A12"]},
    {t:"Placa de espuma", d:"Coloque a placa de espuma (A18) por cima e confira se o capô fecha encostando em todas as borrachas.", refs:["A18"]}],
  build(P){
    const st = M.color(0x26292c,.4,.5), rb = M.rubber(), fm = M.color(0x303234,0,.95), zn = M.zinc(), ZR = 31, YT = 30;
    /* suportes laterais do radiador (verticais) */
    const sideBr = () => { const o = new THREE.Group(); o.add(box(3, 58, .3, st, 0, 0, 0)); o.add(box(.3, 58, 3, st, 1.5, 0, 1.5)); [-22,0,22].forEach(y=>o.add(cylZ(.35,.4,M.dark(),-.5,y,.2))); return o; };
    P("A1", sideBr(), [2,0,ZR], [0,0,22]);
    P("A11", sideBr(), [2,0,-ZR], [0,0,-22]).rotation.y = Math.PI;
    /* vedações laterais (borrachas verticais) */
    P("A2", rbox(2.2, 50, 2.2, .8, rb), [-.4,2,ZR+1.4], [-10,0,32]);
    P("A3", rbox(2.2, 50, 2.2, .8, rb), [-.4,2,-ZR-1.4], [-10,0,-32]);
    [-22,0,22].forEach(y=>{ [1,-1].forEach(s=>{
      P("A7", bolt(V(0,0,-s), .3, 2, zn, .55), [1.5,y,s*(ZR+.9)], [0,0,s*44]);
      P("A6", washer(V(0,0,s), .75, .33, .15, zn), [1.5,y,s*(ZR+.5)], [0,0,s*38]);
      P("A4", nut(V(0,0,s), .3, .5, zn), [1.5,y,s*(ZR-1.6)], [0,0,s*8]); }); });
    /* vedação de cima */
    { const o = new THREE.Group(); o.add(box(4, .3, 2*ZR, st)); o.add(box(.3, 3, 2*ZR, st, -2, -1.5, 0)); o.add(box(.3, 3, 2*ZR, st, 2, -1.5, 0));
      P("A5", o, [0,YT,0], [0,18,0]); }
    { const s = new THREE.Shape(); s.moveTo(-2,0); s.lineTo(2,0); s.lineTo(2,1.2); s.quadraticCurveTo(0,3.2,-2,1.2); s.closePath();
      const m = mesh(extZ(s, 2*ZR-2), rb); m.position.z = -(ZR-1); P("A16", m, [0,YT+.2,0], [0,30,0]); }
    [-20,0,20].forEach(z=>P("A17", bolt(V(0,-1,0), .3, 1.25, zn, .55), [-3,YT-.6,z], [-8,26,0]).rotation.z = Math.PI);
    /* vedação inferior de espuma */
    P("A15", rbox(6, 5, 2*ZR, 1, fm), [0,-YT-2.5,0], [0,-20,0]);
    /* suportes laterais de vedação do capô (curvos, atrás do radiador) */
    const arcPts = (s) => { const r = []; for(let i=0;i<=16;i++){ const a = i/16*Math.PI/2; r.push([s*(ZR+4-14+14*Math.cos(a)), YT-14+14*Math.sin(a)]); } return r; };
    const curved = (s) => { const out = [[s*(ZR+4),-YT]].concat(arcPts(s));
      const o = new THREE.Group();
      const pts = out.map(([z,y])=>V(0,y,z));
      const W = 8;
      /* tira: caixas ao longo da curva */
      for(let i=0;i<pts.length-1;i++){ const a = pts[i], b = pts[i+1], d = b.clone().sub(a), L = d.length();
        const m = box(W, L+.2, .3, st); m.position.copy(a.clone().add(b).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0,1,0), d.normalize()); o.add(m); }
      return o; };
    P("A9", curved(1), [12,0,0], [14,0,26]);
    P("A19", curved(-1), [12,0,0], [14,0,-26]);
    /* borrachas nas bordas dos suportes do capô */
    const edgeRub = (s) => { const pts = [[s*(ZR+4),-YT+4]].concat(arcPts(s).slice(0,10)).map(([z,y])=>[0,y,z+s*1]); return tube(pts, 1, rb, 40); };
    P("A14", wrap(edgeRub(1)).translateZ(-1.6), [15.5,0,0], [26,0,34]);
    P("A12", tube([[0,0,-14],[0,.6,0],[0,0,14]], 1, rb, 20), [16,YT+.6,0], [26,22,0]);
    [[1,-20],[1,10],[-1,-20],[-1,10]].forEach(([s,y],i)=>{
      P("A8", nut(V(1,0,0), .4, .8, zn), [12.6,y,s*(ZR+4.3)], [24,0,s*26]);
      P(i%2 ? "A13" : "A10", washer(V(1,0,0), i%2?1.1:1.3, .4, .16, zn), [12.3,y,s*(ZR+4.3)], [20,0,s*26]); });
    /* placa de espuma */
    { const s = rrect(18, 2*ZR-4, 2); s.holes.push(rrect(8, 16, 2, 2, 0));
      const o = new THREE.Group(); o.add(mesh(extY(s, .4), st)); o.add(mesh(extY(rrect(16, 2*ZR-8, 1.5), 1.2), fm).translateY(.4));
      P("A18", o, [22,YT-2,0], [30,24,0]); }
  }});
