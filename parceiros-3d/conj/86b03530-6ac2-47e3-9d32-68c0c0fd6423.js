/* Cj. Eixo cruzeta — 6075 P1 (006516527U91), eixo dianteiro 4WD Mahindra */
REG({ id:"86b03530-6ac2-47e3-9d32-68c0c0fd6423", modelo:"P1",
  onde:"Dentro da viga do eixo dianteiro 4WD, dos dois lados: o semieixo sai do diferencial e passa pela junta universal dupla (duas cruzetas) na altura dos pinos mestres; a ponta de eixo estriada leva a força até o cubo.",
  cam:[.7,.6,1.2],
  fonte:"Desenho 006516527U91 do catálogo P1. Manual de Serviço Linha 6000, Eixo dianteiro 4WD Mahindra: haste da junta universal dupla (DUJ) com distribuidor, p. 424; DUJ inserida até o fim no conjunto cubo + articulação + coroa, espaçador de travamento e anel de pressão, p. 426 e 440; na montagem, girar a haste de entrada para casar os dentes da DUJ com a engrenagem do diferencial, p. 434. Sem torque para estas peças. As quantidades do catálogo para a cruzeta (2) e a articulação (4) parecem trocadas em relação ao desenho, que mostra 2 cruzetas e 1 articulação por lado; foi modelado como o desenho. Medidas estimadas.",
  alias:{"6":["2","3","4"]},
  steps:[
    {t:"Cruzetas", d:"Encaixe as cruzetas (2) nos garfos do semieixo (5) e da ponta de eixo (1). O kit junta universal (6) traz cruzetas, articulação e graxeiro.", refs:["2","5","1","6"]},
    {t:"Articulação", d:"Una as duas cruzetas pela articulação da cruzeta (3), formando a junta dupla.", refs:["3"]},
    {t:"Graxeiro", d:"Pino graxeiro (4) na articulação; engraxe até sair graxa nova.", refs:["4"]},
    {t:"No eixo", d:"Passe o semieixo pela viga girando a haste de entrada para casar o estriado com o diferencial (p. 434). Insira a ponta de eixo até o fim no cubo e trave com o espaçador e o anel de pressão (p. 426).", refs:["5","1"]}],
  build(P){
    const st = () => M.steel();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 32), 90, 0, 0)); };
    const KZ = 62, H = 3.2;   /* centro da junta em ±KZ; cruzetas a ±H dele */
    /* garfo: orelhas nos dois lados do eixo y (u = direção para a cruzeta) */
    const yoke = (s, axisY) => { const o = new THREE.Group(), m = st();
      [1,-1].forEach(k=>{ const e = rbox(axisY ? 4.2 : 1.6, axisY ? 1.6 : 4.2, 4.6, .6, m); e.position.set(axisY ? 0 : k*3.6, axisY ? k*3.6 : 0, s*1.2); o.add(e);
        o.add(axisY ? cylY(1.5, 1.7, m, 0, k*3.6, 0) : cylX(1.5, 1.7, m, k*3.6, 0, 0)); });
      o.add(latheZ([[0,0],[4.2,0],[4.2,1],[0,1]].map(([r,z])=>[r, s*(z+3.1)]), m));
      return o; };
    const cross = axisY => { const o = new THREE.Group(), m = st();
      o.add(rbox(2.4, 2.4, 2.4, .5, m));
      o.add(cylX(.9, 5.6, m)); o.add(cylY(.9, 5.6, m));
      [1,-1].forEach(k=>{ o.add(cylX(1.3, 1.4, M.dark(), k*3.1, 0, 0)); o.add(cylY(1.3, 1.4, M.dark(), 0, k*3.1, 0)); });
      return o; };
    [1,-1].forEach(s=>{ const Z = s*KZ;
      /* 5 semieixo (lado do diferencial) com garfo */
      { const o = new THREE.Group(), m = st();
        o.add(latheZ([[0,9],[2.1,9],[2.1,10.5],[2.0,10.8],[2.0,46],[2.6,48],[2.6,52],[3.1,52.4],[3.1,57.4],[0,57.4]].map(([r,z])=>[r, s*z]), m));
        const g = mesh(extZ(gearShape(1.85, 2.15, 18), 1.4, .03), m); g.position.z = s>0 ? 9 : -10.4; o.add(g);
        const y = yoke(-s, true); y.position.z = Z - s*H; o.add(y);
        P("5", o, [0,0,0], [0,0,0], true); }
      /* 2 cruzetas */
      P("2", cross(), [0,0,Z - s*H], [0,0,Z - s*(H+8)], true);
      P("2", cross(), [0,0,Z + s*H], [0,0,Z + s*(H+14)], true);
      /* 3 articulação da cruzeta (corpo central com garfos em X) */
      { const o = new THREE.Group(), m = st();
        o.add(latheZ([[4.6,-2.4],[5.4,-2.4],[5.4,2.4],[4.6,2.4]], m));
        [1,-1].forEach(k=>[1,-1].forEach(e=>{ const b = rbox(1.8, 3.6, 2.6, .5, m); b.position.set(k*4.1, 0, e*H); o.add(b); o.add(cylX(1.45, 1.9, M.dark(), k*4.4, 0, e*H)); }));
        o.add(cylY(1, 1.4, m, 0, 5.4, 0));
        P("3", o, [0,0,Z], [0,0,Z + s*4], true); }
      /* 4 pino graxeiro */
      P("4", wrap(cylY(.3, 1.1, M.brass(), 0, .55, 0), hexY(.45, .45, M.brass())), [0,6.1,Z], [0,14,Z + s*4], true);
      /* 1 ponta de eixo (lado da roda) com garfo e estriado */
      { const o = new THREE.Group(), m = st();
        const y = yoke(s, true); y.position.z = Z + s*H; o.add(y);
        o.add(latheZ([[0,4.1],[4.2,4.1],[4.2,7],[3.1,10],[2.6,11],[2.6,22],[0,22]].map(([r,z])=>[r, s*(KZ+z)]), m));
        const g = mesh(extZ(gearShape(2.6, 3.05, 16), 8, .05), m); g.position.z = s>0 ? KZ+13 : -(KZ+21); o.add(g);
        P("1", o, [0,0,0], [0,0,s*24], true); }
    });
  }});
