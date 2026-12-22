import { Mesh, Shader, UniformGroup, type Container, type TextureSource } from 'pixi.js';
import type { PartArt } from './parts';
import { createPlateMesh, itemVertex, lampGlsl, quad, type PlateLook, type SceneUniforms } from './shaders';

/** Lit part: metal or enamel with height-based relief, grime and its own soft drop shadow. */
const partFragment = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vPos;
in vec2 vAxis;
out vec4 finalColor;
uniform sampler2D uAlbedo;
uniform sampler2D uData;
uniform sampler2D uNoise;
uniform vec4 uColor;
uniform vec2 uLight;
uniform float uSweep;
uniform float uGrime;
uniform float uLift;
${lampGlsl}
float bell(float x, float c, float w) {
  float t = (x - c) / w;
  return exp(-t * t);
}

vec2 slope(float lod, float texels) {
  float e = texels / float(textureSize(uData, 0).x);
  return vec2(
    textureLod(uData, vUV + vec2(e, 0.0), lod).r - textureLod(uData, vUV - vec2(e, 0.0), lod).r,
    textureLod(uData, vUV + vec2(0.0, e), lod).r - textureLod(uData, vUV - vec2(0.0, e), lod).r);
}

void main() {
  float scale = max(length(vAxis), 1e-3);
  vec2 axis = vAxis / scale;
  // Part space to scene space, so the light stays fixed while parts rotate.
  mat2 rot = mat2(axis, vec2(-axis.y, axis.x));

  vec4 c = texture(uAlbedo, vUV);
  vec3 data = texture(uData, vUV).rgb;
  vec3 albedo = c.a > 0.001 ? c.rgb / c.a : vec3(0.0);
  float alpha = c.a;

  vec2 g = rot * (slope(0.0, 1.0) * 0.8 + slope(2.0, 4.0) * 0.9);
  vec3 N = normalize(vec3(-g, 1.0));
  vec3 L = normalize(vec3(uLight - vPos, 0.75));
  float diffuse = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);

  float n = texture(uNoise, vUV * 1.7 + 0.2).g * 0.65 + texture(uNoise, vUV * 1.3).r * 0.35;
  float grime = smoothstep(1.0 - uGrime, 1.18 - uGrime, n * 0.75 + 0.25) * step(0.02, data.r);
  albedo = mix(albedo, mix(vec3(0.20, 0.17, 0.12), vec3(0.40, 0.35, 0.26), n), grime * 0.9);
  alpha = max(alpha, grime * 0.8);
  float metal = data.g * (1.0 - grime);

  vec2 local = rot * (vUV * 2.0 - 1.0);
  float r = length(local);
  vec2 dir = local / max(r, 1e-3);
  float lathe = texture(uNoise, vec2(r * 2.6, 0.31)).b - 0.5;
  float wedge = pow(abs(dot(dir, normalize(uLight + 1e-3))), 8.0) * (0.9 + lathe) * smoothstep(0.02, 0.25, r);
  float sheen = pow(0.5 + 0.5 * sin(dot(vPos, vec2(3.1, 2.2)) + uLight.x * 6.0), 3.0);
  float shine = mix(sheen * 0.45, wedge * 0.8, data.b);

  vec3 matte = albedo * (0.34 + 0.80 * diffuse) + spec * 0.07;
  vec3 steel = albedo * (0.20 + 0.72 * diffuse + shine) + vec3(1.0, 0.94, 0.84) * spec * 0.38;
  vec3 color = mix(matte, steel, metal);
  color += vec3(1.0, 0.96, 0.88) * bell(dot(vPos, vec2(0.86, -0.51)), uSweep, 0.12) * (0.12 + 0.45 * metal);

  // Shadow: a blurred, shifted copy of the silhouette below the part.
  vec2 offset = transpose(rot) * vec2(0.55, 0.85) * (0.022 + 0.07 * uLift) / scale * 0.5;
  float shadow = textureLod(uAlbedo, vUV - offset, 3.0 + uLift).a * (0.55 - 0.15 * uLift);
  shadow *= 1.0 - alpha;
  color = lamplit(color, vPos);
  finalColor = vec4(color * alpha, alpha + shadow) * uColor.a;
}`;

/** Erasable film over a part: 0 = mud on glass, 1 = dull haze on metal, 2 = paint in the grooves, 3 = rust. */
const filmFragment = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform sampler2D uMask;
uniform sampler2D uNoise;
uniform sampler2D uArea;
uniform vec4 uColor;
uniform vec2 uLight;
uniform float uKind;
uniform float uAmount;
uniform float uHint;
uniform vec3 uPaint;
${lampGlsl}
const float CLEAN = 0.16;

float crust(vec2 uv) {
  return texture(uMask, uv).r * 0.7 + texture(uNoise, uv * 2.3).g * 0.24;
}

void main() {
  float m = texture(uMask, vUV).r;
  vec4 n = texture(uNoise, vUV * 1.9 + 0.11);
  float grain = texture(uNoise, vUV * 3.1).b;
  const float T = 1.0 / 512.0;
  vec3 L = normalize(vec3(uLight - vPos, 0.75));
  vec4 result = vec4(0.0);

  if (uKind < 0.5) {
    float d = texture(uArea, vUV).r;
    float edge = 1.0 - smoothstep(-0.006, 0.0, d);
    vec2 g = vec2(crust(vUV + vec2(T, 0.0)) - crust(vUV - vec2(T, 0.0)), crust(vUV + vec2(0.0, T)) - crust(vUV - vec2(0.0, T)));
    float light = max(dot(normalize(vec3(-g * 6.0, 1.0)), L), 0.0);
    vec3 dirt = mix(vec3(0.17, 0.155, 0.125), vec3(0.43, 0.40, 0.33), n.r * 0.65 + n.g * 0.35);
    dirt *= (0.9 + 0.25 * grain) * (0.28 + 0.95 * light);
    dirt += vec3(0.9, 0.8, 0.6) * uHint * 0.28;
    // Wet streaks stay visible until the last pass.
    float smear = smoothstep(0.0, CLEAN, m) * 0.30;
    float a = max(smoothstep(CLEAN, CLEAN + 0.14, m) * 0.985, smear) * edge;
    result = vec4(mix(vec3(0.45, 0.43, 0.38), dirt, smoothstep(CLEAN * 0.6, CLEAN + 0.1, m)) * a, a);
  } else if (uKind < 1.5) {
    float edge = 1.0 - smoothstep(-0.006, 0.0, texture(uArea, vUV).r);
    float light = 0.45 + 0.75 * max(L.z, 0.0);
    vec3 haze = mix(vec3(0.30, 0.27, 0.23), vec3(0.45, 0.42, 0.37), n.g) * light * (0.85 + 0.3 * grain);
    haze += vec3(0.9, 0.8, 0.6) * uHint * 0.22;
    float a = smoothstep(0.02, 0.62, m) * 0.86 * edge;
    result = vec4(haze * a, a);
  } else if (uKind > 2.5) {
    // Flaky rust from the second channel of the mask.
    const vec2 E = vec2(1.0 / 512.0, 0.0);
    float r = texture(uMask, vUV).g;
    float edge = 1.0 - smoothstep(-0.006, 0.0, texture(uArea, vUV).r);
    vec2 g = vec2(texture(uMask, vUV + E.xy).g - texture(uMask, vUV - E.xy).g, texture(uMask, vUV + E.yx).g - texture(uMask, vUV - E.yx).g);
    float light = 0.3 + 0.95 * max(dot(normalize(vec3(-(g + (n.ba - 0.5) * 0.2) * 3.0, 1.0)), L), 0.0);
    vec3 rust = mix(vec3(0.24, 0.085, 0.035), vec3(0.66, 0.27, 0.07), n.r * 0.5 + grain * 0.5) * light;
    rust += vec3(1.0, 0.6, 0.2) * uHint * 0.25;
    float a = smoothstep(CLEAN, CLEAN + 0.12, r) * 0.96 * edge;
    result = vec4(rust * a, a);
  } else {
    float ink = texture(uArea, vUV).a;
    // The numerals darken from the groove centre outwards while the paint spreads.
    float soft = textureLod(uArea, vUV, 2.0).a;
    float wet = uAmount > 1.5 ? 1.0 : 1.0 - m;
    float a = ink * smoothstep(1.0 - soft * 0.75, 1.15 - soft * 0.75, wet * 1.2);
    float e = 1.5 / 1024.0;
    vec2 g = vec2(
      textureLod(uArea, vUV + vec2(e, 0.0), 1.0).a - textureLod(uArea, vUV - vec2(e, 0.0), 1.0).a,
      textureLod(uArea, vUV + vec2(0.0, e), 1.0).a - textureLod(uArea, vUV - vec2(0.0, e), 1.0).a);
    vec3 N = normalize(vec3(-g * 1.4, 1.0));
    float gloss = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 24.0);
    vec3 paint = uPaint * (0.7 + 0.6 * L.z) + gloss * 0.16;
    float glow = ink * (1.0 - a) * uHint * 0.7;
    result = vec4(paint * a + vec3(1.0, 0.62, 0.15) * glow, a + glow * 0.5);
  }
  result.rgb = lamplit(result.rgb, vPos);
  finalColor = result * min(uAmount, 1.0) * uColor.a;
}`;

