/* chicotes elétricos */
REG({ id:"049d5dbc-943b-49c6-9178-9ebfdba7ba35",
  onde:"Corre o trator inteiro: chicote do capô e de iluminação na frente, chicote do motor no lado direito do motor, chicote traseiro do capô sob o painel e os chicotes dos para-lamas LD e LE até as lanternas traseiras.",
  cam:[-.8,.9,1.1],
  fonte:"Disposição do chicote elétrico principal: Manual de Serviço Linha 6000, p. 358. Faróis e lanternas: p. 357. Cabo de aterramento da bateria: p. 370. O manual não traz a montagem dos suportes; ordem pelo desenho do catálogo.",
  steps:[
    {t:"Desligar a bateria", d:"Antes de trabalhar em qualquer parte do sistema elétrico, desconecte o cabo de aterramento da bateria e só reconecte no fim do trabalho (p. 370).", refs:["16","24"]},
    {t:"Suportes da frente", d:"Suporte angular do chicote (2) com parafuso M10x30 (3), arruela de vedação (1) e arruela (9); suporte da cablagem do motor (6) com parafuso M8x20 (5).", refs:["2","3","1","9","6","5"]},
    {t:"Chicote do capô e iluminação", d:"Chicote do capô frontal (24) com a caixa de fusíveis e chicote de iluminação (4) até os dois faróis no suporte da grade dianteira.", refs:["24","4"]},
    {t:"Chicote do motor", d:"Chicote do motor (16) pelo lado direito do motor até alternador, motor de arranque, sensores e válvula EGR; suporte do roteamento do injetor (11) com porca M6 (10). Cabo do aquecedor de entrada (7).", refs:["16","11","10","7"]},
    {t:"Chicote traseiro do capô", d:"Chicote traseiro (14) sob o painel: painel de instrumentos, interruptor combinado, caixa de fusíveis. Suporte do capô e para-lamas (20) com parafuso M10x20 (23).", refs:["14","20","23"]},
    {t:"Chicotes dos para-lamas", d:"Chicotes dos para-lamas LD (15) e LE (17) até as lanternas, setas e luz de trabalho; suporte do interconector (18) com parafuso M10x16 (19).", refs:["15","17","18","19"]},
    {t:"Fixações", d:"Prenda os chicotes com os suportes Z (8), anti-rotativos (12), anti-rotação de dois flanges (21), suportes angulares (22) e a abraçadeira (13). Não deixe o chicote encostar em peças quentes ou móveis.", refs:["8","12","21","22","13"]}],
  build(P){
    const T = THREE, zn = M.zinc(), pt = M.paint(), bk = M.color(0x1b1d1f, 0, .85), con = M.color(0x3b3f43, 0, .6);
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    /* chicote: tronco + ramais, conector em cada ponta de ramal */
    const harness = (trunk, r, branches, extra) => { const o = new T.Group();
      o.add(tube(trunk, r, bk, trunk.length*10));
      const plug = (p, q, big) => { const d = V(...p).sub(V(...q)).normalize(); const b = box(big?3.2:2.2, big?2.4:1.6, big?2.4:1.6, con);
        b.quaternion.setFromUnitVectors(V(1,0,0), d); b.position.set(...p); o.add(b); };
      plug(trunk[0], trunk[1], true); plug(trunk[trunk.length-1], trunk[trunk.length-2], true);
      branches.forEach(br=>{ o.add(tube(br, r*.55, bk, br.length*8)); plug(br[br.length-1], br[br.length-2]); });
      (extra||[]).forEach(e=>o.add(e)); return o; };
    /* 24 chicote do capô frontal, com caixa de fusíveis */
    { const o = harness([[-58,96,-18],[-70,100,-20],[-90,102,-12],[-110,100,-4],[-130,98,0],[-148,96,2]], .9,
        [[[-90,102,-12],[-92,96,-28],[-94,90,-30]], [[-110,100,-4],[-112,92,14],[-114,86,20]], [[-130,98,0],[-134,90,-16],[-138,84,-20]], [[-70,100,-20],[-72,108,-28],[-74,112,-30]]],
        [box(9, 12, 6, con, -82, 96, -27), box(8, 1.2, 5, M.color(0x2a5ad0,0,.5), -82, 102.5, -27)]);
      const [g,c] = C(o); P("24", g, c, [0,22,0]); }
    /* 4 chicote de iluminação (faróis) */
    { const o = harness([[-148,96,2],[-158,94,0],[-166,92,0]], .7,
        [[[-158,94,0],[-164,92,-18],[-170,90,-30]], [[-158,94,0],[-164,92,18],[-170,90,30]], [[-166,92,0],[-172,86,0],[-174,80,4]]]);
      const [g,c] = C(o); P("4", g, c, [-20,14,0]); }
    /* 16 chicote do motor */
    { const o = harness([[-58,86,-24],[-72,82,-28],[-90,72,-30],[-110,66,-28],[-130,60,-26],[-142,56,-24]], .8,
        [[[-72,82,-28],[-70,62,-32],[-66,42,-32]], [[-90,72,-30],[-92,62,-20],[-94,56,-14]], [[-110,66,-28],[-112,78,-18],[-114,84,-10]], [[-130,60,-26],[-134,50,-32],[-140,46,-34]], [[-110,66,-28],[-108,54,-22],[-106,48,-18]]]);
      const [g,c] = C(o); P("16", g, c, [0,-6,-22]); }
    /* 7 cabo do aquecedor de entrada */
    { const o = G(tube([[-112,84,-8],[-108,88,-12],[-102,88,-18],[-98,84,-20]], .45, M.red()));
      [[-112,84,-8],[-98,84,-20]].forEach(p=>{ const t = annY(.9, .4, .15, zn, p[0], p[1]-.6, p[2]); o.add(t); });
      const [g,c] = C(o); P("7", g, c, [0,20,10]); }
    /* 14 chicote traseiro do capô (painel) */
    { const o = harness([[-58,96,-18],[-46,104,-12],[-34,120,-6],[-22,128,0],[-10,118,4],[-4,100,0]], .9,
        [[[-22,128,0],[-24,138,-6],[-26,142,-10]], [[-22,128,0],[-20,140,8],[-18,144,10]], [[-34,120,-6],[-30,132,-18],[-28,134,-24]], [[-10,118,4],[-6,108,22],[-4,100,30]], [[-10,118,4],[-6,108,-22],[-4,100,-30]], [[-46,104,-12],[-44,92,4],[-42,86,10]]],
        [box(10, 7, 5, con, -32, 126, 10)]);
      const [g,c] = C(o); P("14", g, c, [10,26,0]); }
    /* 15 e 17 chicotes dos para-lamas */
    [["15",-1],["17",1]].forEach(([r,s])=>{
      const o = /* corre no vão entre o pneu (raio 74) e a casca do para-lama (raio 79), raio ~76,5 em volta do eixo traseiro */
      harness([[-4,100,s*30],[15,88,s*44],[25,82,s*50],[34.4,93.2,s*58],[49,107,s*62],[66.8,115.9,s*62],[93,120.5,s*62],[131.3,110.3,s*62],[155.7,87.9,s*62]], .7,
        [[[49,107,s*62],[48,108,s*68],[47,109,s*72]], [[155.7,87.9,s*62],[158,89,s*66],[159,90,s*70]], [[131.3,110.3,s*62],[150,104,s*68],[159,97,s*74]], [[25,82,s*50],[26,77,s*51],[27,73,s*51]]]);
      const [g,c] = C(o); P(r, g, c, [16,8,s*18]); });
    /* suportes maiores */
    { const sh = poly([[0,0],[10,0],[10,1.5],[1.5,1.5],[1.5,9],[0,9]]); const o = G(mesh(extZ(sh, 4), pt)); [[6,.75],[.75,5]].forEach(([a,b])=>o.add(cylY(.55,.1,M.dark(),a,b,2)));
      const [g,c] = C(o); P("2", g, [-66,104,-31], [0,30,-8]); }
    { const s = rrect(22, 3, .5); s.holes.push(circle(-9,0,.45)); s.holes.push(circle(9,0,.45)); const o = G(mesh(extY(s, .35), zn), box(.35, 5, 3, zn, 11, 2.5, 0));
      const [g,c] = C(o); P("6", g, [-82,89,-25], [0,-10,-14]); }
    { const s = poly([[0,0],[6,0],[6,1.2],[1.2,1.2],[1.2,5],[0,5]]); const o = G(mesh(extZ(s, 2.4), zn));
      const [g,c] = C(o); P("11", g, [-100,58,-26], [0,-10,-18]); }
    { const s = poly([[0,0],[4,0],[4,3],[8,3],[8,4],[3,4],[3,1],[0,1]]); const o = G(mesh(extZ(s, 3), zn));
      const [g,c] = C(o); P("18", g, [6,94,40], [6,-10,14]); }
    { const s = rrect(14, 4, .6); s.holes.push(rrect(6, .8, .4, -1, 0)); s.holes.push(circle(5,0,.5)); s.holes.push(circle(-6,0,.5)); const o = G(mesh(extY(s, .35), zn), box(.35, 4, 3, zn, 7, 2, 0));
      const [g,c] = C(o); P("20", g, [-6,96,-14], [8,-10,-10]); }
    /* parafusos, porca e arruelas */
    P("1", annY(1.2, .52, .2, M.rubber()), [-64.5,105.6,-29.8], [0,36,-8]);
    P("9", washer(V(0,1,0), 1.05, .52, .2, zn), [-64.5,105.9,-29.8], [0,39,-8]);
    P("3", bolt(V(0,-1,0), .5, 3, zn, .85), [-64.5,106.0,-29.8], [0,42,-8]);
    P("5", bolt(V(0,-1,0), .4, 2, zn, .75), [-91,89.4,-25], [0,-4,-14]);
    P("10", nut(V(1,0,0), .3, .5, zn), [-102.2,58,-24], [-4,-10,-18]);
    P("19", bolt(V(0,-1,0), .5, 1.6, zn, .85), [8,99.4,41.5], [6,-4,14]);
    P("9", washer(V(0,1,0), 1.05, .52, .2, zn), [8,99.3,41.5], [6,-6,14]);
    P("23", bolt(V(0,-1,0), .5, 2, zn, .85), [-1,96.6,-14], [8,-4,-10]);
    P("9", washer(V(0,1,0), 1.05, .52, .2, zn), [-1,96.5,-14], [8,-6,-10]);
    P("9", washer(V(0,1,0), 1.05, .52, .2, zn), [-12,96.5,-14], [8,-6,-10]);
    /* presilhas pequenas ao longo dos chicotes */
    const clipZ = () => { const s = poly([[0,0],[2.4,0],[2.4,.3],[.3,.3],[.3,1.6],[-1.6,1.6],[-1.6,1.3],[0,1.3]]); return G(mesh(extZ(s, 1.2), zn)); };
    const clipA = () => G(annZ(.9, .55, .8, M.plastic()), box(1.6, .3, .8, M.plastic(), 0, -1.0, .4));
    const clip2 = () => G(torus(.85, .15, M.plastic(), "x"), box(.3, 1.2, 3.4, M.plastic(), 0, -1.1, 0));
    const clipL = () => { const s = poly([[0,0],[2,0],[2,.3],[.3,.3],[.3,1.05],[0,1.05]]); return G(mesh(extZ(s, .7), zn)); };
    [[-76,101,-21],[-120,99,-2],[-140,97,1]].forEach(p=>P("8", clipZ(), p, [0,30,0]));
    [[-80,76,-29],[-100,69,-29],[-120,63,-27],[-136,58,-25],[-66,84,-26]].forEach(p=>P("12", clipA(), p, [0,-14,-26]));
    [[-40,112,-9],[-28,125,-3],[-14,122,2],[0,97.5,-33],[15,88,-44],[34.4,93.2,-58],[58,111.5,-62],[0,97.5,33],[15,88,44],[34.4,93.2,58],[58,111.5,62]].forEach((p,i)=>P("21", clip2(), p, [12, 18, i<3 ? 0 : (p[2]>0 ? 20 : -20)]));
    [[-100,101,-8],[-150,95,2],[-160,93,0],[-60,92,-20],[-50,101,-14],[-8,110,2],[-6,104,-24],[-6,104,24],[70,116.6,-62],[70,116.6,62],[-125,62,-27]].forEach(p=>P("22", clipL(), p, [0, 16, p[2]>20 ? 12 : (p[2]<-20 ? -12 : 0)]));
    P("13", G(torus(1.1, .18, zn, "x"), box(.3, .8, .9, zn, 0, 1.2, 0)), [-104,86,-19], [0,24,12]);
  }});
