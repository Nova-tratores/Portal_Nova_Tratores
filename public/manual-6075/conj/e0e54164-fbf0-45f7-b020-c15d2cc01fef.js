/* eixo de entrada: eixo oco com engrenagens de entrada e eixos de acionamento da TDP */
REG({ id:"e0e54164-fbf0-45f7-b020-c15d2cc01fef",
  onde:"Linha de centro da transmissão, da embreagem (frente) até o compartimento traseiro: o eixo oco com as engrenagens de entrada fica logo atrás da embreagem e os eixos da TDP correm por dentro da caixa até o suporte com amortecedor, preso no compartimento traseiro.",
  cam:[-.25,.6,1.4],
  fonte:"Montagem do eixo de transmissão sólido e vazado: Manual de Serviço Linha 6000, p. 250. Conjunto do amortecedor (suporte do eixo da TDP) e a medida de 22 mm: p. 251. Regras gerais (sem graxa, rotação livre dos rolamentos, retentores na orientação certa): p. 177.",
  steps:[
    {t:"Eixo oco", d:"No eixo de transmissão oco (6): rolamento 50x90x20 (5), engrenagem da ré de 25 dentes (12), engrenagem de entrada z=28 (13) e rolamento 55x90x18 (7). Não aplique graxa e confira a rotação livre dos rolamentos (p. 177).", refs:["6","5","12","13","7"]},
    {t:"Pontas internas", d:"Dentro do eixo oco: espaçador (8), rolamento 25x47x12 (9), anel trava interno 47 (4) e vedador 30x40x7 (3) com o lábio na orientação certa (p. 177).", refs:["8","9","4","3"]},
    {t:"Eixo sólido", d:"Passe o eixo de acionamento (1) pelo eixo oco, com o rolamento e o anel de retenção, e coloque o anel de retenção depois de montar o eixo sólido. O conjunto sólido e vazado entra junto na caixa de marchas (p. 250).", refs:["1"]},
    {t:"Eixo dianteiro da TDP", d:"Saliência de bloqueio (17), eixo da transmissão dianteira da TDP (10), acoplamento intermediário (16) e saliência de bloqueio (11).", refs:["17","10","16","11"]},
    {t:"Eixo de acionamento da TDP", d:"Eixo (15) com rolamento 30x62x16 (14), acoplamento (25) e os dois anéis trava (22).", refs:["15","14","25","22"]},
    {t:"Amortecedor", d:"Amortecedor (20) no compartimento traseiro pelo prisioneiro M12 (21) e porca flangeada (24); parafuso allen M6x45 (19) com espaçador (18), arruela temperada (2) e porca nylock (23). <em>Mantenha esta dimensão no intervalo de 22mm</em> (p. 251).", refs:["20","21","24","19","18","2","23"]}],
  build(P){
    const ST = M.steel();
    const latheX = (pts, m) => wrap(rot(lathe(pts, m, 32), 0, 0, -90));
    const spl = (r, len, n, m) => mesh(extX(gearShape(r*.9, r, n || 22), len), m || ST);
    const ballB = (ro, ri, t) => { const o = new THREE.Group(), w = ro-ri;
      o.add(annX(ro, ro-w*.28, t, ST, 0)); o.add(annX(ri+w*.28, ri, t, ST, 0)); o.add(annX(ro-w*.28, ri+w*.28, t*.86, M.dark(), t*.07)); return o; };
    const clipX = (r, t, m) => { const g = mesh(new THREE.TorusGeometry(r, t, 8, 36, Math.PI*1.85), m || M.dark()); g.rotation.y = Math.PI/2; return wrap(g); };
    const at = (o, x) => { o.position.x = x; return o; };
    /* eixo de acionamento 1 (sólido) */
    { const o = latheX([[0,-75],[1.25,-75],[1.25,-56.3],[1.5,-56.3],[1.5,-30],[1.9,-30],[1.9,-21],[2.8,-21],[2.8,-20],[1.5,-20],[1.5,-14.6],[1.1,-14.6],[1.1,-14],[0,-14]], ST);
      o.add(at(spl(1.42, 4.5, 20), -75)); o.add(at(spl(2.4, 8.5, 30), -29.6)); o.add(cylX(1.52, .3, M.dark(), -17));
      P("1", o, [0,0,0], [0,0,0]); }
    /* eixo oco e o que vai nele: [ref, objeto, x da face dianteira] */
    { const o = latheX([[2.36,-70],[2.5,-70],[2.5,-67.8],[2.75,-67.8],[2.75,-59.3],[2.6,-59.3],[2.6,-56],[2.36,-56],[2.36,-70]], ST);
      o.add(at(mesh(extX(gearShape(2.7, 2.9, 30, 2.36), 7, 0), ST), -67.5));
      P("6", o, [0,0,0], [-48,0,0]); }
    const F = [
      ["8", wrap(annX(1.8, 1.26, .6, ST, 0)), -56.8, .6],
      ["9", ballB(2.35, 1.25, 1.2), -58.1, 1.2],
      ["4", clipX(2.3, .12), -58.35, .25],
      ["3", wrap(annX(2.0, 1.27, .7, M.rubber(), 0)), -59.15, .7],
      ["7", ballB(4.5, 2.75, 1.8), -61.4, 1.8],
      ["13", wrap(mesh(extX(gearShape(3.9, 4.25, 28, 2.92), 2.4, .04), ST)), -64.2, 2.4],
      ["12", wrap(mesh(extX(gearShape(3.4, 3.75, 25, 2.92), 2.4, .04), ST)), -67.2, 2.4],
      ["5", ballB(4.5, 2.5, 2.0), -70, 2.0]];
    let cur = -80;
    F.forEach(([r, o, x0, len])=>{ if(r==="12") cur -= 16.5; const ex = cur - len; P(r, o, [x0,0,0], [ex,0,0], true); cur = ex - 2.8; });
    /* saliência 17, eixo 10, acoplamento 16, saliência 11 */
    const lock = () => { const o = new THREE.Group(); o.add(annX(1.3, .7, .3, ST, 0)); o.add(box(.3, .8, .6, ST, .15, 1.4, 0)); return o; };
    P("17", lock(), [-13.6,0,0], [-13.6+6,0,0], true);
    { const o = latheX([[0,-12.5],[1.0,-12.5],[1.0,-8],[1.25,-8],[1.25,37],[1.0,37],[1.0,41.5],[0,41.5]], ST);
      o.add(at(spl(1.08, 4.2, 18), -12.5)); o.add(at(spl(1.08, 4.3, 18), 37.2)); [0,18].forEach(x=>o.add(cylX(1.27,.25, M.dark(), x)));
      P("10", o, [0,0,0], [12,0,0]); }
    { const o = new THREE.Group(); const s = disc(2.0); s.holes.push(gearShape(.98, 1.1, 18)); o.add(mesh(extX(s, 5.5, .08), ST)); o.add(cylX(2.05, .3, M.dark(), 2.75));
      P("16", o, [39.2,0,0], [39.2+20,0,0], true); }
    P("11", lock(), [45,0,0], [45+26,0,0], true);
    /* eixo 15, rolamento 14, acoplamento 25, anéis 22 */
    { const o = latheX([[0,45.5],[1.0,45.5],[1.0,50],[1.5,50],[1.5,88],[1.9,88],[1.9,89.5],[1.5,89.5],[1.5,96],[1.1,96],[1.1,101],[0,101]], ST);
      o.add(at(spl(1.08, 4.4, 18), 45.6)); o.add(at(spl(1.18, 4.8, 20), 96.1));
      P("15", o, [0,0,0], [32,0,0]); }
    P("14", ballB(3.1, 1.5, 1.6), [93.6,0,0], [93.6+40,0,0], true);
    { const o = new THREE.Group(); const s = disc(2.0); s.holes.push(gearShape(1.06, 1.2, 20)); o.add(mesh(extX(s, 5, .08), ST)); o.add(annX(2.4, 1.2, .5, ST, 2.25));
      P("25", o, [96.5,0,0], [96.5+46,0,0], true); }
    [96.3, 101.7].forEach((x,k)=>P("22", clipX(1.12, .08), [x,0,0], [x+(k?60:44),0,0], true));
    /* amortecedor (suporte do eixo da TDP) */
    { const o = new THREE.Group(), RED = M.red();
      const s = new THREE.Shape(); s.moveTo(-3.6, 0); s.absarc(0, 0, 3.6, Math.PI, 0, true); s.lineTo(3.2, 9); s.absarc(0, 9.5, 2.2, 0, Math.PI, false); s.lineTo(-3.6, 0);
      s.holes.push(circle(0,0,2.7)); s.holes.push(circle(0,9.5,.7));
      const pl = mesh(extX(s, .8, .06), RED); o.add(pl);
      o.add(annX(2.7, 2.45, .9, M.rubber(), -.05)); o.add(box(.8, 1.4, 2.2, RED, .4, -3.9, 0));
      o.add(annX(1.6, .7, 1.4, M.rubber(), .8, 9.5, 0));
      P("20", o, [102.3,0,0], [102.3+16,14,0], true); }
    { const o = new THREE.Group(); o.add(cylX(.6, 6.5, ST)); o.add(cylX(.62, .3, M.dark(), -1)); P("21", o, [102,9.5,0], [102+8,30,0], true); }
    { const o = new THREE.Group(); o.add(hexX(1.0, 1.0, M.zinc())); o.add(cylX(1.2, .25, M.zinc(), -.6)); P("24", o, [104.8,9.5,0], [104.8+22,30,0], true); }
    P("18", wrap(annZ(1.0, .63, 2.1, ST, 0, 0, -1.05)), [102.7,-3.9,0], [102.7+16,-12,0], true);
    P("19", bolt(V(0,0,-1), .3, 4.5, M.dark(), .5), [102.7,-3.9,2.25], [102.7+16,-12,10], true);
    P("2", washer(V(0,0,1), .62, .33, .15, M.zinc()), [102.7,-3.9,-1.15], [102.7+16,-12,-5], true);
    P("23", wrap(rot(nut(V(0,0,1), .3, .6, M.zinc()))), [102.7,-3.9,-1.6], [102.7+16,-12,-8], true);
  }});
