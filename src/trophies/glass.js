// 獎座的玻璃：光從正面折進去，在閃電裡面走到另一邊，折出來或反射回去繼續走，最後看到攝影棚、底座或球。
// three 內建的玻璃只折一次，看起來像灰色塑膠；這裡每一點自己走完這段路，跟架上算好的圖才像同一座。
// 形狀用「離外框多遠」的圖（bolt.bin 後半）：平面外框往前後各拉 FLAT，邊緣再包一圈半徑 ROUND 的圓角。
import { ClampToEdgeWrapping, Color, DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, RGBAFormat, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three'

const lights = (list) =>
  list.map(([at, to, w, h, power, tint = [1, 1, 1]]) => {
    const c = new Vector3(...at)
    const n = new Vector3(...to).sub(c).normalize()
    const right = new Vector3(0, 1, 0).cross(n).normalize()
    return { c, n, u: right.clone().multiplyScalar(2 / w), v: n.clone().cross(right).multiplyScalar(2 / h), glow: new Vector3(...tint).multiplyScalar(power / (w * h * Math.PI)) }
  })
const ramp = (stops) => stops.map(([at, hex]) => { const c = new Color(hex); return new Vector4(c.r, c.g, c.b, at) })

/** 攝影棚：顏色只看方向有多偏左右（正後面亮、斜的一圈白、兩側黑），再加幾片燈。跟架上的圖用同一組數字 */
export const STUDIO = {
  light: {
    ramp: ramp([[0.12, '#eeeef1'], [0.3, '#e6e6ea'], [0.4, '#ffffff'], [0.5, '#ffffff'], [0.6, '#77777f'], [0.85, '#1c1c22']]),
    lights: lights([[[-4, 5.5, 3.5], [0, 1.2, 0], 2.2, 3.4, 230], [[4.6, 3.4, 1], [0, 1.4, 0], 0.7, 4, 80]]),
    mean: new Color('#9a9aa2'),
    tint: new Vector3(0.94, 0.95, 0.955)
  },
  dark: {
    ramp: ramp([[0.1, '#3a3745'], [0.28, '#2a2834'], [0.4, '#e9e6f5'], [0.47, '#cfcae6'], [0.58, '#35323f'], [0.9, '#8d86a8']]),
    lights: lights([
      [[-4, 5.5, 3.5], [0, 1.2, 0], 2.2, 3.4, 248],
      [[4.6, 3.4, 1], [0, 1.4, 0], 0.7, 4, 90],
      [[-3.6, 2.4, -3.2], [0, 1.4, 0], 0.8, 4, 315, [0.93, 0.91, 1]],
      [[3.4, 3, -3.6], [0, 1.4, 0], 0.9, 4, 315, [0.96, 0.95, 1]]
    ]),
    mean: new Color('#6f6a84'),
    tint: new Vector3(0.98, 0.985, 0.99)
  }
}

/** 同一個攝影棚的環境圖，給球和底座反光用 */
export function studioMap({ ramp: r, lights: ls }, w = 256, h = 128) {
  const data = new Uint16Array(w * h * 4)
  const from = new Vector3(0, 1.2, 0)
  const d = new Vector3()
  const p = new Vector3()
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const up = ((j + 0.5) / h - 0.5) * Math.PI
      const round = ((i + 0.5) / w - 0.5) * Math.PI * 2
      d.set(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round))
      const x = Math.abs(d.x)
      let k = 0
      while (k < r.length - 2 && x > r[k + 1].w) k++
      const t = Math.min(1, Math.max(0, (x - r[k].w) / (r[k + 1].w - r[k].w)))
      const c = [0, 1, 2].map((n) => r[k].getComponent(n) * (1 - t) + r[k + 1].getComponent(n) * t)
      for (const l of ls) {
        const face = d.dot(l.n)
        if (face >= 0) continue
        p.copy(l.c).sub(from)
        p.copy(d).multiplyScalar(p.dot(l.n) / face).add(from).sub(l.c)
        if (Math.abs(p.dot(l.u)) < 1 && Math.abs(p.dot(l.v)) < 1) l.glow.toArray().forEach((g, n) => (c[n] += g * 0.07)) // 燈照原本的亮度，球和底座會整個發白
      }
      c.concat(1).forEach((v, n) => (data[(j * w + i) * 4 + n] = DataUtils.toHalfFloat(v)))
    }
  const tex = new DataTexture(data, w, h, RGBAFormat, HalfFloatType, EquirectangularReflectionMapping, undefined, undefined, LinearFilter, LinearFilter)
  tex.needsUpdate = true
  return tex
}

