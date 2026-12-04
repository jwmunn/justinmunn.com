const BRUSH_RADIUS = 100; // CSS pixels
const GRID_SPACING = 12;
const HOLD_MS = 450;
const RETURN_MS = 260;
const MAX_ARTWORK_PIXELS = 3840 * 2160;

// Two bytes per grid point store horizontal and vertical displacement.
// The shader interpolates between points, so the field stays small at any DPR.
const NEUTRAL = 128;
const UNITS_PER_PIXEL = 3;
class DisplacementField {
  readonly columns: number;
  readonly rows: number;
  readonly data: Uint8Array<ArrayBuffer>;
  private readonly stepX: number;
  private readonly stepY: number;
  left: number;
  top: number;
  right = 0;
  bottom = 0;

  constructor(readonly width: number, readonly height: number) {
    this.columns = Math.ceil(width / GRID_SPACING) + 1;
    this.rows = Math.ceil(height / GRID_SPACING) + 1;
    this.stepX = width / (this.columns - 1);
    this.stepY = height / (this.rows - 1);
    this.data = new Uint8Array(2 * this.columns * this.rows).fill(NEUTRAL);
    this.left = width;
    this.top = height;
  }

  scale(strength: number) {
    if (strength === 0) {
      this.data.fill(NEUTRAL);
      this.left = this.width;
      this.top = this.height;
      this.right = this.bottom = 0;
    } else if (strength !== 1) {
      for (let i = 0; i < this.data.length; i++) {
        this.data[i] = Math.round(NEUTRAL + (this.data[i] - NEUTRAL) * strength);
      }
    }
  }

  sweep(x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) return;
    const length = Math.sqrt(lengthSquared);
    const pull = 35 * UNITS_PER_PIXEL / length;
    const targetX = NEUTRAL + dx * pull;
    const targetY = NEUTRAL + (dy - Math.abs(dx) * .45) * pull;
    // Distance-based gain makes slow drags and high polling rates consistent.
    const gain = 1 - Math.exp(-length / 23);
    const left = Math.max(0, Math.min(x0, x1) - BRUSH_RADIUS);
    const top = Math.max(0, Math.min(y0, y1) - BRUSH_RADIUS);
    const right = Math.min(this.width, Math.max(x0, x1) + BRUSH_RADIUS);
    const bottom = Math.min(this.height, Math.max(y0, y1) + BRUSH_RADIUS);
    // Include one extra texel for the shader's bilinear interpolation.
    this.left = Math.max(0, Math.min(this.left, left - this.stepX));
    this.top = Math.max(0, Math.min(this.top, top - this.stepY));
    this.right = Math.min(this.width, Math.max(this.right, right + this.stepX));
    this.bottom = Math.min(this.height, Math.max(this.bottom, bottom + this.stepY));
    // Intersect each row with the brush strip. A long diagonal costs about
    // as much as a horizontal sweep of the same length.
    const slope = dy ? dx / dy : 0;
    const halfWidth = dy ? BRUSH_RADIUS * length / Math.abs(dy) : Infinity;
    const lastRow = Math.min(this.rows - 1, Math.floor(bottom / this.stepY));
    for (let row = Math.ceil(top / this.stepY); row <= lastRow; row++) {
      const ry = row * this.stepY - y0;
      const center = x0 + ry * slope;
      const firstColumn = Math.ceil(Math.max(left, center - halfWidth) / this.stepX);
      const lastColumn = Math.min(this.columns - 1, Math.floor(Math.min(right, center + halfWidth) / this.stepX));
      for (let col = firstColumn; col <= lastColumn; col++) {
        const rx = col * this.stepX - x0;
        const along = Math.max(0, Math.min(1, (rx * dx + ry * dy) / lengthSquared));
        const ox = rx - along * dx, oy = ry - along * dy;
        const weight = 1 - (ox * ox + oy * oy) / (BRUSH_RADIUS * BRUSH_RADIUS);
        if (weight <= 0) continue;
        const influence = gain * weight * weight;
        const i = 2 * (row * this.columns + col);
        this.data[i] += Math.round((targetX - this.data[i]) * influence);
        this.data[i + 1] += Math.round((targetY - this.data[i + 1]) * influence);
      }
    }
  }
}

