import { MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';
import { FloatingElement, Tilt3DCard } from '@/components/motion/MotionPrimitives';

export function Hero3DScene() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 460;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.0, 8.4);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const violetRim = new THREE.PointLight(0x7047eb, 2.2, 18);
    violetRim.position.set(-4, 3, 3);
    scene.add(violetRim);

    const cyanRim = new THREE.PointLight(0x39c6e8, 2.0, 18);
    cyanRim.position.set(4, -1, 4);
    scene.add(cyanRim);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Secondary 3D Graduation Cap (Top-left accent)
    const capGroup = new THREE.Group();
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x171a3a,
      roughness: 0.35,
      metalness: 0.15,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc857,
      roughness: 0.25,
      metalness: 0.65,
    });

    const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.4), capMat);
    board.rotation.y = Math.PI / 4;
    board.position.y = 0.24;
    capGroup.add(board);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.38, 20), capMat);
    crown.position.y = 0.02;
    capGroup.add(crown);

    const button = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), goldMat);
    button.position.y = 0.3;
    capGroup.add(button);

    capGroup.position.set(-2.35, 1.75, 0.2);
    capGroup.rotation.set(0.2, -0.35, 0.08);
    worldGroup.add(capGroup);

    // Secondary 3D Rotating Globe (Bottom-right accent)
    const globeGroup = new THREE.Group();
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0x465bee,
      roughness: 0.25,
      metalness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.65, 24, 24), globeMat);
    globeGroup.add(globe);

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x39c6e8,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const wire = new THREE.Mesh(new THREE.SphereGeometry(0.67, 14, 14), wireMat);
    globeGroup.add(wire);

    globeGroup.position.set(2.45, -1.35, 0.2);
    worldGroup.add(globeGroup);

    // Subtle Glowing Particles
    const particleCount = 60;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x39c6e8,
      size: 0.055,
      transparent: true,
      opacity: 0.6,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let targetX = 0;
    let targetY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (shouldReduceMotion || e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.35;
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.25;
    };
    container.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    const startTime = performance.now();
    const animate = () => {
      const t = (performance.now() - startTime) * 0.001;
      if (!shouldReduceMotion) {
        capGroup.position.y = 1.75 + Math.sin(t * 1.4) * 0.1;
        capGroup.rotation.y = -0.35 + Math.sin(t * 0.7) * 0.14;
        globeGroup.rotation.y = t * 0.35;
        particles.rotation.y = t * 0.04;
        worldGroup.rotation.y += (targetX - worldGroup.rotation.y) * 0.06;
        worldGroup.rotation.x += (targetY - worldGroup.rotation.x) * 0.06;
      }
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [shouldReduceMotion]);

  return (
    <div className="relative mx-auto flex min-h-[400px] w-full max-w-[600px] items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-[#171a3a] via-[#261f5c] to-[#39278a] p-5 shadow-[var(--shadow-3d-float)] sm:min-h-[460px] sm:p-7">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute -top-12 -left-12 h-56 w-56 rounded-full bg-[var(--color-violet)]/35 blur-3xl" />
      <div className="pointer-events-none absolute -right-12 -bottom-12 h-56 w-56 rounded-full bg-[var(--color-cyan)]/30 blur-3xl" />

      {/* Three.js WebGL Background Accent Layer */}
      <div
        ref={mountRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />

      {/* Primary Visual Highlight: SNIST Campus Architectural Frame */}
      <Tilt3DCard maxTilt={5} className="relative z-10 w-full max-w-[460px]">
        <div className="overflow-hidden rounded-2xl border border-white/25 bg-white/10 p-2 shadow-2xl backdrop-blur-md">
          <div className="relative overflow-hidden rounded-xl">
            <img
              src="/snist-campus.jpg"
              alt="Sreenidhi Institute of Science and Technology (SNIST), Hyderabad, Telangana"
              className="h-[240px] w-full object-cover sm:h-[280px]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171a3a]/80 via-transparent to-transparent" />

            {/* Subtle Highlight Badge */}
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[var(--color-midnight-navy)] shadow-sm backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[var(--color-violet)]" />
              Featured Institution
            </span>
          </div>

          {/* Prominent Identification Card */}
          <div className="mt-2 rounded-xl bg-white/95 px-4 py-3 text-[var(--color-midnight-navy)] shadow-sm">
            <p className="text-sm font-bold leading-snug sm:text-base">
              Sreenidhi Institute of Science and Technology
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-coral)]" />
              <span>Hyderabad, Telangana</span>
            </p>
          </div>
        </div>
      </Tilt3DCard>

      {/* Secondary Floating AI Guide Bubble */}
      <FloatingElement
        amplitude={6}
        duration={5}
        delay={0.4}
        className="glass-panel absolute right-4 bottom-4 z-20 hidden rounded-2xl px-3.5 py-2 sm:flex sm:items-center sm:gap-2"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[var(--color-violet)] to-[var(--color-cyan)] text-white">
          <MessageCircle className="h-3.5 w-3.5" />
        </span>
        <span className="text-xs font-semibold text-[var(--color-midnight-navy)]">
          AI Admission Guide
        </span>
      </FloatingElement>
    </div>
  );
}
