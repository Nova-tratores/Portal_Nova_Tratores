/* válvula de controle do levante */
REG({ id:"fb1b8c40-9adf-42bc-9330-ceff5e4a8a33",
  onde:"Dentro da parte de cima da carcaça traseira, presa por baixo do compartimento do levante hidráulico; os parafusos sobem pela válvula até o compartimento (orientação provável, o desenho não mostra o trator).",
  cam:[-1,-.55,1.2],
  fonte:"A montagem interna da válvula está no Manual de Serviço Linha 6000, p. 331 a 343 (termina em \"CV pronta para instalação no trator\"). A tabela da p. 302 lista os parafusos Allen da montagem da válvula de controle (M10 x 1,5 x 30, M10 x 1,5 x 80, M8 x 1,25 x 80), mas o texto não traz os valores de torque. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Válvula no lugar", d:"Limpe a face de montagem e posicione o conjunto da válvula de controle (6) sob o compartimento do levante, com os anéis de vedação das passagens no lugar. A válvula sai da bancada pronta para instalar (p. 343).", refs:["6"]},
    {t:"Parafusos curtos", d:"Cinco parafusos Allen M10 x 25 (4), cada um com arruela lisa (1), na barra e nas orelhas de fixação.", refs:["4","1"]},
    {t:"Chapa do bloqueio", d:"Chapa do bloqueio do diferencial (5) com arruela (1) sob a cabeça do parafuso Allen M10 x 60 (3).", refs:["5","1","3"]},
    {t:"Parafuso longo", d:"Parafuso Allen M8 x 80 (2) atravessando o corpo da válvula. Aperte todos em cruz.", refs:["2"]}],
  build(P){
    const cast = M.cast(), alu = M.alu(), steel = M.steel(), zinc = M.zinc(), black = M.black(), dark = M.dark();
    /* parafuso Allen: cabeça na origem, corpo para +Y */
    const allen = (d, len) => { const o = new THREE.Group(); const r = d/2;
      o.add(cylY(r*1.5, d, M.black(), 0, -d/2, 0)); o.add(hexY(r*.75, .1, dark)); o.children[1].position.y = -d-.02;
      o.add(cylY(r, len, M.black(), 0, len/2, 0)); return o; };
    const BAR = [[-9,5.5],[0,5.5],[9,5.5]], EAR = [[-9,-6.5],[9,-6.5]], B3 = [0,-6.5], B2 = [-4,.5];
    /* ===== válvula (6) ===== */
    { const o = new THREE.Group();
      /* barra de fixação */
      const bs = rrect(28, 5, 1.2); BAR.forEach(([x])=>bs.holes.push(circle(x, 0, .55)));
      const bar = mesh(extY(bs, 2.4, .1), cast); bar.position.set(0, -2.4, 5.5); o.add(bar);
      BAR.forEach(([x,z])=>o.add(cylY(.95, .1, black, x, -2.42, z)));
      /* corpo */
      const body = mesh(extZ(rrect(22, 8.6, 1.4, 0, -5.3), 10, .2), alu); body.position.z = -6.8; o.add(body);
      /* orelhas de baixo */
      [...EAR, B3].forEach(([x,z])=>{ o.add(cylY(1.5, 3, cast, x, -1.5, z)); o.add(cylY(.6, 3.1, black, x, -1.5, z)); });
      o.add(box(22, 3, 2.4, cast, 0, -1.5, -6.5));
      o.add(cylY(1.2, 9.2, cast, B2[0], -4.6, B2[1])); o.add(cylY(.5, 9.3, black, B2[0], -4.6, B2[1]));
      /* carretel principal com bujões */
      o.add(cylX(2.4, 30, alu, 0, -6.4, 1.2));
      o.add(hexX(2.2, 2.4, steel)); o.children[o.children.length-1].position.set(-16, -6.4, 1.2);
      o.add(cylX(1.6, 4, steel, 17.4, -6.4, 1.2)); o.add(hexX(1.4, 1.6, steel)); o.children[o.children.length-1].position.set(20, -6.4, 1.2);
      /* volante estrela da válvula de isolamento */
      { const s = new THREE.Shape(); for(let i=0;i<=80;i++){ const a = i/80*Math.PI*2, r = 2.4 + .9*Math.cos(4*a); const x = Math.cos(a)*r, y = Math.sin(a)*r; i ? s.lineTo(x,y) : s.moveTo(x,y); }
        const k = mesh(extX(s, 1.2, .2), M.plastic()); k.position.set(21, -6.4, 1.2); o.add(k); }
      /* segundo carretel e bujões */
      o.add(cylX(1.7, 25, alu, 1, -6.6, -4));
      o.add(hexX(1.8, 2, steel)); o.children[o.children.length-1].position.set(-12.5, -6.6, -4);
      o.add(hexX(1.5, 3, steel)); o.children[o.children.length-1].position.set(15, -6.6, -4);
      /* tampa lateral com nervuras */
      const cv = rrect(16, 6.6, 1.6, 0, -5.4); cv.holes.push(circle(-4, -5.4, 1.4)); cv.holes.push(circle(4, -5.4, 1.4));
      const cm = mesh(extZ(cv, .8, .1), cast); cm.position.z = 3.2; o.add(cm);
      o.add(box(8, 2, 1, cast, 0, -10.6, 3.6));
      /* tampa grande, conexão de entrada e respiro */
      o.add(cylX(3, 3, cast, -12.5, -4, 4)); o.add(cylX(2.4, 1, steel, -14.4, -4, 4));
      o.add(cylZ(1.4, 2.4, steel, 8, -9.6, 4.4)); o.add(hexZ(1.6, 1.4, steel)); o.children[o.children.length-1].position.set(8, -9.6, 6.2);
      o.add(box(5, 2.2, 3, M.plastic(), -6, -1.1, -1)); o.add(cylZ(.6, 1, steel, 11, -3, 4.2));
      P("6", o, [0, 0, 0], [0, 0, 0]); }
    /* ===== parafusos curtos (4) e arruelas (1) ===== */
    BAR.forEach(([x,z])=>{ P("4", allen(1, 2.5), [x, -2.4, z], [0, -16, 0]); P("1", annY(.9, .55, .22, zinc), [x, -2.62, z], [0, -9, 0]); });
    EAR.forEach(([x,z])=>{ P("4", allen(1, 2.5), [x, -3.25, z], [0, -16, 0]); P("1", annY(.9, .55, .22, zinc), [x, -3.22, z], [0, -9, 0]); });
    /* ===== chapa do bloqueio (5), arruela (1), parafuso M10x60 (3) ===== */
    { const s = new THREE.Shape(); s.moveTo(-1.6, -1.6); s.lineTo(1.6, -1.6); s.lineTo(4.6, -4.2); s.absarc(5, -4.6, .7, Math.PI*.75, -Math.PI*.25, true); s.lineTo(1.8, 1.6); s.lineTo(-1.6, 1.6); s.closePath();
      s.holes.push(circle(0, 0, .55)); s.holes.push(circle(5, -4.6, .25));
      const m = mesh(extY(s, .3), zinc); m.position.y = -.3;
      P("5", wrap(m), [B3[0], -3, B3[1]], [0, -11, 0]); }
    P("1", annY(.9, .55, .22, zinc), [B3[0], -3.52, B3[1]], [0, -16, 0]);
    P("3", allen(1, 6), [B3[0], -3.55, B3[1]], [0, -24, 0]);
    /* ===== parafuso longo M8x80 (2) ===== */
    P("2", allen(.8, 8), [B2[0], -9.25, B2[1]], [0, -14, 0]);
  }});
