import * as THREE from 'three';
import { FlakesTexture } from 'three/examples/jsm/textures/FlakesTexture.js';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export interface DissolveUniforms {
  uDissolve: { value: number };
  uEdgeColor: { value: THREE.Color };
  uHover: { value: number };
  uTime: { value: number };
}

export interface ClearcoatFlakeOptions {
  baseColor?: number;
  edgeColor?: number;
  map?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  macroNormalMap: THREE.Texture;
  flakesNormalMap: THREE.Texture;
  envMap: THREE.Texture;
  envMapIntensity?: number;
  initialDissolve?: number;
  iridescence?: number;
  roughness?: number;
  metalness?: number;
}

/**
 * Generates a high-contrast pitch-dark cosmic PMREM environment map
 * with sharp rim light strips so clearcoat flakes catch sculpted reflections.
 */
export function buildCosmicPMREM(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x020204);

  const strips: { pos: [number, number, number]; scale: [number, number, number]; color: number; rot?: [number, number, number] }[] = [
    { pos: [10, 8, 6], scale: [14, 0.7, 0.5], color: 0xf4f4f6, rot: [0.3, -0.5, 0.2] },
    { pos: [-11, -5, 7], scale: [12, 0.9, 0.5], color: 0x38bdf8, rot: [-0.2, 0.6, -0.3] },
    { pos: [0, 12, -8], scale: [16, 0.8, 0.5], color: 0xf59e0b, rot: [0.5, 0, 0] },
    { pos: [-6, 4, -11], scale: [8, 1.4, 0.5], color: 0xa78bfa, rot: [0, 0.4, 0.4] },
    { pos: [7, -9, -4], scale: [10, 0.6, 0.5], color: 0xe2e8f0, rot: [-0.4, -0.3, 0] },
  ];

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  strips.forEach((s) => {
    const mat = new THREE.MeshBasicMaterial({ color: s.color });
    const mesh = new THREE.Mesh(boxGeo, mat);
    mesh.position.set(...s.pos);
    mesh.scale.set(...s.scale);
    if (s.rot) mesh.rotation.set(...s.rot);
    envScene.add(mesh);
  });

  const target = pmrem.fromScene(envScene, 0.035);
  boxGeo.dispose();
  pmrem.dispose();
  return target.texture;
}

/**
 * Wraps Three.js FlakesTexture into a repeating tangent-space normal map
 * for the clearcoat sparkle micro-flake layer.
 */
