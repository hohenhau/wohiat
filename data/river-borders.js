// Named arcs point into riverData. A minus sign traverses an arc backwards.
// Other coordinates describe land sections or junctions, in longitude/latitude.
const riverBorderData = {
  reaches: {
    upper: ['Rhine', [7.59, 47.61], [8.18, 48.94]],
    high: ['Rhine', [8.32, 47.59], [7.68, 47.54]],
    alpineSouth: ['Rhine', [9.48, 47.07], [9.49, 47.21]],
    alpineNorth: ['Rhine', [9.49, 47.21], [9.65, 47.45]],
    occupation: ['Rhine', [8.26, 48.99], [8.34, 49.96]],
    ironGates: ['Danube', [21.36, 44.83], [22.69, 44.23]],
    timok: ['Danube', [22.69, 44.23], [23.32, 43.89]],
    silistra: ['Danube', [23.32, 43.89], [27.23, 44.12]],
    bigBend: ['Rio Grande', [-106.49, 31.76], [-101.04, 29.46]],
    laredo: ['Rio Grande', [-101.04, 29.46], [-99.46, 27.06]],
    falcon: ['Rio Grande', [-99.46, 27.06], [-99.17, 26.57]],
    gulf: ['Rio Grande', [-99.17, 26.56], [-97.14, 25.97]],
  },
  arcs: {
    // Generalised land detours near Schaffhausen and Basel.
    north: [
      [9.58, 47.54],
      [9.04, 47.68],
      [8.8, 47.7],
      [8.68, 47.78],
      [8.56, 47.81],
      [8.4, 47.67],
      [8.48, 47.66],
      [8.45, 47.59],
      'high',
      [7.68, 47.59],
      [7.63, 47.57],
      [7.59, 47.59],
    ],
    west: [
      [7.52, 47.51],
      [7.38, 47.43],
      [7.2, 47.45],
      [7.05, 47.5],
      [6.88, 47.35],
      [7, 47.3],
      [6.44, 46.94],
      [6.12, 46.57],
      [6.1, 46.32],
      [5.97, 46.21],
      [6.13, 46.14],
      [6.31, 46.25],
      [6.2, 46.35],
      [6.59, 46.45],
      [6.82, 46.4],
      [6.79, 46.15],
    ],
    south: [
      [7.04, 45.93],
      [7.79, 45.93],
      [8.37, 46.47],
      [8.38, 46.28],
      [8.89, 45.87],
      [9.21, 46.5],
      [9.99, 46.25],
      [10.02, 46.62],
      [10.37, 46.57],
      [10.47, 46.87],
    ],
    east: [
      [10.05, 46.87],
      [9.6, 47.06],
    ],
    liechtenstein: [
      [9.63, 47.1],
      [9.56, 47.25],
    ],
    alsace: [
      [6.37, 49.47],
      [6.78, 49.18],
      [7.32, 49.19],
      [7.47, 49.1],
    ],
    belgium: [
      [6.3, 50.29],
      [6.15, 50.66],
      [5.7, 50.73],
    ],
    zone: ['-occupation', [8.44, 48.99], [8.67, 48.61], [9.54, 48.23]],
    alpine: ['alpineSouth', 'alpineNorth'],
    danube: ['timok', 'silistra'],
    rio: ['bigBend', 'laredo', 'falcon', 'gulf'],
  },
  // Dated reference maps, not dates of treaties. Keep the indicated span
  // of the existing exterior and complete the ring using the listed arcs.
  groups: [
    {
      from: 1945,
      edits: [
        { name: 'Switzerland', path: ['-alpine', '-east', '-south', '-west', [7.59, 47.61], '-north'] },
        {
          name: 'Luxembourg',
          path: [
            [5.82, 49.51],
            [5.74, 49.9],
            [6.01, 50.15],
            [6.53, 49.8],
            [6.41, 49.55],
            [6.37, 49.47],
          ],
        },
        {
          name: 'Saar Protectorate',
          path: [
            [6.41, 49.55],
            [7.05, 49.6],
            [7.32, 49.19],
            [6.78, 49.18],
            [6.37, 49.47],
          ],
        },
        { name: 'Liechtenstein', path: ['alpineSouth', '-liechtenstein'] },
        {
          name: 'Belgium',
          keep: [
            [5.74, 49.9],
            [5.7, 50.73],
          ],
          path: [
            [6.15, 50.66],
            [6.3, 50.29],
            [6.01, 50.15],
          ],
        },
        {
          name: 'France',
          keep: [
            [6.67, 45.8],
            [5.48, 49.48],
          ],
          path: [[5.82, 49.51], 'alsace', '-upper', 'west', [7.04, 45.93]],
        },
        {
          name: 'Italy',
          keep: [
            [10.95, 46.79],
            [6.67, 45.8],
          ],
          path: ['south'],
        },
        {
          name: 'Austria',
          through: 1993,
          keep: [
            [10.1, 47.3],
            [10.95, 46.79],
          ],
          path: [[10.47, 46.87], 'east', 'alpine', [9.58, 47.54], [9.73, 47.61]],
        },
        {
          name: 'Austria',
          from: 1994,
          keep: [
            [10.1, 47.3],
            [10.95, 46.79],
          ],
          path: [[10.47, 46.87], 'east', 'liechtenstein', 'alpineNorth', [9.58, 47.54], [9.73, 47.61]],
        },
        {
          name: ['Germany', 'West Germany'],
          keep: [
            [6.22, 51.39],
            [10.1, 47.3],
          ],
          path: [
            [9.73, 47.61],
            'north',
            'upper',
            '-alsace',
            [6.41, 49.55],
            [6.53, 49.8],
            [6.01, 50.15],
            'belgium',
          ],
        },
        {
          name: 'Germany (UK)',
          keep: [
            [6.22, 51.39],
            [8.35, 50.33],
          ],
          path: [[8.01, 50.59], [6.01, 50.15], 'belgium'],
        },
        {
          name: 'Germany (France)',
          path: [
            [6.41, 49.55],
            [6.53, 49.8],
            [6.01, 50.15],
            [8.01, 50.59],
            [8.35, 50.33],
            'zone',
            [9.73, 47.61],
            'north',
            'upper',
            [7.47, 49.1],
            [7.32, 49.19],
            [7.05, 49.6],
          ],
        },
        {
          name: 'Germany (USA)',
          keep: [
            [8.35, 50.33],
            [10.1, 47.3],
          ],
          path: [[9.73, 47.61], '-zone'],
        },
      ],
    },
    {
      from: 1945,
      paired: true,
      edits: [
        {
          name: 'Bulgaria',
          keep: [
            [28.51, 43.74],
            [22.29, 43.8],
          ],
          path: ['danube'],
        },
        {
          name: 'Romania',
          keep: [
            [21.55, 44.96],
            [28.51, 43.74],
          ],
          path: ['-danube', '-ironGates'],
        },
        {
          name: ['Serbia', 'Yugoslavia'],
          keep: [
            [22.29, 43.8],
            [21.55, 44.96],
          ],
          path: ['ironGates'],
        },
      ],
    },
    {
      from: 1994,
      paired: true,
      edits: [
        {
          name: 'Mexico',
          keep: [
            [-97.74, 24.73],
            [-108.23, 31.72],
          ],
          path: ['rio'],
        },
        {
          name: 'United States',
          keep: [
            [-108.23, 31.72],
            [-97.64, 26.85],
          ],
          path: ['-rio'],
        },
      ],
    },
  ],
}
