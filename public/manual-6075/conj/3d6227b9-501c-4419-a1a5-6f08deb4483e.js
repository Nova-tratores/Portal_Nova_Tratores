/* barra de tração (levante traseiro) */
REG({ id:"3d6227b9-501c-4419-a1a5-6f08deb4483e",
  onde:"Embaixo da traseira do trator, preso na carcaça do eixo traseiro: o suporte recebe a barra de tração, que pivota no pino dianteiro e sai para trás com a forquilha de engate.",
  cam:[1.1,.6,1.1],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Suporte na carcaça", d:"Encoste o suporte (19) na carcaça traseira. Nas abas da frente: arruela lisa (2), arruela de pressão (5) e parafuso M16 x 40 (9), três de cada lado.", refs:["19","2","5","9"]},
    {t:"Prisioneiros de cima", d:"Prisioneiros M16 (8) nos furos de cima das abas, com arruela grossa (3), arruela de pressão (5) e porca M16 (17).", refs:["8","3","5","17"]},
    {t:"Parafusos de baixo", d:"Dois parafusos M16 x 50 (10) de baixo para cima na chapa do suporte, com arruela lisa (2) e arruela de pressão (5).", refs:["10","2","5"]},
    {t:"Barra de tração", d:"Passe a barra (18) entre as chapas furadas do suporte e prenda a ponta dianteira com o pino pivô (4), travado pelo pino gancho (7).", refs:["18","4","7"]},
    {t:"Travar a posição", d:"Escolha os furos das chapas que dão a posição lateral da barra e coloque os dois pinos (14) um de cada lado dela, travados com as cupilhas (15).", refs:["14","15"]},
    {t:"Forquilha de engate", d:"Forquilha (6) sobre a ponta da barra com dois parafusos M16 x 85 (11), arruelas lisas (12), arruelas de pressão (13) e porcas (16).", refs:["6","11","12","13","16"]},
    {t:"Pino de engate", d:"O pino (1) atravessa a forquilha e a barra para prender o implemento; trave com o pino gancho (7).", refs:["1","7"]}],
  build(P){
    const zinc = M.zinc(), stl = M.steel();
    const DB = [18,-24,0];
    const add = (a,b) => a.map((v,i)=>v+b[i]);
    /* 19: suporte */
    { const o = new THREE.Group(), m = M.dark();
      const side = poly([[0,-17.6],[30,-17.6],[30,-6],[5,30],[0,30]]);
      [-10.6, 9.4].forEach(z=>{ const p = mesh(extZ(side, 1.2, .05), m); p.position.z = z; o.add(p); });
      /* abas da frente com furos */
      [1,-1].forEach(sd=>{ const s = rrect(6, 42, .8, 0, 9); [26,18,10,2].forEach(y=>s.holes.push(circle(0,y,.85)));
        const f = mesh(extX(s, 1.2, .05), m); f.position.set(-1.2, 0, sd*13); o.add(f);
        o.add(box(1.2, 42, 4, m, -.6, 9, sd*10)); });
      /* chapa de cima (pivô) e chapa de baixo furadas */
      const top = rrect(30, 19.6, .8, 15, 0); top.holes.push(circle(4,0,1.3)); top.holes.push(circle(8,-7,.85)); top.holes.push(circle(8,7,.85));
      for(let k=0;k<7;k++) top.holes.push(circle(24, -9+k*3, 1));
      const t1 = mesh(extY(top, 1.2, .05), m); t1.position.y = -12.2; o.add(t1);
      const bot = rrect(12, 19.6, .8, 24, 0); for(let k=0;k<7;k++) bot.holes.push(circle(24, -9+k*3, 1));
      const t2 = mesh(extY(bot, 1.2, .05), m); t2.position.y = -17.6; o.add(t2);
      P("19", o, [0,0,0], [0,0,0]); }
    /* 9 + 2 + 5: parafusos das abas (3 por lado) */
    [1,-1].forEach(sd=>[18,10,2].forEach(y=>{ const z = sd*13;
      P("2", washer(V(1,0,0), 1.5, .83, .2, zinc), [.1,y,z], [8,0,sd*2]);
      P("5", torus(1.07,.17, M.dark(), "x"), [.38,y,z], [11,0,sd*2]);
      P("9", bolt(V(-1,0,0), .8, 4, zinc, 1.2), [.55,y,z], [15,0,sd*2]); }));
    /* 8 + 3 + 5 + 17: prisioneiros de cima */
    [1,-1].forEach(sd=>{ const z = sd*13, y = 26;
      P("8", cylX(.8, 7, zinc, .5), [0,y,z], [22,0,sd*3]);
      P("3", washer(V(1,0,0), 1.67, .84, .635, zinc), [.32,y,z], [12,0,sd*3]);
      P("5", torus(1.07,.17, M.dark(), "x"), [.82,y,z], [15,0,sd*3]);
      P("17", nut(V(1,0,0), .8, 1.3, zinc), [1.65,y,z], [18,0,sd*3]); });
    /* 10 + 2 + 5: parafusos de baixo para cima */
    [-7,7].forEach(z=>{
      P("2", washer(V(0,-1,0), 1.5, .83, .2, zinc), [8,-12.3,z], [0,-10,0]);
      P("5", torus(1.07,.17, M.dark(), "y"), [8,-12.55,z], [0,-13,0]);
      P("10", bolt(V(0,1,0), .8, 5, zinc, 1.2), [8,-12.75,z], [0,-17,0]); });
    /* 18: barra de tração */
    { const o = new THREE.Group(), m = M.black();
      const s = rrect(96, 6, .5, 46, 0); [4,12,70,78,90].forEach(x=>s.holes.push(circle(x,0,x<20?1.35:x>85?1.6:.85)));
      const b = mesh(extY(s, 3.4, .1), m); b.position.y = -1.7; o.add(b);
      P("18", o, [0,-14.3,0], DB); }
    /* 4: pino pivô + 7 */
    { const o = new THREE.Group(); o.add(cylY(1.245, 11, stl, 0, -5.5, 0)); o.add(cylY(1.7, .8, stl, 0, .4, 0)); o.add(cylZ(.32, 2.8, zinc, 0, -10.2, 0));
      P("4", o, [4,-11,0], [0,30,0]); }
    const lpin = () => { const o = new THREE.Group(); o.add(cylZ(.3, 4.5, stl, 0, 0, 0)); const r = torus(1.8, .3, zinc, "x"); r.position.set(0, 1.5, 1.6); o.add(r); return o; };
    P("7", lpin(), [4,-21.2,0], [0,-14,0]);
    /* 14 + 15: pinos de posição e cupilhas */
    [-4.5,4.5].forEach(z=>{ const o = new THREE.Group(); o.add(cylY(.95, 9, stl, 0, -4.5, 0)); o.add(cylY(1.3, .6, stl, 0, .3, 0));
      P("14", o, [24,-11,z], [0,26,0]);
      const c = tube([[0,0,-2.2],[0,0,2.2],[0,.6,2.6],[0,1.2,2.2],[0,1.4,0],[0,1.0,-1.2],[0,1.3,-2.4]], .1, zinc, 60);
      P("15", c, [24,-19.6,z], [0,-14,z*2]); });
    /* 6: forquilha */
    { const o = new THREE.Group(), m = M.cast();
      const pl = rrect(16, 6, .6, 8, 0); pl.holes.push(circle(4,0,.85)); pl.holes.push(circle(12,0,.85));
      o.add(mesh(extY(pl, 2.2, .1), m));
      const up = box(4, 6.2, 6, m, 17.5, 3.5, 0); up.rotation.z = -.5; o.add(up);
      const hd = rrect(9, 7, 1.6, 23.5, 0); hd.holes.push(circle(24,0,1.6));
      const h = mesh(extY(hd, 2.6, .1), m); h.position.y = 5; o.add(h);
      P("6", o, add([66,-12.6,0],[0,0,0]), add(DB,[0,12,0])); }
    /* pino de engate 1 + 7 */
    { const o = new THREE.Group(); o.add(cylY(1.5, 16, stl, 0, -8, 0)); o.add(cylY(2, .8, stl, 0, .4, 0));
      const h = mesh(new THREE.TorusGeometry(2.2, .3, 10, 30, Math.PI*1.3), zinc); h.position.y = 2.6; h.rotation.z = -.15*Math.PI; o.add(h);
      o.add(cylZ(.32, 3.6, zinc, 0, -14.5, 0));
      P("1", o, [90,-5,0], add(DB,[0,26,0])); }
    P("7", lpin(), [90,-19.5,0], add(DB,[0,-12,0]));
    /* 11 + 12 + 13 + 16: parafusos da forquilha */
    [70,78].forEach(x=>{
      P("11", bolt(V(0,-1,0), .8, 8.5, zinc, 1.2), [x,-10.4,0], add(DB,[0,26,0]));
      P("12", washer(V(0,-1,0), 1.5, .84, .2, zinc), [x,-16.1,0], add(DB,[0,-6,0]));
      P("13", torus(1.07,.17, M.dark(), "y"), [x,-16.4,0], add(DB,[0,-9,0]));
      P("16", nut(V(0,1,0), .8, 1.3, zinc), [x,-17.3,0], add(DB,[0,-12,0])); });
  }});
