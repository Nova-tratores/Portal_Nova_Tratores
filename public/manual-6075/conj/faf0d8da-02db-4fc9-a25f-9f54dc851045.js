/* carcaça da embreagem com acionamento, embreagem dupla e eixo da ré */
REG({ id:"faf0d8da-02db-4fc9-a25f-9f54dc851045",
  onde:"Entre o motor e a caixa de marchas: o sino da carcaça cobre o volante e a embreagem dupla; os eixos dos garfos atravessam a carcaça e as alavancas saem pelo lado esquerdo (lado dos pedais e da alavanca da TDP).",
  cam:[-1.1,.7,1.25],
  fonte:"Embreagem: especificações na Manual de Serviço Linha 6000, p. 160; acionamento (graxa, folga de 3,0 mm, deslizamento): p. 163; remoção e marcação da tampa: p. 164; centralizador e altura dos dedos: p. 170. Selante 515 e vedadores: p. 177. O texto da tabela de torque (p. 175 e 176) não traz os valores.",
  steps:[
    {t:"Carcaça", d:"Na carcaça da embreagem (40): plugues de proteção M16 (43), tampões 1/2\" (45) e bujão M10 (29). Por baixo, junta nova (20), tampa de inspeção (18) e parafusos M10 (9 e 42). Do lado direito, a trava de esfera: esfera de 8 mm (14), mola (19), arruela de cobre (2) e parafuso M16 (30).", refs:["40","43","45","29","20","18","9","42","14","19","2","30"]},
    {t:"Eixo da ré", d:"Atrás, no alojamento de 75 mm: anel trava (21), espaçador (22) e vedador 75x50x8 de ranhura helicoidal (23), na orientação certa (p. 177). Engrenagem da reversão T30 (28) com os rolamentos 35x72x17 (11) no eixo FR (27), espaçador (32) e anel trava 35 (1).", refs:["21","22","23","28","11","27","32","1"]},
    {t:"Eixos e garfos", d:"Buchas (35), eixo da embreagem principal (34) e eixo da embreagem da TDP (36) atravessando os garfos (33). Pinos do garfo (39), pinos compostos (24) e graxeiros (3).", refs:["35","34","36","33","39","24","3"]},
    {t:"Rolamento de desligamento", d:"Rolamento 45x85x19 (25), luva guia (16) com parafusos M10 (8), conjunto do rolamento de desligamento (38), retentor (13), mola de retorno (15) e eixo de retorno (37). Graxa Kluber L140 nas luvas deslizantes, deslizamento suave e <em>ESPAÇO DE 3,0MM ENTRE OS DEDOS DA EMBREAGEM</em> e as luvas de impulso (p. 163). A tabela de especificações da p. 160 traz <em>2 mm</em> para “Mancal de liberação para dedo de liberação” e “Folga do pedal: 2 mm para o principal e 3mm para o PTO”; conferir: o manual traz dois valores.", refs:["25","16","8","38","13","15","37"]},
    {t:"Tampa de cima", d:"Tampa lateral da carcaça (17) com parafusos M8x20 (7), respiro (26) e sensor de velocidade (44) com o parafuso M6 (10).", refs:["17","7","26","44","10"]},
    {t:"Tubo de lubrificação", d:"Tubo de lubrificação (31) com parafusos banjo M12 (12) e arruelas Dowty (41) dos dois lados de cada banjo.", refs:["31","12","41"]},
    {t:"Embreagem no volante", d:"Disco da TDP (47) e conjunto da embreagem (46) com os parafusos M8 (6), alinhando as marcas de punção feitas na desmontagem (p. 164). Use o centralizador MST-TN-66 e ajuste a altura dos dedos (p. 170): <em>103 +/- 1 mm</em> na principal e <em>144 +/- 1 mm</em> na TDP (p. 160).", refs:["47","46","6"]},
    {t:"Juntar as carcaças", d:"Selante líquido 515 nas faces de acoplamento (p. 177) e parafusos M12x40 (4) e M12x55 (5).", refs:["4","5"]}],
  /* vídeo-aula, capítulo "Funcionando": ciclo da embreagem. Embreado (tudo gira) → pedal no fundo: eixo 34 gira o garfo 33, o rolamento 38 avança,
     os dedos do platô (dentro do 46) recuam, o platô se afasta e os discos (47 e o disco interno do 46) param → pedal solta, disco patina e volta a girar.
     Peças-filhas do 46 (platô, dedos, disco interno) são guardadas e devolvidas no fim do capítulo; carcaça 40 translúcida só no capítulo. */
  funcionarDur: 16,
  funcionarTexto: "Embreado: o motor gira a tampa (46) e o platô aperta os discos, tudo gira junto. Pedal no fundo: o garfo (33) empurra o rolamento (38, aceso) contra os dedos, o platô recua e os discos (47 e o de dentro do 46) param, com a tampa ainda girando. Ao soltar, o disco patina e volta a girar junto. O volante é do conjunto do virabrequim: aqui a tampa gira como se estivesse presa nele.",
  funcionar: (function(){
    const ID = "faf0d8da-02db-4fc9-a25f-9f54dc851045", RPM = 36, TAU = Math.PI*2, DUR = 16;
    const FX = -21.2, FY = -10, TRAVEL = .9, TILT = -.1, PLATE = .4;   /* eixo do garfo principal; curso do rolamento (cm); giro dos dedos (rad); recuo do platô (cm, exagerado) */
    const S = { prep: null, saved: null, kids: null, timer: null, done: false };
    const sm = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3 - 2*x); };
    /* pedal 0..1: aperta de 4 a 5 s, solta de 10 a 11 s */
    const pedal = t => sm(t - 4) - sm(t - 10);
    /* rotação da tampa (partida suave) e fração da rotação que chega ao disco */
    const wC = t => RPM/60*TAU*sm(t/1.5);
    const kD = t => t < 4.6 ? 1 : t < 10.6 ? 1 - sm((t - 4.6)/3) : sm((t - 10.6)/1.2);
    function angles(t){ let ac = 0, ad = 0; const n = Math.ceil(t*240), h = n ? t/n : 0;   /* integra do zero a cada quadro (nada acumulado entre quadros) */
      for(let i=0;i<n;i++){ const tm = (i + .5)*h, w = wC(tm); ac += w*h; ad += w*kD(tm)*h; } return [ac, ad]; }
    function restore(){
      if(S.kids){ S.kids.forEach(([o, p, q])=>{ o.position.copy(p); o.quaternion.copy(q); }); }
      if(S.saved){ S.saved.forEach(([m, hex, k, op, tr, dw])=>{ const mt = m.material; mt.emissive.setHex(hex); mt.emissiveIntensity = k;
        if(op !== undefined){ mt.opacity = op; mt.depthWrite = dw; if(mt.transparent !== tr){ mt.transparent = tr; mt.needsUpdate = true; } } }); S.saved = null; } }
    function vigia(){ if(S.timer) return; S.timer = setInterval(()=>{ let on = false;
      try{ on = !!(AULA && AULA.caps[AULA.k] && AULA.caps[AULA.k].tipo === "func" && C && C.id === ID); }catch(e){}
      if(!on){ clearInterval(S.timer); S.timer = null; restore(); } }, 150); }
    const meshes = gs => { const out = []; gs.forEach(g=>g.traverse(m=>{ if(m.isMesh) out.push(m); })); return out; };
    const near = (a, b) => Math.abs(a - b) < .15;
    return function(t, api){
      const THREE = api.THREE, clutch = api.ref("46")[0];
      if(!clutch) return;
      if(!S.prep || S.prep.clutch !== clutch){
        const o = clutch.children[0], ch = o.children;
        const lev = ch.filter(c=>c.isGroup && c.children[0] && c.children[0].geometry && c.children[0].geometry.parameters && c.children[0].geometry.parameters.height === 9);
        const lev2 = ch.filter(c=>c.isGroup && c.children[0] && c.children[0].geometry && c.children[0].geometry.parameters && c.children[0].geometry.parameters.height === 6);
        S.prep = { clutch, X: new THREE.Vector3(1,0,0), Z: new THREE.Vector3(0,0,1), q: new THREE.Quaternion(), q2: new THREE.Quaternion(),
          spin: [...api.ref("46"), ...api.ref("6")],
          disc: api.ref("47"),
          plate: ch[1],                                           /* platô (anel de ferro fundido da frente) */
          inner: [ch[3], ch[16]],                                 /* disco interno e cubo estriado */
          fingers: lev.map(g=>({ m: g.children[0], piv: new THREE.Vector3(9.6, 12.4, 0) })).concat(lev2.map(g=>({ m: g.children[0], piv: new THREE.Vector3(9.9, 12.4, 0) }))),
          fork: [...api.ref("33").filter(g=>near(g.userData.base.x, FX)), api.ref("34")[0], ...api.ref("39").filter(g=>near(g.userData.base.x, FX)),
                 ...api.ref("24").filter(g=>near(g.userData.base.x, FX) && near(g.userData.base.y, FY))].filter(Boolean),
          slide: [...api.ref("38"), ...api.ref("13")],
          spring: api.ref("15"),
          lit: meshes(api.ref("38")),
          ghost: meshes(api.ref("40")) };
        const P = S.prep;
        S.kids = [P.plate, ...P.inner, ...P.fingers.map(f=>f.m)].map(m=>[m, m.position.clone(), m.quaternion.clone()]);
      }
      const P = S.prep;
      if(t < .05) S.done = false;
      if(t >= DUR - .1){ if(!S.done){ S.done = true; restore(); } return; }
      vigia();
      if(!S.saved) S.saved = P.lit.map(m=>[m, m.material.emissive.getHex(), m.material.emissiveIntensity])
        .concat(P.ghost.map(m=>{ const mt = m.material; return [m, mt.emissive.getHex(), mt.emissiveIntensity, mt.opacity, mt.transparent, mt.depthWrite]; }));
      /* carcaça translúcida para ver garfo e rolamento */
      P.ghost.forEach(m=>{ const mt = m.material; if(!mt.transparent){ mt.transparent = true; mt.needsUpdate = true; } mt.opacity = .22; mt.depthWrite = false; });
      const [ac, ad] = angles(t), p = pedal(t), q = P.q, X = P.X;
      /* tampa (e parafusos) giram com o motor */
      q.setFromAxisAngle(X, ac); const c0 = Math.cos(ac), s0 = Math.sin(ac);
      P.spin.forEach(g=>{ const b = g.userData.base; g.position.set(b.x, b.y*c0 - b.z*s0, b.y*s0 + b.z*c0); g.quaternion.copy(q).multiply(g.userData.q0); });
      /* disco da TDP: gira com a rotação que passa pela embreagem */
      P.q2.setFromAxisAngle(X, ad);
      P.disc.forEach(g=>{ g.position.copy(g.userData.base); g.quaternion.copy(P.q2).multiply(g.userData.q0); });
      /* disco interno do 46: desconta o giro da tampa */
      P.q2.setFromAxisAngle(X, ad - ac);
      S.kids.forEach(([m, p0, q0])=>{ m.position.copy(p0); m.quaternion.copy(q0); });
      P.inner.forEach(m=>{ const k = S.kids.find(x=>x[0] === m); m.quaternion.copy(P.q2).multiply(k[2]); });
      /* platô recua e dedos giram no pino (pontas vão para a frente, onde o rolamento empurra) */
      P.plate.position.x += PLATE*p;
      const b = TILT*p; P.q2.setFromAxisAngle(P.Z, b);
      P.fingers.forEach(f=>{ const k = S.kids.find(x=>x[0] === f.m); f.m.position.copy(k[1]).sub(f.piv).applyQuaternion(P.q2).add(f.piv); f.m.quaternion.copy(P.q2).multiply(k[2]); });
      /* garfo, eixo e pinos giram em torno do eixo do garfo (ponta do garfo vai para a frente) */
      const al = Math.asin(TRAVEL/10)*p, ca = Math.cos(al), sa = Math.sin(al); P.q2.setFromAxisAngle(P.Z, al);
      P.fork.forEach(g=>{ const bb = g.userData.base, dx = bb.x - FX, dy = bb.y - FY; g.position.set(FX + dx*ca - dy*sa, FY + dx*sa + dy*ca, bb.z); g.quaternion.copy(P.q2).multiply(g.userData.q0); });
      /* rolamento de desligamento e retentor avançam; mola de retorno inclina presa em cima */
      P.slide.forEach(g=>{ const bb = g.userData.base; g.position.set(bb.x - TRAVEL*p, bb.y, bb.z); g.quaternion.copy(g.userData.q0); });
      const gm = Math.asin(-TRAVEL*p/11.5); P.q2.setFromAxisAngle(P.Z, gm);
      P.spring.forEach(g=>{ const bb = g.userData.base, top = 11.5, dx = 0, dy = -top, cg = Math.cos(gm), sg = Math.sin(gm);
        g.position.set(bb.x + (dx*cg - dy*sg), bb.y + top + (dx*sg + dy*cg), bb.z); g.quaternion.copy(P.q2).multiply(g.userData.q0); });
      P.lit.forEach(m=>{ m.material.emissive.setHex(0xffa020); m.material.emissiveIntensity = .9*p; });
    };
  })(),
  build(P){
    const RED = M.red(), ST = M.steel(), ZN = M.zinc(), CA = M.cast();
    const latheX = (pts, m, seg) => wrap(rot(lathe(pts, m, seg || 48), 0, 0, -90));
    const ballB = (ro, ri, t) => { const o = new THREE.Group(), w = ro-ri;
      o.add(annX(ro, ro-w*.28, t, ST, 0)); o.add(annX(ri+w*.28, ri, t, ST, 0)); o.add(annX(ro-w*.28, ri+w*.28, t*.86, M.dark(), t*.07)); return o; };
    const clipX = (r, t) => { const g = mesh(new THREE.TorusGeometry(r, t, 8, 36, Math.PI*1.85), M.dark()); g.rotation.y = Math.PI/2; return wrap(g); };
    const FW = 12, BOLT_R = 26;                  /* furos da flange do sino */
    /* 40: carcaça da embreagem */
    const RB = []; for(let i=0;i<5;i++) RB.push([-15+i*7.5, 19.4]); for(let i=0;i<4;i++){ RB.push([-17+i*7.5-1, -21.4]); } [-13,-5,3,11].forEach(y=>RB.push([20.4, y])); [-13,-5,3,11].forEach(y=>RB.push([-20.4, y]));  /* furos [z,y] */
    const RF = RB.slice(0, 11);                  /* furos usados pelos parafusos 4 e 5 */
    { const o = new THREE.Group();
      const fl = disc(28, 24.3); for(let i=0;i<FW;i++){ const a = i/FW*Math.PI*2+.13; fl.holes.push(circle(Math.cos(a)*BOLT_R, Math.sin(a)*BOLT_R, .7)); }
      const f = mesh(extX(fl, 1.6, .1), RED); f.position.x = -20; o.add(f);
      o.add(latheX([[24.3,-18.4],[25.6,-18.4],[25.6,-6],[22.2,4],[21,4],[24.3,-6.4],[24.3,-18.4]], M.paint()));
      const pw = disc(24.4); pw.holes.push(circle(0,0,4.3)); pw.holes.push(circle(-9, -11, 2.2)); const pm = mesh(extX(pw, 1.6), RED); pm.position.x = -4.6; o.add(pm);
      [-1,1].forEach(s=>o.add(box(23, 36, 1.2, RED, 13.5, -1, s*18)));
      const top = rrect(23, 37.2, 1); top.holes.push(rrect(9, 9, 1.5, -2.5+0, 0)); const tp = mesh(extY(top, 1.2), RED); tp.position.set(13.5, 16.4, 0); o.add(tp);
      const bot = rrect(23, 37.2, 1); bot.holes.push(rrect(11, 13, 1.5, -2.5, 0)); const bt = mesh(extY(bot, 1.2), RED); bt.position.set(13.5, -19.6, 0); o.add(bt);
      const rf = rrect(42, 42, 3, 0, -1); rf.holes.push(rrect(35, 35, 2, 0, -1)); RB.forEach(([z,y])=>rf.holes.push(circle(-z, y, .65)));
      const rm = mesh(extX(rf, 1.6, .08), RED); rm.position.x = 25; o.add(rm);
      [[-10,0],[-10,90],[-10,180],[-10,270],[-14,45],[-14,135]].forEach(([x,a])=>{ const r = box(8, 1.2, 1.4, RED, x, 25.8, 0); const g = new THREE.Group(); g.add(r); g.rotation.x = a*Math.PI/180; o.add(g); });
      [[-21,1],[-21,-1],[-16,1],[-16,-1]].forEach(([x,s])=>o.add(cylZ(2.3, 3, RED, x, -10, s*21.6)));
      o.add(box(9, 6, 5, RED, 16, -13, -17.5)); o.add(annX(4.6, 3.75, 1.2, RED, 25.1, -11, -10));
      o.add(cylZ(1.6, 2, RED, 14, 4, -18.6)); o.add(cylY(1.4, 2.4, RED, -12, 25.4, 0));
      P("40", o, [0,0,0], [0,0,0]); }
    /* parafusos da face traseira (M12x40 e M12x55) */
    RF.forEach(([z,y],i)=>P(i<9 ? "4" : "5", bolt(V(1,0,0), .6, i<9 ? 4 : 5.5, ZN, 1.0), [25, y, z], [-8,0,0]));
    /* plugues e tampões */
    [[-8,-14,1],[2,-14,1],[-14,6,1],[8,8,-1],[-2,-14,-1],[-14,6,-1]].forEach(([x,y,s])=>{
      const o = new THREE.Group(); o.add(hexZ(1.3, .7, ZN)); o.add(cylZ(.8, 1.2, ZN, 0, 0, -s*.9));
      const zz = x < 2 ? s*Math.sqrt(25.6*25.6 - y*y)+s*.3 : s*18.9; P("43", o, [x, y, zz], [0,0,s*10]); });
    [[10,1],[17,1]].forEach(([x,k])=>{ const o = new THREE.Group(); o.add(cylY(.85, .5, M.plastic())); o.add(cylY(.6, 1, M.plastic(), 0, .6, 0)); P("45", o, [x, -20.1, 13], [0,-8,0]); });
    { const o = new THREE.Group(); o.add(cylZ(.7, .4, M.plastic())); o.add(cylZ(.5, .8, M.plastic(), 0, 0, .5)); P("29", o, [20, 8, -18.9], [0,0,-8]); }
    /* tampa de inspeção por baixo */
    const IH = [[-4.6,-5.6],[4.6,-5.6],[-4.6,5.6],[4.6,5.6],[0,-6.4],[0,6.4]];   /* [dx, z] */
    { const s = rrect(13, 15, 1.5); s.holes.push(rrect(10, 12, 1.2)); IH.forEach(([a,b])=>s.holes.push(circle(a,-b,.55)));
      P("20", wrap(mesh(extY(s, .15), M.gasket())), [11, -19.75, 0], [0,-6,0]); }
    { const s = rrect(13, 15, 1.5); IH.forEach(([a,b])=>s.holes.push(circle(a,-b,.55)));
      const o = new THREE.Group(); o.add(mesh(extY(s, .4, .05), M.sheet())); o.add(box(8, .4, 9, M.sheet(), 0, -.2, 0));
      P("18", o, [11, -20.15, 0], [0,-11,0]); }
    IH.forEach(([dx,z],i)=>P(i<4 ? "9" : "42", bolt(V(0,1,0), .5, i<4 ? 2.4 : 2.8, ZN, .85), [11+dx, -20.15, z], [0,-17,0]));
    /* trava de esfera no lado direito */
    P("14", sphere(.4, ST), [14, 4, -17.2], [0,0,-6]);
    P("19", rot(spring(.42, .08, 1.8, 6, ST), 90, 0, 0), [14, 4, -17.4], [0,0,-10]);
    P("2", wrap(annZ(1.2, .8, .15, M.copper(), 0, 0, 0)), [14, 4, -19.75], [0,0,-14]);
    { const o = new THREE.Group(); o.add(hexZ(1.3, .9, ZN, 0)); o.add(cylZ(.8, 1.5, ZN, 0, 0, .9)); P("30", o, [14, 4, -20.3], [0,0,-17]); }
    /* eixo da ré no fundo traseiro */
    const IX = [-11, -10];   /* y, z */
    P("21", clipX(3.75, .15), [25.0, IX[0], IX[1]], [8,0,0]);
    P("22", wrap(annX(3.75, 2.9, .5, ST, 0)), [24.3, IX[0], IX[1]], [12,0,0]);
    P("23", wrap(annX(3.75, 2.5, .8, M.rubber(), 0)), [23.4, IX[0], IX[1]], [16,0,0]);
    { const o = new THREE.Group(); o.add(mesh(extX(gearShape(4.45, 4.8, 30, 3.6), 3.6, .05), ST)); P("28", o, [18.5, IX[0], IX[1]], [24,0,0]); }
    [18.6, 20.4].forEach((x,k)=>P("11", ballB(3.6, 1.75, 1.7), [x, IX[0], IX[1]], [24, -9, k ? 6 : -6]));
    { const o = latheX([[0,17],[1.75,17],[1.75,22.6],[2.5,22.6],[2.5,23.4],[1.75,23.4],[1.75,25.6],[0,25.6]], ST, 28); P("27", o, [0, IX[0], IX[1]], [34,0,0]); }
    P("32", wrap(annX(2.3, 1.76, .4, ST, 0)), [18.1, IX[0], IX[1]], [48,0,0]);
    P("1", clipX(1.7, .12), [17.6, IX[0], IX[1]], [53,0,0]);
    /* rolamento 25 na parede interna, luva guia 16 e parafusos 8 */
    P("25", ballB(4.25, 2.25, 1.9), [-3.6, 0, 0], [12,0,0]);
    { const o = new THREE.Group(); o.add(annX(3.2, 2.6, 16.4, ST, -22.4)); const s = rrect(12, 12, 2); s.holes.push(circle(0,0,2.6)); [[4.3,4.3],[-4.3,4.3],[4.3,-4.3],[-4.3,-4.3]].forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      const f = mesh(extX(s, .9, .05), CA); f.position.x = -6; o.add(f); P("16", o, [0,0,0], [-14,0,0]); }
    [[4.3,4.3],[-4.3,4.3],[4.3,-4.3],[-4.3,-4.3]].forEach(([y,z])=>P("8", bolt(V(1,0,0), .5, 3.5, ZN, .85), [-6.0, y, -z], [-8,0,0]));
    /* 38: rolamento de desligamento duplo (luvas de impulso) */
    { const o = new THREE.Group();
      o.add(annX(3.9, 3.25, 8, CA, -23.6));
      o.add(ballB(4.6, 3.3, 1.6)); o.children[1].position.x = -23.9;
      o.add(annX(6.6, 3.9, 1.7, ST, -18.6)); o.add(annX(6.2, 4.3, 1.75, M.dark(), -18.62));
      [-1,1].forEach(s=>{ o.add(cylZ(.55, 1.6, ST, -21.2, 0, s*5.2)); o.add(cylZ(.55, 1.6, ST, -16.3, 0, s*7.3)); });
      o.add(box(1.2, 1.4, 2, CA, -20, 4.4, 0));
      P("38", o, [0,0,0], [-26,0,0]); }
    { const s = rrect(2.4, 2.6, .5); s.holes.push(circle(0, .4, .35)); P("13", wrap(mesh(extX(s, .3), ZN)), [-19.2, 5.6, 0], [-30,10,0]); }
    P("15", spring(.45, .08, 11.5, 22, ST), [-19, 6.2, 0], [-30,16,0]);
    /* 37: eixo de retorno no alto do sino */
    { const o = new THREE.Group(); o.add(cylY(.7, 9, ST, 0, 0, 0)); o.add(box(1.0, .8, 4, ST, 0, 4.2, 1.6)); o.add(box(7, .8, 1.0, ST, -3.5, -4.2, 0));
      P("37", o, [-12, 22, 0], [0,22,0]); }
    P("24", cylX(.3, 2.2, ZN), [-12, 25.2, 0], [-6,28,0]);
    /* garfos 33, eixos 34 e 36, buchas 35, graxeiros 3, pinos 39 e 24 */
    function fork(W){ const s = poly([[-W-1, -1.4],[W+1, -1.4],[W+1, 10.6],[W-.7, 10.6],[W-.7, 1.4],[-W+.7, 1.4],[-W+.7, 10.6],[-W-1, 10.6]]);
      const o = new THREE.Group(); const m = mesh(extX(s, 1.4, .08), CA); m.position.x = -.7; o.add(m);
      [-1,1].forEach(k=>o.add(cylZ(1.4, 1.8, CA, 0, 0, k*(W-.2)))); return o; }
    P("33", fork(5.6), [-21.2, -10, 0], [-2,-22,0]);
    P("33", fork(7.7), [-16.3, -10, 0], [6,-22,0]);
    [[-21.2,5.6],[-16.3,7.7]].forEach(([x,W])=>[-1,1].forEach(s=>P("39", cylZ(.4, 1.6, ST), [x, 0, s*W], [x<-18 ? -2 : 6, -12, s*3])));
    [[-21.2,5.6],[-16.3,7.7]].forEach(([x,W])=>[-1,1].forEach(s=>P("24", cylY(.3, 3.2, ZN), [x, -10, s*(W-.2)], [x<-18 ? -2 : 6, -30, s*2])));
    function shaftL(x, len, armLen){ const o = new THREE.Group(); o.add(cylZ(1.0, 41, ST, 0, 0, 3.5));
      const s = new THREE.Shape(); s.absarc(0, 0, 1.8, Math.PI/2, Math.PI*1.5, false); s.lineTo(0, -armLen); s.absarc(0, -armLen, 1.2, Math.PI*1.5, Math.PI*2.5, false); s.closePath(); s.holes.push(circle(0, -armLen, .5));
      const lv = mesh(extZ(s, .9, .08), ST); lv.position.z = 24.2; lv.rotation.z = .5; o.add(lv); o.add(cylZ(1.6, 1.4, ST, 0, 0, 24.4)); return o; }
    P("34", shaftL(-21.2, 41, 14), [-21.2, -10, 0], [0,0,30]);
    P("36", shaftL(-16.3, 41, 9), [-16.3, -10, 0], [10,0,38]);
    [[-21.2,1],[-21.2,-1],[-16.3,1],[-16.3,-1]].forEach(([x,s])=>{
      P("35", wrap(annZ(1.25, 1.02, 2.4, M.bronze(), 0, 0, -1.2)), [x, -10, s*21.6], [0,0,s*14]);
      const g = new THREE.Group(); g.add(hexY(.45, .5, M.brass())); g.add(sphere(.3, M.brass(), 0, .5, 0)); g.add(cylY(.25, .7, M.brass(), 0, -.5, 0));
      P("3", g, [x, -7.4, s*21.6], [0, 8, s*4]); });
    [[-21.2,24.6],[-16.3,24.6]].forEach(([x,z],k)=>P("24", cylX(.3, 3.2, ZN), [x, -10, z+.7], [k ? 10 : 0, 6, k ? 44 : 36]));
    /* tampa de cima, respiro, sensor */
    const TH = [[-4.4,-4.4],[4.4,-4.4],[-4.4,4.4],[4.4,4.4]];
    { const s = rrect(11, 11, 1.5); TH.forEach(([a,b])=>s.holes.push(circle(a,b,.45)));
      const o = new THREE.Group(); o.add(mesh(extY(s, .6, .06), CA)); o.add(box(5, 3.5, 5, CA, .5, 2.2, 0)); o.add(cylY(1.0, 1.2, CA, 1.5, 4.2, 1.2));
      P("17", o, [11, 17.6, 0], [0,18,0]); }
    TH.forEach(([dx,dz])=>P("7", bolt(V(0,-1,0), .4, 2, ZN, .7), [11+dx, 18.25, -dz], [0,26,0]));
    { const o = new THREE.Group(); o.add(hexY(.7, .6, M.brass())); o.add(cylY(.9, 1.4, M.plastic(), 0, 1, 0)); o.add(cylY(.4, .8, M.brass(), 0, -.6, 0)); P("26", o, [12.5, 22.3, 1.2], [0,30,0]); }
    { const o = new THREE.Group(); o.add(cylY(1.1, 3.2, M.plastic(), 0, 2, 0)); o.add(box(2.6, 1.6, 2.2, M.plastic(), 0, 4, 0)); o.add(cylY(.8, 2.2, ST, 0, -.6, 0));
      const s = rrect(4.6, 2.2, .8, 1.2, 0); s.holes.push(circle(2.6,0,.35)); const fl = mesh(extY(s, .3), ST); fl.position.y = .3; o.add(fl);
      P("44", o, [20, 17.6, -8], [0,16,0]); }
    P("10", bolt(V(0,-1,0), .3, 1.25, ZN, .55), [22.6, 18.4, -8], [0,24,0]);
    /* tubo de lubrificação, banjos e Dowty (banjos verticais, presos na carcaça) */
    const BJ = [[-8,25.4],[22,18.8]];
    { const pts = [[-8,25.8,8],[-8,26.6,8],[-3,27.2,8],[3,27.2,8],[5,28.5,8],[5,34,8],[10,35,8],[16,34,8],[17,28.5,8],[21,22.5,8],[22,20.5,8],[22,19.2,8]];
      const o = new THREE.Group(); o.add(tube(pts, .4, ST, 160));
      BJ.forEach(([x,y])=>{ o.add(annY(1.0, .62, .8, ST, x, y-.4, 8)); });
      P("31", o, [0,0,0], [0,22,0]); }
    BJ.forEach(([x,y])=>{
      const b = new THREE.Group(); b.add(hexY(1.0, .8, ZN)); b.add(cylY(.6, 2.6, ZN, 0, -1.7, 0));
      P("12", b, [x, y+1.0, 8], [0,34,0]);
      P("41", wrap(annY(1.15, .62, .2, M.dark(), 0, 0, 0)), [x, y+.4, 8], [0,29,0]);
      P("41", wrap(annY(1.15, .62, .2, M.dark(), 0, 0, 0)), [x, y-.6, 8], [0,16,0]); });
    /* embreagem dupla 46 e disco da TDP 47 (na frente, presas no volante) */
    { const o = new THREE.Group();
      o.add(latheX([[17.2,0],[18.6,0],[18.6,.5],[17.6,.5],[17.6,7.6],[9.4,9.2],[8.4,9.2],[8.4,8.5],[16.9,7.0],[16.9,.6],[17.2,0]], M.sheet(), 56));
      o.add(annX(16.8, 9.2, 2.2, CA, .9)); o.add(annX(16.2, 10, 1.6, CA, 4.2));
      o.add(annX(14.6, 6.8, .25, M.dark(), 8.2));
      for(let i=0;i<6;i++){ const a = i/6*Math.PI*2; o.add(box(.6, 1.2, 2.6, ST, .25, Math.cos(a)*19.2, Math.sin(a)*19.2)); o.children[o.children.length-1].rotation.x = -a; }
      for(let i=0;i<3;i++){ const a = i/3*Math.PI*2, g = new THREE.Group(); g.rotation.x = a;
        g.add(box(1.0, 9, 1.6, ST, 9.4, 8.0, 0)); g.add(cylZ(.4, 2.2, ST, 9.6, 12.4, 0));
        const g2 = new THREE.Group(); g2.rotation.x = a + Math.PI/3; g2.add(box(1.0, 6, 1.4, ST, 9.9, 9.5, 0)); g2.add(cylX(.45, 1.6, ZN, 10.2, 7.0, 0)); g2.add(spring(.5, .07, 1.6, 5, ST)); g2.children[2].position.set(9.6, 12.4, 0); o.add(g2);
        o.add(g); }
      o.add(mesh(extX(gearShape(2.0, 2.3, 22, 1.5), 1.2), ST)); o.children[o.children.length-1].position.x = 2.0;
      P("46", o, [-34,0,0], [-56,0,0]); }
    { const o = new THREE.Group(), PAD = M.color(0x7c6450, .1, .9);
      o.add(annX(8.5, 2.3, .3, ST, 0)); o.add(mesh(extX(gearShape(1.9, 2.25, 20, 1.6), 2.0, .04), ST)); o.children[1].position.x = -.85;
      for(let i=0;i<6;i++){ const g = new THREE.Group(); g.rotation.x = i/6*Math.PI*2;
        g.add(box(.3, 6, 3.4, ST, .15, 10, 0)); [-.25, .55].forEach(x=>{ const p = mesh(extX(rrect(5.4, 5.0, 1.1, 0, 12.6), .3, .03), PAD); p.position.x = x; g.add(p); });
        o.add(g); }
      P("47", o, [-35.6,0,0], [-78,0,0]); }
    for(let i=0;i<6;i++){ const a = i/6*Math.PI*2 + Math.PI/6; P("6", bolt(V(1,0,0), .4, 4.5, ZN, .7), [-33.3, Math.cos(a)*18.0, Math.sin(a)*18.0], [-46,0,0]); }
  }});
