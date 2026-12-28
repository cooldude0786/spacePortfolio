import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PLANETS, type PlanetConfig } from '../data/portfolio';

export interface ProjectedPlanet {
  id: PlanetConfig['id'];
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

interface BigBangEngineOptions {
  container: HTMLElement;
  onPlanetClick: (id: PlanetConfig['id']) => void;
  onPlanetHover: (id: PlanetConfig['id'] | null) => void;
  onPlanetsProject: (projected: ProjectedPlanet[]) => void;
}

const PARTICLE_COUNT = 14000;

const particleVertexShader = /* glsl */ `
  attribute vec3 aPosSingularity;
  attribute vec3 aPosChaos;
  attribute vec3 aPosGalaxy;
  attribute vec3 aPosConstellation;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uProgress;
  uniform float uHoldCharge;
  uniform float uReleaseBurst;
  uniform float uCalm;
  uniform float uPixelRatio;
  uniform vec2 uMouse;

  varying vec3 vColor;
  varying float vAlpha;

  // Smooth range helper
  float rangeMap(float val, float inMin, float inMax) {
    return clamp((val - inMin) / (inMax - inMin), 0.0, 1.0);
  }

  // Rotation around Y axis
  vec3 rotateY(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float motionScale = mix(1.0, 0.18, uCalm);

    // Phase 1: Singularity (0.0) -> Big Bang Chaos (0.16)
    float tBlast = rangeMap(uProgress, 0.005, 0.16);
    float blastEase = 1.0 - pow(1.0 - tBlast, 3.0);

    // Phase 2: Chaos (0.16) -> Spiral Galaxy (0.36)
    float tGalaxy = smoothstep(0.16, 0.36, uProgress);

    // Phase 3: Spiral Galaxy (0.38) -> Wide Constellation (0.55)
    float tConst = smoothstep(0.38, 0.55, uProgress);

    // Phase 4: Big Crunch collapse (0.83 -> 0.94) + interactive hold compression
    float tCrunch = smoothstep(0.83, 0.94, uProgress);
    float crunchOut = smoothstep(0.94, 0.995, uProgress);
    float collapseFactor = clamp(tCrunch * (1.0 - crunchOut * 0.72) + uHoldCharge * 0.75, 0.0, 0.97);

    // Blend positions smoothly across cosmic acts
    vec3 pos = mix(aPosSingularity, aPosChaos, blastEase);
    pos = mix(pos, aPosGalaxy, tGalaxy);
    pos = mix(pos, aPosConstellation, tConst);

    // Subtle organic cosmic swirl & trembling singularity tension
    float idlePulse = sin(uTime * 2.4 * motionScale + aPhase * 6.2831) * 0.025 * (1.0 - blastEase);
    pos += normalize(aPosChaos + 0.001) * idlePulse;

    // Spin galaxy gently during galaxy & planetary acts
    float spinAngle = uTime * 0.09 * motionScale * (0.25 + tGalaxy * 0.9 - tConst * 0.5);
    pos = rotateY(pos, spinAngle);

    // Apply Big Crunch pull toward center + release shockwave ring
    vec3 crunchTarget = aPosSingularity * 1.4;
    pos = mix(pos, crunchTarget, collapseFactor * 0.88);
    if (uReleaseBurst > 0.001) {
      vec3 dir = normalize(aPosChaos + vec3(0.001));
      pos += dir * uReleaseBurst * 6.5;
    }

    // Subtle cursor magnetic ripple in XY view space
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec2 mouseWorld = uMouse * vec2(8.0, 5.0);
    float distMouse = length(mvPos.xy - mouseWorld);
    float repel = smoothstep(3.4, 0.0, distMouse) * 0.75 * blastEase * motionScale;
    mvPos.xy += normalize(mvPos.xy - mouseWorld + 0.0001) * repel;

    gl_Position = projectionMatrix * mvPos;

    // Point size scales cleanly with depth and Singularity heat
    float singularityBoost = mix(2.2, 1.0, blastEase);
    float crunchBoost = 1.0 + uHoldCharge * 1.3;
    float baseSize = aSize * singularityBoost * crunchBoost * uPixelRatio;
    gl_PointSize = clamp(baseSize * (18.0 / max(-mvPos.z, 1.2)), 1.2, 24.0);

    // Color shifts hotter at Singularity & Crunch, cooler deep-space in Constellation
    vec3 hotCore = vec3(1.0, 0.98, 0.95);
    vColor = mix(hotCore, aColor, smoothstep(0.0, 0.14, uProgress) * (1.0 - collapseFactor * 0.65));
    vAlpha = mix(0.95, 0.72, tConst) * (1.0 - smoothstep(0.94, 1.0, uProgress) * 0.45);
  }
`;

const particleFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.5, 0.0, d);
    float hotCenter = smoothstep(0.18, 0.0, d);
    vec3 col = vColor + vec3(0.35) * hotCenter;
    gl_FragColor = vec4(col, core * vAlpha);
  }