/** bolt.bin 後半的距離圖 → 貼圖（r 離外框多遠，裡面是負的；gb 往外的方向） */
function outline(buf, at) {
  const v = new DataView(buf)
  const w = v.getUint32(at, true)
  const h = v.getUint32(at + 4, true)
  const [x, y, cell, unit] = [8, 12, 16, 20].map((o) => v.getFloat32(at + o, true))
  const src = new Int16Array(buf, at + 24, w * h)
  const out = new Uint16Array(w * h * 4)
  const get = (i, j) => src[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))] * unit
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const gx = get(i + 1, j) - get(i - 1, j)
      const gy = get(i, j + 1) - get(i, j - 1)
      const n = Math.hypot(gx, gy) || 1
      const o = (j * w + i) * 4
      out[o] = DataUtils.toHalfFloat(get(i, j))
      out[o + 1] = DataUtils.toHalfFloat(gx / n)
      out[o + 2] = DataUtils.toHalfFloat(gy / n)
    }
  const tex = new DataTexture(out, w, h, RGBAFormat, HalfFloatType, undefined, ClampToEdgeWrapping, ClampToEdgeWrapping, LinearFilter, LinearFilter)
  tex.needsUpdate = true
  return { tex, min: new Vector2(x, y), size: new Vector2(w * cell, h * cell) }
}

