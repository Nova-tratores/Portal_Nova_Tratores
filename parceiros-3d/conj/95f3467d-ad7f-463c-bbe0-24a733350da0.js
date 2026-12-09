/* eixo */
REG({ id:"95f3467d-ad7f-463c-bbe0-24a733350da0", onde:"Sob o trator, liga a transmissão ao eixo dianteiro 4x4.", cam:[-.6,.6,1.3], fonte:"O Manual de Serviço não detalha este conjunto. Passos montados pela ordem do desenho do catálogo.",
  
  steps:[
    {t:"Suporte", d:"Suporte (8) fixo no trator.", refs:["8"]},
    {t:"Rolamento", d:"Rolamento (3) no suporte com parafusos (9), arruelas de pressão (6) e porcas (7).", refs:["3","9","6","7"]},
    {t:"Eixo", d:"Passe o eixo cardan (1) pelo rolamento.", refs:["1"]},
    {t:"Luvas", d:"Luvas (4) nas duas pontas estriadas, travadas pelos pinos (2). Graxeiras (5) nas luvas; engraxe antes de rodar.", refs:["4","2","5"]}],
  build(P){
    { const o = new THREE.Group(), m = M.steel(), d = M.dark();
      o.add(cylX(1.4, 78, m)); o.add(cylX(1.5, 8, d, -39)); o.add(cylX(1.5, 8, d, 39));
      [-34.5,-12,8,26.5].forEach(x=>{ const t = torus(1.42,.07, d, "x"); t.position.x = x; o.add(t); });
      P("1", o, [0,0,0], [0,0,0]); }
    [-1,1].forEach(sd=>{
      const o = new THREE.Group(); o.add(annX(2.3, 1.5, 7, M.steel(), -3.5)); P("4", o, [sd*42.5,0,0], [sd*12,0,0]);
      P("2", cylY(.28, 5, M.zinc()), [sd*44,0,0], [sd*12,7,0]);
      const n = new THREE.Group(), z = M.brass(); n.add(cylY(.3,.9,z,0,.45,0)); const b = mesh(new THREE.SphereGeometry(.38,12,10), z); b.position.y = 1.0; n.add(b); n.rotation.x = Math.PI/2;
      P("5", n, [sd*41.5,0,2.2], [sd*12,0,5]); });
    { const o = new THREE.Group(), c = M.cast(); const s = rrect(3.6, 10, 1.7); s.holes.push(circle(0,3.6,.45)); s.holes.push(circle(0,-3.6,.45)); s.holes.push(circle(0,0,1.6));
      const f = mesh(extX(s, .8), c); f.position.x = 33.4; o.add(f); o.add(annX(2.4, 1.45, 2.6, c, 31.6)); o.add(annX(1.9, 1.42, 3, M.steel(), 31.4));
      P("3", o, [0,0,0], [6,4,0]); }
    { const o = new THREE.Group(), m = M.dark(); o.add(box(.7, 13, 5, m, 34.55, 1.5, 0)); o.add(box(6, .7, 5, m, 37.6, 7.65, 0));
      P("8", o, [0,0,0], [12,8,0]); }
    [3.6,-3.6].forEach(y=>{
      P("9", bolt(V(-1,0,0), .5, 2.8, M.zinc(), .85), [35.3,y,0], [20,8,0]);
      P("6", torus(.6,.14, M.zinc(), "x"), [33.05,y,0], [-4,4,0]);
      P("7", hexX(.85,.8, M.zinc()), [32.4,y,0], [-7,4,0]); });
  }});
