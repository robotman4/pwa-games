// Loads a .glb model: GLTFLoader + meshopt decoder, cached per url.
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

const cache = new Map();

export function loadModel(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.load(url, (gltf) => {
        const scene = gltf.scene;
        scene.traverse(o => {
          if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
        });
        resolve(scene);
      }, undefined, reject);
    }));
  }
  return cache.get(url);
}