// 畫珠子：一顆珠子就是一張正方形，球的形狀和光都在著色器裡算（不用 three.js，一百顆也很輕，手機順）。
// 玻璃的樣子跟全站的液態玻璃同一套：中間透、邊緣顏色深、左上和右下各一道亮邊、光在右下聚成一塊亮的顏色。
// 沒有 WebGL 就用 2D 畫布，樣子一樣。
const VERT = `
attribute vec2 aPos; attribute vec2 aCorner; attribute vec4 aColor; attribute vec2 aOpt;
uniform vec2 uSize;
varying vec2 vP; varying vec4 vColor; varying vec2 vOpt;
void main() {
  vP = aCorner; vColor = aColor; vOpt = aOpt;
  gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
}`
const FRAG = `
precision mediump float;
varying vec2 vP; varying vec4 vColor; varying vec2 vOpt;
void main() {
  float d = length(vP);
  if (vOpt.x < 0.5) { // 影子
    float s = 1.0 - smoothstep(0.25, 1.0, d);
    float a = s * s * vColor.a;
    gl_FragColor = vec4(vColor.rgb * a, a);
    return;
  }
  float edge = 1.0 - smoothstep(1.0 - vOpt.y, 1.0, d);
  if (edge <= 0.0) discard;
  vec3 c = vColor.rgb;
  float white = smoothstep(0.75, 1.0, min(c.r, min(c.g, c.b))); // 白珠子是透明的玻璃，看得到後面的底
  float z = sqrt(max(0.0, 1.0 - d * d));
  vec3 n = vec3(vP.x, -vP.y, z);
  vec3 deep = mix(c * c * (0.5 + 0.5 * c), vec3(0.78, 0.69, 1.0), white);
  vec3 pale = mix(c, vec3(1.0), 0.42);
  vec3 col = mix(pale, c, smoothstep(0.0, 0.75, d));
  // 左上進光的那一側，玻璃裡面比較深；邊緣光走得最遠，顏色最濃
  float inlet = pow(max(dot(n, normalize(vec3(-0.55, 0.7, 0.35))), 0.0), 1.6);
  col = mix(col, mix(c, deep, 0.6), inlet * 0.8);
  col = mix(col, deep, smoothstep(0.7, 1.0, d) * 0.55 * (1.0 - white));
  // 光穿過去，在右下聚成一塊
  float glow = pow(max(dot(n, normalize(vec3(0.42, -0.6, 0.6))), 0.0), 4.0);
  col += (pale * 0.8 + 0.1) * glow * 0.3;
  // 小顆的白珠子中間實一點，不然看起來像空心的圈
  float core = mix(0.6, 0.86, smoothstep(0.035, 0.085, vOpt.y));
  float a = mix(mix(0.88, core, white), 1.0, smoothstep(0.15, 0.95, d));
  a = max(a, white * max(glow * 0.75, 0.0));
  // 亮邊：左上、右下。珠子小的時候細節會糊成一團，收掉一點
  float fine = clamp(0.32 / vOpt.y - 1.0, 0.0, 1.0);
  float side = d > 0.001 ? abs(dot(vP / d, vec2(0.6, 0.8))) : 0.0;
  float line = pow(side, 6.0) * smoothstep(0.8, 0.92, d) * (1.0 - smoothstep(0.95, 1.0, d)) * fine;
  col = mix(col, vec3(1.0), line * 0.7);
  // 窗戶的反光
  float h = dot(n, normalize(vec3(-0.4, 0.55, 0.73)));
  float spec = smoothstep(0.962, 0.99, h);
  col = mix(col, vec3(1.0), spec * 0.92);
  a = max(a, max(spec, line)) * edge * vColor.a;
  gl_FragColor = vec4(min(col, 1.0) * a, a);
}`
const CORNERS = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]
const STRIDE = 10

function shader(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader')
  return s
}

/** draw(list, w, h, shadow)：list 是 [{ x, y, r, rgb: [0–1], a }]，w × h 是畫面的 px；shadow 是影子的 [r, g, b, 濃度] */
export function glPainter(gl) {
  const prog = gl.createProgram()
  gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('program')
  const buf = gl.createBuffer()
  const loc = ['aPos', 'aCorner', 'aColor', 'aOpt'].map((n) => gl.getAttribLocation(prog, n))
  const uSize = gl.getUniformLocation(prog, 'uSize')
  let data = new Float32Array(0)
  return {
    draw(list, w, h, shadow) {
      const need = list.length * 12 * STRIDE
      if (data.length < need) data = new Float32Array(need)
      let o = 0
      const scale = gl.drawingBufferWidth / w
      const quad = (x, y, rx, ry, rgb, a, kind, soft) => {
        for (let k = 0; k < 12; k += 2) {
          data[o++] = x + CORNERS[k] * rx
          data[o++] = y + CORNERS[k + 1] * ry
          data[o++] = CORNERS[k]
          data[o++] = CORNERS[k + 1]
          data[o++] = rgb[0]
          data[o++] = rgb[1]
          data[o++] = rgb[2]
          data[o++] = a
          data[o++] = kind
          data[o++] = soft
        }
      }
      if (shadow?.[3]) for (const b of list) quad(b.x + b.r * 0.12, b.y + b.r * 0.62, b.r * 1.3, b.r * 1.2, shadow, shadow[3] * (b.a ?? 1), 0, 0)
      for (const b of list) quad(b.x, b.y, b.r, b.r, b.rgb, b.a ?? 1, 1, Math.min(0.5, 1.6 / Math.max(1, b.r * scale)))
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(prog)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform2f(uSize, w, h)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, o), gl.DYNAMIC_DRAW)
      ;[2, 2, 4, 2].reduce((at, size, i) => {
        gl.enableVertexAttribArray(loc[i])
        gl.vertexAttribPointer(loc[i], size, gl.FLOAT, false, STRIDE * 4, at * 4)
        return at + size
      }, 0)
      gl.drawArrays(gl.TRIANGLES, 0, o / STRIDE)
    }
  }
}

