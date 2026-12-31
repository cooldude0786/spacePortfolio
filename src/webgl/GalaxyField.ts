import * as THREE from 'three';

export type GalaxyMorphology = 'spiral' | 'barred' | 'elliptical' | 'irregular';

export interface GalaxyFieldSpec {
  id: string;
  morphology: GalaxyMorphology;
  seed: number;
  center: [number, number, number];
  tilt: [number, number, number];
  radius: number;
  arms: number;
  armTightness: number;
  starCount: number;
  gasDustCount: number;
  coreTint: string;
  armTint: string;
  interactive: boolean;
}

const galaxyStarVertexShader = /* glsl */ `
  attribute vec3 aGalaxyCenter;
  attribute vec4 aGalaxyQuat;
  attribute vec3 aLocalPos;
  attribute vec3 aBlastPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aBrightness;
  attribute float aOrbitSpeed;

  uniform float uTime;
  uniform float uFormation;   // 0 = Big Bang chaos, 1 = condensed galaxy field
  uniform float uVisibility;  // fade when inside Solar Explorer or past Big Crunch
  uniform float uCalm;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  vec3 rotateQuat(vec4 q, vec3 v) {
    vec3 t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
  }

  vec3 rotateY(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float motion = mix(1.0, 0.0, uCalm);

    // Infinite slow differential Keplerian rotation inside each galaxy's local plane
    vec3 spunLocal = rotateY(aLocalPos, uTime * aOrbitSpeed * motion);
    vec3 worldGalaxyPos = aGalaxyCenter + rotateQuat(aGalaxyQuat, spunLocal);

    vec3 pos = mix(aBlastPos, worldGalaxyPos, uFormation);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(-mvPos.z, 2.5);
    gl_PointSize = clamp(aSize * uPixelRatio * (27.0 / dist), 0.85, 9.5);

    vColor = aColor;
    vAlpha = aBrightness * uFormation * uVisibility;
  }
`;

const galaxyStarFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  float ditherIGN(vec2 fragCoord) {
    return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    if (vAlpha <= 0.003) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d >= 0.49) discard;

    // Soft round star core + airy sub-pixel falloff
    float core = exp(-d * d * 28.0);
    float disc = smoothstep(0.49, 0.08, d);
    float intensity = mix(disc * 0.55, core, 0.72);

    float dither = (ditherIGN(gl_FragCoord.xy) - 0.5) / 255.0;
    vec3 col = mix(vColor, vec3(1.0), core * 0.35) + dither;
    gl_FragColor = vec4(max(col, 0.0), clamp(intensity * vAlpha, 0.0, 1.0));
  }
`;

const galaxyGasDustVertexShader = /* glsl */ `
  attribute vec3 aGalaxyCenter;
  attribute vec4 aGalaxyQuat;
  attribute vec3 aLocalPos;
  attribute vec3 aBlastPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aOrbitSpeed;

  uniform float uTime;
  uniform float uFormation;
  uniform float uVisibility;
  uniform float uCalm;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  vec3 rotateQuat(vec4 q, vec3 v) {
    vec3 t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
  }

  vec3 rotateY(vec3 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  }

  void main() {
    float motion = mix(1.0, 0.0, uCalm);
    vec3 spunLocal = rotateY(aLocalPos, uTime * aOrbitSpeed * motion);
    vec3 worldGalaxyPos = aGalaxyCenter + rotateQuat(aGalaxyQuat, spunLocal);
    vec3 pos = mix(aBlastPos, worldGalaxyPos, uFormation);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(-mvPos.z, 3.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (38.0 / dist), 2.0, 48.0);

    vColor = aColor;
    vAlpha = aAlpha * uFormation * uVisibility;
  }
