/* Biblioteca de formas do Catálogo 3D. Unidade: centímetro.
   Orientação do trator: +X para a traseira, +Y para cima, +Z para o lado esquerdo do operador.
   Cada conjunto (conj/<id>.js) chama REG({...}). */
(function(g){
const T = g.THREE;
const CONJ_DEFS = g.CONJ_DEFS = g.CONJ_DEFS || {};
g.REG = def => { CONJ_DEFS[def.id] = def; };
/* animações de sistema (anim/<modelo>-<sistema>.js chamam ANIM({...})) */
g.ANIMS = g.ANIMS || {}; g.ANIM = def => { g.ANIMS[def.id] = def; };

const std = (color, metalness, roughness, side) => new T.MeshStandardMaterial({color, metalness, roughness, side: side || T.FrontSide});
const DS = T.DoubleSide;
/* nível de detalhe: 1 = completo; o trator inteiro usa g.LOD_Q menor para ficar leve */
const q = (n, min) => Math.max(min || 3, Math.round(n * (g.LOD_Q || 1)));
/* tinta automotiva: base colorida com verniz por cima */
const paint = (color, side) => new T.MeshPhysicalMaterial({color, metalness:.15, roughness:.42, clearcoat:.8, clearcoatRoughness:.12, side: side || T.FrontSide});
/* materiais: chame M.x() para um material novo */
g.M = {
  alu:   () => std(0xb9c0c4, .55, .45), cast: () => std(0x8f989d, .5, .6),  steel: () => std(0xa9b0b4, .75, .35),
  zinc:  () => std(0xcfd4cf, .8, .3),   brass:() => std(0xc9a74f, .8, .35), rubber:() => std(0x1d1f20, 0, .8),
  gasket:() => std(0x5c4a36, 0, .9),    poly: () => std(0xf2b705, 0, .55),  red:   () => paint(0x9c1a12),
  dark:  () => std(0x3a4044, .4, .55),  bronze:()=> std(0xb07a3c, .7, .4),  shell: () => std(0xc8b27a, .7, .35, DS),
  black: () => std(0x2a2d30, .3, .6),   sheet:() => std(0x6f777b, .5, .5, DS), paint: () => paint(0x9c1a12, DS),
  plastic:()=> std(0x2b2e31, 0, .7),    glass:() => new T.MeshStandardMaterial({color:0xcfe3ef, metalness:.1, roughness:.05, transparent:true, opacity:.45}),
  copper:() => std(0xb8733b, .8, .35),  white:() => std(0xe8e8e3, .1, .6),  orange:() => std(0xe2701b, .1, .6),
  hose:  () => std(0x232527, 0, .85),   wire: c => std(c ?? 0x2d6cdf, 0, .6),  color: (c, met=.3, rough=.5) => std(c, met, rough, DS),
};
const V = g.V = (x,y,z) => new T.Vector3(x,y,z);
const mesh = g.mesh = (geo, m) => new T.Mesh(geo, m);
const at = (o, x=0, y=0, z=0) => (o.position.set(x,y,z), o);
/* cilindros e caixas */
g.cylX = (r, len, m, x=0, y=0, z=0, rb) => at(mesh(new T.CylinderGeometry(r, rb ?? r, len, q(32,8)).rotateZ(-Math.PI/2), m), x,y,z);
g.cylY = (r, len, m, x=0, y=0, z=0, rb) => at(mesh(new T.CylinderGeometry(r, rb ?? r, len, q(32,8)), m), x,y,z);
g.cylZ = (r, len, m, x=0, y=0, z=0, rb) => at(mesh(new T.CylinderGeometry(r, rb ?? r, len, q(32,8)).rotateX(Math.PI/2), m), x,y,z);
g.box  = (w, h, d, m, x=0, y=0, z=0) => at(mesh(new T.BoxGeometry(w,h,d), m), x,y,z);
g.sphere = (r, m, x=0, y=0, z=0) => at(mesh(new T.SphereGeometry(r, q(24,8), q(16,6)), m), x,y,z);
/* formas 2D */
g.rrect = (w, h, r, cx=0, cy=0) => { const s = new T.Shape(), x=cx-w/2, y=cy-h/2;
  s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r);
  s.quadraticCurveTo(x+w,y+h,x+w-r,y+h); s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r);
  s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; };
