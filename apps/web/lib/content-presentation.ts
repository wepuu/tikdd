import type { PublishedContentSnapshot } from "@tikdd/admin-contracts";
import { listPlatformDefinitions } from "@tikdd/platform";
import { getCopy, isLocale, type SiteCopy } from "./copy";

type PublishedPage = PublishedContentSnapshot["pages"][number];

const stable = new Set<string>(listPlatformDefinitions().filter(item => item.status === "stable").map(item => item.id));

/** Older snapshots can still contain affirmative flags for experimental pages. */
export function canIndexPage(page: PublishedPage): boolean {
  return page.seo.indexable && (page.pageType !== "platform" || stable.has(page.platform ?? ""));
}

/** Ad eligibility is reviewed independently from indexing. No downloader is approved. */
const adReviewedPages = new Set<string>();
export function integrationsForPage(snapshot: PublishedContentSnapshot, page: PublishedPage) {
  return {
    googleAnalyticsMeasurementId: snapshot.siteIntegrations.googleAnalyticsMeasurementId,
    googleAdsensePublisherId: canIndexPage(page) && adReviewedPages.has(page.pageId)
      ? snapshot.siteIntegrations.googleAdsensePublisherId : null
  };
}

export function copyForPage(page: PublishedPage): SiteCopy {
  const base = structuredClone(getCopy(isLocale(page.locale) ? page.locale : "en"));
  if (page.content.template !== "homepage") return base;
  // The public Beta copy is release-owned while Admin remains off. This also prevents a
  // previously published homepage snapshot from restoring the removed submission gate.
  return base;
}

export function alternatesForPage(snapshot: PublishedContentSnapshot, page: PublishedPage) {
  if (!canIndexPage(page)) return {};
  const group = snapshot.pages.filter((candidate) => candidate.pageId === page.pageId && canIndexPage(candidate));
  const languages = Object.fromEntries(group.map((candidate) => [candidate.locale, `/${candidate.locale}${candidate.seo.localPath === "/" ? "" : candidate.seo.localPath}`]));
  const fallback = snapshot.locales.find((locale) => locale.isDefault);
  const fallbackPage = fallback && group.find((candidate) => candidate.locale === fallback.locale);
  return { ...languages, ...(fallbackPage ? { "x-default": `/${fallbackPage.locale}${fallbackPage.seo.localPath === "/" ? "" : fallbackPage.seo.localPath}` } : {}) };
}