`;

const galaxyGasDustFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d >= 0.49) discard;

    float soft = exp(-d * d * 9.0) * smoothstep(0.49, 0.08, d);
    gl_FragColor = vec4(vColor, soft * vAlpha);
  }
`;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u1 = Math.max(1e-6, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Generates multi-morphology GPU particle galaxies (spiral, barred spiral,
 * elliptical, irregular) with blackbody color temperatures, pink H-II knots,
 * dark dust extinction lanes, and soft volumetric gas haze.
 */
export class GalaxyField {
  public readonly group: THREE.Group;

  private starGeo!: THREE.BufferGeometry;
  private starMat!: THREE.ShaderMaterial;
  private gasGlowGeo!: THREE.BufferGeometry;
  private gasGlowMat!: THREE.ShaderMaterial;
  private dustGeo!: THREE.BufferGeometry;
  private dustMat!: THREE.ShaderMaterial;

  constructor(specs: GalaxyFieldSpec[], isMobile: boolean) {
    this.group = new THREE.Group();
    const lod = isMobile ? 0.42 : 1.0;

    const scaledSpecs = specs.map((s) => ({
      ...s,
      starCount: Math.round(s.starCount * lod),
      gasDustCount: Math.round(s.gasDustCount * lod),
    }));

    this.buildGasAndDustPass(scaledSpecs);
    this.buildStarPass(scaledSpecs);
  }

  private buildStarPass(specs: GalaxyFieldSpec[]) {
    const totalStars = specs.reduce((acc, s) => acc + s.starCount, 0);

    const galaxyCenter = new Float32Array(totalStars * 3);
    const galaxyQuat = new Float32Array(totalStars * 4);
    const localPos = new Float32Array(totalStars * 3);
    const blastPos = new Float32Array(totalStars * 3);
    const colors = new Float32Array(totalStars * 3);
    const sizes = new Float32Array(totalStars);
    const brightness = new Float32Array(totalStars);
    const orbitSpeed = new Float32Array(totalStars);

    const hIIPink = new THREE.Color('#F472B6');
    const hIIRose = new THREE.Color('#FB7185');
    const warmOld = new THREE.Color('#FDE68A');
    const amberBulge = new THREE.Color('#F59E0B');
    const coolYoung = new THREE.Color('#7DD3FC');
    const deepBlueArm = new THREE.Color('#3B82F6');
    const whiteStar = new THREE.Color('#F8FAFC');

    let cursor = 0;

    specs.forEach((spec) => {
      const rand = mulberry32(spec.seed);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...spec.tilt));
      const coreCol = new THREE.Color(spec.coreTint).lerp(amberBulge, 0.55);
      const armCol = new THREE.Color(spec.armTint).lerp(coolYoung, 0.45);

      // Seed irregular star-forming clumps if morphology === 'irregular'
      const clumps = Array.from({ length: 7 }, () => ({
        x: (rand() - 0.5) * spec.radius * 1.15,
        y: (rand() - 0.5) * spec.radius * 0.35,
        z: (rand() - 0.5) * spec.radius * 1.15,
        spread: 0.45 + rand() * 0.9,
        isHII: rand() < 0.35,
      }));

      for (let i = 0; i < spec.starCount; i++) {
        const idx = cursor++;
        const i3 = idx * 3;
        const i4 = idx * 4;

        galaxyCenter[i3] = spec.center[0];
        galaxyCenter[i3 + 1] = spec.center[1];
        galaxyCenter[i3 + 2] = spec.center[2];

        galaxyQuat[i4] = q.x;
        galaxyQuat[i4 + 1] = q.y;
        galaxyQuat[i4 + 2] = q.z;
        galaxyQuat[i4 + 3] = q.w;

        let lx = 0;
        let ly = 0;
        let lz = 0;
        let rNorm = 0;
        const col = new THREE.Color();
        let ptSize = 1.0;
        let ptBright = 0.5;

        if (spec.morphology === 'elliptical') {
          // 3D Hernquist / de Vaucouleurs spheroid with bright concentrated warm core
          const u = rand();
          const r = spec.radius * 0.78 * Math.pow(u, 2.35);
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          lx = r * Math.sin(phi) * Math.cos(theta) * 1.32;
          ly = r * Math.sin(phi) * Math.sin(theta) * 0.68;
          lz = r * Math.cos(phi) * 0.96;
          rNorm = Math.min(1, r / spec.radius);

          col.copy(warmOld).lerp(amberBulge, rNorm * 0.55 + rand() * 0.25);
          if (rand() < 0.22) col.lerp(whiteStar, 0.55);
          ptSize = 0.5 + Math.pow(rand(), 2.4) * 1.35;
          ptBright = (1.0 - rNorm * 0.68) * (0.34 + rand() * 0.48);
        } else if (spec.morphology === 'irregular') {
          // Asymmetric starburst clumps + tidal filaments + pink H-II nurseries
          const p = rand();
          if (p < 0.66) {
            const c = clumps[Math.floor(rand() * clumps.length)];
            lx = c.x + gaussian(rand) * c.spread * 0.78;
            ly = c.y + gaussian(rand) * (c.spread * 0.32);
            lz = c.z + gaussian(rand) * c.spread * 0.78;
            rNorm = Math.min(1, Math.hypot(lx, lz) / spec.radius);

            if (c.isHII && rand() < 0.55) {
              col.copy(hIIPink).lerp(hIIRose, rand());
              ptSize = 0.85 + rand() * 1.45;
              ptBright = 0.52 + rand() * 0.42;
            } else {
              col.copy(armCol).lerp(whiteStar, rand() * 0.5);
              ptSize = 0.5 + Math.pow(rand(), 2.1) * 1.35;
              ptBright = 0.36 + rand() * 0.52;
            }
          } else {
            // Diffuse underlying irregular halo
            const ang = rand() * Math.PI * 2;
            const r = Math.pow(rand(), 0.9) * spec.radius;
            lx = Math.cos(ang) * r + gaussian(rand) * 0.55;
            ly = gaussian(rand) * (spec.radius * 0.14);
            lz = Math.sin(ang) * r * 0.8 + gaussian(rand) * 0.55;
            rNorm = Math.min(1, r / spec.radius);
            col.copy(coreCol).lerp(armCol, rNorm);
            ptSize = 0.45 + rand() * 0.95;
            ptBright = 0.22 + rand() * 0.32;
          }
        } else {
          // Grand-Design Spiral OR Barred Spiral
          const isBarred = spec.morphology === 'barred';
          const role = rand();

          if (role < 0.24) {
            // Central 3D Bulge (radiant old blackbody stars)
            const r = Math.pow(rand(), 2.25) * spec.radius * 0.24;
            const theta = rand() * Math.PI * 2;
            const phi = Math.acos(2 * rand() - 1);
            lx = r * Math.sin(phi) * Math.cos(theta) * (isBarred ? 1.48 : 1.08);
            ly = r * Math.sin(phi) * Math.sin(theta) * 0.52;
            lz = r * Math.cos(phi);
            rNorm = r / spec.radius;

            col.copy(whiteStar).lerp(coreCol, 0.42 + rand() * 0.45);
            ptSize = 0.55 + Math.pow(rand(), 2.2) * 1.45;
            ptBright = 0.58 + rand() * 0.4;
          } else if (isBarred && role < 0.38) {
            // Central Stellar Bar connecting bulge to the 2 main spiral arms
            const barHalf = spec.radius * 0.33;
            const along = (rand() * 2 - 1) * barHalf;
            const width = gaussian(rand) * (spec.radius * 0.044);
            lx = along;
            ly = gaussian(rand) * (spec.radius * 0.038);
            lz = width;
            rNorm = Math.abs(along) / spec.radius;

            col.copy(warmOld).lerp(coreCol, 0.48 + rand() * 0.35);
            ptSize = 0.5 + Math.pow(rand(), 2.2) * 1.3;
            ptBright = 0.44 + rand() * 0.42;
          } else {
            // Crisp Logarithmic Spiral Arms with tight ridge structure
            const expSample = -Math.log(1 - rand() * 0.94) * 0.36;
            const minR = isBarred ? 0.30 : 0.09;
            const rFrac = Math.min(1.04, minR + expSample * (1.0 - minR));
            const r = rFrac * spec.radius;

            const armIdx = Math.floor(rand() * spec.arms);
            const armBaseAngle = (armIdx / spec.arms) * Math.PI * 2;
            const logWind = spec.armTightness * 1.42 * Math.log(1.0 + r * 1.55);
            const scatter = gaussian(rand) * (0.068 + rFrac * 0.135);
            const angle = armBaseAngle + logWind + scatter;

            // Vertical disk thickness: thin stellar disk for razor-sharp edge-on profiles
            const thickness = spec.radius * (0.036 * Math.exp(-rFrac * 1.5) + 0.011);
            lx = Math.cos(angle) * r;
            ly = gaussian(rand) * thickness;
            lz = Math.sin(angle) * r;
            rNorm = rFrac;

            // Pink H-II star-forming regions clustered tightly along arm ridges
            const onArmRidge = Math.abs(scatter) < 0.085;
            if (onArmRidge && rFrac > 0.22 && rFrac < 0.88 && rand() < 0.13) {
              col.copy(hIIPink).lerp(hIIRose, rand());
              ptSize = 0.9 + rand() * 1.5;
              ptBright = 0.52 + rand() * 0.42;
            } else {
              // Blackbody transition: warm inner disk -> young blue-white outer arms
              const armBlend = Math.min(1, Math.max(0, (rFrac - 0.12) / 0.72));
              col.copy(coreCol).lerp(armCol, armBlend).lerp(deepBlueArm, rand() * 0.28 * armBlend);
              if (rand() < 0.25) col.lerp(whiteStar, 0.55);
              ptSize = 0.45 + Math.pow(rand(), 2.3) * 1.38;
              ptBright = (0.3 + rand() * 0.56) * (1.0 - rFrac * 0.32) * (onArmRidge ? 1.15 : 0.78);
            }
          }
        }

        localPos[i3] = lx;
        localPos[i3 + 1] = ly;
        localPos[i3 + 2] = lz;

        // Big Bang explosion shell seed around galaxy region
        const bTheta = rand() * Math.PI * 2;
        const bPhi = Math.acos(2 * rand() - 1);
        const bRad = 4.5 + rand() * 14.0;
        blastPos[i3] = bRad * Math.sin(bPhi) * Math.cos(bTheta);
        blastPos[i3 + 1] = bRad * Math.sin(bPhi) * Math.sin(bTheta) * 0.72;
        blastPos[i3 + 2] = bRad * Math.cos(bPhi);

        colors[i3] = col.r;
        colors[i3 + 1] = col.g;
        colors[i3 + 2] = col.b;
        sizes[idx] = ptSize;
        brightness[idx] = ptBright;
        // Differential rotation: inner stars orbit faster than outer edge
        orbitSpeed[idx] = spec.morphology === 'elliptical' ? 0.008 : 0.022 / (0.35 + rNorm);
      }
    });

    this.starGeo = new THREE.BufferGeometry();
    this.starGeo.setAttribute('position', new THREE.BufferAttribute(localPos, 3));
    this.starGeo.setAttribute('aGalaxyCenter', new THREE.BufferAttribute(galaxyCenter, 3));
    this.starGeo.setAttribute('aGalaxyQuat', new THREE.BufferAttribute(galaxyQuat, 4));
    this.starGeo.setAttribute('aLocalPos', new THREE.BufferAttribute(localPos, 3));
    this.starGeo.setAttribute('aBlastPos', new THREE.BufferAttribute(blastPos, 3));
    this.starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    this.starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.starGeo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
    this.starGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(orbitSpeed, 1));

    this.starMat = new THREE.ShaderMaterial({
      vertexShader: galaxyStarVertexShader,
      fragmentShader: galaxyStarFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uFormation: { value: 0 },
        uVisibility: { value: 1 },
        uCalm: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    });

    const starPoints = new THREE.Points(this.starGeo, this.starMat);
    starPoints.frustumCulled = false;
    starPoints.renderOrder = 2;
    this.group.add(starPoints);
  }

  private buildGasAndDustPass(specs: GalaxyFieldSpec[]) {
    const dustColor = new THREE.Color('#020105');
    const warmCoreGas = new THREE.Color('#F59E0B');
    const ivoryCoreGas = new THREE.Color('#FEF3C7');
    const blueArmGas = new THREE.Color('#2563EB');
    const pinkArmGas = new THREE.Color('#DB2777');

    // Count additive gas/core glow particles vs dark dust particles cleanly
    let glowCount = 0;
    let dustCount = 0;
    specs.forEach((spec) => {
      const dustFrac = spec.morphology === 'elliptical' ? 0.08 : 0.44;
      const dCount = Math.round(spec.gasDustCount * dustFrac);
      const gCount = spec.gasDustCount - dCount + 10; // +10 soft galactic core halo sprites per galaxy
      dustCount += dCount;
      glowCount += gCount;
    });

    const makeArrays = (count: number) => ({
      galaxyCenter: new Float32Array(count * 3),
      galaxyQuat: new Float32Array(count * 4),
      localPos: new Float32Array(count * 3),
      blastPos: new Float32Array(count * 3),
      colors: new Float32Array(count * 3),
      sizes: new Float32Array(count),
      alphas: new Float32Array(count),
      orbitSpeed: new Float32Array(count),
    });

    const glow = makeArrays(glowCount);
    const dust = makeArrays(dustCount);

    let gCursor = 0;
    let dCursor = 0;

    specs.forEach((spec) => {
      const rand = mulberry32(spec.seed + 997);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...spec.tilt));
      const dustFrac = spec.morphology === 'elliptical' ? 0.08 : 0.44;
      const dCount = Math.round(spec.gasDustCount * dustFrac);
      const gCount = spec.gasDustCount - dCount + 10;
      const armCol = new THREE.Color(spec.armTint);
      const coreCol = new THREE.Color(spec.coreTint);

      const writeEntry = (
        arr: ReturnType<typeof makeArrays>,
        idx: number,
        lx: number,
        ly: number,
        lz: number,
        col: THREE.Color,
        size: number,
        alpha: number,
        rFrac: number
      ) => {
        const i3 = idx * 3;
        const i4 = idx * 4;
        arr.galaxyCenter[i3] = spec.center[0];
        arr.galaxyCenter[i3 + 1] = spec.center[1];
        arr.galaxyCenter[i3 + 2] = spec.center[2];
        arr.galaxyQuat[i4] = q.x;
        arr.galaxyQuat[i4 + 1] = q.y;
        arr.galaxyQuat[i4 + 2] = q.z;
        arr.galaxyQuat[i4 + 3] = q.w;
        arr.localPos[i3] = lx;
        arr.localPos[i3 + 1] = ly;
        arr.localPos[i3 + 2] = lz;

        const bTheta = rand() * Math.PI * 2;
        const bPhi = Math.acos(2 * rand() - 1);
        const bRad = 5.0 + rand() * 12.0;
        arr.blastPos[i3] = bRad * Math.sin(bPhi) * Math.cos(bTheta);
        arr.blastPos[i3 + 1] = bRad * Math.sin(bPhi) * Math.sin(bTheta) * 0.7;
        arr.blastPos[i3 + 2] = bRad * Math.cos(bPhi);

        arr.colors[i3] = col.r;
        arr.colors[i3 + 1] = col.g;
        arr.colors[i3 + 2] = col.b;
        arr.sizes[idx] = size;
        arr.alphas[idx] = alpha;
        arr.orbitSpeed[idx] = spec.morphology === 'elliptical' ? 0.008 : 0.022 / (0.35 + rFrac);
      };

      // 1. Additive luminous galactic core & spiral arm volumetric nebula haze
      for (let i = 0; i < gCount; i++) {
        const isCoreHalo = i < 10;
        const rFrac = isCoreHalo ? rand() * 0.1 : 0.12 + Math.pow(rand(), 1.1) * 0.84;
        const r = rFrac * spec.radius;

        let lx = 0;
        let ly = 0;
        let lz = 0;

        if (isCoreHalo) {
          lx = gaussian(rand) * spec.radius * 0.04;
          ly = gaussian(rand) * spec.radius * 0.025;
          lz = gaussian(rand) * spec.radius * 0.04;
        } else if (spec.morphology === 'elliptical') {
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          lx = Math.sin(phi) * Math.cos(theta) * r * 1.18;
          ly = Math.sin(phi) * Math.sin(theta) * r * 0.62;
          lz = Math.cos(phi) * r * 0.9;
        } else if (spec.morphology === 'irregular') {
          const ang = rand() * Math.PI * 2;
          lx = Math.cos(ang) * r + gaussian(rand) * 0.7;
          ly = gaussian(rand) * 0.28;
          lz = Math.sin(ang) * r * 0.82 + gaussian(rand) * 0.7;
        } else {
          const armIdx = Math.floor(rand() * Math.max(1, spec.arms));
          const armBaseAngle = (armIdx / Math.max(1, spec.arms)) * Math.PI * 2;
          const angle =
            armBaseAngle +
            spec.armTightness * 1.42 * Math.log(1.0 + r * 1.55) +
            0.03 +
            gaussian(rand) * 0.16;
          lx = Math.cos(angle) * r;
          ly = gaussian(rand) * 0.1;
          lz = Math.sin(angle) * r;
        }

        const col = new THREE.Color();
        let size = 9.0;
        let alpha = 0.04;

        if (isCoreHalo) {
          col.copy(ivoryCoreGas).lerp(coreCol, 0.35);
          size = 13.0 + rand() * 8.0;
          alpha = spec.morphology === 'elliptical' ? 0.095 : 0.075;
        } else if (spec.morphology === 'elliptical') {
          col.copy(coreCol).lerp(warmCoreGas, 0.45);
          size = 8.0 + rand() * 7.0;
          alpha = 0.032 * (1.0 - rFrac * 0.6);
        } else {
          const pick = rand();
          if (rFrac < 0.28) col.copy(warmCoreGas).lerp(coreCol, 0.4);
          else if (pick < 0.18) col.copy(pinkArmGas);
          else col.copy(blueArmGas).lerp(armCol, 0.45);
          size = 7.5 + rand() * 8.5;
          alpha = (0.024 + rand() * 0.028) * (1.0 - rFrac * 0.4);
        }

        writeEntry(glow, gCursor++, lx, ly, lz, col, size, alpha, rFrac);
      }

      // 2. NormalBlending dark carbonaceous dust lanes along inner concave arm ridges
      for (let i = 0; i < dCount; i++) {
        const rFrac = 0.15 + Math.pow(rand(), 1.1) * 0.8;
        const r = rFrac * spec.radius;
        let lx = 0;
        let ly = 0;
        let lz = 0;

        if (spec.morphology === 'irregular') {
          const ang = rand() * Math.PI * 2;
          lx = Math.cos(ang) * r + gaussian(rand) * 0.55;
          ly = gaussian(rand) * 0.18;
          lz = Math.sin(ang) * r * 0.8 + gaussian(rand) * 0.55;
        } else if (spec.morphology === 'elliptical') {
          const ang = rand() * Math.PI * 2;
          lx = Math.cos(ang) * r * 0.85;
          ly = gaussian(rand) * 0.05;
          lz = Math.sin(ang) * r * 0.7;
        } else {
          const armIdx = Math.floor(rand() * Math.max(1, spec.arms));
          const armBaseAngle = (armIdx / Math.max(1, spec.arms)) * Math.PI * 2;
          const angle =
            armBaseAngle +
            spec.armTightness * 1.42 * Math.log(1.0 + r * 1.55) -
            0.14 +
            gaussian(rand) * 0.06;
          lx = Math.cos(angle) * r;
          ly = gaussian(rand) * 0.045;
          lz = Math.sin(angle) * r;
        }

        writeEntry(
          dust,
          dCursor++,
          lx,
          ly,
          lz,
          dustColor,
          4.8 + rand() * 5.8,
          0.22 + rand() * 0.18,
          rFrac
        );
      }
    });

    const buildGeo = (arr: ReturnType<typeof makeArrays>) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr.localPos, 3));
      geo.setAttribute('aGalaxyCenter', new THREE.BufferAttribute(arr.galaxyCenter, 3));
      geo.setAttribute('aGalaxyQuat', new THREE.BufferAttribute(arr.galaxyQuat, 4));
      geo.setAttribute('aLocalPos', new THREE.BufferAttribute(arr.localPos, 3));
      geo.setAttribute('aBlastPos', new THREE.BufferAttribute(arr.blastPos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(arr.colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(arr.sizes, 1));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(arr.alphas, 1));
      geo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(arr.orbitSpeed, 1));
      return geo;
    };

    this.gasGlowGeo = buildGeo(glow);
    this.gasGlowMat = new THREE.ShaderMaterial({
      vertexShader: galaxyGasDustVertexShader,
      fragmentShader: galaxyGasDustFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uFormation: { value: 0 },
        uVisibility: { value: 1 },
        uCalm: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    });
    const gasGlowPoints = new THREE.Points(this.gasGlowGeo, this.gasGlowMat);
    gasGlowPoints.frustumCulled = false;
    gasGlowPoints.renderOrder = 1;
    this.group.add(gasGlowPoints);

    this.dustGeo = buildGeo(dust);
    this.dustMat = new THREE.ShaderMaterial({
      vertexShader: galaxyGasDustVertexShader,
      fragmentShader: galaxyGasDustFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uFormation: { value: 0 },
        uVisibility: { value: 1 },
        uCalm: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
    });
    const dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 3;
    this.group.add(dustPoints);
  }

  public setPixelRatio(dpr: number) {
    this.starMat.uniforms.uPixelRatio.value = dpr;
    this.gasGlowMat.uniforms.uPixelRatio.value = dpr;
    this.dustMat.uniforms.uPixelRatio.value = dpr;
  }

  public setCalmMode(calm: boolean) {
    const val = calm ? 1.0 : 0.0;
    this.starMat.uniforms.uCalm.value = val;
    this.gasGlowMat.uniforms.uCalm.value = val;
    this.dustMat.uniforms.uCalm.value = val;
  }

  public update(time: number, formation: number, visibility: number) {
    this.group.visible = visibility > 0.005 && formation > 0.005;
    if (!this.group.visible) return;

    this.starMat.uniforms.uTime.value = time;
    this.starMat.uniforms.uFormation.value = formation;
    this.starMat.uniforms.uVisibility.value = visibility;

    this.gasGlowMat.uniforms.uTime.value = time;
    this.gasGlowMat.uniforms.uFormation.value = formation;
    this.gasGlowMat.uniforms.uVisibility.value = visibility;

    this.dustMat.uniforms.uTime.value = time;
    this.dustMat.uniforms.uFormation.value = formation;
    this.dustMat.uniforms.uVisibility.value = visibility;
  }

  public dispose() {
    this.starGeo.dispose();
    this.starMat.dispose();
    this.gasGlowGeo.dispose();
    this.gasGlowMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
  }
}
