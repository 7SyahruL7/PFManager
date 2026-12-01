function hexToRgbaArray(hex: string, fallback: [number, number, number]): [number, number, number, number] {
  const clean = (hex || '').trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3)), 1];
  }
  return [fallback[0], fallback[1], fallback[2], 1];
}

export function createFinanceFeatureLottie(
  primaryHex = '#17315C',
  accentHex = '#FFD60A',
  incomeHex = '#1A5FB4'
) {
  const cPrimary = hexToRgbaArray(primaryHex, [0.09, 0.19, 0.36]);
  const cAccent = hexToRgbaArray(accentHex, [1, 0.84, 0.04]);
  const cIncome = hexToRgbaArray(incomeHex, [0.1, 0.37, 0.71]);
  const cSoftBg: [number, number, number, number] = [cAccent[0], cAccent[1], cAccent[2], 1];

  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 180,
    w: 160,
    h: 160,
    nm: 'FinanceFeaturePulse',
    ddd: 0,
    assets: [],
    layers: [
      // 1. Soft breathing glow circle
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'GlowCircle',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [14], i: { x: [0.42], y: [1] }, o: { x: [0.58], y: [0] } },
              { t: 90, s: [28], i: { x: [0.42], y: [1] }, o: { x: [0.58], y: [0] } },
              { t: 180, s: [14] },
            ],
          },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [80, 80, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [92, 92, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
              { t: 90, s: [106, 106, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
              { t: 180, s: [92, 92, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'gr',
            it: [
              { ty: 'el', d: 1, s: { a: 0, k: [116, 116] }, p: { a: 0, k: [0, 0] }, nm: 'Ellipse' },
              { ty: 'fl', c: { a: 0, k: cSoftBg }, o: { a: 0, k: 100 }, r: 1, nm: 'Fill' },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
            nm: 'GlowGroup',
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
      // 2. Outer rotating dashed orbital ring
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'OuterOrbit',
        sr: 1,
        ks: {
          o: { a: 0, k: 85 },
          r: {
            a: 1,
            k: [
              { t: 0, s: [0], i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } },
              { t: 180, s: [360] },
            ],
          },
          p: { a: 0, k: [80, 80, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        shapes: [
          {
            ty: 'gr',
            it: [
              { ty: 'el', d: 1, s: { a: 0, k: [128, 128] }, p: { a: 0, k: [0, 0] }, nm: 'OrbitRing' },
              {
                ty: 'st',
                c: { a: 0, k: cPrimary },
                o: { a: 0, k: 42 },
                w: { a: 0, k: 3 },
                lc: 2,
                lj: 2,
                d: [
                  { n: 'd', nm: 'dash', v: { a: 0, k: 12 } },
                  { n: 'g', nm: 'gap', v: { a: 0, k: 10 } },
                ],
                nm: 'Stroke',
              },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
            nm: 'OrbitGroup',
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
      // 3. Inner counter-rotating accent arc ring
      {
        ddd: 0,
        ind: 3,
        ty: 4,
        nm: 'InnerRing',
        sr: 1,
        ks: {
          o: { a: 0, k: 95 },
          r: {
            a: 1,
            k: [
              { t: 0, s: [0], i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } },
              { t: 180, s: [-360] },
            ],
          },
          p: { a: 0, k: [80, 80, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        shapes: [
          {
            ty: 'gr',
            it: [
              { ty: 'el', d: 1, s: { a: 0, k: [96, 96] }, p: { a: 0, k: [0, 0] }, nm: 'InnerArc' },
              {
                ty: 'st',
                c: { a: 0, k: cAccent },
                o: { a: 0, k: 90 },
                w: { a: 0, k: 3.5 },
                lc: 2,
                lj: 2,
                d: [
                  { n: 'd', nm: 'dash', v: { a: 0, k: 42 } },
                  { n: 'g', nm: 'gap', v: { a: 0, k: 24 } },
                ],
                nm: 'Stroke',
              },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
            nm: 'InnerGroup',
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
      // 4. Center Emblem Badge + Animated 3-bar Growth Chart
      {
        ddd: 0,
        ind: 4,
        ty: 4,
        nm: 'CenterBadge',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: {
            a: 1,
            k: [
              { t: 0, s: [80, 81, 0], i: { x: 0.42, y: 1 }, o: { x: 0.58, y: 0 } },
              { t: 90, s: [80, 77, 0], i: { x: 0.42, y: 1 }, o: { x: 0.58, y: 0 } },
              { t: 180, s: [80, 81, 0] },
            ],
          },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        shapes: [
          {
            ty: 'gr',
            it: [
              { ty: 'rc', d: 1, s: { a: 0, k: [64, 64] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 18 }, nm: 'BadgeRect' },
              { ty: 'fl', c: { a: 0, k: cPrimary }, o: { a: 0, k: 100 }, r: 1, nm: 'Fill' },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
            nm: 'BadgeBg',
          },
          // Bar 1 (Left)
          {
            ty: 'gr',
            it: [
              { ty: 'rc', d: 1, s: { a: 0, k: [8, 18] }, p: { a: 0, k: [-14, 7] }, r: { a: 0, k: 3 }, nm: 'Bar1' },
              { ty: 'fl', c: { a: 0, k: cAccent }, o: { a: 0, k: 100 }, r: 1, nm: 'Fill' },
              {
                ty: 'tr',
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [-14, 16] },
                s: {
                  a: 1,
                  k: [
                    { t: 0, s: [100, 78, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
                    { t: 60, s: [100, 112, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
                    { t: 180, s: [100, 78, 100] },
                  ],
                },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: 'Bar1Grp',
          },
          // Bar 2 (Middle)
          {
            ty: 'gr',
            it: [
              { ty: 'rc', d: 1, s: { a: 0, k: [8, 26] }, p: { a: 0, k: [0, 3] }, r: { a: 0, k: 3 }, nm: 'Bar2' },
              { ty: 'fl', c: { a: 0, k: [1, 1, 1, 1] }, o: { a: 0, k: 95 }, r: 1, nm: 'Fill' },
              {
                ty: 'tr',
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 16] },
                s: {
                  a: 1,
                  k: [
                    { t: 0, s: [100, 105, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
                    { t: 90, s: [100, 75, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
                    { t: 180, s: [100, 105, 100] },
                  ],
                },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: 'Bar2Grp',
          },
          // Bar 3 (Right)
          {
            ty: 'gr',
            it: [
              { ty: 'rc', d: 1, s: { a: 0, k: [8, 32] }, p: { a: 0, k: [14, 0] }, r: { a: 0, k: 3 }, nm: 'Bar3' },
              { ty: 'fl', c: { a: 0, k: cIncome }, o: { a: 0, k: 100 }, r: 1, nm: 'Fill' },
              {
                ty: 'tr',
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [14, 16] },
                s: {
                  a: 1,
                  k: [
                    { t: 0, s: [100, 82, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
                    { t: 120, s: [100, 114, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
                    { t: 180, s: [100, 82, 100] },
                  ],
                },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
            nm: 'Bar3Grp',
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
      // 5. Floating Star Sparkle
      {
        ddd: 0,
        ind: 5,
        ty: 4,
        nm: 'Sparkle',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [35], i: { x: [0.42], y: [1] }, o: { x: [0.58], y: [0] } },
              { t: 90, s: [100], i: { x: [0.42], y: [1] }, o: { x: [0.58], y: [0] } },
              { t: 180, s: [35] },
            ],
          },
          r: {
            a: 1,
            k: [
              { t: 0, s: [0], i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } },
              { t: 180, s: [180] },
            ],
          },
          p: {
            a: 1,
            k: [
              { t: 0, s: [122, 38, 0], i: { x: 0.42, y: 1 }, o: { x: 0.58, y: 0 } },
              { t: 90, s: [126, 32, 0], i: { x: 0.42, y: 1 }, o: { x: 0.58, y: 0 } },
              { t: 180, s: [122, 38, 0] },
            ],
          },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [75, 75, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
              { t: 90, s: [110, 110, 100], i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } },
              { t: 180, s: [75, 75, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'gr',
            it: [
              {
                ty: 'sr',
                sy: 1,
                d: 1,
                pt: { a: 0, k: 4 },
                p: { a: 0, k: [0, 0] },
                r: { a: 0, k: 0 },
                ir: { a: 0, k: 4 },
                is: { a: 0, k: 0 },
                or: { a: 0, k: 11 },
                os: { a: 0, k: 0 },
                nm: 'Star',
              },
              { ty: 'fl', c: { a: 0, k: cAccent }, o: { a: 0, k: 100 }, r: 1, nm: 'Fill' },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
            nm: 'SparkleGrp',
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
    ],
  };
}
