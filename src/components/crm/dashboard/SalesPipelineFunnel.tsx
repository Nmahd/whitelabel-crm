'use client';

interface StageSummary {
  stage: string;
  count: number;
  amount: number;
}

const STAGE_ORDER = [
  { stage: 'Prospecting', color: '#5b9bd5' },
  { stage: 'Qualification', color: '#3b6998' },
  { stage: 'Proposal', color: '#f2c94c' },
  { stage: 'Negotiation', color: '#f2994a' },
  { stage: 'Closed Won', color: '#6fcf97' },
] as const;

/**
 * Authentic EspoCRM-style tapered SVG Funnel Chart driven by Supabase opportunities.
 */
export default function SalesPipelineFunnel({ data }: { data: StageSummary[] }) {
  const byStage = new Map(data.map((d) => [d.stage, d]));
  const totalCount = STAGE_ORDER.reduce((acc, s) => acc + (byStage.get(s.stage)?.count ?? 0), 0);

  // Tapered widths matching EspoCRM's funnel silhouette
  const widthSteps = [86, 68, 52, 40, 30];
  const rowHeight = 32;
  const svgWidth = 280;
  const svgHeight = STAGE_ORDER.length * rowHeight + 8;

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-center py-2">
        {totalCount === 0 ? (
          <div className="h-[168px] flex items-center justify-center text-xs text-slate-400">
            No pipeline opportunities in Supabase yet.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full max-w-[270px] h-[168px]"
            role="img"
            aria-label="Sales Pipeline Funnel"
          >
            {STAGE_ORDER.map((item, idx) => {
              const stat = byStage.get(item.stage) ?? { count: 0, amount: 0 };
              const topPct = widthSteps[idx];
              const botPct = widthSteps[idx + 1] ?? 26;
              const topW = (svgWidth * topPct) / 100;
              const botW = (svgWidth * botPct) / 100;
              const x1 = (svgWidth - topW) / 2;
              const x2 = x1 + topW;
              const x3 = (svgWidth - botW) / 2 + botW;
              const x4 = (svgWidth - botW) / 2;
              const y1 = idx * rowHeight + 2;
              const y2 = y1 + rowHeight - 2;

              return (
                <g key={item.stage}>
                  <polygon
                    points={`${x1},${y1} ${x2},${y1} ${x3},${y2} ${x4},${y2}`}
                    fill={item.color}
                    opacity={stat.count > 0 ? 0.95 : 0.35}
                  >
                    <title>
                      {item.stage}: {stat.count} (${stat.amount.toLocaleString()})
                    </title>
                  </polygon>
                  {stat.count > 0 && (
                    <text
                      x={svgWidth / 2}
                      y={y1 + rowHeight / 2 + 3}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {stat.count}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* EspoCRM 2-column Legend */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-[#f0f2f5] text-[12px] text-[#4a5568]">
        {STAGE_ORDER.map((item) => {
          const stat = byStage.get(item.stage);
          return (
            <div key={item.stage} className="flex items-center justify-between gap-1.5 min-w-0">
              <span className="flex items-center gap-1.5 truncate">
                <span
                  className="h-2.5 w-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.stage}</span>
              </span>
              {stat && stat.count > 0 && (
                <span className="text-[11px] text-[#7a8699] shrink-0">{stat.count}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
