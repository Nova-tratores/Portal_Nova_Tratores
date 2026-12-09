/* Conjunto Eixo Dianteiro e Suporte — 6075 P1 (6075G16) */
REG({ id:"87760c34-6d4c-427b-8a64-674d45932672", modelo:"P1",
  onde:"Na frente do trator, embaixo do motor: o suporte do eixo dianteiro (berço) é parafusado no motor e segura o eixo 4WD pelos blocos de apoio e pelo pino de articulação central, em volta do qual o eixo oscila.",
  cam:[-.9,.6,1.2],
  fonte:"Desenho 6075G16 do catálogo P1. O gancho de reboque dianteiro (16 a 21) está na lista mas não aparece no desenho: foi modelado na frente do suporte com forma estimada. O eixo tracionado (15) é mostrado simplificado (viga, mangas, cubos, redutores e cilindro de direção); o detalhe de cada parte está nas outras figuras. Manual de Serviço Linha 6000: blocos de apoio dianteiro e traseiro com bucha e vedação, p. 427; remoção dos blocos de apoio, calços e espaçadores, p. 437; motor separado do suporte do eixo dianteiro, p. 131. Torques destes parafusos não aparecem no texto do manual. Medidas estimadas pela ficha técnica (bitola dianteira 1656 a 1742 mm, pneus 12.4x24).",
  alias:{"16":["17","18","19"]},
  steps:[
    {t:"Suporte no motor", d:"Calços do suporte 0,5 (13) e 0,2 (14) conforme a folga; suporte do eixo dianteiro 4x4 (1) no motor com as arruelas temperadas M10 (12).", refs:["13","14","1","12"]},
    {t:"Cobertura", d:"Cobertura do suporte dianteiro (9) com os parafusos M8x20 (10) e M6x40 (11).", refs:["9","10","11"]},
    {t:"Eixo e blocos", d:"Eixo dianteiro tracionado (15) entre os blocos de apoio dianteiro (2) e traseiro (3), já com buchas e vedações (p. 427).", refs:["15","2","3"]},
    {t:"Fixação dos blocos", d:"Parafusos do bloco de apoio (4) com arruelas de pressão M20 (5) no suporte.", refs:["4","5"]},
    {t:"Pino central", d:"Pino de articulação (7) pelos blocos e pelo eixo, com os calços (8) para tirar a folga axial (p. 437); trave a aba com os parafusos M8 (6).", refs:["7","8","6"]},
    {t:"Gancho de reboque", d:"Kit gancho (16): gancho (17) na frente do suporte com parafusos M16x50 classe 10.9 (20) e arruelas de pressão (21); pino de reboque (18) travado pelo pino elástico (19).", refs:["16","17","20","21","18","19"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 40), 90, 0, 0)); };
    const PY = 9, YB = 15, FX = -64, RX = 30, SZ = 24;   /* pino central em y = PY; base do suporte em y = YB */
    /* 1 suporte do eixo dianteiro (berço) */
    { const o = new THREE.Group(), m = M.color(0x232628,.4,.5), d = M.dark();
      [1,-1].forEach(s=>{ const r = rbox(RX-FX, 26, 6, 1.5, m); r.position.set((FX+RX)/2, YB+13, s*SZ); o.add(r);
        const top = rbox(RX-FX-6, 3, 10, 1, m); top.position.set((FX+RX)/2+3, YB+26, s*(SZ-2)); o.add(top);
        [[-50,6],[-38,6],[-26,16],[-6,8],[14,16],[20,6]].forEach(([x,y])=>o.add(cylZ(1.1, .3, d, x, YB+y, s*(SZ+3.05))));
        const ear = rbox(8, 10, 9, 1.5, m); ear.position.set(RX-4, YB+5, s*(SZ-4)); o.add(ear); });
      const fw = rbox(6, 26, SZ*2, 1.5, m); fw.position.set(FX+3, YB+13, 0); o.add(fw);
      const fl = rbox(70, 3, SZ*2-4, 1, m); fl.position.set(-22, YB+1.5, 0); o.add(fl);
      const xm = rbox(8, 18, SZ*2, 1.5, m); xm.position.set(-4, YB+9, 0); o.add(xm);
      const rw = rbox(6, 14, SZ*2, 1.5, m); rw.position.set(RX-3, YB+19, 0); o.add(rw);
      [-20,22].forEach(x=>{ const pad = rbox(12, 3, 22, 1, m); pad.position.set(x, YB-1, 0); o.add(pad); });
      P("1", o, [0,0,0], [0,40,0], true); }
    /* 12 arruelas M10 (6) em cima, nos furos de fixação ao motor */
    [[-44,1],[-14,1],[16,1],[-44,-1],[-14,-1],[16,-1]].forEach(([x,s])=>P("12", annY(1.2, .55, .3, st()), [x,YB+27.5,s*(SZ-2)], [x,YB+64,s*(SZ-2)], true));
    /* 13 e 14 calços do suporte (na face de trás, contra o motor) */
    [1,-1].forEach(s=>{ const sh = new THREE.Shape(); sh.moveTo(-3,-4); sh.lineTo(3,-4); sh.lineTo(3,1); sh.absarc(0,1,3,0,Math.PI,false); sh.lineTo(-3,-4); sh.holes.push(circle(0,1,1.1));
      P("13", wrap(rot(mesh(extZ(sh, .05), st()), 0, 90, 0)), [RX+.05,YB+20,s*(SZ+1)], [RX+16,YB+48,s*(SZ+1)], true);
      P("14", wrap(rot(mesh(extZ(sh, .02), st()), 0, 90, 0)), [RX+.12,YB+20,s*(SZ+1)], [RX+22,YB+48,s*(SZ+1)], true); });
    /* 9 cobertura da frente, 10 parafusos M8x20, 11 parafusos M6x40 */
    { const sh = rrect(40, 20, 2); [-6,0,6].forEach(y=>sh.holes.push(rrect(30, 2.2, 1, 0, y)));
      const c = mesh(extX(sh, .3), M.dark()); P("9", wrap(c), [FX-.4,YB+13,0], [FX-30,YB+13,0], true); }
    [[1],[-1]].forEach(([s])=>P("10", bolt(V(1,0,0), .4, 2, zinc, .65), [FX-.4,YB+13,s*18.5], [FX-40,YB+13,s*18.5], true));
    [[-8.5,15],[-8.5,0],[-8.5,-15],[8.5,15],[8.5,0],[8.5,-15]].forEach(([y,z])=>P("11", bolt(V(1,0,0), .3, 4, zinc, .5), [FX-.4,YB+13+y,z], [FX-46,YB+13+y,z], true));
    /* blocos de apoio dianteiro (2) e traseiro (3) */
    const block = d => { const o = new THREE.Group(), m = M.cast();
      const body = rbox(8, 7, 13, 2, m); body.position.set(0, -3.5, 0); o.add(body);
      [1,-1].forEach(s=>{ const t = rbox(8, 3, 6, 1, m); t.position.set(0, -1.5, s*9); o.add(t); });
      const ring = annX(5.4, 3.6, 8, m); ring.position.set(-4, PY-YB, 0); o.add(ring);
      o.add(annX(3.6, 2.6, 8.2, M.bronze(), -4.1, PY-YB, 0));
      o.add(annX(3.9, 2.6, .8, M.rubber(), d>0 ? 4 : -4.8, PY-YB, 0));
      return o; };
    P("2", block(-1), [-20,YB,0], [-30,YB-30,0], true);
    P("3", block(1), [22,YB,0], [34,YB-30,0], true);
    /* 4 parafusos do bloco (vindos de baixo) e 5 arruelas de pressão M20 */
    [-20,22].forEach(x=>[1,-1].forEach(s=>{
      P("4", bolt(V(0,1,0), 1, 9, zinc, 1.6), [x,YB-3.4,s*9], [x,YB-58,s*9], true);
      P("5", torus(1.35, .3, st(), "y"), [x,YB-3.2,s*9], [x,YB-46,s*9], true); }));
    /* 7 pino de articulação central com aba, 6 parafusos M8, 8 calços (6) */
    { const o = new THREE.Group(), m = st();
      o.add(cylX(2.55, 62, m, 31, 0, 0)); o.add(cylX(2.2, 1, m, 62.3, 0, 0));
      const tab = rrect(6, 10, 1.2, 0, -2); tab.holes.push(circle(2,-4.5,.45)); tab.holes.push(circle(-2,-4.5,.45)); tab.holes.push(circle(0,0,2.5));
      const t = mesh(extX(tab, .6, .05), m); t.position.x = -.6; o.add(t);
      P("7", o, [-25.2,PY,0], [-90,PY,0], true); }
    [-2, 2].forEach(z=>P("6", bolt(V(1,0,0), .4, 2, zinc, .65), [-26.2,PY-6.5,z], [-100,PY-6.5,z], true));
    for(let k=0;k<6;k++) P("8", annX(4.2, 2.6, .12, st()), [-24.4+k*.13,PY,0], [-78+k*1.5,PY,0], true);
    /* 15 eixo dianteiro tracionado (simplificado) */
    { const o = new THREE.Group(), m = M.color(0x232628,.4,.5), cast = M.cast(), dk = M.dark();
      const ctr = rbox(30, 26, 28, 7, m); o.add(ctr);
      o.add(cylX(5.6, 31, m, 0, PY, 0));
      [1,-1].forEach(s=>{
        const arm = rbox(13, 14, 34, 4, m); arm.position.z = s*31; o.add(arm);
        /* manga */
        const kn = rbox(16, 22, 13, 4, m); kn.position.z = s*62; o.add(kn);
        [1,-1].forEach(u=>o.add(cylY(6, 3, m, 0, u*12, s*62)));
        /* cubo, flange da roda e redutor */
        o.add(latheZ([[0,0],[12.5,0],[12.5,4],[16.5,4],[16.5,6.4],[12.8,6.6],[12.8,15],[14,15.2],[14,16.4],[12,17],[7,19],[0,19.6]].map(([r,z])=>[r, s*(z+68)]), cast));
        for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; o.add(cylZ(.9, 5, st(), Math.cos(a)*14.9, Math.sin(a)*14.9, s*(74.6))); }
        /* braço de direção */
        o.add(tube([[5,4,s*58],[12,5,s*55],[17,6,s*52]], 2, m, 12));
        /* ponteira */
        o.add(tube([[17,6,s*52],[17,6,s*36]], 1.3, st(), 6)); o.add(sphere(2.4, st(), 17, 6, s*36)); });
      o.add(cylZ(4, 48, dk, 17, 6, 0)); o.add(cylZ(1.9, 72, M.color(0xdfe3e6,.9,.2), 17, 6, 0));
      o.add(rbox(10, 6, 8, 1.5, m).translateX(11).translateY(5));
      P("15", o, [0,0,0], [0,-40,0], true); }
    /* gancho de reboque dianteiro (17), pino (18), pino elástico (19), parafusos M16 (20), arruelas (21) */
    { const o = new THREE.Group(), m = M.color(0x232628,.4,.5);
      const pl = rbox(3, 16, 20, 1, m); pl.position.set(0, 0, 0); o.add(pl);
      [1,-1].forEach(u=>{ const j = rbox(12, 3, 12, 1.5, m); j.position.set(-7, u*4.5, 0); o.add(j); });
      o.add(annY(3.2, 1.7, .4, M.dark(), -9, 6, 0));
      P("17", o, [FX-1.6,YB+2,0], [FX-22,YB+2,0], true); }
    P("18", wrap(cylY(1.6, 14, st()), cylY(2.4, 1, st(), 0, 7.4, 0), cylY(.6, 1.5, st(), 0, 8.6, 0)), [FX-10.6,YB+2,0], [FX-40,YB+20,0], true);
    P("19", cylZ(.3, 4, M.dark()), [FX-10.6,YB-5.6,0], [FX-40,YB-12,0], true);
    [[5,6.5],[5,-6.5],[-5,6.5],[-5,-6.5]].forEach(([y,z])=>{
      P("20", bolt(V(1,0,0), .8, 5, zinc, 1.3), [FX-3.4,YB+2+y,z], [FX-34,YB+2+y,z*1.4], true);
      P("21", torus(1.1, .25, st(), "x"), [FX-3.2,YB+2+y,z], [FX-28,YB+2+y,z*1.4], true); });
  }});
