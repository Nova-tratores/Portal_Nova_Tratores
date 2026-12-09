/* painel de instrumentos */
REG({ id:"ea6b84fb-76df-4db9-8c9c-2f66e6d08a24", onde:"No alto da coluna de direção, logo à frente do volante; o mostrador fica inclinado para cima e para trás, virado para o operador, e os parafusos entram por trás (lado do capô).", cam:[1.2,.9,.6],
  fonte:"Mostradores e indicadores: Manual de Serviço Linha 6000, p. 366-367 (medidores de RPM, combustível e temperatura; indicadores em LED). Interruptor rotativo do lado direito do painel: p. 368. O manual não traz o passo a passo de troca do painel nem torque.",
  steps:[
    {t:"Desligar a bateria", d:"Desconecte o cabo de aterramento da bateria antes de trabalhar na parte elétrica (p. 370).", refs:["3"]},
    {t:"Painel", d:"Encaixe o painel de instrumentos (3) na cobertura da coluna e ligue o conector do chicote. Ele reúne <em>medidor de RPM, medidor de combustível e medidor de temperatura</em> e os indicadores em LED (p. 366-367).", refs:["3"]},
    {t:"Parafusos", d:"Prenda o painel por trás com os quatro parafusos PHCR M6x20 (1).", refs:["1"]},
    {t:"Interruptor", d:"Monte o interruptor triplo (2) no furo do lado direito do painel e encaixe o conector. O manual descreve um interruptor rotativo no lado direito do painel de instrumentos para as lâmpadas do arado (p. 368).", refs:["2"]},
    {t:"Teste", d:"Chave na posição ligada: os indicadores de pressão do óleo e de carga da bateria acendem antes da partida e apagam com o motor funcionando (p. 367).", refs:["3"]}],
  build(P){
    const TILT = 40*Math.PI/180;
    /* tudo é construído com o mostrador para +X e depois inclinado em torno de Z */
    const tilt = o => { const g = new THREE.Group(); g.add(o); g.rotation.z = TILT; return g; };
    const at = (x,y,z) => { const v = V(x,y,z).applyAxisAngle(V(0,0,1), TILT); return [v.x, v.y, v.z]; };
    { const o = new THREE.Group(), sh = M.color(0x222528,.05,.6), dk = M.color(0x0e1012,.1,.4);
      /* carcaça em forma de cuia com aba de baixo e recorte para a coluna */
      const out = rrect(34, 22, 6, 0, 2);
      const c = mesh(extX(out, 7, .6), sh); c.position.x = -7; o.add(c);
      const vis = mesh(extX(rrect(36, 6, 2.5, 0, 0), 5, .3), sh); vis.position.set(-1, 13.5, 0); vis.rotation.z = -.25; o.add(vis);
      const fl = poly([[-17,-9],[17,-9],[17,-20],[5,-20],[5,-15],[-5,-15],[-5,-20],[-17,-20]]);
      const f = mesh(extX(fl, 1.2), sh); f.position.x = -7.5; o.add(f);
      /* mostrador desenhado (canvas): conta-giros no centro, combustível à esquerda, temperatura à direita, horímetro LCD embaixo */
      o.add(box(.4, 17.6, 28.6, dk, .45, 2, 0));
      const face = decal(28, 17, (c,w,h)=>{
        const U = z => (14 - z)/28*w, Vv = y => (10.5 - y)/17*h, S = w/28;
        c.fillStyle = "#0b0d0f"; c.fillRect(0,0,w,h);
        const gauge = (z, y, r, a0, a1, n, major, labels, red, needle, title) => {
          const cx = U(z), cy = Vv(y), R = r*S;
          c.fillStyle = "#15191c"; c.beginPath(); c.arc(cx,cy,R,0,Math.PI*2); c.fill();
          if(red){ c.strokeStyle = "#d8261c"; c.lineWidth = R*.1; c.beginPath(); c.arc(cx,cy,R*.86, a0+(a1-a0)*red[0], a0+(a1-a0)*red[1], a1<a0); c.stroke(); }
          for(let i=0;i<=n;i++){ const a = a0+(a1-a0)*i/n, big = i%major===0;
            c.strokeStyle = "#f2f2ee"; c.lineWidth = big ? R*.05 : R*.025;
            c.beginPath(); c.moveTo(cx+Math.cos(a)*R*.92, cy+Math.sin(a)*R*.92); c.lineTo(cx+Math.cos(a)*R*(big?.74:.82), cy+Math.sin(a)*R*(big?.74:.82)); c.stroke(); }
          c.fillStyle = "#f2f2ee"; c.textAlign = "center"; c.textBaseline = "middle";
          labels.forEach(([t,f])=>{ const a = a0+(a1-a0)*f; c.font = "bold "+Math.round(R*.2)+"px Arial"; c.fillText(t, cx+Math.cos(a)*R*.56, cy+Math.sin(a)*R*.56); });
          if(title){ c.font = "bold "+Math.round(R*.12)+"px Arial"; c.fillStyle = "#c9ccd0"; c.fillText(title, cx, cy+R*.38); }
          const a = a0+(a1-a0)*needle; c.strokeStyle = "#ff7a1a"; c.lineWidth = R*.06; c.lineCap = "round";
          c.beginPath(); c.moveTo(cx-Math.cos(a)*R*.15, cy-Math.sin(a)*R*.15); c.lineTo(cx+Math.cos(a)*R*.84, cy+Math.sin(a)*R*.84); c.stroke();
          c.fillStyle = "#2b2f33"; c.beginPath(); c.arc(cx,cy,R*.1,0,Math.PI*2); c.fill(); };
        const A0 = Math.PI*.75, A1 = Math.PI*2.25;
        gauge(0, 3, 5.4, A0, A1, 30, 5, [["0",0],["5",1/6],["10",2/6],["15",.5],["20",4/6],["25",5/6],["30",1]], [25/30,1], .29, "RPM x100");
        gauge(9.5, 4, 3.0, Math.PI*1.2, Math.PI*1.8, 4, 2, [["E",0],["F",1]], [0,.18], .72, "");
        gauge(-9.5, 4, 3.0, Math.PI*1.2, Math.PI*1.8, 4, 2, [["C",0],["H",1]], [.82,1], .45, "");
        /* ícones: bomba de combustível e termômetro */
        c.fillStyle = "#f2f2ee"; let x = U(9.5), y = Vv(2.6); c.fillRect(x-S*.35, y-S*.5, S*.7, S*.9); c.fillRect(x+S*.4, y-S*.3, S*.12, S*.7);
        x = U(-9.5); c.fillRect(x-S*.08, y-S*.6, S*.16, S*.9); c.beginPath(); c.arc(x, y+S*.35, S*.22, 0, Math.PI*2); c.fill();
        /* horímetro */
        c.fillStyle = "#7da39a"; c.fillRect(U(3), Vv(-2.1), 6*S, 2.6*S);
        c.fillStyle = "#14201d"; c.font = "bold "+Math.round(S*1.6)+"px Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("01234.5", U(0), Vv(-3.4));
        c.fillStyle = "#9aa0a6"; c.font = "bold "+Math.round(S*.7)+"px Arial"; c.fillText("h", U(-3.6), Vv(-3.9));
      }, {pxPorCm: 40, fallback: 0x14171a, transparent: false});
      rot(face, 0, 90, 0); face.position.set(.68, 2, 0); o.add(face);
      /* aros cromados e vidros dos mostradores */
      o.add(annX(5.8, 5.3, .7, M.color(0xb9c0c4,.8,.3), .65, 3, 0)); o.add(cylX(5.4, .15, M.glass(), 1.2, 3, 0));
      [1,-1].forEach(sd=>{ o.add(annX(3.4, 3.0, .7, M.color(0xb9c0c4,.8,.3), .65, 4, sd*9.5)); o.add(cylX(3.05, .15, M.glass(), 1.2, 4, sd*9.5)); });
      const LED = [0x2ecc71,0x2ecc71,0x3498db,0xe2701b,0xe74c3c,0xe74c3c,0xe74c3c,0xe2701b,0xe74c3c,0xe74c3c];
      LED.forEach((col,i)=>o.add(sphere(.35, M.color(col,.1,.3), .8, i<5 ? 9.2 : -6.6, (i%5)*3-6)));
      P("3", tilt(o), [0,0,0], [0,0,0]); }
    /* 1: quatro parafusos por trás */
    [[11.5,14],[11.5,-14],[-17,15],[-17,-15]].forEach(([y,z])=>P("1", tilt(bolt(V(1,0,0), .3, 2, M.zinc(), .55)), at(-8.3, y, z), at(-12, 0, 0)));
    /* 2: interruptor rotativo com fio e conector */
    { const o = new THREE.Group(), pl = M.color(0x1a1c1e,.1,.6);
      o.add(cylX(1.5, 1.6, pl, .8)); o.add(cylX(1.1, 2.4, pl, -1.2)); o.add(box(1.2, .6, 2.6, M.color(0x2e3236,.1,.5), 1.9, 0, 0));
      o.add(tube([[-2.4,0,0],[-4,.8,-1],[-6,-1.5,-2],[-7,-3,0],[-6.2,-4,2],[-8,-3.5,3]], .15, M.wire(0x222222), 50));
      o.add(box(1.8, 1.0, 1.4, M.color(0x333333,0,.7), -9, -3.5, 3));
      P("2", tilt(o), at(.3, -6.5, -12.5), at(9, 0, -6)); }
  }});
