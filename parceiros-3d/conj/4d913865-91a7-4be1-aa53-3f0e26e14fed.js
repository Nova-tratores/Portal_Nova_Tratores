/* vedações do capô / radiador */
REG({ id:"4d913865-91a7-4be1-aa53-3f0e26e14fed",
  onde:"Debaixo do capô: borrachas em volta da traseira do radiador (em cima, embaixo e nas laterais) e no contorno do defletor de calor, vedando contra o capô para o ar quente não voltar ao radiador.",
  cam:[1.2,.7,1.1],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Vedação de cima do radiador", d:"Suporte (15) em cima do radiador; borracha superior (1) presa nele com parafusos M6 x 20 (9), arruelas (7) e os dois parafusos M6 curtos (3).", refs:["15","1","9","7","3"]},
    {t:"Laterais do radiador", d:"Suportes de vedação lateral do capô, esquerdo (6) e direito (12), nos lados do radiador; vedações laterais superiores (11) no topo de cada um.", refs:["6","12","11"]},
    {t:"Vedação de baixo", d:"Borracha inferior (8) embaixo do radiador, com arruelas do radiador (10) e porcas flangeadas M8 (13) nos prisioneiros, e os dois rebites plásticos (5) nas pontas.", refs:["8","10","13","5"]},
    {t:"Contorno do defletor", d:"Borrachas do defletor de calor, direita (16) e esquerda (17), nos prisioneiros do defletor com arruelas largas (14) e porcas M6 (4).", refs:["16","17","14","4"]},
    {t:"Borracha do meio", d:"Borracha do meio (2) no alto, emendando as duas laterais com parafusos M6 x 20 (9) e arruelas largas (14).", refs:["2","9","14"]}],
  build(P){
    const zinc = M.zinc(), rub = M.rubber();
    /* faixa a partir de uma linha central, no plano YZ (extX: x da forma = -Z) */
    const band = (pts, w) => { const L = [], R = [];
      pts.forEach((p,i)=>{ const a = pts[Math.max(0,i-1)], b = pts[Math.min(pts.length-1,i+1)];
        let dx = b[0]-a[0], dy = b[1]-a[1]; const l = Math.hypot(dx,dy)||1; dx/=l; dy/=l;
        L.push([p[0]-dy*w/2, p[1]+dx*w/2]); R.push([p[0]+dy*w/2, p[1]-dx*w/2]); });
      return poly(L.concat(R.reverse())); };
    const arch = sd => { const pts = []; for(let i=0;i<=6;i++) pts.push([sd*30, -26+i*7]);
      for(let i=1;i<=8;i++){ const a = i/8*Math.PI/2; pts.push([sd*(16+14*Math.cos(a)), 16+16*Math.sin(a)]); } return pts.map(([z,y])=>[-z,y]); };
    /* 15: suporte da borracha de cima (chapa em L) */
    { const o = new THREE.Group(), m = M.sheet();
      const s = rrect(12, 62, .8, 6, 0); s.holes.push(circle(4,-14,3.2)); s.holes.push(circle(4,16,2.4));
      o.add(mesh(extY(s, .25), m));
      const f = rrect(62, 4, .4, 0, 2); [-24,-14,-4,6,16,26].forEach(z=>f.holes.push(circle(-z,2.5,.35)));
      const fm = mesh(extX(f, .25), m); fm.position.x = 12; o.add(fm);
      /* reforço em X */
      [1,-1].forEach(k=>{ const r = box(1, .5, 30, m, 6, .4, 0); r.rotation.y = k*.35; o.add(r); });
      P("15", o, [0,30,0], [0,10,0]); }
    /* 1: borracha de cima */
    { const s = rrect(64, 10, .6, 0, 4); s.holes.push(circle(14,4,3)); s.holes.push(circle(-16,4,2.4));
      [-24,-14,-4,6,16,26].forEach(z=>s.holes.push(circle(-z,2.5,.4)));
      const o = wrap(mesh(extX(s, .5, .05), rub)); o.add(box(.5, 1.2, 64, rub, .25, 9.2, 0));
      P("1", o, [12.25,30,0], [10,10,0]); }
    [-24,-14,-4,6,16,26].forEach((z,i)=>{ const y = 32.5;
      if(i<5){ P("9", bolt(V(-1,0,0), .3, 2, zinc, .55), [12.95,y,z], [24,10,0]);
               P("7", washer(V(1,0,0), .75, .33, .15, zinc), [12.83,y,z], [18,10,0]); }
      else {   P("3", bolt(V(-1,0,0), .3, 1.25, zinc, .55), [12.95,y,z], [24,10,0]);
               P("7", washer(V(1,0,0), .75, .33, .15, zinc), [12.83,y,z], [18,10,0]); } });
    P("9", bolt(V(-1,0,0), .3, 2, zinc, .55), [12.95,35,-30], [24,10,0]); P("7", washer(V(1,0,0), .75, .33, .15, zinc), [12.83,35,-30], [18,10,0]);
    P("3", bolt(V(-1,0,0), .3, 1.25, zinc, .55), [12.8,35,30], [24,10,0]);
    /* 6 e 12: suportes laterais do capô */
    const sidePl = () => { const s = poly([[0,-30],[3,-30],[6,-20],[6,28],[2,30],[0,28]]);
      [-18,-12,-2,8,18].forEach(y=>s.holes.push(rrect(2.2,1.4,.3,1.4,y))); return s; };
    { const o = wrap(mesh(extZ(sidePl(), .3), M.sheet())); o.add(box(.8, 58, 1, rub, 5.6, -1, .5));
      P("6", o, [0,0,32.5], [0,0,14]); }
    { const o = wrap(mesh(extZ(sidePl(), .3), M.sheet())); o.add(box(.8, 58, 1, rub, 5.6, -1, -.2));
      P("12", o, [0,0,-32.8], [0,0,-14]); }
    /* 11: vedações laterais superiores (bloco de espuma) */
    [1,-1].forEach(sd=>{ const s = new THREE.Shape(); s.moveTo(0,0); s.lineTo(6,0); s.lineTo(6,6); s.quadraticCurveTo(0,6,0,0);
      const m = mesh(extZ(s, 4, .1), M.plastic()); m.position.z = -2;
      P("11", wrap(m), [0,28.5,sd*32.4], [0,10,sd*20]); });
    /* 8: borracha de baixo */
    { const o = new THREE.Group();
      const s = rrect(8, 64, .6, 4, 0); [-12,8].forEach(z=>s.holes.push(circle(4,-z,.45))); [-28,28].forEach(z=>s.holes.push(circle(4,-z,.4)));
      o.add(mesh(extY(s, .5, .05), rub));
      for(let k=0;k<9;k++) o.add(box(6, 1.2, .5, rub, 4, -.6, -24+k*6));
      o.add(box(1, 2.5, 64, rub, .5, 1.25, 0));
      P("8", o, [0,-32,0], [0,-16,0]); }
    [-12,8].forEach(z=>{ P("10", washer(V(0,1,0), 1.3, .45, .2, zinc), [4,-31.4,z], [0,-8,0]);
      P("13", wrap(nut(V(0,1,0), .4, .8, zinc), cylY(.85, .2, zinc, 0, -.4, 0)), [4,-30.8,z], [0,-4,0]); });
    [-28,28].forEach(z=>{ const o = new THREE.Group(); o.add(lathe([[0,.35],[.6,.3],[.65,0],[0,0]], M.plastic(), 20));
      o.add(cylY(.3, 1.6, M.plastic(), 0, -.8, 0)); o.add(cylY(.38, .6, M.plastic(), 0, -1.4, 0, .25));
      P("5", o, [4,-31.5,z], [0,-4,0]); });
    /* 16 e 17: borrachas do defletor de calor */
    [[-1,"16"],[1,"17"]].forEach(([sd,ref])=>{ const o = new THREE.Group();
      o.add(mesh(extX(band(arch(sd), 4.5), .4, .05), rub));
      const lip = mesh(extX(band(arch(sd).map(([x,y])=>[x*1.04,y*1.03+.3]), 1.2), 2), rub); o.add(lip);
      P(ref, o, [25,0,0], [20,0,sd*8]); });
    /* porcas e arruelas nos prisioneiros do defletor */
    [[-1],[1]].forEach(([sd])=>[-20,-8,4].forEach(y=>{ const z = sd*30;
      P("14", washer(V(1,0,0), 1.12, .36, .16, zinc), [25.5,y,z], [30,0,sd*8]);
      P("4", nut(V(1,0,0), .3, .5, zinc), [25.85,y,z], [36,0,sd*8]); }));
    /* 2: borracha do meio */
    { const s = rrect(36, 8, .5, 0, 0); s.holes.push(circle(-16,-1,.35)); s.holes.push(circle(16,-1,.35)); s.holes.push(circle(14,-1,.35));
      const o = wrap(mesh(extX(s, .4, .05), rub)); o.add(box(2, 1.2, 36, rub, 1, 4.6, 0));
      P("2", o, [25.4,31,0], [20,14,0]); }
    /* 9 + 14 nas emendas de cima */
    [[16,1],[-16,1],[-14,1],[25.5,10],[-25.5,10]].forEach(([z,dy],i)=>{ const y = dy===1 ? 30 : 26;
      if(i!==2) P("14", washer(V(1,0,0), 1.12, .36, .16, zinc), [25.9,y,z], [30,dy===1?14:0,z>0?8:-8]);
      P("9", bolt(V(-1,0,0), .3, 2, zinc, .55), [26,y,z], [36,dy===1?14:0,z>0?8:-8]); });
  }});
