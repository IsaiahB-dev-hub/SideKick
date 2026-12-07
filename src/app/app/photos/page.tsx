/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { PhotoUpload } from "@/components/PhotoUpload";
import { deletePhotoAction, removeAvatarAction, updatePhotoAction } from "@/lib/actions/photos";
import { MAX_PHOTOS, photoUrl, type Photo } from "@/lib/photos";
import { initials } from "@/lib/text";
import type { Service } from "@/lib/types";

export const metadata: Metadata = { title: "Photos" };

export default async function PhotosPage() {
  const { supabase, business: b, me } = await requireBusiness();
  const [{ data: photos, error }, { data: services }] = await Promise.all([
    supabase.from("photos").select("*").eq("staff_id", me.id).order("sort").order("created_at", { ascending: false }),
    supabase.from("services").select("id, name").eq("staff_id", me.id).eq("active", true).order("sort"),
  ]);
  const avatar = me.avatar_path ?? (me.role === "owner" ? b.avatar_path : null);
  const list = (photos ?? []) as Photo[];
  const svcs = (services ?? []) as Pick<Service, "id" | "name">[];

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Photos</h1>
      <p className="mut sm">Show clients your work. These appear on your booking page at {myLinkPath(b, me)}.</p>
      {error && <p className="err" role="alert">Photos aren&rsquo;t set up yet. Run the photos SQL update in Supabase first.</p>}

      <div className="card mt16">
        <b>Profile photo</b>
        <div className="row mt8" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {avatar ? (
            <img className="avatar-img" src={photoUrl(avatar)} alt="Your profile photo" width={64} height={64} />
          ) : (
            <div className="av" style={{ width: 64, height: 64 }}>{initials(me.name)}</div>
          )}
          <PhotoUpload kind="avatar" label={avatar ? "Change photo" : "Add profile photo"} />
          {avatar && <form action={removeAvatarAction}><button className="btn ghost sm">Remove</button></form>}
        </div>
      </div>

      <div className="card mt16">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <b>Your work ({list.length}/{MAX_PHOTOS})</b>
          {list.length < MAX_PHOTOS && <PhotoUpload kind="gallery" label="Add photos" />}
        </div>
        {list.length === 0 ? (
          <p className="mut sm">No photos yet. Add your best work: cuts, styles, sets, lashes, looks. Pick a service on a photo and clients can tap &ldquo;Book this look&rdquo;.</p>
        ) : (
          <div className="ph-edit mt8">
            {list.map((p) => (
              <div key={p.id} className="ph-item">
                <img src={photoUrl(p.path)} alt={p.caption || "Your work"} loading="lazy" />
                <form action={updatePhotoAction} key={`${p.caption}|${p.service_id ?? ""}`}>
                  <input type="hidden" name="id" value={p.id} />
                  <input name="caption" defaultValue={p.caption} maxLength={140} placeholder="Caption (optional)" aria-label="Caption" />
                  <select name="service" defaultValue={p.service_id ?? ""} aria-label="Book this look service">
                    <option value="">No &ldquo;Book this look&rdquo;</option>
                    {svcs.map((s) => <option key={s.id} value={s.id}>Book this look: {s.name}</option>)}
                  </select>
                  <button className="btn sm">Save</button>
                </form>
                <form action={deletePhotoAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="btn ghost sm">Delete</button>
                </form>
              </div>
            ))}
          </div>
        )}
      </div>
      <Link className="btn ghost sm mt16" href={myLinkPath(b, me)}>See your booking page</Link>
    </div>
  );
}
