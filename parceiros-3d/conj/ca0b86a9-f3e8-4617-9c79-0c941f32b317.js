/* Direção (eixo dianteiro ZF) — 6075 P1 */
REG({ id:"ca0b86a9-f3e8-4617-9c79-0c941f32b317", modelo:"P1",
  onde:"Atrás da carcaça central do eixo dianteiro ZF: cilindro de direção de dupla haste preso por dois pés, com as barras de direção ligando as pontas da haste aos braços das mangas.",
  cam:[1.1,.6,1.0],
  fonte:"Desenho do catálogo P1 (códigos ZF 0501/4475). O Manual de Serviço Linha 6000 não cobre o eixo ZF: passos na ordem do desenho, sem torques. A barra de direção (50) é o conjunto do terminal axial (1), terminal tubular (2) e porca de segurança (3), como no detalhe do desenho. Medidas estimadas pela bitola dianteira da ficha técnica. Não achei fotos deste cilindro na web.",
  alias:{"50":["1","2","3"]},
  numDesenho:{},
  steps:[
    {t:"Calços", d:"Arruelas de ajuste (32) entre os pés do cilindro e a carcaça central; a espessura acerta o alinhamento do cilindro.", refs:["32"]},
    {t:"Cilindro", d:"Cilindro de direção (10) nos calços, com as arruelas (30) e os 4 parafusos sextavados (20).", refs:["10","30","20"]},
    {t:"Terminais axiais", d:"Rosqueie o terminal axial (1) de cada barra de direção (50) na ponta da haste do cilindro.", refs:["50","1"]},
    {t:"Terminais tubulares", d:"Terminal tubular (2) no braço da manga, com a porca de segurança (3). Acerte a convergência girando o tubo antes do aperto final.", refs:["2","3"]},
    {t:"Batente", d:"Parafuso de encosto (60) e porca sextavada (70) no garfo: limitam o esterçamento.", refs:["60","70"]}],
  build(P){
    const st = M.steel(), zinc = M.zinc(), CX = 24, CY = 3;
    /* 10 cilindro */
    { const o = new THREE.Group(), body = M.color(0x34383b, .4, .5), rod = M.color(0xd8dde0, .9, .15);
      o.add(cylZ(4.2, 36, body)); [18.4,-18.4].forEach(z=>o.add(cylZ(4.6, 1.2, body, 0, 0, z)));
      o.add(cylZ(1.9, 64, rod));
      [-9, 9].forEach(z=>{ const f = rbox(12, 13, 3.6, 1, body); f.position.set(-5, -2.5, z); o.add(f); });
      [-14, 14].forEach(z=>o.add(cylY(1.1, 1.6, M.brass(), 0, 4.6, z)));
      P("10", o, [CX, CY, 0], [0, 0, 0]); }
    /* calços e parafusos */
    [-9, 9].forEach(z=>{
      P("32", wrap(mesh(extX((()=>{ const s = rrect(12, 3.6, .6); s.holes.push(circle(-3,0,.85)); s.holes.push(circle(3,0,.85)); return s; })(), .24), st)), [CX-11.25, CY-2.5, z], [-6, 0, 0]);
      [-3.2, 3.2].forEach(dy=>{
        P("20", bolt(V(-1,0,0), .8, 9, zinc, 1.3), [CX+1.2, CY-2.5+dy, z], [10, 0, 0]);
        P("30", washer(V(1,0,0), 1.5, .85, .3, zinc), [CX+1.05, CY-2.5+dy, z], [6, 0, 0]); }); });
    /* barras de direção: terminal axial (1) + tubo + terminal tubular (2) + porca (3) */
    [1,-1].forEach(s=>{
      { const o = new THREE.Group();
        o.add(sphere(2.6, st)); o.add(cylZ(2.3, 3, st, 0, 0, -s*1.6)); o.add(cylZ(1.4, 12, st, 0, 0, s*7));
        const b = torus(2.2, .5, M.rubber(), "z"); b.position.z = s*2.2; o.add(b);
        P("1", o, [CX, CY, s*34], [0, 0, s*8]); }
      { const o = new THREE.Group(), L = 18;
        o.add(cylZ(1.7, L, st, 0, 0, -s*(L/2+1)));
        const nut = hexZ(1.9, 1.6, zinc); nut.position.z = -s*(L+1); o.add(nut);
        o.add(sphere(3.2, st)); o.add(cylY(2.1, 3, st, 0, -3.2, 0, 1.6)); o.add(cylY(1.1, 3, st, 0, -6, 0));
        o.add(torus(2.4, .5, M.rubber())); o.children[o.children.length-1].position.y = -1.8;
        P("2", o, [CX, CY, s*65], [0, 0, s*16]); }
      P("3", nut(V(0,1,0), 1.1, 1.4, zinc), [CX, CY-8.2, s*65], [0, -8, s*16]);
    });
    /* batentes dos dois lados (2 de cada no catálogo), simétricos no centro do eixo */
    [1,-1].forEach(s=>{
      P("60", bolt(V(0,0,-s), 1, 7, zinc, 1.6), [6, -8, s*56], [0, 0, s*10]);
      P("70", nut(V(0,0,s), 1, 1.6, zinc), [6, -8, s*53.2], [0, 0, s*6]); });
  }});
