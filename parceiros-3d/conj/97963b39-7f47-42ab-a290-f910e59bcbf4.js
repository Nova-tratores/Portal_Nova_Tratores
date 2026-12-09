/* Redutor — 6075 P1 (ZFREDT), redução final do eixo dianteiro 4WD (peças ZF) */
REG({ id:"97963b39-7f47-42ab-a290-f910e59bcbf4", modelo:"P1",
  onde:"Na ponta do eixo dianteiro 4WD, por fora do cubo da roda: redução planetária com o eixo solar no centro, três engrenagens planetárias no portador (que é também a tampa) e a coroa de dentes internos. Os dois lados com a quantidade do catálogo: o esquerdo e o direito espelhado no centro do trator (bitola do eixo dianteiro).",
  cam:[.7,.55,1.2],
  fonte:"Desenho ZFREDT do catálogo P1 (o cubo aparece só como referência; ele está na figura FIG89). Os códigos são de um eixo diferente dos dois do Manual de Serviço Linha 6000 (Mahindra e Carraro); sem página própria e sem torque. A ordem segue o desenho e a mesma ideia da redução epicíclica Carraro (anel O novo, engrenagens nos pinos, anéis de trava, parafusos e bujão), p. 488-490. Os dois lados montados (direito espelhado no centro do trator), com a quantidade total do catálogo. Medidas estimadas.",
  semModelo:{"101":"Jogo de reparo das carcaças: kit de vedações vendido junto, não aparece como peça no desenho.","102":"Jogo de reparo da oscilação: kit de vedações e buchas dos munhões, não aparece neste desenho.","103":"Jogo de reparo do redutor final: kit de peças de reposição, não aparece como peça no desenho."},
  steps:[
    {t:"Coroa no cubo", d:"Engrenagem de dentes internos (60) no cubo, centrada pelas buchas (90) e presa pelos parafusos sextavados (100).", refs:["60","90","100"]},
    {t:"Eixo solar", d:"Eixo solar (30) no estriado da junta dupla, no centro da coroa.", refs:["30"]},
    {t:"Planetárias", d:"No portador planetário (11): anel angular (15), engrenagem planetária (13) com o rolamento de rolos (12), outro anel angular (15) e o anel de segurança (14) em cada um dos 3 pinos.", refs:["11","15","13","12","14"]},
    {t:"Fechar", d:"Portador no cubo, casando as planetárias com o solar e a coroa; parafusos (80). Óleo pelo furo; bujões (70 e 71) com anel O (72) novo.", refs:["80","70","71","72"]}],
  build(P0){
    /* outro lado: copia a peça no lado oposto do plano ax = c, com geometria espelhada de verdade (nunca escala negativa: normais e ordem dos
       triângulos corrigidas). Com rot, inverte também esse eixo (= giro de 180°, mantém letreiros legíveis). O explodido da cópia vai para o lado oposto.
       Devolve o grupo do lado original. */
    const both = (P, ax, c, rot) => { const K = {x:0, y:1, z:2}, k = K[ax], r = rot ? K[rot] : -1, sc = [0,1,2].map(i => i===k || i===r ? -1 : 1);
      const R = new THREE.Matrix4().makeScale(...sc), inv = sc[0]*sc[1]*sc[2] < 0;
      const flip = obj => { obj.updateMatrixWorld(true); const o = new THREE.Group();
        obj.traverse(m => { if(!m.isMesh) return; const g = m.geometry.clone().applyMatrix4(m.matrixWorld).applyMatrix4(R);
          if(inv && g.index){ const a = g.index.array; for(let i=0;i<a.length;i+=3){ const t = a[i+1]; a[i+1] = a[i+2]; a[i+2] = t; } }
          else if(inv) Object.values(g.attributes).forEach(at => { const s = at.itemSize, a = at.array; for(let i=0;i+2<at.count;i+=3) for(let j=0;j<s;j++){ const t = a[(i+1)*s+j]; a[(i+1)*s+j] = a[(i+2)*s+j]; a[(i+2)*s+j] = t; } });
          o.add(new THREE.Mesh(g, m.material)); }); return o; };
      return (ref, obj, base, off, abs) => { const fo = flip(obj), b = base.slice(), f = off.slice(); b[k] = 2*c - b[k]; f[k] = abs ? 2*c - f[k] : -f[k];
        if(r >= 0){ b[r] = -b[r]; f[r] = -f[r]; }
        const g = P(ref, obj, base, off, abs); P(ref, fo, b, f, abs); return g; }; };
    const P = both(P0, "z", -88);
    const st = () => M.steel(), zinc = M.zinc();
    const latheZ = (pts, m, seg) => { m.side = THREE.DoubleSide; return wrap(rot(lathe(pts, m, seg || 48), 90, 0, 0)); };
    const PR = 5.5;
    /* 60 engrenagem de dentes internos com 6 furos */
    { const s = new THREE.Shape(); s.absarc(0,0,12.4,0,Math.PI*2,false); s.holes.push(gearShape(8.4, 9, 57));
      for(let i=0;i<6;i++){ const a = i/6*Math.PI*2; s.holes.push(circle(Math.cos(a)*10.7, Math.sin(a)*10.7, .65)); }
      P("60", wrap(mesh(extZ(s, 5.6, .1), st())), [0,0,0], [0,0,10], true); }
    for(let i=0;i<6;i++){ const a = i/6*Math.PI*2, x = Math.cos(a)*10.7, y = Math.sin(a)*10.7;
      P("90", wrap(annZ(.65, .52, 1.8, st(), 0, 0, 0)), [x,y,-.9], [x,y,16], true);
      P("100", bolt(V(0,0,-1), .52, 6.4, zinc, .9), [x,y,5.6], [x*1.15,y*1.15,24], true); }
    /* 30 eixo solar */
    { const o = new THREE.Group(), m = st();
      o.add(latheZ([[0,-12],[2.1,-12],[2.1,-.5],[2.4,0],[2.4,6],[0,6]], m));
      o.add(mesh(extZ(gearShape(2.2, 2.75, 14), 4.6, .05), m).translateZ(.8));
      o.add(cylZ(2.15, .3, M.dark(), 0, 0, -4)); o.add(cylZ(2.15, .3, M.dark(), 0, 0, -5));
      for(let i=0;i<14;i++){ const a = i/14*Math.PI*2; const b = box(.3, .3, 6, m); b.position.set(Math.cos(a)*2.05, Math.sin(a)*2.05, -9); b.rotation.z = a; o.add(b); }
      P("30", o, [0,0,0], [0,0,30], true); }
    /* 11 portador planetário (tampa) com 3 pinos */
    { const o = new THREE.Group(), m = M.cast();
      o.add(latheZ([[11.8,0],[12.4,.4],[12.4,4],[11.6,5.6],[9,7.2],[4,7.8],[0,7.8]].map(([r,z])=>[r,z+5.8]), m));
      const fl = new THREE.Shape(); const N = 8;
      for(let i=0;i<=N*16;i++){ const a = i/(N*16)*Math.PI*2 + Math.PI/8, r = 14 + 2.2*Math.pow(Math.abs(Math.cos(N*a/2)),5); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? fl.lineTo(x,y) : fl.moveTo(x,y); }
      fl.holes.push(circle(0,0,9));
      for(let i=0;i<N;i++){ const a = i/N*Math.PI*2; fl.holes.push(circle(Math.cos(a)*14.9, Math.sin(a)*14.9, .9)); }
      const f = mesh(extZ(fl, 1.6, .15), m); f.position.z = 5.8; o.add(f);
      for(let i=0;i<3;i++){ const a = i/3*Math.PI*2 + Math.PI/3; o.add(cylZ(1.4, 7.2, st(), Math.cos(a)*PR, Math.sin(a)*PR, 3.6)); }
      o.add(cylZ(1.6, .5, M.dark(), 7.4, 0, 13.85)); o.add(cylZ(1.1, .5, M.dark(), -7.4, 0, 13.5));
      P("11", o, [0,0,0], [0,0,54], true); }
    /* planetárias (13), rolamentos (12), anéis angulares (15), anéis de segurança (14) */
    for(let i=0;i<3;i++){ const a = i/3*Math.PI*2 + Math.PI/3, x = Math.cos(a)*PR, y = Math.sin(a)*PR, ex = 40;
      P("13", wrap(mesh(extZ(gearShape(2.45, 3.0, 19, 1.95), 3.8, .04), st())), [x,y,1], [x*1.5,y*1.5,ex], true);
      { const o = new THREE.Group(); o.add(annZ(1.95, 1.8, 3.6, st(), 0, 0, 0));
        for(let k=0;k<14;k++){ const b = k/14*Math.PI*2; o.add(cylZ(.2, 3.2, st(), Math.cos(b)*1.6, Math.sin(b)*1.6, 1.8)); }
        P("12", o, [x,y,1.1], [x*1.5,y*1.5,ex-8], true); }
      P("15", annZ(2.4, 1.42, .25, M.bronze()), [x,y,.7], [x*1.5,y*1.5,ex-13], true);
      P("15", annZ(2.4, 1.42, .25, M.bronze()), [x,y,4.85], [x*1.5,y*1.5,ex+6], true);
      { const sh = new THREE.Shape(); sh.absarc(0,0,1.75,.4,Math.PI*2-.4,false); sh.absarc(0,0,1.35,Math.PI*2-.4,.4,true);
        P("14", wrap(mesh(extZ(sh, .15), M.dark())), [x,y,.5], [x*1.5,y*1.5,ex-17], true); } }
    /* 80 parafusos (2), 70 e 71 bujões, 72 anel O */
    [0,1].forEach(k=>{ const a = k*Math.PI + Math.PI/8*0 + Math.PI/8, x = Math.cos(a)*14.9*0+Math.cos(k*Math.PI)*14.9, y = Math.sin(k*Math.PI)*14.9;
      P("80", bolt(V(0,0,-1), .45, 2.4, zinc, .8), [x,y,7.4], [x,y,64], true); });
    P("70", wrap(hexZ(1.1, .5, zinc).translateZ(.25), cylZ(.9, .8, zinc, 0, 0, -.4)), [7.4,0,14.1], [7.4,0,70], true);
    P("71", wrap(hexZ(.7, .5, zinc).translateZ(.25), cylZ(.55, .8, zinc, 0, 0, -.4)), [-7.4,0,13.75], [-7.4,0,70], true);
    P("72", torus(1.0, .15, M.rubber(), "z"), [7.4,0,14.05], [7.4,0,66], true);
  }});
