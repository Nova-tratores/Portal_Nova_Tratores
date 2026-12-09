/* Conjunto válvula de controle — parte A — 6075 P1 (6075G71) */
REG({ id:"2d0316c8-a3f3-4d4d-bfbc-b9c9b78f46ea", modelo:"P1",
  onde:"Embaixo da tampa do levante hidráulico, sobre a carcaça traseira: coletor fundido da válvula de controle com a válvula de isolamento, as válvulas de retenção e de descompressão da carga de choque.",
  cam:[.9,.7,1.2],
  fonte:"Desenho 6075G71 do catálogo P1. Esta figura não tem peças cadastradas no Portal: o conjunto inteiro foi modelado sob o item único 1 (coletor e as 28 peças pequenas do desenho, que aparecem soltas na vista explodida). Lista das peças e montagem: Manual de Serviço Linha 6000, \"Conjunto da unidade hidráulica\", p. 327; montagem da válvula de controle, p. 331-336 (válvula de isolamento com dois parafusos; base, esfera, cursor e luva da válvula de retenção; carcaça da válvula de alívio 25 a 30 Nm na p. 333; adaptador do tubo de pressão 100 Nm na p. 334). Medidas estimadas pelas roscas e anéis citados na lista (M18x1,5, M8x1, anéis 9/16 e 7/16).",
  numDesenho:{},
  steps:[
    {t:"Coletor", d:"Coletor da válvula de controle (1), limpo e com os furos livres (p. 327).", refs:["1"]},
    {t:"Válvula de isolamento", d:"Base da válvula de isolamento no coletor, conjunto da válvula na base, preso com dois parafusos (p. 331).", refs:["1"]},
    {t:"Retenção e carga de choque", d:"Óleo na base da válvula de descompressão de carga de choque; base da válvula de retenção, esfera, cursor e luva com base e mola (p. 331-332).", refs:["1"]},
    {t:"Válvula de alívio", d:"Carcaça com a válvula de alívio no corpo: <em>25 a 30 Nm</em> (p. 333). Adaptador do tubo de pressão: <em>100 Nm</em> (p. 334).", refs:["1"]},
    {t:"Plugues", d:"Plugues, anéis de vedação e porcas de cúpula nos locais do desenho; confira os anéis antes de fechar (p. 327 e 340-342).", refs:["1"]}],
  build(P){
    const cast = M.cast(), st = M.steel(), zinc = M.zinc(), rub = M.rubber(), br = M.brass();
    /* coletor (corpo) */
    { const o = new THREE.Group();
      const fl = rrect(22, 18, 2.4); fl.holes.push(rrect(12, 9, 1.5, -1, 0)); [[-9.5,7.5],[9.5,7.5],[-9.5,-7.5],[9.5,-7.5],[0,8]].forEach(([a,b])=>fl.holes.push(circle(a,b,.55)));
      const f = mesh(extY(fl, 1.6, .15), cast); o.add(f);
      o.add(rbox(18, 9, 14, 1.6, cast)); o.children[1].position.set(0, -4.6, 0);
      o.add(cylX(2.6, 6, cast, 11, -4.5, 3)); o.add(cylX(2.2, 4, cast, 11, -4.5, -3.4)); o.add(cylZ(2.4, 4, cast, -4, -6, 8.4));
      o.add(rbox(6, 6, 6, 1, cast)); o.children[o.children.length-1].position.set(3, 3.6, -5);
      o.add(cylY(1.6, 2.4, cast, 3, 7.4, -5));
      [[11,-4.5,3,2],[14.1,-4.5,-3.4,1.5]].forEach(([x,y,z,r])=>o.add(annX(r, r*.55, .3, M.dark(), x+ (r>1.8?3:2) - .29, y, z)));
      o.add(cylY(1.2, 1, zinc, -6, -9.6, -3)); o.add(cylY(1.2, 1, zinc, 5, -9.6, 4));
      P("1", o, [0,0,0], [0,0,0]); }
    /* peças pequenas: linhas da vista explodida do desenho */
    const parts = {
      plug: (r, l) => { const o = new THREE.Group(); o.add(hexX(r*1.3, l*.45, zinc)); o.add(cylX(r, l*.55, zinc, l*.5)); return o; },
      ring: r => torus(r, r*.12, rub, "x"),
      spring: (r, l) => { const s = spring(r, r*.13, l, Math.round(l/(r*.5)), st); s.rotation.z = -Math.PI/2; return wrap(s); },
      sleeve: (r, l) => { const o = new THREE.Group(); o.add(cylX(r, l, st)); o.add(cylX(r*1.12, l*.15, st, -l*.35)); [-.1,.15].forEach(f=>o.add(torus(r*1.01, r*.08, rub, "x"))); o.children[2].position.x = -l*.1; o.children[3].position.x = l*.15; return o; },
      ball: r => sphere(r, st),
      spool: (r, l) => { const o = new THREE.Group(); o.add(cylX(r*.55, l, st)); [-.38,-.1,.2].forEach(f=>o.add(cylX(r, l*.16, st, f*l))); o.add(cylX(r*.4, l*.25, st, l*.55)); return o; },
      washer: r => annX(r, r*.6, .15, st, -.075),
      nut: r => { const o = new THREE.Group(); o.add(hexX(r, r*1.1, zinc)); o.add(sphere(r*.75, zinc, -r*.6, 0, 0)); return o; } };
    /* linha de baixo (3 a 19): válvula de retenção e descompressão — entra pelo lado +X, z=3 */
    const L1 = [["plug",1.5,1.6],["ring",1.4],["washer",1.5],["plug",1.2,1.4],["ball",.5],["spring",.5,2.4],["ring",1.0],["sleeve",1.0,2.6],["washer",1.0],["ball",.5],["spool",.7,2],["spring",.8,3],["ring",1.2],["sleeve",1.4,4.4],["plug",.7,2.6],["nut",.8],["plug",1.1,1.8]];
    let x = 13.6; L1.forEach(([k,a,b],i)=>{ const o = parts[k](a,b); const w = k==="ring"||k==="washer"||k==="ball" ? .6 : (b||1);
      P("1", o, [x - w/2, -4.5, 3], [10 + i*2.6, 0, 12]); x -= w*.35; });
    /* linha do meio (20 a 25): válvula de isolamento — de cima, pela face superior */
    { const o = new THREE.Group(); const fl = new THREE.Shape(); fl.absarc(0,0,2.2,0,Math.PI*2,false); [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2; fl.absarc(Math.cos(a)*2.5, Math.sin(a)*2.5, .9, 0, Math.PI*2, false); });
      const f = mesh(extY(disc(2.2), .5, .05), st); o.add(f); [0,1,2].forEach(k=>{ const a = k/3*Math.PI*2; o.add(cylY(.9, .5, st, Math.cos(a)*2.6, .25, Math.sin(a)*2.6)); });
      o.add(cylY(1.6, 3.6, st, 0, -1.8, 0));
      P("1", o, [3, 8.7, -5], [-18, 18, -8]); }
    [[0,1],[2,-1]].forEach(([k,s])=>{ const a = k/3*Math.PI*2; P("1", bolt(V(0,-1,0), .3, 1.6, zinc, .55), [3+Math.cos(a)*2.6, 9.5, -5+Math.sin(a)*2.6], [-24, 18, -8]); });
    P("1", rot(parts.spool(.8, 4), 0, 0, 90), [3, 5, -5], [-12, 18, -8]);
    P("1", rot(parts.sleeve(.5, 1), 0, 0, 90), [3, 2.2, -5], [-8, 18, -8]);
    /* linha de cima (26 a 29): plugue, anel, tubo/pino de orifício */
    P("1", rot(parts.plug(1.0, 1.8), 0, 0, -90), [-4, -6, 10.4], [-16, 22, 0]).rotation.set(0, Math.PI/2, 0);
    P("1", torus(1.0, .14, rub, "z"), [-4, -6, 10.2], [-14, 22, 0]);
    P("1", cylZ(.5, 8, st), [-4, -6, 6], [-12, 22, 0]);
    P("1", torus(.45, .08, rub, "z"), [-4, -6, 2.2], [-10, 22, 0]);
    /* anel do flange */
    P("1", torus(.9, .12, rub), [-3, .1, 6], [-6, 6, 10]);
  }});
