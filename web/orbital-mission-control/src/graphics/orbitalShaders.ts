import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 1. OrbitalEarthHorizonGLSL (Squadron 11D Frontier Shader #4)
// Deep-space sunlit Rayleigh orbital curvature scattering band +
// NOAA Kp-coupled Emerald-Violet Geomagnetic Aurora Curtain (2-octave ribbon).
// ---------------------------------------------------------------------------

export const ORBITAL_EARTH_HORIZON_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ORBITAL_EARTH_HORIZON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDirection;
  uniform float uKpIndex;
  uniform float uAtmosphereIntensity;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Strictly 2-octave curtain ribbon FBM per SwiftShader budget law
  float fbm2(vec2 p) {
    float v = 0.62 * vnoise(p);
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.07;
    v += 0.38 * vnoise(p);
    return v;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);

    float ndotv = max(dot(N, V), 0.0);
    // Multi-scale Rayleigh optical depth strictly along the curved atmospheric limb
    float fresnel = pow(1.0 - ndotv, 5.4);
    float crispRim = pow(1.0 - ndotv, 11.5);
    float stratLine = pow(1.0 - ndotv, 18.0);

    // Sunlit Rayleigh scattering vs Chappuis golden-amber terminator refraction
    float sunDot = dot(N, L);
    float dayMask = smoothstep(-0.14, 0.28, sunDot);
    float terminatorBand = exp(-pow((sunDot + 0.02) * 8.2, 2.0));

    vec3 rayleighDay = vec3(0.05, 0.48, 0.98);
    vec3 rayleighZenith = vec3(0.38, 0.86, 1.00);
    vec3 terminatorGold = vec3(0.98, 0.44, 0.14);
    vec3 nightAirglow = vec3(0.02, 0.09, 0.22);

    vec3 scatterCol = mix(nightAirglow, mix(rayleighDay, rayleighZenith, crispRim), dayMask);
    scatterCol += vec3(0.55, 0.90, 1.00) * stratLine * (0.25 + 0.75 * dayMask);
    scatterCol += terminatorGold * terminatorBand * (0.34 + 0.62 * fresnel);

    float rayleighAlpha = (fresnel * (0.12 + 0.62 * dayMask + 0.36 * terminatorBand) + stratLine * 0.28) * uAtmosphereIntensity;

    // NOAA Kp-coupled Emerald-Violet Geomagnetic Aurora Curtain (2-octave ribbon along magnetic polar oval)
    vec3 dir = normalize(vLocalDir);
    float absLat = abs(dir.y);
    float lonAngle = atan(dir.z, dir.x);
    float kpNorm = clamp(uKpIndex / 9.0, 0.0, 1.0);

    // Auroral oval stays tightly confined to high magnetic latitudes at G0 (Kp 3), expanding equatorward in G5 storms
    float ovalCenter = mix(0.90, 0.74, kpNorm);
    float ovalWidth = mix(0.036, 0.088, kpNorm);
    float ovalMask = exp(-pow((absLat - ovalCenter) / ovalWidth, 2.0));

    // 2-octave draped electromagnetic ribbon curtains
    vec2 ribbonUv = vec2(lonAngle * 4.2 + uTime * 0.14, absLat * 16.0 - uTime * 0.18);
    float ribbonWave = fbm2(ribbonUv);
    float folds = 0.5 + 0.5 * sin(lonAngle * 11.0 + ribbonWave * 5.2 - uTime * 0.85);
    float curtain = smoothstep(0.28, 0.86, folds * 0.65 + ribbonWave * 0.55) * ovalMask;

    // Emerald lower altitude (557.7 nm O-I) transitioning to ionized violet-crimson upper curtain (630 nm / N2+)
    float altGrad = clamp((absLat - (ovalCenter - ovalWidth)) / (2.0 * ovalWidth), 0.0, 1.0);
    vec3 auroraEmerald = vec3(0.10, 0.96, 0.64);
    vec3 auroraViolet = vec3(0.62, 0.26, 0.98);
    vec3 auroraStormCrimson = vec3(0.98, 0.24, 0.52);
    vec3 auroraBase = mix(auroraEmerald, auroraViolet, smoothstep(0.24, 0.82, altGrad + ribbonWave * 0.26));
    vec3 auroraCol = mix(auroraBase, auroraStormCrimson, smoothstep(0.66, 1.0, kpNorm) * altGrad * 0.65);

    // Aurora pops cleanly along the polar orbital limb and on the dark hemisphere
    float auroraNightBoost = mix(1.0, 0.22, smoothstep(-0.12, 0.36, sunDot));
    float auroraStrength = curtain * (0.42 + 1.25 * kpNorm) * (0.35 + 0.95 * fresnel) * auroraNightBoost;

    vec3 finalCol = scatterCol * (0.62 + 0.55 * crispRim) + auroraCol * auroraStrength * 1.15;
    float finalAlpha = clamp(rayleighAlpha + auroraStrength * 0.72, 0.0, 0.88);

    gl_FragColor = vec4(finalCol, finalAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createOrbitalEarthHorizonMaterial(kpIndex = 3.0): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    vertexShader: ORBITAL_EARTH_HORIZON_VERTEX_SHADER,
    fragmentShader: ORBITAL_EARTH_HORIZON_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.76, 0.34, 0.55).normalize() },
      uKpIndex: { value: kpIndex },
      uAtmosphereIntensity: { value: 1.05 },
    },
  });
  mat.userData.tvtCustomShader = 'OrbitalEarthHorizonGLSL';
  return mat;
}

