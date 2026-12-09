/* Mancais de apoio do eixo dianteiro — 6075 P1 (ZFARTC), eixo dianteiro 4WD (peças ZF) */
REG({ id:"4fce5a23-97dc-46e1-9f4c-acfc971c0d58", modelo:"P1",
  onde:"Na frente e atrás do centro do eixo dianteiro 4WD: os dois suportes (mancais) ficam presos no chassi e abraçam os munhões da carcaça, deixando o eixo oscilar.",
  cam:[.9,.6,1.2],
  fonte:"Desenho ZFARTC do catálogo P1 (a carcaça do eixo aparece só como referência). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. A ordem segue o desenho; o procedimento parecido do eixo Carraro (buchas, arruela, anel de vedação e anel O nos munhões) está nas p. 503-509. O catálogo dá quantidade 1 para cada item; o desenho mostra 4 buchas guia e 2 pinos graxeiros, e assim foi modelado. Medidas estimadas.",
  steps:[
    {t:"Munhão da frente", d:"Calço (60) e anel de vedação (70) no munhão dianteiro da carcaça; bucha (50) no suporte. A espessura do calço (a partir de 5,50 mm) acerta a folga axial.", refs:["60","70","50"]},
    {t:"Suporte dianteiro", d:"Suporte do mancal dianteiro (10) sobre o munhão, com as buchas guia (40) nos furos de fixação.", refs:["10","40"]},
    {t:"Munhão de trás", d:"Anel de vedação (110), arruela (90) e bucha (80) no munhão traseiro; anel O (120) novo.", refs:["110","90","80","120"]},
    {t:"Suporte traseiro", d:"Suporte do mancal traseiro (20) com as buchas guia (40). Fixe os dois suportes no chassi.", refs:["20","40"]},
    {t:"Graxa", d:"Pinos graxeiros (30) nos suportes. Engraxe até sair graxa nova pelas vedações.", refs:["30"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheX = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 44), 0, 0, -90)); };
    const FX = -20, RX = 26, PZ = 15, PY = 13;
    /* suporte: anel em X, dois braços até as patas de fixação em cima; d = +1 abre para trás, -1 para a frente */
    const support = (ri, ro, len, d) => { const o = new THREE.Group(), m = M.cast();
      o.add(latheX([[ri,0],[ro,0],[ro+.6,.8],[ro+.6,len-.8],[ro,len],[ri,len]].map(([r,x])=>[r, d*x]), m));
      [1,-1].forEach(s=>{
        o.add(tube([[d*len/2, ro*.55, s*ro*.6],[d*len/2, PY*.62, s*PZ*.62],[d*len/2, PY-1.5, s*PZ]], 2.1, m, 14));
        const pad = rbox(7, 3, 7, 1, m); pad.position.set(d*len/2, PY, s*PZ); o.add(pad);
        o.add(cylY(1.5, .1, M.dark(), d*len/2, PY+1.52, s*PZ)); });
      const web = rbox(len*.5, 3, PZ*1.6, 1, m); web.position.set(d*len/2, PY-1.2, 0); o.add(web);
      o.add(cylY(1.3, 2.4, m, d*len/2, -ro-.6, 0));
      return o; };
    /* frente */
    P("10", support(5.3, 8, 7, -1), [FX,0,0], [FX-36,0,0], true);
    P("50", latheX([[4.7,0],[5.3,0],[5.3,-6.4],[4.7,-6.4]], M.bronze()), [FX-.3,0,0], [FX-22,0,0], true);
    P("70", latheX([[4.7,0],[6.4,0],[6.4,1.1],[4.9,1.3]], M.rubber()), [FX+.2,0,0], [FX-12,0,0], true);
    P("60", annX(6.6, 4.8, .55, st()), [FX+1.4,0,0], [FX-6,0,0], true);
    /* trás */
    P("110", latheX([[6.4,0],[8.3,0],[8.3,-1.2],[6.6,-1.4]], M.rubber()), [RX-.2,0,0], [RX+8,0,0], true);
    P("90", annX(8.6, 6.4, .4, st()), [RX-1.6,0,0], [RX+12,0,0], true);
    P("80", latheX([[6.4,0],[7,0],[7,7.2],[6.4,7.2]], M.bronze()), [RX+.2,0,0], [RX+22,0,0], true);
    P("120", torus(7.2, .22, M.rubber(), "x"), [RX+7.8,0,0], [RX+30,0,0], true);
    P("20", support(7, 9.8, 8, 1), [RX,0,0], [RX+44,0,0], true);
    /* buchas guia (40) nos furos das patas */
    [[FX-3.5,-1],[RX+4,1]].forEach(([x,k])=>[1,-1].forEach(s=>P("40", wrap(annY(1.5, 1.0, 2.2, st())), [x,PY+1.5,s*PZ], [x+k*30,PY+14,s*PZ], true)));
    /* pinos graxeiros (30) embaixo dos anéis */
    P("30", wrap(cylY(.3, 1.2, M.brass(), 0, -.6, 0), hexY(.45, .45, M.brass())), [FX-3.5,-10,0], [FX-36,-18,0], true);
    P("30", wrap(cylY(.3, 1.2, M.brass(), 0, -.6, 0), hexY(.45, .45, M.brass())), [RX+4,-12,0], [RX+44,-20,0], true);
  }});
