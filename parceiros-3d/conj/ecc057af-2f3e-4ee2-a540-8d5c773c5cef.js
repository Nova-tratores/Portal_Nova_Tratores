/* capuz: adesivos e placa de número de série (sem desenho no catálogo) */
REG({ id:"ecc057af-2f3e-4ee2-a540-8d5c773c5cef",
  onde:"Adesivos de aviso e instrução espalhados pela lataria e pelo posto do operador, e a placa de número de série rebitada na lataria. O catálogo não traz desenho deste conjunto, então a posição de cada item não é informada; o modelo mostra só a placa e os rebites, com a placa vista de frente (de lado no trator, face para +Z).",
  cam:[-.4,.3,1.4],
  fonte:"O Manual de Serviço não traz este conjunto e o catálogo não tem desenho dele. Passos pela lista de peças do catálogo.",
  semModelo:{
    "1":"Adesivo (TDP 3 velocidades): etiqueta plana, sem forma 3D.",
    "2":"Adesivo final: etiqueta plana, sem forma 3D.",
    "3":"Adesivo de instruções do super redutor (creeper): etiqueta plana, sem forma 3D.",
    "6":"Adesivo do protetor de chuva (raincap): etiqueta plana, sem forma 3D.",
    "7":"Tabela de velocidades: etiqueta plana de instrução, sem forma 3D.",
    "8":"Conjunto de adesivos de aviso (Brasil): etiquetas planas, sem forma 3D.",
    "9":"Instruções do conjunto de adesivos (Brasil): folha de instrução, sem forma 3D.",
    "10":"Adesivo pictórico do éter (Brasil): etiqueta plana, sem forma 3D.",
    "11":"Adesivo de proibido usar éter (Brasil): etiqueta plana, sem forma 3D."},
  steps:[
    {t:"Limpar o local", d:"Limpe e desengraxe a superfície antes de colar os adesivos (1, 2, 3, 6, 7, 8, 10, 11), seguindo as instruções do conjunto (9).", refs:["1","2","3","6","7","8","9","10","11"]},
    {t:"Placa de série", d:"Posicione a placa de número de série (5) nos furos da lataria.", refs:["5"]},
    {t:"Rebitar", d:"Quatro rebites pop (4), um em cada canto da placa.", refs:["4"]}],
  build(P){
    const alu = M.alu(), dk = M.dark();
    { const o = new THREE.Group();
      const s = rrect(10, 6, .6); [[-4.3,2.3],[4.3,2.3],[-4.3,-2.3],[4.3,-2.3]].forEach(([x,y])=>s.holes.push(circle(x,y,.25)));
      o.add(mesh(extZ(s, .08), alu));
      /* face gravada: moldura, marca, modelo e campos de série (desenho em canvas; no teste vira chapa lisa) */
      const face = decal(8.2, 5, (ctx, W, H) => { const s = W/8.2;
        ctx.strokeStyle = "#2f3438"; ctx.lineWidth = .12*s; ctx.strokeRect(.1*s, .1*s, W-.2*s, H-.2*s);
        ctx.fillStyle = "#2f3438"; ctx.fillRect(.1*s, .1*s, W-.2*s, 1.1*s);
        ctx.textBaseline = "middle"; ctx.textAlign = "center"; ctx.fillStyle = "#d9dde0"; ctx.font = `bold ${.75*s}px Arial`; ctx.fillText("MAHINDRA", W/2, .68*s);
        ctx.textAlign = "left"; ctx.fillStyle = "#2f3438"; ctx.font = `bold ${.5*s}px Arial`;
        [["MODELO", "6075 4WD"], ["Nº SÉRIE", "_ _ _ _ _ _ _ _"], ["MOTOR", "_ _ _ _ _ _ _"], ["ANO", "_ _ _ _"]].forEach(([k, v], i) => {
          const y = (1.75 + i*.82)*s; ctx.fillText(k, .4*s, y); ctx.font = `${.5*s}px Arial`; ctx.fillText(v, 3.3*s, y); ctx.font = `bold ${.5*s}px Arial`; }); },
        {fallback:0x9aa1a6, pxPorCm:60, metal:.4, rough:.45});
      face.position.z = .1; o.add(face);
      P("5", o, [0,0,0], [0,0,0]); }
    [[-4.3,2.3],[4.3,2.3],[-4.3,-2.3],[4.3,-2.3]].forEach(([x,y])=>{
      const r = new THREE.Group(); const l = lathe([[0,0],[.45,0],[.5,.06],[.42,.16],[0,.18]], alu, 20); l.rotation.x = Math.PI/2; l.position.z = .26; r.add(l);
      r.add(cylZ(.22, 1, alu, 0, 0, -.42)); r.add(cylZ(.08, .5, M.steel(), 0, 0, .3));
      P("4", r, [x,y,-.1], [x*.3,y*.6,5]); });
  }});
