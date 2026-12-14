'use client';

interface OppSourceItem {
  owner: string;
  source: string;
  amount: number;
  probability: number;
}

const SOURCE_PALETTE: Record<string, string> = {
  Web: '#7b68ee',
  'Web Site': '#7b68ee',
  Call: '#3b6998',
  Email: '#f2c94c',
  Referral: '#5b9bd5',
  Partner: '#e05666',
  Campaign: '#c96dd8',
  'Public Relations': '#6fcf97',
  'Existing Customer': '#f2994a',
  Other: '#a0aec0',
};

function getSourceColor(source: string): string {
  return SOURCE_PALETTE[source] ?? '#5b9bd5';
}

/**
 * EspoCRM-style "Opportunities by Source and User" stacked bar chart driven by Supabase.
 */
export default function OpportunitiesBySourceChart({ items }: { items: OppSourceItem[] }) {
  const totalCount = items.length;
  const weightedAmount = items.reduce(
    (sum, item) => sum + (Number(item.amount || 0) * Number(item.probability || 0)) / 100,
    0,
  );

  const owners = Array.from(new Set(items.map((i) => i.owner))).slice(0, 5);
  const sources = Array.from(new Set(items.map((i) => i.source))).slice(0, 8);

  const ownerTotals = owners.map((owner) => {
    const ownerItems = items.filter((i) => i.owner === owner);
    const segments = sources
      .map((src) => ({
        source: src,
        count: ownerItems.filter((i) => i.source === src).length,
      }))
      .filter((s) => s.count > 0);
    return {
      owner,
      total: ownerItems.length,
      segments,
    };
  });

  const maxCount = Math.max(1, ...ownerTotals.map((o) => o.total));

  const formatCompact = (val: number) => {
    if (val >= 1000) return `$${(val / 1000).toFixed(1)}k`;
    return `$${Math.round(val)}`;
  };

  return (
    <div className="flex flex-col justify-between h-full">
      {/* Top Count & Amount Weighted */}
      <div className="grid grid-cols-2 gap-2 text-center pb-2">
        <div>
          <p className="text-[11px] text-[#6c7a89]">Count</p>
          <p className="text-xl font-normal text-[#5893d4] leading-tight mt-0.5">{totalCount}</p>
        </div>
        <div>
          <p className="text-[11px] text-[#6c7a89]">Amount Weighted</p>
          <p className="text-xl font-normal text-[#5893d4] leading-tight mt-0.5">
            {formatCompact(weightedAmount)}
          </p>
        </div>
      </div>

      {/* Stacked Bars */}
      {totalCount === 0 ? (
        <div className="h-[118px] flex items-center justify-center text-xs text-slate-400">
          No opportunities to chart yet.
        </div>
      ) : (
        <div className="flex items-end justify-around gap-3 h-[118px] px-3 pt-2 pb-1 border-b border-[#e6e9ed]">
          {ownerTotals.map((col) => (
            <div key={col.owner} className="flex flex-col items-center flex-1 h-full justify-end">
              <div
                className="w-7 flex flex-col-reverse overflow-hidden rounded-t-[2px]"
                style={{ height: `${Math.max(12, Math.round((col.total / maxCount) * 86))}px` }}
                title={`${col.owner}: ${col.total}`}
              >
                {col.segments.map((seg) => (
                  <div
                    key={seg.source}
                    style={{
                      height: `${(seg.count / col.total) * 100}%`,
                      backgroundColor: getSourceColor(seg.source),
                    }}
                    title={`${seg.source}: ${seg.count}`}
                  />
                ))}
              </div>
              <span className="text-[11px] text-[#5f6c7b] mt-1 truncate max-w-[64px]">
                {col.owner}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Legend */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-2 text-[11px] text-[#4a5568]">
        {(sources.length > 0 ? sources : ['Web', 'Call', 'Email', 'Partner']).map((src) => (
          <div key={src} className="flex items-center gap-1.5 truncate">
            <span
              className="h-2.5 w-3.5 rounded-full shrink-0"
              style={{ backgroundColor: getSourceColor(src) }}
            />
            <span className="truncate">{src}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
