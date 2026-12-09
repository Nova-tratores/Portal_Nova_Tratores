/* luz de trabalho traseira */
REG({ id:"14ba2bba-3c84-4977-837c-534240e9e232",
  onde:"Atrás, em cima da caixa da lanterna traseira do para-lama direito: o farol de trabalho (2) aponta para trás (+X), preso por um parafuso vertical que atravessa a base do suporte em U e o tampo da caixa; arruelas e porca ficam por baixo, dentro da caixa.",
  cam:[1.2,.5,1],
  fonte:"O Manual de Serviço não traz este conjunto (só cita a luz de trabalho no esquema do chicote, p. 358). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Posicionar o farol", d:"Apoie a base do suporte em U do farol (2) no suporte do para-lama, com o furo alinhado.", refs:["2"]},
    {t:"Parafuso", d:"Passe o parafuso 1/2\" (3) de cima para baixo pela base do suporte.", refs:["3"]},
    {t:"Arruelas e porca", d:"Por baixo: arruela de trava (1), arruela lisa (4) e porca (5). Mire o farol antes do aperto final.", refs:["1","4","5"]},
    {t:"Ligar o conector", d:"Ligue o conector do chicote do para-lama na luz de trabalho.", refs:["2"]}],
  build(P0){
    /* assentado no tampo da caixa da lanterna do para-lama (6 cm para trás e 2,4 cm abaixo da posição anterior) */
    const P = (r, o, b, e) => P0(r, o, [b[0]+6, b[1]-2.4, b[2]], e);
    const T = THREE, zn = M.zinc(), bk = M.black();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    /* 2 farol: corpo, aro, lente, suporte em U */
    { const o = new T.Group();
      const body = lathe([[0,-3.4],[4.5,-3.4],[6.4,-2.6],[7,-1],[7,2.2],[7.3,2.4],[7.3,3.2],[6.6,3.2],[0,3.2]], bk, 48); body.rotation.z = -Math.PI/2; o.add(body);
      const lens = cylX(6.6, .3, M.glass(), 3.35); o.add(lens);
      const refl = lathe([[.5,0],[3,.4],[5.6,1.6],[6.3,2.4]], M.color(0xdddddd,1,.08), 40); refl.rotation.z = -Math.PI/2; refl.position.x = 1.0; o.add(refl);
      o.add(cylX(.6, .8, M.white(), 1.6));
      o.add(torus(7.1, .12, M.dark(), "x")); o.children[o.children.length-1].position.x = 2.3;
      o.add(box(2.2, 4.5, 1.6, bk, -3.6, -2.8, 0));
      /* suporte em U: base com furo e dois braços até o pino */
      const m = M.color(0x2a2d30,.4,.5);
      const base = rrect(3, 4.6, .3); base.holes.push(circle(0,0,.7)); o.add(place(mesh(extY(base, .3), m), -4.4, -11.3, 0));
      [-1,1].forEach(s=>{ const arm = rrect(2.6, 8, 1.2, 0, 0); arm.holes.push(circle(0,3,.4)); const a = mesh(extZ(arm, .3), m); a.position.set(-4.0,-7.2, s*1.1 - .15); o.add(a); });
      o.add(cylZ(.4, 3, zn, -4.0, -4.2, 0));
      o.add(tube([[-3.6,-1,-1.5],[-6,-2,-2.5],[-9,-5,-2.5]], .25, M.hose()));
      const [g,c] = C(o); P("2", g, c, [0,8,0]); }
    P("3", bolt(V(0,-1,0), .635, 3.175, zn, 1.0), [-4.4,-11.0,0], [0,-5,0]);
    P("1", torus(.85, .2, zn, "y"), [-4.4,-12.0,0], [0,-9,0]);
    P("4", washer(V(0,1,0), 1.35, .67, .19, zn), [-4.4,-12.3,0], [0,-12,0]);
    P("5", nut(V(0,1,0), .635, 1.14, zn), [-4.4,-13.1,0], [0,-15,0]);
  }});
