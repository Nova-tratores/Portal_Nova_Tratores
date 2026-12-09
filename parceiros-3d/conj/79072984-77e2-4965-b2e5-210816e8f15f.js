/* Engrenagem cônica pinhão z13/37 — 6075 P1 (006514831U91), eixo dianteiro 4WD do tipo Carraro */
REG({ id:"79072984-77e2-4965-b2e5-210816e8f15f", modelo:"P1",
  onde:"No suporte do diferencial, no centro do eixo dianteiro 4WD: rolamentos, espaçador, porca e vedador que seguram o pinhão de entrada (o eixo que vem do cardã da tração).",
  cam:[.9,.5,1.1],
  fonte:"Desenho 006514831U91 do catálogo P1 (o par coroa e pinhão, item 1 do desenho, não está nesta lista; aqui só as peças de montagem do pinhão, na posição em que ficam no eixo dele). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro, grupo do pinhão: calço sob a cabeça escolhido entre 2,5 e 3,4 mm pela conta S = X - V, p. 549-550; arruelas e espaçador desmontável sempre novo, p. 550; porca nova apertada 15° + 20° por vez medindo a pré-carga, p. 552; porca calafetada no fim, p. 555; anel de vedação do pinhão, p. 511-512. Pré-carga dos rolamentos do pinhão 107,8 a 161,3 N e torque de giro 1,6 a 2,4 Nm, p. 451. Medidas estimadas (ponta estriada do pinhão de 29,75 mm, p. 451).",
  steps:[
    {t:"Calço", d:"Calço (8) com o chanfro contra a cabeça do pinhão. Espessura de 2,5 a 3,4 mm pela conta S = X - V (p. 549-550).", refs:["8"]},
    {t:"Rolamento de dentro", d:"Cone do rolamento (6) prensado no pinhão (p. 550).", refs:["6"]},
    {t:"Espaçador", d:"Arruelas (2) e espaçador deformável (3) novo, um de cada lado do espaçador (p. 550).", refs:["2","3"]},
    {t:"Rolamento de fora", d:"Pinhão no suporte do diferencial e cone do rolamento de fora (6) (p. 551).", refs:["6"]},
    {t:"Porca", d:"Arruela de pressão (4) e porca de trava M35x1,5 (5) nova. Aperte <em>15° + 20°</em> por vez até a pré-carga de <em>107,8 a 161,3 N</em> (torque de giro <em>1,6 a 2,4 Nm</em>), sem o vedador. Passou do ponto: troque o espaçador (p. 552-555 e 451). Calafete a porca.", refs:["4","5"]},
    {t:"Vedador", d:"Vedador (7) novo no suporte, em volta da ponta do pinhão (p. 512).", refs:["7"]}],
  build(P){
    const st = () => M.steel();
    const latheX = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 44), 0, 0, -90)); };
    const brg = (ro, ri, w, n) => { const o = new THREE.Group();
      o.add(latheX([[ro-.9,0],[ro,0],[ro,w],[ro-.6,w]], st())); o.add(latheX([[ri,0],[ri+.9,0],[ri+.6,w],[ri,w]], st()));
      o.add(latheX([[ri+.6,w+.0],[ri+1.2,w],[ri+1.2,w+.25],[ri+.6,w+.25]], st()));
      const rm = (ro+ri)/2; for(let i=0;i<n;i++){ const a = i/n*Math.PI*2; o.add(cylX(.45, w*.75, st(), w/2, Math.cos(a)*rm, Math.sin(a)*rm, .55)); }
      o.add(latheX([[rm-.55,w*.12],[rm+.6,w*.12],[rm+.6,w*.88],[rm-.55,w*.88]], M.color(0x9a8a5c,.6,.45)));
      return o; };
    /* 8 calço sob a cabeça do pinhão */
    P("8", latheX([[2.4,0],[3.6,0],[3.6,.27],[2.55,.27]], st()), [0,0,0], [-10,0,0], true);
    /* 6 rolamentos (de dentro, maior, e de fora) */
    P("6", brg(4.8, 2.4, 2.7, 15), [.3,0,0], [-4,0,0], true);
    P("6", brg(4.2, 2.0, 2.3, 13), [8.6,0,0], [18,0,0], true);
    /* 2 arruelas e 3 espaçador deformável */
    P("2", annX(3.1, 2.05, .2, st()), [3.1,0,0], [3,0,0], true);
    P("3", latheX([[2.05,0],[2.55,0],[2.55,.5],[2.95,1.6],[2.95,2.6],[2.55,3.7],[2.55,4.4],[2.05,4.4],[2.05,3.9],[2.45,2.6],[2.45,1.6],[2.05,.5]], st()), [3.5,0,0], [8,0,0], true);
    P("2", annX(3.1, 2.05, .2, st()), [8.1,0,0], [14,0,0], true);
    /* 4 arruela de pressão (com dente de trava) e 5 porca M35x1,5 */
    { const s = disc(2.9, 1.78); const o = new THREE.Group(); o.add(mesh(extX(s, .2), st())); o.add(box(.2, .5, .5, st(), .1, 1.65, 0));
      P("4", o, [11.1,0,0], [23,0,0], true); }
    { const o = new THREE.Group(), m = st(); o.add(latheX([[1.75,0],[2.7,0],[2.7,1.8],[1.75,1.8]], m));
      for(let i=0;i<6;i++){ const a = i/6*Math.PI*2; const k = box(1.8, .5, .7, M.dark(), .9, Math.cos(a)*2.55, Math.sin(a)*2.55); k.rotation.x = a; o.add(k); }
      P("5", o, [11.4,0,0], [28,0,0], true); }
    /* 7 vedador (cassete) */
    P("7", latheX([[2.2,0],[4.7,0],[4.7,1.6],[4.3,1.8],[2.5,1.8],[2.2,1.2]], M.rubber()), [13.6,0,0], [35,0,0], true);
  }});
