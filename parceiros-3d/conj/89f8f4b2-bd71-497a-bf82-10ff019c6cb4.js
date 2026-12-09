/* tampa da carcaça de válvulas - 6075 P1 */
REG({ id:"89f8f4b2-bd71-497a-bf82-10ff019c6cb4", modelo:"P1",
  onde:"Em cima do cabeçote, cobrindo os balancins; é a peça mais alta do motor, embaixo do capô.",
  cam:[-1,.9,1],
  fonte:"Tampa do cilindro e alojamento das válvulas: Manual de Serviço Linha 6000, p. 102 (respiro e separador de óleo; remoção, limpeza e montagem em ordem inversa) e p. 104 (instalar com junta nova e torque especificado). Torque: p. 79, parafusos de montagem da tampa da cabeça do cilindro 25 ± 3 Nm (tabela em texto corrido, conferir).",
  numDesenho:{"A1":"2","A2":"3","A3":"1"},
  steps:[
    {t:"Limpeza", d:"Remova a junta velha e limpe a face do cabeçote e da tampa (p. 102). Limpe a malha do respiro com parafina e confira a mangueira.", refs:["A3"]},
    {t:"Junta nova", d:"Coloque a junta nova (A1) no rebaixo da tampa (p. 104).", refs:["A1"]},
    {t:"Tampa", d:"Assente a tampa (A3) sobre o cabeçote sem deslocar a junta.", refs:["A3"]},
    {t:"Parafusos", d:"Parafusos (A2) apertados por igual, do centro para as pontas: <em>25 ± 3 Nm</em> (p. 79, conferir).", refs:["A2"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const L = 60, Wd = 17, H = 9;
    const HOLES = [[-24,-5.2],[-12,5.2],[0,-5.2],[12,5.2],[24,-5.2],[-24,5.2],[-12,-5.2],[0,5.2],[12,-5.2],[24,5.2]].filter((p,i)=>i<10);
    const outline = () => rrect(L, Wd, 2.8);
    /* tampa (A3) */
    { const o = new THREE.Group(), m = M.color(0x9aa1a5,.55,.4);
      const base = mesh(extY(outline(), 1.2, .3), m); o.add(base);
      const top = rbox(L-3, H-1.2, Wd-2.4, 2.6, m); top.position.y = 1.2 + (H-1.2)/2; o.add(top);
      HOLES.forEach(([x,z])=>{ o.add(cylY(1.5, H+.6, m, x, (H+.6)/2, -z)); });
      o.add(cylY(3.2, 2.2, m, 6, H+.9, 0)); const cap = cylY(3.6, 1.6, M.black(), 6, H+2.6, 0); o.add(cap);
      [0,1,2,3,4,5].forEach(k=>o.add(box(.6, 1.2, .8, M.black(), 6+Math.cos(k*1.047)*3.7, H+2.6, Math.sin(k*1.047)*3.7)));
      o.add(cylX(1.1, 4, m, -L/2+1, 5, -3)); o.add(cylZ(1, 3, m, 18, 6, Wd/2));
      PA("A3", o, [0, 46.4, 2], [0, 64, 2]); }
    /* junta (A1) */
    { const s = outline(); const h = new THREE.Path(); h.moveTo(-L/2+2.4, -Wd/2+2.2); h.lineTo(-L/2+2.4, Wd/2-2.2); h.lineTo(L/2-2.4, Wd/2-2.2); h.lineTo(L/2-2.4, -Wd/2+2.2); h.closePath();
      s.holes.push(h);
      PA("A1", mesh(extY(s, .25), M.rubber()), [0, 46.15, 2], [0, 52, 2]); }
    /* parafusos (A2) */
    HOLES.forEach(([x,z])=>PA("A2", bolt(V(0,-1,0), .4, 9.5, M.zinc(), .75), [x, 46.4+H+.6, 2-z], [x, 46.4+H+28, 2-z]));
  }});