// ---------- 沒有 WebGL：同一套算法先把每種顏色的珠子算成一張小圖，再一顆一顆貼上去 ----------
const SPRITE = 72
const mixN = (a, b, k) => a + (b - a) * k
const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const unit = (x, y, z) => {
  const l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l]
}
const L_IN = unit(-0.55, 0.7, 0.35)
const L_OUT = unit(0.42, -0.6, 0.6)
const L_WIN = unit(-0.4, 0.55, 0.73)
/** 跟 FRAG 一樣的算法（改了那邊，這裡也要改）。回傳 [r, g, b, a]，0–1 */
function shade(x, y, c, core) {
  const d = Math.hypot(x, y)
  const edge = 1 - step(0.95, 1, d)
  if (edge <= 0) return null
  const white = step(0.75, 1, Math.min(...c))
  const z = Math.sqrt(Math.max(0, 1 - d * d))
  const dot = (l) => Math.max(0, x * l[0] - y * l[1] + z * l[2])
  const inlet = dot(L_IN) ** 1.6 * 0.8
  const rim = step(0.7, 1, d) * 0.55 * (1 - white)
  const glow = dot(L_OUT) ** 4
  const side = d > 0.001 ? Math.abs((x * 0.6 + y * 0.8) / d) ** 6 : 0
  const line = side * step(0.8, 0.92, d) * (1 - step(0.95, 1, d)) * 0.7
  const spec = step(0.962, 0.99, dot(L_WIN)) * 0.92
  const out = c.map((v, i) => {
    const deep = mixN(v * v * (0.5 + 0.5 * v), [0.78, 0.69, 1][i], white)
    const pale = mixN(v, 1, 0.42)
    let k = mixN(pale, v, step(0, 0.75, d))
    k = mixN(k, mixN(v, deep, 0.6), inlet)
    k = mixN(k, deep, rim) + (pale * 0.8 + 0.1) * glow * 0.3
    return Math.min(1, mixN(mixN(k, 1, line), 1, spec))
  })
  let a = mixN(mixN(0.88, core, white), 1, step(0.15, 0.95, d))
  a = Math.max(a, white * glow * 0.75, spec, line) * edge
  return [...out, a]
}
export function flatPainter(ctx, make = () => document.createElement('canvas')) {
  const sprites = new Map()
  const spriteOf = (rgb, small) => {
    const q = rgb.map((v) => Math.round(v * 14) / 14)
    const key = q.join() + small
    if (sprites.has(key)) return sprites.get(key)
    const c = make()
    c.width = c.height = SPRITE
    const g = c.getContext('2d')
    const im = g.createImageData(SPRITE, SPRITE)
    for (let y = 0; y < SPRITE; y++)
      for (let x = 0; x < SPRITE; x++) {
        const v = shade(((x + 0.5) / SPRITE) * 2 - 1, ((y + 0.5) / SPRITE) * 2 - 1, q, small ? 0.84 : 0.6)
        if (v) v.forEach((n, i) => (im.data[(y * SPRITE + x) * 4 + i] = Math.round(n * 255)))
      }
    g.putImageData(im, 0, 0)
    sprites.set(key, c)
    return c
  }
  return {
    draw(list, w, h, shadow) {
      ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0)
      ctx.clearRect(0, 0, w, h)
      if (shadow?.[3]) {
        ctx.fillStyle = `rgba(${shadow.slice(0, 3).map((v) => Math.round(v * 255)).join(',')},${shadow[3] * 0.35})`
        ctx.beginPath()
        for (const b of list) {
          ctx.moveTo(b.x + b.r * 1.02, b.y + b.r * 0.24)
          ctx.arc(b.x + b.r * 0.06, b.y + b.r * 0.24, b.r * 0.96, 0, Math.PI * 2)
        }
        ctx.fill()
      }
      for (const b of list) {
        ctx.globalAlpha = b.a ?? 1
        ctx.drawImage(spriteOf(b.rgb, b.r < 13), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2)
      }
      ctx.globalAlpha = 1
    }
  }
}

/** 畫布 → 能畫珠子的東西。keep：畫完要讀回來（存成圖片）時用 */
export function createPainter(canvas, { keep = false } = {}) {
  try {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: keep })
    if (gl) return { ...glPainter(gl), dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(), gl }
  } catch (e) {
    console.warn('沒有 WebGL，改用平面的珠子', e)
    // 拿過 webgl 的畫布不能再拿 2d，換一張
    const next = canvas.cloneNode()
    canvas.replaceWith(next)
    canvas = next
  }
  return { ...flatPainter(canvas.getContext('2d')), dispose() {} }
}
