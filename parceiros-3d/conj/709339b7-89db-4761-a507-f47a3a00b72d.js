/* Diferencial — 6075 P1 (FIG87), eixo dianteiro 4WD (peças ZF) */
REG({ id:"709339b7-89db-4761-a507-f47a3a00b72d", modelo:"P1",
  onde:"No centro do eixo dianteiro 4WD, dentro da carcaça: a gaiola do diferencial gira com a coroa; dentro dela, satélites, planetárias e o pacote de lamelas que limita o deslizamento entre as rodas.",
  cam:[.9,.6,1.2],
  fonte:"Desenho FIG87 do catálogo P1 (a carcaça e a tampa aparecem só como referência; a tampa está na figura FIG88). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. Passos na ordem do desenho; a montagem do pacote de discos com a face de atrito do primeiro disco virada para os discos segue a mesma ideia do diferencial Carraro, p. 533. A espessura da lamela externa é escolhida na montagem. Medidas estimadas.",
  steps:[
    {t:"Gaiola", d:"Gaiola do diferencial (10) na bancada.", refs:["10"]},
    {t:"Pacote de lamelas", d:"Intercale lamelas externas (20) e internas (30) nos dois lados, com a arruela (16) encostada na planetária. A espessura da lamela externa acerta a folga do pacote.", refs:["20","30","16"]},
    {t:"Planetárias", d:"Engrenagens planetárias (40) sobre os pacotes de lamelas.", refs:["40"]},
    {t:"Satélites", d:"Satélites (50) com as arruelas (60) e o eixo do diferencial (70) passando por elas.", refs:["50","60","70"]},
    {t:"Trava", d:"Pino elástico (90) prende o eixo do diferencial na gaiola. Depois feche com a tampa (figura FIG88).", refs:["90"]}],
  build(P){
    const st = () => M.steel();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    const latheY = (pts, m) => { m.side = THREE.DoubleSide; return wrap(lathe(pts, m, 32)); };
    /* 10 gaiola: corpo aberto do lado +Z (fechado pela tampa), cubo do lado -Z */
    { const o = new THREE.Group(), m = M.cast();
      o.add(latheZ([[3.65,-13.4],[3.65,-10],[5,-9.4],[7.6,-8.6],[8.8,-7.8],[8.8,6.2],[9.6,6.2],[9.6,7],[7.2,7],[7.2,-7.1],[3,-7.7],[3,-13.4]], m));
      [1,-1].forEach(u=>o.add(cylY(1.5, 1.2, m, 0, u*8.9, 0)));
      for(let i=0;i<12;i++){ const a = i/12*Math.PI*2; o.add(cylZ(.45, .25, M.dark(), Math.cos(a)*8.3, Math.sin(a)*8.3, 7.05)); }
      for(let i=0;i<8;i++){ const a = i/8*Math.PI*2 + .2; const g = rbox(1.2, 1.1, 10, .4, M.dark()); g.position.set(Math.cos(a)*7.25, Math.sin(a)*7.25, -.5); g.rotation.z = a; g.scale.set(.6,1,1); o.add(g); }
      [1,-1].forEach(u=>{ const w = rbox(.4, 6, 7, .3, M.dark()); w.position.set(u*8.75, 0, -1); o.add(w); });
      P("10", o, [0,0,0], [0,0,-62], true); }
    /* lamelas: s = +1 lado da tampa, -1 lado do cubo */
    const outerLug = () => { const sh = new THREE.Shape(), N = 8;
      for(let i=0;i<=N*12;i++){ const a = i/(N*12)*Math.PI*2 + .2, r = 6.7 + .55*(Math.cos(N*a/2*1) > .7 ? 1 : 0); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? sh.lineTo(x,y) : sh.moveTo(x,y); }
      sh.holes.push(circle(0,0,4.2)); return sh; };
    [1,-1].forEach(s=>{
      P("16", annZ(4.4, 2.8, .3, st()), [0,0,s*3.6-(s<0?.3:0)], [0,0,s*14], true);
      for(let k=0;k<9;k++){ const z = s*(4.05 + k*.32), isOut = k%2===0;
        const zz = z - (s<0 ? .26 : 0);
        if(isOut) P("20", wrap(mesh(extZ(outerLug(), .26), M.color(0x8b9196,.7,.4))), [0,0,zz], [0,0,s*(17 + k*1.8)], true);
        else { const sh = gearShape(6.25, 6.35, 60); sh.holes.push(gearShape(3.1, 3.35, 22)); P("30", wrap(mesh(extZ(sh, .26), M.color(0x6a5a44,.2,.7))), [0,0,zz], [0,0,s*(17 + k*1.8)], true); } } });
    /* 40 planetárias (com estriado interno para as semiárvores) */
    [1,-1].forEach(s=>{ const o = new THREE.Group(), m = st();
      o.add(latheZ([[2,0],[4.3,0],[4.3,.5],[3.4,1.9],[2.4,2.4],[2,2.4]].map(([r,z])=>[r, -s*z]), m));
      const t = mesh(extZ(gearShape(3.5, 4.25, 16, 2.2), 1.4, .05), m); t.position.z = s>0 ? -1.9 : .5; o.add(t);
      P("40", o, [0,0,s*3.6], [0,0,s*10], true); });
    /* 50 satélites e 60 arruelas, no eixo 70 (vertical) */
    [1,-1].forEach(u=>{ const o = new THREE.Group(), m = st();
      o.add(latheY([[1,0],[3.1,0],[3.1,.4],[2.2,1.8],[1.4,2.4],[1,2.4]].map(([r,y])=>[r, -u*y]), m));
      const t = mesh(extY(gearShape(2.4, 3.1, 11, 1), 1.2, .05), m); t.position.y = u>0 ? -1.6 : .4; o.add(t);
      P("50", o, [0,u*5.4,0], [0,u*14,0], true);
      P("60", latheY([[.95,0],[3.1,0],[3.1,-u*.15],[.95,-u*.35]].map(([r,y])=>[r,y]), st()), [0,u*5.45,0], [0,u*20,0], true); });
    P("70", cylY(.95, 17.4, st()), [0,0,0], [16,0,0], true);
    P("90", cylX(.25, 3.2, M.dark()), [0,7.8,0], [0,26,0], true);
  }});
