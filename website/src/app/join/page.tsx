import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CallButton from "@/components/CallButton";
import JoinForm from "@/components/JoinForm";
import { CATEGORIES } from "@/lib/offerings";

export const metadata: Metadata = {
  title: "Join the Gym, Memberships in Ayat, Addis Ababa",
  description:
    "Become a member of Elevate Gym, the biggest gym in Ethiopia and East Africa. Open 24/7 at Mount Moriah Mall in Ayat, near Semit, CMC and Tafo.",
  alternates: { canonical: "/join" },
};

// /join?interest=combat&offering=Muay%20Thai (from "Book now" on /offerings) shows that
// offering in place of the interest pills. Only names that exist in the category are
// accepted.
// Reading searchParams is request-time data, so this streams in under <Suspense>.
async function PreselectedJoinForm({
  searchParams,
}: {
  searchParams: PageProps<"/join">["searchParams"];
}) {
  const { interest, offering } = await searchParams;
  const category = CATEGORIES.find((c) => c.id === interest);
  if (!category) return <JoinForm />;

  const item = category.items.find((i) => i.name === offering);
  return (
    <JoinForm
      selection={{
        label: item?.name ?? category.title,
        value: item ? `${item.name} (${category.title})` : category.title,
        categoryTitle: category.title,
      }}
    />
  );
}

export default function JoinPage(props: PageProps<"/join">) {
  return (
    <main>
      <Header />

      <section className="relative flex min-h-svh items-center overflow-hidden px-6 py-32 md:px-12">
        {/* Soft brand glow behind the form */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[820px] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/10 blur-[120px]"
        />

        <div className="relative mx-auto w-full max-w-3xl text-center">
          <h1 className="rise text-4xl font-semibold tracking-tight sm:text-5xl">
            Join Elevate.
          </h1>
          <p
            className="rise mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-white/65 sm:text-base"
            style={{ animationDelay: "100ms" }}
          >
            The quickest way is to call us. Or leave your name and number, and we&apos;ll call you.
          </p>

          <div className="rise mt-8" style={{ animationDelay: "150ms" }}>
            <CallButton size="lg" />
          </div>

          <div className="rise mt-10" style={{ animationDelay: "200ms" }}>
            <Suspense fallback={<JoinForm />}>
              <PreselectedJoinForm searchParams={props.searchParams} />
            </Suspense>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
