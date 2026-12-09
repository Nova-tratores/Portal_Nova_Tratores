/* 6075 P1: peças que não estão no catálogo do P1, só para o trator montado ficar completo: pneus, aros (rodas) e toldo.
   Medidas da ficha técnica (work/ficha-6075.txt): traseiros 18.4-30 (raio externo 77,7, largura 47) em x=222, y=78, z=±81 (bitola 1620 mm, faixa 1530-1820);
   dianteiros 12.4-24 (raio externo 57, largura 31,5) em x=0, y=57, z=±85 (bitola 1700 mm, faixa 1656-1742).
   O catálogo do P1 não tem aros nem toldo (o P2 tem): aqui são formas simples só de referência. O toldo fica no alto da ROPS (casca de y 259 a 270),
   com as faixas vermelhas do toldo do conjunto de adesivos nas abas laterais. Pneus: mesmo desenho de garras do trator-extras.js (P2). */
window.TRATOR_EXTRAS_P1 = function(){
  const T = THREE, out = [];
  /* borracha preta de verdade: cor convertida para o espaço linear (a página não passa os pneus pela conversão dos conjuntos), quase sem reflexo */
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const rubber = new T.MeshStandardMaterial({color:lin(0x111213), metalness:0, roughness:.95, envMapIntensity:.18, side:T.DoubleSide});
  const lugMat = new T.MeshStandardMaterial({color:lin(0x141516), metalness:0, roughness:.93, envMapIntensity:.18});

  /* carcaça: perfil [raio, z] do talão de um lado, pelo flanco e banda de rodagem, até o talão do outro lado */
  function carcass(prof){ const pts = prof.concat(prof.slice(0,-1).reverse().map(([r,z])=>[r,-z]));
    const g = new T.LatheGeometry(pts.map(([r,z])=>new T.Vector2(r, z)), 96); g.rotateX(Math.PI/2); return new T.Mesh(g, rubber); }

  /* garras: cada garra é uma barra com seção trapezoidal que vai do ombro (|z| = zs) até passar um pouco do centro (z = -zc do outro lado),
     subindo da base (raio da banda rb(z)) até o topo (rb(z) + h); o ângulo avança "sweep" ao longo da garra. */
  function lugs(o){ const pos = [], nor = [];
    const quad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
    const P = (r, th, z) => [Math.cos(th)*r, Math.sin(th)*r, z];
    for(let i=0;i<o.n;i++) for(const sd of [1,-1]){
      const th0 = i/o.n*Math.PI*2 + (sd<0 ? Math.PI/o.n : 0);
      const S = 7, ring = [];
      for(let k=0;k<=S;k++){ const u = k/S, z = sd*(o.zs - u*(o.zs + o.zc));
        const az = Math.abs(z), rb = o.rb(az), th = th0 + o.sweep*u;
        const wb = o.wS + (o.wC - o.wS)*u, wt = wb*.72;                 /* largura na base e no topo (garra com saída) */
        const hh = o.h * (az > o.zf ? Math.max(.35, 1 - (az-o.zf)/(o.zs-o.zf)*.65) : 1) * (u > .92 ? .55 + (1-u)/.08*.45 : 1);
        const db = wb/2/rb, dt = wt/2/(rb+hh);
        ring.push([P(rb-.6, th-db, z), P(rb-.6, th+db, z), P(rb+hh, th+dt, z), P(rb+hh, th-dt, z)]); }
      for(let k=0;k<S;k++){ const A = ring[k], B = ring[k+1];
        for(let e=0;e<4;e++){ const e2 = (e+1)%4; sd>0 ? quad(A[e], A[e2], B[e2], B[e]) : quad(A[e], B[e], B[e2], A[e2]); } }
      const a = ring[0], b = ring[S];
      sd>0 ? (quad(a[0], a[3], a[2], a[1]), quad(b[0], b[1], b[2], b[3])) : (quad(a[0], a[1], a[2], a[3]), quad(b[0], b[3], b[2], b[1])); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    return new T.Mesh(g, lugMat); }

  /* frisos do flanco (anel de proteção do aro e linha do meio do flanco) */
  function sideRings(g, rings){ rings.forEach(([r, z, t])=>[1,-1].forEach(s=>{ const m = new T.Mesh(new T.TorusGeometry(r, t, 8, 96), rubber); m.position.z = s*z; g.add(m); })); }

  function tire(o){ const g = new T.Group(); g.add(carcass(o.prof)); g.add(lugs(o)); sideRings(g, o.rings); return g; }

  /* traseiro 18.4-30 (ficha técnica): talão no aro r 38,1 (flanges até 41,4 em z ±19,5), largura 47, diâmetro 155,4 (raio externo 77,7) */
  const rear = { n:23, zs:23.0, zc:2.4, zf:19, h:4.1, wS:6.0, wC:4.3, sweep:.30,
    rb: az => az < 19 ? 73.6 - 2.0*(az/19)**2 : 71.6 - (az-19)*.9,
    prof: [[39.6,19.0],[41.6,20.2],[45,21.6],[50,22.7],[56,23.4],[62,23.5],[67,22.9],[70.5,21.6],[72.4,19.4],[73.2,15.5],[73.5,9],[73.6,0]],
    rings: [[43.5,21.0,.35],[60,23.55,.22]] };
  /* dianteiro 12.4-24: talão no aro r 30,5 (flanges até 33,8 em z ±13,1), largura 31,5, raio externo 57 */
  const front = { n:20, zs:15.4, zc:1.6, zf:12.6, h:2.8, wS:4.2, wC:3.0, sweep:.32,
    rb: az => az < 12.6 ? 54.3 - 1.3*(az/12.6)**2 : 53.0 - (az-12.6)*.9,
    prof: [[31.9,12.7],[33.8,13.6],[36.5,14.6],[40,15.4],[44,15.75],[47.5,15.5],[50.3,14.8],[52.2,13.6],[53.3,12],[53.9,9],[54.2,5],[54.3,0]],
    rings: [[35.3,14.1,.28],[44,15.8,.18]] };

  /* aros: aro de chapa (perfil por revolução) + disco com furo central, cubo e porcas; prata como nas fotos do 6075 */
  const steel = new T.MeshStandardMaterial({color:lin(0xaeb2b5), metalness:.5, roughness:.42, side:T.DoubleSide});
  const dark = new T.MeshStandardMaterial({color:lin(0x2a2c2e), metalness:.4, roughness:.5});
  function rim(o){ const g = new T.Group();
    /* perfil [raio, z]: flange externa, assento do talão, poço, assento, flange interna */
    const w = o.w/2, rb = o.rb, pr = [[rb+3.3,-w-.6],[rb+3.3,-w],[rb+.4,-w+1.2],[rb,-w+3],[rb-.2,-w+5],[rb-3.5,-w+7.5],[rb-3.5,w-7.5],[rb-.2,w-5],[rb,w-3],[rb+.4,w-1.2],[rb+3.3,w],[rb+3.3,w+.6]];
    const lg = new T.LatheGeometry(pr.map(([r,z])=>new T.Vector2(r,z)), 72); lg.rotateX(Math.PI/2); g.add(new T.Mesh(lg, steel));
    /* disco: anel cônico do poço até o cubo, deslocado para dentro (oz) */
    const dp = [[rb-3.6, o.dz],[rb-8, o.dz+.8],[o.rh+6, o.dz+2.5],[o.rh, o.dz+2.5],[o.rh, o.dz+1.5],[o.rh+6, o.dz+1.5],[rb-8, o.dz-.2],[rb-3.6, o.dz-1]];
    const dg = new T.LatheGeometry(dp.map(([r,z])=>new T.Vector2(r,z)), 72); dg.rotateX(Math.PI/2); g.add(new T.Mesh(dg, steel));
    /* furos de alívio do disco */
    for(let i=0;i<o.holes;i++){ const a = i/o.holes*Math.PI*2, h = new T.Mesh(new T.CylinderGeometry(o.hr, o.hr, 3.2, 20), dark); h.rotation.x = Math.PI/2;
      h.position.set(Math.cos(a)*(o.rh+(rb-o.rh)*.55), Math.sin(a)*(o.rh+(rb-o.rh)*.55), o.dz+1); g.add(h); }
    /* cubo e porcas */
    const hub = new T.Mesh(new T.CylinderGeometry(o.rh-.5, o.rh-.5, 6, 32), dark); hub.rotation.x = Math.PI/2; hub.position.z = o.dz+4.5; g.add(hub);
    for(let i=0;i<o.nuts;i++){ const a = i/o.nuts*Math.PI*2, n = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 2.2, 6), dark); n.rotation.x = Math.PI/2;
      n.position.set(Math.cos(a)*(o.rh+2.6), Math.sin(a)*(o.rh+2.6), o.dz+3.6); g.add(n); }
    return g; }
  /* traseiro: aro 30 pol (talão r 38,1), largura ~41; dianteiro: aro 24 pol (talão r 30,5), largura ~27 */
  const rimR = { rb:38.1, w:41, dz:1, rh:10, holes:8, hr:3.2, nuts:8 }, rimF = { rb:30.5, w:27, dz:2, rh:8, holes:6, hr:2.6, nuts:6 };

  /* o V das garras é simétrico em z: o mesmo pneu serve dos dois lados; o disco do aro fica voltado para fora */
  [[222,78,81,rear,rimR],[222,78,-81,rear,rimR],[0,57,85,front,rimF],[0,57,-85,front,rimF]].forEach(([x,y,z,o,ro])=>{
    const t = tire(o); t.position.set(x,y,z); out.push(t);
    const w = rim(ro); w.position.set(x,y,z); if(z<0) w.rotation.y = Math.PI; out.push(w); });

  /* toldo: casca preta abaulada (contorno superelíptico de 130 x 120 cm, 4,5 cm mais alta no meio) com aba de 7 cm e forro escuro,
     apoiada em dois tubos sobre o arco da ROPS (arco em x 232, topo y 252). Faixas vermelhas do toldo (adesivos) nas abas laterais, z ±60. */
  { const g = new T.Group(), A = 65, B = 60, CX = 226, Y0 = 259, Y1 = 266, H = 4.5, N = 8;
    const shell = new T.MeshStandardMaterial({color:lin(0x1b1c1e), metalness:.15, roughness:.55, envMapIntensity:.5, side:T.DoubleSide});
    const liner = new T.MeshStandardMaterial({color:lin(0x18191a), metalness:0, roughness:.9, envMapIntensity:.25, side:T.DoubleSide});
    const tubeM = new T.MeshStandardMaterial({color:lin(0x202224), metalness:.4, roughness:.5});
    const edge = (u, v) => { const k = Math.pow(Math.pow(Math.abs(u),N) + Math.pow(Math.abs(v),N), 1/N) || 1; return [u/k, v/k]; };
    const dome = (x, z) => { const u = (x-CX)/A, v = z/B, sk = Math.max(1e-6, Math.pow(Math.pow(Math.abs(u),N) + Math.pow(Math.abs(v),N), 1/N)); return Y1 + H*(1 - Math.pow(Math.min(1, sk), 2.2)); };
    const geo = (pos, idx) => { const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return q; };
    const top = (m, dy) => { const n = 36, pos = [], idx = [];
      for(let i=0;i<=n;i++) for(let j=0;j<=n;j++){ const u = -1+2*i/n, v = -1+2*j/n, sk = Math.max(Math.abs(u), Math.abs(v)), [eu, ev] = edge(u, v);
        const x = CX + eu*sk*A, z = ev*sk*B; pos.push(x, dome(x, z)+dy, z); }
      for(let i=0;i<n;i++) for(let j=0;j<n;j++){ const p = i*(n+1)+j, q = p+n+1; idx.push(p, p+1, q, p+1, q+1, q); }
      return new T.Mesh(geo(pos, idx), m); };
    const band = (m, y0, y1, sc) => { const n = 140, pos = [], idx = [];
      for(let i=0;i<=n;i++){ const t = i/n*Math.PI*2, [eu, ev] = edge(Math.cos(t), Math.sin(t)); const x = CX + eu*A*sc, z = ev*B*sc; pos.push(x, y0, z, x, y1, z); }
      for(let i=0;i<n;i++){ const p = i*2; idx.push(p, p+2, p+1, p+1, p+2, p+3); }
      return new T.Mesh(geo(pos, idx), m); };
    g.add(top(shell, 0)); g.add(top(liner, -1.2)); g.add(band(shell, Y0, Y1+.05, 1)); g.add(band(liner, Y0, Y1-1, .985));
    /* tubos da estrutura por baixo, presos nos suportes do arco da ROPS */
    [-30, 30].forEach(z=>{ const t = new T.Mesh(new T.BoxGeometry(100, 3, 3), tubeM); t.position.set(CX+2, Y0+1.5, z); g.add(t); });
    [CX-40, 232, CX+44].forEach(x=>{ const t = new T.Mesh(new T.BoxGeometry(3, 3, 64), tubeM); t.position.set(x, Y0+1.5, 0); g.add(t); });
    out.push(g); }
  return out;
};
