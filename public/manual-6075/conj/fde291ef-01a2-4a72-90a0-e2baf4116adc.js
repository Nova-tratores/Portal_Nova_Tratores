/* proteções da TDP: suporte, cobertura e tampa do eixo */
REG({ id:"fde291ef-01a2-4a72-90a0-e2baf4116adc",
  onde:"Na traseira do trator, sobre o eixo da TDP: suporte parafusado na carcaça traseira, cobertura em U por cima do eixo e tampa de segurança encaixada na ponta do eixo.",
  cam:[1.2,.6,1.1],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte na carcaça", d:"Suporte da cobertura (2) na face traseira da carcaça com quatro parafusos flangeados M12x1,75x40 classe 10.9 (3).", refs:["2","3"]},
    {t:"Batentes", d:"Cinco batentes de borracha (4) nos furos do suporte.", refs:["4"]},
    {t:"Cobertura", d:"Cobertura da TDP (1) sobre o suporte, apoiada nos batentes.", refs:["1"]},
    {t:"Tampa do eixo", d:"Tampa de segurança da TDP (5) na ponta do eixo, com as abas presas no suporte pelos parafusos M8x20 (6). Recoloque a tampa sempre que a TDP não estiver em uso.", refs:["5","6"]}],
  build(P){
    const red = M.paint(), zinc = M.zinc(), rub = M.rubber();
    /* 2 suporte */
    { const o = new THREE.Group(), m = M.color(0x2a2d30,.4,.5);
      const f = poly([[-18,6],[-5,6],[-5,8],[-3.5,10.5],[3.5,10.5],[5,8],[5,6],[18,6],[18,21],[-18,21]]);
      [[-14,9],[14,9],[-11,17.5],[11,17.5]].forEach(([a,b])=>f.holes.push(circle(a,b,.68)));
      o.add(mesh(extX(f, .5), m));
      const top = rrect(9, 36, .5, 4.5, 0); [-10,0,10].forEach(z=>top.holes.push(circle(5.5,-z,.5)));
      const t = mesh(extY(top, .4), m); t.position.y = 20.6; o.add(t);
      [-1,1].forEach(s=>{ const sd = poly([[0,6],[9,14],[9,21],[0,21]]); const sm = mesh(extZ(sd, .4), m); sm.position.z = s>0 ? 17.6 : -18; o.add(sm);
        o.add(box(.5, 8.5, 3, m, .25, 2, s*7)); });
      P("2", o, [0,0,0], [8,6,0]); }
    [[-14,9],[14,9],[-11,17.5],[11,17.5]].forEach(([z,y])=>P("3", bolt(V(-1,0,0), .6, 4, zinc, 1.0), [.5,y,-z], [24,6,-z*1.1]));
    /* 4 batentes de borracha */
    const stop = () => lathe([[0,0],[.35,0],[.35,.6],[.6,.7],[.25,1],[.9,1],[1,1.3],[.8,1.7],[0,1.8]], rub, 20);
    [-10,0,10].forEach(z=>P("4", stop(), [5.5,20,z], [8,18,z]));
    [-1,1].forEach(s=>P("4", rot(stop(), 0, 0, -90), [8.4,17,s*17], [20,10,s*24]));
    /* 1 cobertura em U */
    { const o = new THREE.Group();
      const top = rrect(28, 46, 1, 14, 0); [[6,-15],[6,0],[6,15],[20,-15],[20,0],[20,15]].forEach(([a,b],i)=>top.holes.push(circle(a,b,.6)));
      o.add(mesh(extY(top, .4, .1), red));
      [-1,1].forEach(s=>{ const sd = poly([[0,0],[28,0],[28,-18],[24,-24],[6,-24],[0,-14]]); sd.holes.push(circle(22,-17,.7));
        const sm = mesh(extZ(sd, .4, .1), red); sm.position.z = s>0 ? 22.6 : -23; o.add(sm); });
      o.add(box(.4, 2.5, 46, red, 28, -1.25, 0));
      P("1", o, [2,21.8,0], [10,30,0]); }
    /* 5 tampa de segurança + 6 parafusos */
    { const o = new THREE.Group(), pl = M.color(0xe0b000,.1,.55);
      o.add(lathe([[0,10],[2.6,10],[3.4,9.4],[3.6,8.6],[3.6,1],[4.2,.4],[4.2,0],[3,0],[3,8.6],[0,8.6]], pl, 36).rotateZ(-Math.PI/2));
      [-1,1].forEach(s=>{ o.add(tube([[2,3*s,0],[2,4.5*s,0],[0,6*s,0],[-1,6.8*s,0]], .2, M.steel(), 20)); });
      o.add(box(.3, 2, 2, M.steel(), -1.2, 7, 0)); o.add(box(.3, 2, 2, M.steel(), -1.2, -7, 0));
      P("5", rot(o, 90, 0, 0), [3,0,0], [26,-4,0]); }
    [[1,0,7],[1,0,-7]].forEach(p=>P("6", bolt(V(-1,0,0), .4, 2, zinc, .7), [2.2,p[1],p[2]], [34,-4,p[2]*1.5]));
    P("6", bolt(V(0,-1,0), .4, 2, zinc, .7), [8,22.6,0], [10,44,0]);
  }});
