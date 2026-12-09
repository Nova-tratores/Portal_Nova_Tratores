/* Tubo de pressão — 6075 P1 (6075G62) */
REG({ id:"467b8292-2af7-4e1f-99ef-dc46d0471837", modelo:"P1",
  onde:"Lado direito do trator: linhas que saem da bomba hidráulica tandem na frente do motor; o tubo de pressão desce pela lateral até a válvula de controle do levante e as mangueiras com banjo levam óleo à unidade de direção (orbitrol).",
  cam:[.5,.6,-1.3],
  fonte:"Desenho 6075G62 do catálogo P1. Bomba, unidade de direção e válvula de controle aparecem no desenho só como referência e não são deste conjunto. Manual de Serviço Linha 6000: reinstalação da bomba com anéis novos e segurando o adaptador ao apertar as linhas, p. 345; tubo de pressão no coletor da válvula de controle, p. 350-351 (conector com anel de vedação 100 a 110 Nm; tubo de pressão 60 a 65 Nm). As peças vêm sem o número da bolinha; só três ficaram ligadas ao desenho com segurança (grampo da placa, abraçadeira e adaptador). O traçado dos tubos é aproximado.",
  numDesenho:{"A8":"17","A15":"10","A1":"9"},
  steps:[
    {t:"Conexões na bomba", d:"Conector macho M18x1,5 (A12) com anel O 15,3x2,2 (A7) na saída da bomba; conexão fêmea (A2) com anel O 15,6x1,78 (A3). Anéis sempre novos e segure o adaptador ao apertar (p. 345).", refs:["A12","A7","A2","A3"]},
    {t:"Tubos da bomba", d:"Tubos de pressão (A13) e (A9) nas saídas da bomba.", refs:["A13","A9"]},
    {t:"Tubo até a válvula", d:"Conjunto do tubo de pressão (A5) da junção até o coletor da válvula de controle, com o anel O 19,3x2,2 (A4). Conector no coletor <em>100 a 110 Nm</em>; tubo de pressão <em>60 a 65 Nm</em> (p. 350-351).", refs:["A5","A4"]},
    {t:"Mangueiras da direção", d:"Adaptador M18x1,5-M14x1,5 (A1) com selo colado M14 (A10) e anel O (A17) na unidade de direção; mangueiras com parafuso banjo (A6) e (A14).", refs:["A1","A10","A17","A6","A14"]},
    {t:"Fixação", d:"Grampo da placa (A8) no tubo longo, abraçadeira de 16 mm (A15) com parafuso M8 (A11) e porca M8 (A16).", refs:["A8","A15","A11","A16"]}],
  build(P){
    const st = M.steel(), zinc = M.zinc(), rub = M.rubber(), hose = M.hose(), br = M.brass();
    const PUMP = [-70, 12, -22], PUMP2 = [-64, 12, -22], J = [-40, -2, -26], VALVE = [60, 22, -14], HSU = [-30, 52, -4];
    const fitY = (r, l) => { const o = new THREE.Group(); o.add(hexY(r*1.5, l*.4, br)); o.add(cylY(r, l*.6, br, 0, -l*.5, 0)); return o; };
    /* na bomba */
    P("A12", fitY(.9, 2.4), [PUMP[0], PUMP[1]-1.2, PUMP[2]], [0, -6, -6]);
    P("A7", torus(.78, .11, rub), [PUMP[0], PUMP[1]-.1, PUMP[2]], [0, -2, -6]);
    P("A2", fitY(1.1, 2.6), [PUMP2[0], PUMP2[1]-1.3, PUMP2[2]], [0, -6, -10]);
    P("A3", torus(.78, .09, rub), [PUMP2[0], PUMP2[1]-.1, PUMP2[2]], [0, -2, -10]);
    /* tubos */
    { const o = new THREE.Group(); o.add(tube([[PUMP[0], PUMP[1]-3, PUMP[2]],[PUMP[0], 4, PUMP[2]-1],[-58, -1, -25],[J[0]-2, J[1], J[2]]], .55, st, 60));
      o.add(hexX(1.2, 1.4, zinc)); o.children[1].position.set(J[0]-1, J[1], J[2]); P("A13", o, [0,0,0], [0, -10, -10]); }
    { const o = new THREE.Group(); o.add(tube([[PUMP2[0], PUMP2[1]-3, PUMP2[2]],[PUMP2[0]+1, 6, PUMP2[2]-2],[-56, 4, -28],[-50, 6, -28]], .5, st, 60));
      o.add(hexX(1.1, 1.3, zinc)); o.children[1].position.set(-50, 6, -28); P("A9", o, [0,0,0], [0, -6, -16]); }
    { const o = new THREE.Group(); o.add(tube([[J[0], J[1], J[2]],[-20, -6, -27],[20, 2, -24],[44, 12, -18],[VALVE[0]-3, VALVE[1]-.5, VALVE[2]]], .6, st, 120));
      [J, [VALVE[0]-2.4, VALVE[1]-.3, VALVE[2]]].forEach(p=>{ const h = hexX(1.25, 1.4, zinc); h.position.set(...p); o.add(h); });
      P("A5", o, [0,0,0], [0, -16, -10]); }
    P("A4", torus(1.0, .14, rub, "x"), [VALVE[0]-1.3, VALVE[1]-.3, VALVE[2]], [8, 0, 0]);
    /* mangueiras com banjo para a unidade de direção */
    const banjo = (p) => { const o = new THREE.Group(); o.add(annZ(1.3, .6, 1.4, br, p[0], p[1], p[2]-.7)); o.add(hexZ(1.05, .8, zinc)); o.children[1].position.set(p[0], p[1], p[2]+1.1); return o; };
    { const o = new THREE.Group(); o.add(tube([[-50, 6, -27.4],[-46, 20, -20],[-38, 38, -10],[HSU[0]-1.5, HSU[1]-3, HSU[2]]], .9, hose, 70));
      o.add(banjo([HSU[0]-1.5, HSU[1]-1.4, HSU[2]])); P("A14", o, [0,0,0], [-6, 6, -8]); }
    { const o = new THREE.Group(); o.add(tube([[J[0], J[1]+1.2, J[2]+.5],[-36, 14, -18],[-30, 30, -10],[HSU[0]+2.5, HSU[1]-3, HSU[2]]], .9, hose, 70));
      o.add(banjo([HSU[0]+2.5, HSU[1]-1.4, HSU[2]])); P("A6", o, [0,0,0], [6, 6, -8]); }
    /* na unidade de direção */
    P("A1", fitY(.9, 2.4), [HSU[0]+6, HSU[1]+.6, HSU[2]], [0, 6, 0]);
    P("A10", (()=>{ const o = new THREE.Group(); o.add(annY(1.15, .72, .2, st, 0, -.1, 0)); o.add(annY(.9, .72, .22, rub, 0, -.11, 0)); return o; })(), [HSU[0]+6, HSU[1]+1.9, HSU[2]], [0, 9, 0]);
    P("A17", torus(.65, .09, rub), [HSU[0]+6, HSU[1]+2.4, HSU[2]], [0, 12, 0]);
    /* fixações */
    { const s = rrect(7, 3.2, 1); s.holes.push(circle(-2, 0, .45)); s.holes.push(circle(2, 0, .45)); const pl = mesh(extZ(s, .3, .05), st);
      P("A8", wrap(pl), [6, -1.6, -27.3], [0, -6, -10]); }
    { const o = new THREE.Group(); const s = new THREE.Shape(); s.absarc(0, 0, .95, Math.PI*1.05, -Math.PI*.05, true); s.lineTo(2, -.1); s.lineTo(2, .1); s.absarc(0,0,.8,-Math.PI*.05,Math.PI*1.05,false); s.lineTo(-2, .1); s.lineTo(-2,-.1); s.closePath();
      const c = mesh(extZ(s, 1.4), M.color(0x2b2e31,0,.7)); c.position.z = -.7; c.rotation.y = Math.PI/2; o.add(c);
      P("A15", o, [6, -1.6, -26.2], [0, 6, 0]); }
    P("A11", bolt(V(0,0,1), .4, 3, zinc, .7), [6, -1.6, -28.2], [0, 0, -8]);
    P("A16", nut(V(0,0,1), .4, .66, zinc), [6, -1.6, -24.8], [0, 0, 6]);
  }});
