/* ECU do EGR */
REG({ id:"448b0152-c267-4b97-bbea-db4f89319283",
  onde:"Módulo eletrônico que comanda a válvula EGR (p. 100); fica preso deitado num suporte sob o capô, com os dois chicotes saindo para o lado. O desenho não mostra o ponto exato de fixação no trator.",
  cam:[-.9,1.1,1.0],
  fonte:"O Manual de Serviço não traz a remoção/instalação da ECU; ele só descreve a função dela no sistema EGR (Manual de Serviço Linha 6000, p. 100 e 144). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Desligar a bateria", d:"Antes de mexer no módulo, desconecte o cabo negativo da bateria e solte os dois conectores do chicote da ECU (1).", refs:["1"]},
    {t:"Posicionar a ECU", d:"Assente a ECU (1) no suporte, com as orelhas de fixação alinhadas aos furos e os chicotes para o lado livre.", refs:["1"]},
    {t:"Fixar", d:"Arruelas lisas (3) e parafusos M5 (2) nas duas orelhas, sem apertar demais para não trincar a base plástica.", refs:["3","2"]},
    {t:"Reconectar", d:"Encaixe os conectores de 4 e 6 vias até travar e religue a bateria.", refs:["1"]}],
  build(P){
    const zinc = M.zinc();
    const HOLES = [[2.0,6.9],[-3.0,-6.9]];
    { const o = new THREE.Group(), pl = M.plastic(), al = M.color(0x30343a,.4,.5);
      /* base com orelhas */
      const s = rrect(13, 12.2, .8);
      const b = mesh(extY(s, 1.3, .05), al); o.add(b);
      HOLES.forEach(([x,z])=>{ const e = rrect(2.6, 2.6, 1.0, x, -z); e.holes.push(circle(x, -z, .3)); const m = mesh(extY(e, 1.0, .03), al); o.add(m); });
      /* tampa */
      const top = mesh(extY(rrect(11.2, 10.6, 1.0), 2.2, .25), pl); top.position.y = 1.3; o.add(top);
      o.add(box(4.2, .05, 4.8, M.white(), -.4, 3.78, .2));
      for(let i=0;i<2;i++) o.add(box(1.0, .3, .25, M.dark(), -3+i*6, .6, 6.15));
      /* chicotes e conectores */
      const w = M.wire(0x1b1d1f);
      o.add(cylX(.55, 1.2, pl, 6.9, 2.0, -2.5)); o.add(cylX(.55, 1.2, pl, 6.9, 2.0, 1.0));
      o.add(tube([[7.4,2.0,-2.5],[11,2.2,-3.2],[15,1.6,-4.6],[17.2,1.4,-5.2]], .45, w, 30));
      o.add(tube([[7.4,2.0,1.0],[10,1.8,1.6],[12.2,1.2,3.4],[13.2,1.2,4.6]], .45, w, 30));
      const con = (n, x, y, z, ry) => { const g = new THREE.Group(); g.add(box(2.4, 2.4, 1.6+n*.35, M.color(0x2b2e31,0,.6)));
        for(let i=0;i<n;i++) g.add(box(.4, .5, .4, M.zinc(), 1.21, (i%2 ? .5 : -.5), -((Math.floor(i/2))-(n/4-.5))*.8));
        g.add(box(.6, .4, .8, M.dark(), -.6, 1.4, 0)); g.position.set(x,y,z); g.rotation.y = ry; return g; };
      o.add(con(4, 18.6, 1.4, -5.6, -.25)); o.add(con(6, 14.0, 1.2, 5.6, -.9));
      P("1", o, [0,0,0], [0,0,0]); }
    HOLES.forEach(([x,z])=>{
      P("3", annY(.555, .28, .09, zinc), [x,1.0,z], [0,5,0]);
      P("2", bolt(V(0,-1,0), .25, 2.5, zinc, .45), [x,1.1,z], [0,9,0]); });
  }});
