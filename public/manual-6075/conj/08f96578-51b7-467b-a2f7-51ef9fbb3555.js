/* volante */
REG({ id:"08f96578-51b7-467b-a2f7-51ef9fbb3555", onde:"No topo da coluna de direção, à frente do assento; o volante fica inclinado com a parte de cima voltada para o operador (para trás).", cam:[1.3,1.0,.7],
  fonte:"O Manual de Serviço não traz remoção nem torque do volante; a resolução de problemas da direção (p. 410 e p. 412) só manda apertar a porca do volante quando há folga livre excessiva. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Volante", d:"Encaixe o volante (1) nas estrias do eixo da coluna, com os raios na posição de reta (um raio para a frente e dois para os lados de trás), e aperte a porca do volante.", refs:["1"]},
    {t:"Folga", d:"Folga livre excessiva no volante: porca do volante solta ou coluna gasta; aperte a porca ou repare a coluna (p. 410).", refs:["1"]},
    {t:"Tampa", d:"Encaixe a tampa do volante (2) com o emblema sobre o cubo, escondendo a porca.", refs:["2"]}],
  build(P){
    const TILT = -35, R = 20.5;
    const tilt = o => { const g = new THREE.Group(); g.add(o); g.rotation.z = TILT*Math.PI/180; return g; };
    const ax = V(-Math.sin(TILT*Math.PI/180), Math.cos(TILT*Math.PI/180), 0);
    { const o = new THREE.Group(), blk = M.color(0x1f2224,.05,.55), dk = M.color(0x2e3236,.2,.5);
      const rim = mesh(new THREE.TorusGeometry(R, 1.7, 16, 96), blk); rim.rotation.x = Math.PI/2; o.add(rim);
      /* emendas da empunhadura */
      [30,150,270].forEach(a=>{ const t = mesh(new THREE.TorusGeometry(R, 1.6, 14, 10, .06), dk); t.rotation.x = Math.PI/2; t.rotation.z = a*Math.PI/180; o.add(t); });
      /* ondulações para os dedos na face interna do aro */
      for(let k=0;k<36;k++){ const a = k/36*Math.PI*2; if([0,120,240].some(b=>Math.abs(((a*180/Math.PI-b+540)%360)-180)<14)) continue; o.add(place(sphere(.75, blk), Math.cos(a)*(R-.8), -1.1, Math.sin(a)*(R-.8))); }
      /* raios: um para a frente (-X) e dois para trás */
      [180, 60, -60].forEach(a=>{ const r = a*Math.PI/180, c = Math.cos(r), s = Math.sin(r);
        o.add(tube([[c*3.5,-3.2,-s*3.5],[c*9,-2.4,-s*9],[c*15,-.8,-s*15],[c*(R-.6),0,-s*(R-.6)]], 1.1, blk, 30));
        const sp = box(R-6, .5, 3.6, dk, 0, 0, 0); sp.position.set(c*(R/2+1), -2.0, -s*(R/2+1)); sp.rotation.y = r; o.add(sp); });
      /* cubo sextavado com furo das estrias */
      o.add(place(hexY(4.6, 3.2, blk), 0, -3.4, 0));
      o.add(cylY(2.4, 3.3, M.color(0x111111,0,.8), 0, -3.3, 0));
      o.add(cylY(1.2, 3.4, M.steel(), 0, -3.3, 0));
      P("1", tilt(o), [0,0,0], [0,0,0]); }
    { const o = new THREE.Group(), blk = M.color(0x1f2224,.05,.5), chr = M.color(0xc8ccd0,.9,.25);
      /* tampa abaulada preta com o emblema Mahindra (oval cromado com o "M" de dois picos) */
      o.add(lathe([[0.01,-1.7],[4.6,-1.7],[4.7,-1.2],[4.4,-.7],[3.4,-.25],[0.01,-.1]], blk, 40));
      o.add(place(torus(4.5,.18, M.color(0x2e3236,.2,.5), "y"), 0, -1.3, 0));
      const logo = decal(5.6, 4.2, (c,w,h)=>{ c.clearRect(0,0,w,h);
        c.fillStyle = "#c9ccd0"; c.beginPath(); c.ellipse(w/2,h/2,w/2-2,h/2-2,0,0,Math.PI*2); c.fill();
        c.fillStyle = "#141618"; c.beginPath(); c.ellipse(w/2,h/2,w/2-w*.07,h/2-h*.09,0,0,Math.PI*2); c.fill();
        c.fillStyle = "#d6d9dc"; c.beginPath();
        const X = v=>w*v, Y = v=>h*v;
        c.moveTo(X(.2),Y(.72)); c.lineTo(X(.36),Y(.3)); c.lineTo(X(.5),Y(.56)); c.lineTo(X(.64),Y(.3)); c.lineTo(X(.8),Y(.72));
        c.lineTo(X(.7),Y(.72)); c.lineTo(X(.64),Y(.52)); c.lineTo(X(.5),Y(.76)); c.lineTo(X(.36),Y(.52)); c.lineTo(X(.3),Y(.72)); c.closePath(); c.fill(); },
        {pxPorCm: 40, fallback: 0x8c9196, metal: .6, rough: .3});
      rot(logo, -90, 0, 0); const lg = wrap(logo); lg.rotation.y = Math.PI/2; lg.position.y = -.05; o.add(lg);
      P("2", tilt(o), [0,0,0], [ax.x*10, ax.y*10, 0]); }
  }});