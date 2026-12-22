import { Mesh, MeshGeometry, Shader, UniformGroup, type TextureSource } from 'pixi.js';

/** Shared by every lit fragment shader. */
export const lampGlsl = `uniform vec4 uFlame;
// Lantern light: xy = flame position, z = power, w = how dark the workshop is.
vec3 lamplit(vec3 c, vec2 at) {
  vec2 v = at - uFlame.xy;
  return c * (mix(1.0, 0.13, uFlame.w) + vec3(1.35, 0.95, 0.52) * uFlame.z * exp(-dot(v, v) * 0.75));
}
`;

const vertex = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;

/** Also passes the position and orientation in scene units, so all parts share one light. */
export const itemVertex = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
out vec2 vPos;
out vec2 vAxis;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec3 uStage;
void main() {
  mat3 model = uWorldTransformMatrix * uTransformMatrix;
  vec3 world = model * vec3(aPosition, 1.0);
  gl_Position = vec4((uProjectionMatrix * world).xy, 0.0, 1.0);
  vUV = aUV;
  vPos = (world.xy - uStage.xy) / uStage.z;
  vAxis = model[0].xy / uStage.z;
}`;

const itemFragment = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform vec4 uColor;
uniform float uLayers;
uniform sampler2D uMask;
uniform sampler2D uNoise;
uniform sampler2D uEngrave;
uniform vec2 uLight;
uniform float uSweep;
uniform float uDirtHint;
uniform float uRustHint;
uniform float uShine;
uniform float uFlat;
uniform vec3 uMetal;
uniform vec3 uInlay;
uniform vec3 uRustDark;
uniform vec3 uRustLight;
uniform sampler2D uShape;
// xy = centre, z = radius, w = depth.
uniform vec4 uDents[5];
${lampGlsl}
const float CLEAN = 0.16;

float shapeAt(vec2 uv) { return texture(uShape, uv).r; }

float bell(float x, float c, float w) {
  float t = (x - c) / w;
  return exp(-t * t);
}

// Thickness of both layers plus their surface grain.
vec2 crust(vec2 uv) {
  vec2 m = texture(uMask, uv).rg;
  vec4 n = texture(uNoise, uv * 2.3);
  float grain = texture(uNoise, uv * 1.7 + 0.37).b;
  return vec2(m.r * 0.7 + n.g * 0.22 + grain * 0.07, m.g * 0.8 + n.g * 0.30 + grain * 0.22);
}

void main() {
  vec2 p = vUV * 2.0 - 1.0;
  float d = shapeAt(vUV);
  const float S = 2.0 / 256.0;
  vec2 outwards = vec2(shapeAt(vUV + vec2(S, 0.0)) - shapeAt(vUV - vec2(S, 0.0)), shapeAt(vUV + vec2(0.0, S)) - shapeAt(vUV - vec2(0.0, S)));
  outwards /= max(length(outwards), 1e-3);
  float aa = fwidth(d);
  float alpha = 1.0 - smoothstep(-aa, aa * 0.5, d);
  float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  vec3 L = normalize(vec3(uLight - vPos, 0.75));

  // Steel: domed, lathe-turned, with a raised rim.
  float e = texture(uEngrave, vUV).r;
  const float E = 1.6 / 1024.0;
  vec2 eg = vec2(
    texture(uEngrave, vUV + vec2(E, 0.0)).r - texture(uEngrave, vUV - vec2(E, 0.0)).r,
    texture(uEngrave, vUV + vec2(0.0, E)).r - texture(uEngrave, vUV - vec2(0.0, E)).r);
  // Round parts are turned on a lathe, flat ones are brushed along X.
  float lathe = texture(uNoise, vec2(mix(r, p.y, uFlat) * 2.6, 0.31)).b - 0.5;
  float rim = bell(d, -0.015, 0.018) * 1.5 - bell(d, -0.095, 0.014) * 1.1;
  vec2 dent = vec2(0.0);
  float hollow = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 v = (p - uDents[i].xy) / max(uDents[i].z, 1e-3);
    float k = exp(-dot(v, v) * 2.2) * uDents[i].w;
    dent += v * k;
    hollow += k;
  }
  vec3 N = normalize(vec3(p * 0.22 - dent * 2.6 + outwards * rim + mix(dir, vec2(0.0, 1.0), uFlat) * lathe * 0.10 - eg * 0.9, 1.0));
  float diffuse = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 48.0);
  // Turned metal shows opposite bright wedges that follow the light.
  float along = abs(dot(dir, normalize(uLight + vec2(1e-3))));
  float across = abs(dot(dir, normalize(vec2(-uLight.y, uLight.x) + vec2(0.35, 0.2))));
  float wedge = pow(along, 9.0) * 0.55 + pow(across, 22.0) * 0.22;
  wedge *= smoothstep(0.02, 0.30, r);
  float sheen = pow(0.5 + 0.5 * sin(dot(vPos, vec2(2.2, 2.9)) + uLight.x * 7.0), 4.0) * 0.55;
  wedge = mix(wedge, sheen, uFlat) * (0.85 + lathe * 0.9);
  float groove = 1.0 - e;
  vec3 base = mix(uMetal, uInlay, groove) * (1.0 - 0.45 * min(hollow, 1.0));
  vec3 metal = base * (0.16 + 0.62 * diffuse) + base * wedge * (0.9 + 0.5 * uShine);
  metal += vec3(1.0, 0.95, 0.85) * spec * (0.32 + 0.35 * uShine);
  float band = bell(dot(vPos, vec2(0.86, -0.51)), uSweep, 0.13);
  metal += vec3(1.0, 0.96, 0.88) * band * (0.55 + 0.5 * groove);

  // Layers.
  vec2 m = texture(uMask, vUV).rg * uLayers;
  float dirtA = smoothstep(CLEAN, CLEAN + 0.12, m.r);
  float rustA = smoothstep(CLEAN, CLEAN + 0.14, m.g);
  const float T = 1.0 / 512.0;
  vec2 cx = crust(vUV + vec2(T, 0.0)) - crust(vUV - vec2(T, 0.0));
  vec2 cy = crust(vUV + vec2(0.0, T)) - crust(vUV - vec2(0.0, T));
  vec4 n = texture(uNoise, vUV * 1.9 + 0.11);
  float grain = texture(uNoise, vUV * 3.1).b;

  // Crust edges cast a short shadow on what lies below.
  vec2 toLight = normalize(uLight - vPos + vec2(1e-3)) * 0.007;
  vec2 ms = texture(uMask, vUV + toLight).rg * uLayers;
  float rustShadow = smoothstep(CLEAN, CLEAN + 0.25, ms.g) * (1.0 - rustA);
  float dirtShadow = smoothstep(CLEAN, CLEAN + 0.25, ms.r) * (1.0 - dirtA);

  metal *= mix(vec3(1.0), vec3(0.72, 0.52, 0.36), smoothstep(0.0, CLEAN, m.g) * 0.7);
  metal *= 1.0 - 0.5 * rustShadow;

  vec3 rustN = normalize(vec3(vec2(cx.y, cy.y) * -5.5 + p * 0.2, 1.0));
  float rustL = max(dot(rustN, L), 0.0);
  vec3 rust = mix(uRustDark, uRustLight, smoothstep(0.25, 0.75, n.g));
  rust = mix(rust, uRustLight * 1.35 + 0.02, smoothstep(0.62, 0.95, grain) * 0.55);
  rust *= 0.22 + 1.05 * rustL;
  rust += vec3(1.0, 0.6, 0.25) * uRustHint * 0.35;
  vec3 color = mix(metal, rust, rustA);

  color *= mix(vec3(1.0), vec3(0.80, 0.77, 0.70), smoothstep(0.0, CLEAN, m.r) * 0.8);
  color *= 1.0 - 0.45 * dirtShadow;

  vec3 dirtN = normalize(vec3(vec2(cx.x, cy.x) * -6.5 + p * 0.2, 1.0));
  float dirtL = max(dot(dirtN, L), 0.0);
  vec3 dirt = mix(vec3(0.17, 0.155, 0.125), vec3(0.43, 0.40, 0.33), n.r * 0.65 + n.g * 0.35);
  dirt *= 0.9 + 0.25 * grain;
  // The buried rim and engraving are faintly readable through the dirt: a hint of what is below.
  dirt *= 1.0 - 0.16 * groove * (1.0 - m.r * 0.6);
  dirt *= 1.0 + 0.30 * (bell(d, -0.06, 0.025) - bell(d, -0.105, 0.014));
  dirt *= 0.28 + 0.95 * dirtL;
  dirt += vec3(0.9, 0.8, 0.6) * uDirtHint * 0.28;
  color = mix(color, dirt, dirtA);

  color *= 0.55 + 0.45 * smoothstep(0.0, 0.025, -d);
  // Shadow on whatever lies below.
  color = lamplit(color, vPos);
  float shadow = (1.0 - smoothstep(-0.03, 0.09, shapeAt(vUV - vec2(0.01, 0.0175)))) * 0.5 * (1.0 - alpha);
  finalColor = vec4(color * alpha, alpha + shadow) * uColor.a;
}`;

