// tools/make_anim.py tarafından üretildi. Koordinatlar küçültülmüş kare piksellerindedir.

export interface StageArt {
  /** Ortak kare boyutu (bütün kareler aynı tuvalden kırpılır). */
  size: [number, number];
  /** Cadının ayak hizası ve kedinin oturduğu zemin (y). */
  feet: number;
  catGround: number;
  /** İlk karede cadının ve oturan kedinin kutusu [x0, y0, x1, y1]. */
  witch: [number, number, number, number];
  cat: [number, number, number, number];
  /** Kedi cadının hangi yanında (1 sağ, -1 sol). */
  catSide: 1 | -1;
  /** Kedinin sürüneceği etek kenarı (x). */
  skirt: number;
  /** Her karede asanın başı. */
  tips: [number, number][];
}

export interface CatAnim {
  /** Yürüme ve sürünme karelerinin ortak boyutu (yüz sağa bakar). */
  size: [number, number];
  /** Pençelerin bastığı çizgi, kedinin kuyruk dahil boyu ve sürünürken burnunun ucu. */
  ground: number;
  height: number;
  nose: number;
}

export interface AnimArt {
  stages: StageArt[];
  cat: CatAnim;
}

export const ANIM_ART: Record<string, AnimArt> = {
  "moon": {
    "stages": [
      {
        "size": [
          430,
          554
        ],
        "feet": 552,
        "catGround": 542,
        "witch": [
          3,
          34,
          355,
          551
        ],
        "cat": [
          345,
          393,
          427,
          542
        ],
        "catSide": 1,
        "skirt": 278,
        "tips": [
          [
            59,
            92
          ],
          [
            109,
            55
          ],
          [
            110,
            141
          ],
          [
            86,
            242
          ],
          [
            86,
            242
          ],
          [
            86,
            242
          ],
          [
            86,
            242
          ],
          [
            86,
            242
          ]
        ]
      },
      {
        "size": [
          519,
          589
        ],
        "feet": 588,
        "catGround": 582,
        "witch": [
          4,
          3,
          458,
          586
        ],
        "cat": [
          255,
          152,
          263,
          162
        ],
        "catSide": 1,
        "skirt": 312,
        "tips": [
          [
            391,
            61
          ],
          [
            387,
            65
          ],
          [
            423,
            107
          ],
          [
            449,
            189
          ],
          [
            449,
            189
          ],
          [
            449,
            189
          ],
          [
            449,
            189
          ],
          [
            449,
            189
          ]
        ]
      },
      {
        "size": [
          520,
          592
        ],
        "feet": 589,
        "catGround": 584,
        "witch": [
          3,
          3,
          480,
          589
        ],
        "cat": [
          11,
          414,
          105,
          584
        ],
        "catSide": -1,
        "skirt": 97,
        "tips": [
          [
            409,
            63
          ],
          [
            394,
            73
          ],
          [
            434,
            86
          ],
          [
            447,
            180
          ],
          [
            447,
            180
          ],
          [
            447,
            180
          ],
          [
            447,
            180
          ],
          [
            447,
            180
          ]
        ]
      },
      {
        "size": [
          519,
          587
        ],
        "feet": 585,
        "catGround": 579,
        "witch": [
          19,
          3,
          480,
          585
        ],
        "cat": [
          267,
          149,
          277,
          155
        ],
        "catSide": 1,
        "skirt": 265,
        "tips": [
          [
            409,
            61
          ],
          [
            356,
            73
          ],
          [
            425,
            91
          ],
          [
            447,
            167
          ],
          [
            447,
            167
          ],
          [
            447,
            167
          ],
          [
            447,
            167
          ],
          [
            447,
            167
          ]
        ]
      }
    ],
    "cat": {
      "size": [
        311,
        287
      ],
      "ground": 286,
      "height": 240,
      "nose": 284
    }
  },
  "forest": {
    "stages": [
      {
        "size": [
          461,
          601
        ],
        "feet": 598,
        "catGround": 591,
        "witch": [
          44,
          3,
          443,
          598
        ],
        "cat": [
          364,
          431,
          458,
          591
        ],
        "catSide": 1,
        "skirt": 326,
        "tips": [
          [
            87,
            76
          ],
          [
            106,
            88
          ],
          [
            82,
            130
          ],
          [
            46,
            212
          ],
          [
            46,
            212
          ],
          [
            46,
            212
          ],
          [
            46,
            212
          ],
          [
            46,
            212
          ]
        ]
      },
      {
        "size": [
          480,
          585
        ],
        "feet": 583,
        "catGround": 579,
        "witch": [
          3,
          11,
          435,
          581
        ],
        "cat": [
          385,
          422,
          478,
          579
        ],
        "catSide": 1,
        "skirt": 323,
        "tips": [
          [
            49,
            76
          ],
          [
            82,
            77
          ],
          [
            82,
            98
          ],
          [
            59,
            197
          ],
          [
            59,
            197
          ],
          [
            59,
            197
          ],
          [
            59,
            197
          ],
          [
            59,
            197
          ]
        ]
      },
      {
        "size": [
          484,
          591
        ],
        "feet": 588,
        "catGround": 582,
        "witch": [
          30,
          24,
          480,
          587
        ],
        "cat": [
          301,
          123,
          304,
          128
        ],
        "catSide": 1,
        "skirt": 436,
        "tips": [
          [
            81,
            88
          ],
          [
            92,
            75
          ],
          [
            92,
            111
          ],
          [
            44,
            230
          ],
          [
            44,
            230
          ],
          [
            44,
            230
          ],
          [
            44,
            230
          ],
          [
            44,
            230
          ]
        ]
      },
      {
        "size": [
          476,
          589
        ],
        "feet": 587,
        "catGround": 581,
        "witch": [
          20,
          5,
          473,
          585
        ],
        "cat": [
          327,
          418,
          423,
          581
        ],
        "catSide": 1,
        "skirt": 291,
        "tips": [
          [
            72,
            70
          ],
          [
            69,
            77
          ],
          [
            84,
            86
          ],
          [
            47,
            172
          ],
          [
            47,
            172
          ],
          [
            47,
            172
          ],
          [
            47,
            172
          ],
          [
            47,
            172
          ]
        ]
      }
    ],
    "cat": {
      "size": [
        325,
        288
      ],
      "ground": 286,
      "height": 239,
      "nose": 290
    }
  },
  "sun": {
    "stages": [
      {
        "size": [
          475,
          587
        ],
        "feet": 585,
        "catGround": 570,
        "witch": [
          46,
          4,
          426,
          583
        ],
        "cat": [
          385,
          421,
          473,
          570
        ],
        "catSide": 1,
        "skirt": 312,
        "tips": [
          [
            102,
            63
          ],
          [
            123,
            67
          ],
          [
            97,
            117
          ],
          [
            61,
            197
          ],
          [
            61,
            197
          ],
          [
            61,
            197
          ],
          [
            61,
            197
          ],
          [
            61,
            197
          ]
        ]
      },
      {
        "size": [
          492,
          579
        ],
        "feet": 578,
        "catGround": 569,
        "witch": [
          57,
          3,
          476,
          576
        ],
        "cat": [
          395,
          407,
          490,
          569
        ],
        "catSide": 1,
        "skirt": 380,
        "tips": [
          [
            116,
            66
          ],
          [
            155,
            64
          ],
          [
            98,
            104
          ],
          [
            63,
            185
          ],
          [
            63,
            185
          ],
          [
            63,
            185
          ],
          [
            63,
            185
          ],
          [
            63,
            185
          ]
        ]
      },
      {
        "size": [
          472,
          583
        ],
        "feet": 581,
        "catGround": 572,
        "witch": [
          22,
          5,
          469,
          579
        ],
        "cat": [
          186,
          94,
          207,
          106
        ],
        "catSide": -1,
        "skirt": 118,
        "tips": [
          [
            77,
            68
          ],
          [
            121,
            67
          ],
          [
            121,
            86
          ],
          [
            81,
            184
          ],
          [
            81,
            184
          ],
          [
            81,
            184
          ],
          [
            81,
            184
          ],
          [
            81,
            184
          ]
        ]
      },
      {
        "size": [
          469,
          586
        ],
        "feet": 584,
        "catGround": 573,
        "witch": [
          20,
          8,
          466,
          581
        ],
        "cat": [
          363,
          415,
          455,
          573
        ],
        "catSide": 1,
        "skirt": 333,
        "tips": [
          [
            79,
            71
          ],
          [
            120,
            67
          ],
          [
            100,
            86
          ],
          [
            65,
            170
          ],
          [
            65,
            170
          ],
          [
            65,
            170
          ],
          [
            65,
            170
          ],
          [
            65,
            170
          ]
        ]
      }
    ],
    "cat": {
      "size": [
        325,
        287
      ],
      "ground": 286,
      "height": 239,
      "nose": 295
    }
  }
};
