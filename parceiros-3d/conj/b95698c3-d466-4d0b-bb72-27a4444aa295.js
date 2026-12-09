/* Adesivos e Decais — 6075 P1 (6075G93) */
REG({ id:"b95698c3-d466-4d0b-bb72-27a4444aa295", modelo:"P1",
  onde:"Espalhados pelo trator: faixas, Mahindra e 6075 nas laterais do capô; avisos e instruções perto das alavancas e do painel; faixas vermelhas no teto; triângulo de veículo lento atrás da ROPS.",
  cam:[-.6,.45,1.2],
  fonte:"Desenho 6075G93 do catálogo P1 e fotos do 6075 (lateral, diagonal e Revista Cultivar). O manual não traz posição dos adesivos: posições aproximadas, escolhidas pelas fotos e pela função (perto da alavanca ou do item de que falam). Desenhado nas coordenadas do trator (origem no chão, no centro do eixo dianteiro). Faixa preta, Mahindra, 6075 e 4WD colados na lateral plana do capô. Os adesivos sem desenho (revisão, éter, PTO cabinado, toldo, Mais Alimentos) foram feitos como etiquetas simples com o nome do catálogo, sem inventar o texto impresso. O kit de decais (A11) é o jogo das faixas, emblemas, 6075 e 4WD do capô (alias). Faixa com o vermelho na ponta direita = lado esquerdo do trator (nº 7) e na ponta esquerda = lado direito (nº 6), pela foto lateral: conferir.",
  alias:{"A11":["A18","A20","A12","A8","A19","A13","A16","A5"]},
  numDesenho:{"A2":"1","A1":"2","A24":"2","A3":"3","A17":"4","A4":"4","A16":"5","A5":"5","A20":"6","A18":"7","A10":"12","A14":"13","A9":"14"},
  steps:[
    {t:"Limpeza", d:"Lave e seque bem a pintura; tire graxa com desengraxante. Adesivo não pega em superfície suja ou úmida.", refs:["A11"]},
    {t:"Faixas do capô", d:"Cole as faixas de cima: esquerda (A18) e direita (A20), começando pela frente e tirando as bolhas com espátula.", refs:["A18","A20"]},
    {t:"Emblemas e modelo", d:"Mahindra esquerdo (A12) e direito (A8); 6075 esquerdo (A19) e direito (A13); 4x4/4WD (A16, A5) e Mais Alimentos (A15).", refs:["A12","A8","A19","A13","A16","A5","A15"]},
    {t:"Avisos do posto", d:"Instruções do super redutor (A1, A24), freio de estacionamento (A2), TDP (A3, A28, A22) e reversora (A25), cada um junto da sua alavanca.", refs:["A1","A24","A2","A3","A28","A22","A25"]},
    {t:"Avisos do motor", d:"Filtro de ar (A6) e os avisos de proibição de éter (A26, A21) perto da admissão de ar.", refs:["A6","A26","A21"]},
    {t:"Teto e revisão", d:"Faixas vermelhas do toldo esquerda (A27) e direita (A23); adesivos de revisão final OK (A4, A17).", refs:["A27","A23","A4","A17"]},
    {t:"Triângulo e kit", d:"Triângulo de veículo lento (A10) com parafusos 1/4\" (A9) e arruelas de fibra (A14). Bolsa de ferramentas (A7) no lugar.", refs:["A10","A9","A14","A7"]}],
  build(P){
    const T = (txt, bg, fg, opts={}) => (c,w,h)=>{ c.fillStyle=bg; c.fillRect(0,0,w,h); if(opts.border){ c.strokeStyle=fg; c.lineWidth=Math.max(2,h*.04); c.strokeRect(c.lineWidth,c.lineWidth,w-2*c.lineWidth,h-2*c.lineWidth); }
      c.fillStyle=fg; c.textAlign="center"; c.textBaseline="middle"; const lines = txt.split("\n"); const fs = Math.min(h*(opts.k||.55)/lines.length, w*1.6/Math.max(...lines.map(l=>l.length)));
      c.font=(opts.bold===false?"":"bold ")+fs+"px sans-serif"; lines.forEach((l,i)=>c.fillText(l, w/2, h/2+(i-(lines.length-1)/2)*fs*1.15)); };
    const trans = (txt, fg, k) => (c,w,h)=>{ c.clearRect(0,0,w,h); c.fillStyle=fg; c.textAlign="center"; c.textBaseline="middle"; c.font="italic bold "+(h*(k||.8))+"px sans-serif"; c.fillText(txt, w/2, h/2); };
    /* faixa preta do capô: frente reta com as três barras vermelhas, traseira cortada em diagonal; front = lado do canvas onde fica a frente do trator */
    const stripe = (frontLeft) => (c,w,h)=>{ c.clearRect(0,0,w,h); c.save(); if(!frontLeft){ c.translate(w,0); c.scale(-1,1); }
      c.fillStyle="#141414"; c.beginPath(); c.moveTo(0,0); c.lineTo(w-h*.9,0); c.lineTo(w,h); c.lineTo(0,h); c.closePath(); c.fill();
      c.fillStyle="#d8261e"; for(let i=0;i<3;i++){ const x0 = h*(.35+i*.42); c.beginPath(); c.moveTo(x0+h*.3,h*.12); c.lineTo(x0+h*.48,h*.12); c.lineTo(x0+h*.18,h*.88); c.lineTo(x0,h*.88); c.closePath(); c.fill(); }
      c.restore(); };
    /* coloca um adesivo: n = normal ("+z","-z","+x","+y") */
    const put = (ref, w, h, draw, pos, n, o={}) => { const d = decal(w, h, draw, {transparent:true, pxPorCm:o.ppc||10, fallback:o.fb ?? 0x222222});
      const g = new THREE.Group(); g.add(d);
      if(n==="-z") d.rotation.y = Math.PI; if(n==="+x") d.rotation.y = Math.PI/2; if(n==="-x") d.rotation.y = -Math.PI/2; if(n==="+y") d.rotation.x = -Math.PI/2;
      if(o.tilt) g.rotation.z = o.tilt;
      const k = 14, off = n==="+z"?[0,0,k]:n==="-z"?[0,0,-k]:n==="+x"?[k,0,0]:n==="-x"?[-k,0,0]:[0,k,0];
      return P(ref, g, pos, off); };
    /* capô (Parte A): lateral plana em z ±36, faixa logo abaixo do canto de cima (sobe 1,4° para trás, como o tampo) */
    const HZ = 36.06, TL = Math.atan(4/164);
    const stx = x => 151.2 + (x+47)*4/164;
    put("A18", 108, 8, stripe(true), [21,stx(21),HZ], "+z", {fb:0x141414, tilt:TL});
    put("A20", 108, 8, stripe(false), [21,stx(21),-HZ], "-z", {fb:0x141414, tilt:TL});
    put("A12", 30, 5.6, trans("Mahindra","#ffffff",.85), [6,stx(6)-.2,HZ+.04], "+z", {fb:0xffffff, tilt:TL});
    put("A8", 30, 5.6, trans("Mahindra","#ffffff",.85), [6,stx(6)-.2,-HZ-.04], "-z", {fb:0xffffff, tilt:TL});
    put("A19", 18, 6, trans("6075","#ffffff",.9), [104,stx(104)-8.5,HZ], "+z", {fb:0xffffff});
    put("A13", 18, 6, trans("6075","#ffffff",.9), [104,stx(104)-8.5,-HZ], "-z", {fb:0xffffff});
    put("A16", 10, 4, trans("4WD","#ffffff",.85), [101,stx(101)-15,HZ], "+z", {fb:0xffffff});
    put("A5", 10, 4, trans("4WD","#ffffff",.85), [101,stx(101)-15,-HZ], "-z", {fb:0xffffff});
    /* Mais Alimentos na lateral esquerda da tampa do painel (moldura intermediária) */
    put("A15", 14, 7, T("MAIS\nALIMENTOS","#f4f4f0","#1f7a3a",{k:.7}), [142,124,35.6], "+z", {fb:0xf4f4f0});
    /* motor: filtro de ar em cima do purificador; éter na lateral direita do capô, perto da entrada de ar */
    put("A6", 10, 6, T("FILTRO DE AR","#f2f2f2","#111",{border:true}), [-14,160,-4], "+y", {fb:0xf2f2f2});
    put("A26", 8, 8, (c,w,h)=>{ c.fillStyle="#fff"; c.fillRect(0,0,w,h); c.strokeStyle="#d21f1f"; c.lineWidth=w*.1; c.beginPath(); c.arc(w/2,h/2,w*.38,0,7); c.stroke(); c.beginPath(); c.moveTo(w*.23,h*.23); c.lineTo(w*.77,h*.77); c.stroke(); c.fillStyle="#111"; c.font="bold "+(h*.2)+"px sans-serif"; c.textAlign="center"; c.fillText("ÉTER", w/2, h*.58); }, [-22,112,-HZ], "-z", {fb:0xffffff});
    put("A21", 10, 8, T("ÉTER\n(pictograma)","#f2c200","#111",{border:true,k:.5}), [-10,112,-HZ], "-z", {fb:0xf2c200});
    /* posto do operador (lado direito = -Z, esquerdo = +Z) */
    put("A2", 9, 6, T("FREIO DE\nESTACIONAMENTO","#f2f2f2","#111",{border:true,k:.6,bold:false}), [156.5,150,-14], "+x", {tilt:.189, fb:0xf2f2f2});
    put("A25", 10, 6, T("REVERSORA\nF  N  R","#f2f2f2","#111",{border:true,k:.6}), [156.5,150,14], "+x", {tilt:.189, fb:0xf2f2f2});
    put("A1", 14, 9, T("CREEPER\nINSTRUCTION","#f2f2f2","#111",{border:true,k:.5}), [186,128,-54.4], "+z", {fb:0xf2f2f2});
    put("A24", 14, 9, T("SUPER REDUTOR\nINSTRUÇÃO","#f2f2f2","#111",{border:true,k:.5}), [202,128,-54.4], "+z", {fb:0xf2f2f2});
    put("A3", 14, 8, (c,w,h)=>{ c.fillStyle="#f2f2f2"; c.fillRect(0,0,w,h); c.strokeStyle="#111"; c.lineWidth=3; c.strokeRect(3,3,w-6,h-6); c.fillStyle="#111"; c.font="bold "+(h*.13)+"px sans-serif"; c.textAlign="center"; c.fillText("PTO SPEED SELECTOR", w/2, h*.2);
        ["540","N","REV","540E"].forEach((t,i)=>{ const x = w*(.17+i*.22); c.beginPath(); c.arc(x,h*.65,h*.15,0,7); c.stroke(); c.font=(h*.1)+"px sans-serif"; c.fillText(t,x,h*.68); }); }, [186,139.5,-54.4], "+z", {fb:0xf2f2f2});
    put("A28", 10, 6, T("PTO","#f2f2f2","#111",{border:true}), [200,139.5,-54.4], "+z", {fb:0xf2f2f2});
    put("A22", 10, 6, T("PTO\nCABINADO","#f2f2f2","#111",{border:true,k:.6}), [212,139.5,-54.4], "+z", {fb:0xf2f2f2});
    /* revisão final OK */
    put("A17", 12, 7, T("Mahindra\nFINAL O.K","#f2f2f2","#111",{border:true,k:.6}), [250,135,-54.4], "+z", {fb:0xf2f2f2});
    put("A4", 8, 5, T("REVISÃO\nFINAL OK","#ffffff","#111",{border:true,k:.6}), [262,135,-54.4], "+z", {fb:0xffffff});
    /* faixas vermelhas do toldo */
    put("A27", 80, 3.5, T("","#c0171c","#c0171c"), [240,262.4,60.08], "+z", {fb:0xc0171c});
    put("A23", 80, 3.5, T("","#c0171c","#c0171c"), [240,262.4,-60.08], "-z", {fb:0xc0171c});
    /* triângulo de veículo lento */
    { const o = new THREE.Group(); const s = new THREE.Shape(); const R = 20;
      s.moveTo(0,R); s.lineTo(R*.866,-R/2); s.lineTo(-R*.866,-R/2); s.closePath(); const inn = new THREE.Path(); const r = 13; inn.moveTo(0,r); inn.lineTo(-r*.866,-r/2); inn.lineTo(r*.866,-r/2); inn.closePath(); s.holes.push(inn);
      const fr = mesh(extZ(s, .3, .15), M.color(0xd8201c,.1,.4)); o.add(fr);
      const s2 = new THREE.Shape(); s2.moveTo(0,r); s2.lineTo(r*.866,-r/2); s2.lineTo(-r*.866,-r/2); s2.closePath(); o.add(mesh(extZ(s2, .25), M.orange()));
      const back = mesh(extZ(new THREE.Shape([new THREE.Vector2(0,R+1),new THREE.Vector2(R*.95,-R/2-1),new THREE.Vector2(-R*.95,-R/2-1)]), .3), M.black()); back.position.z = -.35; o.add(back);
      o.rotation.y = Math.PI/2;
      P("A10", o, [236.7,172,-49], [24,0,0]); }
    [[4],[-4]].forEach(([z])=>{ P("A14", washer(V(1,0,0), .9, .33, .15, M.color(0x8a6d3b,0,.8)), [237.2,176,-49+z], [32,0,0]); P("A9", bolt(V(-1,0,0), .32, 2.5, M.zinc(), .6), [237.5,176,-49+z], [40,0,0]); });
    /* bolsa de ferramentas */
    { const o = new THREE.Group(); const b = rbox(30, 8, 12, 3, M.color(0x2b2b2b,0,.95)); o.add(b);
      o.add(box(30.4, 1.6, .3, M.color(0x111,0,.8), 0, 0, 6.1)); o.add(box(2, 3, .4, M.zinc(), 0, 0, 6.3));
      o.rotation.y = Math.PI/2; P("A7", o, [227,135.5,0], [0,20,0]); }
  }});
