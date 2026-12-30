import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const TYPE_RADIUS = {
  organization: 0,
  branch: 8.5,
  department: 12.6,
  employee: 16.5,
  asset: 19.6,
  task: 22.8,
  ticket: 22.8,
  maintenance: 22.8,
};

function colorForNode(node, theme) {
  if (node.risk === 'high') return 0xd94b55;
  if (node.risk === 'medium') return 0xd69b42;
  if (theme === 'dark') {
    return (
      {
        organization: 0xb3263a,
        branch: 0xe06c7a,
        department: 0xd69b42,
        employee: 0x36966b,
        asset: 0x5c9eff,
        task: 0xa5a5aa,
        ticket: 0xf29ba1,
        maintenance: 0xd69b42,
      }[node.type] || 0x36966b
    );
  }
  return (
    {
      organization: 0x344832,
      branch: 0x526b46,
      department: 0x4d8060,
      employee: 0x7a9469,
      asset: 0xa77b52,
      task: 0x65715d,
      ticket: 0xb85c50,
      maintenance: 0xc18b45,
    }[node.type] || 0x526b46
  );
}

/**
 * Builds composite architectural 3D objects for each organizational entity type.
 */
function buildEntityGroup(node, theme, isSelected, isDim) {
  const group = new THREE.Group();
  const baseColor = colorForNode(node, theme);
  const isDark = theme === 'dark';
  const opacity = isDim ? 0.18 : 1;
  const glassColor = isDark ? 0x262930 : 0xdce5d5;
  const stoneColor = isDark ? 0x2b2d34 : 0xe9e7dc;

  const makeMat = (color, opts = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.35,
      metalness: opts.metalness ?? (isDark ? 0.45 : 0.15),
      transparent: isDim || Boolean(opts.transparent),
      opacity: isDim ? opacity : opts.opacity ?? 1,
      emissive: isSelected || opts.emissive ? (opts.emissiveColor ?? baseColor) : 0x000000,
      emissiveIntensity: isSelected ? 0.45 : opts.emissiveIntensity ?? 0,
    });

  const tagMesh = (mesh) => {
    mesh.userData = { nodeId: node.id, node };
    mesh.castShadow = !isDim;
    mesh.receiveShadow = true;
    return mesh;
  };

  if (node.type === 'organization') {
    // Architectural HQ Skyscraper Tower
    const podium = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.5, 8), makeMat(stoneColor, { roughness: 0.6 })));
    podium.position.y = 0.25;
    const core = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.6, 2.2), makeMat(glassColor, { roughness: 0.18, metalness: 0.55 })));
    core.position.y = 2.8;
    const wing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 1.4), makeMat(baseColor, { roughness: 0.3 })));
    wing.position.y = 1.7;
    const crown = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 12, 32), makeMat(baseColor, { emissive: true, emissiveIntensity: 0.6 })));
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 5.45;
    group.add(podium, core, wing, crown);
  } else if (node.type === 'branch') {
    // Architectural Branch Pavilion
    const plinth = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 2.4), makeMat(stoneColor)));
    plinth.position.y = 0.14;
    const body = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 1.5), makeMat(glassColor, { roughness: 0.2 })));
    body.position.y = 1.23;
    const roof = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.8), makeMat(baseColor)));
    roof.position.y = 2.28;
    group.add(plinth, body, roof);
  } else if (node.type === 'department') {
    // Department Zone Deck & Partition Block
    const deck = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.65, 0.22, 6), makeMat(stoneColor)));
    deck.position.y = 0.11;
    const block = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.0, 1.35), makeMat(baseColor, { roughness: 0.35 })));
    block.position.y = 0.72;
    const ring = tagMesh(new THREE.Mesh(new THREE.RingGeometry(1.3, 1.52, 6), makeMat(baseColor, { emissive: true, emissiveIntensity: 0.3 })));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.23;
    group.add(deck, block, ring);
  } else if (node.type === 'employee') {
    // Stylized Employee Beacon Avatar
    const pad = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.12, 18), makeMat(stoneColor)));
    pad.position.y = 0.06;
    const torso = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.95, 14), makeMat(baseColor)));
    torso.position.y = 0.6;
    const head = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), makeMat(baseColor)));
    head.position.y = 1.32;
    group.add(pad, torso, head);
  } else if (node.type === 'asset') {
    // Workstation / IT Asset Chassis + Glowing LED
    const stand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.55), makeMat(stoneColor)));
    stand.position.y = 0.06;
    const screen = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.68, 0.1), makeMat(baseColor, { metalness: 0.45 })));
    screen.position.y = 0.62;
    screen.rotation.x = -0.15;
    const led = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), makeMat(baseColor, { emissive: true, emissiveIntensity: 0.8 })));
    led.position.set(0, 1.12, 0);
    group.add(stand, screen, led);
  } else {
    // Maintenance / Ticket / Task Beacon
    const diamond = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), makeMat(baseColor, { emissive: node.risk === 'high', emissiveIntensity: 0.55 })));
    diamond.position.y = 0.85;
    group.add(diamond);
  }

  if (isSelected) {
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.78, 32),
      new THREE.MeshBasicMaterial({ color: baseColor, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    group.add(halo);
    group.scale.setScalar(1.18);
  }

  return group;
}