g.circle = (cx, cy, r) => { const p = new T.Path(); p.absarc(cx, cy, r, 0, Math.PI*2, true); return p; };
g.disc = (r, hole) => { const s = new T.Shape(); s.absarc(0,0,r,0,Math.PI*2,false); if(hole) s.holes.push(g.circle(0,0,hole)); return s; };
g.poly = pts => { const s = new T.Shape(); pts.forEach(([a,b],i)=> i ? s.lineTo(a,b) : s.moveTo(a,b)); s.closePath(); return s; };
g.gearShape = (root, tip, n, hole) => { const s = new T.Shape();
  for(let i=0;i<n;i++){ const a = i/n*Math.PI*2, d = Math.PI*2/n;
    [[root,a],[tip,a+d*.2],[tip,a+d*.5],[root,a+d*.7]].forEach(([r,t],j)=>{ const x = Math.cos(t)*r, y = Math.sin(t)*r; (i===0&&j===0) ? s.moveTo(x,y) : s.lineTo(x,y); }); }
  if(hole) s.holes.push(g.circle(0,0,hole)); return s; };
/* extrusões: extX ao longo de +X (forma: x da forma = -Z do mundo, y da forma = Y);
   extY ao longo de +Y (forma: x = X, y da forma = -Z); extZ ao longo de +Z (forma: x = X, y = Y) */
const exOpts = (depth, bevel) => ({depth, bevelEnabled:bevel>0, bevelSize:bevel, bevelThickness:bevel, bevelSegments:(g.LOD_Q||1)<1?1:2, curveSegments:q(28,6)});
g.extX = (shape, depth, bevel=0) => new T.ExtrudeGeometry(shape, exOpts(depth, bevel)).rotateY(Math.PI/2);
g.extY = (shape, depth, bevel=0) => new T.ExtrudeGeometry(shape, exOpts(depth, bevel)).rotateX(-Math.PI/2);
g.extZ = (shape, depth, bevel=0) => new T.ExtrudeGeometry(shape, exOpts(depth, bevel));
g.annX = (ro, ri, t, m, x=0, y=0, z=0) => at(mesh(g.extX(g.disc(ro, ri), t), m), x,y,z);
g.annY = (ro, ri, t, m, x=0, y=0, z=0) => at(mesh(g.extY(g.disc(ro, ri), t), m), x,y,z);
g.annZ = (ro, ri, t, m, x=0, y=0, z=0) => at(mesh(g.extZ(g.disc(ro, ri), t), m), x,y,z);
/* revolução em torno de Y: pontos [[raio, altura], ...] */
g.lathe = (pts, m, seg=40) => mesh(new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)), q(seg,8)), m);
/* tubo/mangueira/fio passando por pontos [[x,y,z], ...] */
g.tube = (pts, r, m, seg) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))), q(seg || pts.length*12, 6), r, q(12,5), false), m);
/* meia casca e meio anel (casquilhos, arruelas de encosto), eixo X */
g.halfShellX = (r, len, top, m) => mesh(new T.CylinderGeometry(r, r, len, q(28,8), 1, true, top ? Math.PI : 0, Math.PI).rotateZ(-Math.PI/2), m);
g.halfAnnX = (ro, ri, t, top, m) => { const s = new T.Shape(); s.absarc(0,0,ro,0,Math.PI,false); s.absarc(0,0,ri,Math.PI,0,true);
  const o = mesh(g.extX(s, t), m); if(!top) o.rotation.x = Math.PI; return o; };
