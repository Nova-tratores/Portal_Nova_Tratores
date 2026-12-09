/* proteção do eixo propulsor 4WD */
REG({ id:"7a4f931a-3d12-47af-8d06-1e851297123f",
  onde:"Embaixo do trator, no centro, cobrindo o eixo propulsor da tração dianteira: do eixo dianteiro (flange da frente) até a transmissão; as calhas ficam por baixo.",
  cam:[-.7,.6,1.3],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Proteção dianteira", d:"Tubo de proteção dianteiro (1) com o flange preso no eixo dianteiro por quatro parafusos flangeados M8 x 16 (7).", refs:["1","7"]},
    {t:"Emenda do meio", d:"Placa espaçadora (17) entre os flanges do tubo dianteiro e do traseiro (2). Dois parafusos M10 x 95 (14) e um M10 x 50 (13), com arruelas (11), arruelas de pressão (10) e porcas de náilon (15).", refs:["17","2","14","13","11","10","15"]},
    {t:"Coifas", d:"Coifas de borracha (19) sobre as emendas deslizantes dos tubos, cada uma com duas abraçadeiras (16); a quinta abraçadeira vai na ponta traseira do tubo (2).", refs:["19","16"]},
    {t:"Suporte traseiro", d:"Suporte da estrutura traseira (3) na carcaça.", refs:["3"]},
    {t:"Calha dianteira", d:"Calha dianteira (4) com buchas (18) entre a aba e o chassi, parafusos M8 x 35,5 (12) e arruelas (6).", refs:["4","18","12","6"]},
    {t:"Calha traseira", d:"Calha traseira (5) emendada na dianteira com parafusos M8 x 35,5 (12), arruelas (6) e porcas flangeadas (9); atrás, no suporte (3), parafusos M8 x 20 (8) com arruelas (6).", refs:["5","12","6","9","8"]}],
  build(P){
    const zinc = M.zinc(), stl = M.color(0x3a3f42,.45,.5), cast = M.cast();
    const flangeShape = () => { const s = new THREE.Shape(); s.moveTo(-14, -2); s.lineTo(-6,-10); s.lineTo(6,-10); s.lineTo(14,-2); s.lineTo(14,2); s.lineTo(6,7); s.lineTo(-6,7); s.lineTo(-14,2); s.closePath();
      s.holes.push(circle(-11.5,0,.55)); s.holes.push(circle(11.5,0,.55)); s.holes.push(circle(0,-8,.55)); return s; };
    const HOLES = [[0,11.5],[0,-11.5],[-8,0]]; /* [y,z] */
    /* 1: tubo dianteiro */
    { const o = new THREE.Group();
      o.add(cylX(4.6, 44, stl, -66)); o.add(cylX(5.2, 42, stl, -23)); o.add(cylX(5.6, 2, stl, -44.5, 0, 0, 5.2));
      const fl = disc(10, 4.4); [[6,6],[-6,6],[6,-6],[-6,-6]].forEach(([a,b])=>fl.holes.push(circle(a,b,.45)));
      const f = mesh(extX(fl, .6), stl); f.position.x = -88.6; o.add(f);
      const fm = mesh(extX(flangeShape(), 1.6, .1), cast); fm.position.x = -1.6; o.add(fm);
      o.add(cylX(6, 3, cast, -3));
      P("1", o, [0,0,0], [0,0,0]); }
    [[6,6],[-6,6],[6,-6],[-6,-6]].forEach(([y,z])=>P("7", wrap(bolt(V(-1,0,0), .4, 1.6, zinc, .65), cylX(.85,.2,zinc,.1)), [-87.8,y,z], [10,0,0]));
    /* 17: placa espaçadora */
    { const s = flangeShape(); s.holes.push(rrect(14, 9, 3, 0, -1)); P("17", wrap(mesh(extX(s, .8), M.dark())), [0,0,0], [14,0,0]); }
    /* 2: tubo traseiro */
    { const o = new THREE.Group();
      const fm = mesh(extX(flangeShape(), 1.6, .1), cast); fm.position.x = .8; o.add(fm); o.add(cylX(6, 3, cast, 3.6));
      o.add(cylX(5.2, 40, stl, 24)); o.add(cylX(4.6, 46, stl, 66)); o.add(cylX(5.6, 2, stl, 44.5, 0, 0, 5.2)); o.add(cylX(4.9, 4, stl, 87));
      P("2", o, [0,0,0], [32,0,0]); }
    /* 14, 13 + 11, 10, 15 */
    HOLES.forEach(([y,z],i)=>{ const long = i<2;
      P("11", washer(V(-1,0,0), 1.2, .5, .5, zinc), [-1.85,y,z], [-10,0,0]);
      P(long ? "14" : "13", bolt(V(1,0,0), .5, long ? 9.5 : 5, zinc, .85), [-2.1,y,z], [-18,0,0]);
      P("11", washer(V(1,0,0), 1.2, .5, .5, zinc), [2.65,y,z], [40,0,0]);
      P("10", torus(.65,.13, M.dark(), "x"), [3.05,y,z], [44,0,0]);
      P("15", wrap(nut(V(1,0,0), .5, 1, zinc), cylX(.7,.4,M.color(0xd8d8d0,0,.6),.7)), [3.65,y,z], [48,0,0]); });
    /* 19 coifas + 16 abraçadeiras */
    const boot = () => { const pts = [[5.0,-6],[5.0,-4.5],[6.6,-3.6],[5.6,-2.4],[6.8,-1.2],[5.8,0],[6.8,1.2],[5.6,2.4],[6.4,3.6],[5.6,4.5],[5.6,6]];
      const l = lathe(pts.map(([r,y])=>[r,y]), M.rubber(), 36); l.rotation.z = -Math.PI/2; return wrap(l); };
    const clamp = r => { const o = new THREE.Group(); o.add(annX(r+.12, r, 1.2, zinc, -.6)); o.add(box(1.2, 1, 1.4, zinc, 0, -r-.4, 0)); return o; };
    [[-44,0],[44,32]].forEach(([x,ex])=>{
      P("19", boot(), [x,0,0], [ex,22,0]);
      P("16", clamp(5.1), [x-5.4,0,0], [ex-8,22,0]);
      P("16", clamp(5.7), [x+5.4,0,0], [ex+8,22,0]); });
    P("16", clamp(4.95), [88,0,0], [44,0,0]);
    /* 4 e 5: calhas */
    const tray = (L, tabs) => { const o = new THREE.Group(), m = M.sheet();
      const s = new THREE.Shape(); s.moveTo(-8,8); s.lineTo(-7,-1); s.lineTo(7,-1); s.lineTo(8,8); s.lineTo(7.7,8); s.lineTo(6.7,-.7); s.lineTo(-6.7,-.7); s.lineTo(-7.7,8); s.closePath();
      const t = mesh(extX(s, L), m); o.add(t);
      [L*.3, L*.65].forEach(x=>o.add(box(8, .3, 2, M.dark(), x, -.6, 0)));
      tabs(o, m); return o; };
    P("4", tray(80, (o,m)=>{ const tb = rrect(8, 18, 1, -4, 0); tb.holes.push(rrect(3, 1.1, .5, -4, 4)); tb.holes.push(rrect(3, 1.1, .5, -4, -4));
      const t = mesh(extY(tb, .3), m); t.position.y = 8; o.add(t);
      [1,-1].forEach(sd=>{ const e = rrect(5, 4, .6, 0, 0); e.holes.push(circle(0,0,.45)); const em = mesh(extZ(e, .3), m); em.position.set(78, 6, sd*8 - (sd<0?.3:0)); o.add(em); }); }), [-84,-9,0], [0,-20,0]);
    P("5", tray(80, (o,m)=>{ [1,-1].forEach(sd=>{ const e = rrect(5, 4, .6, 0, 0); e.holes.push(circle(0,0,.45)); const em = mesh(extZ(e, .3), m); em.position.set(-2, 6, sd*8.3 - (sd<0?.3:0)); o.add(em); });
      const tb = rrect(6, 14, 1, 82, 0); tb.holes.push(circle(82,4,.45)); tb.holes.push(circle(82,-4,.45)); const t = mesh(extY(tb, .3), m); t.position.y = 8; o.add(t); }), [-4,-9,0], [24,-20,0]);
    /* 18 buchas + 12 + 6 (frente) */
    [4,-4].forEach(z=>{ P("18", wrap(annY(1.2, .45, 2, M.rubber())), [-88,-.7,z], [0,-6,0]);
      P("6", washer(V(0,-1,0), .95, .43, .3, zinc), [-88,-1.15,z], [0,-26,0]);
      P("12", wrap(bolt(V(0,1,0), .4, 3.55, zinc, .65), cylY(.85,.2,zinc,0,-.1,0)), [-88,-1.3,z], [0,-32,0]); });
    /* emenda das calhas: 12 + 6 + 9 */
    [1,-1].forEach(sd=>{ const z = sd*8.6;
      P("6", washer(V(0,0,sd), .95, .43, .3, zinc), [-6,-3,sd*8.75], [12,-20,sd*8]);
      P("12", wrap(bolt(V(0,0,-sd), .4, 3.55, zinc, .65), cylZ(.85,.2,zinc,0,0,sd*.1)), [-6,-3,sd*8.9], [12,-20,sd*14]);
      P("6", washer(V(0,0,sd), .95, .43, .3, zinc), [-6,-3,sd*7.85], [12,-20,-sd*4]);
      P("9", wrap(nut(V(0,0,sd), .4, .7, zinc), cylZ(.85,.2,zinc,0,0,sd*.35)), [-6,-3,sd*7.4], [12,-20,-sd*7]); });
    /* 3: suporte traseiro + 8 + 6 */
    { const o = new THREE.Group(), m = M.dark();
      const tp = rrect(10, 16, 1, 5, 0); tp.holes.push(circle(4,4,.45)); tp.holes.push(circle(4,-4,.45));
      o.add(mesh(extY(tp, .4), m));
      const up = poly([[8,0],[10,0],[10,9],[8,11]]); const u = new THREE.Shape(); [[-8,0],[8,0],[8,7],[3,7],[1,10],[-1,10],[-3,7],[-8,7]].forEach(([a,b],i)=> i ? u.lineTo(a,b) : u.moveTo(a,b)); u.holes.push(circle(0,7.5,1));
      const um = mesh(extX(u, .4), m); um.position.x = 9.6; o.add(um);
      P("3", o, [74,-0.6,0], [24,14,0]); }
    [4,-4].forEach(z=>{ P("6", washer(V(0,-1,0), .95, .43, .3, zinc), [78,-1.15,z], [24,-26,0]);
      P("8", wrap(bolt(V(0,1,0), .4, 2, zinc, .65), cylY(.85,.2,zinc,0,-.1,0)), [78,-1.3,z], [24,-32,0]); });
  }});
