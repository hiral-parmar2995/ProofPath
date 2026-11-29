import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const N = 150;

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// `progress` is a ref holding 0..1 (page scroll). Nodes light up as it grows.
export default function HeroScene({ progress }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    cam.position.z = 9;
    const group = new THREE.Group();
    scene.add(group);

    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const P = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      P.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(3.1));
    }
    const rank = P.map(() => rnd());
    const claimed = P.map(() => rnd() < 0.3);
    const E = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (P[i].distanceTo(P[j]) < 1.05) E.push([i, j]);

    const DIM = new THREE.Color(0x4a5399), EDGE = new THREE.Color(0x2f3770);
    const CLAIM = new THREE.Color(0xffb347), PROOF = new THREE.Color(0x3de0c1);

    const pGeo = new THREE.BufferGeometry().setFromPoints(P);
    const pCol = new Float32Array(N * 3);
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 0.26, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
    }));
    group.add(points);

    const lPts = [];
    E.forEach(([a, b]) => lPts.push(P[a], P[b]));
    const lGeo = new THREE.BufferGeometry().setFromPoints(lPts);
    const lCol = new Float32Array(E.length * 6);
    lGeo.setAttribute('color', new THREE.BufferAttribute(lCol, 3));
    group.add(new THREE.LineSegments(lGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 })));

    const paint = (p) => {
      const lit = rank.map((r) => r < p);
      lit.forEach((on, i) => {
        const c = on ? PROOF : claimed[i] ? CLAIM : DIM;
        pCol.set([c.r, c.g, c.b], i * 3);
      });
      E.forEach(([a, b], k) => {
        const both = lit[a] && lit[b];
        const ca = both ? PROOF : lit[a] ? PROOF : EDGE, cb = both ? PROOF : lit[b] ? PROOF : EDGE;
        const dim = both ? 1 : 0.55;
        lCol.set([ca.r * dim, ca.g * dim, ca.b * dim, cb.r * dim, cb.g * dim, cb.b * dim], k * 6);
      });
      pGeo.attributes.color.needsUpdate = true;
      lGeo.attributes.color.needsUpdate = true;
    };

    const size = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 300, wide = w / h > 1.1;
      renderer.setSize(w, h);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      group.position.set(wide ? 2.6 : 0, wide ? 0 : 1.8, 0);
      group.scale.setScalar(wide ? 1 : 0.8);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    let mx = 0, my = 0;
    const move = (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
    window.addEventListener('pointermove', move);

    let cur = -1, spin = 0, raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const target = progress.current;
      const next = cur < 0 ? target : cur + (target - cur) * 0.07;
      if (cur < 0 || Math.abs(next - cur) > 0.0005) paint(next);
      cur = next;
      if (!reduced) spin += 0.0025;
      group.rotation.y = spin + cur * 3.5 + mx * 0.5;
      group.rotation.x += (my * 0.5 - group.rotation.x) * 0.05;
      renderer.render(scene, cam);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', move);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={ref} className="bg3d" aria-hidden="true" />;
}