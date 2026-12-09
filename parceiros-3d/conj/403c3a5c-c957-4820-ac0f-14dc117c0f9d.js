/* Estrutura de Proteção (ROPS) — 6075 P1 (6075G92) */
REG({ id:"403c3a5c-c957-4820-ac0f-14dc117c0f9d", modelo:"P1",
  onde:"Atrás do assento do operador: duas colunas pretas que sobem das trombetas do eixo traseiro pelo lado de dentro dos para-lamas (entre o pneu e o posto), dobradiça a meia altura e o arco de cima com os cantos arredondados; o toldo preto é montado em cima do arco.",
  cam:[1,.45,1.1],
  fonte:"Desenho 6075G92 do catálogo P1. A figura não tem peças cadastradas no Portal: o conjunto inteiro (arco superior, colunas, bases, suportes, parafusos, pino e trava da articulação) aparece sob a ref única 1. O manual não cobre a ROPS: passos na ordem do desenho. Medidas estimadas pelas fotos do 6075 com toldo e pela ficha técnica (altura máxima 2700 mm até o teto): colunas a 98 cm entre centros (z ±49, por dentro dos para-lamas, que começam em z ±55), 10 cm atrás do centro do eixo traseiro (x 232), arco a 2,52 m do chão. Desenhado nas coordenadas do trator.",
  steps:[
    {t:"Suportes no eixo", d:"Prenda os suportes de base (nº 8 e 17 do desenho) nas carcaças do eixo traseiro com os parafusos (nº 10).", refs:["1"]},
    {t:"Colunas", d:"Apoie as colunas esquerda (nº 5) e direita (nº 13) nos suportes; parafusos (nº 9, 15), arruelas (nº 7, 16) e porcas (nº 6). O manual não traz torque.", refs:["1"]},
    {t:"Arco superior", d:"Encaixe o arco (nº 1) nas articulações das colunas, com os pinos da dobradiça (nº 2 a 4).", refs:["1"]},
    {t:"Trava do arco", d:"Com o arco em pé, passe o pino de trava (nº 11) e prenda com a presilha (nº 12). Só dobre o arco para passar em lugar baixo e volte a travar em seguida: com o arco dobrado a ROPS não protege.", refs:["1"]},
    {t:"Cinto e acessórios", d:"Recoloque o suporte (nº 14) e confira o cinto de segurança: a ROPS só protege com o cinto afivelado.", refs:["1"]}],
  build(P){
    const pt = M.color(0x1f2224, .35, .45), zn = M.zinc(), ZP = 49, XP = 232, YH = 205, YT = 252, YBASE = 93, TW = 8, TD = 6, RC = 12;
    /* arco superior (nº 1): tubo retangular da dobradiça até o alto, com os cantos arredondados */
    { const o = new THREE.Group();
      [1,-1].forEach(s=>{ const up = rbox(TW, YT-RC-YH-4, TD, 1.2, pt); up.position.set(XP, (YT-RC+YH+4)/2, s*ZP); o.add(up); });
      const cross = rbox(TW, TD, 2*(ZP-RC), 1.2, pt); cross.position.set(XP, YT, 0); o.add(cross);
      [1,-1].forEach(s=>{ const c = mesh(new THREE.TorusGeometry(RC, TD/2, 8, 12, Math.PI/2), pt); c.position.set(XP, YT-RC, s*(ZP-RC)); c.rotation.y = s>0 ? -Math.PI/2 : Math.PI/2; o.add(c); });
      /* suportes do toldo em cima do arco */
      [1,-1].forEach(s=>{ o.add(box(10, 4, 4, pt, XP, YT+4.5, s*30)); o.add(box(26, 1, 6, pt, XP, YT+6.8, s*30)); });
      P("1", o, [0,0,0], [0,40,0]); }
    /* colunas (nº 5 e 13): da base até a dobradiça, com as abas da articulação */
    [-ZP, ZP].forEach(z=>{ const o = new THREE.Group();
      const up = rbox(TW, YH-YBASE-6, TD, 1.2, pt); up.position.set(XP, (YH+YBASE+6)/2, z); o.add(up);
      /* reforços da base */
      [-1,1].forEach(k=>{ const g = mesh(extZ(poly([[XP-10,YBASE+1.6],[XP+10,YBASE+1.6],[XP+4,YBASE+16],[XP-4,YBASE+16]]), .6), pt); g.position.z = z + k*(TD/2) - (k>0?0:.6); o.add(g); });
      /* abas da articulação, pino da dobradiça e da trava */
      [-1,1].forEach(k=>{ const e = mesh(extZ(rrect(12, 14, 2, XP, YH+2), .8), pt); e.position.z = z + k*(TD/2+.4) - .4; o.add(e); });
      o.add(cylZ(1.1, TD+3, zn, XP-2, YH+5, z)); o.add(cylZ(.8, TD+3, zn, XP+3, YH-1, z));
      P("1", o, [0,0,0], [0,0,z>0?18:-18]); });
    /* chapas de base nas trombetas (nº 8 e 17) com os parafusos */
    [-ZP, ZP].forEach(z=>{ const o = new THREE.Group();
      o.add(mesh(extY(rrect(26, 16, 1.5, XP-4, -z), 1.6, .1), pt).translateY(YBASE));
      o.add(mesh(extZ(poly([[XP-16,YBASE],[XP+8,YBASE],[XP+8,YBASE-12],[XP-12,YBASE-12]]), 1), M.dark()).translateZ(z + (z>0?-TD/2-1:TD/2)));
      [[-14,-5],[6,-5],[-14,5],[6,5]].forEach(([dx,dz])=>{ const n = nut(V(0,1,0), .8, 1.3, zn); n.position.set(XP+dx, YBASE+2.2, z+dz); o.add(n); });
      P("1", o, [0,0,0], [0,-24,0]); });
    /* pino de trava (nº 11) e presilha (nº 12) na dobradiça esquerda */
    { const o = new THREE.Group(); o.add(cylZ(.8, 12, zn)); o.add(torus(2, .3, zn, "x").translateZ(7));
      P("1", o, [XP+3,YH-1,ZP], [-20,10,10]); }
    /* suporte do cinto (nº 14) */
    P("1", wrap(rbox(4,4,3,.6,M.dark()), bolt(V(-1,0,0), .5, 3, zn, .9)), [XP-5,150,ZP-5], [10,0,-10]);
  }});
