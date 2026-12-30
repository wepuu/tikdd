import { DownloadSimpleIcon, ShieldCheckIcon, SparkleIcon } from "@phosphor-icons/react/dist/ssr";
import type { PublishedContentSnapshot } from "@tikdd/admin-contracts";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ResolveForm } from "../../../components/resolve-form";
import { alternatesForPage, canIndexPage, copyForPage, integrationsForPage } from "../../../lib/content-presentation";
import { SiteIntegrations } from "../../../components/site-integrations";
import type { SiteCopy } from "../../../lib/copy";
import { pageMetadataCopy } from "../../../lib/page-metadata";
import { findPublishedPage, findPublishedRedirect, getPublishedSnapshot, localizedPath, resolvePublishedLocale } from "../../../lib/published-content";
import { GEO_SOURCE_LINKS, geoSourceLabel } from "../../../lib/geo-content";
import { buildStructuredData, serializeStructuredData } from "../../../lib/structured-data";

export const dynamicParams = true;
export const dynamic = "force-dynamic";
const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
type RouteParams = { locale: string; slug?: string[] };

export async function generateMetadata({ params }: { params: Promise<RouteParams> }): Promise<Metadata> {
  const route = await params;
  const snapshot = await getPublishedSnapshot();
  const page = findPublishedPage(snapshot, route.locale, route.slug ?? []);
  if (!page) return { robots: { index: false, follow: false } };
  const canonical = localizedPath(page.locale, page.seo.localPath);
  const metadata = pageMetadataCopy(snapshot, page);
  const languages = alternatesForPage(snapshot, page);
  const index = canIndexPage(page);
  return {
    metadataBase: new URL(siteUrl), title: metadata.title, description: metadata.description,
    alternates: { canonical, ...(Object.keys(languages).length ? { languages } : {}) }, robots: { index, follow: index },
    openGraph: { type: "website", locale: page.locale.replace("-", "_"), title: metadata.socialTitle, description: metadata.socialDescription, url: canonical, siteName: metadata.siteName },
    ...(page.pageType === "homepage" && snapshot.siteIntegrations.googleAdsensePublisherId
      ? { other: { "google-adsense-account": snapshot.siteIntegrations.googleAdsensePublisherId } }
      : {})
  };
}

function Brand({ locale,siteName="TikDD" }: { locale: string;siteName?:string|undefined }) { return <a className="brand" href={`/${locale}`} aria-label={`${siteName} home`}><span className="brand-mark" aria-hidden="true"><DownloadSimpleIcon size={22} weight="bold" /></span><span className="brand-word">{siteName}</span></a>; }

function StructuredPage({ page, copy, snapshot }: { page: NonNullable<ReturnType<typeof findPublishedPage>>; copy: SiteCopy; snapshot: PublishedContentSnapshot }) {
  const content = page.content;
  if (page.pageId === "page_platforms" && content.template === "guide") {
    const platformPages = snapshot.pages
      .filter((candidate) => candidate.locale === page.locale && candidate.pageType === "platform" && canIndexPage(candidate))
      .sort((left, right) => (left.content.template === "platform" ? left.content.title : "").localeCompare(right.content.template === "platform" ? right.content.title : ""));
    return <section className="published-document platform-directory"><h1>{content.title}</h1><p>{content.introduction}</p><ul>{platformPages.map((candidate) => <li key={candidate.pageId}><a href={localizedPath(candidate.locale, candidate.seo.localPath)}>{candidate.content.template === "platform" ? candidate.content.title : candidate.pageId}</a></li>)}</ul></section>;
  }
  if (content.template === "guide" || content.template === "legal") return <section className="published-document"><h1>{content.title}</h1><p>{content.template === "guide" ? content.introduction : content.summary}</p>{content.sections.map((section) => <section key={section.id} id={section.id}><h2>{section.heading}</h2><p>{section.bodyMarkdown}</p></section>)}</section>;
  if (content.template === "faq") return <section className="published-document"><h1>{content.title}</h1><p>{content.introduction}</p>{content.items.map((item) => <details key={item.question}><summary>{item.question}</summary><p>{item.answerMarkdown}</p></details>)}</section>;
  if (content.template === "platform") {
    const howItWorksLabel = copy.page.howItWorks;
    const faqLabel = copy.page.faq;
    const answerLabel = copy.page.directAnswer;
    const sourceLabel = copy.page.sources;
    const reviewedLabel = copy.page.lastReviewed;
    return <div className="platform-page">
      <section className="published-document platform-intro">
        <p className="hero-badge">{content.eyebrow}</p>
        <h1>{content.title}</h1>
        <p>{content.introduction}</p>
      </section>
      <div className="platform-resolver"><ResolveForm copy={copy.form} featureLabel={copy.nav.features} features={copy.features} process={copy.process} supported={copy.supported} locale={page.locale} pageType="platform" /></div>
      <section className="published-document platform-details">
        {content.geo ? <section className="geo-answer" aria-labelledby="geo-answer-title">
          <h2 id="geo-answer-title">{answerLabel}</h2>
          <p>{content.geo.directAnswer}</p>
          {content.geo.reviewedAt ? <small>{reviewedLabel}: {new Intl.DateTimeFormat(page.locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(content.geo.reviewedAt))}</small> : null}
          {content.geo.sourceRefs.length ? <div className="geo-sources"><h3>{sourceLabel}</h3><ul>{content.geo.sourceRefs.map((sourceId) => <li key={sourceId}><a href={GEO_SOURCE_LINKS[sourceId].href} target="_blank" rel="noreferrer">{geoSourceLabel(sourceId, page.locale)}</a></li>)}</ul></div> : null}
        </section> : null}
        <h2>{howItWorksLabel}</h2>
        {content.howToSteps.map((step) => <section key={step.title}><h3>{step.title}</h3><p>{step.description}</p></section>)}
        <p>{content.limitationsMarkdown}</p>
        {content.faqItems.length ? <><h2>{faqLabel}</h2>{content.faqItems.map((item) => <details key={item.question}><summary>{item.question}</summary><p>{item.answerMarkdown}</p></details>)}</> : null}
      </section>
    </div>;
  }
  return null;
}

