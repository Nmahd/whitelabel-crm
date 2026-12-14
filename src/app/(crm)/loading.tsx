export default function CrmLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading workspace">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-5 w-40 rounded bg-slate-200/80" />
          <div className="h-3 w-64 rounded bg-slate-200/60" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-24 rounded bg-slate-200/80" />
          <div className="h-8 w-28 rounded bg-slate-200/80" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white border border-[#e2e6ea] rounded-md p-4 h-[108px] flex flex-col justify-between"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200/80" />
            <div className="h-8 w-20 mx-auto rounded bg-slate-200/70" />
          </div>
        ))}
      </div>

      <div className="bg-white border border-[#e2e6ea] rounded-md overflow-hidden">
        <div className="h-10 bg-slate-50 border-b border-[#e2e6ea] px-4 flex items-center gap-4">
          <div className="h-3 w-28 rounded bg-slate-200/80" />
          <div className="h-3 w-24 rounded bg-slate-200/70" />
          <div className="h-3 w-20 rounded bg-slate-200/70" />
          <div className="h-3 w-24 rounded bg-slate-200/70 ml-auto" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3 flex items-center gap-4">
              <div className="h-3.5 w-44 rounded bg-slate-200/70" />
              <div className="h-3.5 w-28 rounded bg-slate-200/50" />
              <div className="h-5 w-20 rounded bg-slate-200/60" />
              <div className="h-3.5 w-24 rounded bg-slate-200/50 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
