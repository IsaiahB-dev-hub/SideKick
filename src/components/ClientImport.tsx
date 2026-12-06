"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { assign, buildClients, FIELD_LABELS, guessMapping, looksLikeHeader, parseCsv, type Field, type Mapping } from "@/lib/client-import";
import { isZip, readXlsx } from "@/lib/xlsx";
import { importClientsAction, type ImportResult } from "@/lib/actions/clients";
import { SubmitButton } from "@/components/SubmitButton";

const FIELDS: Field[] = ["name", "last", "phone", "email", "notes"];

type Sheet = { file: string; headers: string[]; rows: string[][]; hasHeader: boolean };

async function readFile(f: File): Promise<string[][]> {
  const buf = await f.arrayBuffer();
  if (isZip(buf)) return readXlsx(buf);
  if (/\.xls$/i.test(f.name)) throw new Error("old-excel");
  return parseCsv(new TextDecoder().decode(buf));
}

export function ClientImport() {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [map, setMap] = useState<Mapping>({});
  const [problem, setProblem] = useState("");
  const [split, setSplit] = useState(false);
  const [state, action] = useActionState<ImportResult, FormData>(importClientsAction, {});

  const built = useMemo(() => (sheet ? buildClients(sheet.rows, map) : null), [sheet, map]);

  async function pick(f: File | undefined) {
    setProblem("");
    setSheet(null);
    setSplit(false);
    if (!f) return;
    try {
      const all = await readFile(f);
      if (!all.length) return setProblem("That file looks empty.");
      const hasHeader = looksLikeHeader(all[0]);
      const width = Math.max(...all.slice(0, 50).map((r) => r.length));
      const headers = hasHeader ? all[0].map((h, i) => h.trim() || `Column ${i + 1}`) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
      while (headers.length < width) headers.push(`Column ${headers.length + 1}`);
      const rows = hasHeader ? all.slice(1) : all;
      let m = hasHeader ? guessMapping(all[0]) : {};
      if (!hasHeader) {
        // No header row: guess from what the first row looks like.
        const r = all[0];
        const phone = r.findIndex((c) => c.replace(/\D/g, "").length >= 7);
        const email = r.findIndex((c) => c.includes("@"));
        const name = r.findIndex((c, i) => i !== phone && i !== email && /[a-z]/i.test(c));
        m = { ...(name >= 0 && { name }), ...(phone >= 0 && { phone }), ...(email >= 0 && { email }) };
      }
      setMap(m);
      setSheet({ file: f.name, headers, rows, hasHeader });
    } catch (e) {
      setProblem(
        e instanceof Error && e.message === "old-excel"
          ? "That's an older Excel file (.xls). Open it in Excel or Google Sheets and save it as .xlsx or .csv, then pick it again."
          : "Couldn't read that file. Use the .csv or .xlsx file your old app gave you.",
      );
    }
  }

  if (state.added !== undefined && !state.error) {
    return (
      <div className="card mt16">
        <p className="good" role="status" style={{ marginTop: 0 }}>
          Added {state.added} client{state.added === 1 ? "" : "s"}.
          {state.already ? ` ${state.already} ${state.already === 1 ? "was" : "were"} already in SideKick, so we skipped them.` : ""}
        </p>
        <p className="sm">Next, let them know where to book now. We wrote the message for you.</p>
        <div className="g2 mt8">
          <Link className="btn sm block center" href="/app/grow/switch">Tell your clients</Link>
          <Link className="btn ghost sm block center" href="/app/clients">See clients</Link>
        </div>
      </div>
    );
  }

  const name = (built?.clients.length ?? 0) > 0;
  const sample = (i: number) => (sheet?.rows.find((r) => (r[i] ?? "").trim())?.[i] ?? "").trim();
  const label = (h: string, i: number) => {
    const ex = sample(i);
    return ex && ex !== h ? `${h} (${ex.length > 22 ? `${ex.slice(0, 22)}…` : ex})` : h;
  };
  const firstFree = (m: Mapping) => {
    const used = Object.values(m);
    const i = sheet ? sheet.headers.findIndex((_, idx) => !used.includes(idx)) : -1;
    return i >= 0 ? i : undefined;
  };
  const hasName = map.name !== undefined;

  return (
    <>
      <div className="card mt16">
        <label className="f" htmlFor="imp-file" style={{ marginTop: 0 }}>Your client list file (.csv or .xlsx)</label>
        <input id="imp-file" type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => pick(e.target.files?.[0])} />
        {problem && <p className="err" role="alert">{problem}</p>}
      </div>

      {sheet && built && (
        <>
          <div className="card mt16">
            <b>Check what goes where</b>
            <p className="mut sm" style={{ margin: "4px 0 0" }}>We matched your file&rsquo;s columns. Tap one to change it.</p>
            <div className="imp-map">
              {FIELDS.filter((f) => f !== "last" || split || map.last !== undefined).map((f) => (
                <label key={f}>
                  <span>{FIELD_LABELS[f]}</span>
                  <select
                    autoComplete="off"
                    value={map[f] === undefined ? "" : String(map[f])}
                    onChange={(e) => setMap((m) => assign(m, f, e.target.value === "" ? undefined : Number(e.target.value)))}
                  >
                    <option value="">{f === "last" ? "No last name column" : "Not in file"}</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>{label(h, i)}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {!split && map.last === undefined && (
              <button
                type="button"
                className="linkish sm mt8"
                onClick={() => {
                  setSplit(true);
                  setMap((m) => (m.name === undefined ? m : assign(m, "last", firstFree(m))));
                }}
              >
                Last names are in their own column?
              </button>
            )}
          </div>

          <div className="card mt16">
            <b>{built.clients.length} client{built.clients.length === 1 ? "" : "s"} ready</b>
            {(built.noName > 0 || built.repeats > 0) && (
              <p className="mut sm" style={{ margin: "4px 0 0" }}>
                {[built.noName ? `${built.noName} row${built.noName === 1 ? "" : "s"} with no name` : "", built.repeats ? `${built.repeats} repeat${built.repeats === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ")} will be left out.
              </p>
            )}
            {!hasName && <p className="err" role="alert">Pick which column has the name.</p>}
            {name && (
              <div className="imp-tbl mt8" role="table" aria-label="First clients in your file">
                {built.clients.slice(0, 5).map((c, i) => (
                  <div key={i} role="row">
                    <b role="cell">{c.name}</b>
                    <span role="cell" className="mut sm">{[c.phone, c.email].filter(Boolean).join(" · ") || "No phone or email"}</span>
                  </div>
                ))}
                {built.clients.length > 5 && <div className="mut sm">and {built.clients.length - 5} more</div>}
              </div>
            )}
            {state.error && <p className="err" role="alert">{state.error}</p>}
            {name && (
              <form action={action}>
                <input type="hidden" name="clients" value={JSON.stringify(built.clients)} />
                <SubmitButton className="btn block mt16" pending="Adding clients…">
                  Add {built.clients.length} client{built.clients.length === 1 ? "" : "s"}
                </SubmitButton>
                <p className="mut sm" style={{ margin: "8px 0 0" }}>Anyone already in SideKick is skipped, so it&rsquo;s safe to run again.</p>
                <p className="mut sm" style={{ margin: "8px 0 0" }}>
                  By adding them, you confirm these are your own clients and you have their permission to keep their details and contact
                  them about appointments. <Link href="/terms#clients">Terms</Link>
                </p>
              </form>
            )}
          </div>
        </>
      )}
    </>
  );
}
