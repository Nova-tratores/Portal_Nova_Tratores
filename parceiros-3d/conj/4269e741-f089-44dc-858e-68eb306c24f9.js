/* freio a disco em banho de óleo + gaiolas do diferencial */
REG({ id:"4269e741-f089-44dc-858e-68eb306c24f9",
  onde:"Dentro da carcaça traseira, dos dois lados do diferencial: as gaiolas dos mancais (18 LE, 19 LD) seguram a caixa do diferencial e carregam os discos de freio; eixo transversal ao trator (eixo Z).",
  cam:[-1.1,.45,.9],
  fonte:"Freios: Manual de Serviço Linha 6000, p. 280-283. Gaiolas e calços do diferencial: p. 272-274. A ordem das peças segue o desenho do catálogo.",
  steps:[
    {t:"Remover as gaiolas", d:"Remova a gaiola do mancal esquerdo e direito; guarde os calços separados, o lado direito na direita e o esquerdo na esquerda (p. 272).", refs:["18","19","21"]},
    {t:"Calços da gaiola", d:"Meça cada calço e alinhe a fenda com o furo do compartimento. Valores iniciais LH/RH (p. 274): <em>1.3 mm / 1.1 mm, 0.8 mm / 0.8 mm, 0.2 mm / 0.2 mm, 0.1 mm x 2 / 0.05 mm x 2, 0.05 mm x 2</em>.", refs:["3","5","9","13","20","23"]},
    {t:"Pré-carga e retrocesso", d:"Monte as gaiolas (18, 19) com os parafusos (21). Puxe com barbante e balança: <em>2 - 3 Kg</em>. Retrocesso recomendado: <em>0,20 - 0,28 mm</em>; passe calços de um lado para o outro para acertar.", refs:["18","19","21"]},
    {t:"Eixos do freio", d:"Eixos do freio (10 LE, 7 LD) com vedadores (16), alavancas internas (1) e placas de bloqueio (15) presas com parafusos M8 x 16 (17).", refs:["10","7","16","1","15","17"]},
    {t:"Articulações de atuação", d:"Tiras de amarração (4) entre a alavanca e o disco de atuação com pinos do freio (6), arruelas (12) e contrapinos (11). Pinos (8) nas gaiolas.", refs:["4","6","12","11","8"]},
    {t:"Discos e placa de apoio", d:"Discos de fricção (14) e placa de apoio (2) presos pelos parafusos flangeados (22). Todas as fendas devem estar alinhadas e deve haver folga livre nas guarnições (p. 283).", refs:["14","2","22"]}],
  build(P){
    const T = THREE, st = M.steel(), zn = M.zinc(), ct = M.cast(), dk = M.dark();
    const C = o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()); o.children.forEach(ch=>ch.position.sub(c)); return [o, [c.x,c.y,c.z]]; };
    const G = (...a) => wrap(...a);
    const cotter = (len, d, m) => { const o = new T.Group(); o.add(cylY(d/2, len, m, d/2, -len/2, 0)); o.add(cylY(d/2, len*.85, m, -d/2, -len*.85/2, 0)); const t = torus(d*1.1, d/2, m, "z"); t.position.y = d*.8; o.add(t); return o; };
    const gearPath = (r0, r1, n) => { const p = new T.Path(); for(let i=0;i<n;i++){ const a = i/n*Math.PI*2, d = Math.PI*2/n;
      [[r1,a],[r0,a+d*.2],[r0,a+d*.5],[r1,a+d*.7]].forEach(([r,t],j)=>{ const x = Math.cos(t)*r, y = Math.sin(t)*r; (i===0&&j===0) ? p.moveTo(x,y) : p.lineTo(x,y); }); } p.closePath(); return p; };
    const ext = (s, t, m, z) => place(mesh(extZ(s, t), m), 0, 0, z);
    /* calços: anel com 6 furos e uma fenda */
    const shim = (t) => { const s = new T.Shape(); s.absarc(0,0,13,0,Math.PI*2,false); s.holes.push(circle(0,0,9.6));
      for(let k=0;k<6;k++){ const a = (k+.5)/6*Math.PI*2; s.holes.push(circle(Math.cos(a)*11.6, Math.sin(a)*11.6, .65)); }
      s.holes.push(rrect(1.2, .9, .2, 0, -12.2)); return mesh(extZ(s, t), M.color(0xb8bdbf,.8,.3)); };
    const LD = [["23",.04],["23",.04],["20",.04],["20",.04],["20",.04],["9",.08],["9",.08]];
    const LE = [["5",.04],["5",.04],["3",.04],["3",.04],["3",.04],["13",.04]];
    let z = -12.6; LD.forEach(([r,t],i)=>{ z -= t; P(r, shim(t), [0,0,z], [0,0,-21+i*3.2], true); });
    z = 12.6; LE.forEach(([r,t],i)=>{ P(r, shim(t), [0,0,z], [0,0,3+i*3.2], true); z += t; });
    [-1, 1].forEach(s=>{
      const zf = s*13.0, ex = s*20;  /* face interna do flange da gaiola, deslocamento na explosão */
      /* gaiola 18 (LE) / 19 (LD) */
      { const o = new T.Group(), m = ct;
        const f = new T.Shape(); f.absarc(0,0,12.6,0,Math.PI*2,false); f.holes.push(circle(0,0,6.2));
        for(let k=0;k<6;k++){ const a = (k+.5)/6*Math.PI*2; f.holes.push(circle(Math.cos(a)*11.6, Math.sin(a)*11.6, .65)); }
        o.add(ext(f, 1.6, m, s>0 ? 0 : -1.6));
        [90, 210, 330].forEach(d=>{ const a = d*Math.PI/180; const e = rrect(4.2, 3, 1.2); e.holes.push(circle(0,0,.65)); const em = mesh(extZ(e, 1.6), m);
          em.position.set(Math.cos(a)*13.8, Math.sin(a)*13.8, s>0 ? 0 : -1.6); em.rotation.z = a - Math.PI/2; o.add(em); });
        const hub = annZ(8.2, 6.2, 6, m, 0, 0, s>0 ? 1.6 : -7.6); o.add(hub);
        o.add(annZ(9.2, 6.2, .8, m, 0, 0, s>0 ? 6.8 : -7.6));
        const [g,c] = C(o); P(s>0 ? "18" : "19", g, [0,0,zf + s*3.8], [0,0,s*24]); }
      /* parafusos 21 da gaiola (3 de cada lado) */
      [30, 150, 270].forEach(d=>{ const a = d*Math.PI/180;
        P("21", bolt(V(0,0,-s), .6, 3.5, zn, 1.0), [Math.cos(a)*11.6, Math.sin(a)*11.6, zf + s*1.6], [0,0,s*30]); });
      /* pino do freio 8 na gaiola */
      P("8", G(cylZ(.6, 4, st, 0, 0, 0), cylZ(.85, .8, st, 0, 0, s*1.2)), [0, 10.2, zf + s*3.6], [0,6,s*30]);
      /* discos de fricção 14: 1 no LE, 2 no LD */
      const nd = s>0 ? 1 : 2;
      for(let k=0;k<nd;k++){ const o = new T.Group();
        const core = new T.Shape(); core.absarc(0,0,10.4,0,Math.PI*2,false); core.holes.push(gearPath(4.2, 3.8, 22));
        o.add(ext(core, .5, st, -.25));
        const lin = new T.Shape(); lin.absarc(0,0,10.3,0,Math.PI*2,false); lin.holes.push(circle(0,0,6.6));
        o.add(ext(lin, .15, M.color(0x4a3a2a,0,.9), .25)); o.add(ext(lin, .15, M.color(0x4a3a2a,0,.9), -.4));
        [1,-1].forEach(sz=>{ for(let j=0;j<12;j++){ const a = j/12*Math.PI*2; const g = box(3.6, .14, .06, dk); g.rotation.z = a; g.position.set(Math.cos(a)*8.45, Math.sin(a)*8.45, sz*.42); o.add(g); } });
        P("14", o, [0,0, s*(21.2 + k*1.4)], [0,0, s*(26 + k*6)]); }
      /* placa de apoio 2 com dentes internos e orelhas */
      { const o = new T.Group(); const p = new T.Shape(); p.absarc(0,0,12.4,0,Math.PI*2,false); p.holes.push(gearPath(8.4, 9.0, 26));
        [45,135,225,315].forEach(d=>{ const a = d*Math.PI/180; p.holes.push(circle(Math.cos(a)*11.3, Math.sin(a)*11.3, .65)); });
        o.add(ext(p, .6, st, -.3));
        const pz = s>0 ? 22.6 : 24.6; P("2", o, [0,0,s*pz], [0,0,s*(40)]);
        /* parafusos 22 longos atravessando o pacote */
        [45,135,225,315].forEach(d=>{ const a = d*Math.PI/180;
          P("22", bolt(V(0,0,-s), .6, 10, zn, 1.0), [Math.cos(a)*11.3, Math.sin(a)*11.3, s*(pz+.3)], [0,0,s*48]); }); }
      /* eixo do freio: 10 (LE) / 7 (LD) */
      const sy = -15.5, sx = 0;
      { const o = G(cylZ(1.25, 16, st, 0, 0, s*8), cylZ(1.0, 2, st, 0, 0, s*16.5));
        for(let k=0;k<6;k++){ const r = torus(1.25,.06,dk,"z"); r.position.z = s*(1+k*.5); o.add(r); }
        o.add(box(.5, 2.2, 1.6, dk, 0, 0, s*17));
        P(s>0 ? "10" : "7", o, [sx, sy, s*14], [-8, -10, s*32]); }
      P("16", G(annZ(1.9, 1.25, .6, M.rubber(), 0, 0, -.3)), [sx, sy, s*26.5], [-8,-10, s*44]);
      { const pl = rrect(4.5, 2.4, .8, 1.2, 0); pl.holes.push(rrect(.55, 2.3, .1, 0, 0)); pl.holes.push(circle(2.6, 0, .45));
        const o = G(ext(pl, .3, zn, -.15)); P("15", o, [sx, sy, s*31.6], [-8,-10, s*48]); }
      P("17", bolt(V(0,0,-s), .4, 1.6, zn, .7), [sx+2.6, sy, s*31.8], [-8,-10, s*52]);
      /* alavanca interna 1 */
      { const o = new T.Group(), m = M.cast();
        const sh = poly([[-1.6,-1.5],[1.6,-1.5],[3.6,4.5],[3.6,5.8],[2.2,6.4],[0,4],[-2.2,6.4],[-3.6,5.8],[-3.6,4.5]]);
        sh.holes.push(circle(0,0,1.0)); sh.holes.push(circle(3,5.4,.45)); sh.holes.push(circle(-3,5.4,.45));
        o.add(ext(sh, 1.6, m, -.8)); o.add(annZ(1.8, 1.0, 2.2, m, 0, 0, -1.1));
        P("1", o, [sx, sy, s*17.5], [0,-12, s*12]); }
      /* tiras de amarração 4, pinos 6, arruelas 12, contrapinos 11 */
      [1,-1].forEach(sd=>{
        const a = V(sx+sd*3, sy+5.4, s*17.5), b = V(sx+sd*7.2, sy+8.6, s*17.5), d = b.clone().sub(a);
        const sh = rrect(d.length()+1.8, 1.8, .9, d.length()/2, 0); sh.holes.push(circle(0,0,.45)); sh.holes.push(circle(d.length(),0,.45));
        const strip = ext(sh, .35, st, 0); strip.rotation.z = Math.atan2(d.y, d.x);
        P("4", G(strip), [a.x, a.y, a.z + s*.8], [sd*4, -6, s*8]);
        P("6", G(cylZ(.42, 3, st, 0, 0, -s*.9), cylZ(.65, .3, st, 0, 0, s*.75)), [b.x, b.y, b.z], [sd*6, -4, s*12]);
        P("12", washer(V(0,0,s), 1.1, .45, .2, zn), [a.x, a.y, a.z - s*1.0], [sd*4, -10, s*2]);
        P("11", rot(cotter(2.5, .32, zn), 90, 0, 0), [a.x, a.y, a.z - s*1.3], [sd*4, -12, s*0]); });
    });
  }});