const vertex = `
  attribute vec2 position;
  varying vec2 uv;
  void main() {
    uv = vec2(position.x + 1., 1. - position.y) * .5;
    gl_Position = vec4(position, 0., 1.);
  }
`;
const fragment = `
  precision highp float;
  varying vec2 uv;
  uniform sampler2D artwork, field;
  uniform vec2 halfTexel, inverseViewport;
  uniform vec3 paper, ink;
  uniform float strength;
  void main() {
    vec2 gridUV = mix(halfTexel, 1. - halfTexel, uv);
    vec2 shift = (texture2D(field, gridUV).ra * 255. - 128.) * strength;
    float coverage = min(1., 2. * max(abs(shift.x), abs(shift.y)));
    float contour = texture2D(artwork, uv - shift * inverseViewport).r;
    gl_FragColor = vec4(mix(paper, ink, contour), 1.) * coverage;
  }
`;

function createRenderer(gl: WebGLRenderingContext, canvas: HTMLCanvasElement, svg: SVGSVGElement) {
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { gl.deleteProgram(program); return; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  for (const [unit, name] of ['artwork', 'field'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const halfTexel = gl.getUniformLocation(program, 'halfTexel');
  const inverseViewport = gl.getUniformLocation(program, 'inverseViewport');
  const strengthLocation = gl.getUniformLocation(program, 'strength');
  const paperLocation = gl.getUniformLocation(program, 'paper');
  const inkLocation = gl.getUniformLocation(program, 'ink');
  const palette = document.createElement('canvas');
  palette.width = 2;
  palette.height = 1;
  const paletteContext = palette.getContext('2d', { willReadFrequently: true });
  if (!paletteContext) return;
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const paths = Array.from(svg.querySelectorAll('polyline'), line => ({
    shape: new Path2D('M' + line.getAttribute('points')),
    width: parseFloat(getComputedStyle(line).strokeWidth)
  }));

  return {
    updatePalette() {
      const style = getComputedStyle(svg);
      paletteContext.fillStyle = style.fill;
      paletteContext.fillRect(0, 0, 1, 1);
      paletteContext.fillStyle = style.stroke;
      paletteContext.fillRect(1, 0, 1, 1);
      const color = paletteContext.getImageData(0, 0, 2, 1).data;
      gl.uniform3f(paperLocation, color[0] / 255, color[1] / 255, color[2] / 255);
      gl.uniform3f(inkLocation, color[4] / 255, color[5] / 255, color[6] / 255);
    },
    cache(bounds: DOMRect, field: DisplacementField) {
      const ridge = svg.getBoundingClientRect();
      const maxScale = Math.min(2, limit / Math.max(bounds.width, bounds.height),
        Math.sqrt(MAX_ARTWORK_PIXELS / (bounds.width * bounds.height)));
      const scale = Math.min(devicePixelRatio, maxScale);
      const image = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bounds.width * scale));
      canvas.height = Math.max(1, Math.round(bounds.height * scale));
      // A higher-resolution source keeps the thin ink strokes crisp as they move
      // by fractions of a CSS pixel. The output still uses the display resolution.
      image.width = Math.max(1, Math.round(bounds.width * maxScale));
      image.height = Math.max(1, Math.round(bounds.height * maxScale));
      const ctx = image.getContext('2d', { alpha: false });
      if (!ctx) return false;
      ctx.scale(image.width / bounds.width, image.height / bounds.height);
      // Cache contour coverage independently of the current theme.
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, bounds.width, bounds.height);
      ctx.strokeStyle = '#fff';
      ctx.lineJoin = 'round';
      const view = svg.viewBox.baseVal;
      const transform = new DOMMatrix().translate(ridge.left - bounds.left, ridge.top - bounds.top)
        .scale(ridge.width / view.width, ridge.height / view.height);
      for (const { shape, width } of paths) {
        const face = new Path2D();
        face.addPath(shape, transform);
        ctx.fill(face);
        ctx.lineWidth = width;
        ctx.stroke(face);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, field.columns, field.rows, 0,
        gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, field.data);
      gl.uniform2f(halfTexel, .5 / field.columns, .5 / field.rows);
      gl.uniform2f(inverseViewport, 1 / field.width, 1 / field.height);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.SCISSOR_TEST);
      // Exercise the actual shader before the first pointer event.
      gl.scissor(0, 0, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return true;
    },
    draw(field: DisplacementField, strength: number, changed: boolean) {
      if (changed) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, field.columns, field.rows,
          gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, field.data);
      }
      gl.uniform1f(strengthLocation, strength / UNITS_PER_PIXEL);
      const sx = canvas.width / field.width, sy = canvas.height / field.height;
      const left = Math.floor(field.left * sx), bottom = Math.ceil(field.bottom * sy);
      gl.scissor(left, canvas.height - bottom, Math.ceil(field.right * sx) - left, bottom - Math.floor(field.top * sy));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    clear() {
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
    }
  };
}

