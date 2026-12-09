/* lanterna dianteira */
REG({ id:"b29eff1d-9cae-4cac-9607-edfd81933007", onde:"Nos para-lamas traseiros, na caixa vermelha da frente de cada para-lama (em cima e do lado de fora), uma lanterna de cada lado (luz de posição e seta) com a lente virada para a frente: parte âmbar do lado de fora e parte transparente do lado de dentro, como nas fotos do 6075 com toldo.", cam:[-1.2,.7,.9],
  fonte:"Posição pelas fotos do 6075 com toldo (lanterna na frente dos para-lamas traseiros). Potência e posição das lâmpadas: Manual de Serviço Linha 6000, p. 357. O manual não traz passo a passo nem torque deste conjunto; a ordem segue o desenho do catálogo.",
  steps:[
    {t:"Lanternas", d:"Lanterna direita (1) e esquerda (2) na caixa da frente de cada para-lama traseiro, com a parte âmbar (seta) do lado de fora.", refs:["1","2"]},
    {t:"Lâmpadas", d:"Duas lâmpadas (5) em cada lanterna, encaixadas pela traseira e giradas para travar. Posição: <em>5 W, lente transparente</em>; seta: <em>21 W, âmbar</em> (p. 357).", refs:["5"]},
    {t:"Peça sem descrição", d:"Peça (4), sem descrição no catálogo, desenhada junto do soquete; colocada como no desenho.", refs:["4"]},
    {t:"Capas", d:"Capas de proteção (3) sobre os conectores dos soquetes, quatro no total.", refs:["3"]}],
  build(P){
    const REF_E = "2", REF_D = "1", ZL = 78;   /* centro da caixa da lanterna dos para-lamas traseiros (z = 48 + 30) */
    const DIR = -1, C1 = M.glass(), C2 = M.color(0xff8a14,.1,.15); C2.transparent = true; C2.opacity = .8; const RF = M.color(0xdddddd,1,.08);
    /* lanterna construída com a lente para -X; a traseira é girada 180° em Y */
    const lamp = sd => { const o = new THREE.Group(), hs = M.black();
      const fr = mesh(extX(rrect(15.6, 7.8, 1.4), 1.0, .2), hs); fr.position.x = -4.2; o.add(fr);
      const l1 = mesh(extX(rrect(6.9, 6.4, 1, sd*3.7, 0), .9, .15), C1); l1.position.x = -5.1; o.add(l1);
      const l2 = mesh(extX(rrect(6.9, 6.4, 1, -sd*3.7, 0), .9, .15), C2); l2.position.x = -5.1; o.add(l2);
      const hb = mesh(extX(rrect(14.6, 6.8, 1.2), 2.6, .2), hs); hb.position.x = -3.2; o.add(hb);
      [-3.7, 3.7].forEach(z=>{ o.add(cylX(2.6, 2.6, hs, .6, 0, z, 2.9)); o.add(cylX(1.5, .8, hs, 2.2, 0, z));
        /* refletor metálico atrás de cada lente */
        const p = lathe([[0,0],[1.2,.2],[2.2,.7],[2.9,1.3]], RF, 24); p.rotation.z = Math.PI/2; p.position.set(-3, 0, z); o.add(p); });
      [[-6.5,2],[-6.5,-1],[6.5,2],[6.5,-1]].forEach(([z,y])=>o.add(cylX(.45, 4.5, hs, 1.0, y, z)));
      [[-6,0],[6,0]].forEach(([z,y])=>o.add(cylX(.25, 3, M.zinc(), 1.2, y, z)));
      return o; };
    const bulb = () => { const o = new THREE.Group(); o.add(cylX(.75, 1.6, M.zinc(), .8)); o.add(cylX(1.2, .3, M.plastic(), 1.7));
      [0,120,240].forEach(a=>{ const r=a*Math.PI/180; o.add(box(.4,.3,.6, M.plastic(), 1.9, Math.cos(r)*1.1, Math.sin(r)*1.1)); });
      o.add(cylX(.9, 1.4, M.glass(), -.7)); o.add(sphere(.9, M.glass(), -1.4, 0, 0)); return o; };
    const cap = () => { const o = new THREE.Group(), pl = M.color(0x3a3d40,0,.7); o.add(box(1.0, 1.4, 1.6, pl, 0, 0, 0)); o.add(box(.6, .5, 1.6, pl, .7, .45, 0)); return o; };
    const SIDES = [[REF_E, 1], [REF_D, -1]];
    SIDES.forEach(([ref, sd])=>{ const z0 = sd*ZL;
      const put = (r, obj, x, y, z, ex) => { const g = new THREE.Group(); g.add(obj); if(DIR>0) g.rotation.y = Math.PI;
        P(r, g, [DIR<0 ? x : -x, y, z0 + (DIR<0 ? z : -z)], [DIR<0 ? ex : -ex, 0, sd*6]); };
      put(ref, lamp(sd), 0, 0, 0, 0);
      [-3.7, 3.7].forEach((z,k)=>{ put("5", bulb(), 2.6, 0, z, 9); put("3", cap(), 6.2, 0, z+1.2, 15); });
      if(ref === "1") put("4", wrap(torus(.35,.12, M.dark(), "x"), place(torus(.35,.12, M.dark(), "x"), .35, 0, 0)), 6.4, .8, -1.6, 19);
    });
  }});
