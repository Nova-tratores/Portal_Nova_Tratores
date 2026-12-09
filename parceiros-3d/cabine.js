/* Cabine do 6075 (versão cabinada) — não está no catálogo de peças: é um volume aproximado para o cliente
   ver o trator como o dele. Medidas em cm, mesmas coordenadas do trator montado (x = da frente para trás,
   y = altura, z = lado; chão em y=0). Encaixe medido no 3D do P2:
   painel x 98-121 / y até 181 · volante x 107-139 · banco x 172-229 / y até 211 · para-lamas z ±34..97, topo y 159
   · capô (traseira do capuz) x até 124, y até 177. Sai no lugar do arco de proteção (ROPS) e do toldo (ACESSÓRIOS).
   O vidro usa userData.op0, que é a opacidade "normal" que a página devolve depois do modo fantasma das aulas. */
window.CABINE_6075 = function(){
  const T = THREE, g = new T.Group(); g.name = 'cabine';
  const lin = c => new T.Color(c).convertSRGBToLinear();
  const preto = new T.MeshStandardMaterial({color: lin(0x18191b), metalness: .35, roughness: .55});
  /* mesmo vermelho do capô (cor já em espaço linear, medida no material do capô: 540201, metal .15, rugosidade .42) */
  const teto = new T.MeshStandardMaterial({color: new T.Color(0x540201), metalness: .15, roughness: .42});
  const tetoBaixo = new T.MeshStandardMaterial({color: lin(0x2a2c2f), metalness: .2, roughness: .7});
  const vidro = new T.MeshStandardMaterial({color: lin(0x23414c), metalness: .2, roughness: .06, transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.4});
  vidro.userData.op0 = .3;
  const lente = new T.MeshStandardMaterial({color: lin(0xf4f1e6), emissive: lin(0xfff3c4), emissiveIntensity: .35, roughness: .2});

  const W = 76;                 /* meia largura da cabine (vidros laterais em z = ±W) */
  const XF = 97, XT = 263;      /* frente (base do para-brisa) e traseira */
  const YC = 262;               /* altura do teto (borda de baixo) */
  const YP = 104;               /* piso / base da porta */
  const YF = 160;               /* altura em que a lateral passa por cima do para-lamas */
  const XPL = 141;              /* onde começa o para-lamas */
  const XA = 104;               /* para-brisa inclina para trás: base em XF, topo em XA */

  /* barra entre dois pontos (coluna, moldura) */
  const barra = (a, b, e, mat) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A);
    const m = new T.Mesh(new T.BoxGeometry(e, d.length(), e), mat || preto); m.position.copy(A).add(B).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.add(m); return m; };
  /* vidro plano a partir de um contorno 2D (u,v) num plano dado pela origem e dois eixos */
  const placa = (pts, origem, eu, ev, mat) => { const s = new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v)));
    const geo = new T.ShapeGeometry(s); const M = new T.Matrix4().makeBasis(new T.Vector3(...eu), new T.Vector3(...ev), new T.Vector3().crossVectors(new T.Vector3(...eu), new T.Vector3(...ev)));
    M.setPosition(...origem); geo.applyMatrix4(M); const m = new T.Mesh(geo, mat || vidro); m.renderOrder = 2; g.add(m); return m; };

  /* laterais: contorno da porta + janela que passa por cima do para-lamas */
  [1, -1].forEach(s => { const z = s * W;
    placa([[XF, YP], [XPL, YP], [XPL, YF], [XT, YF], [XT, YC], [XA, YC], [XF, 178]], [0, 0, z], [1, 0, 0], [0, 1, 0]);
    /* molduras */
    barra([XF, YP, z], [XF, 178, z], 4.5); barra([XF, 178, z], [XA, YC, z], 4.5);          /* coluna A */
    barra([XT, 120, z], [XT, YC, z], 5);                                                  /* coluna B */
    barra([XPL, YP, z], [XPL, YC, z], 3.2);                                               /* fundo da porta */
    barra([XF, YP, z], [XPL, YP, z], 3.2); barra([XPL, YF, z], [XT, YF, z], 3.2);         /* bases */
    barra([XA, YC, z], [XT, YC, z], 3.2);                                                 /* topo */
    /* calha da porta (porta do lado esquerdo do operador, z>0 no modelo) */
    if(s > 0){ const p = new T.Mesh(new T.BoxGeometry(9, 2.2, 2.2), preto); p.position.set(XPL - 9, 170, z + 1.6); g.add(p); }
  });
  /* para-brisa */
  { const geo = new T.BufferGeometry(), P = [XF, 178, -W, XF, 178, W, XA, YC, W, XA, YC, -W];
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    const m = new T.Mesh(geo, vidro); m.renderOrder = 2; g.add(m); }
  barra([XF, 178, -W], [XF, 178, W], 3.5);                                                /* base do para-brisa */
  /* frente baixa ao lado do capô (entre o capuz e a coluna A) */
  [1, -1].forEach(s => { const m = new T.Mesh(new T.BoxGeometry(3, 178 - YP, W - 40), preto); m.position.set(XF, (178 + YP) / 2, s * (40 + (W - 40) / 2)); g.add(m); });
  /* vidro traseiro e parede baixa de trás */
  { const geo = new T.BufferGeometry(), P = [XT, YF, -W, XT, YF, W, XT, YC, W, XT, YC, -W];
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    const m = new T.Mesh(geo, vidro); m.renderOrder = 2; g.add(m); }
  { const m = new T.Mesh(new T.BoxGeometry(4, YF - 120, 2 * W), preto); m.position.set(XT, (YF + 120) / 2, 0); g.add(m); }
  barra([XT, YF, -W], [XT, YF, W], 3.2);

  /* teto: caixa de cantos arredondados (vermelho em cima, faixa escura embaixo) */
  const tetoForma = (x0, x1, z0, r) => { const s = new T.Shape();
    s.moveTo(x0 + r, z0); s.lineTo(x1 - r, z0); s.quadraticCurveTo(x1, z0, x1, z0 + r); s.lineTo(x1, -z0 - r); s.quadraticCurveTo(x1, -z0, x1 - r, -z0);
    s.lineTo(x0 + r, -z0); s.quadraticCurveTo(x0, -z0, x0, -z0 - r); s.lineTo(x0, z0 + r); s.quadraticCurveTo(x0, z0, x0 + r, z0); return s; };
  const laje = (x0, x1, meia, alt, y, mat, bevel) => { const geo = new T.ExtrudeGeometry(tetoForma(x0, x1, -meia, 14), {depth: alt, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: 3, curveSegments: 8});
    geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0); const m = new T.Mesh(geo, mat); g.add(m); return m; };
  laje(XF - 6, XT + 8, W + 8, 5, YC, tetoBaixo);
  laje(XF - 4, XT + 6, W + 6, 12, YC + 5, teto, 3);
  /* faróis de trabalho no teto (2 na frente, 2 atrás) */
  [[XF - 3, 1], [XF - 3, -1], [XT + 5, 1], [XT + 5, -1]].forEach(([x, s]) => {
    const c = new T.Mesh(new T.BoxGeometry(6, 7, 11), preto); c.position.set(x, YC + 9, s * (W - 4)); g.add(c);
    const l = new T.Mesh(new T.PlaneGeometry(9, 5.5), lente); l.position.set(x + (x < 150 ? -3.1 : 3.1), YC + 9, s * (W - 4)); l.rotation.y = x < 150 ? -Math.PI / 2 : Math.PI / 2; g.add(l); });
  /* limpador do para-brisa */
  barra([XF + 1.5, 182, 6], [XF + 4, 226, -10], 1.2);
  /* degrau de entrada (lado da porta) */
  { const m = new T.Mesh(new T.BoxGeometry(26, 2.5, 14), preto); m.position.set(XF + 20, 70, W + 4); g.add(m); }

  g.traverse(m => { if(m.isMesh){ m.castShadow = m.receiveShadow = false; } });
  return g;
};
/* conjuntos que saem quando a cabine entra */
window.CABINE_TIRA = ['73575844-75f0-4b80-af8c-a9bb9fa8e922' /* ROPS */, 'e237d4cd-a1a4-4eb4-87ba-ff4616295a8f' /* toldo (ACESSÓRIOS) */];
