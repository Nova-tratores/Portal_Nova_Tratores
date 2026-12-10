/* pesos de roda: 2 anéis de 37 kg em cada roda traseira */
REG({ id:"9c95df4a-b02b-4a8a-b24c-d0b7939c208a",
  onde:"Do lado de fora do disco de cada roda traseira, em volta do cubo: dois pesos de 37 kg por roda (o catálogo chama o conjunto de pesos dianteiros, mas as peças são pesos de roda traseira).",
  cam:[-.8,.5,1.4],
  fonte:"O Manual de Serviço não traz este conjunto (só recomenda lastro adequado nos pneus traseiros, p. 69). Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Parafusos por dentro", d:"Em cada roda, quatro parafusos 5/8\" (5) por dentro do disco, cada um com a arruela para peso (2) encostada na cabeça.", refs:["5","2"]},
    {t:"Primeiro peso", d:"Primeiro peso de 37 kg (1) nos parafusos, encostado no disco, com o furo central em volta das porcas da roda.", refs:["1"]},
    {t:"Segundo peso", d:"Segundo peso (1) por fora do primeiro, com os furos alinhados. São 4 pesos no total, 148 kg.", refs:["1"]},
    {t:"Arruelas e porcas", d:"Arruela lisa (4) e porca 5/8\" (3) em cada parafuso. Aperte em cruz.", refs:["4","3"]}],
  build(P){
    const Z0 = 78.3, T = 3.1, RO = 28, RI = 16, RB = 22;
    const BA = [45,135,225,315].map(a=>a*Math.PI/180);
    const ring = () => { const s = new THREE.Shape(), notch = [0,60,120,180,240,300].map(a=>a*Math.PI/180), w = .07;
      const n = 180; let first = true;
      for(let i=0;i<=n;i++){ const a = i/n*Math.PI*2; let r = RO;
        if(notch.some(b=>{ let d = Math.abs(((a-b+Math.PI*3)%(Math.PI*2))-Math.PI); return d < w; })) r = RO-4.5;
        const x = Math.cos(a)*r, y = Math.sin(a)*r; first ? s.moveTo(x,y) : s.lineTo(x,y); first = false; }
      s.holes.push(circle(0,0,RI)); BA.forEach(a=>s.holes.push(circle(Math.cos(a)*RB, Math.sin(a)*RB, .9))); return s; };
    const weight = () => { const o = new THREE.Group(), m = M.color(0x2f3336,.45,.6);
      o.add(mesh(extZ(ring(), T, .15), m));
      o.add(annZ(RI+2.2, RI, T+.3, m, 0, 0, 0));
      BA.forEach(a=>{ const p = box(4.6, 4, .5, m, Math.cos(a)*RB, Math.sin(a)*RB, T+.2); p.rotation.z = a; o.add(p); });
      [30,150,270].forEach(d=>{ const a = d*Math.PI/180; const p = box(4, 3.4, .6, m, Math.cos(a)*24, Math.sin(a)*24, T+.25); p.rotation.z = a; o.add(p);
        [-.8,.8].forEach(k=>o.add(cylZ(.45, .2, M.dark(), Math.cos(a)*24 - Math.sin(a)*k, Math.sin(a)*24 + Math.cos(a)*k, T+.6))); });
      return o; };
    [1,-1].forEach(sd=>{
      const zf = z => sd*z;
      [0,1].forEach(k=>{ const w = weight(); const g = wrap(w); if(sd<0) g.rotation.y = Math.PI;
        P("1", g, [0,0,zf(Z0+k*T)], [0,0,zf(Z0+14+k*14)], true); });
      BA.forEach(a=>{ const x = Math.cos(a)*RB, y = Math.sin(a)*RB, zin = Z0-1.2;
        P("2", annZ(1.6, .85, 2.5, M.steel(), 0, 0, sd>0?-2.5:0), [x,y,zf(zin)], [x,y,zf(zin-14)], true);
        P("5", bolt(V(0,0,sd), .79, 13.97, M.zinc(), 1.45), [x,y,zf(zin-2.5)], [x,y,zf(zin-30)], true);
        const zw = Z0+2*T+.8;
        P("4", washer(V(0,0,sd), 1.67, .83, .635, M.zinc()), [x,y,zf(zw+.32)], [x,y,zf(zw+30)], true);
        P("3", nut(V(0,0,sd), .79, 1.42, M.zinc()), [x,y,zf(zw+.64+.71)], [x,y,zf(zw+38)], true); }); });
  }});
