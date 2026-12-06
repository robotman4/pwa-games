// Splashy Copter's helicopter: red rounded toy body, cream belly, glass canopy with a
// chibi pilot, curved black skids, striped rotor, tail rotor, shield emblem, water nozzle.
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeChibi } from '../../shared/toys.js';

export function makeCopter(THREE) {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, ...o });
  const red = M(0xd9342b), cream = M(0xfff3d6), black = M(0x2a2a30), yellow = M(0xffc83d);

  const copter = new THREE.Group();
  const rollG = new THREE.Group(); copter.add(rollG);   // inner group for barrel rolls (tap)

  // body: soft rounded red box, nose toward +Z
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.5, 2.5, 4, .6), red);
  body.castShadow = true; rollG.add(body);
  // cream belly stripe
  const belly = new THREE.Mesh(new RoundedBoxGeometry(1.95, .55, 2.3, 3, .25), cream);
  belly.position.y = -.52; rollG.add(belly);

  // glass canopy bubble with a cute pilot sitting inside
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(.82, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: .35, roughness: .1, metalness: .1 }));
  canopy.scale.set(1, .92, 1.05); canopy.position.set(0, .32, .92); rollG.add(canopy);
  const pilot = makeChibi({ shirt: 0xd9342b, hat: 0xffc83d });
  pilot.object.traverse(o => { o.castShadow = false; });   // shadows would double the draw calls
  pilot.object.scale.setScalar(.45);
  pilot.object.position.set(0, -.42, .9);
  pilot.object.rotation.x = -.12;
  rollG.add(pilot.object);

  // curved black skids (tube along a gentle curve, tips turned up) + struts
  for (const sx of [-.72, .72]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, -.95, 1.15), new THREE.Vector3(sx, -1.22, .7),
      new THREE.Vector3(sx, -1.26, 0), new THREE.Vector3(sx, -1.22, -.7),
      new THREE.Vector3(sx, -.98, -1.05),
    ]);
    const skid = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, .07, 6), black);
    rollG.add(skid);
    for (const sz of [-.55, .55]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .55, 6), black);
      strut.position.set(sx, -.98, sz); rollG.add(strut);
    }
  }

  // tail boom + fin
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.13, .3, 1.9, 10), red);
  tail.rotation.x = Math.PI / 2; tail.position.set(0, .25, -1.95); tail.castShadow = true; rollG.add(tail);
  const fin = new THREE.Mesh(new RoundedBoxGeometry(.14, .95, .65, 2, .06), yellow);
  fin.position.set(0, .62, -2.7); rollG.add(fin);

  // small round tail rotor (spins around X)
  const tailRotor = new THREE.Group(); tailRotor.position.set(.16, .55, -2.7); rollG.add(tailRotor);
  const trHub = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), yellow); tailRotor.add(trHub);
  const trBlade = new THREE.Mesh(new THREE.BoxGeometry(.05, .95, .14), M(0xffffff)); tailRotor.add(trBlade);
  const trBlade2 = new THREE.Mesh(new THREE.BoxGeometry(.05, .14, .95), M(0xd9342b)); tailRotor.add(trBlade2);

  // main rotor: two red-and-white striped blades (vertex-colored) + hub
  const bladeGeo = new THREE.BoxGeometry(2.15, .07, .42, 6, 1, 1);
  {
    const pos = bladeGeo.attributes.position, cols = [];
    const cA = new THREE.Color(0xd9342b), cB = new THREE.Color(0xfff6e8);
    for (let i = 0; i < pos.count; i++) {
      const c = Math.floor((pos.getX(i) + 1.075) / .5375) % 2 ? cA : cB;
      cols.push(c.r, c.g, c.b);
    }
    bladeGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  }
  // semi-transparent while spinning fast, so the little pilot stays visible from above
  const bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, transparent: true, opacity: .5, depthWrite: false });
  const rotorG = new THREE.Group(); rotorG.position.y = 1.05; rollG.add(rotorG);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.11, .13, .5, 8), M(0x888890));
  mast.position.y = .82; rollG.add(mast);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), yellow); rotorG.add(hub);
  const blade1 = new THREE.Mesh(bladeGeo, bladeMat); rotorG.add(blade1);
  const blade2 = new THREE.Mesh(bladeGeo, bladeMat); blade2.rotation.y = Math.PI / 2; rotorG.add(blade2);

  // fire-shield emblem (yellow shield with a red dot) on both sides
  const shield = new THREE.Shape();
  shield.moveTo(0, .34); shield.lineTo(.26, .22); shield.lineTo(.26, -.05);
  shield.quadraticCurveTo(.26, -.26, 0, -.36);
  shield.quadraticCurveTo(-.26, -.26, -.26, -.05);
  shield.lineTo(-.26, .22); shield.closePath();
  const shieldGeo = new THREE.ShapeGeometry(shield, 6);
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: .35, side: THREE.DoubleSide });
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xd9342b, roughness: .35 });
  const dotGeo = new THREE.SphereGeometry(.11, 10, 8);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(shieldGeo, shieldMat);
    sh.position.set(s * .96, .05, .15); sh.rotation.y = s * Math.PI / 2; rollG.add(sh);
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.scale.set(.35, 1, 1); dot.position.set(s * .99, .02, .15); rollG.add(dot);
  }

  // water nozzle under the nose
  const nozzle = new THREE.Group(); nozzle.position.set(0, -.78, 1.05); rollG.add(nozzle);
  const nzBody = new THREE.Mesh(new THREE.CylinderGeometry(.1, .16, .42, 8), M(0x556));
  nozzle.add(nzBody);
  const nzTip = new THREE.Mesh(new THREE.CylinderGeometry(.16, .19, .12, 8), yellow);
  nzTip.position.y = -.24; nozzle.add(nzTip);

  return { copter, rollG, rotorG, tailRotor, pilot, nozzle };
}