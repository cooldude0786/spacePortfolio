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
    gl_PointSize = clamp(aSize * uPixelRatio * (34.0 / dist), 1.0, 14.0);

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
    gl_PointSize = clamp(aSize * uPixelRatio * (34.0 / dist), 1.5, 26.0);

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

    float soft = exp(-d * d * 10.5) * smoothstep(0.49, 0.12, d);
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
  private gasDustGeo!: THREE.BufferGeometry;
  private gasDustMat!: THREE.ShaderMaterial;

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
          // 3D Plummer / Hernquist spheroid dominated by old warm K/M stars
          const u = rand();
          const r = spec.radius * 0.72 * Math.pow(u, 1.85);
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          lx = r * Math.sin(phi) * Math.cos(theta) * 1.25;
          ly = r * Math.sin(phi) * Math.sin(theta) * 0.72;
          lz = r * Math.cos(phi) * 0.95;
          rNorm = Math.min(1, r / spec.radius);

          col.copy(warmOld).lerp(amberBulge, rNorm * 0.5 + rand() * 0.25);
          if (rand() < 0.15) col.lerp(whiteStar, 0.5);
          ptSize = 0.7 + Math.pow(rand(), 2.4) * 1.7;
          ptBright = (1.0 - rNorm * 0.6) * (0.32 + rand() * 0.48);
        } else if (spec.morphology === 'irregular') {
          // Asymmetric starburst clumps + tidal filaments + pink H-II nurseries
          const p = rand();
          if (p < 0.62) {
            const c = clumps[Math.floor(rand() * clumps.length)];
            lx = c.x + gaussian(rand) * c.spread;
            ly = c.y + gaussian(rand) * (c.spread * 0.42);
            lz = c.z + gaussian(rand) * c.spread;
            rNorm = Math.min(1, Math.hypot(lx, lz) / spec.radius);

            if (c.isHII && rand() < 0.55) {
              col.copy(hIIPink).lerp(hIIRose, rand());
              ptSize = 1.2 + rand() * 2.1;
              ptBright = 0.5 + rand() * 0.45;
            } else {
              col.copy(armCol).lerp(whiteStar, rand() * 0.5);
              ptSize = 0.7 + Math.pow(rand(), 2.0) * 1.8;
              ptBright = 0.35 + rand() * 0.55;
            }
          } else {
            // Diffuse underlying irregular halo
            const ang = rand() * Math.PI * 2;
            const r = Math.pow(rand(), 0.9) * spec.radius;
            lx = Math.cos(ang) * r + gaussian(rand) * 0.6;
            ly = gaussian(rand) * (spec.radius * 0.16);
            lz = Math.sin(ang) * r * 0.8 + gaussian(rand) * 0.6;
            rNorm = Math.min(1, r / spec.radius);
            col.copy(coreCol).lerp(armCol, rNorm);
            ptSize = 0.6 + rand() * 1.3;
            ptBright = 0.22 + rand() * 0.35;
          }
        } else {
          // Grand-Design Spiral OR Barred Spiral
          const isBarred = spec.morphology === 'barred';
          const role = rand();

          if (role < 0.22) {
            // Central 3D Bulge (warm old blackbody stars)
            const r = Math.pow(rand(), 2.1) * spec.radius * 0.26;
            const theta = rand() * Math.PI * 2;
            const phi = Math.acos(2 * rand() - 1);
            lx = r * Math.sin(phi) * Math.cos(theta) * (isBarred ? 1.45 : 1.05);
            ly = r * Math.sin(phi) * Math.sin(theta) * 0.58;
            lz = r * Math.cos(phi);
            rNorm = r / spec.radius;

            col.copy(whiteStar).lerp(coreCol, 0.45 + rand() * 0.45);
            ptSize = 0.8 + Math.pow(rand(), 2.2) * 1.9;
            ptBright = 0.55 + rand() * 0.42;
          } else if (isBarred && role < 0.36) {
            // Central Stellar Bar connecting bulge to the 2 main spiral arms
            const barHalf = spec.radius * 0.34;
            const along = (rand() * 2 - 1) * barHalf;
            const width = gaussian(rand) * (spec.radius * 0.055);
            lx = along;
            ly = gaussian(rand) * (spec.radius * 0.045);
            lz = width;
            rNorm = Math.abs(along) / spec.radius;

            col.copy(warmOld).lerp(coreCol, 0.5 + rand() * 0.35);
            ptSize = 0.75 + Math.pow(rand(), 2.2) * 1.65;
            ptBright = 0.42 + rand() * 0.42;
          } else {
            // Logarithmic Spiral Arms with graceful 280+ deg sweep and exponential disk falloff
            const expSample = -Math.log(1 - rand() * 0.94) * 0.36;
            const minR = isBarred ? 0.30 : 0.09;
            const rFrac = Math.min(1.04, minR + expSample * (1.0 - minR));
            const r = rFrac * spec.radius;

            const armIdx = Math.floor(rand() * spec.arms);
            const armBaseAngle = (armIdx / spec.arms) * Math.PI * 2;
            const logWind = spec.armTightness * 1.42 * Math.log(1.0 + r * 1.55);
            const scatter = gaussian(rand) * (0.11 + rFrac * 0.21);
            const angle = armBaseAngle + logWind + scatter;

            // Vertical disk thickness: thinner toward outer disk
            const thickness = spec.radius * (0.048 * Math.exp(-rFrac * 1.4) + 0.015);
            lx = Math.cos(angle) * r;
            ly = gaussian(rand) * thickness;
            lz = Math.sin(angle) * r;
            rNorm = rFrac;

            // Pink H-II star-forming regions clustered tightly along arm ridges
            const onArmRidge = Math.abs(scatter) < 0.12;
            if (onArmRidge && rFrac > 0.22 && rFrac < 0.88 && rand() < 0.11) {
              col.copy(hIIPink).lerp(hIIRose, rand());
              ptSize = 1.25 + rand() * 2.1;
              ptBright = 0.48 + rand() * 0.45;
            } else {
              // Blackbody transition: warm inner disk -> young blue-white outer arms
              const armBlend = Math.min(1, Math.max(0, (rFrac - 0.12) / 0.72));
              col.copy(coreCol).lerp(armCol, armBlend).lerp(deepBlueArm, rand() * 0.28 * armBlend);
              if (rand() < 0.24) col.lerp(whiteStar, 0.55);
              ptSize = 0.6 + Math.pow(rand(), 2.3) * 1.85;
              ptBright = (0.28 + rand() * 0.58) * (1.0 - rFrac * 0.35);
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
    const totalGasDust = specs.reduce((acc, s) => acc + s.gasDustCount, 0);

    const galaxyCenter = new Float32Array(totalGasDust * 3);
    const galaxyQuat = new Float32Array(totalGasDust * 4);
    const localPos = new Float32Array(totalGasDust * 3);
    const blastPos = new Float32Array(totalGasDust * 3);
    const colors = new Float32Array(totalGasDust * 3);
    const sizes = new Float32Array(totalGasDust);
    const alphas = new Float32Array(totalGasDust);
    const orbitSpeed = new Float32Array(totalGasDust);

    const dustColor = new THREE.Color('#020104');
    const warmGas = new THREE.Color('#78350F');
    const blueGas = new THREE.Color('#1E3A8A');
    const pinkGas = new THREE.Color('#831843');

    let cursor = 0;

    specs.forEach((spec) => {
      const rand = mulberry32(spec.seed + 997);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...spec.tilt));

      for (let i = 0; i < spec.gasDustCount; i++) {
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

        const isDust = rand() < 0.44 && spec.morphology !== 'elliptical';
        const rFrac = 0.14 + Math.pow(rand(), 1.15) * 0.82;
        const r = rFrac * spec.radius;

        let lx = 0;
        let ly = 0;
        let lz = 0;

        if (spec.morphology === 'elliptical') {
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          lx = Math.sin(phi) * Math.cos(theta) * r * 1.1;
          ly = Math.sin(phi) * Math.sin(theta) * r * 0.6;
          lz = Math.cos(phi) * r * 0.85;
        } else if (spec.morphology === 'irregular') {
          const ang = rand() * Math.PI * 2;
          lx = Math.cos(ang) * r + gaussian(rand) * 0.8;
          ly = gaussian(rand) * 0.35;
          lz = Math.sin(ang) * r * 0.85 + gaussian(rand) * 0.8;
        } else {
          // Follow logarithmic arms; dark dust sits tightly along the inner concave ridge
          const armIdx = Math.floor(rand() * spec.arms);
          const armBaseAngle = (armIdx / spec.arms) * Math.PI * 2;
          const dustOffset = isDust ? -0.13 : 0.04;
          const angle =
            armBaseAngle +
            spec.armTightness * 1.42 * Math.log(1.0 + r * 1.55) +
            dustOffset +
            gaussian(rand) * (isDust ? 0.07 : 0.20);
          lx = Math.cos(angle) * r;
          ly = gaussian(rand) * (isDust ? 0.06 : 0.14);
          lz = Math.sin(angle) * r;
        }

        localPos[i3] = lx;
        localPos[i3 + 1] = ly;
        localPos[i3 + 2] = lz;

        const bTheta = rand() * Math.PI * 2;
        const bPhi = Math.acos(2 * rand() - 1);
        const bRad = 5.0 + rand() * 12.0;
        blastPos[i3] = bRad * Math.sin(bPhi) * Math.cos(bTheta);
        blastPos[i3 + 1] = bRad * Math.sin(bPhi) * Math.sin(bTheta) * 0.7;
        blastPos[i3 + 2] = bRad * Math.cos(bPhi);

        const col = new THREE.Color();
        if (isDust) {
          col.copy(dustColor);
          alphas[idx] = 0.16 + rand() * 0.14;
          sizes[idx] = 5.2 + rand() * 6.5;
        } else {
          const gasPick = rand();
          if (rFrac < 0.32) col.copy(warmGas);
          else if (gasPick < 0.18) col.copy(pinkGas);
          else col.copy(blueGas).lerp(new THREE.Color(spec.armTint), 0.35);
          alphas[idx] = 0.022 + rand() * 0.028;
          sizes[idx] = 7.0 + rand() * 9.5;
        }

        colors[i3] = col.r;
        colors[i3 + 1] = col.g;
        colors[i3 + 2] = col.b;
        orbitSpeed[idx] = spec.morphology === 'elliptical' ? 0.008 : 0.022 / (0.35 + rFrac);
      }
    });

    this.gasDustGeo = new THREE.BufferGeometry();
    this.gasDustGeo.setAttribute('position', new THREE.BufferAttribute(localPos, 3));
    this.gasDustGeo.setAttribute('aGalaxyCenter', new THREE.BufferAttribute(galaxyCenter, 3));
    this.gasDustGeo.setAttribute('aGalaxyQuat', new THREE.BufferAttribute(galaxyQuat, 4));
    this.gasDustGeo.setAttribute('aLocalPos', new THREE.BufferAttribute(localPos, 3));
    this.gasDustGeo.setAttribute('aBlastPos', new THREE.BufferAttribute(blastPos, 3));
    this.gasDustGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    this.gasDustGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.gasDustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    this.gasDustGeo.setAttribute('aOrbitSpeed', new THREE.BufferAttribute(orbitSpeed, 1));

    // NormalBlending allows dark carbonaceous dust lanes to genuinely absorb background star/nebula light
    this.gasDustMat = new THREE.ShaderMaterial({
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

    const gasDustPoints = new THREE.Points(this.gasDustGeo, this.gasDustMat);
    gasDustPoints.frustumCulled = false;
    gasDustPoints.renderOrder = 3;
    this.group.add(gasDustPoints);
  }

  public setPixelRatio(dpr: number) {
    this.starMat.uniforms.uPixelRatio.value = dpr;
    this.gasDustMat.uniforms.uPixelRatio.value = dpr;
  }

  public setCalmMode(calm: boolean) {
    const val = calm ? 1.0 : 0.0;
    this.starMat.uniforms.uCalm.value = val;
    this.gasDustMat.uniforms.uCalm.value = val;
  }

  public update(time: number, formation: number, visibility: number) {
    this.group.visible = visibility > 0.005 && formation > 0.005;
    if (!this.group.visible) return;

    this.starMat.uniforms.uTime.value = time;
    this.starMat.uniforms.uFormation.value = formation;
    this.starMat.uniforms.uVisibility.value = visibility;

    this.gasDustMat.uniforms.uTime.value = time;
    this.gasDustMat.uniforms.uFormation.value = formation;
    this.gasDustMat.uniforms.uVisibility.value = visibility;
  }

  public dispose() {
    this.starGeo.dispose();
    this.starMat.dispose();
    this.gasDustGeo.dispose();
    this.gasDustMat.dispose();
  }
}
