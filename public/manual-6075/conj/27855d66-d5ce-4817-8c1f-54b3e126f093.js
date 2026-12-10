/* injeção de combustível */
REG({ id:"27855d66-d5ce-4817-8c1f-54b3e126f093",
  onde:"Lado direito do motor: bomba injetora em linha presa na tampa dianteira (engrenagem no trem de engrenagens), injetores no cabeçote e filtro de combustível com proteção no bloco, atrás da bomba. Lado direito assumido (mesmo lado do coletor de admissão, p. 102).",
  cam:[-.75,.6,-1.25],
  fonte:"Engrenagem da bomba: Manual de Serviço Linha 6000, p. 111. Sincronização e sangria: p. 45. Injetores: p. 157. Torques: tabelas das p. 79, 80 e 81 (leitura na ordem dos itens). A ordem do filtro e das proteções segue o desenho do catálogo.",
  alias:{"34":["35","36","37","38","39"]},
  loff:{"34":[0,-6,-8]},
  steps:[
    {t:"Bomba injetora", d:"Encaixe a bomba (32) nos prisioneiros (24) da tampa dianteira; arruelas (10), arruelas de pressão (1) e porcas (23). Pinos de montagem da bomba: <em>13 +/- 2</em> Nm; porca de montagem da bomba: <em>25 +/- 3</em> Nm (p. 80).", refs:["32","24","10","1","23"]},
    {t:"Engrenagem da bomba", d:"Instale a engrenagem (12) alinhando a marcação dupla dela com a marcação simples da engrenagem intermediária (p. 111). Porca de montagem da engrenagem: <em>92.5 +/- 2.5</em> Nm (p. 80). Sincronização de injeção: <em>0,9 mm. @ TDC</em> (p. 45).", refs:["12"]},
    {t:"Injetores", d:"Injetores (26) com arruela de cobre nova, banjo de transbordamento voltado para a frente do motor. Suportes (33), arruelas (22) e porcas (19): porcas de retenção do bico <em>25 +/- 3</em> Nm (p. 79). Saliência do bocal: <em>4,17-4,57 mm</em> (p. 157).", refs:["26","33","22","19"]},
    {t:"Tubos de alta pressão", d:"Tubos 1 a 4 (18, 21, 29, 27) da bomba aos injetores. Conexões do tubo HP: <em>20 +/- 2</em> Nm (p. 81).", refs:["18","21","29","27"]},
    {t:"Abraçadeiras dos tubos", d:"Abraçadeiras macho e fêmea (20 e 8; 2 e 17) com parafusos (15), arruelas de trava (5) e porca (13). Parafuso da abraçadeira da HPP: <em>10 +/- 3</em> Nm (p. 81).", refs:["20","8","2","17","15","5","13"]},
    {t:"Tubo de retorno dos bicos", d:"Tubo (9) sobre os injetores. Parafuso banjo do tubo de derramamento: <em>6 +/- 1</em> Nm (p. 79).", refs:["9"]},
    {t:"Filtro e suporte", d:"Suporte (16) no bloco com parafusos (6): <em>49.5 +/- 0.5</em> Nm (p. 80). Filtro (34: cabeçote 36, elemento 37, sensor de água 39, parafuso de sangria 38 com anel 35) no suporte com parafusos (11): <em>49.5 +/- 0.5</em> Nm (p. 81).", refs:["16","6","34","36","37","39","38","35","11"]},
    {t:"Proteções do filtro", d:"Suporte da proteção (31) com parafusos (25) e proteção perfurada (28) com parafusos (42).", refs:["31","25","28","42"]},
    {t:"Tubos de baixa pressão", d:"Tubos (3) bomba alimentadora → filtro e (4) filtro → bomba, com parafusos banjo (41) e arruelas de selagem novas (30). Banjo da entrada da bomba: <em>25 +/- 3</em> Nm; banjo do filtro (entrada e saída): <em>30 +/- 3</em> Nm (p. 81). Tubo de lubrificação (14) com banjos (7) e arruelas (40).", refs:["3","4","41","30","14","7","40"]},
    {t:"Sangria", d:"Abra a ventilação na bomba e bombeie o botão no topo do filtro até não haver pulsação; dê partida, acelere e feche a ventilação (p. 45). Nunca deixe o parafuso de sangria (38) aberto com o motor em uso.", refs:["38"]}],
  build(P){
    const CX = [-17.4,-5.8,5.8,17.4], O = [-20,-16.5,-13,-9.5];
    const PX = 0, PY = -13, PZ = -14;            /* eixo da bomba */
    const PO = [0,-4,-14];                        /* explosão da bomba */
    const add = (a,b) => a.map((v,i)=>v+b[i]);
    const zinc = M.zinc(), steel = M.steel();
    /* bomba injetora */
    { const o = new THREE.Group(), body = M.color(0x7c8489,.5,.5), dk = M.dark();
      const mb = mesh(extX(rrect(8, 9.5, 1.2), 19.5, .1), body); mb.position.set(-23.5,-11.25,-14); o.add(mb);
      o.add(cylX(3.2, 26.5, body, -10.25, -15, -14));
      const gv = mesh(extX(rrect(10, 11, 2.5), 9, .15), body); gv.position.set(-4,-11,-14.5); o.add(gv);
      o.add(cylX(4.4, 1.2, body, 5.6, -11, -14.5));
      { const s = rrect(13, 13, 2.5); [[4.6,4.6],[-4.6,4.6],[4.6,-4.6],[-4.6,-4.6]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
        const f = mesh(extX(s, 1.0, .05), body); f.position.set(-24.5,-13,-14); o.add(f); }
      O.forEach(x=>{ o.add(cylY(.95, 2, body, x, -5.5, -14)); const h = hexY(1.0, 1.2, zinc); h.position.set(x,-3.9,-14); o.add(h); o.add(cylY(.5, .9, zinc, x, -2.85, -14)); });
      /* bomba alimentadora com escorvador */
      o.add(box(4.5, 4.2, 1.6, body, -9, -14.2, -18.8)); o.add(cylY(.9, 4.2, dk, -9, -9.9, -19.2)); o.add(cylY(1.2, 1.0, dk, -9, -7.4, -19.2));
      /* alavanca do regulador e solenoide */
      o.add(box(.4, 5, 1.4, dk, 2, -9.5, -19.9)); o.add(cylZ(1.4, 3, dk, -1, -5.6, -12));
      o.add(box(2.2, 1.0, 1.0, body, -2, -8, -18.4)); o.add(box(2.2, 1.0, 1.0, body, 1, -15.5, -19.8));
      P("32", o, [0,0,0], PO); }
    /* engrenagem da bomba */
    { const s = gearShape(8.75, 9.2, 72, 1.0); for(let k=0;k<5;k++){ const a = k/5*Math.PI*2+.3; s.holes.push(circle(Math.cos(a)*5.3, Math.sin(a)*5.3, 1.7)); }
      const g = mesh(extX(s, 2, .05), M.steel()); g.position.x = -1;
      P("12", wrap(g, annX(2.4, 1.0, 3, M.steel(), -1.5)), [-27,PY,PZ], add(PO,[-12,0,0])); }
    /* prisioneiros, arruelas e porcas da bomba */
    [[4.6,4.6],[-4.6,4.6],[4.6,-4.6],[-4.6,-4.6]].forEach(([a,b])=>{ const y = PY+b, z = PZ-a;
      P("24", cylX(.5, 4, zinc), [-24,y,z], [-4,0,0]);
      P("10", annX(1.05, .53, .2, zinc), [-23.5,y,z], [5,0,0]);
      P("1", torus(.7, .15, zinc, "x"), [-23.15,y,z], [6.5,0,0]);
      P("23", nut(V(1,0,0), .5, .8, zinc), [-22.7,y,z], [8,0,0]); });
    /* injetores */
    const INJ = [0,12,0];
    CX.forEach(cx=>{
      const o = new THREE.Group(), m = M.color(0x9ea6aa,.7,.35);
      o.add(lathe([[0,-.4],[.25,-.4],[.45,0],[.45,2.4],[.9,2.6],[.9,10],[.75,10.2],[.7,12.4],[0,12.4]], m, 28));
      o.add(cylZ(.42, 2.6, m, 0, 8.4, -1.9)); const hx = hexZ(.6, .8, m); hx.position.set(0,8.4,-1.2); o.add(hx);
      o.add(cylY(.35, .8, M.brass(), 0, 12.8, 0));
      P("26", o, [cx,0,0], INJ);
      { const s = rrect(5.6, 2.2, .9, 1.7, 0); s.holes.push(circle(0,0,.95)); s.holes.push(circle(3.1,0,.45));
        P("33", mesh(extY(s, .6, .05), M.steel()), [cx,10.0,0], [4.5,12,0]); }
      P("22", annY(.9, .45, .15, zinc), [cx+3.1,10.65,0], [4.5,16,0]);
      P("19", wrap(nut(V(0,1,0), .4, .7, zinc), cylY(.85,.15, zinc, 0, -.35, 0)), [cx+3.1,11.15,0], [4.5,18,0]);
    });
    /* tubo de retorno dos bicos */
    { const m = M.steel(), o = new THREE.Group();
      o.add(tube([[18.6,13.4,0],[0,13.4,0],[-17.4,13.4,0],[-22,13.2,-1],[-24,9,-6],[-24,1,-11],[-23.5,-2,-12.5]], .25, m, 90));
      CX.forEach(cx=>o.add(cylY(.45, 1.0, M.brass(), cx, 13.2, 0)));
      P("9", o, [0,0,0], [0,17,0]); }
    /* tubos de alta pressão */
    const HPO = [0,8,-7];
    ["18","21","29","27"].forEach((ref,i)=>{ const x0 = O[i], x1 = CX[i], m = M.steel(), o = new THREE.Group();
      o.add(tube([[x0,-2.5,-14],[x0,1.6,-14],[x0+(x1-x0)*.35,5.4,-12.6],[x1,7.6,-8.6],[x1,8.4,-6.2],[x1,8.4,-4.1]], .3, m, 80));
      const n1 = hexY(.75, 1.2, zinc); n1.position.set(x0,-2.0,-14); o.add(n1);
      const n2 = hexZ(.75, 1.2, zinc); n2.position.set(x1,8.4,-4.6); o.add(n2);
      P(ref, o, [0,0,0], HPO); });
    /* abraçadeiras dos tubos HP */
    const clampHalf = (m) => { const s = rrect(5.6, 1.6, .5); [-1.75,1.75].forEach(a=>s.holes.push(circle(a,0,.32))); return wrap(mesh(extZ(s, .9), m)); };
    [[(O[0]+O[1])/2, ["20","8"], true], [(O[2]+O[3])/2, ["2","17"], false]].forEach(([cx,[male,fem],hasNut])=>{
      const y = 0;
      const a = clampHalf(M.plastic()); a.children[0].position.z = -.9; P(male, a, [cx,y,-14], add(HPO,[0,0,-3]));
      const b = clampHalf(M.color(0x44484c,0,.7)); P(fem, b, [cx,y,-14], add(HPO,[0,0,3]));
      P("15", bolt(V(0,0,1), .3, 2.2, zinc, .5), [cx,y,-15.25], add(HPO,[0,0,-6]));
      P("5", torus(.42, .1, zinc, "z"), [cx,y,-15.0], add(HPO,[0,0,-4.6]));
      if(hasNut) P("13", nut(V(0,0,1), .3, .5, zinc), [cx,y,-12.65], add(HPO,[0,0,5.2]));
    });
    /* conjunto banjo: parafuso + 2 arruelas, eixo dir (da cabeça para a peça) */
    const banjo = (bref, wref, pos, dir, eyeT, T, big) => {
      const r = big ? .7 : .5, L = big ? 2.7 : 1.94, wo = big ? 1.15 : .85, d = V(...dir);
      const at = k => pos.map((v,i)=>v+dir[i]*k);
      const pw = (k,off) => P(wref, washer(d, wo, r+.03, .15, M.copper()), at(k), add(T, dir.map(v=>v*off)));
      pw(eyeT/2+.08, 2.2); pw(-eyeT/2-.08, -2.2);
      P(bref, bolt(d, r, L, zinc, r*1.6), at(-eyeT/2-.16), add(T, dir.map(v=>v*-4.5)));
    };
    const eye = (o, pos, dir, t, r) => { const c = mesh(new THREE.CylinderGeometry(r, r, t, 24), M.steel()); c.position.set(...pos); c.quaternion.setFromUnitVectors(V(0,1,0), V(...dir)); o.add(c); };
    /* tubo 3: bomba alimentadora -> filtro */
    const T3 = [0,-4,-20], T4 = [0,9,-20], T14 = [0,-10,-17];
    { const o = new THREE.Group(), m = M.steel();
      o.add(tube([[-7.5,-14.1,-21.1],[-7,-19,-22.5],[2,-21.5,-23],[8,-15,-22.2],[9.7,-8.7,-21.5]], .4, m, 70));
      eye(o, [-7.5,-13,-21.1], [0,0,1], 1.2, 1.0); eye(o, [9.7,-7.5,-21.5], [1,0,0], 1.2, 1.0);
      P("3", o, [0,0,0], T3); }
    banjo("41","30", [-7.5,-13,-21.1], [0,0,1], 1.2, T3, true);
    banjo("41","30", [9.7,-7.5,-21.5], [1,0,0], 1.2, T3, true);
    /* tubo 4: filtro -> bomba */
    { const o = new THREE.Group(), m = M.steel();
      o.add(tube([[22.4,-6.4,-21.5],[22.2,-2.5,-21.2],[12,-.6,-20.6],[2,-2.5,-20],[-2,-6.9,-19.7]], .4, m, 70));
      eye(o, [22.4,-7.5,-21.5], [1,0,0], 1.2, 1.0); eye(o, [-2,-8,-19.7], [0,0,1], 1.2, 1.0);
      P("4", o, [0,0,0], T4); }
    banjo("41","30", [22.4,-7.5,-21.5], [-1,0,0], 1.2, T4, true);
    banjo("41","30", [-2,-8,-19.7], [0,0,1], 1.2, T4, true);
    /* entrada da bomba alimentadora (mangueira do tanque fica em outro conjunto) */
    banjo("41","30", [-10.6,-16,-20.3], [0,0,1], 1.2, add(PO,[0,0,-2]), true);
    /* tubo de lubrificação */
    { const o = new THREE.Group(), m = M.steel();
      o.add(tube([[1,-16.3,-20.8],[1.5,-20,-20.6],[4,-23,-15],[6,-22.8,-10.3]], .3, m, 50));
      eye(o, [1,-15.5,-20.8], [0,0,1], 1.0, .8); eye(o, [6,-22,-10.3], [0,0,1], 1.0, .8);
      P("14", o, [0,0,0], T14); }
    banjo("7","40", [1,-15.5,-20.8], [0,0,1], 1.0, T14, false);
    banjo("7","40", [6,-22,-10.3], [0,0,1], 1.0, T14, false);
    /* suporte do filtro */
    const FX = 16, FY = -7.5, FZ = -21.5;
    { const s = poly([[7,9.5],[13.5,9.5],[13.5,15],[21,15],[21,15.5],[13,15.5],[13,10],[7,10]]);
      const m = mesh(extY(s, 6, .03), M.paint()); m.position.y = -10.5;
      P("16", wrap(m), [0,0,0], [0,0,-5]); }
    [-6,-9].forEach(y=>P("6", bolt(V(0,0,1), .5, 3.55, zinc, .8), [10,y,-9.45], [0,0,-10]));
    [14.5,17.5].forEach(x=>P("11", bolt(V(0,0,-1), .5, 3.0, zinc, .8), [x,FY,-14.95], [0,0,-8]));
    /* filtro: cabeçote, elemento, sensor, sangria */
    const FO = [0,0,-13];
    { const o = new THREE.Group(), al = M.alu();
      o.add(cylY(4.8, 3, al, 0, 0, 0)); o.add(box(6, 3, 3.5, al, 0, 0, 4.2));
      o.add(cylX(1.2, 1.8, al, -5.0, 0, 0)); o.add(cylX(1.2, 1.8, al, 5.0, 0, 0));
      o.add(cylY(1.3, 1.4, M.dark(), 0, 2.2, 0)); o.add(cylY(.7, .6, M.dark(), 0, 3.1, 0));
      P("36", o, [FX,FY,FZ], FO); }
    P("38", wrap(cylY(.45, 1.2, M.dark(), 0, 0, 0), cylY(.8, .4, M.dark(), 0, .7, 0)), [FX-2.8,FY+2.0,FZ+1.2], add(FO,[0,7,0]));
    P("35", torus(.55, .12, M.rubber()), [FX-2.8,FY+1.55,FZ+1.2], add(FO,[0,5.2,0]));
    P("37", lathe([[0,0],[4.0,0],[4.6,.6],[4.6,13.8],[4.0,14.6],[1.6,14.6],[1.6,14.9],[0,14.9]], M.color(0xd9dcd6,.2,.5), 40), [FX,FY-16.4,FZ], add(FO,[0,-6,0]));
    { const o = new THREE.Group(); o.add(cylY(1.1, 1.2, M.plastic(), 0, 0, 0)); const h = hexY(1.5, .8, M.plastic()); h.position.y = -1.0; o.add(h); o.add(box(1.6, 1.6, 1.2, M.plastic(), 0, -2.0, 0));
      P("39", o, [FX,FY-17.0,FZ], add(FO,[0,-11,0])); }
    /* proteções */
    { const s = poly([[9.5,-27],[10,-27],[10,-29.6],[28,-29.6],[28,-26],[28.5,-26],[28.5,-30],[9.5,-30]]);
      const m = mesh(extX(s, 8, .03), M.paint()); m.position.x = 12; P("31", wrap(m), [0,0,0], [0,-8,0]); }
    [14,18].forEach(x=>P("25", bolt(V(0,0,1), .4, 1.6, zinc, .65), [x,-28.5,-9.45], [0,-8,-5]));
    { const sh = mesh(new THREE.CylinderGeometry(6.2, 6.2, 15, 36, 1, true, Math.PI/2, Math.PI), M.color(0x8c9296,.6,.45));
      const rim1 = mesh(new THREE.TorusGeometry(6.2, .12, 6, 30, Math.PI), M.sheet()); rim1.rotation.x = -Math.PI/2; rim1.position.y = 7.5;
      const rim2 = rim1.clone(); rim2.position.y = -7.5;
      const tab = box(6, 3.2, .2, M.sheet(), 0, -9.0, -6.3);
      const o = wrap(sh, rim1, rim2, tab);
      for(let k=0;k<5;k++){ const a = Math.PI*(.6+k*.2); for(let j=0;j<4;j++){ const d = cylY(.35, .02, M.dark(), Math.sin(a)*6.22, -5+j*3.4, Math.cos(a)*6.22); d.quaternion.setFromUnitVectors(V(0,1,0), V(Math.sin(a),0,Math.cos(a))); o.add(d); } }
      P("28", o, [FX,-18.5,FZ], [0,0,-24]); }
    [14,18].forEach(x=>P("42", bolt(V(0,0,1), .4, 2.55, zinc, .65), [x,-27.5,-28.6], [0,0,-30]));
  }});