export function updateOrbitalEarthHorizonUniforms(
  mat: THREE.ShaderMaterial,
  timeSec: number,
  kpIndex: number,
  sunDir?: THREE.Vector3,
): void {
  mat.uniforms.uTime.value = timeSec;
  mat.uniforms.uKpIndex.value = kpIndex;
  if (sunDir) {
    (mat.uniforms.uSunDirection.value as THREE.Vector3).copy(sunDir).normalize();
  }
}

// ---------------------------------------------------------------------------
// 2. EarthTerminatorSurfaceGLSL
// Multi-layer planetary surface: ocean specular + continental biomes +
// drifting 2-octave orbital clouds + crisp solar terminator + warm amber
// night-city emissive light networks + auroral polar bounce.
// ---------------------------------------------------------------------------

export const EARTH_TERMINATOR_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const EARTH_TERMINATOR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDirection;
  uniform float uKpIndex;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Strictly 2-octave periodic-friendly FBM for SwiftShader 60 FPS compliance
  float fbm2(vec2 p) {
    float s = 0.62 * vnoise(p);
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.1;
    s += 0.38 * vnoise(p);
    return s;
  }

  // Smooth elliptical continental blobs in (lat, lon) radians so Earth reads unmistakably authentic
  float continentBlob(float lat, float lon, float cLat, float cLon, float rLat, float rLon) {
    float dLon = atan(sin(lon - cLon), cos(lon - cLon));
    float dLat = lat - cLat;
    float d2 = (dLat * dLat) / (rLat * rLat) + (dLon * dLon) / (rLon * rLon);
    return exp(-d2 * 1.15);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);
    vec3 dir = normalize(vLocalDir);

    float lat = asin(clamp(dir.y, -1.0, 1.0));
    float lon = atan(-dir.z, dir.x); // matches eciToScene (x, z, -y)

    // Macro continental elevation field + 2-octave coastline fractal detail
    float macro = 0.0;
    macro = max(macro, continentBlob(lat, lon, 0.72, -1.72, 0.42, 0.58));  // North America
    macro = max(macro, continentBlob(lat, lon, -0.32, -1.05, 0.46, 0.26)); // South America
    macro = max(macro, continentBlob(lat, lon, 0.86, 0.34, 0.28, 0.46));   // Europe
    macro = max(macro, continentBlob(lat, lon, 0.62, 0.86, 0.30, 0.48));   // Mediterranean / Middle East / Caspian
    macro = max(macro, continentBlob(lat, lon, 0.12, 0.38, 0.50, 0.36));   // Africa
    macro = max(macro, continentBlob(lat, lon, 0.74, 1.62, 0.42, 0.78));   // Eurasia / East Asia
    macro = max(macro, continentBlob(lat, lon, 0.22, 1.85, 0.24, 0.30));   // Southeast Asia
    macro = max(macro, continentBlob(lat, lon, -0.44, 2.34, 0.22, 0.32));  // Australia
    macro = max(macro, continentBlob(lat, lon, -1.42, 0.0, 0.28, 3.14));   // Antarctica

    vec2 sphereUv = vec2(lon * 1.9 + 6.0, lat * 2.2 + 3.0);
    float coastNoise = fbm2(sphereUv * 2.2);
    float landHeight = macro * 0.78 + coastNoise * 0.44;
    float landMask = smoothstep(0.54, 0.61, landHeight);

    // Polar ice caps
    float iceMask = smoothstep(0.80, 0.90, abs(dir.y) + (coastNoise - 0.5) * 0.08);

    // Deep cinematic orbital cobalt ocean & continental biome albedo
    float oceanGrad = clamp((landHeight - 0.15) * 1.8, 0.0, 1.0);
    vec3 deepOcean = vec3(0.008, 0.036, 0.108);
    vec3 shelfOcean = vec3(0.020, 0.105, 0.225);
    vec3 oceanCol = mix(deepOcean, shelfOcean, oceanGrad);

    float aridBand = exp(-pow((abs(lat) - 0.40) / 0.22, 2.0));
    vec3 forestCol = vec3(0.048, 0.135, 0.095);
    vec3 steppeCol = vec3(0.21, 0.18, 0.12);
    vec3 mountainCol = vec3(0.24, 0.26, 0.30);
    vec3 landCol = mix(forestCol, steppeCol, aridBand * 0.72 + coastNoise * 0.28);
    landCol = mix(landCol, mountainCol, smoothstep(0.76, 0.98, landHeight));

    vec3 surfaceAlbedo = mix(oceanCol, landCol, landMask);
    surfaceAlbedo = mix(surfaceAlbedo, vec3(0.68, 0.76, 0.85), iceMask);

    // Subtle precision lat/lon orbital graticule on ocean
    float latLine = smoothstep(0.990, 0.998, abs(cos(lat * 6.0)));
    float lonLine = smoothstep(0.990, 0.998, abs(cos(lon * 6.0)));
    float grat = max(latLine, lonLine) * (1.0 - landMask * 0.75) * 0.06;
    surfaceAlbedo += vec3(0.08, 0.32, 0.52) * grat;

    // 2-octave flowing orbital cloud layer
    vec2 cloudUv = vec2(lon * 3.2 + uTime * 0.012, lat * 4.0 - uTime * 0.005);
    float cloudField = fbm2(cloudUv * 2.1);
    float clouds = smoothstep(0.56, 0.84, cloudField) * (1.0 - iceMask * 0.5);

    // Solar illumination & crisp golden sunset terminator scattering
    float sunDot = dot(N, L);
    float diffuse = smoothstep(-0.08, 0.26, sunDot) * max(sunDot, 0.0);
    float twilight = exp(-pow((sunDot + 0.01) * 7.8, 2.0));
    float nightMask = smoothstep(0.04, -0.14, sunDot);

    // Ocean solar specular highlight (controlled GGX sun glint — never clips to white)
    vec3 H = normalize(V + L);
    float specPow = mix(56.0, 18.0, clouds);
    float oceanSpec = pow(max(dot(N, H), 0.0), specPow) * (1.0 - landMask) * (1.0 - iceMask) * smoothstep(0.04, 0.28, sunDot);

    // Daylit surface + clouds (deep nocturnal obsidian-indigo on night hemisphere so pinpoint cities sparkle!)
    vec3 sunLightCol = vec3(0.98, 0.94, 0.88);
    vec3 ambientFill = vec3(0.006, 0.014, 0.036);
    vec3 litSurface = surfaceAlbedo * (ambientFill + sunLightCol * diffuse * 0.96);
    litSurface += vec3(0.68, 0.84, 1.00) * oceanSpec * 0.32;

    vec3 cloudDay = vec3(0.76, 0.82, 0.90) * (0.015 + diffuse * 0.86) + vec3(0.92, 0.38, 0.12) * twilight * 0.28;
    vec3 color = mix(litSurface, cloudDay, clouds * 0.48);

    // Crisp Rayleigh sapphire horizon rim + warm amber terminator refraction
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.8);
    float rimFine = pow(1.0 - max(dot(N, V), 0.0), 11.0);
    color += vec3(0.09, 0.48, 0.98) * (fresnel * 0.52 + rimFine * 0.36) * (0.08 + 0.62 * smoothstep(-0.16, 0.34, sunDot));
    color += vec3(0.95, 0.38, 0.12) * twilight * (0.16 + 0.42 * fresnel);

    // Fine Pinpoint Metropolitan Constellations & Coastal Highway Filaments (zero magnified noise blotches!)
    float coastProx = exp(-pow((landHeight - 0.60) / 0.11, 2.0));
    float metroRegion = smoothstep(0.42, 0.74, fbm2(sphereUv * 6.4)) * (0.52 + 0.78 * coastProx);

    vec2 cellMajor = sphereUv * 285.0;
    vec2 idMajor = floor(cellMajor);
    vec2 fMajor = fract(cellMajor) - vec2(0.22 + 0.56 * hash21(idMajor), 0.22 + 0.56 * hash21(idMajor + vec2(19.7, 7.3)));
    float majorSeed = hash21(idMajor + vec2(41.2, 13.8));
    float majorSpark = exp(-dot(fMajor, fMajor) * 28.0) * smoothstep(0.58, 0.96, majorSeed);

    vec2 cellMinor = sphereUv * 520.0 + vec2(3.7, 9.1);
    vec2 idMinor = floor(cellMinor);
    vec2 fMinor = fract(cellMinor) - vec2(0.20 + 0.60 * hash21(idMinor), 0.20 + 0.60 * hash21(idMinor + vec2(11.3, 29.4)));
    float minorSeed = hash21(idMinor + vec2(5.9, 63.1));
    float minorSpark = exp(-dot(fMinor, fMinor) * 34.0) * smoothstep(0.68, 0.98, minorSeed);

    float corridorFilament = smoothstep(0.86, 0.975, vnoise(sphereUv * 195.0)) * metroRegion * 0.26;
    float landCityWeight = smoothstep(0.53, 0.60, landHeight) * (1.0 - iceMask) * (1.0 - clouds * 0.72);
    float metroBelt = 0.52 + 0.48 * exp(-pow((lat - 0.48) / 0.64, 2.0));
    vec3 cityAmber = vec3(1.00, 0.58, 0.16);
    vec3 cityHotGold = vec3(1.00, 0.90, 0.62);
    float urbanPinpoints = (majorSpark * (0.45 + 1.15 * metroRegion) + minorSpark * metroRegion * 0.95 + corridorFilament) * landCityWeight;
    color += mix(cityAmber, cityHotGold, clamp(majorSpark * 1.1, 0.0, 1.0)) * urbanPinpoints * metroBelt * nightMask * 1.65;

    // Subtle polar auroral surface bounce strictly at high magnetic latitudes
    float kpNorm = clamp(uKpIndex / 9.0, 0.0, 1.0);
    float ovalCenter = mix(0.90, 0.74, kpNorm);
    float polarBounce = exp(-pow((abs(dir.y) - ovalCenter) / 0.075, 2.0)) * nightMask * (0.10 + 0.32 * kpNorm);
    color += vec3(0.12, 0.86, 0.62) * polarBounce * 0.34;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEarthTerminatorMaterial(kpIndex = 3.0): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: EARTH_TERMINATOR_VERTEX_SHADER,
    fragmentShader: EARTH_TERMINATOR_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.76, 0.34, 0.55).normalize() },
      uKpIndex: { value: kpIndex },
    },
  });
  mat.userData.tvtCustomShader = 'EarthTerminatorSurfaceGLSL';
  return mat;
}

