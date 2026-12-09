/* Conjunto eixo dianteiro 4x4 — 6075 P1 (6075FA01) */
REG({ id:"e5ccac9d-5eb7-4172-8807-d8e158c93f39", modelo:"P1",
  onde:"Embaixo da frente do trator, entre as rodas dianteiras: eixo dianteiro 4x4 completo, oscilando nos blocos de apoio, com o cilindro de direção atrás da carcaça central.",
  cam:[.9,.65,1.2],
  fonte:"Desenho 6075FA01 do catálogo P1. Cilindro preso na carcaça de entrada com 4 parafusos M16 a 240 Nm; tirantes com porca M24x1,5 a 260 Nm, junta esférica axial M22x1,5 a 210 Nm e porca M20 a 200 Nm: Manual de Serviço Linha 6000, capítulo \"Eixo Dianteiro 4WD MAHINDRA\", p. 436 (remoção na p. 437-438). Os tirantes (nº 4 do desenho) não têm peça cadastrada neste conjunto e não foram modelados. Medidas pela ficha técnica: bitola dianteira 1656 a 1742 mm (modelada na menor), pneu 12.4x24. O kit de retentores (5) é mostrado como anéis soltos, como no cartão do desenho.",
  numDesenho:{},
  steps:[
    {t:"Eixo", d:"Eixo dianteiro 4x4 completo (1) apoiado nos blocos dianteiro e traseiro.", refs:["1"]},
    {t:"Vedações do cilindro", d:"Se o cilindro for revisado, troque todas as vedações pelo kit de retentores (5).", refs:["5"]},
    {t:"Cilindro de direção", d:"Cilindro de direção (2) na carcaça de entrada com 4 parafusos M16 (3): <em>240 Nm</em> (p. 436).", refs:["2","3"]},
    {t:"Tirantes", d:"Tirantes nos dois lados do cilindro (peça fora deste conjunto): porca M20 <em>200 Nm</em>, porca M24x1,5 no braço da manga <em>260 Nm</em> e junta esférica axial M22x1,5 <em>210 Nm</em> (p. 436).", refs:["2"]}],
  build(P){
    const dk = () => M.color(0x3b3f42, .35, .55), zinc = M.zinc(), st = M.steel();
    const KZ = 64, WZ = 78;
    /* 1 eixo completo */
    { const o = new THREE.Group(), m = dk();
      /* carcaça central e de entrada */
      o.add(rbox(28, 30, 32, 4, m));
      [1,-1].forEach(s=>{ const f = cylZ(15, 3, m, 0, 0, s*16.5); o.add(f);
        for(let k=0;k<11;k++){ const a = k/11*Math.PI*2+.3; o.add(cylZ(1.25, 1.2, zinc, Math.cos(a)*12.2, Math.sin(a)*12.2, s*18.6)); } });
      const inp = rbox(14, 24, 26, 3, m); inp.position.x = 19; o.add(inp);
      for(let k=0;k<10;k++){ const y = (k%5-2)*5, z = k<5 ? -11.5 : 11.5; o.add(cylX(1, 1, zinc, 26.4, y, z)); }
      o.add(cylX(5.5, 16, m, 32, 2, 0)); o.add(cylX(3, 4, st, 42, 2, 0));
      o.add(mesh(extX(gearShape(2.6, 3, 18), 3), st)); o.children[o.children.length-1].position.set(43, 2, 0);
      /* blocos de apoio (dianteiro e traseiro) */
      [[-24, 7.6, 22],[36, 9.2, 26]].forEach(([x,r,w])=>{ o.add(annX(r, r*.62, 9, m, x-4.5, 2, 0));
        const top = rbox(9, 3, w, 1, m); top.position.set(x, 2 + r + 1.2, 0); o.add(top);
        o.add(box(8, r, r*1.6, m, x, 2 + r*.55, 0)); });
      o.add(cylX(3.4, 12, st, -22, 2, 0));
      /* vigas */
      [1,-1].forEach(s=>{ const L = KZ - 18 - 9; const tb = mesh(new THREE.CylinderGeometry(7, 9.5, L, 32).rotateX(Math.PI/2), m);
        if(s<0) tb.rotation.y = Math.PI; tb.position.z = s*(18 + L/2); o.add(tb);
        const pad = rbox(9, 7, 10, 1.5, m); pad.position.set(-2, 9.5, s*25); o.add(pad);
        /* garfo e carcaça articulada */
        [1,-1].forEach(u=>{ const ear = rbox(13, 3.6, 12, 1.4, m); ear.position.set(0, u*11, s*(KZ-4)); o.add(ear); });
        const kn = rbox(17, 26, 12, 3, m); kn.position.set(0, 0, s*(KZ+3)); o.add(kn);
        [1,-1].forEach(u=>{ const cap = rbox(11, 1.6, 11, .8, m); cap.position.set(0, u*13.8, s*(KZ+1)); o.add(cap);
          [[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]].forEach(([a,b])=>o.add(cylY(.85, .9, zinc, a, u*14.9, s*(KZ+1)+b))); });
        /* braço de direção */
        o.add(tube([[4, -3, s*(KZ+2)],[12, -4, s*(KZ-1)],[20, -4, s*(KZ-4)]], 1.8, m)); o.add(cylY(2.6, 4, m, 20, -4, s*(KZ-4)));
        /* cubo da roda */
        o.add(cylZ(14, 7, m, 0, 0, s*(WZ-6)));
        const fl = cylZ(19, 2.4, st, 0, 0, s*WZ); o.add(fl);
        for(let k=0;k<8;k++){ const a = k/8*Math.PI*2; o.add(cylZ(.9, 5, zinc, Math.cos(a)*15.8, Math.sin(a)*15.8, s*(WZ+2.5))); }
        /* redutor planetário (tampa) */
        const cov = mesh(new THREE.LatheGeometry([[0,6],[8,6],[11,5],[12.6,3],[13,0]].map(([r,y])=>new THREE.Vector2(r,y)), 40).rotateX(s*Math.PI/2), M.color(0x3b3f42,.35,.55));
        cov.position.z = s*(WZ+1.2); o.add(cov);
        for(let k=0;k<16;k++){ const a = k/16*Math.PI*2; o.add(cylZ(.55, .8, zinc, Math.cos(a)*12.2, Math.sin(a)*12.2, s*(WZ+2.2))); }
      });
      P("1", o, [0,0,0], [0,0,0]); }
    /* 2 cilindro de direção (atrás, preso na carcaça de entrada) */
    const CX = 31, CY = -9;
    { const o = new THREE.Group(), body = M.color(0x34383b,.4,.5), rod = M.color(0xd8dde0,.9,.15);
      o.add(cylZ(4.2, 30, body)); [15.4,-15.4].forEach(z=>o.add(cylZ(4.6, 1.4, body, 0, 0, z)));
      o.add(cylZ(1.9, 74, rod)); [37.2,-37.2].forEach(z=>o.add(sphere(2.2, st, 0, 0, z)));
      [-8, 8].forEach(z=>{ const f = rbox(4, 13, 4, 1, body); f.position.set(-3.5, 6, z); o.add(f); });
      [-11, 11].forEach(z=>o.add(cylY(1, 1.6, M.brass(), 0, -4.6, z)));
      P("2", o, [CX, CY, 0], [16, -6, 0]); }
    [-8, 8].forEach(z=>[2.5, 9.5].forEach(dy=>P("3", bolt(V(-1,0,0), .8, 5.5, zinc, 1.35), [CX-1.4, CY+dy, z], [26, -6, 0])));
    /* 5 kit de retentores */
    { const sizes = [.5, .6, .8, 1.1, 1.6, 2.1, 2.1, 1.6, 1.1, .8, .6, .5];
      sizes.forEach((r,i)=>{ const z = (i-5.5)*2.4; P("5", torus(r, .14, M.rubber(), "z"), [CX, CY, i<6 ? -15.6 : 15.6], [22, -26, z - (i<6 ? -15.6 : 15.6)]); }); }
  }});