function computePositions(nodes) {
  const groups = {};
  for (const n of nodes) {
    groups[n.type] = groups[n.type] || [];
    groups[n.type].push(n);
  }
  const posMap = new Map();
  for (const [type, list] of Object.entries(groups)) {
    const baseRadius = TYPE_RADIUS[type] ?? 12;
    const count = list.length;
    list.forEach((node, idx) => {
      if (type === 'organization' && count === 1) {
        posMap.set(node.id, new THREE.Vector3(0, 0, 0));
        return;
      }
      const angle = (idx / Math.max(1, count)) * Math.PI * 2;
      const spread = count > 10 ? (idx % 2 === 0 ? 0 : 2.8) : 0;
      const r = type === 'organization' ? 4.8 : baseRadius + spread;
      posMap.set(node.id, new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r));
    });
  }
  return posMap;
}

function computeHighlightSets(selectedId, edges, maxHops = 2) {
  if (!selectedId) return null;
  const activeNodes = new Set([selectedId]);
  const activeEdges = new Set();
  let frontier = new Set([selectedId]);
  for (let hop = 0; hop < maxHops; hop += 1) {
    const next = new Set();
    for (const e of edges) {
      if (frontier.has(e.source)) {
        activeEdges.add(e.id);
        if (!activeNodes.has(e.target)) {
          activeNodes.add(e.target);
          next.add(e.target);
        }
      }
      if (frontier.has(e.target)) {
        activeEdges.add(e.id);
        if (!activeNodes.has(e.source)) {
          activeNodes.add(e.source);
          next.add(e.source);
        }
      }
    }
    frontier = next;
    if (!frontier.size) break;
  }
  return { activeNodes, activeEdges };
}

