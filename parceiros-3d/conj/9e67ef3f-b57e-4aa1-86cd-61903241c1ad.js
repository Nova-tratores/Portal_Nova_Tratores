/* purificador de ar (MSTAR) - 6075 P1 */
REG({ id:"9e67ef3f-b57e-4aa1-86cd-61903241c1ad", modelo:"P1",
  onde:"Na frente do trator, embaixo do capô: purificador seco deitado na frente do radiador, com a tampa e o descarregador de poeira virados para o lado direito.",
  cam:[-1,.5,-1.2],
  fonte:"Purificador de ar: Manual de Serviço Linha 6000, p. 150-152 (deitado na frente do radiador; pré-filtro com lâminas curvas; elemento de papel e cartucho de segurança; remoção, manutenção e intervalos). Torques p. 82: parafusos de montagem do purificador 16 ± 2 Nm, suporte 25 ± 3 Nm, grampo da mangueira 5 ± 1 Nm (tabela em texto corrido, conferir). Medidas estimadas pelo desenho; sem medida de fábrica.",
  steps:[
    {t:"Corpo no suporte", d:"Corpo do purificador (23) no suporte, deitado na frente do radiador. Parafusos de montagem: <em>16 ± 2 Nm</em>; suporte: <em>25 ± 3 Nm</em> (p. 82, conferir). Mangueira de admissão com grampo a <em>5 ± 1 Nm</em>.", refs:["23"]},
    {t:"Elemento de segurança", d:"Elemento de segurança (22) só sai para troca (a cada 2400 h ou antes); nunca tente limpá-lo (p. 151-152).", refs:["22"]},
    {t:"Elemento primário", d:"Elemento primário (21): limpe com ar abaixo de 1,3 bar de dentro para fora a cada 250 h; troque a cada 2 limpezas ou 800 h (p. 151-152).", refs:["21"]},
    {t:"Tampa", d:"Tampa (18) encaixada e travada pelas presilhas.", refs:["18"]},
    {t:"Descarregador de poeira", d:"Descarregador de poeira (20) com a braçadeira (19), virado para baixo (eixo a 30° da vertical) (p. 152).", refs:["20","19"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const zinc = M.zinc(), rub = M.rubber(), blk = M.black();
    /* corpo (23) */
    { const o = new THREE.Group();
      o.add(cylZ(13, 34, blk, 0, 0, 2));
      for(let i=0;i<12;i++){ const r = torus(13.1, .35, blk, "z"); r.position.z = -12 + i*2.2; o.add(r); }
      o.add(cylZ(13.4, 1.6, blk, 0, 0, 19)); o.add(cylZ(5, 7, blk, 0, -1, 23));
      o.add(cylY(5, 6, blk, 0, 14.5, 6)); o.add(box(5, 4, 3, blk, 0, -13.5, 10));
      o.add(cylY(1.2, 3.5, M.color(0xd8d8d0,.1,.5), 6, 11, 14));
      [-8,8].forEach(z=>o.add(box(6, 1, 3, M.dark(), 0, -13.4, z)));
      PA("23", o, [0,0,0], [0,0,14]); }
    /* tampa (18) */
    { const o = new THREE.Group();
      o.add(mesh(new THREE.CylinderGeometry(13.2, 13.2, 9, 40, 1, true).rotateX(Math.PI/2), M.color(0x2a2d30,.3,.6, THREE.DoubleSide)));
      o.add(cylZ(13.4, .8, blk, 0, 0, -4.6)); o.add(cylY(2.6, 4, blk, 0, -13.5, -1));
      [0,1.57,3.14,4.71].forEach(a=>o.add(box(1.4, 1.4, 2.4, zinc, Math.cos(a)*13.6, Math.sin(a)*13.6, 3.6)));
      PA("18", o, [0, 0, -19.5], [0, 0, -52]); }
    /* descarregador (20) e braçadeira (19) */
    PA("20", lathe([[2.6,0],[2.6,-2],[2.2,-4],[.6,-5.6],[.2,-5.6]], rub), [0, -15.3, -20.5], [0, -30, -68]);
    PA("19", wrap(torus(2.75, .18, zinc), box(1.2, .9, 1.4, zinc, 3.05, 0, 0)), [0, -16.3, -20.5], [0, -23, -68]);
    /* elemento primário (21) */
    { const o = new THREE.Group(), pap = M.color(0xd9c27a,0,.9);
      const s = new THREE.Shape(); const N = 72; for(let i=0;i<=N;i++){ const a = i/N*Math.PI*2, r = 10.8 + (i%2 ? .5 : 0); i ? s.lineTo(Math.cos(a)*r, Math.sin(a)*r) : s.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
      s.holes.push(circle(0,0,6.6)); const p = mesh(extZ(s, 29), pap); p.position.z = -14.5; o.add(p);
      o.add(annZ(11.4, 6.6, 1.4, rub, 0, 0, -15.9)); o.add(annZ(11.4, 6.6, 1.4, M.dark(), 0, 0, 14.5));
      PA("21", o, [0, 0, 1], [0, -40, -22]); }
    /* elemento de segurança (22) */
    { const o = new THREE.Group(); o.add(cylZ(6.2, 27, M.color(0xe8e3d0,0,.8))); o.add(annZ(6.5, 3, 1, rub, 0, 0, -14.3));
      for(let i=0;i<6;i++){ const r = torus(6.25, .12, M.color(0x777777,.5,.5), "z"); r.position.z = -12 + i*4.8; o.add(r); }
      PA("22", o, [0, 0, 2], [0, -66, -18]); }
  }});
