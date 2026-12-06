import { startGame, THREE } from '../../shared/engine.js';

// Minimal example: roll the ball to the golden ring. Replace everything below.
const levels = [
  { par: 10, goal: [0, -10] },
  { par: 12, goal: [8, -14] },
];

startGame({
  id: 'bumble-garden', title: 'Template', icon: '⭐', action: null, levels,
  build(api, level) {
    const { scene } = api;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x7ccf5a }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.8, 24, 16), new THREE.MeshStandardMaterial({ color: 0xff5577 }));
    ball.position.y = .8; ball.castShadow = true; scene.add(ball);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, .25, 12, 32), new THREE.MeshStandardMaterial({ color: 0xffcc00 }));
    ring.position.set(level.goal[0], 1.2, level.goal[1]); scene.add(ring);
    return {
      update(dt, input) {
        ball.position.x += input.x * 8 * dt;
        ball.position.z -= input.y * 8 * dt;
        ring.rotation.y += dt * 2;
        api.follow(ball);
        if (ball.position.distanceTo(ring.position) < 1.6) { api.burst(ring.position); api.win(); }
      },
      autoplay() { // steer straight at the goal (input.y = forward = -Z)
        const dx = ring.position.x - ball.position.x, dz = ring.position.z - ball.position.z, l = Math.hypot(dx, dz) || 1;
        return { x: dx / l, y: -dz / l, action: false };
      },
    };
  },
});
