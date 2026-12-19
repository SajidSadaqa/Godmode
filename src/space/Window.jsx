import React from 'react'
// Survey coordinates of the two illustrated elevations. The glass wraps in
// front of the animated desk, leaving room to see the office floor and toe kick.
const wide = {
  size: [1672, 941],
  image: 'skyport',
  window: 'M991 777 Q1021 603 1187 516 Q1415 405 1674 357 L1674 909 Q1103 884 991 777Z',
  rail: 'M990 776 C1039 843 1396 886 1672 905',
  bars: [
    [1081, 822, 1103, 585, 5],
    [1152, 837, 1166, 528, 5.7],
    [1250, 854, 1253, 762, 4],
    [1313, 864, 1316, 460, 2.7],
    [1449, 885, 1449, 416, 5],
    [1593, 898, 1588, 379, 3.8],
  ],
  lamps: [
    [1186, 710, 23, 21],
    [1186, 714, 13, 36],
  ],
  occluders:
    'M978 892L978 683L1113 667L1130 714L1157 738L1172 748L1170 736L1201 736L1201 753L1213 746L1206 760Q1234 742 1249 765Q1233 759 1228 772L1246 772L1258 765L1272 776L1254 771L1244 785L1261 781L1276 793L1256 788L1266 803L1247 790L1246 811L1229 798L1230 824L1251 828L1251 836L1249 902L1510 927L1506 801L1543 791L1544 753L1591 745L1595 718L1672 684L1672 941L978 941Z',
}
const tall = {
  size: [941, 1672],
  image: 'skyport-tall',
  window: 'M238 1431 Q283 1221 555 1130 Q746 1050 945 1046 L945 1559 Q278 1515 238 1431Z',
  rail: 'M245 1436 C292 1498 685 1536 941 1556',
  bars: [
    [333, 1478, 357, 1257, 6],
    [405, 1497, 421, 1194, 6],
    [500, 1510, 510, 1234, 3.5],
    [559, 1518, 567, 1133, 4],
    [678, 1538, 681, 1093, 5],
    [835, 1548, 826, 1060, 3],
  ],
  lamps: [
    [440, 1366, 23, 21],
    [439, 1375, 12, 31],
  ],
  occluders:
    'M208 1482L247 1350L361 1327L380 1381L393 1381L410 1403L421 1407L427 1393L452 1388L454 1408L475 1400L478 1414L499 1410L511 1418L493 1418L506 1425L514 1435L527 1442L538 1459L521 1447L510 1452L500 1440L481 1467L485 1487L508 1494L517 1496L520 1572L750 1612L754 1452L792 1443L793 1414L865 1412L834 1370L898 1332L941 1372L941 1672L208 1672Z',
}
export default function Window({ portrait }) {
  const {
    size: [w, h],
    window: aperture,
    rail,
    bars,
    occluders,
    lamps,
    image,
  } = portrait ? tall : wide
  return (
    <svg className="facade" viewBox={'0 0 ' + w + ' ' + h} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <clipPath id="loft">
          <path d={aperture} />
        </clipPath>
        <clipPath id="lip">
          <path d={occluders} />
          {lamps.map(([cx, cy, rx, ry], i) => (
            <ellipse {...{ cx, cy, rx, ry }} key={i} />
          ))}
        </clipPath>
        <linearGradient id="treat" x1="0" y1="0" x2="1" y2=".46">
          <stop stopColor="#bfecff" stopOpacity="0" />
          <stop offset=".29" stopColor="#efc28f" stopOpacity=".038" />
          <stop offset=".44" stopColor="#a5cced" stopOpacity=".12" />
          <stop offset=".462" stopColor="#cee7fc" stopOpacity=".022" />
          <stop offset=".48" stopColor="#ced9f9" stopOpacity=".076" />
          <stop offset=".55" stopColor="#ffc880" stopOpacity=".022" />
          <stop offset=".68" stopColor="#fcb259" stopOpacity=".127" />
          <stop offset=".83" stopColor="#f28f39" stopOpacity=".047" />
          <stop offset="1" stopColor="#ffe2b2" stopOpacity=".1" />
        </linearGradient>
        <linearGradient id="bronze" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#14131d" />
          <stop offset=".22" stopColor="#2b1d13" />
          <stop offset=".42" stopColor="#614633" />
          <stop offset=".61" stopColor="#231710" />
          <stop offset=".78" stopColor="#201814" />
          <stop offset=".92" stopColor="#51351f" />
          <stop offset="1" stopColor="#10121e" />
        </linearGradient>
        <linearGradient id="foil" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#237ec3" stopOpacity=".24" />
          <stop offset=".26" stopColor="#ffe4b9" stopOpacity=".83" />
          <stop offset=".53" stopColor="#a7d5eb" stopOpacity=".36" />
          <stop offset=".82" stopColor="#ffaa53" stopOpacity=".91" />
          <stop offset="1" stopColor="#627892" stopOpacity=".1" />
        </linearGradient>
        <radialGradient id="brassGlow">
          <stop stopColor="#ffecb2" stopOpacity=".8" />
          <stop offset=".28" stopColor="#ffad21" stopOpacity=".23" />
          <stop offset="1" stopColor="#ff8d2b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath="url(#loft)">
        <image
          href="/scenes/city.webp"
          x={portrait ? 229 : 951}
          y={portrait ? 1113 : 386}
          width={portrait ? 805 : 825}
          height={portrait ? 455 : 510}
          preserveAspectRatio="xMidYMid slice"
          className="inGlass"
        />
        <path d={aperture} fill="url(#treat)" />
        <image
          href={'/scenes/' + image + '.webp'}
          x="0"
          y="0"
          width={w}
          height={h}
          clipPath="url(#lip)"
          preserveAspectRatio="none"
        />
        <circle cx={lamps[0][0]} cy={lamps[0][1]} r="91" fill="url(#brassGlow)" />
        {bars.map(([x1, y1, x2, y2, w], i) => (
          <g key={i}>
            <line {...{ x1, y1, x2, y2 }} stroke="#070a14" strokeWidth={w * 1.4} opacity=".77" />
            <line {...{ x1, y1, x2, y2 }} stroke="url(#bronze)" strokeWidth={w} />
            <line
              {...{ x1: x1 - w * 0.46, y1, x2: x2 - w * 0.46, y2 }}
              stroke="url(#foil)"
              strokeWidth=".96"
            />
            <line
              {...{ x1: x1 + w * 0.53, y1, x2: x2 + w * 0.53, y2 }}
              stroke="#060c18"
              strokeWidth=".81"
            />
          </g>
        ))}
      </g>
      <g fill="none">
        <path d={rail} stroke="#14111d" strokeWidth="7" opacity=".92" />
        <path d={rail} transform="translate(0,-4)" stroke="#f0b86a" strokeWidth="1.36" opacity=".83" />
        <path d={rail} transform="translate(0,7)" stroke="#93c7ff" strokeWidth="1" opacity=".4" />
      </g>
    </svg>
  )
}
