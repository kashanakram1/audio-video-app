import { redirect } from "next/navigation";

// The public entry point for this sub-site is the testimonial form.
export default function Home() {
  redirect("/recordatestimonial");
}
