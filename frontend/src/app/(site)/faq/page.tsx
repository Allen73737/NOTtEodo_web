import type { Metadata } from "next";
import { FaqExplorer } from "@/components/site/FaqExplorer";
import { Helpful } from "@/components/site/Helpful";
import { Breadcrumbs } from "@/components/site/JsonLd";
import { PageHeader } from "@/components/site/PageHeader";
import { CORE_FAQS } from "@/content/faqs";
import guide from "@/content/generated/app_guide.json";
import { getFaqOverrides } from "@/lib/platform";
import { pageSocial } from "@/lib/seo";

const TITLE = "Frequently asked questions";
const DESCRIPTION =
  "Quick answers about NOTtEodo: privacy, accounts, sync, Nodo AI, place reminders, automations, widgets, backups, price and deleting your data.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...pageSocial({ title: TITLE, description: DESCRIPTION, path: "/faq" }),
};
export const revalidate = 3600;

export default async function FaqPage() {
  const extra = await getFaqOverrides();
  const items = [...CORE_FAQS, ...extra.map((f) => ({ q: f.question, a: f.answer_md, help: f.section ?? undefined }))];
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ name: "FAQ", path: "/faq" }]} />
      <PageHeader eyebrow="FAQ" title="Short answers." italic={["answers."]} lede="The longer versions live in the help centre." />
      <section className="prose-wrap legal__body">
        <FaqExplorer items={items} guideSections={guide.sections} />
        <Helpful />
      </section>
    </>
  );
}
