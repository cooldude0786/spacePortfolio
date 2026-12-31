import * as THREE from 'three';

interface StarLayerSpec {
  count: number;
  minRadius: number;
  maxRadius: number;
  minSize: number;
  maxSize: number;
  parallaxStrength: number;
  scrollParallaxZ: number;
  mode: 'pinpoint' | 'halo' | 'jwst';
}

const starVertexShader = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aBrightness;
  attribute float aPhase;
  attribute float aTwinkleSpeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uCalm;
  uniform float uWarp;
  uniform float uDim;
  uniform float uStarMode; // 0 = pinpoint, 1 = soft halo, 2 = JWST 6-spike bright star
  uniform vec2 uParallax;
  uniform float uScrollZ;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vMode;
  varying float vRot;
  varying vec2 vDirScreen;
  varying float vWarp;

  void main() {
    float motion = mix(1.0, 0.0, uCalm);

    vec3 pos = position;
    pos.x += uParallax.x;
    pos.y += uParallax.y;
    pos.z += uScrollZ;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 1.0;
    if (uStarMode > 0.5) {
      twinkle = 0.80 + 0.20 * sin(uTime * aTwinkleSpeed * motion + aPhase * 6.28318);
    } else {
      twinkle = 0.90 + 0.10 * sin(uTime * aTwinkleSpeed * 0.5 * motion + aPhase * 6.28318);
    }

    float warpStrength = uStarMode > 1.5 ? uWarp * 0.35 : uWarp;
    float perspectiveScale = 58.0 / max(-mvPosition.z, 6.0);
    float maxPx = uStarMode > 1.5 ? 64.0 : (uStarMode > 0.5 ? 42.0 : mix(9.0, 32.0, warpStrength));
    float basePt = aSize * uPixelRatio * perspectiveScale * (0.94 + 0.06 * twinkle);
    gl_PointSize = clamp(basePt * (1.0 + warpStrength * 3.0), 1.0, maxPx);

    vec2 ndc = gl_Position.xy / max(abs(gl_Position.w), 0.001);
    vDirScreen = normalize(ndc + vec2(0.0001));
    vWarp = warpStrength * motion;
    vColor = aColor;
    vAlpha = aBrightness * twinkle * uDim;
    vMode = uStarMode;
    vRot = aPhase * 0.35;
  }
