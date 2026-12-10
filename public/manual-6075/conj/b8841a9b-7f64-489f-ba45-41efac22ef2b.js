/* lanterna traseira */
REG({ id:"b8841a9b-7f64-489f-ba45-41efac22ef2b", onde:"Na traseira dos para-lamas, uma lanterna combinada de cada lado (vermelho de posição/freio do lado de dentro e âmbar da seta do lado de fora), encaixada na boca da caixa de lanterna do para-lama, com a lente voltada para trás. Origem no meio entre as duas; cada lanterna fica a 74 cm do centro do trator.", cam:[1.2,.7,.9],
  fonte:"Potência e posição das lâmpadas: Manual de Serviço Linha 6000, p. 357. O manual não traz passo a passo nem torque deste conjunto; a ordem segue o desenho do catálogo.",
  steps:[
    {t:"Lanternas", d:"Lâmpada combinada esquerda (1) e direita (2) no para-lama traseiro de cada lado.", refs:["1","2"]},
    {t:"Lâmpadas", d:"Duas lâmpadas (5) em cada lanterna, encaixadas pela traseira e giradas para travar. Posição traseira: <em>5 W, vermelho</em>; seta: <em>21 W, âmbar</em>; luz de freio: <em>21 W</em> (p. 357).", refs:["5"]},
    {t:"Peça sem descrição", d:"Peça (4), sem descrição no catálogo, desenhada junto do soquete; colocada como no desenho.", refs:["4"]},
    {t:"Capas", d:"Capas de proteção (3) sobre os conectores dos soquetes, quatro no total.", refs:["3"]}],
  build(P){
    const REF_E = "1", REF_D = "2", ZL = 74;
    const DIR = 1, C1 = M.color(0xd0141a,.1,.15), C2 = M.color(0xff8a14,.1,.15), RF = M.color(0xdddddd,1,.08);
    C1.transparent = C2.transparent = true; C1.opacity = .82; C2.opacity = .8;
    /* lanterna construída com a lente para -X; a traseira é girada 180° em Y */
    const lamp = () => { const o = new THREE.Group(), hs = M.black();
      const fr = mesh(extX(rrect(17, 7.5, 1.6), 1.0, .2), hs); fr.position.x = -4.2; o.add(fr);
      const l1 = mesh(extX(rrect(7.6, 6.2, 1.2, 4.1, 0), .9, .15), C1); l1.position.x = -5.1; o.add(l1);
      const l2 = mesh(extX(rrect(7.6, 6.2, 1.2, -4.1, 0), .9, .15), C2); l2.position.x = -5.1; o.add(l2);
      /* refletor metálico atrás de cada lente e frisos de prisma na lente */
      [-4.1, 4.1].forEach(z=>{ o.add(box(.1, 5.8, 7.2, RF, -4.15, 0, z)); [-1.6,0,1.6].forEach(y=>o.add(box(.12, .18, 7, z>0 ? M.color(0xff4a4a,.1,.2) : M.color(0xffc070,.1,.2), -5.3, y, z))); });
      const hb = mesh(extX(rrect(15.6, 6.4, 1.4), 2.6, .2), hs); hb.position.x = -3.2; o.add(hb);
      [-4.1, 4.1].forEach(z=>{ o.add(cylX(2.7, 2.6, hs, .6, 0, z, 3.0)); o.add(cylX(1.5, .8, hs, 2.2, 0, z)); });
      [[-7,2],[-7,-1],[7,2],[7,-1]].forEach(([z,y])=>o.add(cylX(.45, 4.5, hs, 1.0, y, z)));
      [[-6.4,0],[6.4,0]].forEach(([z,y])=>o.add(cylX(.25, 3, M.zinc(), 1.2, y, z)));
      return o; };
    const bulb = () => { const o = new THREE.Group(); o.add(cylX(.75, 1.6, M.zinc(), .8)); o.add(cylX(1.2, .3, M.plastic(), 1.7));
      [0,120,240].forEach(a=>{ const r=a*Math.PI/180; o.add(box(.4,.3,.6, M.plastic(), 1.9, Math.cos(r)*1.1, Math.sin(r)*1.1)); });
      o.add(cylX(.9, 1.4, M.glass(), -.7)); o.add(sphere(.9, M.glass(), -1.4, 0, 0)); return o; };
    const cap = () => { const o = new THREE.Group(), pl = M.color(0x3a3d40,0,.7); o.add(box(1.0, 1.4, 1.6, pl, 0, 0, 0)); o.add(box(.6, .5, 1.6, pl, .7, .45, 0)); return o; };
    const SIDES = [[REF_E, 1], [REF_D, -1]];
    SIDES.forEach(([ref, sd])=>{ const z0 = sd*ZL;
      const put = (r, obj, x, y, z, ex) => { const g = new THREE.Group(); g.add(obj); if(DIR>0) g.rotation.y = Math.PI; if(sd<0) g.scale.z = -1;
        P(r, g, [DIR<0 ? x : -x, y, z0 + (DIR<0 ? z : -z)], [DIR<0 ? ex : -ex, 0, sd*6]); };
      put(ref, lamp(), 0, 0, 0, 0);
      [-4.1, 4.1].forEach((z,k)=>{ put("5", bulb(), 2.6, 0, z, 9); put("3", cap(), 6.2, 0, z+1.2, 15); });
      if(ref === "1") put("4", wrap(torus(.35,.12, M.dark(), "x"), place(torus(.35,.12, M.dark(), "x"), .35, 0, 0)), 6.4, .8, -1.6, 19);
    });
  }});
