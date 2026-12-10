/* sistema de arrefecimento: bomba d'água, termostato, correia */
REG({ id:"702defe3-3044-4903-921e-0fca28a6d90b",
  onde:"Frente do motor: bomba d'água presa na tampa frontal com a polia virada para o radiador; carcaça do termostato na frente do cabeçote, acima da bomba, ligada a ela pela mangueira de derivação. A correia passa também pela polia do virabrequim e do alternador (não fazem parte do conjunto).",
  cam:[-1.2,.6,-.9],
  fonte:"Bomba d'água: Manual de Serviço Linha 6000, p. 139 e 140. Termostato: p. 141 e 142. Lista do conjunto: p. 134. Tensão da correia: p. 138.",
  steps:[
    {t:"Bomba d'água", d:"Troque a vedação e o anel de vedação sempre que abrir a bomba (p. 139). Instale a bomba (5) na tampa frontal com três parafusos (7). Parafuso de montagem da bomba de água: <em>21.6 - 28.4 N.m</em> (p. 140).", refs:["5","7"]},
    {t:"Polia", d:"Polia (16) no cubo da bomba com os três parafusos (7).", refs:["16","7"]},
    {t:"Carcaça do termostato", d:"Junta nova (13) e carcaça (18) na frente do cabeçote com os parafusos (10) e (15).", refs:["13","18","10","15"]},
    {t:"Termostato", d:"Insira o termostato (12) na carcaça com os foles voltados para baixo e instale uma junta nova (14) (p. 142). Ele começa a abrir a <em>77°C</em> e fica totalmente aberto a <em>82°C</em> (p. 141).", refs:["12","14"]},
    {t:"Tampa do termostato", d:"Tampa (3) com os parafusos (8). Parafuso da tampa da carcaça do termostato: <em>9.4 - 10.8 N.m</em> (p. 142).", refs:["3","8"]},
    {t:"Mangueiras", d:"Mangueira de derivação (1) entre a carcaça e a bomba com abraçadeiras (9); mangueira de entrada de água (17) com abraçadeiras (4). Cabeças dos grampos na posição mais fácil para a chave (p. 142).", refs:["1","9","17","4"]},
    {t:"Suporte do tensor", d:"Suporte do tensor (2) na carcaça com o parafuso (6).", refs:["2","6"]},
    {t:"Correia", d:"Correia (11) nas polias. Com carga no meio do trecho, a deflexão deve ser de <em>7 - 9 mm</em>; tensão de correia nova: <em>950 a 970 N</em> (p. 138). Abasteça o radiador (p. 142).", refs:["11"]}],
  build(P){
    const add = (a,b) => a.map((v,i)=>v+b[i]);
    const zinc = M.zinc();
    /* bomba d'água */
    const OP = [-5,0,0];
    { const o = new THREE.Group(), c = M.cast();
      o.add(cylX(7, 3.6, c, -1.8)); o.add(cylX(7.6, .6, c, -.3));
      o.add(cylX(2.6, 6, c, -6.6)); o.add(annX(4.4, .8, .8, M.steel(), -10.4));
      for(let k=0;k<4;k++){ const a = k/4*Math.PI*2; o.add(cylX(.3, .1, M.dark(), -10.42, Math.sin(a)*2.6, Math.cos(a)*2.6)); }
      o.add(cylY(2.0, 5.5, c, -3, 7.5, 3)); o.add(cylY(2.2, 1.2, c, -3, 9.6, 3));
      o.add(tube([[-2.5,-5,-2],[-3.5,-9,-3],[-5,-13,-4]], 2.0, c, 20));
      o.add(cylZ(.9, 2.6, c, -2, -4.5, -7.2));
      [[8.4,0],[-4.6,7.2],[-4.6,-7.2]].forEach(([y,z])=>o.add(cylX(1.3, 1.2, c, -.9, y, z)));
      P("5", o, [0,0,0], OP); }
    [[8.4,0],[-4.6,7.2],[-4.6,-7.2]].forEach(([y,z])=>P("7", bolt(V(1,0,0), .4, 2.5, zinc, .65), [-1.6,y,z], add(OP,[-8,0,0])));
    /* polia */
    const OPu = [-16,0,0];
    { const pts = [[2.8,0],[7.1,0]]; for(let i=0;i<6;i++){ const y = .3+i*.45; pts.push([7.1,y],[6.7,y+.22]); } pts.push([7.1,3.2],[7.1,3.4],[2.8,3.4]);
      const pl = lathe(pts, M.color(0x3d4245,.5,.5), 48); pl.rotation.z = Math.PI/2;
      const o = wrap(pl, annX(2.8, 1.3, 2.4, M.cast(), -2.4));
      [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2; o.add(cylX(.55, .1, M.dark(), -2.45, Math.sin(a)*2.0, Math.cos(a)*2.0)); });
      [[0,2.6],[0,-2.6],[2.6,0],[-2.6,0]].forEach(([y,z])=>o.add(box(1.8, 1.2, 1.2, M.cast(), -3.0, y, z)));
      P("16", o, [-10.8,0,0], OPu); }
    [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2; P("7", bolt(V(1,0,0), .4, 2.5, zinc, .65), [-13.6,Math.sin(a)*2.0,Math.cos(a)*2.0], add(OPu,[-6,0,0])); });
    /* correia */
    { const circles = [[0,0,7.3],[-32,0,9.7],[-6,-19,4.0]], pts = [];
      circles.forEach(([y,z,r])=>{ for(let i=0;i<72;i++){ const a = i/72*Math.PI*2; pts.push([y+Math.sin(a)*r, z+Math.cos(a)*r]); } });
      const cr = (o,a,b)=> (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
      pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]); const lo = [], hi = [];
      pts.forEach(p=>{ while(lo.length>1 && cr(lo[lo.length-2],lo[lo.length-1],p)<=0) lo.pop(); lo.push(p); });
      pts.slice().reverse().forEach(p=>{ while(hi.length>1 && cr(hi[hi.length-2],hi[hi.length-1],p)<=0) hi.pop(); hi.push(p); });
      const hull = lo.slice(0,-1).concat(hi.slice(0,-1)).map(([y,z])=>V(-12.3,y,z));
      const curve = new THREE.CatmullRomCurve3(hull, true);
      const g = new THREE.TubeGeometry(curve, 300, .5, 8, true); g.scale(1.6,1,1).translate(-12.3*-.6,0,0);
      P("11", mesh(g, M.rubber()), [0,0,0], [-24,0,0]); }
    /* carcaça do termostato */
    const OH = [-8,4,0];
    { const o = new THREE.Group(), c = M.cast();
      o.add(box(7, 7, 12, c, -1.5, 19.5, -.5));
      o.add(cylY(3.4, 7, c, -3.5, 19.5, 3)); o.add(box(7.6, .8, 7.6, c, -3.5, 23.0, 3));
      o.add(cylY(2.0, 2.2, c, -3.5, 15.1, 3));
      const fl = rrect(12, 8, 1.2); [[-4.5,2.6],[-4.5,-2.6],[5,0]].forEach(([a,b])=>fl.holes.push(circle(a,b,.45)));
      const f = mesh(extX(fl, .8), c); f.position.set(1.2,19.5,-.5); o.add(f);
      [[17,-4],[22,-4],[19.5,5.5]].forEach(([y,z])=>o.add(cylX(1.0, 1.0, c, -5.3, y, z)));
      o.add(cylZ(1.1, 1.4, c, -5, 21.5, -6.9));
      P("18", o, [0,0,0], OH); }
    { const s = rrect(12, 8, 1.2); s.holes.push(rrect(6, 4, 1, 1, 0)); [[-4.5,2.6],[-4.5,-2.6],[5,0]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      P("13", mesh(extX(s, .15), M.gasket()), [2.0,19.5,-.5], add(OH,[5,0,0])); }
    [[17,-4,"10"],[22,-4,"10"],[19.5,5.5,"15"]].forEach(([y,z,r])=>P(r, bolt(V(1,0,0), .4, r==="15" ? 8.0 : 7.5, zinc, .65), [-5.8,y,z], add(OH,[-8,0,0])));
    /* suporte do tensor */
    { const s = new THREE.Shape(); s.moveTo(-.9,0); s.lineTo(.9,0); s.lineTo(.9,-11); s.absarc(0,-11,.9,0,Math.PI,true); s.lineTo(-.9,0); s.absarc(0,0,.9,Math.PI,0,true);
      s.holes.push(circle(0,0,.5)); const sl = rrect(.7, 6, .35, 0, -7.5); s.holes.push(sl);
      const m = mesh(extX(s, .5), M.steel()); m.rotation.x = .75;
      P("2", wrap(m), [-6.4,21.5,-7.2], add(OH,[-6,0,-6])); }
    P("6", bolt(V(1,0,0), .5, 3.55, zinc, .8), [-6.5,21.5,-7.2], add(OH,[-11,0,-6]));
    /* termostato, junta, tampa */
    P("14", torus(3.1, .18, M.rubber()), [-3.5,23.5,3], add(OH,[0,4,0]));
    { const o = new THREE.Group(), b = M.brass();
      o.add(annY(3.2, 1.2, .25, M.steel(), 0, 0, 0)); o.add(cylY(1.5, 3.0, b, 0, -1.6, 0)); o.add(cylY(.8, 1.2, b, 0, -3.6, 0));
      o.add(box(.4, 1.8, 4.6, M.steel(), 0, .9, 0)); o.add(cylY(1.1, .4, b, 0, .3, 0));
      P("12", o, [-3.5,23.7,3], add(OH,[0,8,0])); }
    { const o = new THREE.Group(), c = M.cast();
      const fl = rrect(7.6, 7.6, 1.2); [[3,3],[-3,3],[3,-3],[-3,-3]].forEach(([a,b])=>fl.holes.push(circle(a,b,.35)));
      o.add(mesh(extY(fl, .8), c));
      o.add(lathe([[3.2,.8],[3.0,2.8],[2.0,4.0],[0,4.4]], c, 32));
      const n = cylX(2.2, 4.5, c, -2.8, 3.0, 0); n.rotation.z = Math.PI/2 + .45; o.add(n);
      P("3", o, [-3.5,24.0,3], add(OH,[0,12,0])); }
    [[3,3],[-3,3],[3,-3],[-3,-3]].forEach(([a,b])=>P("8", bolt(V(0,-1,0), .3, 2.0, zinc, .5), [-3.5+a,24.8,3-b], add(OH,[0,17,0])));
    /* mangueira de derivação */
    P("1", cylY(2.25, 4.2, M.hose()), [-3,13,3], [-6.5,2,0]);
    P("9", torus(2.45, .2, zinc), [-3,11.4,3], [-5.5,-1.2,0]);
    P("9", torus(2.45, .2, zinc), [-3,14.6,3], [-7.5,3.4,0]);
    /* mangueira de entrada de água */
    const O17 = [-5,-4,-7];
    P("17", tube([[-2,-4.5,-8.2],[-2,-4.5,-11],[1,-8,-12.5],[6,-11,-11]], .95, M.hose(), 40), [0,0,0], O17);
    P("4", torus(1.1, .15, zinc, "z"), [-2,-4.5,-8.8], add(O17,[0,0,2]));
    P("4", rot(torus(1.1, .15, zinc, "x"), 0, 70, 0), [5,-10.6,-11.4], add(O17,[3,0,0]));
  }});
