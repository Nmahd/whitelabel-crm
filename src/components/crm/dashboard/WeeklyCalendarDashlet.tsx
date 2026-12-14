'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface CalendarEventItem {
  id: string;
  title: string;
  kind: 'Meeting' | 'Call' | 'Task';
  dateIso: string;
  assignee?: string;
  href: string;
}

const KIND_STYLES: Record<CalendarEventItem['kind'], string> = {
  Meeting: 'bg-[#73b865] text-white',
  Call: 'bg-[#d96b6b] text-white',
  Task: 'bg-[#5b9bd5] text-white',
};

function startOfWeekMonday(base: Date): Date {
  const d = new Date(base);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * EspoCRM-style 7-day Mon-Sun Weekly Calendar Dashlet powered by Supabase Meetings, Calls & Tasks.
 */
export default function WeeklyCalendarDashlet({ events }: { events: CalendarEventItem[] }) {
  const [weekOffset, setWeekOffset] = useState(0);

  const monday = startOfWeekMonday(new Date());
  monday.setDate(monday.getDate() + weekOffset * 7);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  const todayStr = new Date().toDateString();

  return (
    <div className="bg-white border border-[#e2e6ea] rounded-[3px] overflow-hidden flex flex-col">
      <div className="px-3.5 py-2 border-b border-[#e2e6ea] flex items-center justify-between bg-white">
        <Link
          href="/calendar"
          className="text-[13px] font-semibold text-[#2b303a] hover:text-[#286090] transition-colors"
        >
          Calendar
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            className="p-1 text-[#6c7a89] hover:text-[#286090] hover:bg-[#f2f4f7] rounded-[2px]"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="px-1.5 py-0.5 text-[11px] text-[#5f6c7b] hover:text-[#286090] hover:bg-[#f2f4f7] rounded-[2px]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            className="p-1 text-[#6c7a89] hover:text-[#286090] hover:bg-[#f2f4f7] rounded-[2px]"
            aria-label="Next week"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 divide-x divide-[#e6e9ed] text-[11px] min-h-[220px] overflow-x-auto">
        {days.map((day) => {
          const dayStr = day.toDateString();
          const isToday = dayStr === todayStr;
          const dayEvents = events.filter((ev) => {
            const d = new Date(ev.dateIso);
            return !Number.isNaN(d.getTime()) && d.toDateString() === dayStr;
          });

          const label = day.toLocaleDateString('en-US', {
            weekday: 'short',
            day: '2-digit',
          });

          return (
            <div key={dayStr} className={`flex flex-col min-w-[90px] ${isToday ? 'bg-[#fffdf0]' : 'bg-white'}`}>
              <div className="px-2 py-1.5 text-center font-semibold text-[#4a5568] border-b border-[#e6e9ed] bg-[#fafbfc]">
                {label}
              </div>
              <div className="p-1 space-y-1 flex-1">
                {dayEvents.length === 0 ? (
                  <span className="block text-[10px] text-slate-300 text-center pt-3">—</span>
                ) : (
                  dayEvents.slice(0, 5).map((ev) => {
                    const timeStr = new Date(ev.dateIso).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    });
                    return (
                      <Link
                        key={ev.id}
                        href={ev.href}
                        className={`block px-1.5 py-1 rounded-[2px] leading-tight hover:opacity-90 transition-opacity ${KIND_STYLES[ev.kind]}`}
                        title={`${ev.kind}: ${ev.title}`}
                      >
                        <p className="font-medium truncate">
                          {timeStr} {ev.title}
                        </p>
                        {ev.assignee && (
                          <p className="text-[10px] opacity-90 truncate">{ev.assignee}</p>
                        )}
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