export default async function PublishedPageRoute({ params }: { params: Promise<RouteParams> }) {
  const route = await params;
  const snapshot = await getPublishedSnapshot();
  const locale = resolvePublishedLocale(snapshot, route.locale);
  if (!locale) notFound();
  const redirectPage = findPublishedRedirect(snapshot, route.locale, route.slug ?? []);
  if (redirectPage) redirect(localizedPath(redirectPage.locale, redirectPage.seo.localPath));
  const page = findPublishedPage(snapshot, route.locale, route.slug ?? []);
  if (!page) notFound();
  const copy = copyForPage(page);
  const shared = snapshot.sharedContent.find((item) => item.locale === locale.locale);
  const structuredData = buildStructuredData({ page, copy, siteName: shared?.siteName ?? "TikDD", siteUrl });
  return <div className="site-stage"><main className="app-canvas"><header className="site-header"><Brand locale={locale.locale} siteName={shared?.siteName} /><nav aria-label="Primary navigation"><a className="is-active" href={`/${locale.locale}`}>{shared?.navigationLabel ?? copy.nav.home}</a>{page.pageType === "homepage" && <><a href="#features">{copy.nav.features}</a><a href="#process">{copy.nav.process}</a><a href="#supported">{copy.nav.supported}</a><a href="#faq">{copy.nav.faq}</a></>}</nav><div className="header-actions"><details className="language-switch"><summary aria-label={copy.nav.language}>{locale.displayName}</summary><div>{snapshot.locales.map((item) => <a key={item.locale} className={item.locale === locale.locale ? "is-active" : ""} href={localizedPath(item.locale, snapshot.pages.find((candidate) => candidate.pageId === page.pageId && candidate.locale === item.locale)?.seo.localPath ?? "/")} hrefLang={item.locale} lang={item.locale}>{item.displayName}</a>)}</div></details>{(page.pageType === "homepage" || page.pageType === "platform") && <a className="header-cta" href="#resolver">{copy.form.action}</a>}</div></header>
  <SiteIntegrations integrations={integrationsForPage(snapshot,page)} />
  {structuredData ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeStructuredData(structuredData) }} /> : null}
  {page.content.template === "homepage" ? <section className="hero" id="home" aria-labelledby="hero-title"><div className="hero-copy"><p className="hero-badge"><SparkleIcon size={17} weight="fill" aria-hidden="true" />{copy.hero.badge}</p><h1 id="hero-title">{copy.hero.lead}{copy.hero.accent}{copy.hero.tail}</h1><p className="hero-description">{copy.hero.description}</p></div><ResolveForm copy={copy.form} featureLabel={copy.nav.features} features={copy.features} process={copy.process} supported={copy.supported} locale={page.locale} pageType="homepage" /><section className="lower-grid" id="faq"><div className="faq-card"><h2>{copy.faq.title}</h2><div className="faq-list">{copy.faq.items.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></div><div className="trust-card" id="about"><span className="trust-orb" aria-hidden="true"><ShieldCheckIcon size={42} weight="duotone" /></span><h2>{copy.trust.title}</h2><strong>{copy.trust.labels}</strong><p>{copy.trust.description}</p></div></section></section> : <StructuredPage page={page} copy={copy} snapshot={snapshot} />}
  <footer><Brand locale={locale.locale} siteName={shared?.siteName} /><p>{copy.legal}</p><span>{shared?.footerTagline} · © {new Date().getUTCFullYear()} {shared?.siteName ?? "TikDD"}</span></footer></main></div>;
}
