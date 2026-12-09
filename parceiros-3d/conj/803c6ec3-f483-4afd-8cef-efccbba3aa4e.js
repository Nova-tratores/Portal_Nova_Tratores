/* creeper (super-redutor) */
REG({ id:"803c6ec3-f483-4afd-8cef-efccbba3aa4e",
  onde:"Dentro da transmissão, eixo intermediário do super-redutor deitado no sentido do comprimento do trator; a ponta com as engrenagens fica para a frente (orientação provável, o desenho não indica frente e trás).",
  cam:[-.55,.6,1.3],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  semModelo:{"5":"Na lista do catálogo a ref 5 é o eixo de acionamento dos grupos 13T, que já aparece modelado no sub-conjunto do eixo superior dos grupos; no desenho deste conjunto a bolinha 5 marca um rolamento na ponta do eixo, que a lista não descreve."},
  steps:[
    {t:"Rolamento traseiro", d:"Prense o rolamento de esferas 6208 (1) na ponta traseira do eixo intermediário (4), apoiando só na pista interna.", refs:["1","4"]},
    {t:"Engrenagem grande", d:"Monte a engrenagem T42 (3) nas estrias do eixo, encostada no colar.", refs:["3"]},
    {t:"Engrenagem z=20", d:"Monte a engrenagem de acionamento z=20 (7) ao lado da engrenagem grande.", refs:["7"]},
    {t:"Espaçador", d:"Coloque o espaçador 50x60x4 (6).", refs:["6"]},
    {t:"Anel trava", d:"Trave o conjunto com o anel trava externo 50x3 (2); confira se ele assentou inteiro na ranhura.", refs:["2"]}],
  build(P){
    const latheX = (pts, m, seg) => { const o = lathe(pts, m, seg); o.rotation.z = -Math.PI/2; return wrap(o); };
    const gearX = (root, tip, n, hole, w, m) => { const g = mesh(extX(gearShape(root, tip, n, hole), w, .03), m); g.position.x = -w/2; return g; };
    const ballB = (ri, ro, w) => { const o = new THREE.Group(), st = M.steel(), t = (ro-ri)*.28, rm = (ri+ro)/2;
      o.add(annX(ro, ro-t, w, st, -w/2)); o.add(annX(ri+t, ri, w, st, -w/2));
      o.add(annX(ro-t, ri+t, w*.5, M.dark(), -w*.25));
      return o; };
    /* eixo intermediário */
    { const o = new THREE.Group(), st = M.steel();
      o.add(latheX([[0,-10],[2.0,-10],[2.0,-8.3],[2.5,-8.3],[2.5,-8.1],[2.32,-8.1],[2.32,-7.8],[2.5,-7.8],[2.5,2],[3.3,2],[3.3,4.5],[2.6,4.5],[2.6,15],[2.0,15],[2.0,18],[1.1,18],[1.1,16],[0,16]], st));
      const sp = gearX(2.48, 2.7, 30, 0, 6, st); sp.position.x = -4; o.add(wrap(sp));
      P("4", o, [0,0,0], [0,0,0]); }
    P("1", ballB(2.0, 4.0, 1.8), [16.4,0,0], [8,0,0]);
    { const o = new THREE.Group(), st = M.steel();
      o.add(gearX(7.85, 8.4, 42, 4.6, 2.4, st)); o.add(annX(4.6, 2.72, 5.4, st, -2.7));
      P("3", o, [-1,0,0], [-10,0,0]); }
    P("7", gearX(3.45, 4.05, 20, 2.52, 3, M.steel()), [-5.4,0,0], [-16,0,0]);
    P("6", annX(3.0, 2.52, .4, M.zinc(), -.2), [-7.1,0,0], [-21,0,0]);
    { const s = new THREE.Shape(); s.absarc(0,0,2.95,.18,Math.PI*2-.18,false); s.absarc(0,0,2.34,Math.PI*2-.18,.18,true);
      const r = mesh(extX(s,.3), M.dark()); r.position.x = -.15; const o = wrap(r);
      [.3,-.3].forEach(a=>{ const e = cylX(.17,.32,M.dark(),0,Math.sin(a)*3.1,-Math.cos(a)*3.1); o.add(e); });
      P("2", o, [-7.95,0,0], [-25,0,0]); }
  }});
