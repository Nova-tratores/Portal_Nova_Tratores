/* Peças que não estão no catálogo, só para o trator montado ficar completo: pneus.
   Medidas da ficha técnica do 6075: traseiros 18.4-30 (raio externo 77,7, largura 47) centrados em x=217,68, y=77,7, z=±72
   (aro 259a1946, ZW=72; o trator é inclinado ~1° em place-spec.js para o eixo traseiro ficar nessa altura);
   dianteiros 12.4-24 (raio externo 57, largura 31,5) em x=0, y=57, z=±72 (aro addbfda7, ZW=72).
   Pneu agrícola de garra alta (R-1): carcaça por revolução e garras em V (chevron) alternadas, juntadas numa malha só por pneu.
   O V das garras aponta para a frente no alto do pneu, como nas fotos do 6075 (o pneu "puxa" com a ponta do V). */
window.TRATOR_EXTRAS = function(){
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

  /* o V é simétrico em z: o mesmo pneu serve dos dois lados */
  [[217.68,77.7,72,rear],[217.68,77.7,-72,rear],[0,57,72,front],[0,57,-72,front]].forEach(([x,y,z,o])=>{
    const t = tire(o); t.position.set(x,y,z); out.push(t); });
  return out;
};
