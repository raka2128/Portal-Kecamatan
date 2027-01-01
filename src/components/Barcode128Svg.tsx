import React from 'react';

// Code 128B patterns (bar/space widths summing to 11, stop pattern sums to 13)
const CODE128_PATTERNS: string[] = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
];

function encodeCode128B(raw: string): number[] {
  const safe = raw.replace(/[^\x20-\x7E]/g, '-').trim() || 'AST-0001';
  const codes: number[] = [104]; // Start Code B
  let checksum = 104;
  for (let i = 0; i < safe.length; i++) {
    const val = safe.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop
  return codes;
}

interface Barcode128SvgProps {
  value: string;
  height?: number;
  className?: string;
  showText?: boolean;
}

export const Barcode128Svg: React.FC<Barcode128SvgProps> = ({
  value,
  height = 46,
  className = '',
  showText = true,
}) => {
  const codes = encodeCode128B(value);
  const quiet = 10;
  let x = quiet;
  const rects: { x: number; w: number }[] = [];

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] || CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const w = Number(pattern[i]);
      if (i % 2 === 0) {
        rects.push({ x, w });
      }
      x += w;
    }
  }
  const totalWidth = x + quiet;

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        className="w-full max-w-[260px] bg-white"
        style={{ height }}
        role="img"
        aria-label={`Barcode ${value}`}
        shapeRendering="crispEdges"
      >
        <rect x={0} y={0} width={totalWidth} height={height} fill="#ffffff" />
        {rects.map((r, idx) => (
          <rect key={idx} x={r.x} y={0} width={r.w} height={height} fill="#0f172a" />
        ))}
      </svg>
      {showText && (
        <span className="mt-1 font-mono text-[10px] font-bold tracking-wider text-slate-900">
          {value}
        </span>
      )}
    </div>
  );
};