export function createFlakesNormalTexture(): THREE.CanvasTexture {
  const rawCanvas = new FlakesTexture(512, 512) as unknown as HTMLCanvasElement;
  const tex = new THREE.CanvasTexture(rawCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(11, 11);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural cratered basalt macro-normal map so the under-layer has tactile
 * scanned rock relief beneath the glossy clearcoat flakes.
 */
export function createMacroBasaltNormalTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const heightAt = (u: number, v: number) => {
    const a = Math.sin(u * Math.PI * 6) * Math.cos(v * Math.PI * 6) * 0.45;
    const b = Math.sin((u * 13 + v * 7) * Math.PI) * 0.25;
    const c = Math.cos((u * 23 - v * 19) * Math.PI) * 0.14;
    const d = Math.sin((u * 41 + v * 37) * Math.PI) * 0.08;
    return a + b + c + d;
  };

  const eps = 1 / size;
  const strength = 2.6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const dx = (heightAt(u + eps, v) - heightAt(u - eps, v)) * strength;
      const dy = (heightAt(u, v + eps) - heightAt(u, v - eps)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an equirectangular procedural planetary surface albedo + roughness map
 * (banded storms, basalt ridges, or icy continents) for rich day/night contrast.
 */
export function createPlanetSurfaceTextures(
  seed: number,
  accentHex: number
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(w, h);

  const accent = new THREE.Color(accentHex);
  const darkRock = new THREE.Color(0x0d1018);
  const midCrust = darkRock.clone().lerp(accent, 0.34);
  const brightHighland = accent.clone().lerp(new THREE.Color(0xf4f4f6), 0.38);

  const fbm = (x: number, y: number) => {
    const n1 = Math.sin(x * 3.1 + seed) * Math.cos(y * 3.4 - seed * 0.7);
    const n2 = Math.sin(x * 7.3 - y * 5.2 + seed * 1.4) * 0.5;
    const n3 = Math.cos(x * 15.1 + y * 13.7 - seed * 2.1) * 0.25;
    return (n1 + n2 + n3) * 0.28 + 0.5;
  };

  const c = new THREE.Color();
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = (v - 0.5) * Math.PI;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const lon = u * Math.PI * 2;
      const nx = Math.cos(lat) * Math.cos(lon);
      const ny = Math.sin(lat);
      const nz = Math.cos(lat) * Math.sin(lon);

      const bands = Math.sin(ny * (6.0 + (seed % 4)) + fbm(nx * 2.2, nz * 2.2) * 2.5) * 0.5 + 0.5;
      const terrain = fbm(nx * 2.4 + ny * 0.8, nz * 2.4 - ny * 0.6);
      const blend = Math.min(1, Math.max(0, terrain * 0.65 + bands * 0.35));

      if (blend < 0.45) {
        c.copy(darkRock).lerp(midCrust, blend / 0.45);
      } else {
        c.copy(midCrust).lerp(brightHighland, (blend - 0.45) / 0.55);
      }

      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.round(c.r * 255);
      aImg.data[idx + 1] = Math.round(c.g * 255);
      aImg.data[idx + 2] = Math.round(c.b * 255);
      aImg.data[idx + 3] = 255;

      const roughByte = Math.round((0.35 + (1.0 - blend) * 0.52) * 255);
      rImg.data[idx] = roughByte;
      rImg.data[idx + 1] = roughByte;
      rImg.data[idx + 2] = roughByte;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

/**
 * Generates a high-detail displaced basalt / obsidian meteorite geometry
 * with sharp ridges and impact craters as a drop-in fallback for .glb scans.
 */
export function createDisplacedScanGeometry(
  radius: number,
  detail: number,
  seedOffset = 0
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.getAttribute('position');
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();

    const ridge1 = Math.abs(Math.sin(n.x * 3.4 + seedOffset) * Math.cos(n.y * 3.1 - seedOffset));
    const ridge2 = Math.sin(n.z * 7.2 + n.x * 5.4 + seedOffset) * 0.5 + 0.5;
    const crater = Math.pow(Math.max(0, Math.sin(n.x * 5.0 + n.z * 4.5 + seedOffset)), 4);
    const micro = Math.sin(n.x * 16 + n.y * 14 + n.z * 18) * 0.025;

    const disp = 1.0 + (0.14 - ridge1 * 0.22) + ridge2 * 0.09 - crater * 0.11 + micro;
    v.multiplyScalar(disp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Attempts to load a Draco-compressed photoscanned .glb from /models/.
 * Returns null cleanly if no custom .glb file is present yet.
 */
export async function loadOptionalArtifactGLB(url: string): Promise<THREE.BufferGeometry | null> {
  try {
    const head = await fetch(url, { method: 'HEAD' });
    const contentType = head.headers.get('content-type') ?? '';
    if (!head.ok || contentType.includes('text/html')) {
      return null;
    }

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);

    const gltf = await loader.loadAsync(url);
    draco.dispose();

    let foundGeo: THREE.BufferGeometry | null = null;
    gltf.scene.traverse((obj) => {
      if (!foundGeo && (obj as THREE.Mesh).isMesh) {
        foundGeo = (obj as THREE.Mesh).geometry.clone();
      }
    });

    if (!foundGeo) return null;

    const geo = foundGeo as THREE.BufferGeometry;
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 3.2 / maxDim;

    geo.translate(-center.x, -center.y, -center.z);
    geo.scale(scale, scale, scale);
    geo.computeVertexNormals();
    return geo;
  } catch {
    return null;
  }
}

/**
 * Builds a dual-layer MeshPhysicalMaterial (scanned basalt normal + glossy clearcoat flake)
 * with an injected GLSL 3D noise dissolve & glowing edge rim so the mesh materializes
 * seamlessly out of GPU particles.
 */
export function createClearcoatFlakeMaterial(options: ClearcoatFlakeOptions): {
  material: THREE.MeshPhysicalMaterial;
  uniforms: DissolveUniforms;
} {
  const uniforms: DissolveUniforms = {
    uDissolve: { value: options.initialDissolve ?? 1.0 },
    uEdgeColor: { value: new THREE.Color(options.edgeColor ?? 0x38bdf8) },
    uHover: { value: 0 },
    uTime: { value: 0 },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.baseColor ?? (options.map ? 0xffffff : 0x07090f)),
    map: options.map ?? null,
    roughnessMap: options.roughnessMap ?? null,
    metalness: options.metalness ?? 0.28,
    roughness: options.roughness ?? 0.48,
    normalMap: options.macroNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    clearcoatNormalMap: options.flakesNormalMap,
    clearcoatNormalScale: new THREE.Vector2(0.22, 0.22),
    ior: 1.52,
    reflectivity: 0.94,
    iridescence: options.iridescence ?? 0.28,
    iridescenceIOR: 1.32,
    envMap: options.envMap,
    envMapIntensity: options.envMapIntensity ?? 0.65,
    side: THREE.FrontSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDissolve = uniforms.uDissolve;
    shader.uniforms.uEdgeColor = uniforms.uEdgeColor;
    shader.uniforms.uHover = uniforms.uHover;
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocalPos;
        uniform float uDissolve;
        uniform vec3 uEdgeColor;
        uniform float uHover;
        uniform float uTime;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
                mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * noise3(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float dissolveNoise = fbm3(vLocalPos * 1.45 + vec3(0.0, uTime * 0.04, 0.0));
        float dissolveThreshold = mix(-0.08, 1.08, uDissolve);
        if (dissolveNoise > dissolveThreshold) discard;
        float edgeGlow = smoothstep(dissolveThreshold - 0.12, dissolveThreshold, dissolveNoise) * (1.0 - smoothstep(0.95, 1.0, uDissolve));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rimView = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 3.4);
        totalEmissiveRadiance += uEdgeColor * (edgeGlow * 2.4 + rimView * (0.14 + uHover * 0.55));`
      );
  };

  material.customProgramCacheKey = () => 'clearcoat-flake-dissolve-v1';
  return { material, uniforms };
}

/**
 * Atmospheric Rayleigh/Fresnel rim shader lit asymmetrically by the Central Sun at (0,0,0)
 * so planets have glowing day-side atmosphere limbs and crisp dark night sides.
 */
export function createAtmosphereMaterial(accentHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(accentHex).lerp(new THREE.Color(0x93c5fd), 0.35) },
      uSunPos: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uSunPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunPos - vWorldPos);
        // BackSide normal faces inward relative to view, so rim peak sits near grazing angle
        float fresnel = pow(clamp(1.0 + dot(N, V), 0.0, 1.0), 3.2);
        float dayFactor = smoothstep(-0.25, 0.65, dot(-N, L));
        float intensity = fresnel * (0.08 + 0.72 * dayFactor);
        gl_FragColor = vec4(uColor * intensity, intensity);
      }
    `,
  });
}

/**
 * Uses MeshSurfaceSampler to sample exact points across a photoscanned mesh
 * so GPU particles converge cleanly onto the scanned silhouette.
 */
export function sampleSurfacePositions(
  geometry: THREE.BufferGeometry,
  count: number
): Float32Array {
  const out = new Float32Array(count * 3);
  const tempMesh = new THREE.Mesh(geometry);
  const sampler = new MeshSurfaceSampler(tempMesh).build();
  const pt = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    sampler.sample(pt);
    const i3 = i * 3;
    out[i3] = pt.x;
    out[i3 + 1] = pt.y;
    out[i3 + 2] = pt.z;
  }

  return out;
}
