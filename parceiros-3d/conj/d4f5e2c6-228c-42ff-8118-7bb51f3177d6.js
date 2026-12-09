/* Válvula Auxiliar Dupla Espula — 6075 P1 */
REG({ id:"d4f5e2c6-228c-42ff-8118-7bb51f3177d6", modelo:"P1",
  onde:"Presa no coletor da válvula de controle, embaixo da carcaça do levante, lado direito; os quatro tubos descem até o suporte dos engates rápidos (QDC) na traseira, acima da barra de tração.",
  cam:[1,.5,-1.1],
  fonte:"Desenho do catálogo P1. Manual de Serviço Linha 6000, Montagem da válvula auxiliar (p. 346 e 350-351): 190 bar, 2 seções padrão (p. 346); bujão M10 007205006C1 com arruela Dowty 007205007C1 no coletor; conector com anel O a 100-110 Nm; parafuso 007205397B1 da válvula a 50-60 Nm; conector 007206994C1 a 45-50 Nm; tubos a 40-50 Nm. Os quatro tubos (1A, 1B, 2A, 2B) têm a mesma forma no desenho e não dá para dizer qual bolinha é qual. Traçado dos tubos estimado; os engates vermelhos aparecem na foto da traseira.",
  numDesenho:{"A1":"1","A6":"2","A4":"3","A8":"6","A3":"7","A11":"8","A10":"11","A13":"12","A15":"13","A14":"14","A12":"15"},
  steps:[
    {t:"Coletor", d:"No coletor da válvula de controle, monte o bujão M10 (1) com a arruela Dowty (2) (p. 350). Tire os três bujões M12 e limpe a face de montagem.", refs:["A1","A6"]},
    {t:"Válvula", d:"Confira os anéis O com graxa e encoste a válvula de carretel duplo (8). Parafusos Allen M10x30 (7): <em>50-60 Nm</em> (p. 351).", refs:["A11","A3"]},
    {t:"Conectores", d:"Conectores M22x1,5 (3) com anel O: <em>45-50 Nm</em> (p. 351).", refs:["A4","A10"]},
    {t:"Suporte dos engates", d:"Suporte dos engates rápidos (12) com os 2 parafusos flangeados M8x25 (6). Nípeis de união (13), engates fêmea (14) e tampões (15).", refs:["A13","A8","A15","A14","A12"]},
    {t:"Tubos", d:"Tubos 1A, 1B, 2A e 2B com anel O (11) nas duas pontas (graxa na ranhura): <em>40-50 Nm</em> na válvula e no suporte (p. 351).", refs:["A9","A5","A7","A2","A10"]}],
  build(P){
    const st = () => M.steel(), zinc = () => M.zinc();
    /* válvula de carretel duplo (8) com placa adaptadora */
    { const o = new THREE.Group(), m = M.cast();
      const base = rbox(19, 2, 16, .6, m); base.position.y = -5.8; o.add(base);
      [-4.2,4.2].forEach(x=>{ const s = rbox(7.6, 9.5, 13, 1.2, m); s.position.set(x, -.2, 0); o.add(s);
        o.add(cylZ(1.6, 3, m, x, 1.5, -7.6)); o.add(cylZ(.6, 4, st(), x, 1.5, -10)); o.add(cylZ(1.8, 2.5, M.black(), x, 1.5, 7.6)); });
      [[2.2,3],[2.2,-3],[-1.6,3],[-1.6,-3]].forEach(([y,z])=>o.add(cylX(1.3, 1.2, m, 8.4, y, z)));
      o.add(cylX(.7, 17, st(), 0, 4.8, -9));
      P("A11", o, [0,0,0], [0,14,0]); }
    [[-7.5,-6],[7.5,-6],[-7.5,6],[7.5,6]].forEach(([x,z])=>P("A3", bolt(V(0,-1,0), .5, 3, M.black(), .8), [x,-4.4,z], [0,28,0]));
    /* conectores (3) e anéis O (11) na face de trás */
    const portsX = [[9.1,2.2,3],[9.1,2.2,-3],[9.1,-1.6,3],[9.1,-1.6,-3]];
    portsX.forEach(([x,y,z])=>{
      P("A10", torus(.67, .1, M.rubber(), "x"), [x,y,z], [6,0,0]);
      P("A4", wrap(cylX(.75, 1.2, st(), .6), hexX(1.3, 1.2, st()), cylX(.68, 1.4, st(), 2.6)), [x,y,z], [12,0,0]); });
    P("A1", wrap(hexY(.85, .7, zinc()), cylY(.5, 1, zinc(), 0, -.8, 0)), [-12,-6.5,-6], [-6,10,0]);
    P("A6", annY(.85, .52, .2, M.color(0x2a2d30,.4,.5)), [-12,-6.9,-6], [-6,7,0]);
    /* suporte dos engates (12) */
    const BX = 40, BY = -24;
    { const o = new THREE.Group(), m = M.dark();
      const s = rrect(10, 14, 1.2); [[-2.6,-3.2],[2.6,-3.2],[-2.6,3.2],[2.6,3.2]].forEach(([a,b])=>s.holes.push(circle(a,b,.85)));
      const g = mesh(extX(s, .5, .05), m); g.position.x = -.25; o.add(g);
      const t = mesh(extY(rrect(6, 14, 1), .5, .05), m); t.position.set(-3, 5, 0); o.add(t);
      P("A13", o, [BX,BY,0], [10,-6,0]); }
    [-4,4].forEach(z=>P("A8", bolt(V(0,1,0), .4, 2.5, zinc(), .7), [BX-3,BY+4.4,z], [10,8,0]));
    const qd = [[-3.2,-2.6],[-3.2,2.6],[3.2,-2.6],[3.2,2.6]];
    qd.forEach(([y,z],i)=>{
      P("A15", wrap(cylX(.62, 3.2, st(), 0), hexX(1.2, 1, st())), [BX-.9,BY+y,z], [16,-6,0]);
      P("A14", wrap(cylX(1.5, 4, M.color(0xa21515,.3,.45), 2), cylX(1.2, 1.4, zinc(), 4.7)), [BX+1.2,BY+y,z], [24,-6,0]);
      P("A12", wrap(cylX(1.1, 1.6, M.color(0xa21515,.1,.6), .8), annX(1.25, 0, .3, M.color(0xa21515,.1,.6), 1.6)), [BX+6,BY+y,z], [32,-6,0]); });
    /* tubos 1A, 1B, 2A, 2B */
    const refs = ["A9","A5","A7","A2"];
    portsX.forEach(([x,y,z],i)=>{ const [qy,qz] = qd[i], ex = x+3.4, tx = BX-2.6;
      const pts = [[ex,y,z],[ex+3,y,z],[ex+5.5+i*1.2,y-6,z*.8],[ex+7+i*1.2,BY+qy+8,qz],[tx-6,BY+qy,qz],[tx,BY+qy,qz]];
      P(refs[i], tube(pts, .6, st(), 70), [0,0,0], [6+i*3,-3,0]); });
  }});
