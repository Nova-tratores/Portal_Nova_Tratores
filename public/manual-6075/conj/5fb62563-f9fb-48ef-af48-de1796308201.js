/* cabeçote */
REG({ id:"5fb62563-f9fb-48ef-af48-de1796308201",
  onde:"Topo do motor, sobre o bloco: cabeçote de 4 cilindros com a tampa de válvulas em cima; janelas de escape no lado esquerdo e de admissão no lado direito (p. 102).",
  cam:[-.8,.7,1.2],
  fonte:"Instalação do cabeçote: Manual de Serviço Linha 6000, p. 108. Sequência e torques dos parafusos do cabeçote: p. 54. Sedes de válvula: p. 106. Guias: p. 71. Tampa: p. 104. Torques menores: tabela da p. 79 (leitura na ordem dos itens).",
  alias:{"1":["2","3","4","5","6","7","8","10"]},
  loff:{"1":[0,-6,14]},
  steps:[
    {t:"Sedes de válvula", d:"Resfrie as sedes novas de admissão (3) e escape (4) a <em>-60°C</em> em gelo seco antes de instalar. Os insertos devem ficar recuados na cabeça de <em>0,15 mm a 0,35 mm</em> (p. 106).", refs:["3","4"]},
    {t:"Guias e vedadores", d:"Guias de válvula (5) prensadas: altura da guia acima da base da mola <em>18.6 mm</em> (p. 71). Vedadores de haste (11) novos nas guias (p. 107).", refs:["5","11"]},
    {t:"Bujões", d:"Bujões de vedação (6, 7, 8) e soquete sextavado (18) nas galerias do cabeçote (2).", refs:["6","7","8","18","2"]},
    {t:"Prisioneiros", d:"Prisioneiros do coletor de escape (10) e dos injetores (14). Pino do coletor de escape e pino do injetor: <em>13 +/- 2</em> Nm (tabela da p. 79).", refs:["10","14"]},
    {t:"Junta e cabeçote", d:"Junta nova (17) e pino guia; antes de assentar o cabeçote (1), verifique a saliência da luva do cilindro (p. 108).", refs:["17","1"]},
    {t:"Parafusos do cabeçote", d:"Óleo nas roscas dos parafusos (20); aperte na sequência de 1 a 10, do centro para fora: <em>88 Nm</em>, depois <em>183 Nm</em> e por fim <em>250 Nm</em> (p. 54). A tabela de torques da p. 79 traz para o parafuso da cabeça do cilindro (junta MLS) <em>90 +/- 5 Nm + 60° + 60°</em>; conferir: o manual traz dois valores. Reaperte após <em>25 horas</em> de funcionamento (p. 108).", refs:["20"]},
    {t:"Parafusos M8 de cima", d:"Parafusos flangeados M8 (9 e 21) no topo do cabeçote, nas posições do desenho.", refs:["9","21"]},
    {t:"Olhal de içamento", d:"Olhal (12) na traseira do cabeçote com os parafusos (16).", refs:["12","16"]},
    {t:"Tampa de válvulas", d:"Depois do eixo dos balancins e da folga, instale a tampa (19) com junta nova (15) (p. 104) e os parafusos (13): <em>25 +/- 3</em> Nm (tabela da p. 79).", refs:["19","15","13"]}],
  build(P){
    const CX = [-17.4,-5.8,5.8,17.4], L = 52, Wd = 22, H = 10.5, VZ = .8, IZ = -1.6;
    const valves = []; CX.forEach(cx=>{ valves.push({x:cx-2.7, ex:true}); valves.push({x:cx+2.7, ex:false}); });
    const zinc = M.zinc(), dark = M.dark();
    /* cabeçote */
    { const o = new THREE.Group(), c = M.cast();
      o.add(box(L, H, Wd, c, 0, H/2, 0));
      const rail = rrect(49, 19.6, 2.2); rail.holes.push(rrect(46.6, 17.2, 1.6)); const r = mesh(extY(rail, .6), c); r.position.y = H; o.add(r);
      /* lado do escape (+Z): flanges e janelas */
      CX.forEach(cx=>{ o.add(box(5.6, 6.8, .5, c, cx, 5.5, Wd/2+.25)); o.add(box(3.0, 3.8, .05, M.black(), cx, 5.5, Wd/2+.53)); });
      /* lado da admissão (-Z): face contínua com janelas */
      o.add(box(46, 5.2, .5, c, 0, 6.6, -Wd/2-.25));
      CX.forEach(cx=>o.add(box(3.4, 3.6, .05, M.black(), cx, 6.6, -Wd/2-.53)));
      /* topo: bolsas das molas, furos dos injetores e varetas, bossas dos parafusos */
      valves.forEach(v=>o.add(cylY(1.75, .05, M.black(), v.x, H+.03, VZ)));
      CX.forEach(cx=>{ o.add(cylY(1.2, .4, c, cx, H+.2, IZ)); o.add(cylY(.7, .05, M.black(), cx, H+.42, IZ));
        [-2.7,2.7].forEach(d=>o.add(cylY(.7, .05, M.black(), cx+d, H+.03, -5.0))); });
      [-23.2,-11.6,0,11.6,23.2].forEach(x=>[-7.5,7.5].forEach(z=>o.add(cylY(1.6, .6, c, x, H+.3, z))));
      /* face de combustão: câmaras escuras */
      CX.forEach(cx=>o.add(cylY(4.8, .04, M.color(0x50565a,.4,.6), cx, -.02, 0)));
      P("2", o, [0,0,0], [0,0,0]); }
    /* sedes */
    valves.forEach(v=>{ const ro = v.ex ? 2.05 : 2.2, ri = v.ex ? 1.7 : 1.85;
      P(v.ex ? "4" : "3", annY(ro, ri, .7, M.color(0xa6a08e,.6,.4)), [v.x,0,VZ], [0,v.ex ? -8 : -5,0]); });
    /* guias e vedadores */
    valves.forEach(v=>{ P("5", cylY(.55, 5.9, M.bronze()), [v.x,7.35,VZ], [0,8,0]);
      P("11", wrap(cylY(.75, .7, M.rubber(), 0, 0, 0), cylY(.82, .25, M.steel(), 0, -.3, 0)), [v.x,10.65,VZ], [0,13,0]); });
    /* bujões */
    const plug = (r, axis) => { const d = lathe([[0,0],[r,0],[r,.25],[r-.25,.18],[0,.12]], M.steel(), 28);
      if(axis==="z") d.rotation.x = Math.PI/2; if(axis==="-z") d.rotation.x = -Math.PI/2; if(axis==="x") d.rotation.z = -Math.PI/2; if(axis==="-x") d.rotation.z = Math.PI/2; return wrap(d); };
    [-11.6,0,11.6].forEach(x=>P("6", plug(1.25, "z"), [x,2.6,Wd/2], [0,0,6]));
    [-23.2,-11.6,0,11.6,23.2].forEach((x,i)=>{ if(i<5 && i!==2) P("6", plug(1.25, "y"), [x,H+.6,-9.2], [0,6,0]); });
    P("6", plug(1.25, "-x"), [-L/2,3,6], [-6,0,0]);
    P("7", plug(1.5, "-x"), [-L/2,6,-5], [-6,0,0]);
    [[3.0,4.5],[7.2,4.5]].forEach(([y,z])=>P("7", plug(1.5, "x"), [L/2,y,z], [6,0,0]));
    CX.forEach(cx=>P("8", plug(1.5, "-z"), [cx,2.4,-Wd/2], [0,0,-6]));
    P("18", wrap(hexX(.7, .6, M.steel())), [-L/2-.3,8,2], [-8,0,0]);
    /* prisioneiros */
    CX.forEach(cx=>[[-2.0,8.1],[2.0,2.9]].forEach(([dx,y])=>P("10", wrap(cylZ(.4, 3.8, zinc)), [cx+dx,y,Wd/2+1.4], [0,0,8])));
    CX.forEach(cx=>P("14", wrap(cylY(.4, 3.8, zinc)), [cx+3.1,H+1.4,IZ], [0,10,0]));
    /* parafusos do cabeçote */
    [-23.2,-11.6,0,11.6,23.2].forEach(x=>[-7.5,7.5].forEach(z=>P("20", bolt(V(0,-1,0), .7, 14, M.dark(), 1.15), [x,H+.6,z], [0,14,0])));
    CX.forEach(cx=>{ P("21", bolt(V(0,-1,0), .4, 6.0, M.black(), .65), [cx,H,-3.6], [0,16,0]);
      P("9", bolt(V(0,-1,0), .4, 7.5, zinc, .65), [cx,H,3.8], [0,16,0]); });
    /* olhal */
    { const s = new THREE.Shape(); s.moveTo(-2.4,0); s.lineTo(2.4,0); s.lineTo(1.8,8); s.absarc(0,8,1.8,0,Math.PI,false); s.lineTo(-2.4,0);
      s.holes.push(circle(0,8,1.0)); s.holes.push(circle(0,1.2,.45)); s.holes.push(circle(0,4.2,.45));
      const m = mesh(extX(s, .8, .05), M.paint()); P("12", wrap(m), [L/2,2.0,-6], [8,0,0]); }
    [3.2,6.2].forEach(y=>P("16", bolt(V(-1,0,0), .4, 2.0, zinc, .65), [L/2+.8,y,-6], [12,0,0]));
    /* junta do cabeçote */
    { const s = rrect(L-.4, Wd-.4, 1.5); CX.forEach(cx=>s.holes.push(circle(cx,0,4.9)));
      [-23.2,-11.6,0,11.6,23.2].forEach(x=>[-7.5,7.5].forEach(z=>s.holes.push(circle(x,-z,.8))));
      CX.forEach(cx=>[[5.8,7],[-5.8,-7.8]].forEach(([dx,z])=>{ if(Math.abs(cx+dx)<24.5) s.holes.push(rrect(1.8,1.0,.3,cx+dx,z)); }));
      P("17", mesh(extY(s, .15), M.color(0x8d9397,.75,.35)), [0,-.15,0], [0,-14,0]); }
    /* junta da tampa e tampa */
    { const s = rrect(49, 19.6, 2.2); s.holes.push(rrect(46.6, 17.2, 1.6)); [-20,-10,0,10,20].forEach(x=>s.holes.push(circle(x,4.5,.45))); [-15,-5,5,15].forEach(x=>s.holes.push(circle(x,-4.5,.45)));
      P("15", mesh(extY(s, .15), M.rubber()), [0,H+.6,0], [0,25,0]); }
    { const o = new THREE.Group(), al = M.color(0x8e969a,.5,.45);
      o.add(mesh(extY(rrect(48, 18.6, 2.4), 6.2, .4), al));
      [-14,0,14].forEach(x=>o.add(box(.6, 1.0, 18.8, al, x, 3.5, 0)));
      [-20,-10,0,10,20].forEach(x=>o.add(cylY(1.1, 7.0, al, x, 3.5, -4.5)));
      [-15,-5,5,15].forEach(x=>o.add(cylY(1.1, 7.0, al, x, 3.5, 4.5)));
      o.add(cylY(2.4, 1.6, al, -19, 7, 0)); o.add(cylY(2.6, 1.0, M.black(), -19, 8.2, 0));
      o.add(box(5, 1.6, 4, al, 14, 6.8, 0));
      P("19", o, [0,H+.75,0], [0,32,0]); }
    [-20,-10,0,10,20].forEach(x=>P("13", bolt(V(0,-1,0), .4, 9.5, zinc, .65), [x,H+7.8,-4.5], [0,44,0]));
    [-15,-5,5,15].forEach(x=>P("13", bolt(V(0,-1,0), .4, 9.5, zinc, .65), [x,H+7.8,4.5], [0,44,0]));
  }});
