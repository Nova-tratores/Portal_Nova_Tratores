/* Cj. pinhão e diferencial (peças do pinhão) — 6075 P1 (6075G19) */
REG({ id:"d97f587b-df3e-4fbf-a807-7c4763ee935e", modelo:"P1",
  onde:"Na entrada do eixo dianteiro 4WD, atrás da carcaça central: rolamentos, espaçador deformável, porca e vedador do eixo do pinhão, que recebe o cardã vindo da transmissão.",
  cam:[.8,.55,1.2],
  fonte:"Desenho 6075G19 do catálogo P1. O par coroa e pinhão (nº 1 do desenho) não tem peça cadastrada neste conjunto e não foi modelado; as peças aparecem na posição em volta do eixo do pinhão. Ordem pelo Manual de Serviço Linha 6000, capítulo Carraro, grupo pinhão, p. 545-555: calço escolhido entre 2,5 e 3,4 mm com o chanfro contra a cabeça do pinhão (p. 550), espaçador deformável e porca sempre novos (p. 547), aperto da porca de 15° + 20° por vez medindo a pré-carga (p. 552), porca calafetada no fim (p. 555). Pré-carga dos rolamentos do pinhão 107,8 a 161,3 N; torque de giro 1,6 a 2,4 Nm (p. 451, valores do eixo Carraro: conferir). Vedador do pinhão: p. 512.",
  numDesenho:{},
  steps:[
    {t:"Calço", d:"Escolha o calço (8) pela medição (faixa de 2,5 a 3,4 mm) e coloque-o no eixo do pinhão com o chanfro contra a cabeça (p. 549-550).", refs:["8"]},
    {t:"Rolamento interno", d:"Prense o rolamento interno (6) no pinhão (p. 550).", refs:["6"]},
    {t:"Espaçador deformável", d:"Arruela (2), espaçador deformável novo (3) e outra arruela (2) (p. 546-547).", refs:["2","3"]},
    {t:"Rolamento externo", d:"Pinhão na caixa e rolamento externo (6) empurrado no eixo (p. 551).", refs:["6"]},
    {t:"Porca", d:"Arruela de pressão (4) e porca de trava M35x1,5 nova (5). Aperte 15° + 20° por vez medindo a pré-carga: <em>107,8 a 161,3 N</em> ou <em>1,6 a 2,4 Nm</em> de giro (p. 552-555 e p. 451, conferir). Calafete a porca.", refs:["4","5"]},
    {t:"Vedador", d:"Vedador (7) novo na caixa, com a ferramenta (p. 512).", refs:["7"]}],
  build(P){
    const st = M.steel(), dk = M.dark();
    const taper = (rIn, rOut, w, flip) => { const o = new THREE.Group();
      o.add(mesh(new THREE.CylinderGeometry(rOut, rOut, w*.55, 40, 1, true).rotateZ(-Math.PI/2), M.color(0xa9b0b4,.75,.35)));
      const cup = annX(rOut, rOut*.86, w*.55, st, -w*.275); o.add(cup);
      o.add(annX(rIn*1.22, rIn, w, st, -w/2));
      const N = 14; for(let k=0;k<N;k++){ const t = k/N*Math.PI*2, r = (rIn*1.22 + rOut*.86)/2;
        const c = mesh(new THREE.CylinderGeometry(.35, .45, w*.7, 8).rotateZ(flip ? Math.PI/2 : -Math.PI/2), dk); c.position.set(0, Math.cos(t)*r, Math.sin(t)*r); o.add(c); }
      return o; };
    /* eixo do pinhão ao longo de X; cabeça para a frente (-X), estrias para trás (+X) */
    P("8", annX(2.9, 2.25, .26, st, 0), [-1.6, 0, 0], [-6, 0, 0]);
    P("6", taper(2.25, 4.6, 2.6, false), [0, 0, 0], [-2, 0, 0]);
    P("2", annX(2.7, 1.95, .2, st, 0), [2.0, 0, 0], [4, 0, 0]);
    { const o = new THREE.Group(); o.add(mesh(new THREE.LatheGeometry([[1.95,0],[2.4,0],[2.4,.6],[2.8,1.2],[2.8,1.8],[2.4,2.4],[2.4,3],[1.95,3]].map(([r,y])=>new THREE.Vector2(r,y)), 36).rotateZ(-Math.PI/2), st));
      P("3", o, [2.3, 0, 0], [8, 0, 0]); }
    P("2", annX(2.7, 1.95, .2, st, 0), [5.4, 0, 0], [12, 0, 0]);
    P("6", taper(1.9, 4.0, 2.3, true), [6.9, 0, 0], [16, 0, 0]);
    { const s = new THREE.Shape(); s.absarc(0,0,2.6,0,Math.PI*2,false); s.holes.push(circle(0,0,1.78));
      const o = new THREE.Group(); o.add(mesh(extX(s, .2), st)); o.add(box(.2, .6, .5, st, .1, 1.6, 0));
      P("4", o, [8.3, 0, 0], [20, 0, 0]); }
    { const o = new THREE.Group(); o.add(mesh(extX(gearShape(2.4, 2.8, 8, 1.75), 1.4, .05), st)); o.add(annX(2.45, 1.75, .3, st, 1.4));
      P("5", o, [8.6, 0, 0], [24, 0, 0]); }
    { const o = new THREE.Group(); o.add(annX(4.4, 2.6, 1.4, M.rubber(), 0)); o.add(annX(4.42, 3.9, 1.2, st, .1));
      P("7", o, [10.6, 0, 0], [30, 0, 0]); }
  }});
