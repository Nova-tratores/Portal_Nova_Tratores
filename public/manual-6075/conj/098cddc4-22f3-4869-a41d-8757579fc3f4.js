/* trem de válvulas */
REG({ id:"098cddc4-22f3-4869-a41d-8757579fc3f4",
  onde:"No cabeçote e no bloco do motor: eixo dos balancins sobre o cabeçote (sob a tampa de válvulas), varetas e tuchos descendo pelo lado direito até a árvore de cames no bloco, com a engrenagem na frente do motor.",
  cam:[-.85,.55,-1.25],
  fonte:"Montagem do eixo dos balancins: Manual de Serviço Linha 6000, p. 103. Válvulas: p. 107. Varetas e sequência de instalação: p. 108. Árvore de cames: p. 113. Folga das válvulas: p. 52. Medidas: p. 70, 71 e 112. Torques: tabela da p. 79 e 80 (leitura da tabela na ordem dos itens).",
  alias:{"1":["2","3","4","5","6","7","8","9","10","11","12"]},
  loff:{"1":[0,8,0]},
  steps:[
    {t:"Árvore de cames", d:"Monte o subconjunto da árvore de cames (19) com a engrenagem (17) termoencolhida, a chaveta (13) e a placa de encosto (15). A folga axial vem ajustada de fábrica entre <em>0,15 e 0,5 mm</em> (p. 113). Parafusos da placa de impulso (14): <em>25 +/- 3</em> Nm (p. 80).", refs:["19","17","13","15","14"]},
    {t:"Tuchos", d:"Instale os tuchos (16) nas guias do bloco, lubrificados. Diâmetro externo do tucho: <em>23.95 - 23.97</em> mm; guia: <em>24.00 - 24.02</em> mm (p. 112).", refs:["16"]},
    {t:"Válvulas", d:"Aplique óleo de motor limpo nas hastes e instale as válvulas de escape (21) e admissão (23) na posição original. Disposição: <em>Ex – In – Ex – In – Ex – In – Ex – In</em> (p. 70).", refs:["21","23"]},
    {t:"Molas e travas", d:"Base da mola (18), molas (24) e retentor (20). Comprima a mola com o compressor e encaixe as travas novas (22). A cabeça da válvula deve ficar entre <em>2 mm dentro da cabeça e 0,1 mm projetados para fora</em> (p. 107).", refs:["18","24","20","22"]},
    {t:"Varetas", d:"Insira as varetas (25) nas posições originais (marcadas na desmontagem). Comprimento: <em>309.30 – 310.50 mm</em>; planura <em>dentro de 0,25 mm TIR</em> (p. 71, 108).", refs:["25"]},
    {t:"Montar o eixo dos balancins", d:"Porca (11) no parafuso de ajuste (8) de cada balancim. Eixo (2) nos pedestais (10, 9 com o pino 12) com os furos de óleo coincidindo. Balancins de admissão (4) e escape (3) com as bordas inclinadas uma para a outra, molas (6) entre arruelas (5), e nas pontas calços, tampões (7) e anel seeger (p. 103).", refs:["8","11","2","10","9","12","4","3","6","5","7"]},
    {t:"Instalar o conjunto", d:"Afaste os parafusos de ajuste, instale o conjunto (1) no cabeçote e aperte as porcas. Porca de montagem do pedestal: <em>36 +/- 4</em> Nm (tabela da p. 79).", refs:["1"]},
    {t:"Folga das válvulas", d:"Cilindro nº 1 no PMS de compressão; solte a porca (11), gire o parafuso (8) até o calibrador deslizar firme entre balancim e haste. Folga a frio: admissão <em>0.3 mm</em>, escape <em>0.4 mm</em> (p. 52). Aperte a porca e confira.", refs:["8","11"]}],
  build(P){
    const PITCH = 11.6, CYL = [-1.5,-.5,.5,1.5].map(k=>k*PITCH);
    const SY = 15.8, VZ = 3.6, PZ = -2.6, CAMY = -24.2, CAMZ = -6.5, UP = 28, EX = 1.45;
    const valves = []; CYL.forEach(cx=>{ valves.push({x:cx-2.7, ex:true}); valves.push({x:cx+2.7, ex:false}); });
    const steel = M.steel(), dark = M.dark();
    /* eixo dos balancins */
    P("2", wrap(cylX(1.0, 44.4, M.steel()), cylY(.18,.1, dark, -8, 1.0, 0), cylY(.18,.1, dark, 8, 1.0, 0)), [0,SY,0], [0,SY+UP,9], true);
    [-1,1].forEach(s=>P("7", cylX(.95, .5, M.zinc()), [s*22.45,SY,0], [s*25.5,SY+UP,9], true));
    /* pedestais */
    const pedestal = () => { const sh = poly([[-1.8,-3.8],[1.8,-3.8],[1.8,.4],[1.2,1.7],[-1.2,1.7],[-1.8,.4]]); sh.holes.push(circle(0,0,1.03));
      const m = mesh(extX(sh, 2.6, .06), M.cast()); m.position.x = -1.3; return wrap(m, cylY(.42,.06, dark, 0, 1.75, .6)); };
    CYL.forEach((cx,i)=>P(i===2 ? "9" : "10", pedestal(), [cx,SY,0], [cx*EX,SY+UP,0], true));
    P("12", cylY(.24, 3.2, M.zinc()), [CYL[2],SY+1.4,-.6], [CYL[2]*EX,SY+UP+6,-.6], true);
    /* balancins */
    const rocker = (m) => { const sh = poly([[-4.1,-1.7],[-4.1,-.9],[-2.2,.7],[-1.2,1.45],[1.0,1.5],[3.3,1.0],[3.3,-.6],[1.6,-.9],[1.0,-1.45],[-1.2,-1.5],[-3.2,-2.3],[-3.95,-2.3]]);
      sh.holes.push(circle(0,0,1.02)); sh.holes.push(circle(2.6,.2,.4)); const o = mesh(extX(sh, 2.0, .08), m); o.position.x = -1; return wrap(o); };
    valves.forEach(v=>{
      P(v.ex ? "3" : "4", rocker(v.ex ? M.dark() : M.steel()), [v.x,SY,0], [v.x*EX,SY+UP,0], true);
      const sc = wrap(cylY(.4, 3.6, M.zinc(), 0, -.1, 0), sphere(.45, M.zinc(), 0, -1.95, 0), box(.12,.25,.85, dark, 0, 1.65, 0));
      P("8", sc, [v.x,SY+.3,PZ], [v.x*EX,SY+.3+UP-5,PZ], true);
      P("11", nut(V(0,1,0), .4, .6, M.zinc()), [v.x,SY+1.35,PZ], [v.x*EX,SY+UP+3.6,PZ], true);
    });
    /* molas e arruelas do eixo */
    CYL.slice(0,3).forEach(cx=>{
      const sp = rot(spring(1.3, .15, 3.7, 6, M.dark()), 0, 0, -90);
      P("6", wrap(sp), [cx+3.95,SY,0], [(cx+5.8)*EX-1.85,SY+UP,0], true);
      P("5", annX(1.6, 1.03, .15, M.zinc()), [cx+3.8,SY,0], [(cx+3.8)*EX,SY+UP,0], true);
      P("5", annX(1.6, 1.03, .15, M.zinc()), [cx+7.65,SY,0], [(cx+7.8)*EX,SY+UP,0], true); });
    P("5", annX(1.6, 1.03, .15, M.zinc()), [-21.3,SY,0], [-21.3*EX-1,SY+UP,0], true);
    P("5", annX(1.6, 1.03, .15, M.zinc()), [21.15,SY,0], [21.15*EX+1,SY+UP,0], true);
    /* válvulas e molas */
    valves.forEach(v=>{
      const R = v.ex ? 1.9 : 2.02;
      P(v.ex ? "21" : "23", lathe([[0,0],[R,0],[R,.22],[R-.15,.38],[.55,1.5],[.35,2.4],[.35,13.35],[0,13.35]], v.ex ? M.color(0x7d8589,.6,.45) : M.steel(), 36), [v.x,0,VZ], [v.x,-16,VZ], true);
      P("18", annY(1.375, .75, .15, M.zinc()), [v.x,7.5,VZ], [v.x,11.5,VZ], true);
      P("24", spring(1.5, .22, 4.5, 7, M.color(0x4a5a8a,.5,.5)), [v.x,7.65,VZ], [v.x,16.6,VZ], true);
      P("20", lathe([[.5,-.4],[1.0,-.4],[1.75,0],[1.75,.35],[.5,.35]], M.steel(), 32), [v.x,12.4,VZ], [v.x,26,VZ], true);
      [0,1].forEach(k=>{ const g = mesh(new THREE.CylinderGeometry(.45,.6,.9,16,1,false,k*Math.PI,Math.PI), M.dark());
        P("22", wrap(g), [v.x,12.6,VZ], [v.x,29.6,VZ+(k?-.6:.6)], true); });
    });
    /* varetas e tuchos */
    const top = SY-2.2, bot = CAMY+1.8+5, L = Math.hypot(top-bot, PZ-CAMZ), ang = Math.atan2(PZ-CAMZ, top-bot);
    valves.forEach((v,i)=>{
      const pr = wrap(cylY(.5, L-.6, M.steel()), sphere(.5, M.steel(), 0, -L/2+.3, 0), cylY(.55, .5, M.steel(), 0, L/2-.25, 0));
      pr.rotation.x = ang;
      P("25", wrap(pr), [v.x,(top+bot)/2,(PZ+CAMZ)/2], [v.x,(top+bot)/2,(PZ+CAMZ)/2-12], true);
      P("16", lathe([[0,0],[1.3,0],[1.3,.4],[1.2,.5],[1.2,5],[.9,5],[.9,4.4],[0,4.4]], M.steel(), 32), [v.x,CAMY+1.8,CAMZ], [v.x,CAMY+1.8-4,CAMZ-12], true);
    });
    /* árvore de cames */
    { const o = new THREE.Group(), m = M.color(0x9aa1a5,.7,.4);
      o.add(cylX(1.5, 51, m, -1)); o.add(cylX(1.6, 4.2, m, -26.4));
      [-23.2,-11.6,0,11.6,23.2].forEach(x=>o.add(cylX(2.45, 2.2, m, x)));
      valves.forEach((v,i)=>{ const s = new THREE.Shape(), N = 48, ph = i*1.9;
        for(let k=0;k<=N;k++){ const a = k/N*Math.PI*2, c = Math.max(0, Math.cos(a-ph)), r = 1.8 + (v.ex ? .69 : .63)*Math.pow(c,3); const X = Math.cos(a)*r, Y = Math.sin(a)*r; k ? s.lineTo(X,Y) : s.moveTo(X,Y); }
        const l = mesh(extX(s, 1.6), m); l.position.x = v.x-.8; o.add(l); });
      P("19", o, [0,CAMY,CAMZ], [-30,CAMY-6,CAMZ], true); }
    P("13", box(1.2,.35,.32, M.zinc()), [-26.6,CAMY+1.65,CAMZ], [-30-26.6,CAMY-6+3.5,CAMZ], true);
    { const s = rrect(11.6, 5, 2.4); s.holes.push(circle(0,0,1.65)); [4.2,-4.2].forEach(a=>s.holes.push(circle(a,0,.45)));
      const m = mesh(extX(s, .5, .05), M.steel()); m.position.x = -.25;
      P("15", wrap(m), [-24.55,CAMY,CAMZ], [-60,CAMY-6,CAMZ], true); }
    [4.2,-4.2].forEach(a=>P("14", bolt(V(1,0,0), .4, 2.0, M.zinc(), .65), [-24.85,CAMY,CAMZ-a], [-66,CAMY-6,CAMZ-a], true));
    { const s = gearShape(8.75, 9.2, 72, 1.6); [4.2,-4.2].forEach(a=>s.holes.push(circle(a,0,1.15)));
      const g = mesh(extX(s, 2.4, .05), M.steel()); g.position.x = -1.2;
      const hub = annX(3.2, 1.6, .6, M.steel(), -1.8);
      const web = annX(8.2, 6.4, .4, M.dark(), 1.21);
      P("17", wrap(g, hub, web), [-26.2,CAMY,CAMZ], [-74,CAMY-6,CAMZ], true); }
  }});