`;

const starFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vMode;
  varying float vRot;
  varying vec2 vDirScreen;
  varying float vWarp;

  float ditherIGN(vec2 fragCoord) {
    return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
  }

  // Computes distance along a rotated axis for crisp diffraction spike falloff
  float spikeLine(vec2 uv, float angle, float sharpness, float lengthDecay) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 r = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
    return exp(-abs(r.y) * sharpness) * exp(-abs(r.x) * lengthDecay);
  }

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    // Point coord y is inverted relative to NDC y
    vec2 streakDir = normalize(vec2(vDirScreen.x, -vDirScreen.y));
    vec2 perpDir = vec2(-streakDir.y, streakDir.x);

    float along = dot(uv, streakDir);
    float perp = dot(uv, perpDir);
    float stretch = 1.0 + vWarp * 4.2;
    float squeeze = 1.0 + vWarp * 2.4;
    vec2 warpedUv = vec2(along / stretch, perp * squeeze);

    float d = mix(length(uv), length(warpedUv), step(0.02, vWarp));
    float circleEdge = length(uv);
    if (circleEdge >= 0.49 || d >= 0.49) discard;

    // Guaranteed zero before square point border
    float edgeMask = smoothstep(0.49, 0.14, max(d, circleEdge * 0.92));
    float dither = (ditherIGN(gl_FragCoord.xy) - 0.5) / 255.0;

    if (vMode > 1.5) {
      // JWST 6-point hexagonal diffraction pattern on only the brightest stars
      float core = exp(-d * d * 190.0) * 1.65;
      float innerHalo = exp(-d * 13.0) * 0.38;
      float outerHalo = exp(-d * 6.5) * 0.12;

      float s1 = spikeLine(uv, vRot, 92.0, 9.5);
      float s2 = spikeLine(uv, vRot + 1.0471975, 92.0, 9.5); // +60 deg
      float s3 = spikeLine(uv, vRot + 2.0943951, 92.0, 9.5); // +120 deg
      float horiz = spikeLine(uv, vRot + 1.5707963, 120.0, 18.0) * 0.35;
      float spikes = (s1 + s2 + s3 + horiz) * 0.42 * smoothstep(0.48, 0.12, circleEdge);

      float intensity = (core + innerHalo + outerHalo + spikes) * smoothstep(0.49, 0.18, max(d, circleEdge * 0.9));
      vec3 col = mix(vColor, vec3(1.0), clamp(core * 0.72 + spikes * 0.35, 0.0, 1.0)) + dither;
      gl_FragColor = vec4(col, clamp(intensity * vAlpha, 0.0, 1.0));
    } else if (vMode > 0.5) {
      // Soft atmospheric halo star
      float core = exp(-d * d * 95.0) * 1.3;
      float halo = exp(-d * 8.5) * 0.32 * edgeMask;
      float intensity = (core + halo) * edgeMask;
      vec3 col = mix(vColor, vec3(1.0), clamp(core * 0.65, 0.0, 1.0)) + dither;
      gl_FragColor = vec4(col, clamp(intensity * vAlpha, 0.0, 1.0));
    } else {
      // Round anti-aliased faint star (stretches cleanly into radial warp streak on fast travel)
      float disc = smoothstep(0.48, 0.06, d) * smoothstep(0.49, 0.35, circleEdge);
      float hot = smoothstep(0.20, 0.0, d);
      vec3 col = mix(vColor, vec3(1.0), hot * 0.5) + dither;
      gl_FragColor = vec4(col, disc * vAlpha * (1.0 + vWarp * 0.35));
    }
  }
`;

const milkyWayVertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const milkyWayFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCalm;
  varying vec3 vDir;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 axis = normalize(vec3(0.45, 0.85, 0.25));
    float planeDist = abs(dot(vDir, axis));
    float bandMask = exp(-pow(planeDist * 5.4, 1.65));

    if (bandMask < 0.01) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float drift = uTime * 0.003 * mix(1.0, 0.0, uCalm);
    float cloud = fbm(vDir * 4.5 + vec3(drift, 0.0, 0.0));
    float fineCloud = fbm(vDir * 11.5 - vec3(0.0, drift, 0.0));

    // Dark cosmic dust lane bisecting the Milky Way plane
    float dustRift = smoothstep(0.36, 0.66, fbm(vDir * 7.4 + vec3(2.4))) * exp(-pow(planeDist * 14.5, 2.0));
    float bulge = pow(max(0.0, dot(vDir, normalize(vec3(-0.35, 0.18, -0.92)))), 3.0);

    vec3 outerBlue = vec3(0.06, 0.12, 0.26);
    vec3 violetWash = vec3(0.14, 0.07, 0.24);
    vec3 coreWarm = vec3(0.32, 0.21, 0.13);

    vec3 col = mix(outerBlue, violetWash, fineCloud * 0.65);
    col = mix(col, coreWarm, clamp(bulge * 0.85 + cloud * 0.2, 0.0, 1.0));

    float density = bandMask * (0.32 + 0.68 * cloud) * (1.0 - dustRift * 0.76);
    float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
    gl_FragColor = vec4(max(col * density * 0.48 + dither * density, 0.0), density * 0.48);
  }