export function tracedGlass(buf, at, { box, ball }) {
  const map = outline(buf, at)
  const m = new ShaderMaterial({
    uniforms: {
      uShape: { value: map.tex },
      uMin: { value: map.min },
      uSize: { value: map.size },
      uRamp: { value: STUDIO.light.ramp },
      uTint: { value: STUDIO.light.tint },
      uMean: { value: STUDIO.light.mean },
      uLit: { value: 2 },
      uAt: { value: [] },
      uFace: { value: [] },
      uAcross: { value: [] },
      uAlong: { value: [] },
      uGlow: { value: [] },
      uBox: { value: new Vector3(...box) },
      uBall: { value: new Vector4(...ball) },
      uBallColor: { value: new Color() },
      uBoxColor: { value: new Color() },
      uWords: { value: null },
      uBack: { value: new Vector4() }, // 名字那面牆：寬、中心高度、多後面、高
      uBackX: { value: 0 },
      uFade: { value: 1 },
      uLift: { value: new Color(0, 0, 0) }, // 黑底：玻璃自己帶一點光
      uHops: { value: 6 },
      uFine: { value: 1 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vAt = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp sampler2D;
      varying vec3 vAt;
      uniform sampler2D uShape;
      uniform vec2 uMin, uSize;
      uniform mat4 modelMatrix;
      uniform vec4 uRamp[6];
      uniform vec3 uLift, uMean, uTint, uBox, uBallColor, uBoxColor;
      uniform vec4 uBall, uBack;
      uniform sampler2D uWords;
      uniform float uBackX, uFade;
      uniform int uLit, uHops, uFine;
      uniform vec3 uAt[4], uFace[4], uAcross[4], uAlong[4], uGlow[4];
      const float ROUND = 0.05;
      const float FLAT = 0.14;
      const float IOR = 1.47;

      vec3 edge(vec2 p) { return texture2D(uShape, (p - uMin) / uSize).xyz; }
      float shape(vec3 p) {
        vec2 q = vec2(edge(p.xy).x + ROUND, abs(p.z) - FLAT);
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - ROUND;
      }
      vec3 outward(vec3 p) {
        vec3 e = edge(p.xy);
        vec2 q = vec2(e.x + ROUND, abs(p.z) - FLAT);
        vec2 k = q.x > 0.0 && q.y > 0.0 ? normalize(q) : q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        return normalize(vec3(normalize(e.yz + 1e-5) * k.x, sign(p.z) * k.y));
      }

      float corner(vec3 p) {
        vec2 q = vec2(edge(p.xy).x + ROUND, abs(p.z) - FLAT) / ROUND;
        return smoothstep(0.0, 0.25, min(q.x, q.y));
      }

      // wide：在圓角上反射過的光會散開，看到的東西跟著變糊；不這樣做，邊緣會是一粒一粒的雜點
      vec3 studio(vec3 at, vec3 dir, float wide) {
        vec3 d = mat3(modelMatrix) * dir;
        vec3 p = (modelMatrix * vec4(at, 1.0)).xyz;
        float x = abs(d.x);
        vec3 c = uRamp[0].rgb;
        for (int i = 1; i < 6; i++) c = mix(c, uRamp[i].rgb, clamp((x - uRamp[i - 1].w) / (uRamp[i].w - uRamp[i - 1].w), 0.0, 1.0));
        c = mix(c, uMean, wide * 0.6);
        for (int i = 0; i < 4; i++) {
          if (i >= uLit) break;
          float f = dot(d, uFace[i]);
          if (f > -0.001) continue;
          float t = dot(uAt[i] - p, uFace[i]) / f;
          if (t < 0.0) continue;
          vec3 h = p + d * t - uAt[i];
          vec2 q = abs(vec2(dot(h, uAcross[i]), dot(h, uAlong[i])));
          c += uGlow[i] * (1.0 - smoothstep(0.9 - wide * 0.8, 1.05 + wide * 1.5, max(q.x, q.y))) / (1.0 + wide * 30.0);
        }
        // 後面那面大字：折過去看到的筆畫是歪的
        if (uFade > 0.0 && d.z < -0.01) {
          vec2 q = (p + d * ((uBack.z - p.z) / d.z)).xy;
          q = (q - vec2(uBackX, uBack.y)) / vec2(uBack.x, uBack.w) + 0.5;
          if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
            vec4 t = textureLod(uWords, q, wide * 3.0);
            c = mix(c, t.rgb, t.a * uFade);
          }
        }
        return c;
      }

      // 折出去之後看到什麼：球、底座，都沒碰到就是攝影棚
      vec3 beyond(vec3 at, vec3 dir, float wide) {
        vec3 o = at - uBall.xyz;
        float b = dot(o, dir);
        float h = b * b - dot(o, o) + uBall.w * uBall.w;
        if (h > 0.0 && -b - sqrt(h) > 0.0) {
          vec3 n = (o + dir * (-b - sqrt(h))) / uBall.w;
          return uBallColor * (0.45 + 0.6 * max(0.0, dot(mat3(modelMatrix) * n, vec3(-0.5, 0.7, 0.5))));
        }
        vec3 c = at - vec3(0.0, uBox.y, 0.0);
        vec3 k = 1.0 / (dir + vec3(1e-6));
        vec3 t = -c * k - abs(k) * uBox;
        float near = max(max(t.x, t.y), t.z);
        vec3 r = -c * k + abs(k) * uBox;
        if (near > 0.0 && near < min(min(r.x, r.y), r.z)) return uBoxColor * (t.y >= near ? 1.5 : 0.8);
        return studio(at, dir, wide);
      }

      float mirror(float c, float n) {
        float g = n * n - 1.0 + c * c;
        if (g < 0.0) return 1.0;
        g = sqrt(g);
        float a = (g - c) / (g + c);
        float b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0);
        return 0.5 * a * a * (1.0 + b * b);
      }

      vec3 look(vec3 p, vec3 eye) {
        vec3 dir = normalize(p - eye);
        vec3 n = outward(p);
        p -= n * shape(p);
        if (dot(n, dir) > -0.02) n = normalize(n - dir * (dot(n, dir) + 0.02));
        float f = mirror(-dot(dir, n), IOR);
        vec3 sum = f * beyond(p, reflect(dir, n), 0.0) * uTint;
        vec3 left = (1.0 - f) * uTint;
        dir = refract(dir, n, 1.0 / IOR);
        float wide = 0.15 * corner(p);
        for (int i = 0; i < 8; i++) {
          if (i >= uHops) break;
          p -= n * 0.004;
          for (int s = 0; s < 40; s++) {
            float d = -shape(p);
            if (d < 0.0006) break;
            p += dir * d;
          }
          n = outward(p);
          float c = max(0.0, dot(dir, n));
          f = mirror(c, 1.0 / IOR);
          if (f < 0.999) sum += left * (1.0 - f) * uTint * beyond(p, refract(dir, -n, IOR), wide);
          left *= f * uTint;
          if (max(left.r, left.b) < 0.02) break;
          dir = reflect(dir, n);
          wide = min(1.0, wide + 0.08 + 0.35 * corner(p));
        }
        // 走太多次還沒出來的光：當成看到正後面的顏色，才不會黑一塊
        return sum + (max(left.r, left.b) < 0.02 ? vec3(0.0) : left * uMean);
      }

      void main() {
        vec3 eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
        vec3 a = dFdx(vAt);
        vec3 b = dFdy(vAt);
        vec3 c;
        if (uFine > 0) c = 0.25 * (min(look(vAt + a * 0.125 + b * 0.375, eye), 1.0) + min(look(vAt - a * 0.375 + b * 0.125, eye), 1.0) + min(look(vAt + a * 0.375 - b * 0.125, eye), 1.0) + min(look(vAt - a * 0.125 - b * 0.375, eye), 1.0));
        else c = min(look(vAt, eye), 1.0);
        gl_FragColor = vec4(c + uLift, 1.0);
        #include <colorspace_fragment>
      }`
  })
  m.userData.setStudio = (s) => {
    const u = m.uniforms
    const four = Array.from({ length: 4 }, (_, i) => s.lights[i] ?? s.lights[0])
    u.uRamp.value = s.ramp
    u.uTint.value = s.tint
    u.uMean.value = s.mean
    u.uLit.value = s.lights.length
    u.uAt.value = four.map((l) => l.c)
    u.uFace.value = four.map((l) => l.n)
    u.uAcross.value = four.map((l) => l.u)
    u.uAlong.value = four.map((l) => l.v)
    u.uGlow.value = four.map((l) => l.glow)
  }
  m.userData.drop = () => map.tex.dispose()
  return m
}
