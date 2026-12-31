/** Bends every pixel's light path around the hole, so the disk wraps over and under the shadow by itself. */
export const fullscreen = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const hole = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;      // pixels
  uniform vec3 uCam;      // distance, height angle, orbit angle
  uniform vec4 uView;     // shift x, shift y, roll, zoom
  uniform vec2 uLook;     // angle turned away from the hole: sideways, up
  uniform float uUnit;    // pixels that count as 1 in screen space
  uniform float uTime;
  uniform float uDisk;    // disk brightness
  uniform float uBeam;    // how strongly speed brightens or dims the gas; about 1.2 is true to life at the inner edge
  uniform float uShift;   // how much that speed also changes the colour, 0 to 1
  uniform float uBend;    // 1 bends light as gravity does, 0 lets it run straight
  uniform float uSky;     // starlight, 1 far away and higher when hovering low
  uniform vec3 uGas;      // falling clump: how far along its path, where the path sits, strength
  uniform vec3 uRay;      // circling ray of light: the same three

  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }

  // clean is how undistorted the sky is here, 0 to 1. From far away, stars stretched into arcs break up into dashes, so they fade.
  vec3 stars(vec3 d, float clean, float far) {
    vec3 c = vec3(0.0);
    for (int k = 0; k < 2; k++) {
      float sc = k == 0 ? 90.0 : 190.0;
      vec3 q = d * sc, id = floor(q), f = fract(q) - 0.5;
      float h = hash(id + float(k) * 31.0);
      float on = step(k == 0 ? 0.988 : 0.982, h);
      vec3 o = 0.3 * (vec3(hash(id + 3.0), hash(id + 5.0), hash(id + 9.0)) - 0.5);
      float m = on * smoothstep(k == 0 ? 0.13 : 0.17, 0.0, length(f - o));
      c += m * mix(vec3(0.6, 0.7, 1.0), vec3(1.0, 0.8, 0.75), hash(id + 11.0)) * (k == 0 ? 1.3 : 0.55);
    }
    c *= mix(1.0, 1.5 * clean, far);
    float haze = 1.0 - 0.75 * far;
    // Low over the hole the whole sky is squeezed into a small circle, where ordinary stars would shrink to nothing.
    if (uSky > 1.0) {
      vec3 q = d * 22.0, id = floor(q), f = fract(q) - 0.5;
      vec3 o = 0.3 * (vec3(hash(id + 3.0), hash(id + 5.0), hash(id + 9.0)) - 0.5);
      c += clamp((uSky - 1.0) * 1.5, 0.0, 1.0) * step(0.93, hash(id + 71.0)) * smoothstep(0.34, 0.0, length(f - o)) * mix(vec3(0.6, 0.75, 1.0), vec3(1.0, 0.85, 0.8), hash(id + 11.0)) * 1.6;
    }
    c += haze * vec3(0.045, 0.02, 0.1) * smoothstep(0.42, 0.85, fbm(d * 2.4 + 4.0));
    c += haze * vec3(0.06, 0.012, 0.035) * smoothstep(0.5, 0.9, fbm(d * 3.1 - 2.0));
    return mix(c, dot(c, vec3(0.3, 0.5, 0.2)) * vec3(0.75, 0.9, 1.25), clamp((uSky - 1.0) / 6.0, 0.0, 0.7)) * uSky;
  }

  vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }

  // Radius along the clump's path. Inside 3 it is the exact fall from the last steady orbit; the slow spiral before that is artistic.
  float fall(float a) {
    a = min(a, -0.5);
    float s = max(0.0, -a - 10.0);
    return 3.0 / (1.0 + 12.0 / (a * a)) + 0.5 * s * s / (s + 2.0);
  }
  float clump(float r, float th) {
    if (uGas.z <= 0.0) return 0.0;
    float lag = mod(uGas.x + uGas.y - th, 6.28319), lead = 0.0;
    if (lag > 4.7) { lead = 6.28319 - lag; lag = -lead; }
    float R = fall(uGas.x - lag), slope = (R - fall(uGas.x - lag - 0.1)) * 10.0;
    float d = (r - R) / sqrt(1.0 + slope * slope / (r * r)), w = 0.06 + 0.055 * r;
    // Torn into strands along its own path, so it reads as gas and not as a painted stroke.
    float torn = smoothstep(0.22, 0.62, fbm(vec3(lag * 1.5, (r - R) / w * 2.6, 3.0))) * (0.55 + 0.9 * vn(vec3(lag * 5.0, (r - R) / w, 8.0)));
    torn = mix(torn, 1.0, exp(-lag * lag * 6.0));
    float along = lead > 0.0 ? exp(-lead * lead * r * r / (2.0 * w * w)) : exp(-lag * 1.1);
    return uGas.z * torn * along * exp(-d * d / (w * w)) * smoothstep(1.0, 1.5, r);
  }

  // Light passing just outside the capture limit: it comes in, circles 2.3 times at 1.5 radii and leaves.
  float ray(float r, float th) {
    if (uRay.z <= 0.0) return 0.0;
    float s = 0.0, first = mod(th - uRay.y, 6.28319), w = 0.03 + 0.008 * r;
    for (int j = -2; j < 2; j++) {
      float a = first + 6.28319 * float(j), x = (10.14 - abs(a)) * 0.5;
      if (x < 0.7 || a > uRay.x) continue;
      float t = tanh(x), R = 1.0 / (t * t - 1.0 / 3.0), slope = R * R * t * (1.0 - t * t);
      float d = (r - R) / sqrt(1.0 + slope * slope / (r * r));
      s = max(s, (0.3 + 1.7 * exp(-(uRay.x - a) * 2.5)) * exp(-d * d / (w * w)));
    }
    return s * uRay.z * smoothstep(12.5, 8.0, r);
  }

  const float R0 = 3.0, R1 = 12.5;  // 3 is the last steady orbit
  vec4 disk(vec3 p, vec3 v) {
    float r = length(p.xz);
    if (r > R1) return vec4(0.0);
    vec2 q = p.xz / r;
    float th = atan(q.y, q.x);
    float speed = 1.0 / (1.0 + uBeam * dot(vec3(-q.y, 0.0, q.x) * sqrt(0.5 / r), v)), dop = speed * speed * speed;
    float knot = clump(r, th);
    vec4 extra = vec4(mix(vec3(1.0, 0.3, 0.2), vec3(1.0, 0.9, 0.8), smoothstep(0.15, 0.8, knot)) * knot * 8.0 * dop * uDisk + vec3(1.0, 0.95, 0.88) * ray(r, th) * 5.0, min(knot * 1.3, 0.9));
    if (r < R0) return extra;
    // Three layers turn at their own speeds, which reads as gas shearing without ever winding up.
    float sw = 9.0 / sqrt(r);
    float streak = fbm(vec3(turn(q, sw + uTime * 0.2) * 1.7, r * 2.6));
    float fine = fbm(vec3(turn(q, sw + uTime * 0.31) * 3.2, r * 9.0) + 13.0);
    float lanes = fbm(vec3(turn(q, sw + uTime * 0.13) * 0.9, r * 1.05) + 5.0);
    float edge = smoothstep(R0, R0 + 0.3, r) * smoothstep(R1, R1 - 6.5, r);
    float dens = edge * smoothstep(0.24, 0.78, streak * 0.62 + fine * 0.42) * (0.35 + 1.2 * smoothstep(0.3, 0.65, lanes));
    float x = (r - R0) / (R1 - R0);
    vec3 c = mix(vec3(1.0, 0.86, 0.82), vec3(1.0, 0.36, 0.32), smoothstep(0.0, 0.22, x));
    c = mix(c, vec3(0.62, 0.14, 0.62), smoothstep(0.16, 0.5, x));
    c = mix(c, vec3(0.16, 0.11, 0.62), smoothstep(0.42, 0.95, x));
    float lum = dot(c, vec3(0.3, 0.5, 0.2));
    c = mix(c, lum * vec3(0.95, 1.2, 1.75), uShift * clamp((speed - 1.0) * 2.4, 0.0, 0.85));
    c = mix(c, lum * vec3(1.7, 0.12, 0.08), uShift * clamp((1.0 - speed) * 3.0, 0.0, 0.9));
    float glow = 2.5 * pow(R0 / r, 1.35);
    return vec4(c * dens * glow * dop * uDisk + extra.rgb, max(extra.a, clamp(dens * 1.25, 0.0, 0.94)));
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uUnit;
    uv = turn(uv - uView.xy, uView.z);
    float ce = cos(uCam.y);
    vec3 ro = uCam.x * vec3(sin(uCam.z) * ce, sin(uCam.y), -cos(uCam.z) * ce);
    vec3 fw = normalize(-ro);
    vec3 rt = vec3(cos(uCam.z), 0.0, sin(uCam.z)), up = cross(fw, rt);
    float cl = cos(uLook.x), sl = sin(uLook.x);
    vec3 f1 = cl * fw + sl * rt, r1 = cl * rt - sl * fw;
    vec3 f2 = cos(uLook.y) * f1 + sin(uLook.y) * up, u2 = cos(uLook.y) * up - sin(uLook.y) * f1;
    vec3 v = normalize(f2 * uView.w + uv.x * r1 + uv.y * u2), p = ro;
    // What someone holding still at this distance would see: near the hole, sideways light is squeezed towards the way out.
    vec3 radial = -fw * dot(v, -fw);
    v = radial + (v - radial) / sqrt(1.0 - uBend / uCam.x);
    float far = smoothstep(18.0, 28.0, uCam.x);
    vec3 hv = cross(p, v); float h2 = dot(hv, hv);
    vec3 col = vec3(0.0); float T = 1.0; bool caught = false; int hits = 0; vec3 second = vec3(0.0);
    h2 *= uBend;
    vec3 acc = -1.5 * h2 * p / pow(dot(p, p), 2.5);
    for (int i = 0; i < 460; i++) {
      float r = length(p);
      if (r < 1.0) { caught = true; break; }
      if (r > 32.0 && dot(p, v) > 0.0) break;
      // Steps shorten near the hole, and each one averages the pull at both ends, so the edge of the sky lands where it should.
      float dt = clamp(0.055 * r, 0.02, 0.7) * mix(0.45, 1.0, smoothstep(1.0, 3.5, r)) / max(1.0, length(v));
      vec3 p0 = p;
      v += 0.5 * dt * acc;
      p += v * dt;
      acc = -1.5 * h2 * p / pow(dot(p, p), 2.5);
      v += 0.5 * dt * acc;
      if (p0.y * p.y < 0.0 && hits++ < 2) {
        vec4 d = disk(mix(p0, p, p0.y / (p0.y - p.y)), normalize(v));
        // Seen nearly edge-on, light crosses much more gas, so from far away the front of the disk hides the arc that passes behind it, gaps included.
        float at = length(mix(p0, p, p0.y / (p0.y - p.y)).xz);
        d.a = max(d.a, far * step(R0, at) * smoothstep(R1, R1 - 3.5, at));
        if (hits == 1) col += T * d.rgb;
        else second = T * d.rgb;
        T *= 1.0 - d.a;
        if (T < 0.02) break;
      }
    }
    // The disk's second image narrows into a ring around the black. Where it is only a pixel or two wide it would break into dots, so the line below takes over.
    float b = length(hv), px = max(fwidth(b), 1e-5), line = abs(b - 2.598) / px;
    col += second * mix(1.0, 0.4 * smoothstep(2.0, 5.0, (b - 2.598) / px), far);
    vec3 sky = normalize(v), sx = dFdx(sky), sy = dFdy(sky);
    float xx = dot(sx, sx), yy = dot(sy, sy), xy = dot(sx, sy), even = 2.0 * sqrt(max(0.0, xx * yy - xy * xy)) / max(xx + yy, 1e-12);
    if (!caught) col += T * stars(sky, smoothstep(0.25, 0.7, even), far);
    // From far away it is much thinner than a pixel, so it is drawn fainter.
    // Light that looped the hole more than once piles up at one exact offset. Drawn from that offset, it stays a clean line at any size.
    col += T * uDisk * vec3(1.0, 0.66, 0.6) * 0.85 * smoothstep(1.3, 0.2, line) * smoothstep(0.96, 1.0, uBend) * (1.0 - 0.78 * far);
    gl_FragColor = vec4(col, 1.0);
  }`;

/** Tone, dither and a soft shade behind the copy. */
export const finish = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uHole;
  uniform vec3 uShade;    // left, right, bottom
  uniform vec2 uEdge;     // where left-hand copy ends and right-hand copy starts, 0 to 1 across the screen
  uniform float uFade;
  void main() {
    vec3 c = texture2D(uHole, vUv).rgb;
    c *= 1.0 - uShade.x * smoothstep(uEdge.x + 0.27, uEdge.x + 0.03, vUv.x);
    c *= 1.0 - uShade.y * smoothstep(uEdge.y - 0.27, uEdge.y - 0.03, vUv.x);
    c *= 1.0 - uShade.z * smoothstep(0.62, 0.36, vUv.y);
    c *= uFade * (1.0 - 0.92 * smoothstep(0.83, 0.94, vUv.y));  // menu
    c *= 1.0 - 0.7 * smoothstep(0.11, 0.02, vUv.y);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  }`;
