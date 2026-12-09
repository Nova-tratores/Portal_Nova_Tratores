/* Conjunto carcaça do eixo dianteiro — 6075 P1 (6075FA02) */
REG({ id:"af957023-71b7-4027-b34c-89b7a4aa8daf", modelo:"P1",
  onde:"Eixo dianteiro 4WD, embaixo da frente do trator: carcaça central com as duas carcaças laterais (vigas) e os blocos de apoio dianteiro e traseiro, onde o eixo oscila preso ao suporte do motor.",
  cam:[.75,.6,1.25],
  fonte:"Desenho 6075FA02 do catálogo P1. Montagem pelo capítulo \"Eixo Dianteiro 4WD MAHINDRA\" do Manual de Serviço Linha 6000: luva-vedação e bucha de aço no centro da viga, p. 421; buchas e vedações dos blocos de apoio, p. 427; cavilhas, anéis O de 130 mm, selante 5188 e 10 parafusos M12 a 140 Nm, p. 433; 22 parafusos M16 a 350 Nm nas carcaças laterais, p. 434; ordem das peças dos blocos de apoio, p. 437. A carcaça de entrada (nº 11 do desenho) não tem peça cadastrada neste conjunto e não foi modelada. Medidas estimadas pela bitola dianteira da ficha técnica e pelos diâmetros dos nomes das peças (anel O 130, anel O 103, vedador 110x130, calço 68x80).",
  numDesenho:{},
  loff:{"24":[0,6,0], "10":[0,6,0]},
  steps:[
    {t:"Centro da viga", d:"Prense a luva-vedação (29) e a bucha de aço (30) no centro da carcaça da viga (19) (p. 421).", refs:["19","29","30"]},
    {t:"Cavilhas e anéis O", d:"Encaixe as cavilhas (16) no centro da viga e coloque os anéis O de 130 mm (21) dos dois lados (p. 433).", refs:["16","21"]},
    {t:"Carcaça de entrada", d:"Selante 5188 na face do centro da viga, carcaça de entrada no lugar e 10 parafusos M12 (10) com veda-rosca 270: <em>140 Nm</em> (p. 433). Placa de travamento do diferencial (17) com o parafuso M6 (18).", refs:["10","17","18"]},
    {t:"Carcaças laterais", d:"Selante 5188 nas faces laterais. Carcaças LD (22) e LE (26) com 22 parafusos M16 (24) e veda-rosca 270: <em>350 Nm</em> (p. 434).", refs:["22","26","24"]},
    {t:"Bujões e respiro", d:"Respiro (20), visor de nível (23), bujões (25, 36) e bujão de dreno magnético (27) (pontos de óleo, p. 419).", refs:["20","23","25","36","27"]},
    {t:"Bloco de apoio dianteiro", d:"Bucha (31) e retentor (28) no bloco dianteiro (34) (p. 427). Na frente do centro da viga vão o espaçador (32), os calços (33) e o bloco; bujão (35) (ordem da p. 437).", refs:["31","28","32","33","34","35"]},
    {t:"Bloco de apoio traseiro", d:"Bucha (5), vedador de lábios (8), bucha de aço (7), anel O de 103 mm (6), espaçadores (4, 9) e o bloco traseiro (1) com as guias de encaixe (3) e o pino graxeiro (2) (p. 427 e 437); o bloco dianteiro (34) leva as outras duas guias e o outro pino graxeiro.", refs:["9","8","7","6","5","4","1","3","2"]}],
  build(P){
    const dark = () => M.color(0x3b3f42, .35, .55), zinc = M.zinc(), st = M.steel(), rub = M.rubber();
    const PY = 2;            /* altura do eixo de oscilação */
    const FZ = 17, KZ = 64;  /* face lateral do centro e eixo do pino mestre */
    /* ---------- 19 carcaça central ---------- */
    { const o = new THREE.Group(), m = dark();
      const body = rbox(28, 30, 30, 4, m); o.add(body);
      /* flanges laterais octogonais */
      [1,-1].forEach(s=>{ const sh = new THREE.Shape(); const R = 15.5, c = 6;
        [[-R+c,-R],[R-c,-R],[R,-R+c],[R,R-c],[R-c,R],[-R+c,R],[-R,R-c],[-R,-R+c]].forEach(([a,b],i)=> i? sh.lineTo(a,b) : sh.moveTo(a,b)); sh.closePath();
        sh.holes.push(circle(0,0,7.2));
        for(let k=0;k<11;k++){ const a = k/11*Math.PI*2+.3; sh.holes.push(circle(Math.cos(a)*12.2, Math.sin(a)*12.2, .85)); }
        const f = mesh(extZ(sh, 3, .3), m); f.position.z = s>0 ? FZ-3.3 : -FZ+.3; o.add(f); });
      /* flange traseiro para a carcaça de entrada */
      { const sh = rrect(30, 26, 3); sh.holes.push(circle(0,0,9.5)); const f = mesh(extX(sh, 2.4, .2), m); f.position.x = 13.2; o.add(f); }
      /* ressalto dianteiro: pino do bloco de apoio dianteiro */
      o.add(cylX(6.2, 6, m, -16, PY, 0)); o.add(cylX(3.4, 16, M.steel(), -24, PY, 0));
      /* nervuras */
      [-9, 9].forEach(z=>o.add(box(26, 2.2, 2, m, 0, 15.2, z)));
      o.add(cylY(2.2, 3, m, 4, 15.5, 6)); o.add(cylX(1.6, 2, m, -14.6, -10, 6));
      P("19", o, [0,0,0], [0,0,0]); }
    /* ---------- 22 / 26 carcaças laterais ---------- */
    [[-1,"22"],[1,"26"]].forEach(([s,ref])=>{ const o = new THREE.Group(), m = dark();
      const sh = rrect(27, 27, 5); sh.holes.push(circle(0,0,7.2));
      for(let k=0;k<11;k++){ const a = k/11*Math.PI*2+.3; sh.holes.push(circle(Math.cos(a)*12.2, Math.sin(a)*12.2, .85)); }
      const fl = mesh(extZ(sh, 3, .3), m); fl.position.z = s>0 ? .3 : -3.3; o.add(fl);
      /* tubo cônico da viga */
      const L = KZ - FZ - 9; const tb = mesh(new THREE.CylinderGeometry(9.5, 7, L, 32).rotateX(Math.PI/2), m);
      tb.rotation.y = s>0 ? Math.PI : 0; tb.position.z = s*(3 + L/2); o.add(tb);
      /* reforço superior (batente / apoio) */
      const pad = rbox(9, 7, 10, 1.5, m); pad.position.set(-2, 9.5, s*8); o.add(pad);
      /* nervura inferior */
      const rib = mesh(extX(poly([[0,0],[10,0],[0,-7]]), 2.4, .3), m); rib.position.set(-1.2, -5, s*(L-6)); rib.scale.x = 1; rib.rotation.y = s>0 ? 0 : Math.PI; o.add(rib);
      /* garfo dos pinos mestres */
      const zE = s*(KZ - FZ);
      const ring = annZ(9.5, 6.2, 5, m, 0, 0, s>0 ? zE-9 : zE+4); o.add(ring);
      [1,-1].forEach(u=>{ const ear = rbox(13, 3.6, 13, 1.4, m); ear.position.set(0, u*11, zE); o.add(ear);
        o.add(cylY(4.2, 4.6, m, 0, u*11, zE)); o.add(cylY(2.5, 4.8, M.steel(), 0, u*11, zE)); });
      [1,-1].forEach(u=>{ const web = box(4, 8, 10, m); web.position.set(0, u*7, zE - s*4); o.add(web); });
      P(ref, o, [0,0,s*FZ], [0,0,s*45]); });
    /* anéis O Ø130 */
    [1,-1].forEach(s=>P("21", torus(6.6, .14, rub, "z"), [0,0,s*FZ], [0,0,s*28]));
    /* parafusos M16 (11 por lado) */
    [1,-1].forEach(s=>{ for(let k=0;k<11;k++){ const a = k/11*Math.PI*2+.3;
      P("24", bolt(V(0,0,-s), .8, 5, zinc, 1.3), [Math.cos(a)*12.2, Math.sin(a)*12.2, s*(FZ+3.3)], [0,0,s*60]); } });
    /* cavilhas (pino guia) — face traseira */
    [[8,-9],[-8,9],[8,9],[-8,-9]].forEach(([y,z])=>P("16", cylX(.6, 3.1, st), [15.5, y, z], [10,0,0]));
    /* parafusos M12 da carcaça de entrada */
    [[-10.5,-13],[-3.5,-13],[3.5,-13],[10.5,-13],[-10.5,13],[-3.5,13],[3.5,13],[10.5,13],[0,-13.5],[0,13.5]].forEach(([y,z],i)=>{
      const yy = i<8 ? (i%4-1.5)*7 : 0, zz = i<8 ? (i<4?-13.2:13.2) : 0, Y = i<8 ? yy : (i===8?-11.8:11.8);
      P("10", bolt(V(-1,0,0), .6, 3.5, zinc, 1), [15.7, Y, i<8 ? zz : 0], [26,0,0]); });
    /* placa de travamento do diferencial + parafuso M6 */
    { const sh = poly([[-1.5,-1.2],[1.5,-1.2],[1.5,.6],[.4,1.4],[-1.5,1.4]]); P("17", mesh(extX(sh, .3, .05), st), [15.6, -6, 5], [18,0,0]); }
    P("18", bolt(V(-1,0,0), .3, 1.6, zinc, .5), [15.9, -6, 5], [24,0,0]);
    /* respiro, visor, bujões */
    { const o = new THREE.Group(); o.add(cylY(.6, 1.6, M.brass(), 0, .8, 0)); const h = hexY(1, .8, M.brass()); h.position.y = 1.8; o.add(h); o.add(cylY(.9, 1.2, M.brass(), 0, 2.8, 0));
      P("20", o, [4, 17, 6], [0, 14, 0]); }
    { const o = new THREE.Group(); o.add(cylX(1.6, .8, zinc)); o.add(cylX(1.1, .1, M.glass(), .45)); P("23", o, [3.6, 2, -26], [10,0,0]); }
    { const o = new THREE.Group(); o.add(cylX(1.2, 1.2, zinc)); o.add(hexX(1.1, .6, zinc)); P("25", o, [3.6, 2, 26], [10,0,0]); }
    /* 36 bujões (6): em cima das duas carcaças laterais (perto do flange e no meio da viga) e embaixo da carcaça central, dos dois lados */
    [[-2, 13.4, -24, 1], [-2, 13.4, 24, 1], [-2, 8.8, -40, 1], [-2, 8.8, 40, 1], [6, -15.6, -8, -1], [6, -15.6, 8, -1]].forEach(([x,y,z,u])=>{
      const o = new THREE.Group(); o.add(cylY(.9, 1.2, zinc)); o.add(hexY(1.2, .7, zinc)); if(u<0) o.rotation.x = Math.PI; P("36", o, [x, y, z], [0, u*10, 0]); });
    { const o = new THREE.Group(); o.add(cylX(1.1, 1.4, zinc)); o.add(hexX(1.3, .8, zinc)); P("27", o, [-15.4, -10, 6], [-10,0,0]); }
    /* ---------- bloco de apoio dianteiro (frente = -X) ---------- */
    P("29", annX(5.6, 3.4, 1.8, rub, 0), [-20, PY, 0], [-10, 0, 0]);
    P("30", annX(4.0, 3.42, 5, st, 0), [-26, PY, 0], [-14, 0, 0]);
    P("28", annX(5.6, 4.0, .9, rub, 0), [-21.4, PY, 0], [-22, 0, 0]);
    P("31", annX(4.7, 4.02, 6, M.bronze(), 0), [-27, PY, 0], [-30, 0, 0]);
    P("32", annX(5.6, 3.42, .6, st, 0), [-31.2, PY, 0], [-36, 0, 0]);
    P("33", annX(4.0, 3.42, .14, M.steel(), 0), [-31.9, PY, 0], [-40, 0, 0]);
    { const o = new THREE.Group(), m = dark();
      const s1 = new THREE.Shape(); s1.moveTo(-11, 9); s1.lineTo(11, 9); s1.lineTo(11, 6); s1.lineTo(7.5, 5.5); s1.absarc(0, 0, 7.6, .3, Math.PI-.3, true); s1.lineTo(-11, 6); s1.closePath();
      const s2 = new THREE.Shape(); s2.absarc(0,0,7.6,0,Math.PI*2,false); s2.holes.push(circle(0,0,4.72));
      const a = mesh(extX(s2, 10, .3), m); a.position.x = -5; o.add(a);
      const b = mesh(extX(s1, 8, .3), m); b.position.x = -4; o.add(b);
      [-7.5,7.5].forEach(z=>{ const h = cylY(1.0, .3, M.black(), 0, 9.35, z); o.add(h); });
      o.add(cylX(5.2, 1, m, -5.6, 0, 0));
      P("34", o, [-26, PY, 0], [-52, 0, 0]); }
    { const o = new THREE.Group(); o.add(cylX(.6, .8, zinc)); o.add(hexX(.7, .4, zinc)); P("35", o, [-32, PY, 0], [-64, 0, 0]); }
    /* ---------- bloco de apoio traseiro (+X); tubo da carcaça de entrada não incluso ---------- */
    const RX = 40;
    P("9", annX(6.6, 5.0, .8, st, 0), [RX-6.8, PY, 0], [10,0,0]);
    P("8", annX(6.5, 5.5, .8, rub, 0), [RX-5.6, PY, 0], [16,0,0]);
    P("7", annX(5.5, 5.0, 8, st, 0), [RX-4.6, PY, 0], [22,0,0]);
    P("5", annX(6.4, 5.52, 7, M.bronze(), 0), [RX-3.8, PY, 0], [30,0,0]);
    P("6", torus(5.15, .2, rub, "x"), [RX+3.8, PY, 0], [36,0,0]);
    P("4", annX(6.4, 5.0, .7, st, 0), [RX+4.2, PY, 0], [40,0,0]);
    { const o = new THREE.Group(), m = dark();
      const s2 = new THREE.Shape(); s2.absarc(0,0,9.2,0,Math.PI*2,false); s2.holes.push(circle(0,0,6.45));
      const a = mesh(extX(s2, 9, .4), m); a.position.x = -4.5; o.add(a);
      const s1 = new THREE.Shape(); s1.moveTo(-13, 11); s1.lineTo(13, 11); s1.lineTo(13, 7.5); s1.lineTo(8.5, 7); s1.absarc(0,0,9.2,.45,Math.PI-.45,true); s1.lineTo(-13,7.5); s1.closePath();
      const b = mesh(extX(s1, 9, .4), m); b.position.x = -4.5; o.add(b);
      [-9.5,9.5].forEach(z=>o.add(cylY(1.2, .3, M.black(), 0, 11.45, z)));
      P("1", o, [RX, PY, 0], [56,0,0]); }
    /* 3 guias de encaixe (4): duas nos furos de cima do bloco traseiro e duas nos do bloco dianteiro */
    [[RX, PY+11.4, 9.5, 56], [RX, PY+11.4, -9.5, 56], [-26, PY+9.3, 7.5, -52], [-26, PY+9.3, -7.5, -52]].forEach(([x,y,z,ex])=>{
      const o = new THREE.Group(); o.add(annY(1.6, 1.2, 1.6, st, 0, -.8, 0)); P("3", o, [x, y, z], [ex, 8, 0]); });
    /* 2 pinos graxeiros (2): embaixo do bloco traseiro e do dianteiro */
    [[RX, PY-9.2, 56], [-26, PY-7.6, -52]].forEach(([x,y,ex])=>{ const o = new THREE.Group(); o.add(cylY(.35, 1.2, M.brass(), 0, .6, 0)); o.add(hexY(.55, .5, M.brass())); o.add(sphere(.4, M.brass(), 0, -.5, 0)); o.rotation.x = Math.PI;
      P("2", o, [x, y, 0], [ex, -8, 0]); });
  }});
