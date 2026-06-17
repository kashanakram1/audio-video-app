import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/admin/AdminHeader";

// Guards every admin route. The proxy also gates these paths; this is
// defense-in-depth and gives us the user for the header.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <>
      <AdminHeader email={user.email} />
      <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">{children}</div>
    </>
  );
}
