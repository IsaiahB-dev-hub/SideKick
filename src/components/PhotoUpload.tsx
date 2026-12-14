"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadPhotoAction } from "@/lib/actions/photos";

/** Shrinks a photo in the browser so uploads are fast and small (long side at most `max` px, JPEG). */
async function shrink(file: File, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
}

export function PhotoUpload({ kind, label, target }: { kind: "avatar" | "gallery" | "cover" | "product"; label: string; target?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function onPick(files: FileList | null) {
    setError("");
    const list = Array.from(files ?? []).slice(0, kind === "gallery" ? 10 : 1);
    for (let i = 0; i < list.length; i++) {
      setBusy(list.length > 1 ? `Uploading ${i + 1} of ${list.length}…` : "Uploading…");
      try {
        const blob = await shrink(list[i], kind === "avatar" || kind === "product" ? 800 : kind === "cover" ? 2000 : 1600);
        const form = new FormData();
        form.set("kind", kind);
        if (target) form.set("target", target);
        form.set("file", blob, "photo.jpg");
        const r = await uploadPhotoAction(form);
        if (r.error) { setError(r.error); break; }
      } catch {
        setError("Upload failed. Check your connection and try again.");
        break;
      }
    }
    setBusy("");
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple={kind === "gallery"} hidden onChange={(e) => onPick(e.target.files)} data-testid={`upload-${kind}${target ? `-${target}` : ""}`} />
      <button type="button" className="btn sm" disabled={!!busy} onClick={() => input.current?.click()}>{busy || label}</button>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}
