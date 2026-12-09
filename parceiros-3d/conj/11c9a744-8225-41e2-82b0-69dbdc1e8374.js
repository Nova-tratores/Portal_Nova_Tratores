/* Conjunto diferencial do eixo dianteiro 4WD — 6075 P1 (6075FA03) */
REG({ id:"11c9a744-8225-41e2-82b0-69dbdc1e8374", modelo:"P1",
  onde:"No centro do eixo dianteiro 4WD: pinhão de entrada vindo do cardã e diferencial com bloqueio por discos (deslizamento limitado), ligado às semiárvores dos dois lados.",
  cam:[.9,.6,1.1],
  fonte:"Desenho 6075FA03 do catálogo P1 (as semiárvores 1, o pacote 15 e as vistas 32/33 não estão na lista desta figura). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Mahindra: retentores RSS 45-75-8, bucha e retentor SF19 na carcaça lateral, p. 421; haste de entrada (rolamentos, espaçador, O-ring, vedação cassete), p. 428 e 446-447; diferencial com pinhões 10T, engrenagens 16T, pino e coroa 40T com 12 parafusos, Loctite 638 a 45-55 Nm, p. 429; contraporca do rolamento a 90 Nm, p. 430; folga entre dentes 0,15-0,30 mm, p. 432; pacote de discos LSD, p. 446. O manual diz que a coroa vai na carcaça direita; no desenho ela fica do lado da peça 9 (Carcaça LE): conferir. Quantidades dos discos (16, 17, 18) seguem a lista do catálogo.",
  steps:[
    {t:"Haste de entrada", d:"Encosto (31) e rolamento cônico (23) no pinhão (22); espaçador (24), calço de pré-carga (25) e o segundo rolamento (23) (p. 428).", refs:["22","31","23","24","25"]},
    {t:"Vedação da entrada", d:"Anel O (26), espaçador do vedador (27), vedação cassete (28), porca castelo (29) e flange (30).", refs:["26","27","28","29","30"]},
    {t:"Discos do bloqueio", d:"Em cada carcaça: placas (16) e discos finos (17) intercalados, terminando no disco grosso (18) (p. 446).", refs:["16","17","18","8","9"]},
    {t:"Satélites", d:"Pinhões 10T (11) com as arruelas de encosto (12) dos dois lados das engrenagens 16T (10), eixo do pinhão (13) e pino elástico (14) (p. 429 e 445).", refs:["11","12","10","13","14"]},
    {t:"Coroa", d:"Feche a carcaça LE (9) sobre a LD (8). Coroa 40T (21) com os 12 parafusos (20), Loctite 638: <em>45-55 Nm</em> (p. 429).", refs:["21","20"]},
    {t:"Rolamentos e porca", d:"Rolamentos cônicos (7) dos dois lados, calço (6) e contraporca do rolamento (19): <em>90 Nm</em> (p. 430). Folga entre dentes da coroa e pinhão: <em>0,15-0,30 mm</em> (p. 432).", refs:["7","6","19"]},
    {t:"Carcaças laterais", d:"Bucha (5), retentor combinado SF19 (4), retentores RSS 45-75-8 (3) e defletores (2) nas duas carcaças laterais (p. 421).", refs:["5","4","3","2"]}],
  build(P){
    const st = () => M.steel(), cast = M.cast(), zinc = M.zinc();
    const latheZ = (pts, m) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, 48), 90, 0, 0)); };
    const latheX = (pts, m) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, 40), 0, 0, -90)); };
    /* carcaças do diferencial */
    { const o = latheZ([[2.4,-12.3],[3.3,-12.3],[3.3,-9.6],[6.2,-9],[7.2,-6],[7.2,-1.6],[9.4,-1.6],[9.4,0],[5.4,0],[5.4,-8],[2.4,-8.5]], cast);
      [0,1,2,3].forEach(k=>{ const a = k*Math.PI/2+Math.PI/4; o.add(box(2,2,1.2, cast, Math.cos(a)*6.6, Math.sin(a)*6.6, -4)); });
      P("8", o, [0,0,0], [0,0,-20]); }
    P("9", latheZ([[5.4,0],[9.4,0],[9.4,1.4],[7.2,1.6],[7.2,6],[6.2,9],[3.3,9.6],[3.3,12.3],[2.4,12.3],[2.4,8.5],[5.4,8]], cast), [0,0,0], [0,0,20]);
    /* coroa 40T */
    { const o = latheZ([[6.6,1.4],[9.6,1.4],[11.2,2.6],[11.2,3.6],[9.2,4.4],[6.6,4.4]], st());
      for(let i=0;i<40;i++){ const a = i/40*Math.PI*2; const t = box(1.6, .6, 1.2, st(), Math.cos(a)*9.9, Math.sin(a)*9.9, 1.1); t.rotation.z = a; o.add(t); }
      P("21", o, [0,0,0], [0,0,30]); }
    for(let i=0;i<12;i++){ const a = i/12*Math.PI*2+.13, x = Math.cos(a)*8.2, y = Math.sin(a)*8.2;
      P("20", bolt(V(0,0,1), .5, 5.2, st(), .85), [x,y,-2], [x,y,-34]); }
    /* satélites */
    const bevel = (rb, rt, h, hole, n) => { const o = latheZ([[hole,0],[rb,0],[rb,h*.35],[rt,h],[hole,h]], st());
      for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; const t = box(.45, .55, h*.6, st(), Math.cos(a)*(rb+rt)/2, Math.sin(a)*(rb+rt)/2, h*.62); t.rotation.z = a; o.add(t); } return o; };
    [1,-1].forEach(s=>{ const g = bevel(4.0, 2.6, 2.2, 2.2, 16); if(s<0) g.rotation.y = Math.PI; P("10", g, [0,0,s*2.0], [0,0,s*44]); });
    P("13", cylY(1.0, 11, st()), [0,0,0], [0,26,0]);
    P("14", cylZ(.4, 3.2, M.dark()), [0,4.8,-6.4], [0,30,-12]);
    [1,-1].forEach(s=>{ const g = bevel(2.8, 1.8, 2.0, 1.02, 10); g.quaternion.setFromUnitVectors(V(0,0,1), V(0,-s,0));
      P("11", g, [0,s*4.3,0], [0,s*14,0]);
      P("12", washer(V(0,s,0), 2.9, 1.05, .2, M.bronze()), [0,s*4.5,0], [0,s*18,0]); });
    /* pacotes de discos */
    [1,-1].forEach(s=>{ let z = 4.4;
      const seq = ["16","17","16","17","16","17","16","17","16","18"];
      seq.forEach((r,i)=>{ const zz = s*(z+i*.26), ez = s*(50+i*2.4);
        if(r==="16"){ const sh = disc(4.6, 2.5); P(r, wrap(mesh(extZ(sh, .18), st()), box(1, 1, .18, st(), 4.9, 0, .09), box(1, 1, .18, st(), -4.9, 0, .09)), [0,0,zz], [0,0,ez]); }
        else P(r, wrap(mesh(extZ(disc(4.3, 2.4), r==="18" ? .35 : .18), M.color(0x3b3530,.2,.8))), [0,0,zz], [0,0,ez]); });});
    /* rolamentos e porca */
    const trb = (ro, ri, w) => { const o = new THREE.Group(); o.add(latheZ([[ro-.7,0],[ro,0],[ro,w],[ro-.5,w]], st())); o.add(latheZ([[ri,0],[ri+1,0],[ri+1.3,w],[ri,w]], st())); o.add(latheZ([[ri+1,.25],[ro-.6,.25],[ro-.6,w-.25],[ri+1.2,w-.25]], M.dark())); return o; };
    { const b = trb(5, 2.75, 2.3); b.rotation.y = Math.PI; P("7", wrap(b), [0,0,-9.8], [0,0,-84]); }
    P("7", trb(5, 2.75, 2.3), [0,0,9.8], [0,0,84]);
    P("6", wrap(annZ(5, 3.4, .1, zinc)), [0,0,-12.2], [0,0,-90]);
    { const s = disc(4.4, 2.8); for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; const n = new THREE.Path(); n.absarc(Math.cos(a)*4.4, Math.sin(a)*4.4, .5, 0, Math.PI*2, true); s.holes.push(n); }
      P("19", wrap(mesh(extZ(s, 1.3, .05), st())), [0,0,12.2], [0,0,90]); }
    /* carcaças laterais: bucha, retentores, defletor */
    [1,-1].forEach(s=>{
      P("5", wrap(annZ(3.75, 2.25, 2.75, M.bronze(), 0, 0, -1.375)), [0,0,s*18], [0,0,s*100]);
      P("4", wrap(annZ(3.75, 2.25, 2.7, M.rubber(), 0, 0, -1.35), annZ(3.75, 3.45, 2.7, st(), 0, 0, -1.35)), [0,0,s*21], [0,0,s*106]);
      P("3", wrap(annZ(3.75, 2.25, .8, M.rubber(), 0, 0, -.4)), [0,0,s*22.9], [0,0,s*111]);
      P("2", wrap(annZ(4.6, 2.3, .3, zinc, 0, 0, -.15)), [0,0,s*23.8], [0,0,s*115]); });
    /* pinhão e haste de entrada (eixo X, para trás) */
    { const o = latheX([[0,7],[1.4,7],[3.6,10.6],[2.4,11.2],[2.0,11.6],[2.0,26],[0,26]], st());
      for(let i=0;i<10;i++){ const a = i/10*Math.PI*2; const t = box(3.2, .55, .7, st(), 9, Math.cos(a)*2.5, Math.sin(a)*2.5); t.rotation.x = a; o.add(t); }
      const sp = mesh(extX(gearShape(1.7, 1.95, 22), 3.4, .03), st()); sp.position.x = 22.6; o.add(sp);
      P("22", o, [0,0,0], [10,0,0]); }
    P("31", wrap(annX(3.0, 2.0, .3, st())), [11.6,0,0], [26,0,0]);
    { const tr = () => { const o = new THREE.Group(); o.add(annX(4, 3.4, 2.27, st())); o.add(annX(2.6, 2.0, 2.27, st())); o.add(annX(3.4, 2.6, 1.8, M.dark(), .23)); return o; };
      P("23", tr(), [12,0,0], [30,0,0]); P("23", tr(), [17.3,0,0], [42,0,0]); }
    /* 24 espaçadores (2): um interno no eixo, entre os cones, e um externo entre as capas dos rolamentos */
    P("24", wrap(annX(2.6, 2.0, 2.9, st())), [14.35,0,0], [35,0,0]);
    P("24", wrap(annX(4.0, 3.45, 2.9, st())), [14.35,0,0], [35,9,0]);
    P("25", wrap(annX(2.6, 2.0, .1, zinc)), [17.15,0,0], [39,0,0]);
    P("26", torus(2.1, .15, M.rubber(), "x"), [19.8,0,0], [46,0,0]);
    P("27", wrap(annX(2.8, 2.0, 1.4, st())), [19.6,0,0], [49,0,0]);
    P("28", wrap(annX(4, 2.75, 1.5, M.rubber()), annX(4, 3.7, 1.5, st())), [19.8,0,0], [53,0,0]);
    P("29", wrap(hexX(2.6, 1.2, st()).translateX(.6)), [26.2,0,0], [58,0,0]);
    P("30", wrap(annX(4.4, 2.0, .6, st())), [27.6,0,0], [62,0,0]);
  }});
