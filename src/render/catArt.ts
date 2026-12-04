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
  /** Sürünme karelerinin boyutu (sağa bakar). */
  rub: [number, number];
  /** Her aşama için okşama kareleri. */
  pet: PetArt[];
}

export const CAT_ART: Record<string, CatArt> = {
  "moon": {
    "walk": [
      278,
      248
    ],
    "rub": [
      261,
      276
    ],
    "pet": [
      {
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
      },
      {
        "size": [
          464,
          319
        ],
        "cat": [
          362,
          144,
          463,
          314
        ],
        "tips": [
          [
            94,
            25
          ],
          [
            96,
            24
          ],
          [
            81,
            24
          ]
        ]
      },
      {
        "size": [
          450,
          320
        ],
        "cat": [
          353,
          139,
          449,
          315
        ],
        "tips": [
          [
            122,
            22
          ],
          [
            117,
            22
          ],
          [
            88,
            22
          ]
        ]
      },
      {
        "size": [
          463,
          321
        ],
        "cat": [
          351,
          140,
          462,
          320
        ],
        "tips": [
          [
            110,
            22
          ],
          [
            93,
            22
          ],
          [
            84,
            22
          ]
        ]
      }
    ]
  },
  "forest": {
    "walk": [
      267,
      239
    ],
    "rub": [
      234,
      266
    ],
    "pet": [
      {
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
      },
      {
        "size": [
          458,
          316
        ],
        "cat": [
          340,
          132,
          457,
          308
        ],
        "tips": [
          [
            86,
            22
          ],
          [
            85,
            22
          ],
          [
            68,
            22
          ]
        ]
      },
      {
        "size": [
          449,
          320
        ],
        "cat": [
          349,
          146,
          447,
          316
        ],
        "tips": [
          [
            115,
            27
          ],
          [
            110,
            22
          ],
          [
            92,
            22
          ]
        ]
      },
      {
        "size": [
          464,
          326
        ],
        "cat": [
          350,
          145,
          463,
          324
        ],
        "tips": [
          [
            117,
            28
          ],
          [
            107,
            30
          ],
          [
            86,
            30
          ]
        ]
      }
    ]
  },
  "sun": {
    "walk": [
      271,
      245
    ],
    "rub": [
      244,
      271
    ],
    "pet": [
      {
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
      },
      {
        "size": [
          463,
          325
        ],
        "cat": [
          341,
          118,
          462,
          315
        ],
        "tips": [
          [
            85,
            22
          ],
          [
            88,
            22
          ],
          [
            83,
            22
          ]
        ]
      },
      {
        "size": [
          453,
          327
        ],
        "cat": [
          351,
          141,
          444,
          322
        ],
        "tips": [
          [
            113,
            22
          ],
          [
            104,
            22
          ],
          [
            87,
            22
          ]
        ]
      },
      {
        "size": [
          462,
          325
        ],
        "cat": [
          354,
          149,
          459,
          333
        ],
        "tips": [
          [
            123,
            22
          ],
          [
            111,
            22
          ],
          [
            101,
            22
          ]
        ]
      }
    ]
  }
};
