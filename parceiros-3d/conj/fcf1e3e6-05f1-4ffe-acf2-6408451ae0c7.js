/* Conjunto pinhão e diferencial (coroa e pinhão do eixo dianteiro) — 6075 P1 (6075CR03) */
REG({ id:"fcf1e3e6-05f1-4ffe-acf2-6408451ae0c7", modelo:"P1",
  onde:"Dentro da carcaça central do eixo dianteiro 4WD: pinhão cônico entrando por trás e coroa presa na caixa do diferencial, com os rolamentos, o espaçador deformável, a porca e o vedador do pinhão.",
  cam:[.8,.6,1.2],
  fonte:"Desenho 6075CR03 do catálogo P1. Ordem pelo Manual de Serviço Linha 6000, capítulo Carraro, grupo pinhão, p. 545-555: calço com o chanfro contra a cabeça do pinhão (faixa 2,5 a 3,4 mm, p. 550), espaçador deformável e porca novos (p. 547), aperto da porca 15° + 20° por vez medindo a pré-carga (p. 552), calafetar a porca (p. 555). Dados do eixo (p. 451): pré-carga dos rolamentos do pinhão 107,8 a 161,3 N, torque de giro 1,6 a 2,4 Nm, folga coroa/pinhão 0,15 a 0,30 mm. Vedador: p. 512. Coroa e pinhão são vendidos juntos (o manual manda trocar os dois, p. 461).",
  numDesenho:{},
  steps:[
    {t:"Calços", d:"Escolha o calço do kit (6) pela medição e coloque-o no pinhão com o chanfro contra a cabeça (p. 549-550).", refs:["6"]},
    {t:"Rolamento interno", d:"Prense o rolamento interno (7) no pinhão (1) (p. 550).", refs:["7","1"]},
    {t:"Espaçador deformável", d:"Arruela (4), espaçador deformável novo (5) e arruela (4) (p. 546-547).", refs:["4","5"]},
    {t:"Rolamento externo", d:"Pinhão na caixa e rolamento externo (7) empurrado no eixo (p. 551).", refs:["7"]},
    {t:"Porca castelo", d:"Arruela trava (2) e porca castelo M35x1,5 nova (3). Aperte 15° + 20° por vez até a pré-carga de <em>107,8 a 161,3 N</em> (ou <em>1,6 a 2,4 Nm</em> de giro) e calafete (p. 451, 552-555).", refs:["2","3"]},
    {t:"Vedador e coroa", d:"Vedador (8) novo (p. 512). A coroa vai na caixa do diferencial; folga coroa/pinhão <em>0,15 a 0,30 mm</em> (p. 451).", refs:["8"]}],
  build(P){
    const st = M.steel(), dk = M.dark();
    const taper = (rIn, rOut, w, flip) => { const o = new THREE.Group();
      o.add(annX(rOut, rOut*.86, w*.55, st, -w*.275)); o.add(annX(rIn*1.22, rIn, w, st, -w/2));
      for(let k=0;k<14;k++){ const t = k/14*Math.PI*2, r = (rIn*1.22 + rOut*.86)/2;
        const c = mesh(new THREE.CylinderGeometry(.35, .45, w*.7, 8).rotateZ(flip ? Math.PI/2 : -Math.PI/2), dk); c.position.set(0, Math.cos(t)*r, Math.sin(t)*r); o.add(c); }
      return o; };
    /* 1 pinhão + coroa */
    { const o = new THREE.Group();
      /* pinhão: cabeça cônica para a frente (-X) */
      const head = new THREE.Shape(); const N = 11;
      const pin = new THREE.Group();
      for(let k=0;k<N;k++){ const t = k/N*Math.PI*2; const tooth = mesh(new THREE.BoxGeometry(4, .9, .7), st);
        tooth.position.set(-4.6, Math.cos(t)*3.1, Math.sin(t)*3.1); tooth.rotation.x = -t; tooth.rotation.z = 0; pin.add(tooth); }
      pin.add(mesh(new THREE.CylinderGeometry(2.0, 3.4, 4, 24).rotateZ(Math.PI/2), st)); pin.children[pin.children.length-1].position.x = -4.6;
      pin.add(cylX(2.3, 4, st, -1.2)); pin.add(cylX(1.95, 6, st, 4)); pin.add(cylX(1.75, 6, st, 10));
      const spl = mesh(extX(gearShape(1.55, 1.75, 22), 4), st); spl.position.x = 13; pin.add(spl);
      o.add(pin);
      /* coroa: anel cônico com furos, no lado esquerdo (+Z) */
      const crown = new THREE.Group();
      crown.add(mesh(new THREE.LatheGeometry([[6.2,0],[11.6,0],[12.6,1.5],[12.6,2.6],[6.2,2.6]].map(([r,y])=>new THREE.Vector2(r,y)), 64).rotateX(-Math.PI/2), st));
      for(let k=0;k<40;k++){ const t = k/40*Math.PI*2; const tt = box(.55, .7, 2.2, st, 0,0,0); tt.position.set(Math.cos(t)*12.1, Math.sin(t)*12.1, -1.6); tt.rotation.z = t; crown.add(tt); }
      for(let k=0;k<12;k++){ const t = k/12*Math.PI*2; crown.add(cylZ(.6, .1, dk, Math.cos(t)*8.2, Math.sin(t)*8.2, .05)); }
      crown.position.set(-16.6, 0, 6); o.add(crown);
      P("1", o, [0,0,0], [0,0,0]); }
    P("6", annX(2.9, 2.3, .26, st, 0), [-2.9, 0, 0], [-4, 0, -6]);
    P("7", taper(2.3, 4.6, 2.6, false), [-1.4, 0, 0], [0, 0, -8]);
    P("4", annX(2.7, 1.95, .2, st, 0), [.4, 0, 0], [4, 0, -8]);
    P("5", mesh(new THREE.LatheGeometry([[1.95,0],[2.4,0],[2.4,.6],[2.8,1.2],[2.8,1.8],[2.4,2.4],[2.4,3],[1.95,3]].map(([r,y])=>new THREE.Vector2(r,y)), 36).rotateZ(-Math.PI/2), st), [.7, 0, 0], [8, 0, -8]);
    P("4", annX(2.7, 1.95, .2, st, 0), [3.8, 0, 0], [12, 0, -8]);
    P("7", taper(1.95, 4.0, 2.3, true), [5.3, 0, 0], [16, 0, -8]);
    { const s = new THREE.Shape(); s.absarc(0,0,2.6,0,Math.PI*2,false); s.holes.push(circle(0,0,1.78));
      const o = new THREE.Group(); o.add(mesh(extX(s, .2), st)); o.add(box(.2, .6, .5, st, .1, 1.6, 0)); P("2", o, [6.7, 0, 0], [20, 0, -8]); }
    { const o = new THREE.Group(); o.add(mesh(extX(gearShape(2.4, 2.8, 8, 1.75), 1.4, .05), st)); P("3", o, [7.0, 0, 0], [24, 0, -8]); }
    { const o = new THREE.Group(); o.add(annX(4.4, 2.6, 1.4, M.rubber(), 0)); o.add(annX(4.42, 3.9, 1.2, st, .1)); P("8", o, [9.0, 0, 0], [30, 0, -8]); }
  }});
