// tools/make_pets.py tarafından üretildi.

export interface PetArt {
  /** Kare boyutu. */
  size: [number, number];
  /** İlk karede oturan kedinin kutusu [x0, y0, x1, y1]. */
  cat: [number, number, number, number];
  /** Her karede asanın ucu. */
  tips: [number, number][];
}

export interface CatArt {
  /** Yürüme karelerinin boyutu (sağa bakar). */
  walk: [number, number];
  /** Sürünme kareleri (sağa bakar). */
  rub: [number, number][];
  pet: PetArt;
}

export const CAT_ART: Record<string, CatArt> = {
  "moon": {
    "walk": [
      321,
      254
    ],
    "rub": [
      [
        237,
        268
      ]
    ],
    "pet": {
      "size": [
        471,
        327
      ],
      "cat": [
        351,
        153,
        466,
        326
      ],
      "tips": [
        [
          357,
          30
        ],
        [
          347,
          28
        ],
        [
          325,
          30
        ]
      ]
    }
  },
  "forest": {
    "walk": [
      326,
      247
    ],
    "rub": [
      [
        230,
        258
      ],
      [
        272,
        295
      ]
    ],
    "pet": {
      "size": [
        486,
        330
      ],
      "cat": [
        360,
        145,
        485,
        327
      ],
      "tips": [
        [
          343,
          35
        ],
        [
          322,
          75
        ],
        [
          312,
          45
        ]
      ]
    }
  },
  "sun": {
    "walk": [
      337,
      259
    ],
    "rub": [
      [
        246,
        277
      ],
      [
        280,
        292
      ]
    ],
    "pet": {
      "size": [
        485,
        334
      ],
      "cat": [
        363,
        145,
        484,
        331
      ],
      "tips": [
        [
          331,
          32
        ],
        [
          330,
          35
        ],
        [
          300,
          35
        ]
      ]
    }
  }
};
