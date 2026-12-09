/* conjunto cabeçote - 6075 P1 */
REG({ id:"9dc1d8cb-b027-464c-b745-6801497269df", modelo:"P1",
  onde:"Em cima do bloco do motor, embaixo da tampa de válvulas; coletor de admissão no lado direito e de escape no lado esquerdo; suporte do alternador na frente.",
  cam:[-1,.7,1.1],
  fonte:"Cabeçote: Manual de Serviço Linha 6000, p. 102 e 104-108 (remoção, inspeção, sedes de válvula recuadas 0,15 a 0,35 mm, guias, instalação com junta nova e aperto de 1 a 10 com óleo nas roscas; reaperto após 25 h e verificação após 500 h). Torques p. 79: parafuso do cabeçote (junta MLS) 90 ± 5 Nm + 60° + 60° (o texto do manual está embaralhado: conferir); pino do pedestal 18 ± 2 Nm; pino do coletor de admissão e de escape 13 ± 2 Nm; porcas de retenção do bico 25 ± 3 Nm. Suportes de elevação p. 82: dianteiros 49 ± 5 Nm, traseiros 25 ± 3 Nm (conferir). Suporte do alternador p. 81: 25 ± 3 Nm (conferir). Desenho P1 sem números nas peças; a quantidade de parafusos do cabeçote (10) segue o manual.",
  alias:{"A1":["A7","A22","A19","A12","A21","A17","A15"]},
  semModelo:{"A28":"Peça \"não pode ser trocado separado\" sem identificação clara no desenho do catálogo (provável item 11). Não foi modelada para não inventar a forma."},
  numDesenho:{"A4":"21","A5":"5","A6":"6","A7":"1","A9":"14","A12":"13","A14":"16","A15":"15","A17":"8","A19":"12","A24":"26","A26":"28","A27":"27"},
  steps:[
    {t:"Sedes e guias", d:"Sedes de admissão (A19) e anéis de escape (A12) resfriados a -60 °C antes de instalar; recuo na cabeça de 0,15 a 0,35 mm (p. 106). Guias (A22) prensadas e vedadores de haste (A21) (p. 107).", refs:["A19","A12","A22","A21"]},
    {t:"Selos e bujões", d:"Selos (A17) com selante e soquete sextavado (A15) no cabeçote (A7).", refs:["A17","A15","A7"]},
    {t:"Prisioneiros", d:"Prisioneiros dos pedestais (A23): <em>18 ± 2 Nm</em>; prisioneiros dos coletores (A16, A13): <em>13 ± 2 Nm</em> (p. 79). Prisioneiros (A2, A10) conforme o desenho.", refs:["A23","A16","A13","A2","A10"]},
    {t:"Junta do cabeçote", d:"Confira a saliência das camisas antes (p. 108). Junta nova (A9) com os pinos guia.", refs:["A9"]},
    {t:"Cabeçote no bloco", d:"Cabeçote (A7) e parafusos (A4) com arruelas (A8), óleo nas roscas, apertados de 1 a 10: <em>90 ± 5 Nm + 60° + 60°</em> (p. 79, conferir). Reaperto após 25 horas (p. 108).", refs:["A7","A4","A8"]},
    {t:"Bicos", d:"Suportes do bico (A5) com porcas (A20): <em>25 ± 3 Nm</em> (p. 79). Saliência do bico 3,2 mm (p. 107).", refs:["A5","A20"]},
    {t:"Olhais", d:"Olhal dianteiro (A6) com parafusos (A3) e olhal de içamento traseiro (A14) com parafusos (A18). Dianteiros <em>49 ± 5 Nm</em>, traseiros <em>25 ± 3 Nm</em> (p. 82, conferir).", refs:["A6","A3","A14","A18"]},
    {t:"Suporte do alternador", d:"Suporte (A24) com parafusos (A11, A29); chapa tensionadora (A26), parafuso (A25) e porca de náilon (A27). Suporte do alternador: <em>25 ± 3 Nm</em> (p. 81, conferir).", refs:["A24","A11","A29","A26","A25","A27"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const cast = M.color(0x8f989d,.5,.6), steel = M.steel(), zinc = M.zinc();
    const CYL = [-18,-6,6,18], Y0 = 35, HH = 11, L = 62, ZR = -13, ZL = 12;
    const BOLTS = []; [-24,-12,0,12,24].forEach(x=>{ BOLTS.push([x,-8.6]); BOLTS.push([x,8.2]); });
    /* cabeçote (A7) */
    { const o = new THREE.Group();
      const b = rbox(L, HH, ZL-ZR, 1, cast); b.position.set(0, Y0+HH/2, (ZL+ZR)/2); o.add(b);
      const deck = box(L-1, 1.4, ZL-ZR+1.2, cast, 0, Y0+HH-.7, (ZL+ZR)/2); o.add(deck);
      CYL.forEach(cx=>{
        const ip = mesh(extZ(rrect(7.4, 6, 1.6), 1.6, .2), cast); ip.position.set(cx, Y0+5, ZR-1.6); o.add(ip);
        o.add(box(4.6, 3.6, .3, M.dark(), cx, Y0+5, ZR-1.65));
        const sh = new THREE.Shape(); sh.absellipse(0,0,3.8,2.8,0,Math.PI*2,false); const ep = mesh(extZ(sh, 1.6, .2), cast); ep.position.set(cx, Y0+5.6, ZL); o.add(ep);
        const eh = new THREE.Shape(); eh.absellipse(0,0,2.6,1.7,0,Math.PI*2,false); const ed = mesh(extZ(eh, .1), M.dark()); ed.position.set(cx, Y0+5.6, ZL+1.62); o.add(ed);
        o.add(cylY(1.6, 2, cast, cx, Y0+HH+.4, 2.6)); o.add(cylY(.8, .2, M.dark(), cx, Y0+HH+1.45, 2.6));
        o.add(box(3, 1.2, 4, cast, cx, Y0+HH+.2, 6)); });
      BOLTS.forEach(([x,z])=>o.add(cylY(1.6, 1, cast, x, Y0+HH+.1, z)));
      o.add(cylX(3.2, 3, cast, -L/2-1, Y0+7, -2)); o.add(box(2, 6, 8, cast, -L/2-.4, Y0+6, -2));
      PA("A7", o, [0,0,0], [0,26,0]); }
    /* junta do cabeçote (A9) */
    { const s = rrect(L-2, ZL-ZR-1, 1.2); CYL.forEach(cx=>s.holes.push(circle(cx, 0, 5))); BOLTS.forEach(([x,z])=>s.holes.push(circle(x, -z, .8)));
      [[-27,7],[27,-7],[-12,-9],[12,9]].forEach(([x,z])=>s.holes.push(rrect(2.2, 1.4, .4, x, z)));
      const g = mesh(extY(s, .15), M.color(0x8b9195,.8,.35)); g.position.z = (ZL+ZR)/2 * 0;
      PA("A9", wrap(g), [0, Y0-.15, -.5], [0, Y0+8, -.5]); }
    /* parafusos do cabeçote (A4) e arruelas (A8) */
    BOLTS.forEach(([x,z])=>{ PA("A8", washer(V(0,1,0), 1.4, .75, .3, steel), [x, Y0+HH+.75, z], [x, Y0+HH+48, z]);
                            PA("A4", bolt(V(0,-1,0), .7, 13.4, zinc, 1.15), [x, Y0+HH+.9, z], [x, Y0+HH+56, z]); });
    /* sedes, guias, vedadores (posições das válvulas) */
    CYL.forEach(cx=>[[-2.3,true],[2.3,false]].forEach(([dx,adm])=>{ const x = cx+dx;
      PA(adm ? "A19" : "A12", annY(adm ? 2.2 : 1.95, adm ? 1.85 : 1.6, .7, M.color(0x8c7b6b,.6,.5)), [x, Y0, 0], [x, Y0-14, 0]);
      PA("A22", cylY(.65, 5.2, M.bronze()), [x, Y0+HH-2.2, 0], [x, Y0+HH+30, 0]);
      PA("A21", wrap(cylY(.62, .9, M.rubber()), place(torus(.62, .1, steel), 0, .3, 0)), [x, Y0+HH+.6, 0], [x, Y0+HH+36, 0]); }));
    /* selos (bujões de expansão) e soquete */
    [[-16,ZL+.05],[0,ZL+.05],[16,ZL+.05]].forEach(([x,z])=>PA("A17", wrap(rot(cylY(1.25, .3, steel), 90, 0, 0)), [x, Y0+2, z], [x, Y0+2, z+14]));
    [[-24,ZR-.05],[8,ZR-.05]].forEach(([x,z])=>PA("A17", wrap(rot(cylY(1.25, .3, steel), 90, 0, 0)), [x, Y0+2.4, z], [x, Y0+2.4, z-14]));
    PA("A15", wrap(hexX(.8, .8, steel)), [L/2+.3, Y0+3, 4], [L/2+12, Y0+3, 4]);
    /* prisioneiros */
    CYL.forEach(cx=>PA("A23", cylY(.4, 7, steel), [cx, Y0+HH+3.2, 4], [cx, Y0+HH+22, 4]));
    CYL.forEach(cx=>[-2.8,2.8].forEach(dx=>PA("A16", cylZ(.4, 4, steel), [cx+dx, Y0+5, ZR-2.4], [cx+dx, Y0+5, ZR-18])));
    CYL.forEach(cx=>[-4.4,4.4].forEach(dx=>PA("A13", cylZ(.4, 4, steel), [cx+dx, Y0+5.6, ZL+2.2], [cx+dx, Y0+5.6, ZL+18])));
    CYL.forEach(cx=>PA("A2", cylY(.4, 7, steel), [cx+2.6, Y0+HH+3.2, 6], [cx+2.6, Y0+HH+24, 6]));
    [-1.8,1.8].forEach(dz=>PA("A10", cylX(.4, 8, steel), [-L/2-4, Y0+7, -2+dz*1.6], [-L/2-24, Y0+7, -2+dz*1.6]));
    /* suportes do bico com porcas */
    CYL.forEach(cx=>{ const o = new THREE.Group(); o.add(box(1.4, .8, 6, steel, 0, 0, 0)); o.add(box(1.4, 1.2, 1, steel, 0, -.6, -2.6));
      PA("A5", o, [cx+1, Y0+HH+1.6, 4.4], [cx+1, Y0+HH+16, 10]);
      PA("A20", nut(V(0,1,0), .4, .7, zinc), [cx+2.6, Y0+HH+2.4, 6], [cx+2.6, Y0+HH+28, 6]); });
    /* olhais de içamento */
    { const s = new THREE.Shape(); s.moveTo(-3,0); s.lineTo(3,0); s.lineTo(2,6); s.absarc(0,6,2,0,Math.PI,false); s.lineTo(-3,0); s.holes.push(circle(0,6,1.1));
      const o1 = mesh(extZ(s, .8, .1), M.dark()); o1.position.z = -.4;
      PA("A6", wrap(rot(o1, 0, 90, 0)), [-L/2+5, Y0+HH, -6], [-L/2+5, Y0+HH+20, -18]);
      const o2 = mesh(extZ(s, .8, .1), M.dark()); o2.position.z = -.4;
      PA("A14", wrap(rot(o2, 0, 90, 0)), [L/2-5, Y0+HH, 6], [L/2-5, Y0+HH+20, 18]); }
    [-1.8,1.8].forEach(dz=>PA("A3", bolt(V(0,-1,0), .4, 1.6, zinc, .75), [-L/2+5, Y0+HH+.7, -6+dz], [-L/2+5, Y0+HH+30, -18+dz]));
    [-1.8,1.8].forEach(dz=>PA("A18", bolt(V(0,-1,0), .5, 2, zinc, .9), [L/2-5, Y0+HH+.7, 6+dz], [L/2-5, Y0+HH+30, 18+dz]));
    /* suporte do alternador e chapa tensionadora */
    const AB = [-L/2-6, Y0-6, -14];
    { const o = new THREE.Group(), m = M.cast();
      const s = poly([[0,0],[10,0],[12,8],[8,16],[2,16],[-2,8]]); s.holes.push(circle(6,12,1)); s.holes.push(circle(3,3,.6)); s.holes.push(circle(8,3,.6));
      const pl = mesh(extX(s, 1.2, .2), m); o.add(pl); o.add(cylZ(1.6, 6, m, .6, 12, -6));
      PA("A24", o, AB, [AB[0]-22, AB[1], AB[2]-10]); }
    PA("A11", bolt(V(1,0,0), .5, 2.6, zinc, .9), [AB[0]-.4, AB[1]+3, AB[2]-3], [AB[0]-34, AB[1]+3, AB[2]-13]);
    PA("A29", bolt(V(1,0,0), .5, 3.6, zinc, .9), [AB[0]-.4, AB[1]+3, AB[2]-8], [AB[0]-34, AB[1]+3, AB[2]-18]);
    PA("A25", bolt(V(0,0,1), .5, 10, zinc, .9), [AB[0]+.6, AB[1]+12, AB[2]-12.4], [AB[0]-28, AB[1]+12, AB[2]-30]);
    PA("A27", nut(V(0,0,1), .5, 1, zinc), [AB[0]+.6, AB[1]+12, AB[2]-1.8], [AB[0]-28, AB[1]+12, AB[2]+6]);
    { const s = rrect(14, 2.6, 1.3); s.holes.push(rrect(9, 1, .5, 1, 0)); s.holes.push(circle(-5.6, 0, .6));
      PA("A26", mesh(extX(s, .5, .05), steel), [-L/2-1.4, Y0+4, -6], [-L/2-22, Y0+14, -18]); }
  }});