const waterFragment = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vPos;
out vec4 finalColor;
uniform sampler2D uNoise;
uniform vec4 uColor;
uniform vec2 uLight;
uniform float uTime;
uniform float uMurk;
uniform float uStir;

void main() {
  vec2 p = vUV * 2.0 - 1.0;
  float r = length(p);
  float edge = 1.0 - smoothstep(0.985, 1.0, r);
  vec2 q = vUV * 1.1;
  float a = texture(uNoise, q + vec2(uTime * 0.021, uTime * 0.013)).g;
  float b = texture(uNoise, q * 1.3 - vec2(uTime * 0.017, -uTime * 0.02)).a;
  float ripple = sin(r * 34.0 - uTime * 7.0) * uStir * 0.12;
  float caustic = pow(1.0 - abs(a - b + ripple) * 2.2, 7.0);
  float cloud = smoothstep(0.25, 0.75, texture(uNoise, q * 0.8 + vec2(a, b) * 0.25 + uTime * 0.01).r);
  vec3 clear = vec3(0.30, 0.62, 0.70);
  vec3 murky = mix(vec3(0.34, 0.28, 0.17), vec3(0.50, 0.43, 0.28), cloud);
  vec3 color = mix(clear, murky, uMurk);
  float alpha = mix(0.34, 0.66, uMurk * (0.6 + 0.4 * cloud)) + 0.18 * smoothstep(0.7, 1.0, r);
  color += vec3(0.9, 1.0, 1.0) * max(caustic, 0.0) * 0.30 * (1.0 - 0.6 * uMurk);
  color += pow(max(1.0 - length(p - uLight * 0.9) * 1.6, 0.0), 2.0) * 0.35;
  alpha *= edge * uColor.a;
  finalColor = vec4(color * alpha, alpha);
}`;

export interface PartMesh { mesh: Container; uniforms: { uGrime: number; uLift: number } }

export class Materials {
  constructor(
    private readonly scene: UniformGroup<SceneUniforms>,
    private readonly noise: TextureSource,
  ) {}

  /** @param half half-size of the quad in the parent's units */
  part(art: PartArt, half: number): PartMesh {
    const group = new UniformGroup({
      uGrime: { value: 0, type: 'f32' },
      uLift: { value: 0, type: 'f32' },
    });
    const shader = Shader.from({
      gl: { vertex: itemVertex, fragment: partFragment },
      resources: {
        uAlbedo: art.albedo,
        uData: art.data,
        uNoise: this.noise,
        uAlbedoSampler: art.albedo.style,
        uDataSampler: art.data.style,
        uNoiseSampler: this.noise.style,
        sceneUniforms: this.scene,
        partUniforms: group,
      },
    });
    const mesh = new Mesh({ geometry: quad(-1, -1, 1, 1), shader });
    mesh.scale.set(half);
    return { mesh, uniforms: group.uniforms };
  }

  /** @param area an outline for mud and haze, grooves for paint */
  film(mask: TextureSource, area: TextureSource, kind: 0 | 1 | 2 | 3, paint: readonly number[] = [0.045, 0.1, 0.3]) {
    const group = new UniformGroup({
      uKind: { value: kind, type: 'f32' },
      uAmount: { value: 0, type: 'f32' },
      uHint: { value: 0, type: 'f32' },
      uPaint: { value: new Float32Array(paint), type: 'vec3<f32>' },
    });
    const shader = Shader.from({
      gl: { vertex: itemVertex, fragment: filmFragment },
      resources: {
        uMask: mask,
        uNoise: this.noise,
        uArea: area,
        uMaskSampler: mask.style,
        uNoiseSampler: this.noise.style,
        uAreaSampler: area.style,
        sceneUniforms: this.scene,
        filmUniforms: group,
      },
    });
    return { mesh: new Mesh({ geometry: quad(-1, -1, 1, 1), shader }), uniforms: group.uniforms };
  }

  plate(mask: TextureSource, look: PlateLook) {
    return createPlateMesh(this.scene, mask, this.noise, look);
  }

  water(radius: number) {
    const group = new UniformGroup({
      uMurk: { value: 0, type: 'f32' },
      uStir: { value: 0, type: 'f32' },
    });
    const shader = Shader.from({
      gl: { vertex: itemVertex, fragment: waterFragment },
      resources: { uNoise: this.noise, uNoiseSampler: this.noise.style, sceneUniforms: this.scene, waterUniforms: group },
    });
    const mesh = new Mesh({ geometry: quad(-1, -1, 1, 1), shader });
    mesh.scale.set(radius);
    return { mesh, uniforms: group.uniforms };
  }
}
