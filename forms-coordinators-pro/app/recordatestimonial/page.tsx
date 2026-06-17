import type { Metadata } from "next";
import { PublicHeader } from "@/components/brand/PublicHeader";
import { SiteFooter } from "@/components/brand/SiteFooter";
import { TestimonialForm } from "@/components/testimonial/TestimonialForm";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  title: "Record a Testimonial",
  description: "Record a short video or audio testimonial for The Coordinators.",
};

// Always read the current form type at request time.
export const dynamic = "force-dynamic";

const FORM_SLUG = "submit-a-testimonial";

export default async function RecordTestimonialPage() {
  const supabase = createSupabaseServiceClient();
  const { data: formType } = await supabase
    .from("form_types")
    .select("id, slug, name, is_active")
    .eq("slug", FORM_SLUG)
    .maybeSingle();

  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
        {/* Heading */}
        <div className="mb-8 text-center">
          <span className="inline-block rounded-full bg-brand-light px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand">
            Testimonial
          </span>
          <h1 className="mt-3 text-2xl font-extrabold leading-tight text-navy sm:text-3xl">
            Thank you for taking the time to record a testimonial. We really appreciate it.
          </h1>
        </div>

        {/* Instructions */}
        <div className="mb-8 rounded-card border border-line bg-white p-5 text-sm text-navy-soft shadow-sm">
          <ul className="space-y-2">
            <li className="flex gap-2">
              <span className="text-brand">●</span> Keep your video roughly{" "}
              <strong className="text-navy">30–90 seconds</strong> long.
            </li>
            <li className="flex gap-2">
              <span className="text-brand">●</span> If you’re on a smartphone, please record{" "}
              <strong className="text-navy">horizontally</strong>.
            </li>
            <li className="flex gap-2">
              <span className="text-brand">●</span> Relax and <strong className="text-navy">have fun</strong> with it!
            </li>
          </ul>
        </div>

        {!formType || !formType.is_active ? (
          <div className="rounded-card border border-amber-200 bg-amber-50 p-6 text-center text-amber-800">
            <p className="font-semibold">This form isn’t available right now.</p>
            <p className="mt-1 text-sm">
              Please check back soon, or contact The Coordinators if you believe this is an error.
            </p>
          </div>
        ) : (
          <TestimonialForm formTypeId={formType.id} formSlug={formType.slug} />
        )}
      </main>
      <SiteFooter />
    </>
  );
}
