/* Painel de Instrumentos — 6075 P1 (6075G97) */
REG({ id:"d14e9a53-76b2-4384-aa2b-1aa1ac8fd123", modelo:"P1",
  onde:"No console da coluna de direção, à frente do volante, virado para o operador; a buzina fica embaixo, presa no suporte dentro do capô dianteiro.",
  cam:[1.2,.7,.8],
  fonte:"Desenho 6075G97 do catálogo P1. Indicadores e medidores do painel: Manual de Serviço Linha 6000, p. 365; interruptores e buzina: p. 369; disposição do chicote (painel, buzina, luz de trabalho): p. 358. Sem procedimento de montagem nem torques: passos na ordem do desenho. Os três painéis da lista (MSTAR importado A3, nacional A6 e P2 A8) têm o mesmo formato por fora e aparecem como alias de A3. O interruptor triplo (A1) não aparece no desenho; foi posto ao lado do interruptor do farol de serviço, por suposição. Medidas estimadas (painel ~34 x 18 cm).",
  alias:{"A6":["A3"],"A8":["A3"]},
  numDesenho:{"A3":"1","A6":"1","A8":"1","A4":"2","A2":"3","A5":"4","A7":"5"},
  steps:[
    {t:"Conectores", d:"Com a bateria desligada (negativo primeiro), ligue o conector do chicote atrás do painel de instrumentos (A3). Os painéis nacional (A6) e P2 (A8) montam igual.", refs:["A3","A6","A8"]},
    {t:"Painel no console", d:"Encaixe o painel no console da coluna de direção.", refs:["A3"]},
    {t:"Moldura", d:"Coloque a moldura (A4) por cima do painel e prenda com os parafusos Phillips M6 (A5).", refs:["A4","A5"]},
    {t:"Interruptores", d:"Encaixe o interruptor do farol de serviço (A2) e o interruptor triplo (A1) nos recortes do console e ligue os conectores.", refs:["A2","A1"]},
    {t:"Buzina", d:"Prenda a buzina (A7) no suporte com os parafusos M6 (A5) e ligue o fio. Teste: o botão da buzina fica no interruptor combinado da coluna (p. 369).", refs:["A7","A5"]}],
  build(P){
    const TILT = 32;
    const face = canvasMat(512, 256, (c,w,h)=>{
      c.fillStyle="#0d0f11"; c.fillRect(0,0,w,h);
      const dial=(x,y,r,big)=>{ c.strokeStyle="#ddd"; c.lineWidth=big?3:2; c.beginPath(); c.arc(x,y,r,Math.PI*.75,Math.PI*2.25); c.stroke();
        for(let i=0;i<=(big?25:8);i++){ const a=Math.PI*.75+i/(big?25:8)*Math.PI*1.5; c.beginPath(); c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r); c.lineTo(x+Math.cos(a)*(r-(i%5?6:12)),y+Math.sin(a)*(r-(i%5?6:12))); c.stroke(); }
        c.strokeStyle="#e33"; c.lineWidth=big?5:3; const a=Math.PI*(big?1.05:1.6); c.beginPath(); c.moveTo(x,y); c.lineTo(x+Math.cos(a)*r*.8,y+Math.sin(a)*r*.8); c.stroke(); };
      dial(w/2,h*.55,h*.38,true); dial(w*.17,h*.5,h*.2); dial(w*.83,h*.5,h*.2);
      c.fillStyle="#9fc"; c.fillRect(w/2-34,h*.72,68,26); c.fillStyle="#123"; c.font="18px monospace"; c.fillText("88888",w/2-28,h*.72+19);
      c.fillStyle="#ddd"; c.font="14px sans-serif"; c.fillText("x100 rpm",w/2-28,h*.42);
      ["#3c3","#fb0","#e33","#3af","#3c3","#fb0"].forEach((col,i)=>{ c.fillStyle=col; c.beginPath(); c.arc(w*.3+i*36,h*.12,5,0,7); c.fill(); });
    }, {fallback:0x111315, transparent:false});
    /* painel de instrumentos */
    { const o = new THREE.Group(), pl = M.plastic();
      const back = rbox(6, 16, 32, 3, pl); back.position.x = -3; o.add(back);
      const bez = mesh(extX(rrect(34, 18, 4), 1.2, .3), M.color(0x55595c,.1,.6)); bez.position.x = 0; o.add(bez);
      const scr = mesh(new THREE.PlaneGeometry(27, 13.5), face); scr.rotation.y = Math.PI/2; scr.position.x = 1.6; o.add(scr);
      const gl = mesh(extX(rrect(28, 14, 2.5), .25), M.glass()); gl.position.x = 1.7; o.add(gl);
      [[-5,-13],[-5,13]].forEach(([y,z])=>o.add(cylX(1, .6, M.dark(), 1.5, y, z)));
      o.add(rbox(3, 4, 7, .5, M.black()).translateX(-7).translateY(-2));
      const g = new THREE.Group(); g.add(o); g.rotation.z = TILT*Math.PI/180;
      P("A3", g, [0,0,0], [10,6,0]); }
    /* moldura (capuz/viseira do painel) */
    { const o = new THREE.Group(), m = M.color(0x2e3134,.1,.65);
      const top = mesh(extY(rrect(16, 38, 3), 1, .3), m); top.position.set(1, 0, 0); top.rotation.z = -8*Math.PI/180; o.add(top);
      [-19.4,18.4].forEach(z=>{ const sd = mesh(extZ(poly([[-7,0],[9,-2],[-5,-12]]), 1, .2), m); sd.position.z = z; o.add(sd); });
      const lip = mesh(extX(rrect(36, 1.6, .6), .8, .2), m); lip.position.set(8.6, -1.4, 0); o.add(lip);
      P("A4", o, [-3,9,0], [0,22,0]); }
    /* parafusos da moldura */
    [[-4,10.6,15],[-4,10.6,-15]].forEach(p=>P("A5", bolt(V(0,-1,0), .3, 2, M.zinc(), .55), p, [0,30,0]));
    /* interruptores */
    const rocker = (ico) => { const o = new THREE.Group(); o.add(rbox(2.2, 4, 2.2, .3, M.black())); const k = rbox(1.6,3.2,1.8,.3, M.color(0x3a3d40,.1,.5)); k.position.x = 1.1; k.rotation.z = .12; o.add(k);
      o.add(box(.2, 3.6, .5, M.color(ico,0,.4), 2, 0, 0)); o.add(box(4,2,1.6, M.dark(), -2.6,0,0)); return o; };
    P("A2", rocker(0x33bb33), [3,-13,10], [8,-10,8]).rotation.z = TILT*Math.PI/180;
    P("A1", rocker(0xffaa00), [3,-13,-10], [8,-10,-8]).rotation.z = TILT*Math.PI/180;
    /* buzina com suporte */
    { const o = new THREE.Group(), bk = M.black();
      const bell = lathe([[0,0],[4.8,0],[5,1],[4.6,2.6],[2,3.2],[0,3.2]], bk, 36); bell.rotation.x = Math.PI/2; o.add(bell);
      o.add(cylZ(2.6, 1, M.dark(), 0, 0, -3.6)); o.add(cylZ(1, .3, M.zinc(), 0, 0, -4.2));
      const br = mesh(extZ(poly([[-1.2,0],[1.2,0],[1.2,9],[-1.2,9]]), .4), M.steel()); br.position.set(0,0,-.6); o.add(br);
      o.add(box(2.4,.4,4, M.steel(), 0, 9, 1.4));
      [[-1,-1.2],[1,-1.2]].forEach(([x,y])=>o.add(box(.5,.5,1, M.brass(), x*2.8, y-4, -2.2)));
      P("A7", o, [-30,-36,0], [-22,-20,0]); }
    P("A5", bolt(V(0,-1,0), .3, 2, M.zinc(), .55), [-30,-25.8,1.4], [-22,-6,0]);
  }});
