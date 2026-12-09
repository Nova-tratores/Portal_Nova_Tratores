/* trem de válvulas - 6075 P1 */
REG({ id:"87212ba6-f461-4900-83b4-987528c11904", modelo:"P1",
  onde:"Árvore de cames no lado esquerdo do bloco, acionada pela engrenagem da frente; tuchos e varetas sobem até os balancins e válvulas, em cima do cabeçote, embaixo da tampa de válvulas.",
  cam:[-1,.45,1.1],
  fonte:"Manual de Serviço Linha 6000: eixo de comando p. 109 e 112-113 (lado esquerdo do bloco, folga axial 0,15 a 0,5 mm, altura do came 6,27 mm admissão / 6,90 mm escape, munhões 48,94-48,97 mm, tucho 23,95-23,97 mm); conjunto dos balancins p. 103-104; válvulas e molas p. 106-107. Torques p. 79 (porca de montagem do pedestal 36 ± 4 Nm; pino do pedestal 18 ± 2 Nm; pino do braço oscilante 18 ± 1 Nm) e p. 80 (parafuso da placa de impulso do eixo de comando 25 ± 3 Nm). Tabela em texto corrido: conferir. Folga de válvulas: p. 44 e 52. Desenho P1 sem números nas peças; A8 (\"não pode ser trocado separado\") posto na arruela de assento da mola (item sem código), suposição.",
  numDesenho:{"A1":"6","A2":"5","A3":"4","A4":"1","A5":"7","A6":"10","A7":"14","A9":"21","A10":"2","A11":"8","A12":"3","A14":"16","A15":"17","A16":"11","A17":"9","A18":"18","A19":"19","A20":"20","A21":"22","A22":"24","A23":"15","A24":"23","A25":"28","A26":"27","A27":"26"},
  alias:{"A27":["A25","A26"]},
  steps:[
    {t:"Tuchos", d:"Tuchos (A11) lubrificados nos furos do bloco. Folga tucho-guia: limite 0,08 mm (p. 112).", refs:["A11"]},
    {t:"Árvore de cames", d:"Árvore de cames (A5) no bloco, sem danificar as buchas. Placa de encosto (A2) com os parafusos (A3): <em>25 ± 3 Nm</em> (p. 80, conferir). Folga axial: <em>0,15 a 0,5 mm</em> (p. 113).", refs:["A5","A2","A3"]},
    {t:"Engrenagem", d:"Chaveta (A1), engrenagem (A12) com a marca de sincronismo alinhada, arruela (A10) e parafuso (A4) (p. 111).", refs:["A1","A12","A10","A4"]},
    {t:"Válvulas", d:"Óleo nas hastes e válvulas (A26 admissão, A25 escape) nas posições originais (p. 107).", refs:["A26","A25"]},
    {t:"Molas", d:"Arruela de assento (A8), mola (A24) e retentor (A22). Comprima a mola e encaixe travas novas (A21) (p. 107).", refs:["A8","A24","A22","A21"]},
    {t:"Varetas", d:"Varetas (A17) nas posições marcadas na desmontagem (p. 103).", refs:["A17"]},
    {t:"Eixo dos balancins", d:"Buchas (A14) niveladas nos balancins; balancins de entrada (A9) e saída (A23) no eixo (A15) com as bordas inclinadas uma para a outra; pedestais (A18) com furos de óleo alinhados; arruelas (A28), calços (A13) e anéis elásticos (A16) nas pontas (p. 103).", refs:["A14","A9","A23","A15","A18","A28","A13","A16"]},
    {t:"Instalação", d:"Afaste os parafusos de ajuste (A6). Monte o conjunto e aperte as porcas (A19) com arruelas (A20): porca do pedestal <em>36 ± 4 Nm</em> (p. 79, conferir).", refs:["A6","A19","A20"]},
    {t:"Folga das válvulas", d:"Regule a folga com o parafuso (A6) e trave com a porca (A7) (p. 44 e 104).", refs:["A6","A7"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const steel = M.steel(), zinc = M.zinc(), cast = M.cast();
    const CYL = [-18,-6,6,18], CAM = [0, 10, 9], SEAT = 35.2, SH = [0, 54, 4];
    const VAL = []; CYL.forEach((cx,i)=>{ VAL.push({x:cx-2.3, adm:true, i}); VAL.push({x:cx+2.3, adm:false, i}); });
    /* árvore de cames */
    { const o = new THREE.Group();
      o.add(cylX(1.5, 52, steel, 0));
      [-24,-12,0,12,24].forEach(x=>o.add(cylX(2.45, 2.4, steel, x)));
      VAL.forEach((v,k)=>{ const s = new THREE.Shape(); const lift = v.adm ? .63 : .69; s.absarc(0,0,2.1,Math.PI*.25,Math.PI*1.75,false); s.absarc(2.1+lift-1.2, 0, 1.2, -Math.PI*.45, Math.PI*.45, false); s.closePath();
        const l = mesh(extX(s, 1.6, .1), steel); l.position.x = v.x - .8; l.rotation.x = k*1.1; o.add(l); });
      o.add(cylX(1.9, 6, steel, -28));
      PA("A5", o, CAM, [CAM[0], CAM[1]-4, CAM[2]+14]); }
    PA("A1", box(1.2, .5, .5, steel), [-29.6, CAM[1]+1.9, CAM[2]], [-36, CAM[1]+8, CAM[2]+14]);
    { const s = rrect(5, 9, 1.6); s.holes.push(circle(0,0,2)); s.holes.push(circle(0,3.2,.45)); s.holes.push(circle(0,-3.2,.45));
      PA("A2", mesh(extX(s, .5, .05), steel), [-26.6, CAM[1], CAM[2]], [-34, CAM[1]-4, CAM[2]+14]); }
    [3.2,-3.2].forEach(dy=>PA("A3", bolt(V(1,0,0), .4, 2, zinc, .75), [-27.1, CAM[1]+dy, CAM[2]], [-40, CAM[1]-4+dy, CAM[2]+14]));
    { const o = new THREE.Group(); const g = mesh(extX(gearShape(10.3, 10.9, 72, 2), 2.6), steel); o.add(g); o.add(cylX(3.4, 3, steel, 1.3));
      const web = mesh(extX(disc(8.6, 3.4), .8), M.dark()); web.position.x = -.05; o.add(web);
      PA("A12", o, [-32, CAM[1], CAM[2]], [-48, CAM[1]-4, CAM[2]+14]); }
    PA("A10", washer(V(1,0,0), 2.2, .7, .4, steel), [-32.4, CAM[1], CAM[2]], [-56, CAM[1]-4, CAM[2]+14]);
    PA("A4", bolt(V(1,0,0), .6, 3.6, zinc, 1), [-32.7, CAM[1], CAM[2]], [-62, CAM[1]-4, CAM[2]+14]);
    /* tuchos e varetas */
    VAL.forEach(v=>{
      PA("A11", wrap(cylY(1.2, 4.2, steel, 0, 2.1, 0), cylY(1.45, .4, steel, 0, .2, 0)), [v.x, CAM[1]+2.2, CAM[2]], [v.x, CAM[1]-14, CAM[2]+14]);
      const pr = new THREE.Group(); const pts = [V(0,0,0), V(0, 36, -1)]; const len = pts[1].length();
      const rod = cylY(.38, len, steel, 0, len/2, 0); pr.add(rod); pr.add(sphere(.55, steel, 0, 0, 0)); pr.add(sphere(.55, steel, 0, len, 0)); pr.rotation.x = -Math.atan2(1, 36);
      PA("A17", pr, [v.x, CAM[1]+5.6, CAM[2]-.4], [v.x, CAM[1]+30, CAM[2]+26]); });
    /* válvulas, assentos, molas, retentores e travas */
    VAL.forEach(v=>{
      const z = 0, hr = v.adm ? 2.1 : 1.85;
      const o = new THREE.Group(); o.add(lathe([[0,0],[hr,0],[hr,.25],[hr-.5,.75],[.38,2.4],[.38,16.3],[0,16.3]], M.steel(), 32));
      PA(v.adm ? "A26" : "A25", o, [v.x, SEAT, z], [v.x, SEAT+30, z-26]);
      PA("A8", annY(1.6, .5, .15, steel), [v.x, 45.1, z], [v.x, 45.1+34, z-26]);
      PA("A24", spring(1.25, .2, 5.2, 6, M.color(0x3a3d40,.6,.4)), [v.x, 45.25, z], [v.x, 45.25+38, z-26]);
      PA("A22", lathe([[.45,0],[1.6,0],[1.6,.35],[1.1,.8],[.45,.8]], steel, 24), [v.x, 50.3, z], [v.x, 50.3+42, z-26]);
      PA("A21", wrap(halfShellX(.48, .8, true, steel).rotateZ(Math.PI/2), halfShellX(.48, .8, false, steel).rotateZ(Math.PI/2)), [v.x, 50.7, z], [v.x, 50.7+45, z-26]); });
    /* eixo dos balancins, pedestais, balancins */
    PA("A15", cylX(1.1, 50, steel), SH, [SH[0], SH[1]+22, SH[2]+30]);
    [-1,1].forEach(s=>{ PA("A28", washer(V(1,0,0), 1.4, 1.12, .15, steel), [s*24.3, SH[1], SH[2]], [s*28, SH[1]+22, SH[2]+30]);
                        PA("A13", washer(V(1,0,0), 1.8, 1.12, .15, steel), [s*24.55, SH[1], SH[2]], [s*30.5, SH[1]+22, SH[2]+30]);
                        PA("A16", torus(1.15, .1, zinc, "x"), [s*24.9, SH[1], SH[2]], [s*33, SH[1]+22, SH[2]+30]); });
    CYL.forEach(cx=>{
      const o = new THREE.Group(); o.add(rbox(2.6, 5, 4, .5, cast)); o.children[0].position.y = -1.4; o.add(box(3.6, 1.2, 5, cast, 0, -4.2, 0));
      PA("A18", o, [cx, SH[1], SH[2]], [cx, SH[1]+12, SH[2]+30]);
      PA("A20", washer(V(0,1,0), .9, .45, .15, steel), [cx, SH[1]+1.15, SH[2]], [cx, SH[1]+30, SH[2]+30]);
      PA("A19", nut(V(0,1,0), .45, .8, zinc), [cx, SH[1]+1.6, SH[2]], [cx, SH[1]+34, SH[2]+30]); });
    VAL.forEach(v=>{
      const o = new THREE.Group(), m = M.color(0x7d8589,.6,.45);
      o.add(cylX(1.9, 2, m));
      o.add(box(1.6, 1.4, 4, m, 0, -.8, -2));
      const b = box(1.8, 1.6, 4.2, m, 0, -.2, 2.2); o.add(b);
      o.add(box(1.6, 1, 1.4, m, 0, -1.5, -4));
      const dx = v.adm ? .6 : -.6;
      PA(v.adm ? "A9" : "A23", o, [v.x+dx*0, SH[1], SH[2]], [v.x, SH[1]+16, SH[2]+30]);
      PA("A14", annX(1.15, 1.12, 1.9, M.bronze()), [v.x-.95, SH[1], SH[2]], [v.x-.95, SH[1]+10, SH[2]+40]);
      PA("A6", wrap(cylY(.4, 3.4, steel, 0, 0, 0), sphere(.5, steel, 0, -1.8, 0)), [v.x, SH[1]+.2, SH[2]+4.2], [v.x, SH[1]+24, SH[2]+40]);
      PA("A7", nut(V(0,1,0), .4, .6, zinc), [v.x, SH[1]+1.2, SH[2]+4.2], [v.x, SH[1]+28, SH[2]+40]); });
  }});