`;

const planetVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const planetFragmentShader = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uHover;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.6);
    float band = sin(vUv.y * 26.0 + uTime * 0.45 + sin(vUv.x * 12.0) * 1.4) * 0.5 + 0.5;
    vec3 darkBody = vec3(0.025, 0.028, 0.04);
    vec3 surface = mix(darkBody, uAccent * 0.22, band * 0.55);
    vec3 rim = uAccent * fresnel * (1.25 + uHover * 0.9);
    gl_FragColor = vec4(surface + rim, 1.0);
  }
`;

function lerpVec3(out: THREE.Vector3, a: [number, number, number], b: [number, number, number], t: number) {
  out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

export class BigBangEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private particleMaterial!: THREE.ShaderMaterial;
  private particlePoints!: THREE.Points;

  private planetsGroup: THREE.Group;
  private planetMeshes: Map<PlanetConfig['id'], { group: THREE.Group; sphere: THREE.Mesh; mat: THREE.ShaderMaterial; config: PlanetConfig }> = new Map();

  private crunchCoreMesh!: THREE.Mesh;
  private crunchCoreMat!: THREE.MeshBasicMaterial;

  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2(0, 0);
  private smoothMouse = new THREE.Vector2(0, 0);

  private targetProgress = 0;
  private currentProgress = 0;
  private isHoldingCrunch = false;
  private holdCharge = 0;
  private releaseBurst = 0;
  private calmMode = false;
  private hoveredPlanet: PlanetConfig['id'] | null = null;

  private clock = new THREE.Clock();
  private rafId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private hadProjectedPlanets = false;

  private camPos = new THREE.Vector3(0, 0, 4.2);
  private camLook = new THREE.Vector3(0, 0, 0);

  private options: BigBangEngineOptions;

  constructor(options: BigBangEngineOptions) {
    this.options = options;
    this.container = options.container;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x030305, 0.022);

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 160);
    this.camera.position.copy(this.camPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setClearColor(0x030305, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.container.appendChild(this.renderer.domElement);

    // Postprocessing for volumetric Singularity & planetary rim bloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.72, 0.55, 0.25);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.planetsGroup = new THREE.Group();
    this.scene.add(this.planetsGroup);

    this.buildParticles();
    this.buildPlanets();
    this.buildCrunchCore();

    this.bindEvents();
    this.animate();
  }

  private buildParticles() {
    const geometry = new THREE.BufferGeometry();
    const posSingularity = new Float32Array(PARTICLE_COUNT * 3);
    const posChaos = new Float32Array(PARTICLE_COUNT * 3);
    const posGalaxy = new Float32Array(PARTICLE_COUNT * 3);
    const posConstellation = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);

    const palette = [
      new THREE.Color('#F4F4F6'),
      new THREE.Color('#38BDF8'),
      new THREE.Color('#F59E0B'),
      new THREE.Color('#A78BFA'),
      new THREE.Color('#E2E8F0'),
    ];

    const arms = 4;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const rand = Math.random();

      // 1. Singularity: razor-tight glowing core
      const sTheta = Math.random() * Math.PI * 2;
      const sPhi = Math.acos(2 * Math.random() - 1);
      const sRad = Math.pow(Math.random(), 2.2) * 0.22;
      posSingularity[i3] = sRad * Math.sin(sPhi) * Math.cos(sTheta);
      posSingularity[i3 + 1] = sRad * Math.sin(sPhi) * Math.sin(sTheta);
      posSingularity[i3 + 2] = sRad * Math.cos(sPhi);

      // 2. Chaos: filamented Big Bang shockwave shell + inner jet streams
      const cTheta = Math.random() * Math.PI * 2;
      const cPhi = Math.acos(2 * Math.random() - 1);
      const isShell = rand > 0.35;
      const cRad = isShell ? 4.2 + Math.random() * 6.5 : Math.random() * 4.5;
      const filament = Math.sin(cTheta * 5.0) * Math.cos(cPhi * 3.0) * 1.8;
      posChaos[i3] = (cRad + filament) * Math.sin(cPhi) * Math.cos(cTheta);
      posChaos[i3 + 1] = (cRad + filament) * Math.sin(cPhi) * Math.sin(cTheta) * 0.72;
      posChaos[i3 + 2] = (cRad + filament) * Math.cos(cPhi);

      // 3. Spiral Galaxy: logarithmic 4-arm disk
      const gRad = Math.pow(Math.random(), 1.4) * 11.5;
      const armAngle = ((i % arms) / arms) * Math.PI * 2;
      const spin = gRad * 0.62;
      const scatter = (Math.random() - 0.5) * (0.5 + gRad * 0.12);
      posGalaxy[i3] = Math.cos(armAngle + spin) * gRad + scatter;
      posGalaxy[i3 + 1] = (Math.random() - 0.5) * (0.45 * Math.exp(-gRad * 0.22) + 0.15);
      posGalaxy[i3 + 2] = Math.sin(armAngle + spin) * gRad + scatter;

      // 4. Constellation / Deep Space backdrop
      const kTheta = Math.random() * Math.PI * 2;
      const kPhi = Math.acos(2 * Math.random() - 1);
      const kRad = 9.0 + Math.random() * 24.0;
      posConstellation[i3] = kRad * Math.sin(kPhi) * Math.cos(kTheta);
      posConstellation[i3 + 1] = kRad * Math.sin(kPhi) * Math.sin(kTheta) * 0.75;
      posConstellation[i3 + 2] = kRad * Math.cos(kPhi) - 4.0;

      // Color selection weighted toward silver/white with subtle cosmic accents
      const col = rand < 0.58 ? palette[0] : rand < 0.74 ? palette[1] : rand < 0.87 ? palette[2] : rand < 0.94 ? palette[3] : palette[4];
      colors[i3] = col.r;
      colors[i3 + 1] = col.g;
      colors[i3 + 2] = col.b;

      sizes[i] = 0.6 + Math.pow(Math.random(), 2.0) * 2.2;
      phases[i] = Math.random();
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(posSingularity, 3));
    geometry.setAttribute('aPosSingularity', new THREE.BufferAttribute(posSingularity, 3));
    geometry.setAttribute('aPosChaos', new THREE.BufferAttribute(posChaos, 3));
    geometry.setAttribute('aPosGalaxy', new THREE.BufferAttribute(posGalaxy, 3));
    geometry.setAttribute('aPosConstellation', new THREE.BufferAttribute(posConstellation, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.particleMaterial = new THREE.ShaderMaterial({
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uHoldCharge: { value: 0 },
        uReleaseBurst: { value: 0 },
        uCalm: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uMouse: { value: new THREE.Vector2(0, 0) },
      },
    });

    this.particlePoints = new THREE.Points(geometry, this.particleMaterial);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  private buildPlanets() {
    const sphereGeo = new THREE.SphereGeometry(1, 48, 48);

    PLANETS.forEach((cfg) => {
      const group = new THREE.Group();
      const mat = new THREE.ShaderMaterial({
        vertexShader: planetVertexShader,
        fragmentShader: planetFragmentShader,
        uniforms: {
          uAccent: { value: new THREE.Color(cfg.accentHex) },
          uTime: { value: 0 },
          uHover: { value: 0 },
        },
      });

      const sphere = new THREE.Mesh(sphereGeo, mat);
      sphere.scale.setScalar(cfg.size);
      sphere.userData = { planetId: cfg.id };
      group.add(sphere);

      if (cfg.hasRing) {
        const ringGeo = new THREE.RingGeometry(cfg.size * 1.38, cfg.size * 1.72, 64);
        const ringMat = new THREE.MeshBasicMaterial({
          color: cfg.ringColor,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI * 0.42;
        ring.rotation.y = 0.25;
        group.add(ring);
      }

      // Faint orbital trajectory ring centered at origin
      const orbitGeo = new THREE.RingGeometry(cfg.orbitRadius - 0.014, cfg.orbitRadius + 0.014, 128);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
      });
      const orbitTrack = new THREE.Mesh(orbitGeo, orbitMat);
      orbitTrack.rotation.x = Math.PI / 2;
      this.planetsGroup.add(orbitTrack);

      group.position.set(Math.cos(cfg.angle) * cfg.orbitRadius, 0, Math.sin(cfg.angle) * cfg.orbitRadius);
      this.planetsGroup.add(group);

      this.planetMeshes.set(cfg.id, { group, sphere, mat, config: cfg });
    });

    this.planetsGroup.scale.setScalar(0.001);
    this.planetsGroup.visible = false;
  }

  private buildCrunchCore() {
    const geo = new THREE.SphereGeometry(0.45, 32, 32);
    this.crunchCoreMat = new THREE.MeshBasicMaterial({
      color: 0x030305,
      transparent: true,
      opacity: 0,
    });
    this.crunchCoreMesh = new THREE.Mesh(geo, this.crunchCoreMat);
    this.scene.add(this.crunchCoreMesh);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('click', this.handleClick);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private handleResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.particleMaterial.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  };

  private handlePointerMove = (e: PointerEvent) => {
    this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  };

  private handleClick = () => {
    if (this.hoveredPlanet) {
      this.options.onPlanetClick(this.hoveredPlanet);
    }
  };

  public setProgress(p: number) {
    this.targetProgress = Math.max(0, Math.min(1, p));
  }

  public setHoldingCrunch(holding: boolean) {
    if (this.isHoldingCrunch && !holding && this.holdCharge > 0.25) {
      this.releaseBurst = 1.0;
    }
    this.isHoldingCrunch = holding;
  }

  public setCalmMode(calm: boolean) {
    this.calmMode = calm;
    this.particleMaterial.uniforms.uCalm.value = calm ? 1.0 : 0.0;
    this.bloomPass.strength = calm ? 0.35 : 0.72;
  }

  private updateCamera(p: number, t: number) {
    // Keyframed camera viewpoints matching our Cinematography Script
    const keyframes: { at: number; pos: [number, number, number]; look: [number, number, number]; fov: number }[] = [
      { at: 0.0, pos: [0, 0, 4.0], look: [0, 0, 0], fov: 42 },          // 01A: Dead-on Singularity macro
      { at: 0.14, pos: [0, 0.7, 12.2], look: [0, 0, 0], fov: 54 },       // 01B: Big Bang dolly-out
      { at: 0.26, pos: [9.5, -1.5, 7.0], look: [0, 0, 0], fov: 52 },     // 02A: 60° Low-angle side orbit (Imagine)
      { at: 0.39, pos: [0.4, 12.2, 4.6], look: [0, 0, 0], fov: 50 },     // 02B: 75° High top-down tilt (Engineer)
      { at: 0.50, pos: [0, 4.6, 17.8], look: [0, -0.3, 0], fov: 48 },    // 03: Wide Planetary System (Ship)
      { at: 0.68, pos: [0, 1.2, 22.0], look: [0, 0, -2.0], fov: 46 },    // 04-05: Deep ambient Bento/Memories drift
      { at: 0.89, pos: [0, 0.2, 10.8], look: [0, 0, 0], fov: 45 },       // 06: Big Crunch pull-back focus
      { at: 1.0, pos: [0, -1.2, 16.0], look: [0, -1.0, 0], fov: 45 },    // 07: Contact Horizon
    ];

    let a = keyframes[0];
    let b = keyframes[keyframes.length - 1];
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (p >= keyframes[i].at && p <= keyframes[i + 1].at) {
        a = keyframes[i];
        b = keyframes[i + 1];
        break;
      }
    }

    const span = Math.max(0.0001, b.at - a.at);
    const localT = Math.min(1, Math.max(0, (p - a.at) / span));
    const smoothT = localT * localT * (3 - 2 * localT);

    lerpVec3(this.camPos, a.pos, b.pos, smoothT);
    lerpVec3(this.camLook, a.look, b.look, smoothT);

    const mouseDrift = this.calmMode ? 0.08 : 0.45;
    this.camera.position.set(
      this.camPos.x + this.smoothMouse.x * mouseDrift,
      this.camPos.y + this.smoothMouse.y * mouseDrift * 0.6,
      this.camPos.z
    );
    this.camera.lookAt(this.camLook);

    const targetFov = a.fov + (b.fov - a.fov) * smoothT + (this.holdCharge * 8.0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * 0.12;
      this.camera.updateProjectionMatrix();
    }

    // Subtle cosmic float on particle group
    if (!this.calmMode) {
      this.particlePoints.rotation.z = Math.sin(t * 0.15) * 0.03;
    }
  }

  private updatePlanetsAndProjection(p: number, t: number) {
    // Planets emerge cleanly between 0.40 and 0.62
    const showIn = THREE.MathUtils.smoothstep(p, 0.39, 0.47);
    const fadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.56, 0.65);
    const visibility = showIn * fadeOut;

    this.planetsGroup.visible = visibility > 0.01;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    if (!this.planetsGroup.visible) {
      if (this.hoveredPlanet !== null) {
        this.hoveredPlanet = null;
        this.options.onPlanetHover(null);
      }
      if (this.hadProjectedPlanets) {
        this.hadProjectedPlanets = false;
        this.options.onPlanetsProject([]);
      }
      return;
    }

    this.planetsGroup.scale.setScalar(Math.max(0.001, visibility));
    const orbitSpeed = this.calmMode ? 0.012 : 0.055;

    // Raycast for hover detection on the 4 Planets
    this.raycaster.setFromCamera(this.smoothMouse, this.camera);
    const spheres = Array.from(this.planetMeshes.values()).map((entry) => entry.sphere);
    const hits = this.raycaster.intersectObjects(spheres, false);
    const nextHovered = hits.length > 0 ? (hits[0].object.userData.planetId as PlanetConfig['id']) : null;

    if (nextHovered !== this.hoveredPlanet) {
      this.hoveredPlanet = nextHovered;
      this.options.onPlanetHover(nextHovered);
      this.renderer.domElement.style.cursor = nextHovered ? 'pointer' : 'default';
    }

    const projected: ProjectedPlanet[] = [];
    const worldVec = new THREE.Vector3();

    this.planetMeshes.forEach(({ group, mat, config }) => {
      const a = config.angle + t * orbitSpeed * (12 / config.orbitRadius);
      group.position.set(
        Math.cos(a) * config.orbitRadius,
        Math.sin(t * 0.6 + config.angle) * 0.22,
        Math.sin(a) * config.orbitRadius
      );
      group.rotation.y += 0.004;

      mat.uniforms.uTime.value = t;
      const targetHover = this.hoveredPlanet === config.id ? 1.0 : 0.0;
      mat.uniforms.uHover.value += (targetHover - mat.uniforms.uHover.value) * 0.14;

      group.getWorldPosition(worldVec);
      worldVec.project(this.camera);

      const visible = worldVec.z < 1 && visibility > 0.35;
      projected.push({
        id: config.id,
        x: (worldVec.x * 0.5 + 0.5) * width,
        y: (-worldVec.y * 0.5 + 0.5) * height,
        visible,
        scale: visibility,
      });
    });

    this.hadProjectedPlanets = true;
    this.options.onPlanetsProject(projected);
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const t = this.clock.getElapsedTime();

    this.currentProgress += (this.targetProgress - this.currentProgress) * 0.1;
    this.smoothMouse.lerp(this.mouse, 0.08);

    // Big Crunch hold charge & burst decay
    const targetHold = this.isHoldingCrunch ? 1.0 : 0.0;
    this.holdCharge += (targetHold - this.holdCharge) * 0.08;
    this.releaseBurst *= 0.91;

    this.particleMaterial.uniforms.uTime.value = t;
    this.particleMaterial.uniforms.uProgress.value = this.currentProgress;
    this.particleMaterial.uniforms.uHoldCharge.value = this.holdCharge;
    this.particleMaterial.uniforms.uReleaseBurst.value = this.releaseBurst;
    this.particleMaterial.uniforms.uMouse.value.copy(this.smoothMouse);

    // Crunch event-horizon core visibility near section 06
    const crunchVis = THREE.MathUtils.smoothstep(this.currentProgress, 0.84, 0.91) * (1 - THREE.MathUtils.smoothstep(this.currentProgress, 0.94, 0.99));
    this.crunchCoreMat.opacity = crunchVis;
    this.crunchCoreMesh.scale.setScalar(0.6 + this.holdCharge * 1.4);

    this.updateCamera(this.currentProgress, t);
    this.updatePlanetsAndProjection(this.currentProgress, t);

    this.composer.render();
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('click', this.handleClick);
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
