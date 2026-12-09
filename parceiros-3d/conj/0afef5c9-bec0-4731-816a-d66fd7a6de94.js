/* Conjunto Bloqueio Diferencial — 6075 P1 (6075G39) */
REG({ id:"0afef5c9-bec0-4731-816a-d66fd7a6de94", modelo:"P1",
  onde:"Dentro da carcaça traseira, ao lado do diferencial: eixos das engrenagens solares para os dois lados e o garfo que trava o diferencial quando o pedal é pisado.",
  cam:[-1,.5,.9],
  fonte:"Desenho 6075G39 do catálogo P1 (a carcaça do desenho não é peça desta figura). Lista do bloqueio do diferencial (anel de vedação, garfo, luva, eixo do garfo, pino, mola de fase, retentor, arruela 31x20x5, mola do pino, eixo solar 15T, engate): Manual de Serviço Linha 6000, p. 275; articulação com 72 mm: p. 277. A tabela de torques da p. 176 está sem os valores no texto. Os dois eixos solares (A7 e A10) têm o mesmo nome: um para cada lado.",
  numDesenho:{"A1":"4","A2":"3","A3":"1","A12":"2","A11":"6","A8":"11","A7":"10","A10":"10","A9":"5","A4":"8"},
  steps:[
    {t:"Eixos solares", d:"Instale os eixos das engrenagens solares z=15 (A10 e A7), um de cada lado do diferencial.", refs:["A10","A7"]},
    {t:"Acoplamento", d:"Encaixe o acoplamento do bloqueio (A8) nas estrias do eixo solar.", refs:["A8"]},
    {t:"Mola e arruelas", d:"No eixo do garfo (A1): arruela de bloqueio (A5), mola (A11), pino (A6) e anel O (A3). Arruela lisa (A4) do outro lado da parede.", refs:["A1","A5","A11","A6","A3","A4"]},
    {t:"Garfo", d:"Monte o garfo (A12) com a luva (A2) e trave com o pino elástico (A9); o garfo abraça o acoplamento.", refs:["A12","A2","A9"]},
    {t:"Ajuste", d:"Ligue a articulação do pedal e confira os 72 mm da articulação de conexão (p. 277). Pise o pedal e veja se o acoplamento engata e volta solto.", refs:[]}],
  build(P){
    const steel = M.steel(), fm = M.cast(), zinc = M.zinc();
    const sun = s => { const o = new THREE.Group();
      o.add(cylZ(2, 30, steel, 0, 0, s*15));
      const g = mesh(extZ(gearShape(2.7, 3.3, 15, .5), 5, .1), steel); g.position.z = s>0 ? 0 : -5; o.add(g);
      const sp = mesh(extZ(gearShape(2.05, 2.35, 22), 12), steel); sp.position.z = s>0 ? 17 : -29; o.add(sp);
      return o; };
    P("A10", sun(1), [0,0,4], [0,0,16]);
    P("A7", sun(-1), [0,0,-4], [0,0,-16]);
    { const o = new THREE.Group();
      const s = gearShape(4.6, 5.2, 12, 2.4); const g = mesh(extZ(s, 2, .1), steel); o.add(g);
      o.add(annZ(4.2, 2.4, 2.5, steel, 0, 0, 2)); o.add(annZ(5, 2.4, 1.2, steel, 0, 0, 4.5));
      P("A8", o, [0,0,24], [0,0,12]); }
    const FX = -10;
    P("A1", wrap(cylZ(.9, 28, steel, 0, 0, 0), torus(.9, .12, M.dark(), "z").translateZ(12)), [FX,0,19], [-10,0,8]);
    { const o = new THREE.Group();
      const sh = new THREE.Shape(), ro = 6.2, ri = 5.2, a0 = -1.2, a1 = 1.2;
      sh.moveTo(10+Math.cos(a0+Math.PI)*ro, Math.sin(a0+Math.PI)*ro);
      sh.absarc(10, 0, ro, Math.PI+a0, Math.PI+a1, false); sh.lineTo(10+Math.cos(Math.PI+a1)*ri, Math.sin(Math.PI+a1)*ri); sh.absarc(10, 0, ri, Math.PI+a1, Math.PI+a0, true); sh.closePath();
      const f = mesh(extZ(sh, 1.2, .1), fm); f.position.z = -.6; o.add(f);
      const arm = mesh(extZ(poly([[0,-1.3],[0,1.3],[4.2,2.4],[4.2,-2.4]]), 1.4, .1), fm); arm.position.z = -.7; o.add(arm);
      o.add(cylZ(1.6, 4, fm));
      P("A12", o, [FX,0,26.8], [-10,0,22]); }
    P("A2", wrap(cylZ(1.4, 4, steel)), [FX,0,30.6], [-10,0,16]);
    P("A9", cylY(.3, 3.2, zinc), [FX,0,26.8], [-10,6,22]);
    P("A3", torus(1, .15, M.rubber(), "z"), [FX,0,33.2], [-10,0,26]);
    P("A11", wrap(rot(spring(1.2, .15, 4, 6, zinc), 90, 0, 0)), [FX,0,13], [-10,0,4]);
    P("A5", wrap(annZ(1.6, .95, 1.6, steel, 0, 0, 0)), [FX,0,11], [-10,0,0]);
    P("A6", cylY(.3, 2.8, steel), [FX,0,8], [-10,6,-4]);
    P("A4", wrap(annZ(1.8, 1, .5, steel, 0, 0, 0)), [FX,0,4.8], [-10,0,-12]);
  }});
