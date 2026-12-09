/* bomba */
REG({ id:"bebe8d42-6c6f-4853-a6b7-a0a8e2f02117", onde:"Frente do motor, lado direito; aciona pelo trem de engrenagens da tampa dianteira.", cam:[-1,.75,1.5], fonte:'Passos baseados em "Reinstalação da bomba hidráulica", Manual de Serviço Linha 6000, p. 345.',
  
  steps:[
    {t:"Acoplamento aranha", d:"Encaixe a aranha (9) no acoplamento do eixo, no lado do motor.", refs:["9"]},
    {t:"Junta nova", d:"Coloque a junta nova (1) no flange. O manual pede vedações novas sempre: usadas causam vazamento.", refs:["1"]},
    {t:"Bomba no motor", d:"Instale a bomba tandem (2) no motor, com o eixo entrando na aranha.", refs:["2"]},
    {t:"Fixação", d:"Arruelas de trava (11) e parafusos (10) nos três furos; porca flangeada (12) no prisioneiro.", refs:["11","10","12"]},
    {t:"Anéis das saídas", d:"Anéis O novos (6 e 7) nas saídas de pressão da bomba.", refs:["6","7"]},
    {t:"Conexões", d:"Rosqueie as conexões (5 e 4). Segure o adaptador ao apertar a linha para não forçar a bomba.", refs:["5","4"]},
    {t:"Anéis das pontas", d:"Anéis O (3 e 8) nas pontas das conexões. Depois: ligue o motor, acione a hidráulica, confira vazamentos e o nível de óleo.", refs:["3","8"]}],
  /* vídeo-aula, capítulo "Funcionando": eixo e aranha girando; óleo entra azul pela sucção (cotovelo de cima) e sai laranja,
     pulsando, pelas duas saídas de pressão (conexões 5 e 4 com os anéis O). Giro sempre calculado de base/q0; brilho só dentro do capítulo. */
  funcionarDur: 10,
  funcionarTexto: "O trem de engrenagens do motor gira o eixo da bomba pela aranha (9). Dentro, as engrenagens puxam o óleo pela sucção (azul, em cima) e empurram com pressão pelas duas saídas (laranja): uma por seção da bomba tandem, 25,7 e 8,5 cm³ por volta. Giro bem mais lento que o real.",
  funcionar: (function(){
    const ID = "bebe8d42-6c6f-4853-a6b7-a0a8e2f02117", RPM = 36, TAU = Math.PI*2, DUR = 10;
    const S = { prep: null, saved: null, timer: null, done: false };
    function restore(){ if(S.saved){ S.saved.forEach(([m, hex, k])=>{ m.material.emissive.setHex(hex); m.material.emissiveIntensity = k; }); S.saved = null; }
      if(S.prep) S.prep.shaft.forEach(([o, p, q])=>{ o.position.copy(p); o.quaternion.copy(q); }); }
    /* se o capítulo acabou (próximo, voltar, sair), devolve tudo mesmo que a função não seja mais chamada */
    function vigia(){ if(S.timer) return; S.timer = setInterval(()=>{ let on = false;
      try{ on = !!(AULA && AULA.caps[AULA.k] && AULA.caps[AULA.k].tipo === "func" && C && C.id === ID); }catch(e){}
      if(!on){ clearInterval(S.timer); S.timer = null; restore(); } }, 150); }
    const meshes = gs => { const out = []; gs.forEach(g=>g.traverse(m=>{ if(m.isMesh) out.push(m); })); return out; };
    return function(t, api){
      const THREE = api.THREE, body = api.ref("2")[0];
      if(!body) return;
      if(!S.prep || S.prep.body !== body){
        const o = body.children[0], ch = o.children;
        S.prep = { body, X: new THREE.Vector3(1,0,0), q: new THREE.Quaternion(),
          shaft: [ch[2], ch[3]].map(m=>[m, m.position.clone(), m.quaternion.clone()]),      /* eixo e chaveta */
          inlet: [ch[12], ch[13], ch[14]],                                                    /* bloco, cotovelo e boca da sucção */
          mid: [ch[4], ch[6]],                                                                /* corpo das duas seções (25,7 e 8,5) */
          out: [[ch[15], ...meshes(api.ref("5")), ...meshes(api.ref("6")), ...meshes(api.ref("3"))],
                [ch[16], ...meshes(api.ref("4")), ...meshes(api.ref("7")), ...meshes(api.ref("8"))]] };
      }
      const P = S.prep;
      if(t < .05) S.done = false;
      if(t >= DUR - .1){ if(!S.done){ S.done = true; restore(); } return; }
      vigia();
      /* partida suave até ~36 rpm */
      const w = RPM/60*TAU, ramp = 1.2, th = t < ramp ? w*t*t/(2*ramp) : w*(t - ramp/2);
      P.q.setFromAxisAngle(P.X, th);
      P.shaft.forEach(([m, p, q])=>{ m.position.copy(p).applyQuaternion(P.q); m.quaternion.copy(P.q).multiply(q); });
      api.ref("9").forEach(g=>{ g.position.copy(g.userData.base); g.quaternion.copy(P.q).multiply(g.userData.q0); });
      /* óleo: guarda o brilho original na primeira chamada e pulsa da sucção para as saídas */
      const all = [...P.inlet, ...P.mid, ...P.out[0], ...P.out[1]];
      if(!S.saved) S.saved = all.map(m=>[m, m.material.emissive.getHex(), m.material.emissiveIntensity]);
      const fade = Math.min(1, t/1.2), ph = th*1.6;
      const pulse = d => .5 + .5*Math.sin(ph - d);
      const set = (list, hex, k) => list.forEach(m=>{ m.material.emissive.setHex(hex); m.material.emissiveIntensity = k*fade; });
      set(P.inlet, 0x1e6bff, .25 + .55*pulse(0));
      /* corpo de cada seção esquenta junto com a sua saída (a pressão nasce entre as engrenagens) */
      set([P.mid[0]], 0xff5a1a, .08 + .4*pulse(1.8));
      set([P.mid[1]], 0xff5a1a, .08 + .4*pulse(2.3));
      set(P.out[0], 0xff4000, .45 + 1.5*pulse(2.6));
      set(P.out[1], 0xff4000, .45 + 1.5*pulse(3.1));
    };
  })(),
  build(P){
    const HOLES = [[5.2,5.2],[-5.2,5.2],[-5.2,-5.2],[5.2,-5.2]];
    { const s = rrect(13.4, 13.4, 3); s.holes.push(circle(0,0,4.3)); HOLES.forEach(([a,b])=>s.holes.push(circle(a,b,.55)));
      P("1", mesh(extX(s,.18), M.gasket()), [-.2,0,0], [-6,0,0]); }
    { const o = new THREE.Group(), alu = M.alu(), cast = M.cast(), zinc = M.zinc();
      const fl = rrect(13.4, 13.4, 3); HOLES.forEach(([a,b])=>fl.holes.push(circle(a,b,.55)));
      o.add(mesh(extX(fl, 1.2, .08), cast));
      o.add(cylX(4, .7, cast, -.35)); o.add(cylX(.9, 3.2, zinc, -2.2)); o.add(box(2.2,.5,1.9, zinc, -2.6,.9,0));
      const b1 = mesh(extX(rrect(10, 9, 1.3), 8.4, .1), alu); b1.position.x = 1.3; o.add(b1);
      const mid = mesh(extX(rrect(10.4, 9.4, 1.4), .6, .05), cast); mid.position.x = 9.8; o.add(mid);
      const b2 = mesh(extX(rrect(10, 9, 1.3), 4.4, .1), alu); b2.position.x = 10.5; o.add(b2);
      const rc = mesh(extX(rrect(10.4, 9.4, 1.6), 1.3, .1), cast); rc.position.x = 15; o.add(rc);
      [[3.4,3.8],[-3.4,3.8],[-3.4,-3.8],[3.4,-3.8]].forEach(([y,z])=>{ const n = hexX(.6,.7,zinc); n.position.set(16.6,y,z); o.add(n); });
      o.add(box(5, 1.4, 5.4, cast, 5.2, 5.1, 0));
      const el = mesh(new THREE.TorusGeometry(2.4, 1.25, 16, 28, Math.PI/2), cast); el.position.set(7.2, 5.8, 0); el.rotation.z = Math.PI/2; o.add(el);
      o.add(cylX(1.55, .5, cast, 7.4, 8.2, 0));
      o.add(cylY(1.55, .8, cast, 5.4, -4.9, 0)); o.add(cylY(1.25, .8, cast, 12.6, -4.9, 0));
      o.add(box(1.4, 1.6, 2.6, cast, 1.9, -5.1, 3.4));
      P("2", o, [0,0,0], [0,0,0]); }
    { const s = new THREE.Shape(), N = 96;
      for(let i=0;i<=N;i++){ const a = i/N*Math.PI*2, k = Math.max(0, Math.cos(6*a)), r = 2.1 + 1.3*Math.pow(k,.6); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? s.lineTo(x,y) : s.moveTo(x,y); }
      s.holes.push(circle(0,0,1.15)); const m = mesh(extX(s, 1.6, .15), M.poly()); m.position.x = -.8;
      P("9", wrap(m), [-3.6,0,0], [-9,0,0]); }
    HOLES.slice(0,3).forEach(([y,z])=>{
      P("10", bolt(V(-1,0,0), .4, 3.5, M.zinc(), .8), [1.3,y,z], [18,0,0]);
      P("11", torus(.6,.14, M.zinc(), "x"), [1.35,y,z], [13,0,0]); });
    { const o = new THREE.Group(), zn = M.zinc(); const n = hexX(.75,.7,zn); n.position.x = .55; o.add(n); o.add(cylX(1,.2,zn,.1));
      P("12", o, [1.25, HOLES[3][0], HOLES[3][1]], [19,0,0]); }
    function fitting(s){ const o = new THREE.Group(), br = M.brass();
      o.add(cylY(1.0*s, 1.1, br, 0, .1, 0)); const hx = mesh(new THREE.CylinderGeometry(1.7*s,1.7*s,1.3,6), br); hx.position.y = -1.1; o.add(hx);
      o.add(cylY(1.15*s, 1.0, br, 0, -2.25, 0)); const tip = mesh(new THREE.CylinderGeometry(1.05*s,1.15*s,1.0,24), br); tip.position.y = -3.2; o.add(tip); return o; }
    P("5", fitting(1), [5.4,-5.3,0], [0,-7,0]); P("4", fitting(.8), [12.6,-5.3,0], [0,-7,0]);
    P("6", torus(1.05,.17, M.rubber()), [5.4,-5.35,0], [0,-3.4,0]); P("7", torus(.85,.16, M.rubber()), [12.6,-5.35,0], [0,-3.4,0]);
    P("3", torus(1.2,.2, M.rubber()), [5.4,-8.95,0], [0,-10.5,0]); P("8", torus(1.0,.2, M.rubber()), [12.6,-8.95,0], [0,-10.5,0]);
  }});