export function enableTerrainMotion(art: HTMLElement) {
  const motion = matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
  const canvas = art.querySelector('canvas')!;
  const svg = art.querySelector('svg')!;
  let renderer: ReturnType<typeof createRenderer>;
  let field: DisplacementField | undefined;
  let bounds: DOMRect;
  let frame = 0, holdTimer = 0, strength = 1, releaseAt = 0;
  let pointerId: number | undefined;
  let fromX = 0, fromY = 0, tipX = 0, tipY = 0;
  const segments: number[] = [];

  function queueTip() {
    if (pointerId !== undefined && (tipX !== fromX || tipY !== fromY)) {
      segments.push(fromX, fromY, tipX, tipY);
      fromX = tipX;
      fromY = tipY;
    }
  }

  function leave() {
    queueTip();
    pointerId = undefined;
  }

  function clearTrail() {
    cancelAnimationFrame(frame);
    clearTimeout(holdTimer);
    frame = holdTimer = 0;
    segments.length = 0;
    strength = 1;
    field?.scale(0);
    if (field) renderer?.clear();
  }

  function schedulePaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function paint(now: number) {
    frame = 0;
    if (!field || !renderer) return;
    queueTip();
    if (segments.length) {
      // When a new gesture interrupts the return, continue from what's on screen.
      field.scale(strength);
      for (let i = 0; i < segments.length; i += 4) {
        field.sweep(segments[i], segments[i + 1], segments[i + 2], segments[i + 3]);
      }
      segments.length = 0;
      strength = 1;
      renderer.draw(field, strength, true);
      releaseAt = now + HOLD_MS;
    }
    if (field.right <= field.left) return;
    if (now < releaseAt) {
      clearTimeout(holdTimer);
      holdTimer = window.setTimeout(schedulePaint, Math.max(1, releaseAt - performance.now()));
      return;
    }
    const remaining = 1 - (now - releaseAt) / RETURN_MS;
    if (remaining <= 0) { clearTrail(); return; }
    strength = remaining * remaining;
    renderer.draw(field, strength, false);
    schedulePaint();
  }

  function point(sample: PointerEvent) {
    const x = sample.clientX - bounds.left, y = sample.clientY - bounds.top;
    if (x < 0 || x > bounds.width || y < 0 || y > bounds.height) { leave(); return; }
    if (pointerId !== sample.pointerId) {
      leave();
      pointerId = sample.pointerId;
      fromX = tipX = x;
      fromY = tipY = y;
      return;
    }
    if (x === tipX && y === tipY) return;
    tipX = x;
    tipY = y;
    // Keep turns in a fast sweep, but combine sub-pixel mouse reports before painting.
    if ((x - fromX) ** 2 + (y - fromY) ** 2 >= 16) queueTip();
    schedulePaint();
  }

  function cacheArtwork() {
    pointerId = undefined;
    clearTrail();
    field = undefined;
    canvas.hidden = true;
    if (!motion.matches) return;
    if (!renderer) {
      const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false });
      if (!gl || gl.isContextLost()) return;
      renderer = createRenderer(gl, canvas, svg);
      if (!renderer) return;
    }
    bounds = art.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const next = new DisplacementField(bounds.width, bounds.height);
    if (renderer.cache(bounds, next)) {
      renderer.updatePalette();
      field = next;
      canvas.hidden = false;
    }
  }

  const controller = new AbortController();
  const { signal } = controller;
  document.addEventListener('pointermove', event => {
    if (!field || event.pointerType === 'touch') return;
    const samples = event.getCoalescedEvents?.();
    if (samples?.length) {
      for (const sample of samples) point(sample);
    } else point(event);
  }, { passive: true, signal });
  document.documentElement.addEventListener('pointerleave', leave, { signal });
  window.addEventListener('pointercancel', leave, { signal });
  function stop() { pointerId = undefined; clearTrail(); }
  window.addEventListener('blur', stop, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal });
  const resizeObserver = new ResizeObserver(cacheArtwork);
  resizeObserver.observe(art);
  const themeObserver = new MutationObserver(() => {
    stop();
    if (field) renderer?.updatePalette();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  motion.addEventListener('change', cacheArtwork, { signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    renderer = field = undefined;
    stop();
    canvas.hidden = true;
  }, { signal });
  canvas.addEventListener('webglcontextrestored', cacheArtwork, { signal });

  return () => {
    controller.abort();
    resizeObserver.disconnect();
    themeObserver.disconnect();
    stop();
    renderer = field = undefined;
  };
}
