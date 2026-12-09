/* ligações da válvula auxiliar (controle remoto) - 6075 P1 */
REG({ id:"f18a5b45-e910-4d61-938f-e072e2d86e8e", modelo:"P1", onde:"Lado direito do assento, junto às alavancas do hidráulico: duas alavancas do controle remoto com tirantes que descem até os carretéis da válvula auxiliar, na traseira do trator.", cam:[.7,.45,-1.2],
  fonte:"Montagem da válvula auxiliar (alavanca, pivô do suporte superior, ligação do conector da bobina): Manual de Serviço Linha 6000, p. 347-353. O manual cita parafusos flangeados M8 x 1,25 x 20 no suporte, mas não dá o torque. Código da figura no catálogo: 6065ST11.",
  numDesenho:{"A5":"1","A6":"2","A11":"3","A3":"4","A9":"5","A8":"8","A2":"9","A1":"10","A4":"11"},
  steps:[
    {t:"Alavancas", d:"Fixe o conjunto das alavancas (A9) no suporte superior com os quatro parafusos M8 x 20 (A8) (p. 349).", refs:["A9","A8"]},
    {t:"Manípulos", d:"Coloque os manípulos (A2) nas pontas das alavancas com a arruela M4 (A1) e o parafuso M4 (A4).", refs:["A2","A1","A4"]},
    {t:"Tirantes em cima", d:"Ligue os tirantes (A7 e A10) às alavancas com os pinos (A11) e contrapinos (A3).", refs:["A7","A10","A11","A3"]},
    {t:"Tirantes embaixo", d:"Rosqueie os adaptadores (A5) nos carretéis da válvula auxiliar, trave com as porcas de nylon M10 (A6) e prenda as forquilhas dos tirantes com pinos (A11) e contrapinos (A3).", refs:["A5","A6","A11","A3"]},
    {t:"Conferir", d:"Mova cada alavanca: o carretel deve fazer o curso todo e voltar ao neutro sozinho. Tampe o furo indicado na p. 349 ao ligar a válvula ao trator, para não danificar a bomba.", refs:["A9"]}],
  build(P){
    const st = M.steel(), zn = M.zinc(), pt = M.dark();
    /* A9 conjunto das alavancas */
    { const o = new THREE.Group();
      const s = rrect(10, 10, 1); [[-3.5,-3.5],[3.5,-3.5],[-3.5,3.5],[3.5,3.5]].forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      o.add(mesh(extZ(s, .6, .05), st)); o.add(cylZ(1.4, 8, st, 2, 0, 4));
      [[0,4.2],[0,7.2]].forEach(([d,z])=>{ const lv = poly([[-1.2,0],[1.2,0],[1.2,14],[4,24],[4,34],[2,34],[2,25],[-1.2,15]]); const m = mesh(extZ(lv, .6, .08), pt); m.position.set(2,-4,z); o.add(m);
        const arm = mesh(extZ(poly([[-1,0],[1,0],[.8,-8],[-.8,-8]]), .6, .05), pt); arm.position.set(2,-1,z); o.add(arm); });
      P("A9", o, [0,0,0], [0,0,0]); }
    [[-3.5,-3.5],[3.5,-3.5],[-3.5,3.5],[3.5,3.5]].forEach(([x,y])=>P("A8", bolt(V(0,0,1), .4, 2, zn, .75), [x,y,-.3], [0,0,-10]));
    [4.5,7.5].forEach((z,i)=>{ const tx = 5, ty = 31;
      P("A2", lathe([[0,0],[1.4,0],[1.8,2.5],[2,5],[1.6,6.2],[0,6.4]], M.black(), 24), [tx,ty,z], [0,10+i*6,0]);
      P("A1", washer(V(0,1,0), .45, .22, .08, zn), [tx,ty-.2,z], [0,6+i*6,4]);
      P("A4", bolt(V(0,1,0), .2, 1.4, zn, .35), [tx,ty-.6,z], [0,3+i*6,6]); });
    /* tirantes */
    const rod = (len) => { const o = new THREE.Group(); o.add(tube([[0,-1.5,0],[0,-len*.55,0],[2,-len*.7,0],[2,-len+1.5,0]], .45, st, 24));
      [0,-len].forEach((y,k)=>{ const x = k?2:0; o.add(box(1.4, 3, 1.2, st, x, y+(k?1.5:-1.5)*0, 0)); }); return o; };
    P("A7", rod(40), [2,-9,4.5], [4,-6,6]);
    P("A10", rod(44), [2,-9,7.5], [4,-6,12]);
    [[2,-9,4.5],[2,-9,7.5],[4,-49,4.5],[4,-53,7.5]].forEach(([x,y,z],i)=>{ const dy = i<2?-2:-10, dz = 6+(i%2)*6;
      P("A11", wrap(cylZ(.4, 2.6, zn), cylZ(.7,.3,zn,0,0,-1.4)), [x,y,z], [-5,dy,dz]);
      P("A3", wrap(tube([[0,.6,0],[0,-.6,0]], .06, zn, 4)), [x,y,z+1.5], [-5,dy,dz+4]); });
    /* adaptadores e porcas nos carretéis */
    [[4,-51.5,4.5],[4,-55.5,7.5]].forEach(([x,y,z],i)=>{
      P("A5", wrap(box(1.2, 3, 1, st, 0,0,0), cylY(.5, 5, st, 0, -4, 0)), [x,y,z], [8,-12,6+i*6]);
      P("A6", wrap(nut(V(0,1,0), .5, .9, zn), cylY(.75,.4, M.plastic(), 0,.6,0)), [x,y-3.2,z], [10,-16,6+i*6]); });
  }});
