/* suporte de controle: torre de chapa que segura eixo de pedais e comandos */
REG({ id:"db6ee0d6-59cd-482f-a776-8f57c8d29f9b",
  onde:"Na plataforma do operador, à frente, embaixo do painel: torre de chapa parafusada sobre a carcaça, com o eixo transversal dos pedais em cima (posição provável, pelo desenho).",
  cam:[-1.1,.6,1.2],
  fonte:"O Manual de Serviço não traz este conjunto. Passos pela ordem do desenho do catálogo.",
  steps:[
    {t:"Posicionar o suporte", d:"Assente o suporte principal (1) com a base plana sobre os furos da carcaça; o eixo transversal fica em cima.", refs:["1"]},
    {t:"Parafusos traseiros", d:"Dois parafusos flangeados M12x1,75x50 classe 10.9 (2) nas sapatas de trás.", refs:["2"]},
    {t:"Parafusos dianteiros", d:"Dois parafusos (2) nas sapatas da frente. Aperte em cruz.", refs:["2"]}],
  build(P){
    const FEET = [[-10,-17.5],[-10,17.5],[10,-17.5],[10,17.5]], Y0 = -30;
    { const o = new THREE.Group(), m = M.paint(), st = M.steel(), dk = M.dark();
      /* base com recorte central */
      const b = rrect(26, 40, 2, 0, 0); b.holes.push(rrect(10, 14, 2, 0, 0)); FEET.forEach(([x,z])=>b.holes.push(circle(x,-z,.68)));
      const base = mesh(extY(b, 1), m); base.position.y = Y0; o.add(base);
      /* laterais: quadro com janela e abas dobradas */
      const fr = poly([[-11,0],[11,0],[11,52],[8,60],[-6,60],[-11,54]]);
      fr.holes.push(poly([[-7,6],[7,6],[7,48],[5,53],[-4,53],[-7,49]]));
      [-14,1].forEach((dz,i)=>{ const z = i? 14 : -15; const s = mesh(extZ(fr, 1), m); s.position.set(0, Y0+1, z); o.add(s);
        o.add(box(.8, 52, 2.4, m, 10.6, Y0+27, i? 13.2 : -13.2)); o.add(box(.8, 52, 2.4, m, -10.6, Y0+28, i? 13.2 : -13.2));
        for(let k=0;k<7;k++) o.add(cylZ(.55, 1.1, dk, -9, Y0+10+k*5, i? 14.5 : -14.5)); });
      /* braços internos curvos */
      const arm = poly([[-5,0],[5,0],[4,10],[6,22],[4,40],[5,50],[1,58],[-4,58],[-6,48],[-4,30],[-6,12]]);
      arm.holes.push(circle(-1, 54, 1.7)); [16,24,32].forEach(y=>arm.holes.push(circle(0,y,.9)));
      [-6,5].forEach(z=>{ const a = mesh(extZ(arm, 1, .15), m); a.position.set(-1, Y0+1, z); o.add(a);
        o.add(box(10, 6, .8, m, -1, Y0+4, z+.5)); });
      /* sapatas dos cantos */
      FEET.forEach(([x,z])=>{ const g = poly([[0,0],[4,0],[0,6]]); const gm = mesh(extZ(g, .6), m);
        gm.position.set(x+(x>0?-1.5:1.5), Y0+1, z+(z>0?-2.5:1.9)); if(x>0) gm.rotation.y = Math.PI; o.add(gm);
        o.add(annY(1.6, .68, .4, m, x, Y0+1, z)); });
      /* eixo transversal em cima e tubo quadrado */
      o.add(cylZ(1.6, 46, st, -2, Y0+55, 4)); o.add(cylZ(2.4, 4, st, -2, Y0+55, 10)); o.add(cylZ(2.2, 1, dk, -2, Y0+55, 27.5));
      o.add(cylZ(1.9, 2, st, -2, Y0+55, -19)); o.add(cylZ(.6, 1.5, dk, -2, Y0+55, -20.5));
      o.add(box(2.6, 2.6, 34, m, -9.5, Y0+44, 0));
      [-12,12].forEach(z=>{ const e = new THREE.Group(); e.add(box(3, .5, 2, m, 0, 0, 0)); e.add(cylZ(.9, .5, m, -1.5, -.5, 0)); e.position.set(-11.5, Y0+42, z); o.add(e); });
      o.add(box(1.4, 1.4, 12, st, 4, Y0+52, -6)); o.add(box(4, 4, .4, m, 4, Y0+53, -12.5));
      /* suportes com rasgos na frente */
      [[-11.4,Y0+28,4],[ -11.4,Y0+38,-8]].forEach(([x,y,z])=>{ const s = rrect(6, 10, .5); s.holes.push(rrect(4, 1.2, .5, 0, 2)); s.holes.push(rrect(4, 1.2, .5, 0, -2));
        const sm = mesh(extX(s, .4), m); sm.position.set(x, y, z); o.add(sm); o.add(box(4, 10, .4, m, x+2, y, z+3)); });
      /* reforço diagonal */
      const d = box(1, 18, 5, m, 0, Y0+28, 0); d.rotation.x = .5; o.add(d);
      /* furos de fixação marcados por porcas soldadas */
      [[-6,Y0+50,14.9],[6,Y0+50,14.9],[4,Y0+12,14.9]].forEach(([x,y,z])=>{ const n = hexZ(.9, .6, dk); n.position.set(x,y,z); o.add(n); });
      P("1", o, [0,0,0], [0,0,0]); }
    FEET.forEach(([x,z])=>P("2", bolt(V(0,-1,0), .6, 5, M.zinc(), 1.0), [x,Y0+1.4,z], [0,x>0?22:-14,0]));
  }});
