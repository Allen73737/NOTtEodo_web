import type { Metadata } from "next";
import Link from "next/link";
import { CollectionJsonLd, Breadcrumbs } from "@/components/site/JsonLd";
import { PageHeader } from "@/components/site/PageHeader";
import { ReadBadge } from "@/components/site/ReadMemory";
import { guides } from "@/content/guides";

export const metadata: Metadata = { title: "Guides", description: "Step-by-step NOTtEodo guides: move to a new Android phone, plan a trip with a packing list and shared bill, and build a habit that sticks.", alternates: { canonical: "/guides" } };

export default function GuidesPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Guides", path: "/guides" }]} />
      <CollectionJsonLd
        name="NOTtEodo Guides"
        description="Step-by-step guides for getting the most out of NOTtEodo."
        path="/guides"
        items={guides.map((g) => ({ name: g.title, path: `/guides/${g.slug}`, description: g.lede }))}
      />
      <PageHeader eyebrow="Guides" title="Step by step." italic={["step."]}>
        <ReadBadge paths={guides.map((g) => `/guides/${g.slug}`)} mode="count" />
      </PageHeader>
      <section className="wrap grid-auto page-body">
        {guides.map((g) => (
          <Link key={g.slug} href={`/guides/${g.slug}`} className="card pad sheen pressable" style={{ textDecoration: "none" }}>
            <p className="t-label row" style={{ margin: 0, justifyContent: "space-between" }}>
              {g.steps.length} steps
              <ReadBadge paths={[`/guides/${g.slug}`]} mode="one" />
            </p>
            <p className="t-h3" style={{ margin: "8px 0" }}>{g.title}</p>
            <p className="muted" style={{ margin: 0 }}>{g.lede}</p>
          </Link>
        ))}
      </section>
    </>
  );
}
