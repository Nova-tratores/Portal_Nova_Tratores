/* tubulação de retorno de combustível */
REG({ id:"360b257a-fb6c-4257-a4be-90dd3fd9ec88",
  onde:"Lado direito do motor: tubos de aço de retorno saem da bomba injetora (banjo) e seguem para trás, onde mangueiras de borracha levam o retorno até o tanque de combustível. Traçado aproximado, pelo desenho.",
  cam:[-.35,.55,-1.3],
  fonte:"O Manual de Serviço não traz a montagem desta tubulação; passos pela ordem do desenho do catálogo. Torques da tabela do motor, Manual de Serviço Linha 6000, p. 81 (banjo de derramamento da bomba) e p. 82 (grampos das mangueiras de combustível), leitura na ordem dos itens.",
  steps:[
    {t:"Tubo de retorno", d:"Monte o tubo de retorno (6) na bomba com o parafuso banjo (11) e arruelas de selagem novas (10). Parafuso banjo de derramamento da bomba de injeção: <em>25 +/- 3</em> Nm (p. 81).", refs:["6","11","10"]},
    {t:"Fixação do tubo", d:"Prenda o tubo (6) no motor com a abraçadeira (5), a chapa (4) e o parafuso M5 (3).", refs:["5","4","3"]},
    {t:"Tubo da bomba", d:"Instale o tubo de retorno da bomba (7), paralelo ao tubo (6).", refs:["7"]},
    {t:"Mangueiras ao tanque", d:"Encaixe as mangueiras (9) nos tubos e no tanque com as abraçadeiras de mola (1). Grampos de mangueira dos tubos de combustível: <em>5 +/- 1</em> Nm (p. 82).", refs:["9","1"]},
    {t:"Amarração", d:"Prenda as mangueiras com a abraçadeira (8) e junte-as com o laço de cabo (2), longe de pontos quentes e de atrito.", refs:["8","2"]}],
  build(P){
    const zinc = M.zinc(), st = M.steel();
    const O6 = [-4,-4,0], O7 = [-4,4,0];
    const add = (a,b) => a.map((v,i)=>v+b[i]);
    const eye = (pos, r, t) => { const c = cylZ(r, t, st); c.position.set(...pos); return c; };
    /* tubo 6 com banjo */
    { const o = new THREE.Group();
      o.add(tube([[0,-.9,0],[0,-3.6,0],[1.4,-5.4,0],[14,-1,0],[30,3,0],[31.6,3.5,0]], .4, st, 80));
      o.add(eye([0,0,0], 1.0, 1.2)); o.add(torus(.42, .07, st, "x")); o.children[2].position.set(30.4,3.1,0);
      P("6", o, [0,0,0], O6); }
    P("10", washer(V(0,0,1), 1.15, .73, .15, M.copper()), [0,0,.68], add(O6,[0,0,2.2]));
    P("10", washer(V(0,0,-1), 1.15, .73, .15, M.copper()), [0,0,-.68], add(O6,[0,0,-2.2]));
    P("11", bolt(V(0,0,1), .7, 2.7, zinc, 1.1), [0,0,-.76], add(O6,[0,0,-4.5]));
    /* tubo 7 com banjo e niple */
    { const o = new THREE.Group();
      o.add(tube([[2,6.1,0],[2,2.6,0],[3.4,1.1,0],[16,3.6,0],[30,6,0],[31.6,6.3,0]], .4, st, 80));
      o.add(eye([2,7,0], .9, 1.0)); o.add(cylY(.25, 1.4, M.brass(), 2, 8.4, 0));
      P("7", o, [0,0,0], O7); }
    /* mangueiras ao tanque */
    const hosePts = y => [[30.6,y,0],[42,y+2.5,0],[50,y+3,0],[54,y+5,0],[57,y+12,0],[60,y+14,0],[70,y+14,0]];
    [[3,-4],[6,4]].forEach(([y,dy])=>{
      P("9", tube(hosePts(y), .6, M.hose(), 90), [0,0,0], [6,dy,0]);
      const cl = () => wrap(torus(.68, .09, zinc, "x"), box(.3, .5, .25, zinc, 0, .85, 0));
      P("1", cl(), [31.4,y+.18,0], [1,dy,0]);
      P("1", cl(), [69,y+14,0], [12,dy,0]); });
    /* abraçadeira com aba e laço de cabo */
    P("8", wrap(torus(.72, .12, M.plastic(), "x"), box(.4, 1.4, .2, M.plastic(), 0, -1.2, 0), cylY(.25, .8, M.plastic(), 0, -2.2, 0)), [46,5.85,0], [6,-4,-4]);
    { const t = torus(1, .1, M.plastic(), "x"); t.scale.set(1, 2.4, .85); P("2", wrap(t), [44,7.2,0], [6,0,-5]); }
    /* abraçadeira do tubo 6 */
    P("5", wrap(torus(.52, .08, M.zinc(), "x"), box(1.0, 1.6, .15, M.zinc(), 0, -1.1, .45)), [10,-2.6,0], add(O6,[0,0,-3]));
    P("4", box(1.6, 2.6, .15, M.zinc()), [10,-3.6,.62], add(O6,[0,0,3]));
    P("3", bolt(V(0,0,1), .25, 1.5, zinc, .45), [10,-3.9,.37], add(O6,[0,0,-6]));
  }});
