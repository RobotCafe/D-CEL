"use client";
import { useEffect, useRef, useState } from "react";
import type { Dimensions, FileFormat } from "@/lib/requestRules";

/**
 * A spinning 3D preview of an STL, 3MF or OBJ file, from a File the member just
 * chose or a short-lived URL. Reports the model's size in millimetres
 * (STL and 3MF are Z-up; OBJ files are usually Y-up). Drag to turn the model.
 */
export function ModelViewer({
  file,
  url,
  format,
  onMeasured,
  height = 320,
}: {
  file?: File | null;
  url?: string | null;
  format: FileFormat;
  onMeasured?: (d: Dimensions | null) => void;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const measured = useRef(onMeasured);
  useEffect(() => {
    measured.current = onMeasured;
  }, [onMeasured]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const el = box.current;
    if (!el || (!file && !url)) return;
    let stopped = false;
    let cleanup = () => {};
    setState("loading");

    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
      const buf = file ? await file.arrayBuffer() : await (await fetch(url!)).arrayBuffer();
      if (stopped) return;

      const accent = getComputedStyle(el).getPropertyValue("--accent").trim() || "#2F6B4F";
      const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(accent), roughness: 0.55, metalness: 0.05 });
      let object: InstanceType<typeof THREE.Object3D>;
      if (format === "stl") {
        const { STLLoader } = await import("three/addons/loaders/STLLoader.js");
        const geometry = new STLLoader().parse(buf);
        geometry.computeVertexNormals();
        object = new THREE.Mesh(geometry, material);
      } else if (format === "obj") {
        const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
        object = new OBJLoader().parse(new TextDecoder().decode(buf));
      } else {
        const { ThreeMFLoader } = await import("three/addons/loaders/3MFLoader.js");
        object = new ThreeMFLoader().parse(buf);
      }
      object.traverse((o) => {
        if ((o as InstanceType<typeof THREE.Mesh>).isMesh) (o as InstanceType<typeof THREE.Mesh>).material = material;
      });
      if (stopped) return;

      // Measure in the file's own axes, then stand Z-up files upright for display.
      const raw = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
      const zUp = format !== "obj";
      const dims = zUp ? { x: raw.x, y: raw.y, z: raw.z } : { x: raw.x, y: raw.z, z: raw.y };
      const finite = [dims.x, dims.y, dims.z].every((n) => Number.isFinite(n) && n > 0);
      measured.current?.(finite ? dims : null);
      if (zUp) object.rotation.x = -Math.PI / 2;

      const pivot = new THREE.Group();
      pivot.add(object);
      const bounds = new THREE.Box3().setFromObject(pivot);
      const centre = bounds.getCenter(new THREE.Vector3());
      object.position.sub(centre);
      const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius || 1;

      const scene = new THREE.Scene();
      scene.add(pivot);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x888877, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.8);
      sun.position.set(1, 2, 1.5);
      scene.add(sun);

      const camera = new THREE.PerspectiveCamera(35, 1, radius / 100, radius * 100);
      camera.position.set(radius * 1.9, radius * 1.4, radius * 2.4);
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      renderer.domElement.setAttribute("aria-hidden", "true");

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      controls.autoRotateSpeed = 1.6;

      const resize = () => {
        const w = el.clientWidth || 300;
        renderer.setSize(w, height);
        camera.aspect = w / height;
        camera.updateProjectionMatrix();
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(el);
      renderer.setAnimationLoop(() => {
        controls.update();
        renderer.render(scene, camera);
      });
      setState("ready");

      cleanup = () => {
        observer.disconnect();
        renderer.setAnimationLoop(null);
        controls.dispose();
        object.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).geometry?.dispose());
        material.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })().catch((err) => {
      console.error("Preview failed", err);
      if (!stopped) {
        setState("error");
        measured.current?.(null);
      }
    });

    return () => {
      stopped = true;
      cleanup();
    };
  }, [file, url, format, height]);

  return (
    <div className="viewer" style={{ height }}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {state === "loading" ? <div className="viewer-note">Loading the preview…</div> : null}
      {state === "error" ? <div className="viewer-note">The preview could not open this file. The committee can still look at it.</div> : null}
    </div>
  );
}