`;

// Ray-marched volumetric 3D noise nebula shader (deep blue, violet, ionized rust)
const raymarchNebulaVertexShader = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vRayOriginLocal;

  void main() {
    vLocalPos = position;
    vec4 invOrigin = inverse(modelMatrix) * vec4(cameraPosition, 1.0);
    vRayOriginLocal = invOrigin.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const raymarchNebulaFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCalm;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uSteps;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  varying vec3 vLocalPos;
  varying vec3 vRayOriginLocal;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise3(p);
      p = p * 2.08 + vec3(2.1, 4.7, 1.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 rayDir = normalize(vLocalPos - vRayOriginLocal);
    // Ray-sphere intersection against unit sphere (radius 0.5 in local space)
    float b = dot(vRayOriginLocal, rayDir);
    float c = dot(vRayOriginLocal, vRayOriginLocal) - 0.25;
    float h = b * b - c;
    if (h < 0.0) discard;

    float sqrtH = sqrt(h);
    float tNear = max(-b - sqrtH, 0.0);
    float tFar = -b + sqrtH;
    if (tFar <= tNear) discard;

    float tFlow = uTime * 0.012 * mix(1.0, 0.0, uCalm);
    float stepCount = uSteps;
    float dt = (tFar - tNear) / stepCount;

    // Jitter ray start to eliminate slicing artifacts
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float t = tNear + dt * jitter;

    vec3 accumColor = vec3(0.0);
    float accumAlpha = 0.0;

    for (int i = 0; i < 8; i++) {
      if (float(i) >= stepCount || accumAlpha > 0.95) break;
      vec3 p = vRayOriginLocal + rayDir * t;
      float rNorm = length(p) * 2.0; // 0 at center -> 1 at shell
      float falloff = smoothstep(0.98, 0.18, rNorm);

      vec3 q = p * 4.4 + vec3(uSeed, tFlow, -tFlow * 0.6);
      float n = fbm3(q);
      float wisps = smoothstep(0.32, 0.84, n) * falloff;

      vec3 sampleCol = mix(uColorA, uColorB, smoothstep(0.25, 0.72, n));
      sampleCol = mix(sampleCol, uColorC, smoothstep(0.55, 0.92, fbm3(q * 1.6 + 3.1)) * 0.65);

      float stepAlpha = wisps * uOpacity * dt * 2.2;
      accumColor += (1.0 - accumAlpha) * sampleCol * stepAlpha;
      accumAlpha += (1.0 - accumAlpha) * stepAlpha;
      t += dt;
    }

    float dither = (jitter - 0.5) / 255.0;
    gl_FragColor = vec4(max(accumColor + dither * accumAlpha, 0.0), clamp(accumAlpha, 0.0, 1.0));
  }
`;

export class DeepSpaceBackdrop {
  public readonly group: THREE.Group;