/* anel O / arruela de mola: eixo "x", "y" ou "z" */
g.torus = (r, t, m, axis="y") => { const o = mesh(new T.TorusGeometry(r, t, q(10,4), q(40,10)), m); if(axis==="y") o.rotation.x = Math.PI/2; if(axis==="x") o.rotation.y = Math.PI/2; return o; };
g.hexX = (r, len, m) => mesh(new T.CylinderGeometry(r, r, len, 6).rotateZ(Math.PI/2), m);
g.hexY = (r, len, m) => mesh(new T.CylinderGeometry(r, r, len, 6), m);
g.hexZ = (r, len, m) => mesh(new T.CylinderGeometry(r, r, len, 6).rotateX(Math.PI/2), m);
/* parafuso: cabeça sextavada na origem, corpo no sentido de dir (Vector3) */
g.bolt = (dir, r, len, m, hr) => { const o = new T.Group(); hr = hr || r*1.9;
  const h = mesh(new T.CylinderGeometry(hr, hr, r*1.4, 6), m); h.position.y = r*.7; o.add(h);
  const s = mesh(new T.CylinderGeometry(r, r, len, q(16,6)), m); s.position.y = -len/2; o.add(s);
  o.quaternion.setFromUnitVectors(V(0,-1,0), dir.clone().normalize()); return o; };
/* porca sextavada com eixo no sentido de dir */
g.nut = (dir, r, len, m) => { const o = new T.Group(); o.add(mesh(new T.CylinderGeometry(r*1.9, r*1.9, len, 6), m));
  o.quaternion.setFromUnitVectors(V(0,1,0), dir.clone().normalize()); return o; };
/* arruela lisa com eixo no sentido de dir */
g.washer = (dir, ro, ri, t, m) => { const o = new T.Group(); const w = g.annY(ro, ri, t, m, 0, -t/2, 0); o.add(w);
  o.quaternion.setFromUnitVectors(V(0,1,0), dir.clone().normalize()); return o; };
/* mola helicoidal ao longo de Y */
g.spring = (r, wire, len, turns, m) => { const pts = []; const n = turns*24; for(let i=0;i<=n;i++){ const a = i/24*Math.PI*2; pts.push(V(Math.cos(a)*r, i/n*len, Math.sin(a)*r)); }
  return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), q(n*2,12), wire, q(8,4), false), m); };
/* caixa de cantos arredondados (lataria): largura X, altura Y, profundidade Z, raio r */
g.rbox = (w, h, d, r, m) => { r = Math.min(r, w/2-.01, h/2-.01, d/2-.01);
  const geo = new T.ExtrudeGeometry(g.rrect(w-2*r, h-2*r, Math.max(.01, r*.5)), {depth: d-2*r, bevelEnabled:true, bevelSize:r, bevelThickness:r, bevelSegments:(g.LOD_Q||1)<1?2:4, curveSegments:q(16,4)});
  geo.translate(0, 0, -(d-2*r)/2); return mesh(geo, m); };
/* material com desenho em canvas (adesivos, mostradores, lentes). draw(ctx, larguraPx, alturaPx).
   No teste em Node não existe canvas: devolve um material liso da cor "fallback". */
g.canvasMat = (wpx, hpx, draw, opts={}) => {
  const base = {roughness: opts.rough ?? .45, metalness: opts.metal ?? .05, transparent: opts.transparent ?? true, side: opts.side || T.FrontSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2};
  if(typeof document === "undefined" || !document.createElement) return new T.MeshStandardMaterial({...base, color: opts.fallback ?? 0x222222});
  const c = document.createElement("canvas"); c.width = wpx; c.height = hpx; const x = c.getContext("2d"); draw(x, wpx, hpx);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  const mt = new T.MeshStandardMaterial({...base, map: t}); if(opts.emissive){ mt.emissive = new T.Color(opts.emissive); mt.emissiveMap = t; mt.emissiveIntensity = opts.emissiveIntensity ?? 1; } return mt; };
/* adesivo plano w x h cm, virado para +Z (gire com rot para outra face). draw como em canvasMat; pxPorCm define a resolução */
g.decal = (w, h, draw, opts={}) => { const ppc = opts.pxPorCm || 12, wpx = Math.min(2048, Math.round(w*ppc)), hpx = Math.min(2048, Math.round(h*ppc));
  return mesh(new T.PlaneGeometry(w, h), g.canvasMat(wpx, hpx, draw, opts)); };
g.wrap = (...objs) => { const o = new T.Group(); objs.forEach(x=>o.add(x)); return o; };
/* girar um objeto (graus) e devolver o próprio objeto */
g.rot = (o, rx=0, ry=0, rz=0) => { o.rotation.set(rx*Math.PI/180, ry*Math.PI/180, rz*Math.PI/180); return o; };
g.place = at;
})(typeof window !== "undefined" ? window : globalThis);
