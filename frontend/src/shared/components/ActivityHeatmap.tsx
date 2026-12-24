import { useEffect, useState } from 'react';

interface ActivityHeatmapProps {
  reviewDays: { date: string; words: number }[];
}

const dayMs = 86_400_000;
const calendarDays = 365;
const coverageDays = 90;
const colors = ['bg-line', 'bg-brand/20', 'bg-brand/50', 'bg-brand/80', 'bg-brand'];
const unavailable = 'border border-dashed border-sub bg-surface';
const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

// Display bands count distinct reviewed words, independently of the time goal.
function activityLevel(words: number) {
  if (words === 0) return 0;
  if (words <= 10) return 1;
  if (words <= 25) return 2;
  if (words <= 50) return 3;
  return 4;
}

export default function ActivityHeatmap({ reviewDays }: ActivityHeatmapProps) {
  // Dashboard remounts this component on reload. Only the calendar advances at midnight.
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const [coverageEnd] = useState(today);
  const [, refreshCalendar] = useState(today);
  useEffect(() => {
    const timer = window.setTimeout(() => refreshCalendar(Date.now()), today + dayMs - Date.now());
    return () => window.clearTimeout(timer);
  }, [today]);
  const start = today - (calendarDays - 1) * dayMs;
  const coverageStart = coverageEnd - (coverageDays - 1) * dayMs;
  const wordsByDay = new Map<string, number>();
  for (const { date, words } of reviewDays) {
    const time = Date.parse(date);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date
      || time < coverageStart || time > coverageEnd || wordsByDay.has(date)) {
      return <p role="alert">Dữ liệu ôn tập theo ngày không hợp lệ.</p>;
    }
    wordsByDay.set(date, words);
  }

  const paddingDays = new Date(start).getUTCDay();
  const days = Array.from({ length: calendarDays }, (_, i) => new Date(start + i * dayMs));
  const monthLabels: { label: string; col: number }[] = [];
  days.forEach((day, i) => {
    if (i === 0 || day.getUTCDate() === 1) {
      const col = Math.floor((paddingDays + i) / 7);
      // Avoid overlapping names when the first partial month spans only a few days.
      if (i > 0 && col < 2) monthLabels.pop();
      monthLabels.push({ label: month.format(day), col });
    }
  });

  return (
    <div className="bg-surface rounded-[2rem] p-8 shadow-sm border border-line">
      <h2 className="text-xl font-bold text-main mb-6">Hoạt động học tập</h2>

      <div className="flex flex-col overflow-x-auto custom-scrollbar pb-4">
        <div className="min-w-max mx-auto">
          <div className="relative h-5 mb-2 ml-[40px] text-xs text-sub font-medium">
            {monthLabels.map((m, idx) => (
              <span key={idx} className="absolute" style={{ left: `${m.col * 20}px` }}>
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <div className="grid grid-rows-7 gap-1 text-xs text-sub font-medium pr-2 w-10">
              <span className="h-4 flex items-center justify-end"></span>
              <span className="h-4 flex items-center justify-end">Mon</span>
              <span className="h-4 flex items-center justify-end"></span>
              <span className="h-4 flex items-center justify-end">Wed</span>
              <span className="h-4 flex items-center justify-end"></span>
              <span className="h-4 flex items-center justify-end">Fri</span>
              <span className="h-4 flex items-center justify-end"></span>
            </div>

            <div className="grid grid-rows-7 grid-flow-col gap-1">
              {Array.from({ length: paddingDays }, (_, i) => (
                <div key={i} aria-hidden="true" className="w-4 h-4" />
              ))}
              {days.map(day => {
                const date = day.toISOString().slice(0, 10);
                const words = day.getTime() > coverageEnd || day.getTime() < coverageStart ? null : wordsByDay.get(date) ?? 0;
                const level = words === null ? undefined : activityLevel(words);
                const description = words === null ? 'Ngoài phạm vi dữ liệu hiện có'
                  : words === 0 ? 'Không có hoạt động ôn tập' : `${words} từ đã ôn`;
                const tooltip = `${date} (UTC) · ${description}`;
                return (
                  <div
                    key={date}
                    data-date={date}
                    data-level={level}
                    role="img"
                    aria-label={tooltip}
                    title={tooltip}
                    className={`w-4 h-4 rounded-sm ${level === undefined ? unavailable : colors[level]} hover:ring-2 hover:ring-sub/30 transition-all cursor-pointer`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex justify-between items-center text-xs text-sub font-medium mt-5 ml-[40px]">
            <span>Số từ khác nhau đã ôn · 365 ngày (UTC) · Dữ liệu 90 ngày đến {new Date(coverageEnd).toISOString().slice(0, 10)}</span>
            <div className="flex items-center gap-1.5">
              <span className={`w-4 h-4 rounded-sm ${unavailable}`} aria-hidden="true" />
              <span>Chưa có dữ liệu</span>
              <div className="w-4 h-4 rounded-sm bg-line ml-2"></div>
              <span>Không hoạt động</span>
              <span className="ml-2">Ít</span>
              <div className="w-4 h-4 rounded-sm bg-brand/20"></div>
              <div className="w-4 h-4 rounded-sm bg-brand/50"></div>
              <div className="w-4 h-4 rounded-sm bg-brand/80"></div>
              <div className="w-4 h-4 rounded-sm bg-brand"></div>
              <span>Nhiều</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
