/* buzina */
REG({ id:"ddcc599c-5610-42b6-b91d-a4859a97414c", onde:"Na frente do trator, atrás da grade, presa por um suporte dobrado na estrutura do radiador; o suporte fica na vertical e a corneta da buzina olha para o lado esquerdo (+Z).", cam:[-.6,.5,1.4],
  fonte:"O Manual de Serviço não traz a montagem deste conjunto (p. 369 só descreve o botão da buzina no interruptor de combinação). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte", d:"Suporte da buzina (4) na estrutura com dois parafusos flangeados M6 (2) na parte de cima.", refs:["4","2"]},
    {t:"Buzina", d:"Encoste a haste da buzina (1) na parte de baixo do suporte, nos furos com porca soldada.", refs:["1"]},
    {t:"Fixação da buzina", d:"Arruelas de trava de mola (3) e os outros dois parafusos M6 (2).", refs:["3","2"]},
    {t:"Ligação", d:"Encaixe os dois terminais da buzina no chicote e teste pelo botão do interruptor de combinação: soar ao apertar e calar ao soltar (p. 369).", refs:["1"]}],
  build(P){
    const HOLES = [[1.6,-1.8],[-.2,-4.4]];
    /* 4: suporte dobrado em Z */
    { const o = new THREE.Group(), m = M.black(), zn = M.zinc();
      const up = rrect(4, 9, .5, 0, 4.5); up.holes.push(circle(0,7.2,.35)); up.holes.push(circle(0,4.2,.35));
      o.add(mesh(extZ(up, .3), m));
      o.add(box(4, .3, 3.0, m, 0, .15, 1.5));
      const lo = poly([[-2,0],[3.2,0],[3.2,-1.2],[5.6,-2.4],[5.6,-6],[-2,-6]]); HOLES.forEach(([x,y])=>lo.holes.push(circle(x,y,.35)));
      const l = mesh(extZ(lo, .3), m); l.position.z = 2.85; o.add(l);
      HOLES.forEach(([x,y])=>o.add(place(nut(V(0,0,1), .3, .5, zn), x, y, 2.6)));
      P("4", o, [0,0,0], [0,0,0]); }
    [7.2,4.2].forEach((y,k)=>P("2", bolt(V(0,0,-1), .3, 1.25, M.zinc(), .55), [0,y,.3], [-6,0,9]));
    /* 1: buzina de disco com haste */
    { const o = new THREE.Group(), m = M.black();
      const strip = poly([[-.6,1.1],[1.1,1.1],[1.4,-.5],[2.9,-8],[.2,-8.6],[-2.9,-3.6],[-2.9,-1.8]]); strip.holes.push(circle(0,0,.35)); strip.holes.push(circle(-1.8,-2.6,.35));
      const s = mesh(extZ(strip, .3), M.zinc()); o.add(s);
      const hb = new THREE.Group();
      hb.add(cylZ(4.6, 1.2, m, 0, 0, .9)); hb.add(cylZ(4.1, 1.6, m, 0, 0, 2.3, 4.5)); hb.add(cylZ(3.6, .3, M.dark(), 0, 0, 3.2));
      hb.add(cylZ(4.8, .3, m, 0, 0, 1.4));
      hb.add(place(hexZ(.8, .6, M.zinc()), 0, 0, 3.6)); hb.add(cylZ(.3, .6, M.zinc(), 0, 0, 4.1));
      [[3.4,1.2],[3.4,-1.2]].forEach(([x,y])=>hb.add(box(1.2, .6, .9, M.brass(), x+1.4, y-1.2, .6)));
      hb.position.set(1.5, -12, -.3); o.add(hb);
      P("1", o, [1.6,-1.8,3.15], [6,-2,12]);
    }
    /* parafusos e arruelas da buzina: furos da haste coincidem com os do suporte */
    [[0,0],[HOLES[1][0]-HOLES[0][0], HOLES[1][1]-HOLES[0][1]]].forEach(([dx,dy],k)=>{
      const x = 1.6+dx, y = -1.8+dy;
      P("3", wrap(torus(.42,.12, M.dark(), "z")), [x,y,3.57], [6,-2,18]);
      P("2", bolt(V(0,0,-1), .3, 1.25, M.zinc(), .55), [x,y,3.7], [6,-2,24]); });
  }});
