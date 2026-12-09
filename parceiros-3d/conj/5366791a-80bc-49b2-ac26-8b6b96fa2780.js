/* Tubulação da direção hidráulica — 6075 P1 (6075G63) */
REG({ id:"5366791a-80bc-49b2-ac26-8b6b96fa2780", modelo:"P1",
  onde:"Da unidade de direção (orbitrol), embaixo do painel, até o cilindro de direção no eixo dianteiro: tubos esquerdo e direito pela lateral do motor, mangueiras até o cilindro, mangueira de pressão vinda da bomba e linha de retorno para a carcaça traseira.",
  cam:[.4,.7,1.3],
  fonte:"Desenho 6075G63 do catálogo P1. O cilindro de direção e a bomba não são deste conjunto (aparecem só como pontos de ligação). Funcionamento: direção hidrostática com bomba, unidade de direção, cilindro e filtro de retorno, Manual de Serviço Linha 6000, p. 392-399; sem procedimento nem torques para estas linhas. Passos na ordem do desenho. As peças vêm sem o número da bolinha; ligadas ao desenho: unidade de direção (19), guarda do cilindro (21), mangueiras do cilindro (2), conector M20 (15) e arruela Dowty M20 (27). O traçado dos tubos é aproximado.",
  numDesenho:{"A19":"19","A22":"21","A5":"2","A25":"15","A27":"27"},
  steps:[
    {t:"Unidade de direção", d:"Unidade de direção hidráulica (A19) na coluna, com as portas P, T, L e R para baixo.", refs:["A19"]},
    {t:"Conexões nas portas", d:"Conectores macho M18x1,5 (A18, A20) com anéis O 15,3x2,2 (A8) nas portas L e R; nípel de união ajustável (A9) com anel O (A1) na P; adaptador M14 (A11) com selo colado (A24) na T.", refs:["A18","A20","A8","A9","A1","A11","A24"]},
    {t:"Tubos de direção", d:"Tubos esquerdo (A6) e direito (A7) até a frente, presos nos suportes do tubo de força (A15, A10), na abraçadeira (A12) e na chapa do grampo (A26).", refs:["A6","A7","A15","A10","A12","A26"]},
    {t:"Mangueiras do cilindro", d:"Mangueiras do cilindro esquerdo e direito (A5) com parafusos banjo M14 (A2, A13) e anéis O (A3, A4) nas portas do cilindro. Guarda do cilindro (A22) por cima.", refs:["A5","A2","A13","A3","A4","A22"]},
    {t:"Pressão", d:"Mangueira da porta de força (A21) da bomba até a porta P, com o anel O (A17) na ponta da bomba.", refs:["A21","A17"]},
    {t:"Retorno", d:"Mangueira com banjo (A14) da porta T até a linha de retorno (A16), presa no suporte (A23); na carcaça traseira, conector M20xM20 (A25) com arruela Dowty M20 (A27) e anel O (A28).", refs:["A14","A16","A23","A25","A27","A28"]}],
  build(P){
    const st = M.steel(), zinc = M.zinc(), rub = M.rubber(), hose = M.hose(), br = M.brass();
    const H = [0, 40, 0], CYL = [-140, -30, 0];
    const port = { P:[H[0]-1.8, H[1]-4.6, H[2]-1.8], T:[H[0]+1.8, H[1]-4.6, H[2]-1.8], L:[H[0]-1.8, H[1]-4.6, H[2]+1.8], R:[H[0]+1.8, H[1]-4.6, H[2]+1.8] };
    const fitY = (r, l) => { const o = new THREE.Group(); o.add(hexY(r*1.5, l*.4, br)); o.add(cylY(r, l*.6, br, 0, -l*.5, 0)); return o; };
    const ringY = r => torus(r, r*.13, rub);
    /* A19 unidade de direção */
    { const o = new THREE.Group(), m = M.color(0x2f3336,.35,.55);
      o.add(rbox(9, 9, 9, 1.2, m)); o.add(cylY(3.6, 2.6, m, 0, 5.6, 0)); o.add(cylY(1.2, 6, st, 0, 9, 0));
      o.add(rbox(10, 1.4, 10, .5, M.color(0x3c4144,.4,.5))); o.children[3].position.y = -4.4;
      const lab = decal(6, 2, (x,w,h)=>{ x.fillStyle = "#ddd"; x.font = "bold "+Math.round(h*.6)+"px sans-serif"; x.fillText("T   L", 6, h*.4); x.fillText("P   R", 6, h*.92); }, {fallback:0x2f3336}); lab.position.set(0, 0, 4.52); o.add(lab);
      [[3.4,3.4],[-3.4,3.4],[3.4,-3.4],[-3.4,-3.4]].forEach(([a,b])=>o.add(cylY(.5, .6, zinc, a, 5.1, b)));
      P("A19", o, H, [0, 18, 0]); }
    /* conexões nas portas */
    P("A18", fitY(.9, 2.4), [port.L[0], port.L[1]-1, port.L[2]], [-3, -6, 4]);
    P("A20", fitY(.9, 2.4), [port.R[0], port.R[1]-1, port.R[2]], [3, -6, 4]);
    [port.L, port.R].forEach((p,i)=>P("A8", ringY(.78), [p[0], p[1]+.1, p[2]], [i? 3 : -3, -2.5, 4]));
    P("A9", fitY(1.0, 2.8), [port.P[0], port.P[1]-1.2, port.P[2]], [-3, -6, -4]);
    P("A1", ringY(.7), [port.P[0], port.P[1]+.1, port.P[2]], [-3, -2.5, -4]);
    P("A11", fitY(.75, 2.2), [port.T[0], port.T[1]-1, port.T[2]], [3, -6, -4]);
    P("A24", (()=>{ const o = new THREE.Group(); o.add(annY(1.0, .72, .2, st, 0, -.1, 0)); o.add(annY(.85, .72, .22, rub, 0, -.11, 0)); return o; })(), [port.T[0], port.T[1]+.1, port.T[2]], [3, -2.5, -4]);
    /* A6 / A7 tubos de direção */
    const tubeEnd = s => [-126, -20, s*14];
    [[1,"A6", port.L],[-1,"A7", port.R]].forEach(([s,ref,p])=>{ const o = new THREE.Group(); const e = tubeEnd(s);
      o.add(tube([[p[0], p[1]-2.6, p[2]],[p[0]-1, 28, p[2]+s*3],[-12, 14, s*10],[-50, 4, s*13],[-100, -8, s*14],[e[0]+1, e[1], e[2]]], .45, st, 140));
      const n = hexX(1.1, 1.3, zinc); n.position.set(e[0]+.6, e[1], e[2]); o.add(n);
      P(ref, o, [0,0,0], [0, 0, s*10]); });
    /* suportes, abraçadeira, chapa */
    [[1,"A15"],[-1,"A10"]].forEach(([s,ref])=>{ const o = new THREE.Group(); o.add(box(8, .4, 3, st, 0, 0, 0)); o.add(box(.4, 4, 3, st, -4, 2, 0)); o.add(cylY(.5, 1, zinc, 2, .5, 0));
      P(ref, o, [-100, -8.9, s*14], [0, -6, s*6]); });
    { const o = new THREE.Group(); o.add(mesh(new THREE.TorusGeometry(1.4, .25, 8, 24, Math.PI*1.4).rotateY(Math.PI/2), M.color(0x2b2e31,0,.7)));
      P("A12", o, [-50, 4, 0], [0, 8, 0]); }
    { const s = new THREE.Shape(); s.moveTo(-3, 0); s.lineTo(3, 0); s.lineTo(3, 1.2); s.lineTo(1.5, 1.2); s.lineTo(1.5, 3); s.lineTo(-1.5, 3); s.lineTo(-1.5, 1.2); s.lineTo(-3, 1.2); s.closePath();
      P("A26", wrap(mesh(extZ(s, 2, .1), st)), [-50, 1, -1], [0, -8, 0]); }
    /* A5 mangueiras do cilindro, banjos e anéis */
    [1,-1].forEach(s=>{ const e = tubeEnd(s), cp = [CYL[0]+s*0, CYL[1]+4, s*11];
      const o = new THREE.Group(); o.add(tube([[e[0]-.4, e[1], e[2]],[e[0]-6, e[1]-1, e[2]+s*2],[e[0]-14, e[1]-4, e[2]],[cp[0]+1, cp[1]+2.2, cp[2]]], .9, hose, 60));
      o.add(annZ(1.3, .6, 1.4, br, cp[0], cp[1], cp[2]-.7)); o.children[1].rotation.set(0,0,0);
      P("A5", o, [0,0,0], [0, 6, s*8]);
      P(s>0 ? "A2" : "A13", bolt(V(0,-1,0), .7, 3, zinc, 1.1), [cp[0], cp[1]+1.4, cp[2]], [0, 12, s*8]);
      P(s>0 ? "A3" : "A4", ringY(.9), [cp[0], cp[1]-.8, cp[2]], [0, 3, s*8]); });
    /* A22 guarda do cilindro */
    { const s = new THREE.Shape(); s.moveTo(-6, 0); s.lineTo(-4.5, 3); s.lineTo(4.5, 3); s.lineTo(6, 0); s.lineTo(5.6, -.2); s.lineTo(4.2, 2.6); s.lineTo(-4.2, 2.6); s.lineTo(-5.6, -.2); s.closePath();
      const g = mesh(extZ(s, 44, .1), M.sheet()); g.position.z = -22; P("A22", wrap(g), [CYL[0], CYL[1]+5, 0], [0, 12, 0]); }
    /* A21 mangueira de pressão (bomba -> P) + A17 anel na ponta */
    const PUMP = [-88, 6, -22];
    { const o = new THREE.Group(); o.add(tube([[port.P[0], port.P[1]-3.6, port.P[2]],[-4, 22, -8],[-30, 14, -18],[-70, 8, -24],[PUMP[0]+2, PUMP[1], PUMP[2]]], 1.0, hose, 100));
      const el = new THREE.Group(); el.add(cylX(1.1, 3, st)); el.add(cylY(1.1, 2.6, st, -1.4, -1.3, 0)); el.position.set(PUMP[0]+1, PUMP[1], PUMP[2]); o.add(el);
      P("A21", o, [0,0,0], [0, -8, -8]); }
    P("A17", torus(1.2, .17, rub, "y"), [PUMP[0]-.4, PUMP[1]-2.8, PUMP[2]], [0, -6, -8]);
    /* A14 mangueira com banjo (porta T -> linha de retorno) */
    const RJ = [-6, 4, -26];
    { const o = new THREE.Group(); o.add(tube([[port.T[0], port.T[1]-3.4, port.T[2]],[4, 24, -10],[2, 10, -22],[RJ[0]+1.4, RJ[1], RJ[2]]], .85, hose, 70));
      o.add(annX(1.3, .6, 1.4, br, RJ[0]-.7, RJ[1], RJ[2])); P("A14", o, [0,0,0], [6, 6, -8]); }
    /* A16 linha de retorno até a carcaça traseira, com olhal */
    const RE = [70, 8, -24];
    { const o = new THREE.Group(); o.add(tube([[RJ[0], RJ[1], RJ[2]],[10, 0, -27],[40, 2, -27],[RE[0]-2, RE[1], RE[2]]], .5, st, 100));
      o.add(annZ(1.4, .7, 1.4, st, RE[0], RE[1], RE[2]-.7)); P("A16", o, [0,0,0], [0, -8, -10]); }
    { const o = new THREE.Group(); o.add(box(.4, 6, 4, st, 0, -2, 0)); o.add(box(5, .4, 4, st, 2.3, 1, 0)); o.add(cylY(.45, 1, zinc, 3.6, 1.2, 0));
      P("A23", o, [24, 1, -27], [0, -8, -6]); }
    /* conector M20xM20 + Dowty + anel O na carcaça traseira */
    { const o = new THREE.Group(); o.add(hexZ(1.7, 1.6, zinc)); o.add(cylZ(1.0, 1.6, zinc, 0, 0, 1.6)); o.add(cylZ(1.0, 1.4, zinc, 0, 0, -1.5));
      P("A25", o, [RE[0], RE[1], RE[2]-2.6], [0, 0, -10]); }
    P("A27", (()=>{ const o = new THREE.Group(); o.add(annZ(1.6, 1.02, .2, st, 0, 0, -.1)); o.add(annZ(1.25, 1.02, .22, rub, 0, 0, -.11)); return o; })(), [RE[0], RE[1], RE[2]-1.4], [0, 0, -6]);
    P("A28", torus(1.0, .13, rub, "z"), [RE[0], RE[1], RE[2]-4.6], [0, 0, -14]);
  }});
