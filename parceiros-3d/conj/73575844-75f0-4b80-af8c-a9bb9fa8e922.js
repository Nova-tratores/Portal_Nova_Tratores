/* ROPS */
REG({ id:"73575844-75f0-4b80-af8c-a9bb9fa8e922",
  onde:"Atrás do assento do operador, uma coluna preta de cada lado, a 40 cm do centro: sobe por dentro, entre o pneu traseiro e o posto do operador, rente à parede interna do para-lama (como nas fotos). Embaixo, cada coluna assenta num suporte em L aparafusado na face de trás da trombeta do eixo. No meio da altura fica a articulação (pivô e pino) que deixa dobrar o arco de cima para trás; o arco de cima termina numa travessa logo abaixo da armação do toldo.",
  cam:[1.2,.5,1.1],
  fonte:"Forma e cor (preto fosco, tubo retangular) pelas fotos do 6075 com toldo. O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suportes na trombeta", d:"Suportes do ROPS esquerdo (4) e direito (5) na face de trás da trombeta do eixo, com parafusos M12 x 110 (13), quatro em cada.", refs:["4","5","13"]},
    {t:"Colunas", d:"Colunas esquerda (6) e direita (7) sobre os suportes. Parafusos M16 x 60 (10) e M16 x 55 (14) com arruelas grossas (12) nas bases.", refs:["6","7","10","14","12"]},
    {t:"Orelha da coluna", d:"Em cada coluna, um parafuso M16 x 55 (14) na orelha de trás, com arruela (12), arruela de mola (18) e porca M16 (11).", refs:["14","12","18","11"]},
    {t:"Placa de série e adesivo", d:"Placa com o número de série do ROPS (20) presa na coluna esquerda com dois rebites pop (2); adesivo do ROPS (16) na mesma coluna, acima da placa.", refs:["20","2","16"]},
    {t:"Arco superior", d:"Arco de cima (8) nas pontas das colunas: parafuso pivô 1/2\" (17) com passa-fios de borracha (3) e porca (15) em cada lado.", refs:["8","17","3","15"]},
    {t:"Travar em pé", d:"Pinos do ROPS (1) no segundo furo, travados pela cupilha de mola (19). Para dobrar, tire os pinos e gire o arco para trás no pivô.", refs:["1","19"]},
    {t:"Manípulos", d:"Manípulos (22) com porcas M8 (21) nas pontas do arco.", refs:["22","21"]}],
  build(P){
    const zinc = M.zinc(), blk = () => M.color(0x222427,.3,.62);
    /* ZC: distância de cada coluna ao centro (por dentro do pneu, que começa em z 50,5); XC: centro da coluna (a trombeta termina em x -2) */
    const ZC = 40, XC = 6, PW = 9, PD = 7;
    const posts = [[1,"6","4"],[-1,"7","5"]];
    posts.forEach(([sd,ref,bref])=>{ const z0 = sd*ZC;
      /* YB: altura da sapata da coluna (cm acima da origem). Atrás da trombeta, abaixo disso, ficam os suportes dos braços do levante */
      const YB = 21;
      /* coluna: sapata, tubo retangular de cantos arredondados, reforços, orelha e garfo do pivô */
      { const o = new THREE.Group(), m = blk();
        const bp = rrect(16, 18, 1.5, 8, 0); [[1.9,-6.5],[1.9,6.5],[13.5,-6.5],[13.5,6.5],[7,-6.5]].forEach(([x,y])=>bp.holes.push(circle(x,y,.85)));
        const bm = mesh(extY(bp, 2, .1), m); bm.position.y = YB; o.add(bm);
        const lo = rbox(PW+1, 112-YB-2, PD, 1.4, m); lo.position.set(XC, (112+YB+2)/2, 0); o.add(lo);
        const gus = poly([[XC-5.5,YB+2],[XC+9.5,YB+2],[XC+5,YB+20],[XC-3.5,YB+20]]);
        [-PD/2-.8, PD/2].forEach(dz=>{ const g = mesh(extZ(gus, .8, .05), m); g.position.z = dz; o.add(g); });
        /* orelha atrás */
        const lug = rrect(6, 6, 1, 0, 0); lug.holes.push(circle(0,0,.85)); const lm = mesh(extY(lug, 1.2), m); lm.position.set(XC+9, YB+28, 0); o.add(lm);
        o.add(box(4, 1.2, 3, m, XC+6, YB+28.6, 0));
        /* garfo do pivô no topo */
        const cl = poly([[-6,0],[6,0],[6,6],[3,10],[-6,10]]); cl.holes.push(circle(3,5,.65)); cl.holes.push(circle(-3,5,.65));
        [-PD/2-.8, PD/2].forEach(dz=>{ const c = mesh(extZ(cl, .8, .05), m); c.position.set(XC,107,dz); o.add(c); });
        P(ref, o, [0,0,z0], [0,0,sd*6]); }
      /* suporte em L: aba vertical encostada atrás da trombeta (x -1,5), estreita e do lado de fora (z ±42,5 a ±49,5)
         para livrar os suportes dos braços do levante e o tirante da TDP; aba de cima onde assenta a coluna */
      const ZF = z0 + sd*6;
      { const o = new THREE.Group(), m = M.dark();
        const tp = rrect(16, 18, .8, 8, 0); [[1.9,-6.5],[1.9,6.5],[13.5,-6.5],[13.5,6.5],[7,-6.5]].forEach(([x,y])=>tp.holes.push(circle(x,y,.85)));
        const t = mesh(extY(tp, 1.2), m); t.position.y = YB-1.2; o.add(t);
        const fl = rrect(7, YB-1, 1, 0, (YB+1)/2); [[-1.8,4],[1.8,4],[-1.8,14],[1.8,14]].forEach(([x,y])=>fl.holes.push(circle(x,y,.65)));
        const f = mesh(extX(fl, 1.2), m); f.position.set(-.6, 0, sd*6); o.add(f);
        const gs = poly([[.6,YB-1.2],[14,YB-1.2],[.6,7]]); [-3.1,2.3].forEach(dz=>{ const g = mesh(extZ(gs, .8), m); g.position.z = sd*6+dz; o.add(g); });
        P(bref, o, [0,0,z0], [0,-26,0]); }
      [[-1.8,4],[1.8,4],[-1.8,14],[1.8,14]].forEach(([zz,y])=>
        P("13", bolt(V(-1,0,0), .6, 11, zinc, .95), [.6, y, ZF - zz], [16,-26,0]));
      /* parafusos da base */
      [[1.9,-6.5],[1.9,6.5],[13.5,-6.5]].forEach(([x,z])=>{
        P("12", washer(V(0,1,0), 1.67, .84, .635, zinc), [x,YB+2.32,z0+z], [0,14,0]);
        P("10", bolt(V(0,-1,0), .8, 6, zinc, 1.2), [x,YB+2.65,z0+z], [0,24,0]); });
      [[13.5,6.5],[7,-6.5]].forEach(([x,z])=>{
        P("12", washer(V(0,1,0), 1.67, .84, .635, zinc), [x,YB+2.32,z0+z], [0,14,0]);
        P("14", bolt(V(0,-1,0), .8, 5.5, zinc, 1.2), [x,YB+2.65,z0+z], [0,24,0]); });
      /* orelha: 14 + 12 + 18 + 11 */
      P("12", washer(V(0,1,0), 1.67, .84, .635, zinc), [XC+9,YB+29.5,z0], [0,10,0]);
      P("14", bolt(V(0,-1,0), .8, 5.5, zinc, 1.2), [XC+9,YB+29.85,z0], [0,18,0]);
      P("18", torus(1.05,.17, M.dark(), "y"), [XC+9,YB+27.6,z0], [0,-6,0]);
      P("11", nut(V(0,1,0), .8, 1.3, zinc), [XC+9,YB+26.7,z0], [0,-10,0]);
      /* pivô 17 + 3 + 15 (lado externo) e pino 1 + 19 */
      P("17", bolt(V(0,0,-sd), .635, 8.9, zinc, 1.05), [XC+3,112,z0+sd*6.6], [0,40,sd*22]);
      P("3", torus(.9,.35, M.rubber(), "z"), [XC+3,112,z0-sd*6.8], [0,40,-sd*10]);
      P("15", nut(V(0,0,-sd), .635, 1.15, zinc), [XC+3,112,z0-sd*7.6], [0,40,-sd*14]);
      { const o = new THREE.Group(); o.add(cylZ(.6, 14, zinc, 0, 0, 0)); o.add(cylZ(1, .6, zinc, 0, 0, sd*7));
        const r = torus(1.8, .25, zinc, "x"); r.position.set(0, 0, sd*8.6); o.add(r);
        P("1", o, [XC-3,112,z0], [0,40,sd*30]); }
      P("19", wrap(tube([[0,0,-1.4],[0,0,1.4],[0,.6,1.8],[0,1.1,1.2],[0,1.1,0],[0,.8,-1.2]], .16, zinc, 40)), [XC-3,112,z0-sd*7.6], [0,40,-sd*20]);
      /* manípulo 22 + 21 */
      { const o = new THREE.Group(), pl = M.plastic(); o.add(cylZ(.4, 3, zinc, 0, 0, -sd*1.5));
        for(let k=0;k<5;k++){ const a = k/5*Math.PI*2; o.add(cylZ(.8, 1.4, pl, Math.cos(a)*1.3, Math.sin(a)*1.3, sd*.7)); } o.add(cylZ(1.4, 1.4, pl, 0, 0, sd*.7));
        P("22", o, [XC,121,z0+sd*6.8], [0,50,sd*16]);
        P("21", nut(V(0,0,1), .4, .65, zinc), [XC,121,z0-sd*6.6], [0,50,-sd*10]); }
    });
    /* 20 placa de série + rebites 2 (coluna esquerda, face externa) */
    P("20", box(4, 9, .1, M.zinc(), 0, 0, 0), [XC,62,ZC+PD/2+.05], [0,0,14]);
    [66,58].forEach(y=>P("2", wrap(cylZ(.32, .2, M.alu(), 0, 0, .1), cylZ(.2, 1.2, M.alu(), 0, 0, -.6)), [XC,y,ZC+PD/2+.1], [0,0,20]));
    /* 16 adesivo do ROPS: etiqueta amarela com texto preto, acima da placa */
    { const d = decal(8, 12, (c, w, h) => { c.fillStyle = "#f2c200"; c.fillRect(0, 0, w, h);
        c.strokeStyle = "#111"; c.lineWidth = w*.05; c.strokeRect(w*.06, h*.04, w*.88, h*.92);
        c.fillStyle = "#111"; c.textAlign = "center"; c.textBaseline = "middle";
        c.font = "bold " + Math.round(w*.3) + "px Arial"; c.fillText("ROPS", w/2, h*.18);
        c.font = "bold " + Math.round(w*.11) + "px Arial"; ["MANTENHA O", "ARCO EM PÉ", "E USE O", "CINTO DE", "SEGURANÇA"].forEach((t,i)=>c.fillText(t, w/2, h*(.38+i*.12)));
      }, {fallback:0xf2c200, pxPorCm:24});
      P("16", d, [XC,80,ZC+PD/2+.06], [0,0,16]); }
    /* 8: arco superior em tubo retangular: duas pernas e travessa em cima */
    { const o = new THREE.Group(), m = blk();
      [1,-1].forEach(sd=>{ const z0 = sd*ZC;
        const pl = poly([[-7,-1],[7,-1],[7,15],[-7,15]]); pl.holes.push(circle(3,5,.7)); pl.holes.push(circle(-3,5,.7)); pl.holes.push(circle(0,13,.4));
        [-PD/2-2.4, PD/2+1.6].forEach(dz=>{ const p = mesh(extZ(pl, .8, .05), m); p.position.set(XC,107,z0+dz); o.add(p); });
        o.add(box(PW, 8, PD+3.2, m, XC, 118, z0));
        const up = rbox(PW, 58, PD, 1.4, m); up.position.set(XC, 147, z0); o.add(up); });
      const tr = rbox(PW, 8, 2*ZC+PD, 1.4, m); tr.position.set(XC, 172, 0); o.add(tr);
      P("8", o, [0,0,0], [0,50,0]); }
  }});
