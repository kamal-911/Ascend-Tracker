"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Card, DayPicker, ErrorText, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { PRAYERS, prayerTimesForDay, type Method, type Prayer } from "@/lib/prayer";
import { formatTime } from "@/lib/day";

const STATUSES = [
  { key: "on_time", label: "On time", pts: "+3" },
  { key: "jamaat", label: "Jamaat", pts: "+5" },
  { key: "late", label: "Late", pts: "+1" },
  { key: "missed", label: "Missed", pts: "−2" },
] as const;

const NAMES: Record<Prayer, string> = { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };

export default function Prayers() {
  const { user, profile, settings, today } = useApp();
  const [day, setDay] = useState(today);
  const [logs, setLogs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const times = useMemo(() => settings.lat === null || settings.lng === null ? null :
    prayerTimesForDay(day, settings.lat, settings.lng, settings.prayer_method as Method, settings.asr_school),
  [day, settings]);

  const load = useCallback(async () => {
    const { data } = await supabase().from("prayer_logs").select("prayer,status").eq("day", day);
    setLogs(Object.fromEntries((data ?? []).map((r: { prayer: string; status: string }) => [r.prayer, r.status])));
  }, [day]);
  useEffect(() => { load(); }, [load]);

  async function mark(prayer: Prayer, status: string) {
    setError(null);
    const sb = supabase();
    const { error } = logs[prayer] === status
      ? await sb.from("prayer_logs").delete().eq("day", day).eq("prayer", prayer)
      : await sb.from("prayer_logs").upsert({ user_id: user.id, day, prayer, status, logged_at: new Date().toISOString() });
    if (error) setError(error.message);
    load();
  }

  const options = profile.gender === "female"
    ? [...STATUSES, { key: "excused", label: "Excused", pts: "avg" } as const]
    : STATUSES;
  const order: Prayer[] = ["dhuhr", "asr", "maghrib", "isha", "fajr"];

  return (
    <div>
      <PageTitle title="Prayers" back="/" />
      <DayPicker today={today} value={day} onChange={setDay} />
      <p className="mb-3 text-xs text-zinc-500">
        A day runs 8 AM to 8 AM, so Fajr here is the next morning&apos;s Fajr.
        {profile.gender === "female" && " Excused days are private and scored at your recent average."}
      </p>
      <div className="space-y-3">
        {order.map((p) => (
          <Card key={p}>
            <div className="mb-2 flex justify-between">
              <span className="font-semibold">{NAMES[p]}</span>
              <span className="text-sm text-zinc-400">{times ? formatTime(times[p], settings.timezone) : "Set location in Settings"}</span>
            </div>
            <div className={`grid gap-2 ${options.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
              {options.map((s) => (
                <button key={s.key} onClick={() => mark(p, s.key)}
                  className={`rounded-lg px-1 py-2 text-xs ${logs[p] === s.key ? "bg-gradient-to-b from-[#8b91ff] to-[#6a63f5] text-white shadow-[0_4px_14px_-4px_rgba(124,131,255,0.6)]" : "bg-white/[0.06] text-zinc-300"}`}>
                  {s.label}<br /><span className="opacity-60">{s.pts}</span>
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <ErrorText error={error} />
      <p className="mt-3 text-xs text-zinc-500">{PRAYERS.filter((p) => logs[p]).length}/5 logged</p>
    </div>
  );
}