export function updateEarthTerminatorUniforms(
  mat: THREE.ShaderMaterial,
  timeSec: number,
  kpIndex: number,
  sunDir?: THREE.Vector3,
): void {
  mat.uniforms.uTime.value = timeSec;
  mat.uniforms.uKpIndex.value = kpIndex;
  if (sunDir) {
    (mat.uniforms.uSunDirection.value as THREE.Vector3).copy(sunDir).normalize();
  }
}

// ---------------------------------------------------------------------------
// 3. KryptonIonPlumeGLSL
// Hollow-cathode Hall-effect Krypton ion thruster plasma cone with Mach shock
// diamonds, electric cyan-violet ionized core, and burn-intensity throttling.
// ---------------------------------------------------------------------------

export const KRYPTON_ION_PLUME_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const KRYPTON_ION_PLUME_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBurnIntensity;
  uniform vec3 uCoreColor;
  uniform vec3 uHaloColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    // vUv.y = 1.0 at nozzle exit -> 0.0 at exhaust tail
    float axial = clamp(1.0 - vUv.y, 0.0, 1.0);
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float edgeSoft = pow(abs(dot(N, V)), 1.35);

    // Animated Hall-effect Krypton Mach shock diamonds
    float shock = 0.5 + 0.5 * sin(axial * 24.0 - uTime * 18.0);
    float nozzleGlow = exp(-axial * 5.2);
    float axialFade = pow(1.0 - axial, 1.65) * smoothstep(0.0, 0.06, axial);

    vec3 col = mix(uHaloColor, uCoreColor, nozzleGlow * 0.72 + shock * 0.28);
    col += vec3(0.85, 0.97, 1.0) * nozzleGlow * 1.15;

    float throttle = clamp(uBurnIntensity, 0.0, 1.0);
    float intensity = (0.35 + 1.45 * throttle) * (0.72 + 0.28 * shock);
    float alpha = clamp(axialFade * edgeSoft * (0.28 + 0.72 * throttle), 0.0, 0.95);

    gl_FragColor = vec4(col * intensity, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createKryptonIonPlumeMaterial(burnIntensity = 0.25): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: KRYPTON_ION_PLUME_VERTEX_SHADER,
    fragmentShader: KRYPTON_ION_PLUME_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uBurnIntensity: { value: burnIntensity },
      uCoreColor: { value: new THREE.Color('#67e8f9') },
      uHaloColor: { value: new THREE.Color('#6366f1') },
    },
  });
  mat.userData.tvtCustomShader = 'KryptonIonPlumeGLSL';
  return mat;
}

