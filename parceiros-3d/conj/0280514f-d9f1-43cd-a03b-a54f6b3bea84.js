/* Articulação dupla (semiárvores com junta dupla) — 6075 P1 (FIG90) */
REG({ id:"0280514f-d9f1-43cd-a03b-a54f6b3bea84", modelo:"P1",
  onde:"Dentro do eixo dianteiro 4WD, dos dois lados: semiárvore que sai do diferencial e passa pela junta dupla (cardã duplo) na altura dos pinos mestres, levando força até o cubo da roda.",
  cam:[.7,.6,1.2],
  fonte:"Desenho FIG90 do catálogo P1 (a viga do eixo desenhada não é peça desta lista). Os códigos das peças são de um eixo diferente dos dois que o Manual de Serviço Linha 6000 traz (Mahindra e Carraro); não há página própria. Passos na ordem do desenho; procedimento parecido no eixo Carraro: anéis de vedação engraxados na viga e cuidado para não danificá-los ao passar a junta dupla, p. 514-518; p. 492 e 501 (anel de bloqueio na ponta estriada, empurrar a junta dupla até o fim) e p. 496 (bucha e anel de vedação). Sem torques. A articulação da cruzeta (10) é o conjunto completo das peças 11 a 16. Comprimento da semiárvore estimado pela bitola dianteira.",
  alias:{"10":["11","12","13","14","15","16"]},
  steps:[
    {t:"Viga do eixo", d:"Em cada lado da viga: bucha (96), retentor (76), retentor (80) e chapa de proteção (90).", refs:["96","76","80","90"]},
    {t:"Junta dupla", d:"Garfo duplo (11) com as duas cruzetas (15) presas pelos anéis elásticos (16); garfo comprido (13) e garfo curto (14). Pinos graxeiros (12) no garfo duplo.", refs:["10","11","15","16","13","14","12"]},
    {t:"Semiárvore no eixo", d:"Passe a articulação (10) pela viga com cuidado para não cortar os retentores; encaixe as estrias no diferencial.", refs:["10"]},
    {t:"Ponta externa", d:"Retentor (60), anel de segurança (40), rolamento de esferas (30) e anéis de segurança (50 e 20) bem assentados nas ranhuras.", refs:["60","40","30","50","20"]}],
  build(P){
    const st = () => M.steel(), zinc = M.zinc();
    const J = 62;
    const yoke = (dz, earsX) => { const o = new THREE.Group(), m = st();
      o.add(cylZ(3.2, 2.6, m, 0, 0, 0));
      [1,-1].forEach(u=>{ const e = rbox(earsX ? 2 : 4.2, earsX ? 4.2 : 2, 5, .6, m); e.position.set(earsX ? u*3.4 : 0, earsX ? 0 : u*3.4, dz*3.2); o.add(e); });
      return o; };
    const cross = () => { const o = new THREE.Group(), m = st();
      o.add(cylX(.9, 6.2, m)); o.add(cylY(.9, 6.2, m)); o.add(sphere(1.5, m));
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{ const c = a ? cylX(1.3, 1.4, m, a*3.4, 0, 0) : cylY(1.3, 1.4, m, 0, b*3.4, 0); o.add(c); });
      return o; };
    [1,-1].forEach(s=>{
      const Z = s*J;
      /* garfo comprido (13): semiárvore do diferencial até a junta */
      { const o = new THREE.Group(), m = st();
        const sp = mesh(extZ(gearShape(1.8, 2.05, 24), 6, .03), m); sp.position.z = s>0 ? -48 : 42; o.add(sp);
        o.add(cylZ(2.1, 40, m, 0, 0, -s*24)); o.add(cylZ(2.6, 3, m, 0, 0, -s*5.5));
        const y = yoke(s, false); y.position.z = -s*4.6; if(s<0) y.rotation.y = Math.PI; o.add(y);
        P("13", o, [0,0,Z], [0,0,Z]); }
      /* garfo duplo (11) */
      { const o = new THREE.Group(), m = st();
        o.add(rbox(10.6, 10.6, 6.4, 2.2, m));
        [1,-1].forEach(u=>{ o.add(box(2, 4.2, 2.6, m, u*3.4, 0, -3.4)); o.add(box(2, 4.2, 2.6, m, u*3.4, 0, 3.4)); });
        P("11", o, [0,0,Z], [0,12,Z]); }
      [1,-1].forEach(u=>P("12", wrap(cylY(.25, .8, M.brass(), 0, .4, 0), hexY(.4, .4, M.brass())), [0,5.4,Z+u*1.4], [0,20,Z+u*3]));
      /* cruzetas (15) e anéis (16) */
      [-1,1].forEach(u=>{ const cz = Z + u*3.6;
        const c = cross(); P("15", c, [0,0,cz], [0,12,cz+u*6]);
        [[4.2,0,"x"],[-4.2,0,"x"],[0,4.2,"y"],[0,-4.2,"y"]].forEach(([x,y,ax])=>P("16", torus(1.15, .1, zinc, ax), [x,y,cz], [x*1.5,12+y*1.5,cz+u*6])); });
      /* garfo curto (14): ponta para o cubo */
      { const o = new THREE.Group(), m = st();
        const y = yoke(-s, false); y.position.z = s*4.6; if(s<0) y.rotation.y = Math.PI; o.add(y);
        o.add(cylZ(2.9, 6, m, 0, 0, s*9)); o.add(cylZ(2.5, 4, m, 0, 0, s*14));
        const sp = mesh(extZ(gearShape(2.05, 2.35, 26), 4, .03), m); sp.position.z = s>0 ? 16 : -20; o.add(sp);
        P("14", o, [0,0,Z], [0,0,Z+s*10]); }
      /* ponta externa */
      P("60", wrap(annZ(4.2, 2.9, 1.2, M.rubber(), 0, 0, -.6), annZ(4.2, 3.9, 1.2, st(), 0, 0, -.6)), [0,0,Z+s*11], [0,0,Z+s*26]);
      P("40", torus(4.4, .14, M.dark(), "z"), [0,0,Z+s*12], [0,0,Z+s*30]);
      P("30", wrap(annZ(4.25, 3.6, 1.6, st(), 0, 0, -.8), annZ(3.2, 2.5, 1.6, st(), 0, 0, -.8), annZ(3.6, 3.2, 1.3, M.dark(), 0, 0, -.65)), [0,0,Z+s*13.4], [0,0,Z+s*34]);
      P("50", torus(2.55, .13, M.dark(), "z"), [0,0,Z+s*14.6], [0,0,Z+s*38]);
      P("20", torus(2.55, .13, M.dark(), "z"), [0,0,Z+s*17.2], [0,0,Z+s*42]);
      /* lado da viga */
      P("96", wrap(annZ(2.9, 2.15, 4, M.bronze(), 0, 0, -2)), [0,0,s*48], [0,-12,s*36]);
      P("76", wrap(annZ(3.6, 2.15, 1.2, M.rubber(), 0, 0, -.6), annZ(3.6, 3.3, 1.2, st(), 0, 0, -.6)), [0,0,s*51], [0,-12,s*40]);
      P("80", wrap(annZ(3.6, 2.15, .9, M.rubber(), 0, 0, -.45)), [0,0,s*52.2], [0,-12,s*44]);
      P("90", wrap(annZ(4.2, 2.2, .3, zinc, 0, 0, -.15)), [0,0,s*53], [0,-12,s*48]);
    });
  }});
