/* volante: coluna de direção basculante com pedal do acelerador */
REG({ id:"eec28a84-bb2c-4bdb-b31f-f26e5d0c2b3e",
  onde:"No posto do operador, à frente do banco: coluna de direção inclinada com o topo para trás, presa embaixo na unidade de direção hidrostática e no meio no suporte do painel; o pedal do acelerador sai da base, para o lado direito.",
  cam:[-1.2,.5,1.1],
  fonte:"O Manual de Serviço não traz a montagem da coluna. Passos pela ordem do desenho do catálogo; dicas da Resolução de Problemas da direção, Manual de Serviço Linha 6000, p. 410 e p. 413.",
  steps:[
    {t:"Coluna na unidade de direção", d:"Encaixe a coluna (9) na unidade de direção. O manual pede: <em>alinhe a coluna do piloto e a estria com a unidade de controle de direção</em> (p. 413).", refs:["9"]},
    {t:"Fixação da base", d:"Quatro parafusos M10x35 (3) com arruela de pressão (1) e arruela lisa (4) no flange da base.", refs:["3","1","4"]},
    {t:"Calços do meio", d:"Calços (6) e (7) entre as orelhas da coluna e o suporte do painel, até a coluna ficar sem esforço.", refs:["6","7"]},
    {t:"Fixação do meio", d:"Quatro parafusos M10x35 (3) com arruela grossa G10x24x5 (8) nas orelhas.", refs:["3","8"]},
    {t:"Mola da inclinação", d:"Mola (10) entre a coluna e o suporte, para a coluna voltar ao soltar a trava de inclinação.", refs:["10"]},
    {t:"Acelerador e capa", d:"Capa de borracha (5) no pedal do acelerador e capa da coluna (2) no topo. Folga excessiva no volante: confira a porca do volante (p. 410).", refs:["5","2"]}],
  build(P){
    const A = 18*Math.PI/180, ca = Math.cos(A), sa = Math.sin(A);
    const T = (x,y,z) => [x*ca + y*sa, -x*sa + y*ca, z];
    const Q = (ref, obj, p, e) => { const g = wrap(obj); g.rotation.z = -A; P(ref, g, T(...p), T(...e), true); };
    const red = M.paint(), st = M.steel(), dk = M.dark(), zinc = M.zinc(), cast = M.cast();
    /* 9 coluna de direção */
    { const o = new THREE.Group();
      const fl = rrect(12, 12, 2); [[-4.4,-4.4],[4.4,-4.4],[-4.4,4.4],[4.4,4.4]].forEach(([a,b])=>fl.holes.push(circle(a,b,.55))); fl.holes.push(circle(0,0,2));
      const f = mesh(extY(fl, .8), dk); f.position.y = -35; o.add(f);
      o.add(lathe([[2,0],[4.2,0],[4.2,1],[3.4,2.2],[3.4,30],[2,30]], dk, 32).translateY(-34.2));
      o.add(cylY(1.3, 2, st, 0, -36, 0));
      /* articulação da inclinação */
      o.add(place(rbox(7, 9, 9, 1.2, cast), 0, -3, 0));
      [-5,5].forEach(z=>{ const s = mesh(extZ(poly([[-4,-8],[4,-8],[5,0],[3,4],[-3,4],[-5,0]]), 1), cast); s.position.set(0,-3,z>0?4.5:-5.5); o.add(s); });
      const sec = mesh(extZ(gearShape(4.3, 4.8, 20), .8), st); sec.position.set(0,-3,5.6); o.add(sec);
      o.add(cylZ(.9, 14, st, 0, -3, 0)); o.add(box(1.2, 1.2, 6, M.black(), -4, -1, 6.5));
      /* orelhas de fixação no painel */
      [-1,1].forEach(s=>{ o.add(box(5, .8, 3.5, cast, 0, 1.6, s*7.2)); o.add(box(5, .8, 3.5, cast, 0, -8.4, s*7.2)); });
      /* tubo superior e caixa do suporte */
      o.add(place(rbox(5.4, 26, 5.4, 1.4, red), 0, 15, 0));
      /* caixa do suporte superior: chapa dobrada com cantos arredondados */
      o.add(place(rbox(12.4, 1, 10.4, .4, red), 0, 22, 0)); [-1,1].forEach(s=>o.add(place(rbox(12.4, 8, 1, .4, red), 0, 26, s*5)));
      o.add(place(rbox(1, 8, 10.4, .4, red), 6, 26, 0)); o.add(place(rbox(4, 5, 1, .4, red), -2, 18, 5));
      /* coifa de borracha sanfonada entre a coluna e o painel */
      for(let i=0;i<6;i++) o.add(place(torus(3.5 - (i%2)*.4, .6, M.rubber(), "y"), 0, 2 + i*1.1, 0));
      /* eixo de cima estriado e porca */
      o.add(lathe([[0,0],[2.6,0],[2.6,1],[1.6,4],[1.4,4],[1.4,5],[0,5]], dk, 32).translateY(30));
      const spl = mesh(extY(gearShape(1.0, 1.15, 24), 3.5), st); spl.position.y = 35; o.add(spl);
      o.add(cylY(.7, 1.5, st, 0, 39.2, 0)); o.add(hexY(1.2, 1, zinc).translateY(39.2));
      /* braço do pedal do acelerador */
      o.add(cylZ(1, 4, st, -3, -24, -4.5));
      o.add(tube([[-3,-24,-6],[-2,-27,-9],[1,-33,-13],[5,-37,-15]], .55, st, 40));
      o.add(box(.5, 6, 6, st, 5.6, -37.5, -16));
      Q("9", o, [0,0,0], [0,0,0]);
      }
    /* parafusos da base (3 + 1 + 4) */
    [[-4.4,-4.4],[4.4,-4.4],[-4.4,4.4],[4.4,4.4]].forEach(([x,z],i)=>{
      Q("4", washer(V(0,1,0), 1.05, .53, .2, zinc), [x,-34,z], [x*1.2,-26,z*1.2-14]);
      Q("1", torus(.7, .12, zinc, "y"), [x,-33.75,z], [x*1.2,-22,z*1.2-14]);
      Q("3", bolt(V(0,-1,0), .5, 3.5, zinc, .85), [x,-33.5,z], [x*1.2,-16,z*1.2-14]); });
    /* calços 6/7, arruelas 8 e parafusos 3 nas orelhas */
    let k = 0;
    [-1,1].forEach(s=>[1,-1].forEach(t=>{ const z = s*7.6, y0 = t>0 ? 2 : -8.8;
      const seq = (k++%2) ? ["7","6","7"] : ["6","7","6"];
      seq.forEach((r,j)=>{ const sh = new THREE.Group(), m = r==="6" ? M.steel() : M.zinc();
        const sp = rrect(3, 2.4, .4); sp.holes.push(circle(0,0,.55)); sh.add(mesh(extY(sp, .2), m)); sh.add(box(.2, .8, 2.4, m, 1.5, -.3, 0));
        const y = t>0 ? y0+j*.22 : y0-.22-j*.22;
        Q(r, sh, [0,y,z], [t>0?6+j*3:-6-j*3, t>0?y0+8:y0-8, z+s*12]); });
      const yb = t>0 ? y0+.66 : y0-.66;
      Q("8", washer(V(0,t,0), 1.2, .5, .5, zinc), [0,yb+t*.25,z], [0,t>0?y0+16:y0-16,z+s*12]);
      Q("3", bolt(V(0,-t,0), .5, 3.5, zinc, .85), [0,yb+t*.5,z], [0,t>0?y0+22:y0-22,z+s*12]); }));
    /* 10 mola */
    { const o = new THREE.Group(), sm = M.steel();
      const s = spring(.7, .1, 8, 14, sm); s.rotation.z = Math.PI/2; s.position.x = 4; o.add(s);
      o.add(tube([[4,0,.7],[5,.8,0],[5.6,0,0]], .1, sm, 12)); o.add(tube([[-4,0,.7],[-5,.8,0],[-5.6,0,0]], .1, sm, 12));
      Q("10", o, [-9,4,4], [-26,10,10]); }
    /* 5 capa de borracha do acelerador */
    { const o = new THREE.Group(), r = M.rubber();
      o.add(box(1.2, 7, 6.6, r, 0, 0, 0));
      for(let i=0;i<5;i++) for(let j=0;j<3;j++) o.add(cylX(.55, .5, r, -.8, -2.6+i*1.3, -2+j*2));
      Q("5", o, [5,-37.5,-16], [-2,-41,-30]); }
    /* 2 capa da coluna */
    Q("2", lathe([[1.2,0],[3.6,0],[3.8,.4],[3.8,3.2],[3.5,3.6],[1.4,3.6],[1.4,2.8],[1.2,2.8]], M.plastic(), 36), [0,35.4,0], [0,52,0]);
  }});
