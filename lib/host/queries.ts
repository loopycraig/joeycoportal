import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { HOST_APPLICATION_SELECT, hostServicesOpen, type HostApplication } from "@/lib/host/application";
import { getClarifyMatches, type ClarifyJoey } from "@/lib/clarify/matches";
import { sampleJoeysFor } from "@/lib/host/sample-joeys";

export type HostStage = {
  key: string;
  sort_order: number;
  /** The journey step this stage belongs to; the journey bar shows steps. */
  step: string | null;
  title: string;
  host_message: string;
  owner_label: string;
  typical_duration: string | null;
  on_path: boolean;
};

export type HostStageEvent = { stage_key: string; occurred_at: string };

/**
 * Whether the signed-in Host has ever had a match (made from a Clarify deal at Contracting).
 * Hosts with one use the full portal; Hosts without one see their application. Deduped per request.
 */
export const hostHasMatch = cache(async (): Promise<boolean> => {
  const profile = await getProfile();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("host_id", profile.id);
  if (error) throw error;
  return (count ?? 0) > 0;
});

/** For the full-portal pages. Hosts without a match go to their application. */
export async function requireMatchedHost() {
  if (!(await hostHasMatch())) redirect("/host/application");
}

/** The Host's application (created on first visit), stages, and stage history. */
export const getHostApplicationBundle = cache(async () => {
  const supabase = await createClient();
  const { error: ensureError } = await supabase.rpc("ensure_my_host_application");
  if (ensureError) throw ensureError;

  const [app, stages, events] = await Promise.all([
    supabase.from("host_applications").select(HOST_APPLICATION_SELECT).single(),
    supabase.from("host_application_stages").select("*").order("sort_order"),
    supabase.from("host_application_stage_events").select("stage_key, occurred_at").order("occurred_at"),
  ]);
  for (const r of [app, stages, events]) if (r.error) throw r.error;

  const application = app.data as unknown as HostApplication;
  const stageList = (stages.data ?? []) as HostStage[];
  return {
    application,
    stages: stageList,
    events: (events.data ?? []) as HostStageEvent[],
    currentStage: stageList.find((s) => s.key === application.stage_key) ?? stageList[0],
  };
});

/**
 * The Joeys proposed on the Host's Match in Clarify (deal at Search, candidate_joeys), for Hosts who
 * aren't matched yet. A Clarify outage shows a note instead of breaking the page.
 */
export async function getCandidateJoeys(email: string): Promise<{ joeys: ClarifyJoey[]; note: string | null }> {
  // Local test Host only (never in production): made-up Joeys to see the cards with.
  const sample = sampleJoeysFor(email);
  if (sample) return { joeys: sample, note: null };
  try {
    const res = await getClarifyMatches(email);
    return res.configured ? { joeys: res.proposed, note: null } : { joeys: [], note: null };
  } catch (e) {
    console.error("[clarify] candidate Joeys failed", e);
    return { joeys: [], note: "We couldn't load the Joeys we've found for you just now. Please try again in a minute." };
  }
}

export type HomePhoto = { id: string; path: string; url: string };

/** The signed-in Host's home photos, oldest first, with signed URLs (their own folder). */
export async function getHomePhotos(): Promise<HomePhoto[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("host_home_photos").select("id, path").order("created_at");
  if (error) throw error;
  if (!data.length) return [];
  const signed = await supabase.storage.from("host-home-photos").createSignedUrls(data.map((p) => p.path), 60 * 60);
  if (signed.error) throw signed.error;
  const urlByPath = new Map(signed.data.map((s) => [s.path, s.signedUrl]));
  return data.flatMap((p) => {
    const url = urlByPath.get(p.path);
    return url ? [{ id: p.id, path: p.path, url }] : [];
  });
}

/**
 * For the Getting Started pages after the application (Your Household, References, the HSA): Hosts
 * who are matched go to the full portal, and Hosts who haven't reached Getting to Know You go back.
 */
export async function requireOpenHostApplication() {
  if (await hostHasMatch()) redirect("/host");
  const bundle = await getHostApplicationBundle();
  if (!hostServicesOpen(bundle.application, bundle.stages)) redirect("/host/application");
  return bundle;
}
