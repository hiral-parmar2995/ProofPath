import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const COLORS = { met: 0x3de0c1, gap: 0xff6f91, not_assessed: 0x8d95c4 };
const DEMO = [
  ['SQL', 'gap', 2], ['Python', 'met', 2], ['Statistics', 'not_assessed', 0], ['Excel', 'not_assessed', 0],
  ['Data Viz', 'not_assessed', 0], ['Git', 'met', 1], ['Pandas', 'gap', 1],
].map(([name, status, currentLevel], i) => ({ skillId: String(i), name, status, currentLevel }));

function label(text, hex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = '600 26px "DM Sans", sans-serif';
  x.fillStyle = '#' + hex.toString(16).padStart(6, '0');
  x.textAlign = 'center';
  x.fillText(text.slice(0, 18), 128, 40);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.scale.set(1.6, 0.4, 1);
  return s;
}

export default function Scene3D({ skills }) {
  const ref = useRef(null);
  const list = skills && skills.length ? skills : DEMO;
  const key = list.map((s) => `${s.skillId}:${s.status}:${s.currentLevel}`).join('|');

  useEffect(() => {
    const el = ref.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    cam.position.z = 9;
    const group = new THREE.Group();
    scene.add(group);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.1, 1),
      new THREE.MeshBasicMaterial({ color: 0x7c8cff, wireframe: true, transparent: true, opacity: 0.55 })
    );
    group.add(core);

    const n = list.length;
    const pts = [];
    list.forEach((s, i) => {
      const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const p = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(3.2);
      const color = COLORS[s.status] || COLORS.not_assessed;
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(0.16 + 0.1 * (s.currentLevel ?? 0), 24, 24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: s.status === 'not_assessed' ? 0.55 : 1 })
      );
      node.position.copy(p);
      group.add(node);
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.45, 40),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      );
      halo.position.copy(p);
      halo.userData.halo = true;
      group.add(halo);
      const lab = label(s.name, color);
      lab.position.copy(p).multiplyScalar(1.0).add(new THREE.Vector3(0, -0.55, 0));
      group.add(lab);
      pts.push(new THREE.Vector3(0, 0, 0), p);
    });
    group.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x5b66b8, transparent: true, opacity: 0.35 })
    ));

    const size = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 300;
      renderer.setSize(w, h);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    let tx = 0, ty = 0;
    const move = (e) => {
      const b = el.getBoundingClientRect();
      ty = ((e.clientX - b.left) / b.width - 0.5) * 1.2;
      tx = ((e.clientY - b.top) / b.height - 0.5) * 0.6;
    };
    el.addEventListener('pointermove', move);

    let raf, t = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!reduced) {
        t += 0.016;
        group.rotation.y += 0.0035;
        core.scale.setScalar(1 + 0.05 * Math.sin(t * 1.6));
        group.children.forEach((c) => c.userData.halo && c.lookAt(cam.position));
      }
      group.rotation.x += (tx - group.rotation.x) * 0.05;
      group.position.x += (ty * 0.4 - group.position.x) * 0.05;
      renderer.render(scene, cam);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointermove', move);
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
      });
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [key]);

  return <div ref={ref} className="scene3d" role="img" aria-label="3D map of your skills. Green nodes meet the target, pink nodes have a gap, grey nodes are not assessed yet." />;
}