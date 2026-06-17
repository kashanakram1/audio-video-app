import type { Metadata } from "next";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: formTypes } = await supabase
    .from("form_types")
    .select("id, slug, name, description, is_active")
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  const cards = await Promise.all(
    (formTypes ?? []).map(async (ft) => {
      const [{ count: total }, { count: pending }] = await Promise.all([
        supabase.from("form_submissions").select("id", { count: "exact", head: true }).eq("form_type_id", ft.id),
        supabase
          .from("form_submissions")
          .select("id", { count: "exact", head: true })
          .eq("form_type_id", ft.id)
          .eq("status", "pending"),
      ]);
      return { ...ft, total: total ?? 0, pending: pending ?? 0 };
    }),
  );

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy">Forms</h1>
      <p className="mt-1 text-navy-soft">Choose a form to review its submissions.</p>

      {cards.length === 0 ? (
        <p className="mt-8 rounded-card border border-line bg-white p-6 text-navy-soft">
          No active forms yet.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((ft) => (
            <Link
              key={ft.id}
              href={`/submissions/${ft.slug}`}
              className="group rounded-card border border-line bg-white p-5 shadow-sm transition-all hover:border-brand hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <h2 className="text-lg font-bold text-navy group-hover:text-brand">{ft.name}</h2>
                {ft.pending > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    {ft.pending} new
                  </span>
                )}
              </div>
              {ft.description && <p className="mt-1.5 text-sm text-navy-soft">{ft.description}</p>}
              <p className="mt-4 text-sm font-semibold text-navy">
                {ft.total} submission{ft.total === 1 ? "" : "s"} →
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