export function updateKryptonIonPlumeUniforms(
  mat: THREE.ShaderMaterial,
  timeSec: number,
  burnIntensity: number,
): void {
  mat.uniforms.uTime.value = timeSec;
  mat.uniforms.uBurnIntensity.value = burnIntensity;
}

// ---------------------------------------------------------------------------
// 4. PhotonicIslFilamentGLSL
// Coherent 1550 nm Optical Inter-Satellite Link (ISL) additive core + halo
// laser filament shader with smooth exponential range attenuation (zero opaque white rods!).
// ---------------------------------------------------------------------------

export const PHOTONIC_ISL_FILAMENT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const PHOTONIC_ISL_FILAMENT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uHaloColor;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    // vUv.x = axial progress [0 at LCT aperture -> 1 at far range]
    float axial = clamp(vUv.x, 0.0, 1.0);
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

    // Coherent Gaussian laser core + wide photonic scattering halo
    float core = pow(ndotv, 6.2);
    float halo = pow(ndotv, 1.45) * 0.42;

    // Exponential range attenuation + aperture launch taper
    float rangeAtten = exp(-axial * 2.25) * (1.0 - smoothstep(0.74, 1.0, axial)) * smoothstep(0.0, 0.03, axial);

    // Subtle coherent 100 Gbps optical packet modulation
    float carrier = 0.86 + 0.14 * sin(axial * 34.0 - uTime * 13.0);

    vec3 col = uHaloColor * halo + uCoreColor * core * 1.15;
    float alpha = clamp((halo + core) * rangeAtten * carrier * uIntensity, 0.0, 0.92);

    gl_FragColor = vec4(col * rangeAtten * carrier * uIntensity, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createPhotonicIslFilamentMaterial(
  coreHex = '#7dd3fc',
  haloHex = '#0284c7',
  intensity = 0.88,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    vertexShader: PHOTONIC_ISL_FILAMENT_VERTEX_SHADER,
    fragmentShader: PHOTONIC_ISL_FILAMENT_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uHaloColor: { value: new THREE.Color(haloHex) },
      uIntensity: { value: intensity },
    },
  });
  mat.userData.tvtCustomShader = 'PhotonicIslFilamentGLSL';
  return mat;
}

export function updatePhotonicIslFilamentUniforms(
  mat: THREE.ShaderMaterial,
  timeSec: number,
): void {
  mat.uniforms.uTime.value = timeSec;
}
