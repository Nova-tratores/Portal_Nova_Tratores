/* Conjunto Vigia — 6075 P1 (6075G89) */
REG({ id:"9b0483e9-dfa1-49a6-807c-f27137d7b71a", modelo:"P1",
  onde:"Console da coluna de direção (capô traseiro em volta do painel e da coluna), à frente do operador. Só a porca de fixação tem cadastro no Portal.",
  cam:[1,.8,.9],
  fonte:"Desenho 6075G89 do catálogo P1 (console da coluna de direção, alças, tampas e grade). Das peças do desenho, só a porca flangeada M10 (A1) está cadastrada no Portal para esta figura; as carcaças e tampas do desenho não têm ref aqui e por isso não foram modeladas (a regra é uma ref do catálogo por peça). Não foi possível dizer com certeza qual bolinha do desenho é essa porca. O manual não cobre este conjunto: passos simples na ordem do desenho.",
  steps:[
    {t:"Console no lugar", d:"Com o console da coluna de direção apoiado no suporte, alinhe os prisioneiros M10 nos furos.", refs:["A1"]},
    {t:"Porca flangeada", d:"Rosqueie a porca flangeada M10 (A1) e aperte. O manual não traz torque.", refs:["A1"]},
    {t:"Conferência", d:"Confira se o console não encosta na coluna de direção ao girar o volante.", refs:["A1"]}],
  build(P){
    const zn = M.zinc();
    const o = new THREE.Group();
    const hex = hexY(1.65, 1.1, zn); hex.position.y = .55 + .25; o.add(hex);
    const fl = lathe([[.85,0],[2.15,0],[2.15,.12],[1.7,.32],[.85,.32]], zn, 40); o.add(fl);
    /* rosca (anel interno escuro) */
    o.add(torus(.82, .08, M.dark(), "y").translateY(1.36));
    P("A1", o, [0,0,0], [0,6,0]);
  }});
