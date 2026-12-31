import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  AMBIENT_GALAXIES,
  GALAXIES,
  type GalaxyId,
  type GalaxyPlanet,
  type SolarSystemConfig,
} from '../data/portfolio';
import {
  buildCosmicPMREM,
  createAtmosphereMaterial,
  createClearcoatFlakeMaterial,
  createFlakesNormalTexture,
  createMacroBasaltNormalTexture,
  createPlanetSurfaceTextures,
  loadOptionalArtifactGLB,
  type DissolveUniforms,
} from './photoscannedMaterials';
import { DeepSpaceBackdrop } from './DeepSpaceBackdrop';
import { GalaxyField, type GalaxyFieldSpec } from './GalaxyField';

export interface ProjectedNode {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

export type HoverTarget =
  | { kind: 'galaxy'; id: GalaxyId }
  | { kind: 'system'; galaxyId: GalaxyId; systemId: string }
  | { kind: 'planet'; galaxyId: GalaxyId; systemId: string; planetId: string }
  | null;

interface BigBangEngineOptions {
  container: HTMLElement;
  onGalaxyClick: (id: GalaxyId) => void;
  onSolarSystemClick: (galaxyId: GalaxyId, systemId: string) => void;
  onPlanetClick: (galaxyId: GalaxyId, systemId: string, planetId: string) => void;
  onGalaxiesProject: (projected: ProjectedNode[]) => void;
  onSolarSystemsProject: (projected: ProjectedNode[]) => void;
  onPlanetsProject: (projected: ProjectedNode[]) => void;
  onHoverChange?: (target: HoverTarget) => void;
}

const PARTICLE_COUNT = 14000;

const particleVertexShader = /* glsl */ `
  attribute vec3 aPosSingularity;
  attribute vec3 aPosChaos;
  attribute vec3 aPosSolarDisk;
  attribute vec3 aPosConstellation;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uProgress;
  uniform float uExplorerBlend;
  uniform float uHoldCharge;
  uniform float uReleaseBurst;
  uniform float uCalm;
  uniform float uPixelRatio;
  uniform vec2 uMouse;

  varying vec3 vColor;
  varying float vAlpha;

  float rangeMap(float val, float inMin, float inMax) {
    return clamp((val - inMin) / (inMax - inMin), 0.0, 1.0);
  }

  vec3 rotateY(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float motionScale = mix(1.0, 0.18, uCalm);

    // 1. Singularity (0.0) -> Big Bang Chaos (0.14)
    float tBlast = rangeMap(uProgress, 0.002, 0.14);
    float blastEase = 1.0 - pow(1.0 - tBlast, 3.0);

    // 2. Hand off blast particles into deep space constellation as GalaxyField forms (0.14 -> 0.28)
    float tConst = smoothstep(0.14, 0.28, uProgress);

    // 3. Big Crunch collapse (0.83 -> 0.94) + interactive hold compression
    float tCrunch = smoothstep(0.83, 0.94, uProgress);
    float crunchOut = smoothstep(0.94, 0.995, uProgress);
    float collapseFactor = clamp((tCrunch * (1.0 - crunchOut * 0.72) + uHoldCharge * 0.75) * (1.0 - uExplorerBlend), 0.0, 0.97);

    vec3 pos = mix(aPosSingularity, aPosChaos, blastEase);
    pos = mix(pos, rotateY(aPosConstellation, uTime * 0.015 * motionScale), tConst);

    // When exploring a Galaxy, blend particles cleanly into the Solar Accretion Disk + ambient stars
    vec3 explorerSpace = mix(rotateY(aPosSolarDisk, uTime * 0.09 * motionScale), aPosConstellation, 0.35);
    pos = mix(pos, explorerSpace, uExplorerBlend);

    // Tight trembling Singularity pulse before blast
    float idlePulse = sin(uTime * 2.8 * motionScale + aPhase * 6.2831) * 0.008 * (1.0 - blastEase) * (1.0 - uExplorerBlend);
    pos += normalize(aPosChaos + 0.001) * idlePulse;

    // Big Crunch inward pull & release blast
    vec3 crunchTarget = aPosSingularity * 1.1;
    pos = mix(pos, crunchTarget, collapseFactor * 0.9);
    if (uReleaseBurst > 0.001) {
      vec3 dir = normalize(aPosChaos + vec3(0.001));
      pos += dir * uReleaseBurst * 6.5;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Fade particles cleanly out at 0% rest and when inside Explorer (Galaxy Clusters / Solar Systems)
    float restFadeIn = smoothstep(0.002, 0.045, uProgress);
    float scattered = smoothstep(0.0, 0.12, uProgress);
    float stackDensitySuppression = scattered * (1.0 - collapseFactor * 0.85);
    float baseSize = aSize * uPixelRatio;
    float dynamicPointSize = clamp(baseSize * (16.0 / max(-mvPos.z, 1.4)), 1.2, 18.0);
    gl_PointSize = mix(2.2 * uPixelRatio, dynamicPointSize, stackDensitySuppression);

    vec3 hotCore = vec3(1.0, 0.98, 0.95);
    vColor = mix(hotCore, aColor, scattered * (1.0 - collapseFactor * 0.65));
    float stackedAlpha = mix(0.0, 0.88, stackDensitySuppression);
    float explorerFadeOut = 1.0 - smoothstep(0.05, 0.72, uExplorerBlend);
    vAlpha = restFadeIn * stackedAlpha * mix(1.0, 0.38, tConst) * (1.0 - smoothstep(0.94, 1.0, uProgress) * 0.45) * explorerFadeOut;
  }
`;

const particleFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d >= 0.49) discard;

    float core = smoothstep(0.49, 0.08, d);
    float hotCenter = smoothstep(0.18, 0.0, d);
    vec3 col = vColor + vec3(0.35) * hotCenter;
    gl_FragColor = vec4(col, core * vAlpha);
  }
`;

const centerStarVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const centerStarFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCalm;
  uniform float uVisibility;

  varying vec2 vUv;

  float ditherIGN(vec2 fragCoord) {
    return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r >= 0.96) discard;

    // Slow, gentle breathing pulse (no harsh flicker)
    float pulse = mix(1.0, 0.91 + 0.09 * sin(uTime * 1.15), 1.0 - uCalm);

    // 3 distinct radial layers: white-hot core, warm-white inner glow, wide faint outer halo
    float hotCore = exp(-r * r * 540.0) * 1.45;
    float innerGlow = exp(-r * 13.0) * 0.52;
    float outerHalo = exp(-r * 4.6) * 0.13;

    // Smooth radial envelope reaching exact 0.0 well before the plane border
    float edgeMask = smoothstep(0.95, 0.32, r);
    float intensity = (hotCore + innerGlow + outerHalo) * edgeMask * pulse * uVisibility;

    vec3 haloTint = vec3(0.76, 0.84, 1.0);
    vec3 warmWhite = vec3(1.0, 0.965, 0.90);
    vec3 pureCore = vec3(1.0, 0.995, 0.985);

    vec3 col = mix(haloTint, warmWhite, smoothstep(0.55, 0.08, r));
    col = mix(col, pureCore, smoothstep(0.10, 0.0, r));

    // Slight dithering to prevent dark gradient banding
    float dither = (ditherIGN(gl_FragCoord.xy) - 0.5) / 255.0;
    vec3 finalRgb = col * intensity + dither * edgeMask;

    gl_FragColor = vec4(max(finalRgb, 0.0), clamp(intensity, 0.0, 1.0));
  }
`;

const solarPhotosphereVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const solarPhotosphereFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCalm;
  uniform vec3 uStarColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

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

  void main() {
    float flow = uTime * 0.25 * mix(1.0, 0.0, uCalm);
    vec3 p = normalize(vLocalPos) * 4.5 + vec3(flow, -flow * 0.6, flow * 0.4);
    float gran = noise3(p) * 0.6 + noise3(p * 2.3) * 0.4;
    float mu = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
    float limb = pow(mu, 0.45);
    vec3 hotCenter = vec3(1.0, 0.98, 0.93) * 1.45;
    vec3 plasma = uStarColor * (0.95 + gran * 0.65);
    vec3 col = mix(plasma * 0.72, hotCenter, limb * (0.55 + gran * 0.45));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const solarCoronaVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const solarCoronaFragmentShader = /* glsl */ `
  uniform vec3 uStarColor;
  varying vec2 vUv;
  void main() {
    float r = length((vUv - 0.5) * 2.0);
    if (r >= 0.96) discard;
    float edgeMask = smoothstep(0.95, 0.28, r);
    float glow = (exp(-r * 6.5) * 0.55 + exp(-r * 2.8) * 0.14) * edgeMask;
    gl_FragColor = vec4(uStarColor * glow * 1.1, clamp(glow, 0.0, 1.0));
  }
`;

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDarkness: { value: 0.24 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uDarkness;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      float dist = length((vUv - 0.5) * vec2(1.15, 1.0));
      float vig = smoothstep(0.45, 1.15, dist);
      tex.rgb *= 1.0 - vig * uDarkness;
      gl_FragColor = tex;
    }
  `,
};

function lerpVec3(out: THREE.Vector3, a: [number, number, number], b: [number, number, number], t: number) {
  out.set(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

interface PlanetMeshEntry {
  group: THREE.Group;
  sphere: THREE.Mesh;
  atmosphereMesh: THREE.Mesh;
  atmosphereMat: THREE.ShaderMaterial;
  mat: THREE.MeshPhysicalMaterial;
  uniforms: DissolveUniforms;
  ringMesh?: THREE.Mesh;
  orbitTrack: THREE.Mesh;
  config: GalaxyPlanet;
  texturesLoaded: boolean;
  seed: number;
}

interface SolarClusterEntry {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coronaMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  orbitRings: THREE.Mesh[];
  satellites: Array<{ mesh: THREE.Mesh; radius: number; speed: number; phase: number; tilt: number }>;
  config: SolarSystemConfig;
}

export class BigBangEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private cosmicEnvMap: THREE.Texture;
  private flakesNormalMap: THREE.CanvasTexture;
  private macroNormalMap: THREE.CanvasTexture;
  private cubeRenderTarget: THREE.WebGLCubeRenderTarget;
  private cubeCamera: THREE.CubeCamera;
  private backdrop: DeepSpaceBackdrop;
  private galaxyField: GalaxyField;

  private particleGeometry!: THREE.BufferGeometry;
  private particleMaterial!: THREE.ShaderMaterial;
  private particlePoints!: THREE.Points;

  // Camera-facing Center Star shader plane (Hero Singularity & Big Crunch)
  private centerStarGeo!: THREE.PlaneGeometry;
  private centerStarMat!: THREE.ShaderMaterial;
  private centerStarMesh!: THREE.Mesh;

  // Central Star + Corona + Planets inside an active Solar System, anchored at that Star's world position
  private solarSystemRoot: THREE.Group;
  private starGroup: THREE.Group;
  private starCoreMat!: THREE.ShaderMaterial;
  private starCoronaMat!: THREE.ShaderMaterial;
  private starCoronaMesh!: THREE.Mesh;
  private starLight!: THREE.PointLight;
  private glbUpgradeAttempted = false;

  // Invisible hit spheres for clicking the 3 Galaxies in Level-1 Deep Field
  private galaxyHitGroup: THREE.Group;
  private galaxyHitMeshes: THREE.Mesh[] = [];

  // Level-2 Solar System Clusters per Galaxy (anchored at each Galaxy's world center)
  private solarClusterGroup: THREE.Group;
  private solarClusterSets: Map<GalaxyId, { container: THREE.Group; entries: SolarClusterEntry[] }> = new Map();

  // Level-3/4 Orbiting Photoscanned Clearcoat Planets per Solar System ("galaxyId:systemId")
  private solarGroup: THREE.Group;
  private systemPlanetSets: Map<string, { container: THREE.Group; entries: PlanetMeshEntry[] }> = new Map();
  private activeGalaxyId: GalaxyId = 'career';
  private activeSystemKey = 'career:karuyaki';
  private explorerGalaxyId: GalaxyId | null = null;
  private explorerSystemId: string | null = null;
  private explorerPlanetId: string | null = null;
  private galaxyClusterBlend = 0;
  private solarSystemBlend = 0;
  private explorerBlend = 0;

  private crunchCoreMesh!: THREE.Mesh;
  private crunchCoreMat!: THREE.MeshBasicMaterial;

  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2(0, 0);
  private smoothMouse = new THREE.Vector2(0, 0);

  // Right-click drag orbit controls
  private isRightDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private targetOrbitYaw = 0;
  private targetOrbitPitch = 0;
  private orbitYaw = 0;
  private orbitPitch = 0;

  private targetProgress = 0;
  private currentProgress = 0;
  private warpIntensity = 0;
  private isHoldingCrunch = false;
  private holdCharge = 0;
  private releaseBurst = 0;
  private calmMode = false;

  private hoveredTarget: HoverTarget = null;

  private clock = new THREE.Clock();
  private rafId = 0;
  private frameIndex = 0;
  private resizeObserver: ResizeObserver | null = null;
  private hadGalaxiesProjected = false;
  private hadSolarSystemsProjected = false;
  private hadPlanetsProjected = false;

  private camPos = new THREE.Vector3(0, 0, 4.0);
  private camLook = new THREE.Vector3(0, 0, 0);
  private prevCamPos = new THREE.Vector3(0, 0, 4.0);
  private bankRoll = 0;
  private camSpeed = 0;
  private starColor = new THREE.Color(0xf59e0b);

  private options: BigBangEngineOptions;

  constructor(options: BigBangEngineOptions) {
    this.options = options;
    this.container = options.container;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020208);
    this.scene.fog = new THREE.FogExp2(0x020208, 0.011);

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 320);
    this.camera.position.copy(this.camPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setClearColor(0x020208, 1);
    const isMobile = width < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    // Stage 1: Multi-layer parallax starfield, bright halos, Milky Way & ray-marched nebulae
    this.backdrop = new DeepSpaceBackdrop(isMobile);
    this.scene.add(this.backdrop.group);

    // Stage 2: 90k-particle Multi-Morphology Galaxies (Spiral, Barred, Irregular, Elliptical)
    const galaxySpecs: GalaxyFieldSpec[] = [
      ...GALAXIES.map((g) => ({
        id: g.id,
        morphology: g.morphology,
        seed: g.seed,
        center: g.center,
        tilt: g.tilt,
        radius: g.radius,
        arms: g.arms,
        armTightness: g.armTightness,
        starCount: g.starCount,
        gasDustCount: g.gasDustCount,
        coreTint: '#F59E0B',
        armTint: g.color,
        interactive: true,
      })),
      ...AMBIENT_GALAXIES,
    ];
    this.galaxyField = new GalaxyField(galaxySpecs, isMobile);
    this.scene.add(this.galaxyField.group);

    // Photoscanned & Clearcoat Flake material textures
    this.cosmicEnvMap = buildCosmicPMREM(this.renderer);
    this.flakesNormalMap = createFlakesNormalTexture();
    this.macroNormalMap = createMacroBasaltNormalTexture();

    // Real-time CubeCamera capturing dynamic reflections of starlight & particles
    this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.cubeCamera = new THREE.CubeCamera(0.2, 100, this.cubeRenderTarget);
    this.scene.add(this.cubeCamera);

    this.setupLights();

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(dpr);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.24, 0.9);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new ShaderPass(VignetteShader));
    this.composer.addPass(new OutputPass());

    this.solarSystemRoot = new THREE.Group();
    this.scene.add(this.solarSystemRoot);

    this.starGroup = new THREE.Group();
    this.solarSystemRoot.add(this.starGroup);

    this.galaxyHitGroup = new THREE.Group();
    this.scene.add(this.galaxyHitGroup);

    this.solarClusterGroup = new THREE.Group();
    this.scene.add(this.solarClusterGroup);

    this.solarGroup = new THREE.Group();
    this.solarSystemRoot.add(this.solarGroup);

    this.buildCenterStarBillboard();
    this.buildCentralStar();
    this.buildParticles();
    this.buildGalaxyHits();
    this.buildSolarClusters();
    this.buildAllGalaxySolarSystems();
    this.buildCrunchCore();

    this.bindEvents();
    this.animate();
  }

  private setupLights() {
    // Ultra-low deep-space ambient so the Central Sun creates crisp Day/Night sides
    const ambient = new THREE.AmbientLight(0x0b0e18, 0.14);
    this.scene.add(ambient);
  }

  private buildCenterStarBillboard() {
    this.centerStarGeo = new THREE.PlaneGeometry(3.0, 3.0);
    this.centerStarMat = new THREE.ShaderMaterial({
      vertexShader: centerStarVertexShader,
      fragmentShader: centerStarFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCalm: { value: 0 },
        uVisibility: { value: 1 },
      },
    });
    this.centerStarMesh = new THREE.Mesh(this.centerStarGeo, this.centerStarMat);
    this.centerStarMesh.frustumCulled = false;
    this.scene.add(this.centerStarMesh);
  }

  private buildCentralStar() {
    const coreGeo = new THREE.SphereGeometry(1.18, 48, 48);
    this.starCoreMat = new THREE.ShaderMaterial({
      vertexShader: solarPhotosphereVertexShader,
      fragmentShader: solarPhotosphereFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uCalm: { value: 0 },
        uStarColor: { value: new THREE.Color(0xf59e0b) },
      },
    });
    const coreMesh = new THREE.Mesh(coreGeo, this.starCoreMat);
    this.starGroup.add(coreMesh);

    const coronaGeo = new THREE.PlaneGeometry(7.2, 7.2);
    this.starCoronaMat = new THREE.ShaderMaterial({
      vertexShader: solarCoronaVertexShader,
      fragmentShader: solarCoronaFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uStarColor: { value: new THREE.Color(0xf59e0b) },
      },
    });
    this.starCoronaMesh = new THREE.Mesh(coronaGeo, this.starCoronaMat);
    this.starGroup.add(this.starCoronaMesh);

    // Dominant central starlight driving clear sunlit day & shadowed night hemispheres
    this.starLight = new THREE.PointLight(0xf59e0b, 155, 95, 1.35);
    this.starGroup.add(this.starLight);

    this.starGroup.scale.setScalar(0.001);
    this.starGroup.visible = false;
  }

  private buildGalaxyHits() {
    const hitGeo = new THREE.SphereGeometry(5.2, 16, 16);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    GALAXIES.forEach((g) => {
      const m = new THREE.Mesh(hitGeo, hitMat);
      m.position.set(...g.center);
      m.userData = { galaxyId: g.id };
      this.galaxyHitGroup.add(m);
      this.galaxyHitMeshes.push(m);
    });
  }

  private buildSolarClusters() {
    const coreGeo = new THREE.SphereGeometry(0.18, 28, 28);
    const coronaGeo = new THREE.PlaneGeometry(1.5, 1.5);
    const hitGeo = new THREE.SphereGeometry(1.5, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const satGeo = new THREE.SphereGeometry(0.055, 14, 14);

    GALAXIES.forEach((galaxy) => {
      const container = new THREE.Group();
      // Anchor cluster stars directly inside this Galaxy's real 3D coordinates & plane
      container.position.set(...galaxy.center);
      container.rotation.set(galaxy.tilt[0] * 0.22, galaxy.tilt[1] * 0.22, galaxy.tilt[2] * 0.22);
      const entries: SolarClusterEntry[] = [];

      galaxy.solarSystems.forEach((system, idx) => {
        const group = new THREE.Group();
        group.position.set(
          system.position[0] * 0.52,
          system.position[1] * 0.52,
          system.position[2] * 0.52
        );

        const starCol = new THREE.Color(system.accentHex);
        const coreMat = new THREE.ShaderMaterial({
          vertexShader: solarPhotosphereVertexShader,
          fragmentShader: solarPhotosphereFragmentShader,
          uniforms: {
            uTime: { value: idx * 3.1 },
            uCalm: { value: 0 },
            uStarColor: { value: starCol.clone() },
          },
        });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        group.add(coreMesh);

        const coronaMat = new THREE.ShaderMaterial({
          vertexShader: solarCoronaVertexShader,
          fragmentShader: solarCoronaFragmentShader,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uStarColor: { value: starCol.clone() },
          },
        });
        const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
        group.add(coronaMesh);

        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.userData = { galaxyId: galaxy.id, systemId: system.id };
        group.add(hitMesh);

        const orbitRings: THREE.Mesh[] = [];
        const satellites: SolarClusterEntry['satellites'] = [];

        system.planets.slice(0, 3).forEach((planet, pIdx) => {
          const r = 0.54 + pIdx * 0.28;
          const ringGeo = new THREE.RingGeometry(r - 0.009, r + 0.009, 64);
          const ringMat = new THREE.MeshBasicMaterial({
            color: planet.accentHex,
            transparent: true,
            opacity: 0.44,
            side: THREE.DoubleSide,
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.rotation.x = Math.PI * 0.42 + pIdx * 0.14;
          ringMesh.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.28;
          group.add(ringMesh);
          orbitRings.push(ringMesh);

          const satMat = new THREE.MeshBasicMaterial({ color: planet.accentHex });
          const satMesh = new THREE.Mesh(satGeo, satMat);
          group.add(satMesh);
          satellites.push({
            mesh: satMesh,
            radius: r,
            speed: 0.35 - pIdx * 0.08,
            phase: pIdx * 2.1 + idx,
            tilt: ringMesh.rotation.x,
          });
        });

        container.add(group);
        entries.push({
          group,
          coreMesh,
          coronaMesh,
          hitMesh,
          orbitRings,
          satellites,
          config: system,
        });
      });

      container.visible = galaxy.id === this.activeGalaxyId;
      this.solarClusterGroup.add(container);
      this.solarClusterSets.set(galaxy.id, { container, entries });
    });

    this.solarClusterGroup.visible = false;
  }

  private buildAllGalaxySolarSystems() {
    GALAXIES.forEach((galaxy) => {
      galaxy.solarSystems.forEach((system, sIdx) => {
        const container = new THREE.Group();
        const entries: PlanetMeshEntry[] = [];

        system.planets.forEach((cfg, idx) => {
          const group = new THREE.Group();
          const seed = (idx + 1) * 2.4 + (sIdx + 1) * 4.7 + galaxy.index.length * 3.1;
          const geo = new THREE.SphereGeometry(cfg.size, 64, 64);
          const { material: mat, uniforms } = createClearcoatFlakeMaterial({
            baseColor: 0xffffff,
            edgeColor: cfg.accentHex,
            macroNormalMap: this.macroNormalMap,
            flakesNormalMap: this.flakesNormalMap,
            envMap: this.cosmicEnvMap,
            envMapIntensity: 0.42,
            initialDissolve: 1.0,
            iridescence: 0.34,
            roughness: 0.44,
          });

          const sphere = new THREE.Mesh(geo, mat);
          sphere.userData = { galaxyId: galaxy.id, systemId: system.id, planetId: cfg.id };
          group.add(sphere);

          // Atmosphere rim scattering shell lit by the Central Sun
          const atmoGeo = new THREE.SphereGeometry(cfg.size * 1.15, 36, 36);
          const atmosphereMat = createAtmosphereMaterial(cfg.accentHex);
          const atmosphereMesh = new THREE.Mesh(atmoGeo, atmosphereMat);
          group.add(atmosphereMesh);

          let ringMesh: THREE.Mesh | undefined;
          if (cfg.hasRing) {
            const ringGeo = new THREE.RingGeometry(cfg.size * 1.42, cfg.size * 1.76, 64);
            const ringMat = new THREE.MeshBasicMaterial({
              color: cfg.ringColor,
              transparent: true,
              opacity: 0.42,
              side: THREE.DoubleSide,
            });
            ringMesh = new THREE.Mesh(ringGeo, ringMat);
            ringMesh.rotation.x = Math.PI * 0.42;
            ringMesh.rotation.y = 0.25;
            group.add(ringMesh);
          }

          const orbitGeo = new THREE.RingGeometry(cfg.orbitRadius - 0.014, cfg.orbitRadius + 0.014, 128);
          const orbitMat = new THREE.MeshBasicMaterial({
            color: 0xe2e8f0,
            transparent: true,
            opacity: 0.11,
            side: THREE.DoubleSide,
          });
          const orbitTrack = new THREE.Mesh(orbitGeo, orbitMat);
          orbitTrack.rotation.x = Math.PI / 2;
          container.add(orbitTrack);

          group.position.set(Math.cos(cfg.angle) * cfg.orbitRadius, 0, Math.sin(cfg.angle) * cfg.orbitRadius);
          container.add(group);
          entries.push({
            group,
            sphere,
            atmosphereMesh,
            atmosphereMat,
            mat,
            uniforms,
            ringMesh,
            orbitTrack,
            config: cfg,
            texturesLoaded: false,
            seed,
          });
        });

        const key = `${galaxy.id}:${system.id}`;
        container.visible = key === this.activeSystemKey;
        this.solarGroup.add(container);
        this.systemPlanetSets.set(key, { container, entries });
      });
    });

    this.solarGroup.scale.setScalar(0.001);
    this.solarGroup.visible = false;
  }

  private async tryUpgradeHeroPlanetWithGLB() {
    const loadedGeo = await loadOptionalArtifactGLB('/models/artifact.glb');
    if (!loadedGeo) return;
    const karuyakiSet = this.systemPlanetSets.get('career:karuyaki');
    const heroPlanet = karuyakiSet?.entries[0];
    if (!heroPlanet) return;
    heroPlanet.sphere.geometry.dispose();
    loadedGeo.scale(0.32, 0.32, 0.32);
    heroPlanet.sphere.geometry = loadedGeo;
  }

  private buildParticles() {
    const geometry = new THREE.BufferGeometry();
    const posSingularity = new Float32Array(PARTICLE_COUNT * 3);
    const posChaos = new Float32Array(PARTICLE_COUNT * 3);
    const posSolarDisk = new Float32Array(PARTICLE_COUNT * 3);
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

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const rand = Math.random();

      // 1. Singularity: crisp dense pinprick core
      const sTheta = Math.random() * Math.PI * 2;
      const sPhi = Math.acos(2 * Math.random() - 1);
      const sRad = Math.pow(Math.random(), 2.6) * 0.08;
      posSingularity[i3] = sRad * Math.sin(sPhi) * Math.cos(sTheta);
      posSingularity[i3 + 1] = sRad * Math.sin(sPhi) * Math.sin(sTheta);
      posSingularity[i3 + 2] = sRad * Math.cos(sPhi);

      // 2. Big Bang Chaos
      const cTheta = Math.random() * Math.PI * 2;
      const cPhi = Math.acos(2 * Math.random() - 1);
      const isShell = rand > 0.35;
      const cRad = isShell ? 4.2 + Math.random() * 6.5 : Math.random() * 4.5;
      const filament = Math.sin(cTheta * 5.0) * Math.cos(cPhi * 3.0) * 1.8;
      posChaos[i3] = (cRad + filament) * Math.sin(cPhi) * Math.cos(cTheta);
      posChaos[i3 + 1] = (cRad + filament) * Math.sin(cPhi) * Math.sin(cTheta) * 0.72;
      posChaos[i3 + 2] = (cRad + filament) * Math.cos(cPhi);

      // 3. Solar Protoplanetary Accretion Disk around Central Star (Explorer mode)
      const dRad = 2.4 + Math.pow(Math.random(), 0.9) * 11.5;
      const dAngle = Math.random() * Math.PI * 2;
      posSolarDisk[i3] = Math.cos(dAngle) * dRad;
      posSolarDisk[i3 + 1] = (Math.random() - 0.5) * (0.45 + dRad * 0.04);
      posSolarDisk[i3 + 2] = Math.sin(dAngle) * dRad;

      // 4. Deep Space Constellation backdrop
      const s2Theta = Math.random() * Math.PI * 2;
      const s2Phi = Math.acos(2 * Math.random() - 1);
      const s2Rad = 9.5 + Math.random() * 24.0;
      posConstellation[i3] = s2Rad * Math.sin(s2Phi) * Math.cos(s2Theta);
      posConstellation[i3 + 1] = s2Rad * Math.sin(s2Phi) * Math.sin(s2Theta) * 0.75;
      posConstellation[i3 + 2] = s2Rad * Math.cos(s2Phi) - 4.0;

      const col = palette[i % palette.length];
      colors[i3] = col.r;
      colors[i3 + 1] = col.g;
      colors[i3 + 2] = col.b;

      sizes[i] = 0.6 + Math.pow(Math.random(), 2.0) * 2.2;
      phases[i] = Math.random();
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(posSingularity, 3));
    geometry.setAttribute('aPosSingularity', new THREE.BufferAttribute(posSingularity, 3));
    geometry.setAttribute('aPosChaos', new THREE.BufferAttribute(posChaos, 3));
    geometry.setAttribute('aPosSolarDisk', new THREE.BufferAttribute(posSolarDisk, 3));
    geometry.setAttribute('aPosConstellation', new THREE.BufferAttribute(posConstellation, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.particleGeometry = geometry;

    this.particleMaterial = new THREE.ShaderMaterial({
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uExplorerBlend: { value: 0 },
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
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('click', this.handleClick);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button === 2) {
      this.isRightDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerUp = () => {
    if (this.isRightDragging) {
      this.isRightDragging = false;
      this.renderer.domElement.style.cursor = this.hoveredTarget ? 'pointer' : 'default';
    }
  };

  private handleResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.particleMaterial.uniforms.uPixelRatio.value = dpr;
    this.backdrop.setPixelRatio(dpr);
    this.galaxyField.setPixelRatio(dpr);
  };

  private handlePointerMove = (e: PointerEvent) => {
    this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (this.isRightDragging) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.targetOrbitYaw -= dx * 0.0055;
      this.targetOrbitPitch = Math.max(-0.65, Math.min(0.65, this.targetOrbitPitch + dy * 0.0045));
    }
  };

  private handleClick = () => {
    if (!this.hoveredTarget) return;
    if (this.hoveredTarget.kind === 'galaxy') {
      this.options.onGalaxyClick(this.hoveredTarget.id);
    } else if (this.hoveredTarget.kind === 'system') {
      this.options.onSolarSystemClick(this.hoveredTarget.galaxyId, this.hoveredTarget.systemId);
    } else {
      this.options.onPlanetClick(
        this.hoveredTarget.galaxyId,
        this.hoveredTarget.systemId,
        this.hoveredTarget.planetId
      );
    }
  };

  public setProgress(p: number) {
    this.targetProgress = Math.max(0, Math.min(1, p));
  }

  private ensureSystemPlanetTexturesLoaded(systemKey: string) {
    const set = this.systemPlanetSets.get(systemKey);
    if (!set) return;

    set.entries.forEach((entry) => {
      if (entry.texturesLoaded) return;
      entry.texturesLoaded = true;
      const { map, roughnessMap } = createPlanetSurfaceTextures(entry.seed, entry.config.accentHex);
      entry.mat.map = map;
      entry.mat.roughnessMap = roughnessMap;
      entry.mat.needsUpdate = true;
    });

    if (
      systemKey === 'career:karuyaki' &&
      !this.glbUpgradeAttempted &&
      window.location.search.includes('customGlb')
    ) {
      this.glbUpgradeAttempted = true;
      void this.tryUpgradeHeroPlanetWithGLB();
    }
  }

  private getSystemWorldPosition(galaxyId: GalaxyId, systemId: string, out = new THREE.Vector3()): THREE.Vector3 {
    const galaxy = GALAXIES.find((g) => g.id === galaxyId) ?? GALAXIES[1];
    const sys = galaxy.solarSystems.find((s) => s.id === systemId) ?? galaxy.solarSystems[0];
    const local = new THREE.Vector3(
      sys.position[0] * 0.52,
      sys.position[1] * 0.52,
      sys.position[2] * 0.52
    );
    const euler = new THREE.Euler(galaxy.tilt[0] * 0.22, galaxy.tilt[1] * 0.22, galaxy.tilt[2] * 0.22);
    local.applyEuler(euler);
    return out.set(
      galaxy.center[0] + local.x,
      galaxy.center[1] + local.y,
      galaxy.center[2] + local.z
    );
  }

  public setExplorerState(galaxyId: GalaxyId | null, systemId: string | null, planetId: string | null) {
    this.explorerGalaxyId = galaxyId;
    this.explorerSystemId = systemId;
    this.explorerPlanetId = planetId;

    if (galaxyId) {
      this.activeGalaxyId = galaxyId;
      this.solarClusterSets.forEach((set, id) => {
        set.container.visible = id === galaxyId;
      });
    }

    if (galaxyId && systemId) {
      const key = `${galaxyId}:${systemId}`;
      this.activeSystemKey = key;
      this.ensureSystemPlanetTexturesLoaded(key);
      this.systemPlanetSets.forEach((set, k) => {
        set.container.visible = k === key;
      });
      // Anchor the active Solar System at that Star's real world coordinates inside its Galaxy
      this.getSystemWorldPosition(galaxyId, systemId, this.solarSystemRoot.position);
    }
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
    this.centerStarMat.uniforms.uCalm.value = calm ? 1.0 : 0.0;
    this.starCoreMat.uniforms.uCalm.value = calm ? 1.0 : 0.0;
    this.solarClusterSets.forEach((set) => {
      set.entries.forEach((entry) => {
        const mat = entry.coreMesh.material as THREE.ShaderMaterial;
        if (mat.uniforms?.uCalm) mat.uniforms.uCalm.value = calm ? 1.0 : 0.0;
      });
    });
    this.backdrop.setCalmMode(calm);
    this.galaxyField.setCalmMode(calm);
    this.bloomPass.strength = calm ? 0.2 : 0.38;
  }

  private updateCamera(p: number, t: number) {
    const keyframes: { at: number; pos: [number, number, number]; look: [number, number, number]; fov: number }[] = [
      { at: 0.0, pos: [0, 0, 4.0], look: [0, 0, 0], fov: 42 },           // 01A: Hero Singularity
      { at: 0.12, pos: [0, 0.9, 13.8], look: [0, 0, 0], fov: 52 },        // 01B: Big Bang Blast
      { at: 0.22, pos: [0, 3.0, 34.5], look: [0, 0.2, -5.0], fov: 45 },   // 02A: Zoomed-Out Level-1 Galaxy Cluster Deep Field
      { at: 0.48, pos: [0, 3.0, 34.5], look: [0, 0.2, -5.0], fov: 45 },   // 02B: Dwell/Stop cleanly at Galaxy Cluster (no auto-career)
      { at: 0.62, pos: [0, 1.4, 21.0], look: [0, 0, -2.0], fov: 46 },     // 04-05: Deep space flight past Bento & Memories
      { at: 0.89, pos: [0, 0.2, 10.8], look: [0, 0, 0], fov: 45 },        // 06: Big Crunch focus
      { at: 1.0, pos: [0, -1.2, 16.0], look: [0, -1.0, 0], fov: 45 },     // 07: Contact Horizon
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

    const activeGalaxy = GALAXIES.find((g) => g.id === this.activeGalaxyId) ?? GALAXIES[1];
    const [gx, gy, gz] = activeGalaxy.center;
    const bankSide = THREE.MathUtils.clamp(-gx * 0.025, -0.38, 0.38);

    // Level 2: Spacecraft plunges deep INSIDE activeGalaxy's tilted spiral arms (galaxy fills viewport!)
    if (this.galaxyClusterBlend > 0.005) {
      const smoothCluster =
        this.galaxyClusterBlend * this.galaxyClusterBlend * (3 - 2 * this.galaxyClusterBlend);
      const approachArc = Math.sin(Math.PI * smoothCluster);
      const clusterPos = new THREE.Vector3(
        gx + Math.sin(bankSide) * 8.2 + (gx >= 0 ? -1 : 1) * approachArc * 1.4,
        gy + 1.85 + approachArc * 0.75,
        gz + Math.cos(bankSide) * 9.2
      );
      const clusterLook = new THREE.Vector3(gx, gy - 0.18, gz);
      this.camPos.lerp(clusterPos, smoothCluster);
      this.camLook.lerp(clusterLook, smoothCluster);
    }

    // Level 3/4: Dive directly into the active Star's real world coordinates inside that Galaxy
    if (this.solarSystemBlend > 0.005) {
      const smoothSolar =
        this.solarSystemBlend * this.solarSystemBlend * (3 - 2 * this.solarSystemBlend);
      const sunWorld = this.solarSystemRoot.position;
      const targetPos = new THREE.Vector3(
        sunWorld.x + Math.sin(bankSide) * 3.2,
        sunWorld.y + 3.0,
        sunWorld.z + 18.8
      );
      const targetLook = new THREE.Vector3(sunWorld.x, sunWorld.y - 0.25, sunWorld.z);

      if (this.explorerGalaxyId && this.explorerSystemId && this.explorerPlanetId) {
        const set = this.systemPlanetSets.get(`${this.explorerGalaxyId}:${this.explorerSystemId}`);
        const match = set?.entries.find((e) => e.config.id === this.explorerPlanetId);
        if (match) {
          const pWorld = new THREE.Vector3();
          match.group.getWorldPosition(pWorld);
          const relP = pWorld.clone().sub(sunWorld);
          const radial = relP.clone().setY(0);
          if (radial.lengthSq() < 0.001) radial.set(1, 0, 0);
          radial.normalize();
          const side = new THREE.Vector3(-radial.z, 0, radial.x);
          targetPos
            .copy(sunWorld)
            .addScaledVector(relP, 0.55)
            .addScaledVector(radial, 4.4)
            .addScaledVector(side, 9.8);
          targetPos.y = pWorld.y + 1.55;
          targetLook.copy(sunWorld).addScaledVector(relP, 0.55);
          targetLook.y = pWorld.y - 0.25;
        }
      }

      this.camPos.lerp(targetPos, smoothSolar);
      this.camLook.lerp(targetLook, smoothSolar);
    }

    // Rotate camera around look target ONLY via Right-Click + Drag (no passive mouse wobble)
    const offset = this.camPos.clone().sub(this.camLook);
    const euler = new THREE.Euler(this.orbitPitch, this.orbitYaw, 0, 'YXZ');
    offset.applyEuler(euler);
    this.camera.position.copy(this.camLook).add(offset);
    this.camera.lookAt(this.camLook);

    // Spacecraft lateral cockpit roll & speed rush FOV during curved fly-in/out
    const dxCam = this.camera.position.x - this.prevCamPos.x;
    const stepDist = this.camera.position.distanceTo(this.prevCamPos);
    this.camSpeed += (stepDist - this.camSpeed) * 0.22;
    this.prevCamPos.copy(this.camera.position);

    const targetRoll = this.calmMode ? 0 : THREE.MathUtils.clamp(-dxCam * 0.42, -0.14, 0.14);
    this.bankRoll += (targetRoll - this.bankRoll) * 0.12;
    if (Math.abs(this.bankRoll) > 0.0005) {
      this.camera.rotateZ(this.bankRoll);
    }

    const fovRush = this.calmMode ? 0 : Math.min(9.5, this.camSpeed * 11.0);
    const targetFov =
      a.fov +
      (b.fov - a.fov) * smoothT +
      fovRush +
      this.solarSystemBlend * 1.5 +
      this.holdCharge * 8.0 * (1 - this.explorerBlend);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * 0.12;
      this.camera.updateProjectionMatrix();
    }

    if (!this.calmMode) {
      this.particlePoints.rotation.z = Math.sin(t * 0.15) * 0.025;
    }
  }

  private updateMultiGalaxyProjection(p: number) {
    // Visible throughout the zoomed-out Level-1 Deep Field (0.18 -> 0.54) when NOT inside Explorer
    const show =
      THREE.MathUtils.smoothstep(p, 0.17, 0.22) *
      (1 - THREE.MathUtils.smoothstep(p, 0.49, 0.56)) *
      (1 - this.explorerBlend);

    this.galaxyHitGroup.visible = show > 0.15;

    if (show <= 0.2) {
      if (this.hadGalaxiesProjected) {
        this.hadGalaxiesProjected = false;
        this.options.onGalaxiesProject([]);
      }
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const worldVec = new THREE.Vector3();

    const projected: ProjectedNode[] = GALAXIES.map((g) => {
      worldVec.set(...g.center);
      worldVec.project(this.camera);
      return {
        id: g.id,
        x: (worldVec.x * 0.5 + 0.5) * width,
        y: (-worldVec.y * 0.5 + 0.5) * height,
        visible: worldVec.z < 1 && show > 0.25,
        scale: show,
      };
    });

    this.hadGalaxiesProjected = true;
    this.options.onGalaxiesProject(projected);
  }

  private updateSolarClusterAndProjection(t: number) {
    const clusterVis = this.galaxyClusterBlend;
    const deepFieldPreview =
      THREE.MathUtils.smoothstep(this.currentProgress, 0.16, 0.21) *
      (1 - THREE.MathUtils.smoothstep(this.currentProgress, 0.49, 0.56)) *
      (1 - this.explorerBlend);

    this.solarClusterGroup.visible = clusterVis > 0.02 || deepFieldPreview > 0.04;

    if (!this.solarClusterGroup.visible) {
      this.solarClusterSets.forEach((s) => {
        s.container.visible = false;
      });
      if (this.hadSolarSystemsProjected) {
        this.hadSolarSystemsProjected = false;
        this.options.onSolarSystemsProject([]);
      }
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const worldVec = new THREE.Vector3();
    const projected: ProjectedNode[] = [];
    const motionScale = this.calmMode ? 0.25 : 1.0;

    this.solarClusterSets.forEach((clusterSet, gId) => {
      const isActive = gId === this.activeGalaxyId;
      const weight = isActive
        ? Math.max(deepFieldPreview * 0.45, clusterVis)
        : deepFieldPreview * 0.45 * (1 - clusterVis);

      clusterSet.container.visible = weight > 0.015;
      if (!clusterSet.container.visible) return;

      const starScale = isActive
        ? THREE.MathUtils.lerp(0.42, 1.0, clusterVis) * Math.min(1, weight * 2.2)
        : 0.42 * Math.min(1, weight * 2.2);

      clusterSet.entries.forEach(({ group, coreMesh, coronaMesh, satellites, config }, idx) => {
        const floatY = Math.sin(t * 0.55 + idx * 1.9) * 0.09 * motionScale;
        group.position.set(
          config.position[0] * 0.52,
          config.position[1] * 0.52 + floatY,
          config.position[2] * 0.52
        );
        group.scale.setScalar(Math.max(0.001, starScale));

        const coreMat = coreMesh.material as THREE.ShaderMaterial;
        if (coreMat.uniforms?.uTime) coreMat.uniforms.uTime.value = t + idx * 2.5;
        coronaMesh.quaternion.copy(this.camera.quaternion);

        satellites.forEach((sat) => {
          const a = sat.phase + t * sat.speed * motionScale;
          sat.mesh.position.set(
            Math.cos(a) * sat.radius,
            Math.sin(a) * sat.radius * Math.cos(sat.tilt) * 0.25,
            Math.sin(a) * sat.radius
          );
        });

        if (isActive && clusterVis > 0.3) {
          group.getWorldPosition(worldVec);
          worldVec.project(this.camera);
          projected.push({
            id: config.id,
            x: (worldVec.x * 0.5 + 0.5) * width,
            y: (-worldVec.y * 0.5 + 0.5) * height,
            visible: worldVec.z < 1 && clusterVis > 0.32,
            scale: clusterVis,
          });
        }
      });
    });

    if (clusterVis > 0.3) {
      this.hadSolarSystemsProjected = true;
      this.options.onSolarSystemsProject(projected);
    } else if (this.hadSolarSystemsProjected) {
      this.hadSolarSystemsProjected = false;
      this.options.onSolarSystemsProject([]);
    }
  }

  private updateSolarSystemAndReflections(p: number, t: number) {
    // Active Solar System ONLY renders when a user selects a specific Solar System (e.g. Karuyaki inside Career)
    void p;
    const visibility = this.solarSystemBlend;

    this.solarSystemRoot.visible = visibility > 0.01;
    this.starGroup.visible = visibility > 0.01;
    this.solarGroup.visible = visibility > 0.02;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    const activeGalaxy = GALAXIES.find((g) => g.id === this.activeGalaxyId) ?? GALAXIES[1];
    const activeSystem =
      activeGalaxy.solarSystems.find((s) => `${activeGalaxy.id}:${s.id}` === this.activeSystemKey) ??
      activeGalaxy.solarSystems[0];

    this.starColor.lerp(new THREE.Color(activeSystem.accentHex), 0.12);
    if (this.starCoreMat?.uniforms?.uTime) {
      this.starCoreMat.uniforms.uTime.value = t;
    }
    this.starCoreMat?.uniforms?.uStarColor?.value?.copy(this.starColor);
    this.starCoronaMat?.uniforms?.uStarColor?.value?.copy(this.starColor);
    this.starCoronaMesh?.quaternion?.copy(this.camera.quaternion);
    this.starLight?.color?.copy(this.starColor);

    if (!this.solarGroup.visible) {
      if (this.hadPlanetsProjected) {
        this.hadPlanetsProjected = false;
        this.options.onPlanetsProject([]);
      }
      return;
    }

    this.starGroup.scale.setScalar(Math.max(0.001, visibility));
    this.solarGroup.scale.setScalar(Math.max(0.001, visibility));

    const activeSet = this.systemPlanetSets.get(this.activeSystemKey);
    if (!activeSet) return;

    const orbitSpeed = this.calmMode ? 0.012 : 0.045;
    const worldVec = new THREE.Vector3();
    const sunWorld = this.solarSystemRoot.position;
    const projected: ProjectedNode[] = [];

    activeSet.entries.forEach(({ group, uniforms, mat, config }) => {
      const a = config.angle + t * orbitSpeed * (12 / config.orbitRadius);
      group.position.set(
        Math.cos(a) * config.orbitRadius,
        Math.sin(t * 0.6 + config.angle) * 0.22,
        Math.sin(a) * config.orbitRadius
      );
      group.rotation.y += 0.004;

      uniforms.uTime.value = t;
      const isHovered =
        (this.hoveredTarget?.kind === 'planet' && this.hoveredTarget.planetId === config.id) ||
        this.explorerPlanetId === config.id;
      uniforms.uHover.value += ((isHovered ? 1.0 : 0.0) - uniforms.uHover.value) * 0.14;

      if (!this.calmMode && this.solarSystemBlend > 0.25) {
        mat.envMap = this.cubeRenderTarget.texture;
      } else {
        mat.envMap = this.cosmicEnvMap;
      }

      group.getWorldPosition(worldVec);
      const toPlanet = worldVec.clone().sub(this.camera.position);
      const planetDist = toPlanet.length() || 1;
      const toSun = sunWorld.clone().sub(this.camera.position);
      const sunDistSq = toSun.lengthSq();
      const projLen = toSun.dot(toPlanet) / planetDist;
      const closestToSunSq = Math.max(0, sunDistSq - projLen * projLen);
      const occludedBySun = planetDist * planetDist > sunDistSq && closestToSunSq < 1.35 * 1.35;

      worldVec.project(this.camera);

      projected.push({
        id: config.id,
        x: (worldVec.x * 0.5 + 0.5) * width,
        y: (-worldVec.y * 0.5 + 0.5) * height,
        visible: worldVec.z < 1 && visibility > 0.35 && !occludedBySun,
        scale: visibility,
      });
    });

    // Dynamic CubeCamera reflection capture from this Star's real world center every 4th frame
    if (!this.calmMode && this.frameIndex % 4 === 0 && visibility > 0.4) {
      this.solarGroup.visible = false;
      this.cubeCamera.position.copy(sunWorld);
      this.cubeCamera.update(this.renderer, this.scene);
      this.solarGroup.visible = true;
    }

    this.hadPlanetsProjected = true;
    this.options.onPlanetsProject(projected);
  }

  private updateRaycasting() {
    this.raycaster.setFromCamera(this.smoothMouse, this.camera);

    let nextHover: BigBangEngine['hoveredTarget'] = null;

    if (this.solarGroup.visible && this.solarSystemBlend > 0.25) {
      const activeSet = this.systemPlanetSets.get(this.activeSystemKey);
      if (activeSet) {
        const hits = this.raycaster.intersectObjects(
          activeSet.entries.map((e) => e.sphere),
          false
        );
        if (hits.length > 0) {
          const { galaxyId, systemId, planetId } = hits[0].object.userData as {
            galaxyId: GalaxyId;
            systemId: string;
            planetId: string;
          };
          nextHover = { kind: 'planet', galaxyId, systemId, planetId };
        }
      }
    } else if (this.solarClusterGroup.visible && this.galaxyClusterBlend > 0.25) {
      const clusterSet = this.solarClusterSets.get(this.activeGalaxyId);
      if (clusterSet) {
        const hits = this.raycaster.intersectObjects(
          clusterSet.entries.map((e) => e.hitMesh),
          false
        );
        if (hits.length > 0) {
          const { galaxyId, systemId } = hits[0].object.userData as { galaxyId: GalaxyId; systemId: string };
          nextHover = { kind: 'system', galaxyId, systemId };
        }
      }
    } else if (this.galaxyHitGroup.visible) {
      const hits = this.raycaster.intersectObjects(this.galaxyHitMeshes, false);
      if (hits.length > 0) {
        const { galaxyId } = hits[0].object.userData as { galaxyId: GalaxyId };
        nextHover = { kind: 'galaxy', id: galaxyId };
      }
    }

    const prev = this.hoveredTarget;
    const sameHover =
      prev?.kind === nextHover?.kind &&
      (prev === null ||
        nextHover === null ||
        (prev.kind === 'galaxy' && nextHover.kind === 'galaxy' && prev.id === nextHover.id) ||
        (prev.kind === 'system' &&
          nextHover.kind === 'system' &&
          prev.galaxyId === nextHover.galaxyId &&
          prev.systemId === nextHover.systemId) ||
        (prev.kind === 'planet' &&
          nextHover.kind === 'planet' &&
          prev.galaxyId === nextHover.galaxyId &&
          prev.systemId === nextHover.systemId &&
          prev.planetId === nextHover.planetId));

    this.hoveredTarget = nextHover;
    if (!sameHover) {
      this.options.onHoverChange?.(nextHover);
    }
    if (!this.isRightDragging) {
      this.renderer.domElement.style.cursor = nextHover ? 'pointer' : 'default';
    }
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    this.frameIndex += 1;
    const t = this.clock.getElapsedTime();

    // Smooth inertial scroll & flight warp streaks during rapid travel
    const prevProgress = this.currentProgress;
    this.currentProgress += (this.targetProgress - this.currentProgress) * 0.075;

    const targetCluster = this.explorerGalaxyId && !this.explorerSystemId ? 1.0 : 0.0;
    const targetSolar = this.explorerGalaxyId && this.explorerSystemId ? 1.0 : 0.0;
    const clusterLerp = targetCluster < this.galaxyClusterBlend ? 0.22 : 0.085;
    this.galaxyClusterBlend += (targetCluster - this.galaxyClusterBlend) * clusterLerp;
    this.solarSystemBlend += (targetSolar - this.solarSystemBlend) * 0.095;
    this.explorerBlend = Math.min(1.0, Math.max(this.galaxyClusterBlend, this.solarSystemBlend));

    const scrollDelta = Math.abs(this.currentProgress - prevProgress);

    this.smoothMouse.lerp(this.mouse, 0.14);
    this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * 0.12;
    this.orbitPitch += (this.targetOrbitPitch - this.orbitPitch) * 0.12;

    const targetHold = this.isHoldingCrunch ? 1.0 : 0.0;
    this.holdCharge += (targetHold - this.holdCharge) * 0.08;
    this.releaseBurst *= 0.91;

    this.particlePoints.visible = this.explorerBlend < 0.96;
    this.particleMaterial.uniforms.uTime.value = t;
    this.particleMaterial.uniforms.uProgress.value = this.currentProgress;
    this.particleMaterial.uniforms.uExplorerBlend.value = this.explorerBlend;
    this.particleMaterial.uniforms.uHoldCharge.value = this.holdCharge;
    this.particleMaterial.uniforms.uReleaseBurst.value = this.releaseBurst;
    this.particleMaterial.uniforms.uMouse.value.copy(this.smoothMouse);

    const crunchVis =
      THREE.MathUtils.smoothstep(this.currentProgress, 0.84, 0.91) *
      (1 - THREE.MathUtils.smoothstep(this.currentProgress, 0.94, 0.99)) *
      (1 - this.explorerBlend);
    this.crunchCoreMesh.visible = crunchVis > 0.005;
    this.crunchCoreMat.opacity = crunchVis;
    this.crunchCoreMesh.scale.setScalar(0.6 + this.holdCharge * 1.4);

    this.updateCamera(this.currentProgress, t);

    const rawWarp = Math.min(
      1.0,
      (scrollDelta * 95.0 + Math.max(0, this.camSpeed - 0.08) * 0.95) * (this.calmMode ? 0 : 1)
    );
    this.warpIntensity += (rawWarp - this.warpIntensity) * 0.18;

    // Center Star shader billboard: visible cleanly at Hero Singularity (0%) and Big Crunch, always facing camera
    const heroStarVis = (1 - THREE.MathUtils.smoothstep(this.currentProgress, 0.01, 0.11)) * (1 - this.explorerBlend);
    const crunchStarVis = crunchVis * (0.45 + this.holdCharge * 0.55);
    const starVis = Math.max(heroStarVis, crunchStarVis);
    this.centerStarMesh.visible = starVis > 0.005;
    if (this.centerStarMesh.visible) {
      this.centerStarMesh.quaternion.copy(this.camera.quaternion);
      this.centerStarMesh.scale.setScalar(heroStarVis > crunchStarVis ? 1.0 : 1.6 + this.holdCharge * 0.8);
      this.centerStarMat.uniforms.uTime.value = t;
      this.centerStarMat.uniforms.uVisibility.value = starVis;
    }

    // Pass orbit rotation & fast-travel warp streak factor to backdrop
    this.backdrop.update(
      t,
      this.currentProgress,
      new THREE.Vector2(this.orbitYaw * 0.6, this.orbitPitch * 0.6),
      this.camera.position,
      this.warpIntensity,
      this.explorerBlend
    );

    const galaxyFormation = Math.max(
      THREE.MathUtils.smoothstep(this.currentProgress, 0.08, 0.175),
      this.explorerBlend
    );
    const galaxyVisibility =
      (1 - THREE.MathUtils.smoothstep(this.currentProgress, 0.54, 0.65)) *
      (1 - this.solarSystemBlend * 0.92) *
      (1 - this.galaxyClusterBlend * 0.25);
    this.galaxyField.update(t, galaxyFormation, galaxyVisibility);

    this.updateRaycasting();
    this.updateMultiGalaxyProjection(this.currentProgress);
    this.updateSolarClusterAndProjection(t);
    this.updateSolarSystemAndReflections(this.currentProgress, t);

    this.composer.render();
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('click', this.handleClick);

    this.backdrop.dispose();
    this.galaxyField.dispose();
    this.centerStarGeo.dispose();
    this.centerStarMat.dispose();
    this.particleGeometry.dispose();
    this.particleMaterial.dispose();
    this.galaxyHitMeshes.forEach((m) => m.geometry.dispose());
    this.solarClusterSets.forEach((set) => {
      set.entries.forEach(({ coreMesh, coronaMesh, hitMesh, orbitRings, satellites }) => {
        coreMesh.geometry.dispose();
        (coreMesh.material as THREE.Material).dispose();
        coronaMesh.geometry.dispose();
        (coronaMesh.material as THREE.Material).dispose();
        hitMesh.geometry.dispose();
        orbitRings.forEach((r) => {
          r.geometry.dispose();
          (r.material as THREE.Material).dispose();
        });
        satellites.forEach((s) => {
          s.mesh.geometry.dispose();
          (s.mesh.material as THREE.Material).dispose();
        });
      });
    });
    this.systemPlanetSets.forEach((set) => {
      set.entries.forEach(({ sphere, atmosphereMesh, atmosphereMat, mat, orbitTrack, ringMesh }) => {
        sphere.geometry.dispose();
        atmosphereMesh.geometry.dispose();
        atmosphereMat.dispose();
        mat.map?.dispose();
        mat.roughnessMap?.dispose();
        mat.dispose();
        orbitTrack.geometry.dispose();
        ringMesh?.geometry.dispose();
      });
    });
    this.crunchCoreMesh.geometry.dispose();
    this.crunchCoreMat.dispose();

    this.cosmicEnvMap.dispose();
    this.flakesNormalMap.dispose();
    this.macroNormalMap.dispose();
    this.cubeRenderTarget.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
