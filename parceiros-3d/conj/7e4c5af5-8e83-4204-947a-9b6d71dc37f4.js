/* radiador Mstar importado - 6075 P1 */
REG({ id:"7e4c5af5-8e83-4204-947a-9b6d71dc37f4", modelo:"P1",
  onde:"Frente do trator, embaixo do capô, na frente do motor: tela de proteção na frente, radiador no meio e defletor (estrutura) do ventilador atrás.",
  cam:[-1.2,.6,1],
  fonte:"Radiador: Manual de Serviço Linha 6000, p. 136-137 (tipo de tubo plano, tampa de pressão 13 psi, remoção e limpeza). Proteção contra lixo na frente do radiador presa por 6 parafusos: p. 51. Torques: p. 82, parafusos de montagem do radiador 25 ± 3 Nm e grampo de mangueira 5 ± 1 Nm. Medidas do núcleo estimadas pelo desenho e pela largura do capô; sem medida de fábrica.",
  steps:[
    {t:"Bujão do dreno", d:"Bujão do dreno (6) no tanque de baixo do radiador.", refs:["6"]},
    {t:"Radiador", d:"Radiador (2) no suporte, na frente do motor. Parafusos de montagem: <em>25 ± 3 Nm</em> (p. 82). Mangueiras com grampos a <em>5 ± 1 Nm</em>.", refs:["2"]},
    {t:"Estrutura do ventilador", d:"Estrutura/defletor (3) atrás do radiador, envolvendo o ventilador.", refs:["3"]},
    {t:"Tela de proteção", d:"Tela de proteção (1) na frente do radiador, presa pelos 6 parafusos (5). Limpe com ar comprimido ou escova a cada vistoria (p. 51).", refs:["1","5"]},
    {t:"Tampa e água", d:"Tampa do radiador (4), pressão de trabalho 13 psi. Nunca abra com o motor quente; complete pelo tanque de compensação (p. 136).", refs:["4"]}],
  build(P){
    const PA = (r,o,b,e)=>P(r,o,b,e,true);
    const W = 56, H = 58, alu = M.alu(), blk = M.black();
    /* radiador (2) */
    { const o = new THREE.Group();
      const core = box(5.2, H-12, W-8, M.color(0x3b3f42,.5,.6)); o.add(core);
      const fins = decal(W-8, H-12, (x,w,h)=>{ x.fillStyle="#3a3e41"; x.fillRect(0,0,w,h); x.strokeStyle="#5b6064"; x.lineWidth=2; for(let i=0;i<w;i+=6){ x.beginPath(); x.moveTo(i,0); x.lineTo(i,h); x.stroke(); } x.strokeStyle="#2a2d30"; for(let j=0;j<h;j+=3){ x.beginPath(); x.moveTo(0,j); x.lineTo(w,j); x.stroke(); } }, {fallback:0x45494c, pxPorCm:8});
      fins.rotation.y = -Math.PI/2; fins.position.x = -2.65; o.add(fins);
      const top = rbox(7, 6, W-4, 1.5, blk); top.position.y = H/2-3; o.add(top);
      const bot = rbox(7, 6, W-4, 1.5, blk); bot.position.y = -H/2+3; o.add(bot);
      [-1,1].forEach(s=>{ o.add(box(6.4, H, 1.6, M.dark(), 0, 0, s*(W/2-1.6))); [-1,1].forEach(t=>o.add(box(2, 3, 4, M.dark(), 3, t*20, s*(W/2+1)))); });
      o.add(cylY(2.4, 4, blk, 0, H/2+1.5, -16)); o.add(cylY(2.9, .6, blk, 0, H/2+3.3, -16));
      o.add(cylX(2.2, 7, blk, 5, H/2-3.5, 10)); o.add(cylX(2.4, 7, blk, 5, -H/2+3.5, -14));
      o.add(cylY(.4, 6, M.copper(), 0, H/2+3, -11));
      const lug = mesh(extY(rrect(3,3,1), 3, .2), blk); lug.position.set(0, H/2, 22); o.add(lug);
      PA("2", o, [0,0,0], [0,0,0]); }
    /* tampa (4) e bujão do dreno (6) */
    { const o = new THREE.Group(); o.add(cylY(3.2, 1.6, M.color(0x8a8f92,.7,.35))); [0,1,2,3,4,5].forEach(k=>{ const e = box(.8, 1.4, 1.4, M.color(0x8a8f92,.7,.35)); e.position.set(Math.cos(k*1.047)*3.2, 0, Math.sin(k*1.047)*3.2); o.add(e); });
      PA("4", o, [0, H/2+4.4, -16], [0, H/2+22, -16]); }
    PA("6", wrap(hexY(1, 1, M.brass()), place(cylY(.7, 1.6, M.brass()), 0, .9, 0)), [-1, -H/2-.8, 18], [-1, -H/2-14, 18]);
    /* estrutura do ventilador (3) */
    { const o = new THREE.Group(), m = M.color(0x2b2e31,.1,.65, THREE.DoubleSide);
      const s = rrect(W+2, H+2, 3); s.holes.push(circle(0, -2, 25.5));
      const pl = mesh(extX(s, .5), m); o.add(pl);
      [-1,1].forEach(k=>{ o.add(box(6, H+2, .5, m, 3, 0, k*(W/2+1))); o.add(box(6, .5, W+2, m, 3, k*(H/2+1), 0)); });
      const ring = mesh(new THREE.CylinderGeometry(25.5, 25.5, 9, 48, 1, true).rotateZ(-Math.PI/2), m); ring.position.set(5, -2, 0); o.add(ring);
      for(let k=0;k<8;k++){ const a = k/8*Math.PI*2; o.add(box(.8, 1.2, 1.2, M.zinc(), -.2, -2+Math.cos(a)*(H/2-1.5), Math.sin(a)*(W/2-1.5))); }
      PA("3", o, [4, 0, 0], [30, 0, 0]); }
    /* tela de proteção (1) */
    { const o = new THREE.Group();
      const frame = rrect(W, H, 2.5); frame.holes.push(rrect(W-3, H-3, 1.6)); o.add(mesh(extX(frame, .6, .1), M.dark()));
      const net = decal(W-3, H-3, (x,w,h)=>{ x.clearRect(0,0,w,h); x.strokeStyle="rgba(60,64,68,.95)"; x.lineWidth=2; for(let i=0;i<w;i+=7){ x.beginPath(); x.moveTo(i,0); x.lineTo(i,h); x.stroke(); } for(let j=0;j<h;j+=7){ x.beginPath(); x.moveTo(0,j); x.lineTo(w,j); x.stroke(); } }, {fallback:0x50555a, pxPorCm:6, side:THREE.DoubleSide});
      net.rotation.y = -Math.PI/2; net.position.x = .3; o.add(net);
      [-1,1].forEach(s=>o.add(box(1.4, H-6, 1, M.dark(), .8, 0, s*(W/2-3))));
      PA("1", o, [-4.4, 0, 0], [-30, 0, 0]); }
    [[20,-25],[-20,-25],[20,25],[-20,25],[0,-25],[0,25]].forEach(([y,z])=>PA("5", bolt(V(1,0,0), .4, 2.2, M.zinc(), .75), [-5.4, y, z], [-42, y, z]));
  }});
