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
          346,
          524
        ],
        "feet": 521,
        "catGround": 511,
        "witch": [
          18,
          3,
          272,
          521
        ],
        "cat": [
          261,
          362,
          344,
          511
        ],
        "catSide": 1,
        "skirt": 195,
        "tips": [
          [
            192,
            159
          ],
          [
            192,
            158
          ],
          [
            192,
            158
          ],
          [
            191,
            159
          ],
          [
            191,
            159
          ],
          [
            191,
            159
          ],
          [
            191,
            159
          ],
          [
            191,
            159
          ]
        ]
      },
      {
        "size": [
          408,
          558
        ],
        "feet": 555,
        "catGround": 549,
        "witch": [
          4,
          3,
          312,
          555
        ],
        "cat": [
          266,
          152,
          273,
          161
        ],
        "catSide": 1,
        "skirt": 312,
        "tips": [
          [
            224,
            126
          ],
          [
            224,
            125
          ],
          [
            224,
            125
          ],
          [
            224,
            126
          ],
          [
            224,
            126
          ],
          [
            224,
            126
          ],
          [
            224,
            126
          ],
          [
            224,
            126
          ]
        ]
      },
      {
        "size": [
          459,
          568
        ],
        "feet": 565,
        "catGround": 560,
        "witch": [
          3,
          4,
          380,
          565
        ],
        "cat": [
          11,
          389,
          105,
          560
        ],
        "catSide": -1,
        "skirt": 97,
        "tips": [
          [
            227,
            117
          ],
          [
            227,
            117
          ],
          [
            227,
            117
          ],
          [
            227,
            117
          ],
          [
            227,
            117
          ],
          [
            227,
            117
          ],
          [
            227,
            117
          ],
          [
            227,
            117
          ]
        ]
      },
      {
        "size": [
          405,
          562
        ],
        "feet": 560,
        "catGround": 554,
        "witch": [
          19,
          3,
          314,
          560
        ],
        "cat": [
          285,
          159,
          292,
          164
        ],
        "catSide": 1,
        "skirt": 283,
        "tips": [
          [
            221,
            112
          ],
          [
            222,
            112
          ],
          [
            222,
            112
          ],
          [
            220,
            113
          ],
          [
            220,
            113
          ],
          [
            220,
            113
          ],
          [
            220,
            113
          ],
          [
            220,
            113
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
          434,
          566
        ],
        "feet": 563,
        "catGround": 556,
        "witch": [
          113,
          4,
          401,
          563
        ],
        "cat": [
          337,
          396,
          432,
          556
        ],
        "catSide": 1,
        "skirt": 300,
        "tips": [
          [
            277,
            122
          ],
          [
            277,
            121
          ],
          [
            276,
            116
          ],
          [
            277,
            119
          ],
          [
            277,
            119
          ],
          [
            277,
            119
          ],
          [
            277,
            119
          ],
          [
            277,
            119
          ]
        ]
      },
      {
        "size": [
          460,
          558
        ],
        "feet": 555,
        "catGround": 551,
        "witch": [
          95,
          3,
          376,
          554
        ],
        "cat": [
          365,
          395,
          457,
          551
        ],
        "catSide": 1,
        "skirt": 303,
        "tips": [
          [
            292,
            119
          ],
          [
            292,
            119
          ],
          [
            292,
            119
          ],
          [
            290,
            118
          ],
          [
            290,
            118
          ],
          [
            290,
            118
          ],
          [
            290,
            118
          ],
          [
            290,
            118
          ]
        ]
      },
      {
        "size": [
          418,
          566
        ],
        "feet": 563,
        "catGround": 557,
        "witch": [
          98,
          3,
          415,
          562
        ],
        "cat": [
          153,
          209,
          164,
          214
        ],
        "catSide": -1,
        "skirt": 100,
        "tips": [
          [
            291,
            115
          ],
          [
            292,
            116
          ],
          [
            292,
            115
          ],
          [
            293,
            117
          ],
          [
            293,
            117
          ],
          [
            293,
            117
          ],
          [
            293,
            117
          ],
          [
            293,
            117
          ]
        ]
      },
      {
        "size": [
          421,
          566
        ],
        "feet": 563,
        "catGround": 557,
        "witch": [
          136,
          3,
          415,
          562
        ],
        "cat": [
          322,
          393,
          418,
          557
        ],
        "catSide": 1,
        "skirt": 286,
        "tips": [
          [
            294,
            111
          ],
          [
            293,
            114
          ],
          [
            296,
            115
          ],
          [
            292,
            150
          ],
          [
            292,
            150
          ],
          [
            292,
            150
          ],
          [
            292,
            150
          ],
          [
            292,
            150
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
          451,
          530
        ],
        "feet": 527,
        "catGround": 512,
        "witch": [
          109,
          3,
          370,
          527
        ],
        "cat": [
          361,
          363,
          448,
          512
        ],
        "catSide": 1,
        "skirt": 288,
        "tips": [
          [
            310,
            81
          ],
          [
            306,
            79
          ],
          [
            306,
            79
          ],
          [
            305,
            80
          ],
          [
            305,
            80
          ],
          [
            305,
            80
          ],
          [
            305,
            80
          ],
          [
            305,
            80
          ]
        ]
      },
      {
        "size": [
          401,
          544
        ],
        "feet": 542,
        "catGround": 533,
        "witch": [
          85,
          3,
          384,
          541
        ],
        "cat": [
          304,
          372,
          398,
          533
        ],
        "catSide": 1,
        "skirt": 288,
        "tips": [
          [
            241,
            85
          ],
          [
            240,
            83
          ],
          [
            241,
            83
          ],
          [
            238,
            84
          ],
          [
            238,
            84
          ],
          [
            238,
            84
          ],
          [
            238,
            84
          ],
          [
            238,
            84
          ]
        ]
      },
      {
        "size": [
          450,
          553
        ],
        "feet": 550,
        "catGround": 541,
        "witch": [
          118,
          3,
          446,
          550
        ],
        "cat": [
          186,
          63,
          207,
          75
        ],
        "catSide": -1,
        "skirt": 118,
        "tips": [
          [
            363,
            82
          ],
          [
            366,
            81
          ],
          [
            362,
            81
          ],
          [
            363,
            81
          ],
          [
            363,
            81
          ],
          [
            363,
            81
          ],
          [
            363,
            81
          ],
          [
            363,
            81
          ]
        ]
      },
      {
        "size": [
          446,
          567
        ],
        "feet": 564,
        "catGround": 553,
        "witch": [
          112,
          4,
          431,
          564
        ],
        "cat": [
          347,
          395,
          440,
          553
        ],
        "catSide": 1,
        "skirt": 317,
        "tips": [
          [
            323,
            98
          ],
          [
            322,
            98
          ],
          [
            318,
            96
          ],
          [
            321,
            97
          ],
          [
            321,
            97
          ],
          [
            321,
            97
          ],
          [
            321,
            97
          ],
          [
            321,
            97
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
