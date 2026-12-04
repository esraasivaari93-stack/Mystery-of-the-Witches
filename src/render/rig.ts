// tools/make_layers.py tarafından üretildi; elle düzenlemeyin.
// Koordinatlar dekupe figürün (figureN.webp) pikselleridir.

export interface StageRig {
  size: [number, number];
  eyes: [[number, number], [number, number]];
  mouth: [number, number];
  /** Asayı tutan el. */
  hand: [number, number];
  /** Kedinin figürdeki kutusu (x0, y0, x1, y1). */
  cat: [number, number, number, number];
  /** Kedi resminde (kırpılmış) başın merkezi, kuyruğun ucu ve gövdenin ortası. */
  head: [number, number];
  tailTip: [number, number];
  bodyX: number;
  /** Asanın ucu. */
  tip: [number, number];
}

export const RIG: Record<string, StageRig> = {
  'forest_1': {'size': [440, 832], 'eyes': [[279.8, 141.4], [311.5, 136.4]], 'mouth': [304.5, 168.1], 'hand': [343.2, 224.6], 'cat': [269, 540, 404, 794], 'head': [83.9, 37.9], 'tailTip': [3.0, 236.0], 'bodyX': 64.4, 'tip': [387.2, 97.8]},
  'forest_2': {'size': [435, 865], 'eyes': [[252.3, 95.2], [278.4, 93.4]], 'mouth': [254.5, 126.3], 'hand': [374.1, 285.4], 'cat': [242, 595, 388, 850], 'head': [105.6, 38.4], 'tailTip': [2.0, 228.0], 'bodyX': 79.7, 'tip': [365.2, 122.2]},
  'forest_3': {'size': [429, 884], 'eyes': [[211.9, 86.6], [237.7, 86.6]], 'mouth': [234.2, 111.4], 'hand': [343.2, 300.6], 'cat': [257, 597, 397, 860], 'head': [93.3, 39.7], 'tailTip': [7.0, 205.0], 'bodyX': 65.8, 'tip': [375.8, 123.2]},
  'forest_4': {'size': [435, 867], 'eyes': [[214.0, 81.5], [243.6, 79.8]], 'mouth': [235.8, 100.6], 'hand': [369.8, 268.8], 'cat': [235, 599, 401, 851], 'head': [116.1, 37.9], 'tailTip': [7.0, 239.0], 'bodyX': 89.7, 'tip': [374.4, 124.2]},
  'moon_1': {'size': [424, 822], 'eyes': [[264.6, 113.4], [290.0, 113.4]], 'mouth': [279.8, 145.9], 'hand': [318.0, 238.4], 'cat': [259, 547, 419, 780], 'head': [105.2, 33.6], 'tailTip': [3.0, 208.0], 'bodyX': 82.9, 'tip': [357.2, 194.2]},
  'moon_2': {'size': [430, 859], 'eyes': [[240.8, 94.5], [268.3, 94.5]], 'mouth': [254.6, 120.3], 'hand': [58.1, 257.7], 'cat': [2, 541, 143, 852], 'head': [76.6, 58.4], 'tailTip': [136.0, 279.0], 'bodyX': 68.9, 'tip': [64.0, 151.7]},
  'moon_3': {'size': [441, 886], 'eyes': [[234.6, 85.1], [261.1, 85.1]], 'mouth': [255.8, 109.9], 'hand': [83.8, 274.7], 'cat': [10, 586, 154, 859], 'head': [82.1, 37.4], 'tailTip': [140.0, 243.0], 'bodyX': 65.3, 'tip': [75.0, 133.0]},
  'moon_4': {'size': [427, 884], 'eyes': [[229.7, 72.5], [253.6, 69.0]], 'mouth': [256.2, 97.2], 'hand': [98.2, 282.9], 'cat': [21, 551, 159, 873], 'head': [76.6, 58.3], 'tailTip': [130.0, 278.0], 'bodyX': 65.0, 'tip': [82.7, 131.0]},
  'sun_1': {'size': [436, 784], 'eyes': [[247.6, 130.1], [279.0, 128.6]], 'mouth': [265.1, 152.9], 'hand': [322.6, 235.2], 'cat': [254, 522, 402, 731], 'head': [108.3, 32.1], 'tailTip': [2.0, 181.0], 'bodyX': 75.8, 'tip': [383.7, 59.3]},
  'sun_2': {'size': [436, 831], 'eyes': [[217.1, 103.0], [243.3, 98.1]], 'mouth': [231.1, 124.6], 'hand': [344.4, 249.3], 'cat': [271, 555, 415, 788], 'head': [96.3, 34.5], 'tailTip': [7.0, 181.0], 'bodyX': 74.5, 'tip': [370.6, 78.4]},
  'sun_3': {'size': [437, 858], 'eyes': [[205.4, 90.5], [233.4, 90.5]], 'mouth': [222.9, 114.1], 'hand': [349.6, 291.7], 'cat': [276, 579, 416, 813], 'head': [94.9, 35.5], 'tailTip': [7.0, 199.0], 'bodyX': 76.9, 'tip': [371.4, 100.4]},
  'sun_4': {'size': [437, 866], 'eyes': [[209.8, 85.7], [234.2, 85.7]], 'mouth': [229.0, 113.4], 'hand': [354.0, 285.8], 'cat': [268, 585, 413, 866], 'head': [102.3, 41.3], 'tailTip': [4.0, 219.0], 'bodyX': 72.5, 'tip': [373.1, 106.4]}};
