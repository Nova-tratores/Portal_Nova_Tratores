/* Conjunto Caixa de Ferramentas — 6075 P1 (6075G87) */
REG({ id:"147874b6-a8cf-4c91-b1c2-8da15ebb0826", modelo:"P1",
  onde:"Presa no suporte da lateral do trator, perto da bateria e do degrau; a tampa abre para cima.",
  cam:[-.6,.7,1.2],
  fonte:"Desenho 6075G87 do catálogo P1. O manual (p. 28) só cita que a bateria e a caixa de ferramentas não precisam ser removidas para separar a caixa da embreagem; sem procedimento nem torque. Passos na ordem do desenho. Medidas estimadas pelo desenho (caixa ~45 x 18 x 18 cm, chapa pintada de preto).",
  numDesenho:{"A1":"1","A3":"2","A2":"3","A4":"4"},
  steps:[
    {t:"Caixa no suporte", d:"Apoie a caixa de ferramentas (A1) no suporte, com os furos alinhados.", refs:["A1"]},
    {t:"Arruelas", d:"Por dentro da caixa, em cada furo: arruela lisa (A4) encostada na chapa e, por cima, a arruela de pressão (A3).", refs:["A3","A4"]},
    {t:"Parafusos", d:"Rosqueie os dois parafusos M16 (A2) e aperte. O manual não traz torque para eles.", refs:["A2"]},
    {t:"Tampa", d:"Feche a tampa e confira se o fecho prende; a caixa não deve bater no degrau.", refs:["A1"]}],
  build(P){
    const pt = M.color(0x26292b, .35, .45);
    { const o = new THREE.Group();
      const L = 45, H = 18, D = 18, t = .25;
      /* fundo e paredes em chapa, cantos arredondados no fundo */
      const sec = new THREE.Shape(); sec.moveTo(-D/2,H); sec.lineTo(-D/2,2); sec.quadraticCurveTo(-D/2,0,-D/2+2,0); sec.lineTo(D/2-2,0); sec.quadraticCurveTo(D/2,0,D/2,2); sec.lineTo(D/2,H);
      sec.lineTo(D/2-t,H); sec.lineTo(D/2-t,2); sec.quadraticCurveTo(D/2-t,t,D/2-2,t); sec.lineTo(-D/2+2,t); sec.quadraticCurveTo(-D/2+t,t,-D/2+t,2); sec.lineTo(-D/2+t,H); sec.closePath();
      const shell = mesh(extX(sec, L), pt); shell.position.x = -L/2; o.add(shell);
      [-L/2, L/2-t].forEach(x=>{ const e = mesh(extX(rrect(D, H, 1.5, 0, H/2), t), pt); e.position.x = x; o.add(e); });
      /* aba de dobradiça atrás */
      o.add(box(L-2, 1.6, .4, pt, 0, H-.6, -D/2+.6));
      /* fecho */
      o.add(box(3, 1.4, .5, M.zinc(), 0, H-2.2, D/2+.25));
      /* furos de fixação na parede de trás (marcas) */
      [-10,10].forEach(x=>o.add(cylZ(1.2,.3,M.dark(),x,9,-D/2-.05)));
      /* tampa */
      const lid = new THREE.Group(); const lt = mesh(extY(rrect(L+.6, D+.6, 1.2), .3, .2), pt); lid.add(lt);
      const lip = mesh(extY(rrect(L-1, D-1, 1), 1.2), pt); lip.position.y = -1.2; lid.add(lip);
      lid.add(box(2.4,2,.4, M.zinc(), 0,-1,D/2+.3));
      lid.position.y = H; o.add(lid);
      P("A1", o, [0,-9,0], [0,0,0]); }
    [-10,10].forEach(x=>{
      P("A4", washer(V(0,0,1), 1.65, .84, .5, M.zinc()), [x,0,-8.75], [0,12,8]);
      P("A3", torus(1.05, .2, M.zinc(), "z"), [x,0,-8.05], [0,20,12]);
      P("A2", bolt(V(0,0,-1), .8, 3.5, M.zinc(), 1.4), [x,0,-7.85], [0,28,16]);
    });
  }});
