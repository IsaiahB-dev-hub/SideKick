import Link from "next/link";
import { DAY_SHORT, fmtDay, fmtTime, weekdayOf } from "@/lib/time";

/** Date strip plus open times, all plain links so it works without JavaScript. */
export function SlotPicker({
  days,
  slots,
  selected,
  dayHref,
  slotHref,
  closedDays,
  picked,
}: {
  days: string[];
  slots: Record<string, number[]>;
  selected: string;
  dayHref: (day: string) => string;
  slotHref: (minutes: number) => string;
  closedDays: Set<string>;
  /** The time picked before the client stepped back, marked so they can see it. */
  picked?: number;
}) {
  const list = slots[selected] ?? [];
  const groups: [string, number[]][] = [
    ["Morning", list.filter((t) => t < 720)],
    ["Afternoon", list.filter((t) => t >= 720 && t < 1020)],
    ["Evening", list.filter((t) => t >= 1020)],
  ];
  return (
    <>
      <div className="dates">
        {days.map((d) => {
          const n = slots[d]?.length ?? 0;
          return (
            <Link key={d} href={dayHref(d)} scroll={false} className={`dt${d === selected ? " on" : ""}${n ? "" : " dis"}`} aria-disabled={!n} aria-current={d === selected ? "date" : undefined}>
              <span>{DAY_SHORT[weekdayOf(d)]}</span>
              <b>{Number(d.slice(8))}</b>
              <i>{n ? `${n} open` : closedDays.has(d) ? "Closed" : d === days[0] ? "Done" : "Full"}</i>
            </Link>
          );
        })}
      </div>
      <h2 className="mt16">{fmtDay(selected, { weekday: "long", month: "long", day: "numeric" })}</h2>
      {list.length ? (
        groups.map(([label, ts]) =>
          ts.length ? (
            <div key={label}>
              <p className="glbl">{label}</p>
              <div className="slots">
                {ts.map((t) => (
                  <Link key={t} className={`slot${t === picked ? " on" : ""}`} href={slotHref(t)} aria-current={t === picked ? "true" : undefined}>{fmtTime(t)}</Link>
                ))}
              </div>
            </div>
          ) : null,
        )
      ) : (
        <p className="mut">Nothing open this day. Try another.</p>
      )}
    </>
  );
}