  private starMaterials: { mat: THREE.ShaderMaterial; spec: StarLayerSpec }[] = [];
  private starGeometries: THREE.BufferGeometry[] = [];
  private milkyWayMat!: THREE.ShaderMaterial;
  private milkyWayGeo!: THREE.BufferGeometry;
  private nebulaMeshes: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; basePos: THREE.Vector3; parallax: number }[] = [];
  private nebulaGeo!: THREE.SphereGeometry;

  private calmMode = false;

  constructor(isMobile: boolean) {
    this.group = new THREE.Group();
    this.buildMilkyWayBand();
    this.buildRayMarchedNebulae(isMobile);
    this.buildStarLayers(isMobile);
  }

  private pickStarColor(): THREE.Color {
    const r = Math.random();
    if (r < 0.34) {
      return new THREE.Color().setHSL(0.59 + Math.random() * 0.04, 0.62 + Math.random() * 0.24, 0.78 + Math.random() * 0.16);
    }
    if (r < 0.73) {
      return new THREE.Color().setHSL(0.58, 0.08, 0.90 + Math.random() * 0.09);
    }
    return new THREE.Color().setHSL(0.08 + Math.random() * 0.04, 0.72 + Math.random() * 0.2, 0.72 + Math.random() * 0.18);
  }

  private buildStarLayers(isMobile: boolean) {
    const scale = isMobile ? 0.5 : 1.0;

    const specs: StarLayerSpec[] = [
      {
        count: Math.round(2800 * scale),
        minRadius: 84,
        maxRadius: 124,
        minSize: 0.65,
        maxSize: 1.75,
        parallaxStrength: 0.4,
        scrollParallaxZ: 4.0,
        mode: 'pinpoint',
      },
      {
        count: Math.round(1450 * scale),
        minRadius: 44,
        maxRadius: 80,
        minSize: 0.95,
        maxSize: 2.35,
        parallaxStrength: 1.0,
        scrollParallaxZ: 9.0,
        mode: 'pinpoint',
      },
      {
        count: Math.round(420 * scale),
        minRadius: 18,
        maxRadius: 40,
        minSize: 1.05,
        maxSize: 2.55,
        parallaxStrength: 2.1,
        scrollParallaxZ: 15.0,
        mode: 'pinpoint',
      },
      {
        count: Math.round(52 * scale),
        minRadius: 40,
        maxRadius: 96,
        minSize: 4.2,
        maxSize: 9.0,
        parallaxStrength: 0.9,
        scrollParallaxZ: 8.0,
        mode: 'halo',
      },
      {
        // JWST 6-point diffraction spikes strictly on the brightest ~16 stars
        count: Math.round(16 * scale),
        minRadius: 48,
        maxRadius: 98,
        minSize: 9.0,
        maxSize: 14.5,
        parallaxStrength: 0.85,
        scrollParallaxZ: 7.5,
        mode: 'jwst',
      },
    ];

    specs.forEach((spec) => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(spec.count * 3);
      const colors = new Float32Array(spec.count * 3);
      const sizes = new Float32Array(spec.count);
      const brightness = new Float32Array(spec.count);
      const phases = new Float32Array(spec.count);
      const speeds = new Float32Array(spec.count);

      for (let i = 0; i < spec.count; i++) {
        const i3 = i * 3;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const radius = spec.minRadius + Math.random() * (spec.maxRadius - spec.minRadius);

        positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i3 + 2] = radius * Math.cos(phi);

        const col = this.pickStarColor();
        colors[i3] = col.r;
        colors[i3 + 1] = col.g;
        colors[i3 + 2] = col.b;

        const sizeBias = Math.pow(Math.random(), 2.3);
        sizes[i] = spec.minSize + sizeBias * (spec.maxSize - spec.minSize);
        brightness[i] =
          spec.mode === 'jwst'
            ? 0.72 + Math.random() * 0.28
            : spec.mode === 'halo'
              ? 0.5 + Math.random() * 0.42
              : 0.22 + Math.random() * 0.72;
        phases[i] = Math.random();
        speeds[i] = 0.75 + Math.random() * 1.65;
      }

      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      geo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(speeds, 1));

      const modeValue = spec.mode === 'jwst' ? 2.0 : spec.mode === 'halo' ? 1.0 : 0.0;
      const mat = new THREE.ShaderMaterial({
        vertexShader: starVertexShader,
        fragmentShader: starFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uCalm: { value: 0 },
          uWarp: { value: 0 },
          uDim: { value: 1.0 },
          uStarMode: { value: modeValue },
          uParallax: { value: new THREE.Vector2(0, 0) },
          uScrollZ: { value: 0 },
        },
      });

      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      this.group.add(points);

      this.starGeometries.push(geo);
      this.starMaterials.push({ mat, spec });
    });
  }

  private buildMilkyWayBand() {
    this.milkyWayGeo = new THREE.SphereGeometry(132, 48, 32);
    this.milkyWayMat = new THREE.ShaderMaterial({
      vertexShader: milkyWayVertexShader,
      fragmentShader: milkyWayFragmentShader,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCalm: { value: 0 },
      },
    });
    const sky = new THREE.Mesh(this.milkyWayGeo, this.milkyWayMat);
    sky.frustumCulled = false;
    this.group.add(sky);
  }

  private buildRayMarchedNebulae(isMobile: boolean) {
    this.nebulaGeo = new THREE.SphereGeometry(0.5, 24, 16);
    const steps = isMobile ? 5.0 : 8.0;

    const volumes: {
      pos: [number, number, number];
      scale: [number, number, number];
      seed: number;
      opacity: number;
      parallax: number;
      colors: [number, number, number];
    }[] = [
      {
        pos: [-28, 15, -62],
        scale: [78, 52, 46],
        seed: 1.4,
        opacity: 0.42,
        parallax: 0.55,
        colors: [0x091a3f, 0x2c1060, 0x622111],
      },
      {
        pos: [30, -14, -56],
        scale: [74, 48, 44],
        seed: 4.8,
        opacity: 0.36,
        parallax: 0.75,
        colors: [0x13224e, 0x6e2315, 0x38095f],
      },
      {
        pos: [0, 6, -84],
        scale: [108, 62, 54],
        seed: 8.3,
        opacity: 0.28,
        parallax: 0.35,
        colors: [0x071430, 0x1d1946, 0x4b1c8f],
      },
    ];

    const active = isMobile ? volumes.slice(0, 2) : volumes;

    active.forEach((cfg) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: raymarchNebulaVertexShader,
        fragmentShader: raymarchNebulaFragmentShader,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uCalm: { value: 0 },
          uSeed: { value: cfg.seed },
          uOpacity: { value: cfg.opacity },
          uSteps: { value: steps },
          uColorA: { value: new THREE.Color(cfg.colors[0]) },
          uColorB: { value: new THREE.Color(cfg.colors[1]) },
          uColorC: { value: new THREE.Color(cfg.colors[2]) },
        },
      });

      const mesh = new THREE.Mesh(this.nebulaGeo, mat);
      const basePos = new THREE.Vector3(...cfg.pos);
      mesh.position.copy(basePos);
      mesh.scale.set(...cfg.scale);
      mesh.frustumCulled = false;

      this.group.add(mesh);
      this.nebulaMeshes.push({ mesh, mat, basePos, parallax: cfg.parallax });
    });
  }

  public setCalmMode(calm: boolean) {
    this.calmMode = calm;
    const val = calm ? 1.0 : 0.0;
    this.milkyWayMat.uniforms.uCalm.value = val;
    this.starMaterials.forEach(({ mat }) => {
      mat.uniforms.uCalm.value = val;
    });
    this.nebulaMeshes.forEach(({ mat }) => {
      mat.uniforms.uCalm.value = val;
    });
  }

  public setPixelRatio(dpr: number) {
    this.starMaterials.forEach(({ mat }) => {
      mat.uniforms.uPixelRatio.value = dpr;
    });
  }

  public update(
    time: number,
    progress: number,
    orbit: THREE.Vector2,
    cameraPos: THREE.Vector3,
    warp = 0,
    explorerBlend = 0
  ) {
    this.group.position.set(cameraPos.x * 0.25, cameraPos.y * 0.25, cameraPos.z * 0.25);
    this.milkyWayMat.uniforms.uTime.value = time;

    const factor = this.calmMode ? 0.15 : 1.0;
    const cleanWarp = this.calmMode || warp < 0.05 ? 0 : warp * (1 - explorerBlend * 0.85);

    this.starMaterials.forEach(({ mat, spec }) => {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uWarp.value = cleanWarp;
      // Quiet down dense pinpoint starfield inside Solar System / Explorer so planets stay clean
      const targetDim =
        spec.mode === 'pinpoint'
          ? spec.minRadius < 30
            ? 0.22
            : 0.48
          : 0.65;
      mat.uniforms.uDim.value = 1 - (1 - targetDim) * explorerBlend;
      mat.uniforms.uParallax.value.set(
        -orbit.x * spec.parallaxStrength * factor,
        -orbit.y * spec.parallaxStrength * 0.7 * factor
      );
      mat.uniforms.uScrollZ.value = progress * spec.scrollParallaxZ;
    });

    this.nebulaMeshes.forEach(({ mesh, mat, basePos, parallax }) => {
      mat.uniforms.uTime.value = time;
      mesh.position.set(
        basePos.x - orbit.x * parallax * 1.6 * factor,
        basePos.y - orbit.y * parallax * 1.1 * factor,
        basePos.z + progress * parallax * 6.5
      );
    });
  }

  public dispose() {
    this.starGeometries.forEach((g) => g.dispose());
    this.starMaterials.forEach(({ mat }) => mat.dispose());
    this.milkyWayGeo.dispose();
    this.milkyWayMat.dispose();
    this.nebulaGeo.dispose();
    this.nebulaMeshes.forEach(({ mat }) => mat.dispose());
  }
}
