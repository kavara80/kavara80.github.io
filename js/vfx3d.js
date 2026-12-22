/* =========================================================
   vfx3d.js — Pure WebGL 3D Models & GLSL Shader VFX Engine
   Zero external dependencies · Works offline, file://, https://
   - Full-viewport GLSL Anamorphic Nebula + Shockwave + 3D Warp Particles
   - Interactive Hero 3D Stage (3 switchable animated 3D models + Explode View + 360° Orbit):
       1. Cinema Camera Rig MK-II (body, iridescent CMOS sensor, multi-element glass lens,
          focus gears, matte box, spinning 35mm film reels, live scope LCD monitor,
          V-mount battery, REC beacon, volumetric lens cone, spiraling filmstrip, gyro rings)
       2. Director Clapperboard & RGB Color-Grading Prism (animated snapping clapper + flash)
       3. Lunar Eclipse Astrolabe (cratered sphere + triple-axis gimbal rings + moons)
   - Secondary 3D Stages: About Gimbal Emblem & Skills Reactive Crystal Cluster
   ========================================================= */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = {
    enabled: true,
    theme: root.getAttribute("data-theme") || "dark",
    accent: root.getAttribute("data-accent") || "crescent",
    brand: [0.31, 0.48, 1.0],
    light: [0.40, 0.91, 0.98],
    accentCol: [0.65, 0.55, 0.98],
    mouseX: 0.5,
    mouseY: 0.5,
    smoothMouseX: 0.5,
    smoothMouseY: 0.5,
    scrollVel: 0,
    lastScrollY: window.scrollY || 0,
    heroMode: "rig", // "rig" | "clapper" | "lunar"
    exploded: false,
    explodeProgress: 0,
    clapperFlash: 0,
    skillPulse: 0,
    skillHueShift: 0,
    ripples: [
      [-10, -10, -10],
      [-10, -10, -10],
      [-10, -10, -10]
    ],
    rippleIdx: 0
  };

  function parseRgbTriplet(str, fallback) {
    if (!str) return fallback;
    var parts = str.trim().split(",");
    if (parts.length < 3) return fallback;
    var r = parseFloat(parts[0]) / 255;
    var g = parseFloat(parts[1]) / 255;
    var b = parseFloat(parts[2]) / 255;
    if (isNaN(r) || isNaN(g) || isNaN(b)) return fallback;
    return [r, g, b];
  }

  function syncThemeColors() {
    state.theme = root.getAttribute("data-theme") || "dark";
    state.accent = root.getAttribute("data-accent") || "crescent";
    var cs = window.getComputedStyle(root);
    state.brand = parseRgbTriplet(cs.getPropertyValue("--brand-rgb"), [0.31, 0.48, 1.0]);
    state.light = parseRgbTriplet(cs.getPropertyValue("--brand-light-rgb"), [0.40, 0.91, 0.98]);
    state.accentCol = parseRgbTriplet(cs.getPropertyValue("--brand-accent-rgb"), [0.65, 0.55, 0.98]);
  }

  /* =========================================================
     1. COMPACT 3D MATRIX MATH (Column-Major Float32Array)
     ========================================================= */
  var M4 = {
    create: function () {
      var out = new Float32Array(16);
      out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
      return out;
    },
    identity: function (out) {
      out.fill(0);
      out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
      return out;
    },
    copy: function (out, a) {
      out.set(a);
      return out;
    },
    multiply: function (out, a, b) {
      var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      var a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      var b0, b1, b2, b3;
      b0 = b[0]; b1 = b[1]; b2 = b[2]; b3 = b[3];
      out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
      out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
      out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
      out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      return out;
    },
    perspective: function (out, fovy, aspect, near, far) {
      var f = 1.0 / Math.tan(fovy / 2);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    lookAt: function (out, eye, center, up) {
      var z0 = eye[0] - center[0], z1 = eye[1] - center[1], z2 = eye[2] - center[2];
      var len = Math.hypot(z0, z1, z2) || 1;
      z0 /= len; z1 /= len; z2 /= len;
      var x0 = up[1] * z2 - up[2] * z1;
      var x1 = up[2] * z0 - up[0] * z2;
      var x2 = up[0] * z1 - up[1] * z0;
      len = Math.hypot(x0, x1, x2) || 1;
      x0 /= len; x1 /= len; x2 /= len;
      var y0 = z1 * x2 - z2 * x1;
      var y1 = z2 * x0 - z0 * x2;
      var y2 = z0 * x1 - z1 * x0;
      out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
      out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
      out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
      out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
      out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
      out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
      out[15] = 1;
      return out;
    },
    translate: function (out, a, x, y, z) {
      if (a !== out) out.set(a);
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
      return out;
    },
    scale: function (out, a, x, y, z) {
      out[0] = a[0] * x; out[1] = a[1] * x; out[2] = a[2] * x; out[3] = a[3] * x;
      out[4] = a[4] * y; out[5] = a[5] * y; out[6] = a[6] * y; out[7] = a[7] * y;
      out[8] = a[8] * z; out[9] = a[9] * z; out[10] = a[10] * z; out[11] = a[11] * z;
      out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      return out;
    },
    rotateX: function (out, a, rad) {
      var s = Math.sin(rad), c = Math.cos(rad);
      var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (a !== out) {
        out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; out[3] = a[3];
        out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      }
      out[4] = a10 * c + a20 * s; out[5] = a11 * c + a21 * s;
      out[6] = a12 * c + a22 * s; out[7] = a13 * c + a23 * s;
      out[8] = a20 * c - a10 * s; out[9] = a21 * c - a11 * s;
      out[10] = a22 * c - a12 * s; out[11] = a23 * c - a13 * s;
      return out;
    },
    rotateY: function (out, a, rad) {
      var s = Math.sin(rad), c = Math.cos(rad);
      var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      if (a !== out) {
        out[4] = a[4]; out[5] = a[5]; out[6] = a[6]; out[7] = a[7];
        out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      }
      out[0] = a00 * c - a20 * s; out[1] = a01 * c - a21 * s;
      out[2] = a02 * c - a22 * s; out[3] = a03 * c - a23 * s;
      out[8] = a00 * s + a20 * c; out[9] = a01 * s + a21 * c;
      out[10] = a02 * s + a22 * c; out[11] = a03 * s + a23 * c;
      return out;
    },
    rotateZ: function (out, a, rad) {
      var s = Math.sin(rad), c = Math.cos(rad);
      var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      if (a !== out) {
        out[8] = a[8]; out[9] = a[9]; out[10] = a[10]; out[11] = a[11];
        out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
      }
      out[0] = a00 * c + a10 * s; out[1] = a01 * c + a11 * s;
      out[2] = a02 * c + a12 * s; out[3] = a03 * c + a13 * s;
      out[4] = a10 * c - a00 * s; out[5] = a11 * c - a01 * s;
      out[6] = a12 * c - a02 * s; out[7] = a13 * c - a03 * s;
      return out;
    },
    normalMat3: function (out, m) {
      var a00 = m[0], a01 = m[1], a02 = m[2];
      var a10 = m[4], a11 = m[5], a12 = m[6];
      var a20 = m[8], a21 = m[9], a22 = m[10];
      var b01 = a22 * a11 - a12 * a21;
      var b11 = -a22 * a10 + a12 * a20;
      var b21 = a21 * a10 - a11 * a20;
      var det = a00 * b01 + a01 * b11 + a02 * b21;
      if (!det) return out;
      det = 1.0 / det;
      out[0] = b01 * det;
      out[1] = (-a22 * a01 + a02 * a21) * det;
      out[2] = (a12 * a01 - a02 * a11) * det;
      out[3] = b11 * det;
      out[4] = (a22 * a00 - a02 * a20) * det;
      out[5] = (-a12 * a00 + a02 * a10) * det;
      out[6] = b21 * det;
      out[7] = (-a21 * a00 + a01 * a20) * det;
      out[8] = (a11 * a00 - a01 * a10) * det;
      return out;
    }
  };

  /* =========================================================
     2. WEBGL HELPERS & PROCEDURAL 3D GEOMETRY BUILDER
     ========================================================= */
  function createGL(canvas, alpha) {
    if (!canvas) return null;
    var opts = { alpha: alpha !== false, antialias: true, powerPreference: "high-performance" };
    return canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
  }

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    return prog;
  }

  function uploadMesh(gl, geom) {
    var vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.interleaved, gl.STATIC_DRAW);
    var ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
    return { vbo: vbo, ibo: ibo, count: geom.indices.length };
  }

  // Interleaved vertex format: [px, py, pz, nx, ny, nz, u, v] = 8 floats (32 bytes)
  function packGeometry(pos, norm, uv, idx) {
    var count = pos.length / 3;
    var data = new Float32Array(count * 8);
    for (var i = 0; i < count; i += 1) {
      var o = i * 8;
      data[o] = pos[i * 3];
      data[o + 1] = pos[i * 3 + 1];
      data[o + 2] = pos[i * 3 + 2];
      data[o + 3] = norm[i * 3];
      data[o + 4] = norm[i * 3 + 1];
      data[o + 5] = norm[i * 3 + 2];
      data[o + 6] = uv ? uv[i * 2] : 0;
      data[o + 7] = uv ? uv[i * 2 + 1] : 0;
    }
    return { interleaved: data, indices: new Uint16Array(idx) };
  }

  function buildBox(w, h, d) {
    var x = w / 2, y = h / 2, z = d / 2;
    var faces = [
      // +Z front
      { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
      // -Z back
      { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
      // +Y top
      { n: [0, 1, 0], v: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] },
      // -Y bottom
      { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] },
      // +X right
      { n: [1, 0, 0], v: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
      // -X left
      { n: [-1, 0, 0], v: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] }
    ];
    var pos = [], norm = [], uv = [], idx = [];
    faces.forEach(function (f, fi) {
      var base = fi * 4;
      var uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (var i = 0; i < 4; i += 1) {
        pos.push(f.v[i][0], f.v[i][1], f.v[i][2]);
        norm.push(f.n[0], f.n[1], f.n[2]);
        uv.push(uvs[i][0], uvs[i][1]);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    return packGeometry(pos, norm, uv, idx);
  }

  // Cylinder / Cone / Frustum along Z axis (for camera lenses, reels, rods!)
  function buildCylinderZ(rFront, rBack, length, segs, openEnded) {
    var pos = [], norm = [], uv = [], idx = [];
    var half = length / 2;
    var slope = (rBack - rFront) / length;

    for (var i = 0; i <= segs; i += 1) {
      var u = i / segs;
      var a = u * Math.PI * 2;
      var c = Math.cos(a), s = Math.sin(a);
      var nx = c, ny = s, nz = slope;
      var nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      pos.push(c * rFront, s * rFront, half);
      norm.push(nx, ny, nz);
      uv.push(u, 1);

      pos.push(c * rBack, s * rBack, -half);
      norm.push(nx, ny, nz);
      uv.push(u, 0);
    }
    for (var j = 0; j < segs; j += 1) {
      var p = j * 2;
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }

    if (!openEnded) {
      // Front cap (+Z)
      if (rFront > 0.001) {
        var cFront = pos.length / 3;
        pos.push(0, 0, half); norm.push(0, 0, 1); uv.push(0.5, 0.5);
        for (var k = 0; k <= segs; k += 1) {
          var ak = (k / segs) * Math.PI * 2;
          pos.push(Math.cos(ak) * rFront, Math.sin(ak) * rFront, half);
          norm.push(0, 0, 1);
          uv.push(Math.cos(ak) * 0.5 + 0.5, Math.sin(ak) * 0.5 + 0.5);
        }
        for (var m = 0; m < segs; m += 1) {
          idx.push(cFront, cFront + 1 + m, cFront + 2 + m);
        }
      }
      // Back cap (-Z)
      if (rBack > 0.001) {
        var cBack = pos.length / 3;
        pos.push(0, 0, -half); norm.push(0, 0, -1); uv.push(0.5, 0.5);
        for (var k2 = 0; k2 <= segs; k2 += 1) {
          var ak2 = (k2 / segs) * Math.PI * 2;
          pos.push(Math.cos(ak2) * rBack, Math.sin(ak2) * rBack, -half);
          norm.push(0, 0, -1);
          uv.push(Math.cos(ak2) * 0.5 + 0.5, Math.sin(ak2) * 0.5 + 0.5);
        }
        for (var m2 = 0; m2 < segs; m2 += 1) {
          idx.push(cBack, cBack + 2 + m2, cBack + 1 + m2);
        }
      }
    }
    return packGeometry(pos, norm, uv, idx);
  }

  // Hollow Matte-Box Frustum Hood (4 trapezoidal walls with inner + outer faces)
  function buildMatteHood(wIn, hIn, wOut, hOut, depth) {
    var pos = [], norm = [], uv = [], idx = [];
    var z0 = -depth / 2, z1 = depth / 2;
    var i0 = [-wIn / 2, -hIn / 2, z0], i1 = [wIn / 2, -hIn / 2, z0];
    var i2 = [wIn / 2, hIn / 2, z0], i3 = [-wIn / 2, hIn / 2, z0];
    var o0 = [-wOut / 2, -hOut / 2, z1], o1 = [wOut / 2, -hOut / 2, z1];
    var o2 = [wOut / 2, hOut / 2, z1], o3 = [-wOut / 2, hOut / 2, z1];

    function addQuad(a, b, c, d, doubleSided) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      var base = pos.length / 3;
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
      for (var k = 0; k < 4; k += 1) norm.push(nx, ny, nz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      if (doubleSided) {
        var b2 = pos.length / 3;
        pos.push(a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2], b[0], b[1], b[2]);
        for (var k2 = 0; k2 < 4; k2 += 1) norm.push(-nx, -ny, -nz);
        uv.push(0, 0, 0, 1, 1, 1, 1, 0);
        idx.push(b2, b2 + 1, b2 + 2, b2, b2 + 2, b2 + 3);
      }
    }
    addQuad(i3, i2, o2, o3, true); // top
    addQuad(i0, o0, o1, i1, true); // bottom
    addQuad(i1, o1, o2, i2, true); // right
    addQuad(i0, i3, o3, o0, true); // left
    return packGeometry(pos, norm, uv, idx);
  }

  // Torus in XY plane (for gimbal orbital rings, lens halos, aperture rings)
  function buildTorus(R, r, radialSegs, tubularSegs) {
    var pos = [], norm = [], uv = [], idx = [];
    for (var j = 0; j <= radialSegs; j += 1) {
      var v = (j / radialSegs) * Math.PI * 2;
      var cv = Math.cos(v), sv = Math.sin(v);
      for (var i = 0; i <= tubularSegs; i += 1) {
        var u = (i / tubularSegs) * Math.PI * 2;
        var cu = Math.cos(u), su = Math.sin(u);
        var px = (R + r * cv) * cu;
        var py = (R + r * cv) * su;
        var pz = r * sv;
        pos.push(px, py, pz);
        norm.push(cv * cu, cv * su, sv);
        uv.push(i / tubularSegs, j / radialSegs);
      }
    }
    for (var j2 = 1; j2 <= radialSegs; j2 += 1) {
      for (var i2 = 1; i2 <= tubularSegs; i2 += 1) {
        var a = (tubularSegs + 1) * j2 + i2 - 1;
        var b = (tubularSegs + 1) * (j2 - 1) + i2 - 1;
        var c = (tubularSegs + 1) * (j2 - 1) + i2;
        var d = (tubularSegs + 1) * j2 + i2;
        idx.push(a, b, d, b, c, d);
      }
    }
    return packGeometry(pos, norm, uv, idx);
  }

  // UV Sphere (for front curved lens meniscus, lunar core, satellites)
  function buildSphere(radius, latSegs, lonSegs, phiMax) {
    var pos = [], norm = [], uv = [], idx = [];
    var maxTheta = phiMax || Math.PI;
    for (var y = 0; y <= latSegs; y += 1) {
      var v = y / latSegs;
      var theta = v * maxTheta;
      var st = Math.sin(theta), ct = Math.cos(theta);
      for (var x = 0; x <= lonSegs; x += 1) {
        var u = x / lonSegs;
        var phi = u * Math.PI * 2;
        var nx = -Math.cos(phi) * st;
        var ny = Math.sin(phi) * st;
        var nz = ct;
        pos.push(nx * radius, ny * radius, nz * radius);
        norm.push(nx, ny, nz);
        uv.push(u, v);
      }
    }
    for (var y2 = 0; y2 < latSegs; y2 += 1) {
      for (var x2 = 0; x2 < lonSegs; x2 += 1) {
        var p1 = y2 * (lonSegs + 1) + x2;
        var p2 = p1 + lonSegs + 1;
        idx.push(p1, p2, p1 + 1, p2, p2 + 1, p1 + 1);
      }
    }
    return packGeometry(pos, norm, uv, idx);
  }

  // Flat faceted Octahedron / Crystal Prism (sharp per-face normals!)
  function buildOctahedron(radius, stretchY) {
    var sy = stretchY || 1.35;
    var top = [0, radius * sy, 0], bot = [0, -radius * sy, 0];
    var ring = [
      [radius, 0, 0], [0, 0, radius], [-radius, 0, 0], [0, 0, -radius]
    ];
    var pos = [], norm = [], uv = [], idx = [];
    function tri(a, b, c) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var nl = Math.hypot(nx, ny, nz) || 1;
      var base = pos.length / 3;
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (var i = 0; i < 3; i += 1) norm.push(nx / nl, ny / nl, nz / nl);
      uv.push(0.5, 1, 0, 0, 1, 0);
      idx.push(base, base + 1, base + 2);
    }
    for (var i = 0; i < 4; i += 1) {
      var n = (i + 1) % 4;
      tri(top, ring[n], ring[i]);
      tri(bot, ring[i], ring[n]);
    }
    return packGeometry(pos, norm, uv, idx);
  }

  // 3D Spiraling 35mm Cinema Filmstrip Ribbon!
  function buildFilmHelix(radius, height, turns, segs, ribbonWidth) {
    var pos = [], norm = [], uv = [], idx = [];
    var hw = ribbonWidth / 2;
    for (var i = 0; i <= segs; i += 1) {
      var t = i / segs;
      var ang = t * Math.PI * 2 * turns;
      var cx = Math.cos(ang) * radius;
      var cz = Math.sin(ang) * radius;
      var cy = (t - 0.5) * height;
      var nx = Math.cos(ang), nz = Math.sin(ang);

      // Front side
      pos.push(cx, cy - hw, cz, cx, cy + hw, cz);
      norm.push(nx, 0.15, nz, nx, 0.15, nz);
      uv.push(t * turns * 8, 0, t * turns * 8, 1);
    }
    for (var j = 0; j < segs; j += 1) {
      var p = j * 2;
      // Double-sided indices so ribbon is visible from inside & outside
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
      idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
    return packGeometry(pos, norm, uv, idx);
  }

  /* =========================================================
     3. FULL-VIEWPORT GLSL VFX BACKDROP (#vfxBgCanvas)
        Anamorphic Nebula + Interactive Shockwaves + 3D Warp Stars
     ========================================================= */
  function initBackgroundVFX() {
    var canvas = document.getElementById("vfxBgCanvas");
    if (!canvas || reduceMotion) return;
    var gl = createGL(canvas, false);
    if (!gl) return;

    var bgVS = [
      "attribute vec2 aPos;",
      "varying vec2 vUv;",
      "void main() {",
      "  vUv = aPos * 0.5 + 0.5;",
      "  gl_Position = vec4(aPos, 0.0, 1.0);",
      "}"
    ].join("\n");

    var bgFS = [
      "precision mediump float;",
      "varying vec2 vUv;",
      "uniform vec2 uRes;",
      "uniform float uTime;",
      "uniform vec2 uMouse;",
      "uniform float uWarp;",
      "uniform float uLightMode;",
      "uniform vec3 uBrand;",
      "uniform vec3 uLight;",
      "uniform vec3 uAccent;",
      "uniform vec3 uRip0;",
      "uniform vec3 uRip1;",
      "uniform vec3 uRip2;",
      "",
      "float hash(vec2 p) {",
      "  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);",
      "}",
      "float noise(vec2 p) {",
      "  vec2 i = floor(p), f = fract(p);",
      "  vec2 u = f * f * (3.0 - 2.0 * f);",
      "  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),",
      "             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);",
      "}",
      "float fbm(vec2 p) {",
      "  float v = 0.0, a = 0.5;",
      "  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);",
      "  for (int i = 0; i < 4; i++) {",
      "    v += a * noise(p);",
      "    p = rot * p * 2.05 + vec2(0.13 * uTime, -0.09 * uTime);",
      "    a *= 0.5;",
      "  }",
      "  return v;",
      "}",
      "float shockwave(vec2 p, vec3 rip, float aspect) {",
      "  if (rip.z < 0.0) return 0.0;",
      "  float age = uTime - rip.z;",
      "  if (age < 0.0 || age > 1.8) return 0.0;",
      "  vec2 d = (p - rip.xy) * vec2(aspect, 1.0);",
      "  float dist = length(d);",
      "  float rad = age * 0.68;",
      "  float ring = exp(-pow((dist - rad) * 26.0, 2.0));",
      "  return ring * (1.0 - age / 1.8);",
      "}",
      "void main() {",
      "  float aspect = uRes.x / max(1.0, uRes.y);",
      "  vec2 uv = vUv;",
      "  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);",
      "  vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);",
      "",
      "  // Interactive shockwave distortion",
      "  float sw = shockwave(uv, uRip0, aspect) + shockwave(uv, uRip1, aspect) + shockwave(uv, uRip2, aspect);",
      "  vec2 warpedP = p + normalize(p - m + 0.001) * sw * 0.025;",
      "",
      "  // Flowing volumetric cinema nebula",
      "  float n1 = fbm(warpedP * 1.45 + vec2(uTime * 0.04, -uTime * 0.03));",
      "  float n2 = fbm(warpedP * 2.3 - vec2(uTime * 0.05, uTime * 0.04) + n1 * 0.85);",
      "  float cloud = smoothstep(0.22, 0.88, n2);",
      "",
      "  // Anamorphic horizontal cinema lens flare streaks",
      "  float flareY1 = exp(-abs(warpedP.y - 0.16 - sin(uTime * 0.35) * 0.06) * 16.0);",
      "  float flareX1 = exp(-abs(warpedP.x - m.x * 0.5) * 1.2);",
      "  float anamorphic = flareY1 * flareX1 * (0.35 + 0.25 * uWarp);",
      "",
      "  // Cursor plasma spotlight",
      "  float cursorDist = length(warpedP - m);",
      "  float cursorGlow = exp(-cursorDist * 3.4) * 0.22;",
      "",
      "  // Perspective horizon cinema grid at lower viewport",
      "  float gridMask = smoothstep(-0.05, -0.48, warpedP.y);",
      "  float gy = 1.0 / max(0.06, abs(warpedP.y + 0.02));",
      "  vec2 gridUv = vec2(warpedP.x * gy * 1.2, gy * 1.4 - uTime * (0.45 + uWarp * 1.6));",
      "  vec2 gLine = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv + 0.001);",
      "  float gridVal = 1.0 - min(min(gLine.x, gLine.y), 1.0);",
      "  float gridGlow = clamp(gridVal, 0.0, 1.0) * gridMask * exp(-gy * 0.14) * 0.14;",
      "",
      "  vec3 baseBg = mix(vec3(0.012, 0.022, 0.055), vec3(0.953, 0.968, 0.992), uLightMode);",
      "  vec3 nebCol = mix(uBrand * 0.32, uLight * 0.36, n1) + uAccent * pow(cloud, 2.2) * 0.24;",
      "  float intensity = mix(1.0, 0.32, uLightMode);",
      "",
      "  vec3 col = baseBg;",
      "  col += nebCol * cloud * 0.55 * intensity;",
      "  col += uLight * anamorphic * intensity;",
      "  col += mix(uBrand, uLight, 0.5) * cursorGlow * intensity;",
      "  col += uLight * gridGlow * intensity;",
      "  col += mix(uLight, vec3(1.0), 0.45) * sw * 0.55;",
      "",
      "  // Subtle cinema vignette",
      "  float vig = smoothstep(1.38, 0.35, length(p * vec2(0.75, 1.05)));",
      "  col *= mix(1.0, mix(0.68, 1.0, vig), 1.0 - uLightMode * 0.7);",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");

    // 3D Warp Particles shader
    var ptVS = [
      "attribute vec3 aStar;",
      "attribute float aSeed;",
      "uniform float uTime;",
      "uniform float uWarp;",
      "uniform vec2 uMouse;",
      "uniform float uAspect;",
      "varying float vAlpha;",
      "varying float vSeed;",
      "void main() {",
      "  float z = fract(aStar.z - uTime * (0.045 + uWarp * 0.25));",
      "  float invZ = 1.0 / (0.18 + z * 1.4);",
      "  vec2 offset = (uMouse - 0.5) * (1.0 - z) * 0.18;",
      "  vec2 pos = (aStar.xy + offset) * invZ;",
      "  pos.x /= max(1.0, uAspect * 0.65);",
      "  vAlpha = smoothstep(1.0, 0.65, z) * smoothstep(0.0, 0.16, z);",
      "  vSeed = aSeed;",
      "  gl_Position = vec4(pos, 0.0, 1.0);",
      "  gl_PointSize = clamp((1.6 + aSeed * 2.6) * invZ + uWarp * 3.5, 1.0, 9.0);",
      "}"
    ].join("\n");

    var ptFS = [
      "precision mediump float;",
      "varying float vAlpha;",
      "varying float vSeed;",
      "uniform vec3 uLight;",
      "uniform vec3 uAccent;",
      "uniform float uLightMode;",
      "void main() {",
      "  vec2 d = gl_PointCoord - 0.5;",
      "  float r = length(d);",
      "  if (r > 0.5) discard;",
      "  float glow = pow(1.0 - r * 2.0, 1.8);",
      "  vec3 c = mix(uLight, mix(vec3(1.0), uAccent, 0.5), vSeed);",
      "  if (uLightMode > 0.5) c *= 0.45;",
      "  gl_FragColor = vec4(c, glow * vAlpha * mix(0.82, 0.38, uLightMode));",
      "}"
    ].join("\n");

    // Fallback extension note for fwidth in WebGL1: avoid fwidth so standard WebGL1 always compiles!
    bgFS = bgFS.replace(
      "vec2 gLine = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv + 0.001);\n  float gridVal = 1.0 - min(min(gLine.x, gLine.y), 1.0);",
      "vec2 gLine = abs(fract(gridUv - 0.5) - 0.5);\n  float gridVal = 1.0 - smoothstep(0.0, 0.06, min(gLine.x, gLine.y));"
    );

    var bgProg = createProgram(gl, bgVS, bgFS);
    var ptProg = createProgram(gl, ptVS, ptFS);
    if (!bgProg || !ptProg) return;

    var quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    var STAR_COUNT = 160;
    var starData = new Float32Array(STAR_COUNT * 4);
    for (var i = 0; i < STAR_COUNT; i += 1) {
      starData[i * 4] = (Math.random() - 0.5) * 2.4;
      starData[i * 4 + 1] = (Math.random() - 0.5) * 2.0;
      starData[i * 4 + 2] = Math.random();
      starData[i * 4 + 3] = Math.random();
    }
    var starBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW);

    var bgLoc = {
      aPos: gl.getAttribLocation(bgProg, "aPos"),
      uRes: gl.getUniformLocation(bgProg, "uRes"),
      uTime: gl.getUniformLocation(bgProg, "uTime"),
      uMouse: gl.getUniformLocation(bgProg, "uMouse"),
      uWarp: gl.getUniformLocation(bgProg, "uWarp"),
      uLightMode: gl.getUniformLocation(bgProg, "uLightMode"),
      uBrand: gl.getUniformLocation(bgProg, "uBrand"),
      uLight: gl.getUniformLocation(bgProg, "uLight"),
      uAccent: gl.getUniformLocation(bgProg, "uAccent"),
      uRip0: gl.getUniformLocation(bgProg, "uRip0"),
      uRip1: gl.getUniformLocation(bgProg, "uRip1"),
      uRip2: gl.getUniformLocation(bgProg, "uRip2")
    };

    var ptLoc = {
      aStar: gl.getAttribLocation(ptProg, "aStar"),
      aSeed: gl.getAttribLocation(ptProg, "aSeed"),
      uTime: gl.getUniformLocation(ptProg, "uTime"),
      uWarp: gl.getUniformLocation(ptProg, "uWarp"),
      uMouse: gl.getUniformLocation(ptProg, "uMouse"),
      uAspect: gl.getUniformLocation(ptProg, "uAspect"),
      uLight: gl.getUniformLocation(ptProg, "uLight"),
      uAccent: gl.getUniformLocation(ptProg, "uAccent"),
      uLightMode: gl.getUniformLocation(ptProg, "uLightMode")
    };

    var w = 1, h = 1;
    function resize() {
      var dpr = Math.min(1.4, window.devicePixelRatio || 1);
      w = Math.max(1, Math.floor(window.innerWidth * dpr));
      h = Math.max(1, Math.floor(window.innerHeight * dpr));
      canvas.width = w;
      canvas.height = h;
    }
    window.addEventListener("resize", resize);
    resize();

    var start = performance.now();
    function render(now) {
      var t = (now - start) * 0.001;
      state.lastShaderTime = t;
      if (!document.hidden && state.enabled) {
        state.smoothMouseX += (state.mouseX - state.smoothMouseX) * 0.06;
        state.smoothMouseY += (state.mouseY - state.smoothMouseY) * 0.06;
        state.scrollVel *= 0.91;

        gl.viewport(0, 0, w, h);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);

        // Pass 1: Anamorphic Nebula + Shockwaves + Grid
        gl.useProgram(bgProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.enableVertexAttribArray(bgLoc.aPos);
        gl.vertexAttribPointer(bgLoc.aPos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(bgLoc.uRes, w, h);
        gl.uniform1f(bgLoc.uTime, t);
        gl.uniform2f(bgLoc.uMouse, state.smoothMouseX, 1.0 - state.smoothMouseY);
        gl.uniform1f(bgLoc.uWarp, Math.min(1.8, state.scrollVel));
        gl.uniform1f(bgLoc.uLightMode, state.theme === "light" ? 1.0 : 0.0);
        gl.uniform3fv(bgLoc.uBrand, state.brand);
        gl.uniform3fv(bgLoc.uLight, state.light);
        gl.uniform3fv(bgLoc.uAccent, state.accentCol);
        gl.uniform3fv(bgLoc.uRip0, state.ripples[0]);
        gl.uniform3fv(bgLoc.uRip1, state.ripples[1]);
        gl.uniform3fv(bgLoc.uRip2, state.ripples[2]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // Pass 2: Additive 3D Warp Stars
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(ptProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
        gl.enableVertexAttribArray(ptLoc.aStar);
        gl.vertexAttribPointer(ptLoc.aStar, 3, gl.FLOAT, false, 16, 0);
        gl.enableVertexAttribArray(ptLoc.aSeed);
        gl.vertexAttribPointer(ptLoc.aSeed, 1, gl.FLOAT, false, 16, 12);
        gl.uniform1f(ptLoc.uTime, t);
        gl.uniform1f(ptLoc.uWarp, Math.min(1.8, state.scrollVel));
        gl.uniform2f(ptLoc.uMouse, state.smoothMouseX, 1.0 - state.smoothMouseY);
        gl.uniform1f(ptLoc.uAspect, w / Math.max(1, h));
        gl.uniform3fv(ptLoc.uLight, state.light);
        gl.uniform3fv(ptLoc.uAccent, state.accentCol);
        gl.uniform1f(ptLoc.uLightMode, state.theme === "light" ? 1.0 : 0.0);
        gl.drawArrays(gl.POINTS, 0, STAR_COUNT);
      }
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  }

  /* =========================================================
     4. SHARED PBR-INSPIRED 3D SHADER FOR ALL 3D MODEL STAGES
     ========================================================= */
  var MODEL_VS = [
    "attribute vec3 aPos;",
    "attribute vec3 aNorm;",
    "attribute vec2 aUv;",
    "uniform mat4 uProj;",
    "uniform mat4 uView;",
    "uniform mat4 uModel;",
    "uniform mat3 uNormMat;",
    "varying vec3 vWorldPos;",
    "varying vec3 vNorm;",
    "varying vec2 vUv;",
    "varying vec3 vLocalPos;",
    "void main() {",
    "  vec4 wp = uModel * vec4(aPos, 1.0);",
    "  vWorldPos = wp.xyz;",
    "  vNorm = normalize(uNormMat * aNorm);",
    "  vUv = aUv;",
    "  vLocalPos = aPos;",
    "  gl_Position = uProj * uView * wp;",
    "}"
  ].join("\n");

  // Material types (uMatType):
  // 0 = Standard Metallic/Dielectric PBR-ish
  // 1 = Iridescent Anamorphic Lens Glass (Chromatic Fresnel)
  // 2 = Live Director Monitor Screen (Animated RGB Waveform Scope!)
  // 3 = Exposed CMOS Full-Frame Sensor (Rainbow Holographic Diffraction!)
  // 4 = Filmstrip Ribbon (Perforations + Glowing Cinema Frames!)
  // 5 = Lunar Cratered Eclipse Surface + Glowing Energy Veins
  // 6 = Translucent Volumetric Light Beam Cone
  var MODEL_FS = [
    "precision mediump float;",
    "varying vec3 vWorldPos;",
    "varying vec3 vNorm;",
    "varying vec2 vUv;",
    "varying vec3 vLocalPos;",
    "uniform vec3 uCamPos;",
    "uniform vec3 uBaseCol;",
    "uniform vec3 uEmissive;",
    "uniform vec4 uMat; // x: metallic, y: roughness, z: alpha, w: matType",
    "uniform vec3 uBrand;",
    "uniform vec3 uLight;",
    "uniform vec3 uAccent;",
    "uniform float uTime;",
    "uniform float uFlash;",
    "",
    "void main() {",
    "  vec3 N = normalize(vNorm);",
    "  vec3 V = normalize(uCamPos - vWorldPos);",
    "  float ndv = max(dot(N, V), 0.0);",
    "  float fresnel = pow(1.0 - ndv, 3.2);",
    "  float matType = uMat.w;",
    "",
    "  // Volumetric beam cone",
    "  if (matType > 5.5) {",
    "    float fadeZ = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.05, vUv.y);",
    "    float edge = pow(1.0 - abs(dot(N, V)), 1.6);",
    "    vec3 beamCol = mix(uBrand, uLight, vUv.y);",
    "    gl_FragColor = vec4(beamCol, fadeZ * (0.06 + edge * 0.16) * uMat.z);",
    "    return;",
    "  }",
    "",
    "  vec3 base = uBaseCol;",
    "  vec3 emis = uEmissive;",
    "  float alpha = uMat.z;",
    "",
    "  // Type 2: Live Monitor Waveform / NLE Scope",
    "  if (matType > 1.5 && matType < 2.5) {",
    "    base = vec3(0.02, 0.04, 0.09);",
    "    float wave1 = exp(-abs(vUv.y - (0.5 + 0.24 * sin(vUv.x * 14.0 + uTime * 3.5) * cos(vUv.x * 5.0 - uTime))) * 22.0);",
    "    float wave2 = exp(-abs(vUv.y - (0.48 + 0.18 * cos(vUv.x * 19.0 - uTime * 2.8))) * 26.0);",
    "    float grid = step(0.96, fract(vUv.x * 6.0)) + step(0.96, fract(vUv.y * 4.0));",
    "    emis = uLight * wave1 * 1.15 + uAccent * wave2 * 0.85 + uBrand * clamp(grid, 0.0, 1.0) * 0.18;",
    "  }",
    "",
    "  // Type 3: Holographic CMOS Sensor",
    "  if (matType > 2.5 && matType < 3.5) {",
    "    float grat = sin((vLocalPos.x + vLocalPos.y) * 42.0 + ndv * 8.0 + uTime * 1.6);",
    "    vec3 holo = 0.55 + 0.45 * cos(vec3(0.0, 2.1, 4.2) + grat * 2.6 + ndv * 5.0);",
    "    base = mix(vec3(0.05, 0.12, 0.2), holo, 0.75);",
    "    emis = holo * 0.48;",
    "  }",
    "",
    "  // Type 4: 35mm Filmstrip Ribbon",
    "  if (matType > 3.5 && matType < 4.5) {",
    "    float fx = fract(vUv.x);",
    "    float fy = vUv.y;",
    "    float sprocketBand = step(0.82, fy) + step(fy, 0.18);",
    "    float hole = sprocketBand * step(0.35, fract(vUv.x * 4.0)) * step(fract(vUv.x * 4.0), 0.75);",
    "    if (hole > 0.5) discard;",
    "    float frameBorder = step(0.07, fx) * step(fx, 0.93) * step(0.22, fy) * step(fy, 0.78);",
    "    vec3 frameGlow = mix(uBrand, uLight, 0.5 + 0.5 * sin(floor(vUv.x) * 1.7 + uTime * 2.0));",
    "    base = mix(vec3(0.05, 0.07, 0.13), frameGlow * 0.35, frameBorder);",
    "    emis = frameGlow * frameBorder * 0.55;",
    "  }",
    "",
    "  // Type 5: Lunar Eclipse Cratered Surface",
    "  if (matType > 4.5 && matType < 5.5) {",
    "    float p = sin(vLocalPos.x * 9.0) * cos(vLocalPos.y * 9.0) * sin(vLocalPos.z * 9.0);",
    "    float vein = exp(-abs(p) * 18.0);",
    "    base = mix(base, base * 0.55, smoothstep(0.0, 0.4, p));",
    "    emis += mix(uBrand, uLight, 0.6) * vein * 0.55;",
    "  }",
    "",
    "  // 3-Point Cinema Studio Lighting",
    "  vec3 L1 = normalize(vec3(0.65, 0.78, 0.85));",
    "  vec3 L2 = normalize(vec3(-0.85, 0.35, -0.45));",
    "  vec3 L3 = normalize(vec3(0.1, -0.9, 0.35));",
    "",
    "  float diff1 = max(dot(N, L1), 0.0);",
    "  float diff2 = max(dot(N, L2), 0.0);",
    "  float diff3 = max(dot(N, L3), 0.0);",
    "",
    "  float shininess = mix(128.0, 14.0, clamp(uMat.y, 0.05, 1.0));",
    "  vec3 H1 = normalize(L1 + V);",
    "  vec3 H2 = normalize(L2 + V);",
    "  float spec1 = pow(max(dot(N, H1), 0.0), shininess);",
    "  float spec2 = pow(max(dot(N, H2), 0.0), shininess * 0.7);",
    "",
    "  vec3 specTint = mix(vec3(1.0), base, uMat.x * 0.65);",
    "  vec3 diffuseCol = base * (1.0 - uMat.x * 0.55);",
    "",
    "  vec3 col = diffuseCol * (0.24 + diff1 * 0.88) + diffuseCol * uLight * diff2 * 0.42 + diffuseCol * uAccent * diff3 * 0.22;",
    "  col += specTint * spec1 * (0.45 + uMat.x * 0.75);",
    "  col += uLight * spec2 * 0.55;",
    "  col += mix(uBrand, uLight, 0.65) * fresnel * (0.38 + uMat.x * 0.35);",
    "",
    "  // Type 1: Anamorphic Glass Lens Iridescence",
    "  if (matType > 0.5 && matType < 1.5) {",
    "    vec3 irid = mix(uBrand, mix(uLight, uAccent, fresnel), sin(ndv * 6.0 + uTime) * 0.5 + 0.5);",
    "    col = irid * (0.28 + fresnel * 1.15) + vec3(1.0) * pow(max(dot(N, H1), 0.0), 180.0) * 1.6;",
    "    alpha = clamp(0.42 + fresnel * 0.52, 0.0, 0.95);",
    "  }",
    "",
    "  col += emis;",
    "  col += vec3(1.0, 0.96, 0.9) * uFlash * 0.65;",
    "  gl_FragColor = vec4(col, alpha);",
    "}"
  ].join("\n");

  /* =========================================================
     5. HERO INTERACTIVE 3D STAGE (#hero3dCanvas)
        3 Animated 3D Models + Explode View + 360° Drag Orbit
     ========================================================= */
  function initHero3DStage() {
    var canvas = document.getElementById("hero3dCanvas");
    if (!canvas) return;
    var gl = createGL(canvas, true);
    if (!gl) return;

    var prog = createProgram(gl, MODEL_VS, MODEL_FS);
    if (!prog) return;

    var loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNorm: gl.getAttribLocation(prog, "aNorm"),
      aUv: gl.getAttribLocation(prog, "aUv"),
      uProj: gl.getUniformLocation(prog, "uProj"),
      uView: gl.getUniformLocation(prog, "uView"),
      uModel: gl.getUniformLocation(prog, "uModel"),
      uNormMat: gl.getUniformLocation(prog, "uNormMat"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"),
      uBaseCol: gl.getUniformLocation(prog, "uBaseCol"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive"),
      uMat: gl.getUniformLocation(prog, "uMat"),
      uBrand: gl.getUniformLocation(prog, "uBrand"),
      uLight: gl.getUniformLocation(prog, "uLight"),
      uAccent: gl.getUniformLocation(prog, "uAccent"),
      uTime: gl.getUniformLocation(prog, "uTime"),
      uFlash: gl.getUniformLocation(prog, "uFlash")
    };

    // Build reusable GPU meshes for all 3 Hero 3D Models
    var meshes = {
      body: uploadMesh(gl, buildBox(1.22, 0.96, 1.38)),
      rail: uploadMesh(gl, buildCylinderZ(0.035, 0.035, 1.9, 12, false)),
      handleBar: uploadMesh(gl, buildBox(0.2, 0.1, 1.05)),
      handlePost: uploadMesh(gl, buildBox(0.16, 0.24, 0.16)),
      sensorMount: uploadMesh(gl, buildCylinderZ(0.46, 0.48, 0.14, 28, false)),
      sensorChip: uploadMesh(gl, buildBox(0.56, 0.38, 0.04)),
      lensStep1: uploadMesh(gl, buildCylinderZ(0.43, 0.45, 0.42, 32, false)),
      focusGear: uploadMesh(gl, buildCylinderZ(0.49, 0.49, 0.14, 18, false)),
      lensStep2: uploadMesh(gl, buildCylinderZ(0.48, 0.43, 0.46, 32, false)),
      apertureRing: uploadMesh(gl, buildTorus(0.46, 0.03, 12, 32)),
      lensGlass: uploadMesh(gl, buildSphere(0.43, 18, 28, Math.PI * 0.46)),
      matteHood: uploadMesh(gl, buildMatteHood(0.96, 0.68, 1.54, 1.04, 0.42)),
      matteFlag: uploadMesh(gl, buildBox(1.56, 0.03, 0.44)),
      reelDisc: uploadMesh(gl, buildCylinderZ(0.44, 0.44, 0.13, 28, false)),
      reelHub: uploadMesh(gl, buildCylinderZ(0.16, 0.16, 0.17, 16, false)),
      reelSpoke: uploadMesh(gl, buildBox(0.76, 0.055, 0.15)),
      battery: uploadMesh(gl, buildBox(0.84, 0.76, 0.34)),
      monitorFrame: uploadMesh(gl, buildBox(0.74, 0.48, 0.06)),
      monitorScreen: uploadMesh(gl, buildBox(0.66, 0.40, 0.065)),
      tallyLed: uploadMesh(gl, buildSphere(0.065, 10, 14)),
      gyroOuter: uploadMesh(gl, buildTorus(2.08, 0.018, 10, 56)),
      gyroInner: uploadMesh(gl, buildTorus(1.76, 0.015, 10, 48)),
      filmHelix: uploadMesh(gl, buildFilmHelix(1.92, 1.85, 1.25, 72, 0.22)),
      beamCone: uploadMesh(gl, buildCylinderZ(1.05, 0.38, 1.85, 28, true)),

      // Model 2: Clapperboard + RGB Prisms
      clapSlate: uploadMesh(gl, buildBox(2.05, 1.32, 0.11)),
      clapScreen: uploadMesh(gl, buildBox(1.86, 1.08, 0.12)),
      clapStick: uploadMesh(gl, buildBox(2.08, 0.19, 0.13)),
      clapStripe: uploadMesh(gl, buildBox(0.22, 0.195, 0.138)),
      prism: uploadMesh(gl, buildOctahedron(0.48, 1.45)),
      prismSmall: uploadMesh(gl, buildOctahedron(0.24, 1.3)),

      // Model 3: Lunar Eclipse Astrolabe
      lunarCore: uploadMesh(gl, buildSphere(1.06, 28, 36)),
      moonlet: uploadMesh(gl, buildSphere(0.16, 14, 18))
    };

    var proj = M4.create();
    var view = M4.create();
    var rootMat = M4.create();
    var mTemp = M4.create();
    var mPart = M4.create();
    var nMat = new Float32Array(9);
    var camPos = [0, 0.35, 5.25];

    // Interactive orbit state
    var orbit = {
      yaw: -0.48,
      pitch: 0.18,
      velYaw: 0,
      velPitch: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
      zoom: 5.25,
      targetZoom: 5.25
    };

    canvas.addEventListener("pointerdown", function (e) {
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      canvas.classList.add("is-dragging");
    });

    window.addEventListener("pointermove", function (e) {
      if (!orbit.dragging) return;
      var dx = e.clientX - orbit.lastX;
      var dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.velYaw = dx * 0.0075;
      orbit.velPitch = dy * 0.006;
      orbit.yaw += orbit.velYaw;
      orbit.pitch = Math.max(-0.75, Math.min(0.85, orbit.pitch + orbit.velPitch));
    }, { passive: true });

    window.addEventListener("pointerup", function () {
      orbit.dragging = false;
      canvas.classList.remove("is-dragging");
    });

    var visible = true;
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { visible = entry.isIntersecting; });
      }, { threshold: 0.02 });
      io.observe(canvas);
    }

    var w = 1, h = 1;
    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, Math.floor(rect.width * dpr));
      h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
    window.addEventListener("resize", resize);
    resize();

    function drawPart(mesh, mat, baseCol, emisCol, metallic, roughness, alpha, matType) {
      M4.normalMat3(nMat, mat);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(loc.aNorm);
      gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(loc.aUv);
      gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 32, 24);

      gl.uniformMatrix4fv(loc.uModel, false, mat);
      gl.uniformMatrix3fv(loc.uNormMat, false, nMat);
      gl.uniform3fv(loc.uBaseCol, baseCol);
      gl.uniform3fv(loc.uEmissive, emisCol);
      gl.uniform4f(loc.uMat, metallic, roughness, alpha, matType || 0);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    var ZERO = [0, 0, 0];
    var DARK_METAL = [0.09, 0.12, 0.19];
    var CARBON = [0.05, 0.07, 0.12];
    var TITANIUM = [0.46, 0.53, 0.66];
    var SILVER = [0.76, 0.82, 0.92];
    var WHITE = [0.94, 0.96, 1.0];

    var start = performance.now();
    function render(now) {
      var t = reduceMotion ? 1.5 : (now - start) * 0.001;
      if (!document.hidden && visible && state.enabled) {
        resize();
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);

        // Smooth explode interpolation
        var targetExp = state.exploded ? 1.0 : 0.0;
        state.explodeProgress += (targetExp - state.explodeProgress) * 0.085;
        var ex = state.explodeProgress;

        // Orbit inertia + subtle auto-drift
        if (!orbit.dragging) {
          orbit.yaw += orbit.velYaw + (reduceMotion ? 0 : 0.0038);
          orbit.pitch += orbit.velPitch;
          orbit.velYaw *= 0.93;
          orbit.velPitch *= 0.90;
          orbit.pitch += (0.16 + (state.smoothMouseY - 0.5) * 0.18 - orbit.pitch) * 0.025;
        }
        orbit.targetZoom = state.exploded ? 5.95 : 5.15;
        orbit.zoom += (orbit.targetZoom - orbit.zoom) * 0.07;

        camPos[0] = 0;
        camPos[1] = 0.22;
        camPos[2] = orbit.zoom;
        M4.perspective(proj, 39 * Math.PI / 180, w / Math.max(1, h), 0.1, 40.0);
        M4.lookAt(view, camPos, [0, 0, 0], [0, 1, 0]);

        state.clapperFlash *= 0.90;

        gl.useProgram(prog);
        gl.uniformMatrix4fv(loc.uProj, false, proj);
        gl.uniformMatrix4fv(loc.uView, false, view);
        gl.uniform3fv(loc.uCamPos, camPos);
        gl.uniform3fv(loc.uBrand, state.brand);
        gl.uniform3fv(loc.uLight, state.light);
        gl.uniform3fv(loc.uAccent, state.accentCol);
        gl.uniform1f(loc.uTime, t);
        gl.uniform1f(loc.uFlash, state.clapperFlash);

        var hoverBob = Math.sin(t * 1.6) * 0.07;
        M4.identity(rootMat);
        M4.translate(rootMat, rootMat, 0, hoverBob, 0);
        M4.rotateX(rootMat, rootMat, orbit.pitch);
        M4.rotateY(rootMat, rootMat, orbit.yaw);

        var brandGlow = [state.brand[0] * 0.55, state.brand[1] * 0.55, state.brand[2] * 0.55];
        var lightGlow = [state.light[0] * 0.72, state.light[1] * 0.72, state.light[2] * 0.72];
        var accentGlow = [state.accentCol[0] * 0.65, state.accentCol[1] * 0.65, state.accentCol[2] * 0.65];

        if (state.heroMode === "rig") {
          /* -------- MODEL 1: KAVARA CINEMA CAMERA RIG MK-II -------- */
          // 1. Camera Body Core
          M4.copy(mPart, rootMat);
          drawPart(meshes.body, mPart, DARK_METAL, ZERO, 0.78, 0.32, 1.0, 0);

          // Side 15mm LWS Titanium Rails
          [-0.42, 0.42].forEach(function (rx) {
            M4.copy(mPart, rootMat);
            M4.translate(mPart, mPart, rx * (1 + ex * 0.35), -0.54 - ex * 0.25, 0.25);
            drawPart(meshes.rail, mPart, TITANIUM, ZERO, 0.92, 0.20, 1.0, 0);
          });

          // Top Handle + Mount Posts
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0.74 + ex * 0.45, -0.05);
          drawPart(meshes.handleBar, mPart, TITANIUM, ZERO, 0.85, 0.26, 1.0, 0);
          [-0.36, 0.30].forEach(function (hz) {
            M4.copy(mPart, rootMat);
            M4.translate(mPart, mPart, 0, 0.58 + ex * 0.35, hz);
            drawPart(meshes.handlePost, mPart, DARK_METAL, ZERO, 0.75, 0.35, 1.0, 0);
          });

          // V-Mount Battery Pack on Back (-Z)
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, -0.02, -0.88 - ex * 0.68);
          drawPart(meshes.battery, mPart, CARBON, [state.brand[0] * 0.08, state.brand[1] * 0.08, state.brand[2] * 0.08], 0.6, 0.42, 1.0, 0);

          // Pulsing REC Tally Beacon
          var recPulse = 0.55 + 0.45 * Math.sin(t * 4.2);
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0.44, 0.54 + ex * 0.2, 0.52);
          drawPart(meshes.tallyLed, mPart, [1.0, 0.2, 0.2], [1.1 * recPulse, 0.12 * recPulse, 0.12 * recPulse], 0.2, 0.2, 1.0, 0);

          // Exposed Iridescent Full-Frame CMOS Sensor!
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 0.72 + ex * 0.32);
          drawPart(meshes.sensorMount, mPart, TITANIUM, ZERO, 0.9, 0.22, 1.0, 0);
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 0.77 + ex * 0.42);
          drawPart(meshes.sensorChip, mPart, SILVER, ZERO, 0.95, 0.12, 1.0, 3);

          // Multi-element Anamorphic Lens + Rotating Focus Gears
          var focusRot = Math.sin(t * 1.15) * 0.65;
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 0.98 + ex * 0.82);
          drawPart(meshes.lensStep1, mPart, DARK_METAL, ZERO, 0.85, 0.26, 1.0, 0);

          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 1.02 + ex * 0.98);
          M4.rotateZ(mPart, mPart, focusRot);
          drawPart(meshes.focusGear, mPart, TITANIUM, brandGlow, 0.9, 0.24, 1.0, 0);

          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 1.38 + ex * 1.25);
          drawPart(meshes.lensStep2, mPart, CARBON, ZERO, 0.82, 0.28, 1.0, 0);

          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 1.56 + ex * 1.42);
          drawPart(meshes.apertureRing, mPart, state.light, lightGlow, 0.9, 0.15, 1.0, 0);

          // Matte Box Hood + Tilting French Flag
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 1.82 + ex * 1.88);
          drawPart(meshes.matteHood, mPart, CARBON, ZERO, 0.55, 0.48, 1.0, 0);

          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0.55 + ex * 0.35, 2.02 + ex * 1.98);
          M4.rotateX(mPart, mPart, -0.36 + Math.sin(t * 0.9) * 0.06);
          drawPart(meshes.matteFlag, mPart, DARK_METAL, ZERO, 0.7, 0.35, 1.0, 0);

          // Articulated Side LCD Monitor with Live Animated Waveform Scope!
          M4.copy(mTemp, rootMat);
          M4.translate(mTemp, mTemp, -0.96 - ex * 0.62, 0.08, 0.12);
          M4.rotateY(mTemp, mTemp, -0.52 + Math.sin(t * 0.8) * 0.08);
          M4.rotateX(mTemp, mTemp, -0.12);
          drawPart(meshes.monitorFrame, mTemp, DARK_METAL, ZERO, 0.8, 0.28, 1.0, 0);
          M4.copy(mPart, mTemp);
          M4.translate(mPart, mPart, 0, 0, 0.012);
          drawPart(meshes.monitorScreen, mPart, DARK_METAL, ZERO, 0.2, 0.15, 1.0, 2);

          // Dual Spinning 35mm Cinema Film Reels (oriented along X so discs face side!)
          [-0.36, 0.42].forEach(function (rz, idx) {
            var reelSpin = t * 1.8 * (idx === 0 ? 1 : 1.08);
            M4.copy(mTemp, rootMat);
            M4.translate(mTemp, mTemp, 0, 0.98 + ex * 0.72, rz + (idx === 0 ? -ex * 0.18 : ex * 0.18));
            M4.rotateY(mTemp, mTemp, Math.PI / 2); // face sideways like classic cinema magazine!
            M4.rotateZ(mTemp, mTemp, reelSpin);
            drawPart(meshes.reelDisc, mTemp, DARK_METAL, ZERO, 0.82, 0.28, 1.0, 0);
            drawPart(meshes.reelHub, mTemp, state.light, lightGlow, 0.9, 0.18, 1.0, 0);
            for (var sp = 0; sp < 3; sp += 1) {
              M4.copy(mPart, mTemp);
              M4.rotateZ(mPart, mPart, (sp * Math.PI) / 3);
              drawPart(meshes.reelSpoke, mPart, TITANIUM, ZERO, 0.92, 0.20, 1.0, 0);
            }
          });

          // Spiraling 35mm Filmstrip Ribbon & Dual Counter-Rotating Gyroscope Rings
          M4.copy(mPart, rootMat);
          M4.rotateY(mPart, mPart, -t * 0.45);
          M4.rotateZ(mPart, mPart, 0.22);
          drawPart(meshes.filmHelix, mPart, DARK_METAL, ZERO, 0.5, 0.3, 1.0, 4);

          M4.copy(mPart, rootMat);
          M4.rotateX(mPart, mPart, 1.12 + Math.sin(t * 0.5) * 0.22);
          M4.rotateY(mPart, mPart, t * 0.32);
          drawPart(meshes.gyroOuter, mPart, state.brand, brandGlow, 0.9, 0.15, 1.0, 0);

          M4.copy(mPart, rootMat);
          M4.rotateY(mPart, mPart, -0.8 + t * 0.48);
          M4.rotateX(mPart, mPart, 0.65);
          drawPart(meshes.gyroInner, mPart, state.light, lightGlow, 0.9, 0.15, 1.0, 0);

          // Transparent Pass: Front Anamorphic Glass Element + Volumetric Projection Beam!
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);

          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 1.48 + ex * 1.56);
          drawPart(meshes.lensGlass, mPart, state.light, ZERO, 0.95, 0.06, 0.8, 1);

          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          M4.copy(mPart, rootMat);
          M4.translate(mPart, mPart, 0, 0, 2.55 + ex * 1.9);
          drawPart(meshes.beamCone, mPart, state.light, ZERO, 0.1, 0.5, 1.0, 6);

          gl.depthMask(true);

        } else if (state.heroMode === "clapper") {
          /* -------- MODEL 2: DIRECTOR CLAPPERBOARD & RGB PRISMS -------- */
          // Clapper periodic snap animation!
          var cycle = (t * 0.55) % 1.0;
          var snapAngle = 0;
          if (cycle < 0.35) {
            snapAngle = Math.sin((cycle / 0.35) * Math.PI * 0.5) * 0.58;
          } else if (cycle < 0.44) {
            var p = (cycle - 0.35) / 0.09;
            snapAngle = (1.0 - p * p) * 0.58;
            if (p > 0.88 && state.clapperFlash < 0.2) state.clapperFlash = 0.85;
          }

          // Slate Base
          M4.copy(mTemp, rootMat);
          M4.translate(mTemp, mTemp, 0, -0.22 - ex * 0.35, 0);
          drawPart(meshes.clapSlate, mTemp, DARK_METAL, ZERO, 0.75, 0.30, 1.0, 0);
          M4.copy(mPart, mTemp);
          M4.translate(mPart, mPart, 0, -0.04, 0.01);
          drawPart(meshes.clapScreen, mPart, DARK_METAL, ZERO, 0.2, 0.18, 1.0, 2);

          // Lower Fixed Clapper Bar + Chevrons
          M4.copy(mTemp, rootMat);
          M4.translate(mTemp, mTemp, 0, 0.55, 0);
          drawPart(meshes.clapStick, mTemp, CARBON, ZERO, 0.7, 0.32, 1.0, 0);
          for (var cs = -3; cs <= 3; cs += 2) {
            M4.copy(mPart, mTemp);
            M4.translate(mPart, mPart, cs * 0.26, 0, 0);
            drawPart(meshes.clapStripe, mPart, WHITE, lightGlow, 0.4, 0.3, 1.0, 0);
          }

          // Upper Hinged Animated Clapper Stick (pivots around left hinge -1.02, 0.65!)
          M4.copy(mTemp, rootMat);
          M4.translate(mTemp, mTemp, -1.02, 0.65 + ex * 0.45, 0);
          M4.rotateZ(mTemp, mTemp, snapAngle + ex * 0.35);
          M4.translate(mTemp, mTemp, 1.02, 0.10, 0);
          drawPart(meshes.clapStick, mTemp, CARBON, ZERO, 0.7, 0.32, 1.0, 0);
          for (var cs2 = -3; cs2 <= 3; cs2 += 2) {
            M4.copy(mPart, mTemp);
            M4.translate(mPart, mPart, cs2 * 0.26, 0, 0);
            drawPart(meshes.clapStripe, mPart, state.light, lightGlow, 0.5, 0.25, 1.0, 0);
          }

          // Orbiting Color-Grading Crystal Prisms + Film Helix
          for (var pi = 0; pi < 3; pi += 1) {
            var pang = t * 0.85 + (pi * Math.PI * 2) / 3;
            var prad = 1.62 + ex * 0.55;
            M4.copy(mPart, rootMat);
            M4.translate(mPart, mPart, Math.cos(pang) * prad, Math.sin(pang * 1.5) * 0.45, Math.sin(pang) * prad);
            M4.rotateY(mPart, mPart, t * 1.4 + pi);
            M4.rotateX(mPart, mPart, 0.45);
            var pCol = pi === 0 ? state.brand : (pi === 1 ? state.light : state.accentCol);
            drawPart(meshes.prismSmall, mPart, pCol, [pCol[0] * 0.4, pCol[1] * 0.4, pCol[2] * 0.4], 0.92, 0.08, 1.0, 0);
          }

          M4.copy(mPart, rootMat);
          M4.rotateX(mPart, mPart, 1.25);
          M4.rotateZ(mPart, mPart, t * 0.4);
          drawPart(meshes.gyroOuter, mPart, state.brand, brandGlow, 0.9, 0.15, 1.0, 0);

        } else {
          /* -------- MODEL 3: LUNAR ECLIPSE ASTROLABE -------- */
          M4.copy(mPart, rootMat);
          M4.rotateY(mPart, mPart, t * 0.25);
          M4.scale(mPart, mPart, 1 - ex * 0.12, 1 - ex * 0.12, 1 - ex * 0.12);
          drawPart(meshes.lunarCore, mPart, DARK_METAL, ZERO, 0.65, 0.42, 1.0, 5);

          // Triple-axis Astrolabe Gimbal Rings + Satellites
          for (var gi = 0; gi < 3; gi += 1) {
            M4.copy(mTemp, rootMat);
            M4.rotateX(mTemp, mTemp, 0.55 + gi * 0.72 + t * (0.28 + gi * 0.09));
            M4.rotateY(mTemp, mTemp, t * (gi % 2 === 0 ? 0.36 : -0.42));
            var ringScale = (0.78 + gi * 0.16) * (1 + ex * 0.28);
            M4.scale(mTemp, mTemp, ringScale, ringScale, ringScale);
            var gCol = gi === 0 ? state.light : (gi === 1 ? state.brand : state.accentCol);
            var gGlow = gi === 0 ? lightGlow : (gi === 1 ? brandGlow : accentGlow);
            drawPart(meshes.gyroOuter, mTemp, gCol, gGlow, 0.9, 0.14, 1.0, 0);

            M4.copy(mPart, mTemp);
            M4.translate(mPart, mPart, 2.08, 0, 0);
            drawPart(meshes.moonlet, mPart, gCol, gGlow, 0.85, 0.18, 1.0, 0);
          }

          M4.copy(mPart, rootMat);
          M4.rotateY(mPart, mPart, -t * 0.35);
          M4.rotateX(mPart, mPart, 0.35);
          drawPart(meshes.filmHelix, mPart, DARK_METAL, ZERO, 0.5, 0.3, 1.0, 4);
        }
      }
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);

    return {
      resetView: function () {
        orbit.yaw = -0.48;
        orbit.pitch = 0.18;
        orbit.velYaw = 0.08;
      }
    };
  }

  /* =========================================================
     6. COMPACT SECONDARY 3D MODELS (#about3dCanvas & #skills3dCanvas)
     ========================================================= */
  function initMini3DStage(canvasId, kind) {
    var canvas = document.getElementById(canvasId);
    if (!canvas) return;
    var gl = createGL(canvas, true);
    if (!gl) return;
    var prog = createProgram(gl, MODEL_VS, MODEL_FS);
    if (!prog) return;

    var loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNorm: gl.getAttribLocation(prog, "aNorm"),
      aUv: gl.getAttribLocation(prog, "aUv"),
      uProj: gl.getUniformLocation(prog, "uProj"),
      uView: gl.getUniformLocation(prog, "uView"),
      uModel: gl.getUniformLocation(prog, "uModel"),
      uNormMat: gl.getUniformLocation(prog, "uNormMat"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"),
      uBaseCol: gl.getUniformLocation(prog, "uBaseCol"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive"),
      uMat: gl.getUniformLocation(prog, "uMat"),
      uBrand: gl.getUniformLocation(prog, "uBrand"),
      uLight: gl.getUniformLocation(prog, "uLight"),
      uAccent: gl.getUniformLocation(prog, "uAccent"),
      uTime: gl.getUniformLocation(prog, "uTime"),
      uFlash: gl.getUniformLocation(prog, "uFlash")
    };

    var mCore = uploadMesh(gl, kind === "skills" ? buildOctahedron(0.88, 1.38) : buildSphere(0.76, 22, 28));
    var mGem = uploadMesh(gl, buildOctahedron(0.28, 1.3));
    var mRing1 = uploadMesh(gl, buildTorus(1.38, 0.028, 10, 44));
    var mRing2 = uploadMesh(gl, buildTorus(1.12, 0.022, 10, 40));

    var proj = M4.create(), view = M4.create(), mPart = M4.create(), nMat = new Float32Array(9);
    var camPos = [0, 0, 4.1];
    M4.lookAt(view, camPos, [0, 0, 0], [0, 1, 0]);

    var visible = false;
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { visible = entry.isIntersecting; });
      }, { threshold: 0.05 });
      io.observe(canvas);
    } else {
      visible = true;
    }

    var w = 1, h = 1;
    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, Math.floor(rect.width * dpr));
      h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
    window.addEventListener("resize", resize);
    resize();

    function draw(mesh, mat, baseCol, emis, metallic, rough, matType) {
      M4.normalMat3(nMat, mat);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(loc.aNorm);
      gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(loc.aUv);
      gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 32, 24);
      gl.uniformMatrix4fv(loc.uModel, false, mat);
      gl.uniformMatrix3fv(loc.uNormMat, false, nMat);
      gl.uniform3fv(loc.uBaseCol, baseCol);
      gl.uniform3fv(loc.uEmissive, emis);
      gl.uniform4f(loc.uMat, metallic, rough, 1.0, matType || 0);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    var start = performance.now();
    function render(now) {
      var t = reduceMotion ? 1.0 : (now - start) * 0.001;
      if (!document.hidden && visible && state.enabled) {
        resize();
        state.skillPulse *= 0.93;
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        M4.perspective(proj, 38 * Math.PI / 180, w / Math.max(1, h), 0.1, 25.0);

        gl.useProgram(prog);
        gl.uniformMatrix4fv(loc.uProj, false, proj);
        gl.uniformMatrix4fv(loc.uView, false, view);
        gl.uniform3fv(loc.uCamPos, camPos);
        gl.uniform3fv(loc.uBrand, state.brand);
        gl.uniform3fv(loc.uLight, state.light);
        gl.uniform3fv(loc.uAccent, state.accentCol);
        gl.uniform1f(loc.uTime, t);
        gl.uniform1f(loc.uFlash, state.skillPulse * 0.5);

        var speedBoost = 1 + state.skillPulse * 1.4;
        var lightGlow = [state.light[0] * 0.65, state.light[1] * 0.65, state.light[2] * 0.65];
        var brandGlow = [state.brand[0] * 0.55, state.brand[1] * 0.55, state.brand[2] * 0.55];

        M4.identity(mPart);
        M4.rotateY(mPart, mPart, t * 0.7 * speedBoost + (state.smoothMouseX - 0.5) * 0.8);
        M4.rotateX(mPart, mPart, 0.35 + (state.smoothMouseY - 0.5) * 0.5);
        if (kind === "skills") {
          var s = 1 + state.skillPulse * 0.14;
          M4.scale(mPart, mPart, s, s, s);
          draw(mCore, mPart, state.brand, brandGlow, 0.92, 0.10, 1);
        } else {
          draw(mCore, mPart, [0.10, 0.14, 0.23], [0, 0, 0], 0.75, 0.36, 5);
        }

        M4.identity(mPart);
        M4.rotateX(mPart, mPart, 1.05 + Math.sin(t * 0.8) * 0.25);
        M4.rotateY(mPart, mPart, t * 0.65);
        draw(mRing1, mPart, state.light, lightGlow, 0.9, 0.15, 0);

        M4.identity(mPart);
        M4.rotateY(mPart, mPart, -0.75 - t * 0.82);
        M4.rotateZ(mPart, mPart, 0.55);
        draw(mRing2, mPart, state.accentCol, [state.accentCol[0] * 0.5, state.accentCol[1] * 0.5, state.accentCol[2] * 0.5], 0.9, 0.15, 0);

        for (var k = 0; k < 3; k += 1) {
          var a = t * 1.15 + (k * Math.PI * 2) / 3;
          M4.identity(mPart);
          M4.translate(mPart, mPart, Math.cos(a) * 1.38, Math.sin(a * 1.5) * 0.42, Math.sin(a) * 1.38);
          M4.rotateY(mPart, mPart, t * 2.0);
          var c = k === 0 ? state.light : (k === 1 ? state.brand : state.accentCol);
          draw(mGem, mPart, c, [c[0] * 0.45, c[1] * 0.45, c[2] * 0.45], 0.9, 0.12, 0);
        }
      }
      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  }

  /* =========================================================
     7. GLOBAL INTERACTION WIRING & PUBLIC API
     ========================================================= */
  window.addEventListener("pointermove", function (e) {
    state.mouseX = e.clientX / Math.max(1, window.innerWidth);
    state.mouseY = e.clientY / Math.max(1, window.innerHeight);
  }, { passive: true });

  window.addEventListener("pointerdown", function (e) {
    if (!state.enabled || reduceMotion) return;
    var rx = e.clientX / Math.max(1, window.innerWidth);
    var ry = 1.0 - (e.clientY / Math.max(1, window.innerHeight));
    state.ripples[state.rippleIdx] = [rx, ry, state.lastShaderTime || 0];
    state.rippleIdx = (state.rippleIdx + 1) % 3;
  }, { passive: true });

  window.addEventListener("scroll", function () {
    var y = window.scrollY || window.pageYOffset || 0;
    var dy = Math.abs(y - state.lastScrollY);
    state.lastScrollY = y;
    state.scrollVel = Math.min(2.2, state.scrollVel + dy * 0.012);
  }, { passive: true });

  document.addEventListener("themechange", syncThemeColors);
  document.addEventListener("accentchange", syncThemeColors);

  syncThemeColors();
  initBackgroundVFX();
  var heroCtrl = initHero3DStage();
  initMini3DStage("about3dCanvas", "about");
  initMini3DStage("skills3dCanvas", "skills");

  // Wire 3D Hero Stage UI Controls
  var modeBtns = Array.prototype.slice.call(document.querySelectorAll("[data-3d-mode]"));
  var explodeBtn = document.getElementById("explode3dBtn");
  var resetBtn = document.getElementById("reset3dBtn");

  modeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var mode = btn.getAttribute("data-3d-mode");
      if (!mode) return;
      state.heroMode = mode;
      state.clapperFlash = 0.6;
      modeBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  });

  if (explodeBtn) {
    explodeBtn.addEventListener("click", function () {
      state.exploded = !state.exploded;
      explodeBtn.classList.toggle("is-active", state.exploded);
      explodeBtn.setAttribute("aria-pressed", state.exploded ? "true" : "false");
    });
  }

  if (resetBtn && heroCtrl) {
    resetBtn.addEventListener("click", function () {
      state.exploded = false;
      if (explodeBtn) {
        explodeBtn.classList.remove("is-active");
        explodeBtn.setAttribute("aria-pressed", "false");
      }
      heroCtrl.resetView();
    });
  }

  // Hovering skill cards pulses the Skills 3D Crystal Cluster!
  Array.prototype.slice.call(document.querySelectorAll(".skill")).forEach(function (card) {
    card.addEventListener("pointerenter", function () {
      state.skillPulse = 1.0;
    });
  });

  window.KavaraVFX = {
    setEnabled: function (on) {
      state.enabled = Boolean(on);
      root.classList.toggle("vfx-paused", !state.enabled);
    },
    isEnabled: function () { return state.enabled; },
    pulseSkills: function () { state.skillPulse = 1.0; }
  };
})();
