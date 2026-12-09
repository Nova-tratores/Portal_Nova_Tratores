/* Junta universal dupla (semieixo da ponta do eixo dianteiro) — 6075 P1 (6075CR05) */
REG({ id:"ea15a962-4f88-47c5-a50d-1c82fc9609ec", modelo:"P1",
  onde:"Dentro da viga do eixo dianteiro 4WD, uma de cada lado: liga o diferencial ao cubo da roda passando pelo pino mestre, para a roda esterçar tracionando. As duas juntas (o catálogo soma os dois lados): a esquerda, com a origem no centro da junta no eixo do pino mestre, e a direita espelhada no centro do trator (pinos mestres a 124 cm um do outro).",
  cam:[.7,.55,1.2],
  fonte:"Desenho 6075CR05 do catálogo P1. Montagem e desmontagem pelo Manual de Serviço Linha 6000, capítulo Carraro: grupo de cubos das rodas, p. 492 (alavanca para empurrar a junta, anel de bloqueio e arruelas) e p. 501 (arruelas e anel de trava na ponta estriada); junta dentro da viga sem danificar os anéis de vedação, p. 514 e 518. A junta universal dupla (1) é o conjunto das peças 2 a 5. Sem torques. Medidas estimadas.",
  alias:{"1":["2","3","4","5"]},
  numDesenho:{},
  steps:[
    {t:"Junta na viga", d:"Junta universal dupla (1): garfo do lado do diferencial (2), corpo central (3), cruzetas (4) e forquilha do lado da roda (5). Entre com ela na viga sem danificar os anéis de vedação (p. 518).", refs:["1","2","3","4","5"]},
    {t:"Arruelas", d:"Com o cubo montado, passe as arruelas (6) e (7) na ponta estriada da forquilha (p. 501).", refs:["6","7"]},
    {t:"Anel elástico", d:"Anel elástico (8) no canal da ponta estriada; confira se encaixou e empurre a junta até o fim (p. 501).", refs:["8"]}],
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
    const P = both(P0, "z", -62);
    const st = M.steel(), fg = M.color(0x7d858a, .6, .45);
    const yoke = (ax) => { const o = new THREE.Group();
      o.add(cylZ(4.2, 1.6, fg, 0, 0, -.8));
      [1,-1].forEach(u=>{ const e = rbox(ax==="y" ? 4.2 : 2.2, ax==="y" ? 2.2 : 4.2, 5.6, .7, fg); e.position.set(ax==="x" ? u*3.6 : 0, ax==="y" ? u*3.6 : 0, 2.6); o.add(e);
        const b = ax==="y" ? cylY(1.15, 2.4, fg, 0, u*3.6, 3.6) : cylX(1.15, 2.4, fg, u*3.6, 0, 3.6); o.add(b); });
      return o; };
    const spl = (r, len) => mesh(extZ(gearShape(r*.9, r, 24), len), st);
    /* 2 garfo lado do diferencial (com semieixo longo) */
    { const o = new THREE.Group(); const y = yoke("y"); y.rotation.y = Math.PI; o.add(y);
      o.add(cylZ(2.3, 40, st, 0, 0, -21)); o.add(cylZ(2.6, 4, st, 0, 0, -3)); const s = spl(2.3, 8); s.position.z = -49; o.add(s); o.add(cylZ(2.0, 1, st, 0, 0, -41.5));
      P("2", o, [0, 0, -7.6], [0, 0, -14]); }
    /* 3 corpo central (garfo duplo) */
    { const o = new THREE.Group(), m = fg;
      o.add(mesh(new THREE.CylinderGeometry(4.6, 4.6, 6, 28, 1, true).rotateX(Math.PI/2), M.color(0x7d858a,.6,.45)));
      [1,-1].forEach(s=>[1,-1].forEach(u=>{ const e = rbox(2.2, 4.2, 4, .6, m); e.position.set(u*3.6, 0, s*3.4); o.add(e); o.add(cylX(1.15, 2.4, m, u*3.6, 0, s*4)); }));
      o.add(annZ(4.6, 2.5, .8, m, 0, 0, -.4));
      P("3", o, [0, 0, 0], [0, 6, 0]); }
    /* 4 cruzetas */
    [-4, 4].forEach(z=>{ const o = new THREE.Group(); o.add(box(2.2, 2.2, 2.2, st)); o.add(cylX(.8, 7.4, st)); o.add(cylY(.8, 7.4, st));
      [1,-1].forEach(u=>{ o.add(cylX(1.05, 1.4, M.dark(), u*3.2)); o.add(cylY(1.05, 1.4, M.dark(), 0, u*3.2)); });
      P("4", o, [0, 0, z], [0, 10, z*2.2]); });
    /* 5 forquilha lado da roda (ponta estriada curta) */
    { const o = new THREE.Group(); o.add(yoke("y")); o.children[0].rotation.y = 0;
      o.add(cylZ(2.8, 4, st, 0, 0, -2.6 + 0)); o.children[1].position.z = -2.4;
      const s = spl(2.6, 14); s.position.z = 1; o.add(s); o.add(cylZ(2.2, .3, M.dark(), 0, 0, 13.6));
      o.rotation.z = Math.PI/2;
      P("5", o, [0, 0, 7.6], [0, 0, 14]); }
    /* 6, 7 arruelas e 8 anel elástico */
    P("6", annZ(4.4, 2.65, .4, st), [0, 0, 18.6], [0, 0, 26]);
    P("7", annZ(3.8, 2.65, .3, st), [0, 0, 19.1], [0, 0, 30]);
    { const s = new THREE.Shape(); s.absarc(0,0,3.2,.25,Math.PI*2-.25,false); s.absarc(0,0,2.25,Math.PI*2-.25,.25,true); s.closePath();
      P("8", wrap(mesh(extZ(s, .25), M.zinc())), [0, 0, 21.2], [0, 0, 34]); }
  }});
