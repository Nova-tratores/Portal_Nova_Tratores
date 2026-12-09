/* Carcaça do eixo (eixo dianteiro ZF) — 6075 P1 */
REG({ id:"b9fa8a0a-8815-45db-921c-2566e36152e6", modelo:"P1",
  onde:"Eixo dianteiro 4WD (versão com eixo ZF, códigos 4475/0501): carcaça central com o nariz do pinhão voltado para trás e as duas carcaças laterais até os garfos dos pinos mestres.",
  cam:[.75,.6,1.25],
  fonte:"Desenho do catálogo P1 (códigos ZF 4475/0501). A ZF informa que fornece o eixo dianteiro TSA 09 para a série 6000 da Mahindra (notícia Autodata), mas o Manual de Serviço Linha 6000 só traz os eixos Mahindra e Carraro: não há procedimento nem torque para este eixo. Passos na ordem do desenho. Medidas estimadas pela bitola dianteira da ficha técnica (1656 a 1742 mm). Não achei fotos desta carcaça na web.",
  alias:{"40":["41","42"]},
  semModelo:{},
  numDesenho:{},
  steps:[
    {t:"Carcaça central", d:"Carcaça central (10) com a bucha (18) no nariz traseiro, onde o eixo oscila.", refs:["10","18"]},
    {t:"Anéis O", d:"Anéis O (30) nos encaixes laterais da carcaça central.", refs:["30"]},
    {t:"Carcaças laterais", d:"Carcaça direita (20) e esquerda (26) encaixadas na central, presas pelos 12 parafusos sextavados (50) de cada flange.", refs:["20","26","50"]},
    {t:"Bujões", d:"Bujões (40): bujão (41) com anel O (42) em cada carcaça lateral. Parafuso sextavado (50) embaixo de cada carcaça lateral.", refs:["40","41","42","50"]},
    {t:"Lubrificação e respiro", d:"Bocais de lubrificação (28) nos garfos dos pinos mestres e respiro (80) no alto da carcaça central.", refs:["28","80"]},
    {t:"Identificação", d:"Placa de identificação (60) na carcaça direita.", refs:["60"]}],
  build(P){
    const dark = () => M.color(0x3b3f42, .35, .55), zinc = M.zinc(), rub = M.rubber();
    const FZ = 16, KZ = 64;
    /* 10 carcaça central */
    { const o = new THREE.Group(), m = dark();
      o.add(rbox(30, 28, 26, 5, m));
      [1,-1].forEach(s=>{ const sh = new THREE.Shape(); sh.absarc(0,0,15.5,0,Math.PI*2,false); sh.holes.push(circle(0,0,8));
        for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; sh.holes.push(circle(Math.cos(a)*13.2, Math.sin(a)*13.2, .75)); }
        const f = mesh(extZ(sh, 3, .3), m); f.position.z = s>0 ? FZ-3.3 : -FZ+.3; o.add(f);
        const tb = cylZ(14, 6, m, 0, 0, s*10); o.add(tb); });
      /* nariz do pinhão (trás) */
      o.add(cylX(11, 6, m, 16, -2, 0)); o.add(cylX(9, 10, m, 22, -2, 0)); o.add(annX(9.6, 5, 1, m, 27, -2, 0));
      /* ressalto dianteiro */
      o.add(cylX(6.5, 6, m, -17, -2, 0));
      /* nervuras de cima */
      [-6, 6].forEach(z=>o.add(rbox(24, 4, 2.4, .8, m))); o.children.slice(-2).forEach((c,i)=>c.position.set(0, 13.5, i? 6 : -6));
      P("10", o, [0,0,0], [0,0,0]); }
    P("18", annX(10.6, 9.02, 7, M.bronze(), 0), [20, -2, 0], [26, 0, 0]);
    [1,-1].forEach(s=>P("30", torus(8.6, .2, rub, "z"), [0,0,s*FZ], [0,0,s*28]));
    /* 20 / 26 carcaças laterais */
    [[-1,"20"],[1,"26"]].forEach(([s,ref])=>{ const o = new THREE.Group(), m = dark();
      const sh = new THREE.Shape(); sh.absarc(0,0,15.5,0,Math.PI*2,false); sh.holes.push(circle(0,0,8));
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2; sh.holes.push(circle(Math.cos(a)*13.2, Math.sin(a)*13.2, .75)); }
      const fl = mesh(extZ(sh, 3, .3), m); fl.position.z = s>0 ? .3 : -3.3; o.add(fl);
      const L = KZ - FZ - 10; const tb = mesh(new THREE.CylinderGeometry(7, 10.5, L, 32).rotateX(Math.PI/2), m);
      if(s<0) tb.rotation.y = Math.PI; tb.position.z = s*(3 + L/2); o.add(tb);
      const pad = rbox(10, 8, 9, 1.6, m); pad.position.set(0, 10, s*9); o.add(pad);
      const pad2 = rbox(8, 3, 14, 1, m); pad2.position.set(-6, 0, s*28); o.add(pad2);
      const zE = s*(KZ - FZ);
      o.add(annZ(10, 6.5, 5, m, 0, 0, s>0 ? zE-10 : zE+5));
      [1,-1].forEach(u=>{ const ear = rbox(15, 3.8, 14, 1.6, m); ear.position.set(0, u*11.5, zE); o.add(ear);
        o.add(cylY(4.6, 5, m, 0, u*11.5, zE)); o.add(cylY(2.8, 5.2, M.steel(), 0, u*11.5, zE)); });
      [1,-1].forEach(u=>{ const web = box(5, 9, 10, m); web.position.set(0, u*7, zE - s*4); o.add(web); });
      P(ref, o, [0,0,s*FZ], [0,0,s*45]);
      /* 50 parafusos sextavados do flange (12 por lado) */
      for(let k=0;k<12;k++){ const a = k/12*Math.PI*2, x = Math.cos(a)*13.2, y = Math.sin(a)*13.2;
        P("50", bolt(V(0,0,-s), .7, 5.5, zinc, 1.1), [x, y, s*(FZ+3.3)], [x*.25, y*.25, s*58]); } });
    /* bujões com anel O */
    [1,-1].forEach(s=>{ const o = new THREE.Group(); o.add(cylY(1.2, 1.4, zinc, 0, -.5, 0)); o.add(hexY(1.4, .8, zinc, 0)); o.children[1].position.y = .5;
      P("41", o, [3, 10.2, s*(FZ+16)], [0, 12, 0]);
      P("42", torus(1.25, .16, rub), [3, 9.4, s*(FZ+16)], [0, 7, 0]); });
    /* parafuso sextavado embaixo de cada carcaça lateral (26 = 24 do flange + 2) */
    [1,-1].forEach(s=>P("50", bolt(V(0,1,0), .8, 4, zinc, 1.3), [2, -9.8, s*(FZ+20)], [0, -10, 0]));
    /* bocais de lubrificação nos garfos */
    [1,-1].forEach(s=>{ const o = new THREE.Group(); o.add(cylY(.35, 1, M.brass(), 0, -.5, 0)); o.add(hexY(.55, .5, M.brass())); o.add(sphere(.4, M.brass(), 0, .55, 0));
      o.rotation.x = Math.PI; P("28", o, [3.2, -14.6, s*KZ], [0, -8, 0]); });
    /* respiro */
    { const o = new THREE.Group(); o.add(cylY(.5, 1.4, M.brass(), 0, .7, 0)); o.add(hexY(.9, .7, M.brass())); o.children[1].position.y = 1.6; o.add(cylY(.8, 1.2, M.brass(), 0, 2.6, 0));
      P("80", o, [-4, 14, 0], [0, 12, 0]); }
    /* placa de identificação */
    { const pl = decal(7, 4.5, (x,w,h)=>{ x.fillStyle = "#c9ccc8"; x.fillRect(0,0,w,h); x.strokeStyle = "#222"; x.lineWidth = 3; x.strokeRect(4,4,w-8,h-8);
        x.fillStyle = "#222"; x.font = "bold "+Math.round(h*.22)+"px sans-serif"; x.fillText("ZF", 10, h*.35); x.font = Math.round(h*.13)+"px sans-serif"; x.fillText("4475 260 012", 10, h*.62); x.fillText("Nº ______", 10, h*.85); }, {fallback:0xc9ccc8, transparent:false});
      pl.rotation.y = -Math.PI/2;
      P("60", wrap(pl), [-10.6, 0, -(FZ+22)], [-10, 0, 0]); }
  }});