const benchFragment = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uNoise;
uniform vec2 uBenchSize;
uniform vec3 uItem;
uniform vec3 uPad;
uniform vec3 uWoodDark;
uniform vec3 uWoodLight;
${lampGlsl}
void main() {
  // Item-relative coordinates, so the bench scales together with the item.
  vec2 p = (vUV * uBenchSize - uItem.xy) / uItem.z;
  float warp = texture(uNoise, p * vec2(0.05, 0.11)).r;
  float plank = floor(p.y / 0.92 + 0.5);
  float seam = abs(fract(p.y / 0.92) - 0.5) * 0.92;
  vec2 g = vec2(p.x * 0.07 + plank * 0.37, p.y * 0.9 + warp * 0.55 + plank * 0.21);
  float grainA = texture(uNoise, g).g;
  float grainB = texture(uNoise, g * vec2(3.0, 3.3)).b;
  vec3 wood = mix(uWoodDark, uWoodLight, grainA * 0.8 + grainB * 0.25);
  wood *= 0.92 + 0.12 * sin(plank * 2.4);
  wood *= 0.45 + 0.55 * smoothstep(0.0, 0.016, seam);

  // Felt pad under the item.
  float r = length(p);
  float felt = 1.0 - smoothstep(1.02, 1.03, r);
  float fibre = texture(uNoise, p * 1.4).b * 0.6 + texture(uNoise, p.yx * 2.3).b * 0.4;
  vec3 pad = uPad * (0.65 + 0.7 * fibre);
  pad *= 1.0 - 0.35 * smoothstep(0.985, 1.0, r) + 0.5 * exp(-pow((r - 0.965) / 0.007, 2.0)) * step(0.4, fract(atan(p.y, p.x) * 14.0));
  wood *= 1.0 - 0.55 * exp(-pow(max(length(p - vec2(0.02, 0.035)) - 1.0, 0.0) / 0.06, 2.0));
  vec3 color = mix(wood, pad, felt);

  // Warm lamp falloff. Parts bring their own shadows.
  float lamp = exp(-dot(p - vec2(-0.35, -0.5), p - vec2(-0.35, -0.5)) * 0.16);
  color *= vec3(1.12, 1.0, 0.84) * (0.30 + 1.05 * lamp);
  finalColor = vec4(lamplit(color, p), 1.0);
}`;

export const quad = (x0: number, y0: number, x1: number, y1: number) =>
  new MeshGeometry({
    positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });

export type SceneUniforms = {
  uStage: { value: Float32Array; type: 'vec3<f32>' };
  uLight: { value: Float32Array; type: 'vec2<f32>' };
  uSweep: { value: number; type: 'f32' };
  uTime: { value: number; type: 'f32' };
  uFlame: { value: Float32Array; type: 'vec4<f32>' };
};

export const createSceneUniforms = () =>
  new UniformGroup<SceneUniforms>({
    uStage: { value: new Float32Array([0, 0, 1]), type: 'vec3<f32>' },
    uLight: { value: new Float32Array([-0.45, -0.55]), type: 'vec2<f32>' },
    uSweep: { value: 9, type: 'f32' },
    uTime: { value: 0, type: 'f32' },
    uFlame: { value: new Float32Array([0, 0, 0, 0]), type: 'vec4<f32>' },
  });

type Rgb = readonly [number, number, number];

export interface PlateLook {
  engrave: TextureSource;
  shape: TextureSource;
  metal: Rgb;
  /** Colour in the engraved grooves. */
  inlay: Rgb;
  /** Dark and light tone of the corrosion. */
  rust: readonly [Rgb, Rgb];
  /** Brushed instead of lathe-turned. */
  flat?: boolean;
}

export const RUST_TONES: PlateLook['rust'] = [[0.24, 0.085, 0.035], [0.66, 0.27, 0.07]];

/** An engraved plate: metal, corrosion and dirt. */
export function createPlateMesh(scene: UniformGroup<SceneUniforms>, mask: TextureSource, noise: TextureSource, look: PlateLook) {
  const { engrave, shape } = look;
  const rgb = (c: Rgb) => ({ value: new Float32Array(c), type: 'vec3<f32>' as const });
  const uniforms = new UniformGroup({
    uLayers: { value: 1, type: 'f32' },
    uDirtHint: { value: 0, type: 'f32' },
    uRustHint: { value: 0, type: 'f32' },
    uShine: { value: 0, type: 'f32' },
    uFlat: { value: look.flat ? 1 : 0, type: 'f32' },
    uMetal: rgb(look.metal),
    uInlay: rgb(look.inlay),
    uRustDark: rgb(look.rust[0]),
    uRustLight: rgb(look.rust[1]),
    uDents: { value: new Float32Array(20), type: 'vec4<f32>', size: 5 },
  });
  const shader = Shader.from({
    gl: { vertex: itemVertex, fragment: itemFragment },
    resources: {
      uMask: mask,
      uNoise: noise,
      uEngrave: engrave,
      uMaskSampler: mask.style,
      uNoiseSampler: noise.style,
      uEngraveSampler: engrave.style,
      uShape: shape,
      uShapeSampler: shape.style,
      sceneUniforms: scene,
      lidUniforms: uniforms,
    },
  });
  const mesh = new Mesh({ geometry: quad(-1, -1, 1, 1), shader });
  return { mesh, uniforms: uniforms.uniforms };
}

export function createBenchMesh(scene: UniformGroup<SceneUniforms>, noise: TextureSource) {
  const uniforms = new UniformGroup({
    uBenchSize: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
    uItem: { value: new Float32Array([0, 0, 1]), type: 'vec3<f32>' },
    uPad: { value: new Float32Array([0.075, 0.17, 0.155]), type: 'vec3<f32>' },
    uWoodDark: { value: new Float32Array([0.17, 0.095, 0.055]), type: 'vec3<f32>' },
    uWoodLight: { value: new Float32Array([0.4, 0.24, 0.135]), type: 'vec3<f32>' },
  });
  const shader = Shader.from({
    gl: { vertex, fragment: benchFragment },
    resources: { uNoise: noise, uNoiseSampler: noise.style, sceneUniforms: scene, benchUniforms: uniforms },
  });
  const mesh = new Mesh({ geometry: quad(0, 0, 1, 1), shader });
  return { mesh, uniforms: uniforms.uniforms };
}
