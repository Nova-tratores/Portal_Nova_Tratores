/* Conjunto carcaça de entrada — 6075 P1 (006516764U91), eixo dianteiro 4WD Mahindra */
REG({ id:"257849eb-abc3-4224-bfa3-9cecf384b13c", modelo:"P1",
  onde:"No centro do eixo dianteiro 4WD: a carcaça de entrada fecha a viga pelo lado de trás; o bico recebe o pinhão vindo do cardã e os dois mancais seguram o diferencial.",
  cam:[-1,.6,1.1],
  fonte:"Desenho 006516764U91 do catálogo P1. Manual de Serviço Linha 6000, Eixo dianteiro 4WD Mahindra: diferencial com rolamentos na carcaça de entrada, luvas de localização e suportes da carcaça do diferencial com 4 parafusos a 100 Nm, contraporca do rolamento a 90 Nm, p. 430; folga entre dentes 0,15 a 0,30 mm, p. 432; carcaça de entrada na viga com selante 5188 e 10 parafusos M12 a 140 Nm (veda-rosca 270), p. 433. Medidas estimadas.",
  steps:[
    {t:"Carcaça de entrada", d:"Com o pinhão já montado, coloque o diferencial com os rolamentos cônicos nos assentos da carcaça de entrada (1) (p. 430).", refs:["1"]},
    {t:"Luvas guia", d:"Encaixe as luvas de localização (2) nos furos dos assentos (p. 430).", refs:["2"]},
    {t:"Mancais de apoio", d:"Monte os mancais de apoio do diferencial LE (3) e LD (4) sobre as luvas, cada um no seu lado.", refs:["3","4"]},
    {t:"Parafusos", d:"Aperte os 4 parafusos M12x75 (5): <em>100 Nm</em>. Contraporca do rolamento do diferencial: <em>90 Nm</em> (p. 430). Confira a folga entre dentes: <em>0,15 a 0,30 mm</em> (p. 432).", refs:["5"]},
    {t:"Na viga", d:"Selante 5188 na face da viga, carcaça de entrada no centro da viga e 10 parafusos M12 com veda-rosca 270: <em>140 Nm</em> (p. 433).", refs:["1"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const latheX = (pts, m) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, 44), 0, 0, -90)); };
    const LZ = 7.5, EY = 8.2;   /* mancais em z = ±LZ, furos dos parafusos em y = ±EY */
    /* 1 carcaça de entrada */
    { const o = new THREE.Group(), m = M.cast();
      const fl = rrect(31, 30, 5); const H = [];
      for(let i=0;i<10;i++){ const a = i/10*Math.PI*2 + .3; H.push([Math.cos(a)*13.2, Math.sin(a)*12.6]); }
      H.forEach(([a,b])=>fl.holes.push(circle(a,b,.7)));
      const f = mesh(extX(fl, 2, .2), m); f.position.x = 7.6; o.add(f);
      o.add(latheX([[12.5,9.6],[12,11],[9.5,13.5],[7.4,15.5],[6.9,17],[6.9,20.5],[7.3,20.8],[7.3,22],[6.9,22.3],[6.9,25],[5.6,25],[5.6,10]], m));
      /* assentos dos mancais (pés em forma de meia-lua, abertos para a frente) */
      [1,-1].forEach(s=>{ const sh = new THREE.Shape(); sh.moveTo(0,10); sh.lineTo(7.6,10); sh.lineTo(7.6,-10); sh.lineTo(0,-10); sh.lineTo(0,-4.6);
        sh.absarc(0,0,4.6,-Math.PI/2,Math.PI/2,false); sh.lineTo(0,10);
        const leg = mesh(extZ(sh, 3.6, .15), m); leg.position.z = s*LZ - 1.8; o.add(leg);
        [EY,-EY].forEach(y=>o.add(cylX(.75, .3, M.dark(), -.05, y, s*LZ))); });
      o.add(cylY(.9, 1.2, zinc, 3, 15.4, 0));
      P("1", o, [0,0,0], [0,0,0]); }
    /* 2 luvas guia (2 por mancal) */
    [1,-1].forEach(s=>[EY,-EY].forEach(y=>P("2", cylX(.95, 2.2, st()), [-.1,y,s*LZ], [-12,y*1.25,s*LZ*1.1], true)));
    /* 3 (LE, +Z) e 4 (LD, -Z) mancais de apoio do diferencial */
    [["3",1],["4",-1]].forEach(([ref,s])=>{ const sh = new THREE.Shape(); sh.moveTo(0,10.3); sh.lineTo(-3.4,10.3); sh.lineTo(-3.8,6.5);
      sh.quadraticCurveTo(-7.2,4,-7.2,0); sh.quadraticCurveTo(-7.2,-4,-3.8,-6.5); sh.lineTo(-3.4,-10.3); sh.lineTo(0,-10.3); sh.lineTo(0,-4.6);
      sh.absarc(0,0,4.6,-Math.PI/2,Math.PI/2,true); sh.lineTo(0,10.3);
      [EY,-EY].forEach(y=>sh.holes.push(circle(-1.7,y,.68)));
      const c = mesh(extZ(sh, 3.4, .15), M.cast()); c.position.z = -1.7;
      P(ref, wrap(c), [0,0,s*LZ], [-24,0,s*LZ*1.4], true); });
    /* 5 parafusos M12x75 */
    [1,-1].forEach(s=>[EY,-EY].forEach(y=>P("5", bolt(V(1,0,0), .6, 7.5, zinc, .95), [-3.6,y,s*LZ], [-44,y,s*LZ*1.4], true)));
  }});