export default function SpatialGraphCanvas({
  nodes,
  edges,
  selectedId,
  onSelect,
  theme = 'botanical',
  hops = 2,
  onFallback,
}) {
  const containerRef = useRef(null);
  const [webglError, setWebglError] = useState(false);
  const [hoverInfo, setHoverInfo] = useState(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    } catch {
      setWebglError(true);
      onFallback?.();
      return undefined;
    }

    const isDark = theme === 'dark';
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(isDark ? 0x121316 : 0xf2efe4, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(isDark ? 0x121316 : 0xf2efe4, 42, 105);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 220);
    camera.position.set(22, 19, 28);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 8;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 1.4, 0);

    // Architectural studio lighting
    scene.add(new THREE.HemisphereLight(isDark ? 0xffe4e8 : 0xffffff, isDark ? 0x1a1a20 : 0xdce5d5, isDark ? 0.65 : 0.95));
    const keyLight = new THREE.DirectionalLight(isDark ? 0xfff0f2 : 0xfff8e7, 1.35);
    keyLight.position.set(22, 34, 18);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -30;
    keyLight.shadow.camera.right = 30;
    keyLight.shadow.camera.top = 30;
    keyLight.shadow.camera.bottom = -30;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(isDark ? 0xb3263a : 0x526b46, 0.65);
    rimLight.position.set(-22, 10, -22);
    scene.add(rimLight);

    // Grounded architectural campus disc + concentric rings
    const campus = new THREE.Mesh(
      new THREE.CylinderGeometry(26, 26.8, 0.4, 64),
      new THREE.MeshStandardMaterial({
        color: isDark ? 0x1b1c20 : 0xeae7db,
        roughness: 0.85,
        metalness: isDark ? 0.25 : 0.05,
      })
    );
    campus.position.y = -0.2;
    campus.receiveShadow = true;
    scene.add(campus);

    for (const r of [8.5, 12.6, 16.5, 19.6]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.04, r + 0.04, 72),
        new THREE.MeshBasicMaterial({
          color: isDark ? 0x3b2a2f : 0xc3d1b7,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      scene.add(ring);
    }

    const grid = new THREE.GridHelper(50, 26, isDark ? 0x342429 : 0xcdd4c2, isDark ? 0x222328 : 0xe0e4d8);
    grid.position.y = 0.01;
    scene.add(grid);

    const pickables = [];
    const floatingItems = [];

    if (nodes.length === 0) {
      // Honest architectural wireframe blueprint stage (ZERO fake business records!)
      const blueprintMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0x8f1d2c : 0x526b46,
        wireframe: true,
        transparent: true,
        opacity: 0.42,
      });
      const hqGhost = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.4, 3.2), blueprintMat);
      hqGhost.position.y = 2.7;
      const ringGhost = new THREE.Mesh(
        new THREE.TorusGeometry(6.5, 0.06, 8, 64),
        new THREE.MeshBasicMaterial({ color: isDark ? 0xe06c7a : 0x7a9469, transparent: true, opacity: 0.35 })
      );
      ringGhost.rotation.x = Math.PI / 2;
      ringGhost.position.y = 0.15;
      scene.add(hqGhost, ringGhost);
      floatingItems.push(hqGhost);
    } else {
      const posMap = computePositions(nodes);
      const highlights = computeHighlightSets(selectedId, edges, hops);

      for (const node of nodes) {
        const pos = posMap.get(node.id);
        if (!pos) continue;
        const isSelected = node.id === selectedId;
        const isDim = highlights && !highlights.activeNodes.has(node.id);
        const entity = buildEntityGroup(node, theme, isSelected, isDim);
        entity.position.copy(pos);
        scene.add(entity);
        entity.traverse((child) => {
          if (child.isMesh && child.userData?.nodeId) pickables.push(child);
        });
        if (node.type === 'maintenance' || node.type === 'ticket' || node.type === 'task') {
          floatingItems.push(entity);
        }
      }

      // Curved 3D Dependency Arcs
      for (const edge of edges) {
        const p1 = posMap.get(edge.source);
        const p2 = posMap.get(edge.target);
        if (!p1 || !p2) continue;
        const isActive = highlights ? highlights.activeEdges.has(edge.id) : true;
        const start = p1.clone().add(new THREE.Vector3(0, 1.1, 0));
        const end = p2.clone().add(new THREE.Vector3(0, 1.1, 0));
        const mid = start.clone().lerp(end, 0.5);
        mid.y += Math.max(1.8, start.distanceTo(end) * 0.22);
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
        const mat = new THREE.LineBasicMaterial({
          color: highlights && isActive
            ? isDark ? 0xe06c7a : 0x526b46
            : isDark ? 0x505058 : 0x9eb38f,
          transparent: true,
          opacity: highlights ? (isActive ? 0.92 : 0.1) : 0.55,
        });
        scene.add(new THREE.Line(geo, mat));
      }
    }

    // Hover tooltip + click raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const updatePointer = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerMove = (e) => {
      if (!pickables.length) return;
      const local = updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables);
      if (hits.length > 0 && hits[0].object.userData?.node) {
        renderer.domElement.style.cursor = 'pointer';
        setHoverInfo({ node: hits[0].object.userData.node, x: local.x, y: local.y });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
    };

    const onPointerDown = (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables);
      if (hits.length > 0) onSelect?.(hits[0].object.userData.nodeId);
      else onSelect?.(null);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    let rafId = null;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (!prefersReduced) {
        floatingItems.forEach((obj, i) => {
          obj.rotation.y += 0.004;
          if (nodes.length > 0) obj.position.y = Math.sin(t * 2 + i) * 0.16;
        });
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [nodes, edges, selectedId, theme, hops, onSelect, onFallback]);

  if (webglError) {
    return (
      <div className="h-[460px] flex items-center justify-center text-xs text-ink-muted">
        WebGL is unavailable in this browser. Switch to Table Fallback view.
      </div>
    );
  }

  return (
    <div className="relative w-full h-[460px] sm:h-[520px] rounded-2xl overflow-hidden">
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing select-none"
        aria-label="Interactive 3D architectural organizational digital twin"
      />
      {hoverInfo && (
        <div
          className={`pointer-events-none absolute z-10 rounded-xl px-3 py-2 text-[11px] shadow-xl border backdrop-blur-md ${
            theme === 'dark'
              ? 'bg-[#171719]/92 border-[#343438] text-[#F5F5F5]'
              : 'bg-white/95 border-border text-ink'
          }`}
          style={{
            left: Math.min(hoverInfo.x + 14, 520),
            top: Math.max(hoverInfo.y - 12, 12),
          }}
        >
          <p className="font-semibold">{hoverInfo.node.label}</p>
          <p className={theme === 'dark' ? 'text-[#A5A5AA]' : 'text-ink-muted'}>
            {hoverInfo.node.type} · {hoverInfo.node.status} · {hoverInfo.node.risk} risk
          </p>
        </div>
      )}
    </div>
  );
}
