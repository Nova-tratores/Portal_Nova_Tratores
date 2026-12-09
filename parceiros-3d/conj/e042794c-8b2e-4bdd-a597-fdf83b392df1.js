/* integração admissão de ar: proteção contra chuva, mangueiras e tubo do filtro de ar ao turbo */
REG({ id:"e042794c-8b2e-4bdd-a597-fdf83b392df1",
  onde:"Na frente do motor, sob o capô: liga o filtro de ar (colocado horizontalmente em frente ao radiador, p. 150) ao turbocompressor no lado direito; a proteção contra chuva fica na entrada vertical do filtro, saindo pelo capô.",
  cam:[-1.2,.8,1.1],
  fonte:"Remoção e instalação do purificador de ar: Manual de Serviço Linha 6000, p. 150. Torque do grampo da mangueira do purificador de ar na tabela da p. 82 (texto da tabela desalinhado na extração; valor lido pela numeração). O filtro de ar em si aparece no desenho, mas não está na lista de peças deste conjunto, por isso não foi modelado.",
  alias:{"5":["6","7","8","9"]},
  steps:[
    {t:"Proteção contra chuva", d:"Encaixe a proteção contra chuva (4) na entrada vertical do filtro de ar e aperte a abraçadeira (3).", refs:["4","3"]},
    {t:"Mangueira do filtro", d:"Mangueira redutora (7) na saída do filtro de ar, com a outra abraçadeira de 102 mm (3). Grampo da mangueira do purificador de ar: <em>5 +/- 1</em> Nm (p. 82).", refs:["7","3"]},
    {t:"Tubo ao turbo", d:"Tubo do filtro de ar para o turbocompressor (6) na mangueira (7), com a abraçadeira M80 (9). O conjunto tubo (5) reúne as peças 6, 7, 8 e 9.", refs:["6","9","5"]},
    {t:"Mangueira de entrada do turbo", d:"Conjunto de mangueira (8) entre o tubo (6) e a entrada do turbocompressor: abraçadeira M80 (9) no tubo e braçadeira (1) no turbo.", refs:["8","9","1"]},
    {t:"Conferência", d:"Na troca do purificador o manual manda soltar o grampo da mangueira de admissão e separar a mangueira (p. 150). Depois de montar, confira se não há folga nas abraçadeiras: ar sem filtrar passa por qualquer vazamento.", refs:["3","9","1"]}],
  build(P){
    const zinc = M.zinc();
    /* abraçadeira com eixo na direção d */
    const band = (r, w, d) => { const o = new THREE.Group(); o.add(annX(r+.15, r, w, zinc, -w/2)); o.add(box(w+.2, 1.0, 1.8, zinc, 0, r+.5, 0)); o.add(cylZ(.25, 2.4, zinc, 0, r+.9, 0));
      const g = new THREE.Group(); g.add(o); g.quaternion.setFromUnitVectors(V(1,0,0), V(...d).normalize()); return g; };
    const IN = [0, 12, -7], OUT = [0, 12, 7];
    /* proteção contra chuva (4) */
    { const o = new THREE.Group(), m = M.plastic();
      o.add(lathe([[5.2,0],[5.2,14],[5.0,14],[5.0,0]], m, 40));
      const cap = mesh(extY(rrect(18, 13, 3), 7, .6), m); cap.position.y = 14.5; o.add(cap);
      const lip = mesh(extY(rrect(19, 14, 3.3), .6), m); lip.position.y = 14; o.add(lip);
      for(let k=-2;k<=2;k++) o.add(box(.4, 4, 14.2, M.dark(), k*3, 17.5, 0));
      [-1,1].forEach(s=>o.add(box(1.0, 9, .6, m, 0, 9.5, s*5.2)));
      P("4", o, IN, [0,14,-8]); }
    P("3", band(5.25, 1.4, [0,1,0]), [IN[0], IN[1]+1.5, IN[2]], [0,5,-8]);
    /* mangueira redutora (7) */
    { const o = new THREE.Group(), m = M.rubber();
      o.add(lathe([[5.1,0],[5.4,0],[5.4,4],[4.6,7],[3.95,10],[3.95,14],[3.65,14],[3.65,10],[4.3,7],[5.1,4],[5.1,0]], m, 40));
      [2.5, 4.2, 10.5].forEach(y=>{ const t = torus(y<5?5.45:4.0, .18, m); t.position.y = y; o.add(t); });
      P("7", o, OUT, [0,8,0]); }
    P("3", band(5.45, 1.4, [0,1,0]), [OUT[0], OUT[1]+1.6, OUT[2]], [0,3,0]);
    P("9", band(4.0, 1.2, [0,1,0]), [OUT[0], OUT[1]+12, OUT[2]], [0,14,0]);
    /* tubo do filtro de ar ao turbo (6) */
    const T6 = [[0,21,7],[0,30,7],[3,37,6],[14,41,3],[32,43,-2],[48,44,-6]];
    { const o = new THREE.Group(), m = M.color(0x9aa1a4,.45,.45); const C = T6[0];
      o.add(tube(T6.map(p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]]), 3.6, m, 90));
      const bead = mesh(new THREE.TorusGeometry(3.65, .25, 10, 40), m); bead.position.set(46-C[0], 43.8-C[1], -5.5-C[2]); bead.quaternion.setFromUnitVectors(V(0,0,1), V(16,1,-4).normalize()); o.add(bead);
      const b0 = torus(3.65, .25, m); b0.position.set(0, 1.5, 0); o.add(b0);
      P("6", o, C, [0,22,0]); }
    /* mangueira de entrada do turbo (8) */
    const T8 = [[45,43.9,-5.3],[52,44.2,-7],[60,43,-10],[67,38,-14],[71,32,-16]];
    { const o = new THREE.Group(), m = M.hose(); const C = T8[0];
      o.add(tube(T8.map(p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]]), 4.1, m, 70));
      P("8", o, C, [17,26,-4]); }
    P("9", band(4.15, 1.2, [1,0,-.25]), [46.6,44,-5.7], [8,24,-2]);
    P("1", band(4.2, 1.2, [.5,-1,-.3]), [70.2,33.4,-15.6], [24,20,-8]);
  }});
