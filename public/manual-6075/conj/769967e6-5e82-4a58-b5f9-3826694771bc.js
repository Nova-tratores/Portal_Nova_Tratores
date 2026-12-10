/* gráficos e logotipos: adesivos desenhados em canvas, colados nas superfícies reais do capô, toldo e posto do operador */
REG({ id:"769967e6-5e82-4a58-b5f9-3826694771bc",
  onde:"Espalhados pelo trator. Capô, dos dois lados: a faixa grafite do alto da lateral com \"Mahindra\" em letras prateadas (1 e 4), as listras inclinadas vermelhas na ponta da frente da faixa (7 e 8) e o emblema \"6075\" atrás, junto do painel (2 e 6); do lado esquerdo também o 4WD (10) e o selo de garantia (22). No nariz do capô, o logo Mahindra cromado (5). No toldo, as faixas vermelhas da traseira (3) e dos cantos de trás (12 e 13). Avisos do éter no tampo do capô, adesivos de instrução no posto do operador, o da TDP na cobertura da TDP e o \"Mais Alimentos\" na lateral do tanque.",
  cam:[-.7,.55,1.3],
  fonte:"O Manual de Serviço não traz este conjunto e o catálogo não tem desenho dele. Forma, cor e posição da faixa do capô, do emblema 6075, do logo e das faixas do toldo pelas fotos do 6075 com toldo; os demais pela descrição de cada adesivo. Passos agrupados por região do trator.",
  semModelo:{"17":"Jogo de adesivos de instruções: vários adesivos pequenos sem posição definida no catálogo.",
             "18":"Jogo de adesivos de segurança: vários adesivos pequenos sem posição definida no catálogo."},
  steps:[
    {t:"Preparar a superfície", d:"Limpe e desengraxe cada local com álcool isopropílico e deixe secar. Cole com a peça acima de 15 °C, alinhando antes de tirar todo o papel de proteção e alisando do centro para as bordas.", refs:[]},
    {t:"Capô, lado esquerdo", d:"Faixa superior (1) no alto da lateral, encostada na grade preta da frente; listras vermelhas (7) na ponta da frente da faixa; emblema 6075 (2) atrás da janela de ventilação, perto do capuz do painel; adesivo 4WD (10) e selo de garantia 5 anos (22) logo abaixo do emblema.", refs:["1","7","2","10","22"]},
    {t:"Capô, lado direito", d:"Faixa superior (4), listras vermelhas (8) e emblema 6075 (6), nas mesmas posições do lado esquerdo.", refs:["4","8","6"]},
    {t:"Frente", d:"Logo Mahindra (5) no nariz do capô, centrado, acima da grade dos faróis.", refs:["5"]},
    {t:"Toldo", d:"Faixa vermelha traseira de 55 x 435 mm (3) no meio da aba de trás do toldo; faixas laterais esquerda (12) e direita (13) continuando a traseira, contornando os cantos de trás e seguindo pela aba lateral.", refs:["3","12","13"]},
    {t:"Avisos do éter", d:"Adesivo de proibição de éter (19) e o pictograma do éter (20) no tampo do capô, na parte de trás, à vista do operador.", refs:["19","20"]},
    {t:"Posto do operador", d:"Adesivos da reversora (16) e de revisão final \"OK\" (9) na torre de controle, de frente para o operador; do super redutor (15) e da TDP cabinado (21) na saia interna (escura) do para-lama direito, à vista do operador, junto das alavancas; da TDP (14) na cobertura da TDP; \"Mais Alimentos\" (11) na lateral do tanque. Os jogos de instruções (17) e de segurança (18) vão nos pontos indicados em cada adesivo.", refs:["16","9","15","21","14","11","17","18"]}],
  build(P){
    /* T: posição no trator (cm) -> posição no conjunto (o conjunto entra no trator em [70,8,0]).
       Superfícies (capô remodelado, conj. 9c40230d em [30,126,0]): laterais planas em z=±37 de y 91 a 143 (na frente; 147 atrás) e x -34 a 96
       (atrás de x 70 a borda de baixo sobe até 113); janela de ventilação x 14-70, y 103-126 (moldura até z ±37,35);
       tampo em y = 155 + 4(x+45)/141 + 1,2(1-(z/25)²); nariz: quarto de elipse com centro (x -33, y 143), raios 12 (x) e 13,4 (y).
       Toldo (e237d4cd em [217,262,0]): contorno superelíptico (n=8) com centro x 218, semieixos 62,5 (x) e 57,5 (z); aba de y 259 a 266.
       Tanque: lateral externa em z=67,8. Torre de controle: face de trás em x=125. Cobertura da TDP: tampo em y=94,3.
       Para-lama direito (034cbc34): saia interna escura de frente para o posto em z=-49,6, de x 196 a 240 e y 90 até o arco (~148). */
    const T = (x, y, z) => [x-70, y-8, z];
    const ZS = 37.07;
    /* adesivo: dc(w, h, desenho, cor de reserva, rotação [graus]) */
    const dc = (w, h, draw, fb, r, ppc) => { const o = decal(w, h, draw, {fallback:fb, pxPorCm:ppc||16, rough:.35}); if(r) rot(o, ...r); return o; };
    const FACE = { pz:null, nz:[0,180,0], px:[0,90,0], nx:[0,-90,0], up:[-90,0,90] };
    const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); };
    /* texto ajustado a uma largura máxima e altura de letra */
    const text = (ctx, s, x, y, maxW, capH, color, opts={}) => { let f = capH/.72;
      ctx.font = `${opts.weight||"bold"} ${f}px ${opts.family||"Arial, Helvetica, sans-serif"}`; const mw = ctx.measureText(s).width;
      if(mw > maxW){ f *= maxW/mw; ctx.font = `${opts.weight||"bold"} ${f}px ${opts.family||"Arial, Helvetica, sans-serif"}`; }
      ctx.textAlign = opts.align||"center"; ctx.textBaseline = "middle";
      if(opts.stroke){ ctx.lineJoin = "round"; ctx.lineWidth = opts.strokeW || f*.12; ctx.strokeStyle = opts.stroke; ctx.strokeText(s, x, y); }
      ctx.fillStyle = color; ctx.fillText(s, x, y); };
    const silver = (ctx, y0, y1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, "#f4f5f6"); g.addColorStop(.5, "#c3c7ca"); g.addColorStop(1, "#e6e8ea"); return g; };

    /* ---------- capô: faixa grafite com "Mahindra" (1 esquerda, 4 direita) ---------- */
    const BX0 = -34, BL = 100, BY0 = 129, BH = 13.5, CUT = 10.5;
    const band = sd => dc(BL, BH, (ctx, W, H) => { const s = W/BL, X = cm => sd>0 ? cm*s : W - cm*s, Y = cm => cm*s;
      /* faixa: frente reta, encostada na grade; traseira cortada em diagonal */
      ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(BL), Y(0)); ctx.lineTo(X(BL-CUT), Y(BH)); ctx.lineTo(X(0), Y(BH)); ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#2d3033"); g.addColorStop(1, "#1d1f21"); ctx.fillStyle = g; ctx.fill();
      /* filete prateado acompanhando a borda de baixo e o corte */
      ctx.beginPath(); ctx.moveTo(X(0), Y(BH-1.1)); ctx.lineTo(X(BL-CUT-.2), Y(BH-1.1)); ctx.lineTo(X(BL-1.6), Y(.9));
      ctx.lineWidth = .32*s; ctx.strokeStyle = "#b9bdc0"; ctx.stroke();
      /* "Mahindra" em prata, entre 35 e 68 cm da frente */
      text(ctx, "Mahindra", X(51.5), Y(BH/2-.2), 33*s, 5.4*s, silver(ctx, Y(3), Y(10)), {stroke:"rgba(0,0,0,.35)", strokeW:.15*s});
    }, 0x26292c, sd>0 ? null : FACE.nz, 12);
    P("1", band(1), T(BX0+BL/2, BY0+BH/2, ZS), [0,0,10]);
    P("4", band(-1), T(BX0+BL/2, BY0+BH/2, -ZS), [0,0,-10]);

    /* ---------- listras vermelhas na ponta da frente da faixa (7 esquerda, 8 direita) ---------- */
    const SL = 20;
    const stripes = sd => dc(SL, BH, (ctx, W, H) => { const s = W/SL, X = cm => sd>0 ? cm*s : W - cm*s, Y = cm => cm*s;
      [[3,2.4],[7.2,2.4],[11.4,1.6]].forEach(([x0,w])=>{ const lean = 4.2;
        ctx.beginPath(); ctx.moveTo(X(x0+lean), Y(.6)); ctx.lineTo(X(x0+lean+w), Y(.6)); ctx.lineTo(X(x0+w), Y(BH-1.9)); ctx.lineTo(X(x0), Y(BH-1.9)); ctx.closePath();
        ctx.fillStyle = "#d6544b"; ctx.fill(); ctx.lineWidth = .22*s; ctx.strokeStyle = "#e9e9e9"; ctx.stroke(); });
    }, 0xb3261e, sd>0 ? null : FACE.nz, 16);
    P("7", stripes(1), T(BX0+1+SL/2, BY0+BH/2, ZS+.05), [0,0,14]);
    P("8", stripes(-1), T(BX0+1+SL/2, BY0+BH/2, -ZS-.05), [0,0,-14]);

    /* ---------- emblema 6075 (2 esquerda, 6 direita): letras prateadas com contorno escuro, em placa fina ---------- */
    const badge = sd => { const g = new THREE.Group();
      const d = dc(20, 5.6, (ctx, W, H) => { const s = W/20;
        text(ctx, "6075", W/2, H/2+.1*s, 19*s, 4.3*s, silver(ctx, H*.2, H*.8), {stroke:"#1b1c1e", strokeW:.55*s, family:"'Arial Black', Arial, sans-serif"}); }, 0xc9cdd0, null, 24);
      d.position.z = .12; g.add(d); if(sd<0) g.rotation.y = Math.PI; return g; };
    P("2", badge(1), T(84, 133, ZS), [0,0,14]);
    P("6", badge(-1), T(84, 133, -ZS), [0,0,-14]);

    /* ---------- 4WD (10) e garantia 5 anos (22), lado esquerdo atrás da janela ---------- */
    P("10", dc(10, 4.4, (ctx, W, H) => { const s = W/10;
      text(ctx, "4WD", W/2, H/2, 9.4*s, 3.2*s, "#f2f3f4", {stroke:"#1b1c1e", strokeW:.35*s}); }, 0xe8e8e8, null, 24), T(79, 123.5, ZS), [0,0,10]);
    P("22", dc(8.4, 8.4, (ctx, W, H) => { const s = W/8.4, c = W/2;
      ctx.beginPath(); ctx.arc(c, c, 4.1*s, 0, Math.PI*2); const g = ctx.createRadialGradient(c*.8, c*.8, s, c, c, 4.1*s); g.addColorStop(0, "#f3d36b"); g.addColorStop(1, "#b8902a"); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); ctx.arc(c, c, 3.3*s, 0, Math.PI*2); ctx.fillStyle = "#14325f"; ctx.fill();
      text(ctx, "5", c, c-.4*s, 4*s, 2.6*s, "#f3d36b");
      text(ctx, "ANOS", c, c+1.75*s, 4.6*s, .8*s, "#ffffff");
      text(ctx, "GARANTIA", c, c-2.45*s, 4.6*s, .55*s, "#ffffff"); }, 0x14325f, null, 30), T(89.5, 123.5, ZS), [0,0,10]);

    /* ---------- logo Mahindra cromado no nariz do capô (5) ---------- */
    { const e = new THREE.Group(), ch = M.color(0xe6e8ea, .75, .2), dk = M.color(0x1c1d1f, .4, .45);
      const ov = new THREE.Shape(); ov.absellipse(0, 0, 7.2, 3, 0, Math.PI*2, false);
      const ovI = new THREE.Path(); ovI.absellipse(0, 0, 6.3, 2.3, 0, Math.PI*2, true);
      e.add(mesh(extZ(ov, .5, .12), dk));
      const ring = new THREE.Shape(); ring.absellipse(0, 0, 7.2, 3, 0, Math.PI*2, false); ring.holes.push(ovI);
      const rm = mesh(extZ(ring, .25, .1), ch); rm.position.z = .55; e.add(rm);
      /* os dois picos (o "M" estilizado da marca) */
      const pk = poly([[-4.9,-1.45],[-2.2,1.65],[0,-.2],[2.2,1.65],[4.9,-1.45],[3.6,-1.45],[2.2,.15],[0,-1.75],[-2.2,.15],[-3.6,-1.45]]);
      const pm = mesh(extZ(pk, .2, .06), ch); pm.position.z = .58; e.add(pm);
      /* orientação: face (z do logo) na normal do nariz a 45°, comprimento ao longo de +Z do trator */
      const nx = -.745, ny = .667; const m = new THREE.Matrix4().makeBasis(V(0,0,1), V(ny,-nx,0), V(nx,ny,0));
      e.quaternion.setFromRotationMatrix(m);
      const sx = -41.49, sy = 152.48;
      P("5", e, T(sx + nx*.15, sy + ny*.15, 0), [-12,6,0]); }

    /* ---------- toldo: faixa traseira (3) e faixas laterais contornando os cantos de trás (12 esquerda, 13 direita) ---------- */
    { const A = 62.5, B = 57.5, CX = 218, NE = 8, Y0 = 262.5 - 2.75, Y1 = 262.5 + 2.75, OFF = .1;
      const red = new THREE.MeshPhysicalMaterial({color:0xb3261e, metalness:.15, roughness:.42, clearcoat:.8, clearcoatRoughness:.2, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2});
      const edge = t => { const c = Math.cos(t), s = Math.sin(t), k = Math.pow(Math.pow(Math.abs(c),NE) + Math.pow(Math.abs(s),NE), 1/NE); return [CX + c/k*(A+OFF), s/k*(B+OFF)]; };
      /* parâmetro t onde a faixa traseira termina (z = 21,75) e onde a lateral termina (x = 232) */
      const solve = f => { let lo = 0, hi = Math.PI/2; for(let i=0;i<50;i++){ const m = (lo+hi)/2; f(m) ? hi = m : lo = m; } return (lo+hi)/2; };
      const t0 = solve(t => edge(t)[1] >= 21.75), t1 = solve(t => edge(t)[0] <= 232);
      const ribbon = sd => { const n = 48, pos = [], idx = [];
        for(let i=0;i<=n;i++){ const t = t0 + (t1-t0)*i/n, [x, z] = edge(t); pos.push(x, Y0, sd*z, x, Y1, sd*z); }
        for(let i=0;i<n;i++){ const p = i*2; idx.push(p, p+2, p+1, p+1, p+2, p+3); }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const o = mesh(g, red); o.position.set(-70, -8, 0); return wrap(o); };
      P("12", ribbon(1), [0,0,0], [0,0,10]);
      P("13", ribbon(-1), [0,0,0], [0,0,-10]);
      /* faixa traseira: mesmo vinil vermelho das laterais, plana na aba de trás */
      P("3", rot(mesh(new THREE.PlaneGeometry(43.5, 5.5), red), 0, 90, 0), T(CX+A+OFF, 262.5, 0), [10,0,0]); }

    /* ---------- éter, no tampo do capô (19 proibição, 20 pictograma) ---------- */
    const yTop = (z, x=64) => 155 + 4*(x+45)/141 + 1.2*Math.max(0, 1-(z/25)**2) + .2;
    P("19", dc(7, 7, (ctx, W, H) => { const s = W/7, c = W/2;
      ctx.fillStyle = "#ffffff"; rr(ctx, 0, 0, W, H, .5*s); ctx.fill();
      /* lata de spray */
      ctx.fillStyle = "#111"; rr(ctx, c-1*s, c-1.2*s, 2*s, 3*s, .3*s); ctx.fill(); ctx.fillRect(c-.35*s, c-1.8*s, .7*s, .6*s);
      for(let k=0;k<3;k++){ ctx.beginPath(); ctx.arc(c+1.2*s+k*.45*s, c-2*s+k*.15*s, .14*s, 0, 7); ctx.fill(); }
      ctx.lineWidth = .55*s; ctx.strokeStyle = "#d0101e"; ctx.beginPath(); ctx.arc(c, c, 2.9*s, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c-2.05*s, c-2.05*s); ctx.lineTo(c+2.05*s, c+2.05*s); ctx.stroke(); }, 0xffffff, FACE.up, 30), T(64, yTop(10), 10), [0,10,0]);
    P("20", dc(7, 7, (ctx, W, H) => { const s = W/7, c = W/2;
      ctx.fillStyle = "#111"; rr(ctx, 0, 0, W, H, .5*s); ctx.fill();
      ctx.beginPath(); ctx.moveTo(c, .7*s); ctx.lineTo(W-.6*s, H-1.6*s); ctx.lineTo(.6*s, H-1.6*s); ctx.closePath(); ctx.fillStyle = "#f2c200"; ctx.fill();
      ctx.lineWidth = .3*s; ctx.strokeStyle = "#111"; ctx.stroke();
      ctx.fillStyle = "#111"; rr(ctx, c-.6*s, 2.8*s, 1.2*s, 1.8*s, .2*s); ctx.fill();
      text(ctx, "ÉTER", c, H-.8*s, 6*s, .8*s, "#f2c200"); }, 0xf2c200, FACE.up, 30), T(64, yTop(10), -10), [0,10,0]);

    /* ---------- posto do operador ---------- */
    const yel = "#f2c200";
    P("16", dc(9, 6, (ctx, W, H) => { const s = W/9;
      ctx.fillStyle = yel; rr(ctx, 0, 0, W, H, .4*s); ctx.fill(); ctx.fillStyle = "#111"; rr(ctx, .3*s, .3*s, W-.6*s, H-.6*s, .3*s); ctx.fill();
      ctx.fillStyle = yel; rr(ctx, .5*s, .5*s, W-1*s, H-1*s, .25*s); ctx.fill();
      text(ctx, "F", 2.2*s, 2.6*s, 2*s, 2*s, "#111"); text(ctx, "N", 4.5*s, 2.6*s, 2*s, 2*s, "#111"); text(ctx, "R", 6.8*s, 2.6*s, 2*s, 2*s, "#111");
      text(ctx, "REVERSOR", W/2, 4.6*s, 7.4*s, .75*s, "#111"); }, 0xf2c200, FACE.px, 30), T(125.05, 128, 12), [8,0,0]);
    P("9", dc(5, 3, (ctx, W, H) => { const s = W/5;
      ctx.fillStyle = "#2e9e44"; rr(ctx, 0, 0, W, H, .5*s); ctx.fill(); text(ctx, "OK", W/2, H/2, 4*s, 1.6*s, "#ffffff"); }, 0x2e9e44, FACE.px, 30), T(125.05, 132, -12), [8,0,0]);
    const instr = (w, h, title, lines) => dc(w, h, (ctx, W, H) => { const s = W/w;
      ctx.fillStyle = yel; rr(ctx, 0, 0, W, H, .4*s); ctx.fill();
      ctx.fillStyle = "#111"; ctx.fillRect(0, 0, W, 1.8*s); text(ctx, title, W/2, .95*s, (w-1)*s, .9*s, yel);
      lines.forEach((l, i) => text(ctx, l, W/2, (2.9 + i*1.25)*s, (w-1)*s, .7*s, "#111")); }, 0xf2c200, null, 30);
    P("15", instr(14, 8, "SUPER REDUTOR", ["1. PARE O TRATOR", "2. ACIONE A EMBREAGEM", "3. ENGATE A ALAVANCA", "4. SOLTE DEVAGAR"]), T(228, 140.5, -49.55), [0,0,10]);
    P("21", instr(10, 8, "TDP", ["540 RPM", "MOTOR EM MARCHA", "LENTA AO ENGATAR", "VER MANUAL"]), T(229.5, 123.5, -49.55), [0,0,10]);
    P("14", dc(10, 8, (ctx, W, H) => { const s = W/10;
      ctx.fillStyle = yel; rr(ctx, 0, 0, W, H, .4*s); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2.6*s, .6*s); ctx.lineTo(4.8*s, 4.6*s); ctx.lineTo(.4*s, 4.6*s); ctx.closePath(); ctx.fillStyle = "#111"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(2.6*s, 1.5*s); ctx.lineTo(4*s, 4.1*s); ctx.lineTo(1.2*s, 4.1*s); ctx.closePath(); ctx.fillStyle = yel; ctx.fill();
      text(ctx, "!", 2.6*s, 3.2*s, 1*s, 1.4*s, "#111");
      text(ctx, "540", 7.4*s, 2.2*s, 4.4*s, 1.6*s, "#111"); text(ctx, "RPM", 7.4*s, 4*s, 4.4*s, .9*s, "#111");
      text(ctx, "PERIGO: EIXO GIRANDO", W/2, 6.3*s, 9.2*s, .65*s, "#111"); }, 0xf2c200, FACE.up, 30), T(262, 94.35, 0), [0,10,0]);
    P("11", dc(30, 12, (ctx, W, H) => { const s = W/30;
      ctx.fillStyle = "#ffffff"; rr(ctx, 0, 0, W, H, .8*s); ctx.fill();
      ctx.fillStyle = "#2e9e44"; ctx.fillRect(0, H-3*s, W, 1.5*s); ctx.fillStyle = "#f2c200"; ctx.fillRect(0, H-1.5*s, W, 1.5*s);
      /* folhas */
      ctx.fillStyle = "#2e9e44"; [[3.4,4.2,-.6],[5.2,3.6,.5]].forEach(([x,y,a])=>{ ctx.save(); ctx.translate(x*s, y*s); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, 1.9*s, .9*s, 0, 0, Math.PI*2); ctx.fill(); ctx.restore(); });
      text(ctx, "MAIS", 17.5*s, 3*s, 20*s, 2.4*s, "#2e9e44");
      text(ctx, "ALIMENTOS", 17.5*s, 6.4*s, 21*s, 2.4*s, "#2e9e44"); }, 0xffffff, null, 16), T(75, 92, 67.85), [0,0,12]);
  }});
