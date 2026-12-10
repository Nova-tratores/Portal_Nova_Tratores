/* eixo oscilante do levante, cilindro e braços de levante */
REG({ id:"230e3be7-c0d1-4a04-8408-03ce82ac81f9",
  onde:"No compartimento do levante hidráulico, em cima da carcaça traseira: eixo oscilante atravessado de um lado ao outro, cilindro à frente dele e os braços de levante para fora, apontando para trás.",
  cam:[-1,.6,1.3],
  fonte:"Passos baseados em \"Conjunto da unidade hidráulica\", Manual de Serviço Linha 6000, p. 314 a 318 (torques na p. 316).",
  steps:[
    {t:"Lubrificação", d:"Óleo nas buchas de bronze (8) e graxa ou óleo na biela (13); óleo uniforme no came sinterizado (14). Não aplique óleo na haste nem no compartimento (p. 314).", refs:["8","13","14"]},
    {t:"Cilindro e pistão", d:"Cilindro (17) com o anel O (6) na passagem de óleo; pistão de 105 mm (1) dentro do cilindro com a biela (13) e a bucha (15) do lado do braço.", refs:["17","6","1","13","15"]},
    {t:"Braço e came", d:"Coloque o braço oscilante (22) e o came (14) no compartimento e passe o eixo oscilante (7) por eles (p. 315).", refs:["22","14","7"]},
    {t:"Parafusos do braço e do came", d:"Parafuso do came (21) com arruela (20): <em>20-21 Nm</em>. Parafuso do braço oscilante (16): <em>20-25 Nm</em>. Pino (3) travado pelos contrapinos (10) (p. 316).", refs:["21","20","16","3","10"]},
    {t:"Buchas das pontas", d:"Insira as buchas (8 e 9) sobre o eixo oscilante dos dois lados; graxa nos anéis de vedação (12) antes de colocar (p. 317).", refs:["8","9","12"]},
    {t:"Arruelas e retentores", d:"Arruela (5) e retentor (2) nas duas pontas; martele com a ferramenta para assentar o retentor (p. 318).", refs:["5","2"]},
    {t:"Braços de levante", d:"Espaçador (4) e braço de levante (18) em cada lado, nas estrias do eixo, presos pela chapa retentora (19) e parafuso M12 (11).", refs:["4","18","19","11"]}],
  build(P){
    const steel = M.steel(), cast = M.cast(), bronze = M.bronze(), rub = M.rubber(), zinc = M.zinc(), red = M.red(), black = M.black();
    const RS = 2.8;
    /* ===== eixo oscilante (7) ===== */
    { const o = new THREE.Group();
      o.add(cylZ(RS, 46, steel));
      [-26.5, 26.5].forEach(z=>{ const s = mesh(extZ(gearShape(RS-.15, RS+.15, 36), 7), steel); s.position.z = z-3.5; o.add(s); });
      const mid = mesh(extZ(gearShape(RS, RS+.3, 40), 22), steel); mid.position.z = 1; o.add(mid);
      [-30, 30].forEach(z=>o.add(cylZ(.6, .1, black, 0, 0, z+Math.sign(z)*.05)));
      P("7", o, [0, 0, 0], [0, 0, 0]); }
    /* ===== peças das pontas, dos dois lados ===== */
    [1,-1].forEach(sd => {
      const Z = d => sd*d;
      P("8", annZ(3.6, RS+.05, 2.6, bronze, 0, 0, -1.3), [0, 0, Z(19)], [0, 0, Z(6)]);
      P("12", torus(3.5, .38, rub, "z"), [0, 0, Z(21)], [0, 0, Z(10)]);
      P("9", wrap(annZ(3.7, RS+.05, 2.4, M.color(0x8d8f8a, .6, .4), 0, 0, -1.2), annZ(3.8, 3.5, .3, bronze, 0, 0, Z(1.1)-.15)), [0, 0, Z(22.8)], [0, 0, Z(14)]);
      P("5", annZ(3.7, RS+.05, .25, steel, 0, 0, -.125), [0, 0, Z(24.3)], [0, 0, Z(18)]);
      P("2", wrap(annZ(3.65, RS, 1.05, rub, 0, 0, -.525), annZ(3.65, 3.3, 1.05, steel, 0, 0, -.52)), [0, 0, Z(25.1)], [0, 0, Z(22)]);
      P("4", annZ(4.6, RS+.1, .35, steel, 0, 0, -.175), [0, 0, Z(26)], [0, 0, Z(26)]);
      /* braço de levante */
      { const o = new THREE.Group();
        const hs = disc(5.4, RS+.2); const hb = mesh(extZ(hs, 6.4, .1), cast);
        hb.position.z = -3.2; o.add(hb);
        const s = poly([[0,4.6],[14,3.6],[30,4.4],[38,4.2],[39,1.2],[30,.4],[14,-2.6],[0,-4.6]]);
        const arm = mesh(extZ(s, 3, .25), cast); arm.position.z = sd>0 ? -1.5 : -1.5; o.add(arm);
        [-1.9, 1.9].forEach(k=>{ o.add(box(9, 3, 1.1, cast, 37, 2.6, k)); o.add(annZ(2.2, 1.1, 1.1, cast, 41, 2.6, k-.55)); });
        o.add(box(10, 1.5, 4.4, cast, 22, 2.4, 0));
        P("18", o, [0, 0, Z(29.6)], [0, 0, Z(36)]); }
      P("19", wrap(annZ(2.6, .65, .5, steel, 0, 0, -.25)), [0, 0, Z(33.1)], [0, 0, Z(44)]);
      P("11", bolt(V(0,0,-sd), .6, 3.5, zinc, 1.0), [0, 0, Z(33.35)], [0, 0, Z(50)]);
    });
    /* ===== came sinterizado (14), parafuso (21), arruela (20) ===== */
    { const o = new THREE.Group();
      const s = new THREE.Shape(); for(let i=0;i<=72;i++){ const a = i/72*Math.PI*2, r = 4.2 + .9*Math.max(0, Math.sin(a)); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? s.lineTo(x,y) : s.moveTo(x,y); }
      s.holes.push(circle(0, 0, RS+.3)); const m = mesh(extZ(s, 3, .1), M.color(0x7c8186, .6, .5)); m.position.z = -1.5; o.add(m);
      o.add(cylY(.9, 1, M.color(0x7c8186, .6, .5), 0, 4.6, 0));
      P("14", o, [0, 0, 14], [0, 0, 4]); }
    P("20", annY(.87, .44, .13, steel), [0, 5.12, 14], [0, 7, 4]);
    P("21", bolt(V(0,-1,0), .4, 1.6, zinc, .65), [0, 5.25, 14], [0, 10, 4]);
    /* ===== braço oscilante (22), pino (3), contrapinos (10), parafuso (16), bucha (15) ===== */
    const ZB = 7, YB = -14;
    { const o = new THREE.Group(), m = M.cast();
      const hub = mesh(extZ(disc(5.2, RS+.2), 7, .15), m); hub.position.z = -3.5; o.add(hub);
      const s = poly([[-4.6,0],[4.6,0],[3.4,-11],[2.6,-15.5],[-3.4,-15.5],[-3.8,-11]]);
      [-2.4, 1.2].forEach(z=>{ const a = mesh(extZ(s, 1.2, .1), m); a.position.z = z; o.add(a); });
      o.add(box(5.6, 3, 4.8, m, -.4, YB, 0));
      o.add(cylX(2.2, 1.6, m, -3.6, YB, 0));
      o.add(box(2.4, 9, 1.4, m, -2.6, -7, 0));
      P("22", o, [0, 0, ZB], [0, -6, -6]); }
    P("3", wrap(cylZ(.45, 9, steel, 0, 0, 0), cylZ(.75, .5, steel, 0, 0, 4.5)), [0, -10.5, ZB], [0, -6, -18]);
    [[4.1],[-4.1]].forEach(([dz])=>P("10", wrap(tube([[0,1.4,0],[0,-1.4,0]], .12, steel, 4), torus(.3, .1, steel, "z")), [0, -10.5, ZB+dz], [0, -2, dz>0 ? -6 : -32]));
    P("16", bolt(V(0,1,0), .6, 2.6, zinc, 1.0), [-.4, YB-2.4, ZB], [0, -16, -6]);
    P("15", rot(lathe([[2,0],[2.25,0],[2.25,1.6],[1.6,1.6],[1.6,1.3],[2,1.3]], bronze, 32), 0, 0, -90), [-5.4, YB, ZB], [-12, -6, -6]);
    /* ===== biela (13) ===== */
    const XP = -22;
    { const o = new THREE.Group();
      o.add(sphere(2.2, steel)); o.add(cylX(1.1, 14, steel, 7.5)); o.add(sphere(1.75, steel, 15.6, 0, 0));
      o.add(torus(1.2, .18, steel, "x")); o.children[o.children.length-1].position.x = 9; o.add(torus(1.2, .18, steel, "x")); o.children[o.children.length-1].position.x = 10.2;
      P("13", o, [XP+1.4, YB, ZB], [-22, -6, -6]); }
    /* ===== pistão 105 mm (1), cilindro (17), anel O (6) ===== */
    { const pts = [[0,0],[5.2,0],[5.2,.6],[4.9,.6],[4.9,1],[5.2,1],[5.2,1.8],[4.9,1.8],[4.9,2.2],[5.2,2.2],[5.2,3],[4.9,3],[4.9,3.4],[5.2,3.4],[5.2,4],[2.4,4],[2.4,3],[0,3]];
      const l = lathe(pts, M.alu(), 48); l.rotation.z = -Math.PI/2; l.position.x = -2.8;
      P("1", wrap(l), [XP, YB, ZB], [-30, -6, -6]); }
    { const o = new THREE.Group(), m = M.cast();
      o.add(lathe([[5.25,0],[6.6,0],[6.6,15],[5.25,15]], m, 48)); o.children[0].rotation.z = Math.PI/2; o.children[0].position.x = 0;
      o.add(cylX(6.6, 1.6, m, -15.8));
      [-11.5, -3.5].forEach(x=>{ o.add(box(3.4, 3.2, 12, m, x, 7, 0)); o.add(cylZ(1, 12.2, black, x, 7.6, 0)); });
      o.add(cylX(.8, .1, black, -16.65, 1.6, 2)); o.add(cylX(.4, .1, black, -16.65, -2, -2.5)); o.add(cylX(.4, .1, black, -16.65, -1, 3.4));
      P("17", o, [XP+4.6, YB, ZB], [-40, -6, -6]); }
    P("6", torus(.83, .13, rub, "x"), [XP-12.9, YB+1.6, ZB+2], [-54, -6, -6]);
  }});
