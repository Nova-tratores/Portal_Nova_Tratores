/* Junta Universal Dupla — 6075 P1 (6075G21), eixo dianteiro 4WD do tipo Carraro */
REG({ id:"8ea3d18c-d67c-4db1-bed3-30f7432112f4", modelo:"P1",
  onde:"Dentro da viga do eixo dianteiro 4WD, dos dois lados: o semieixo sai do diferencial, passa pela junta universal dupla na altura dos pinos mestres e o semieixo do lado da roda entra estriado no cubo.",
  cam:[.7,.6,1.2],
  fonte:"Desenho 6075G21 do catálogo P1 (eixo do tipo Carraro). Manual de Serviço Linha 6000, Eixo dianteiro 4WD Carraro: anel de bloqueio e arruelas na ponta da junta dupla, removidos empurrando a junta para o lado do cubo, p. 492; na montagem, arruelas e anel de bloqueio na ponta estriada e junta empurrada até o fim, p. 501; junta dupla inserida na viga sem danificar os anéis de vedação, p. 518. Sem torque para estas peças. Medidas estimadas.",
  alias:{"1":["2","3","4","5"]},
  steps:[
    {t:"Junta dupla", d:"A junta universal dupla (1) vem montada: semieixo do lado do diferencial (2), corpo central (3), duas cruzetas (4) com anéis e semieixo do lado da roda (5).", refs:["1","2","3","4","5"]},
    {t:"Na viga", d:"Passe a junta dupla pela viga até o diferencial, com cuidado para não danificar os anéis de vedação (p. 518).", refs:["2"]},
    {t:"Ponta da roda", d:"Com o cubo montado, deslize a arruela de pressão (6) e a arruela (7) na ponta estriada do semieixo (5) (p. 501).", refs:["6","7"]},
    {t:"Anel elástico", d:"Anel elástico (8) no canal da ponta. Confira que ficou bem assentado e empurre a junta dupla até o fim (p. 501).", refs:["8"]}],
  build(P){
    const st = () => M.steel();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 32), 90, 0, 0)); };
    const KZ = 62, H = 3.3;
    const yoke = s => { const o = new THREE.Group(), m = st();
      [1,-1].forEach(k=>{ const e = rbox(4.4, 1.7, 4.8, .7, m); e.position.set(0, k*3.7, s*1.2); o.add(e); o.add(cylY(1.55, 1.8, m, 0, k*3.7, 0)); });
      o.add(latheZ([[0,0],[4.4,0],[4.4,1],[0,1]].map(([r,z])=>[r, s*(z+3.2)]), m));
      return o; };
    const cross = () => { const o = new THREE.Group(), m = st();
      o.add(rbox(2.4, 2.4, 2.4, .5, m)); o.add(cylX(.9, 5.8, m)); o.add(cylY(.9, 5.8, m));
      [1,-1].forEach(k=>{ o.add(cylX(1.3, 1.4, M.dark(), k*3.2, 0, 0)); o.add(cylY(1.3, 1.4, M.dark(), 0, k*3.2, 0));
        o.add(torus(1.2, .1, M.dark(), "x").translateX(k*4)); o.add(torus(1.2, .1, M.dark(), "y").translateY(k*4)); });
      return o; };
    [1,-1].forEach(s=>{ const Z = s*KZ;
      /* 2 semieixo do lado do diferencial */
      { const o = new THREE.Group(), m = st();
        o.add(latheZ([[0,8],[2.1,8],[2.1,18],[2.0,18.4],[2.0,46],[2.7,48.5],[2.7,53],[3.2,53.4],[3.2,57.3],[0,57.3]].map(([r,z])=>[r, s*z]), m));
        const g = mesh(extZ(gearShape(1.85, 2.2, 20), 8, .03), m); g.position.z = s>0 ? 8 : -16; o.add(g);
        const y = yoke(-s); y.position.z = Z - s*H; o.add(y);
        P("2", o, [0,0,0], [0,0,0], true); }
      /* 4 cruzetas */
      P("4", cross(), [0,0,Z - s*H], [0,0,Z - s*(H+8)], true);
      P("4", cross(), [0,0,Z + s*H], [0,0,Z + s*(H+14)], true);
      /* 3 corpo central */
      { const o = new THREE.Group(), m = st();
        o.add(latheZ([[4.7,-2.5],[5.5,-2.5],[5.5,2.5],[4.7,2.5]], m));
        [1,-1].forEach(k=>[1,-1].forEach(e=>{ const b = rbox(1.8, 3.7, 2.7, .5, m); b.position.set(k*4.2, 0, e*H); o.add(b); o.add(cylX(1.45, 1.9, M.dark(), k*4.5, 0, e*H)); }));
        P("3", o, [0,0,Z], [0,0,Z + s*4], true); }
      /* 5 semieixo do lado da roda */
      { const o = new THREE.Group(), m = st();
        const y = yoke(s); y.position.z = Z + s*H; o.add(y);
        o.add(latheZ([[0,4.2],[4.4,4.2],[4.4,7],[3.2,9.5],[2.8,10.5],[2.8,25],[0,25]].map(([r,z])=>[r, s*(KZ+z)]), m));
        const g = mesh(extZ(gearShape(2.8, 3.25, 18), 11, .05), m); g.position.z = s>0 ? KZ+12.5 : -(KZ+23.5); o.add(g);
        P("5", o, [0,0,0], [0,0,s*24], true); }
      /* 6 arruela de pressão, 7 arruela, 8 anel elástico na ponta */
      P("6", annZ(4.3, 2.85, .3, st()), [0,0,s>0 ? KZ+23.6 : -(KZ+23.9)], [0,0,s*(KZ+52)], true);
      { const sh = gearShape(3.9, 4.3, 10); sh.holes.push(circle(0,0,2.85));
        P("7", wrap(mesh(extZ(sh, .25), st())), [0,0,s>0 ? KZ+23.9 : -(KZ+24.15)], [0,0,s*(KZ+56)], true); }
      { const sh = new THREE.Shape(); sh.absarc(0,0,3.3,.3,Math.PI*2-.3,false); sh.absarc(0,0,2.75,Math.PI*2-.3,.3,true);
        P("8", wrap(mesh(extZ(sh, .2), M.dark())), [0,0,s>0 ? KZ+24.3 : -(KZ+24.5)], [0,0,s*(KZ+60)], true); }
    });
  }});
