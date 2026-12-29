import { describe, expect, it } from "vitest";
import { sitemapEntries } from "../app/sitemap";
import { BUNDLED_PUBLIC_CONTENT_SNAPSHOT } from "../lib/seed-snapshot";
import { alternatesForPage, canIndexPage, integrationsForPage } from "../lib/content-presentation";

describe("public sitemap", () => {
  it("honors a published snapshot without the directory and ignores legacy Beta index flags", () => {
    const snapshot = structuredClone(BUNDLED_PUBLIC_CONTENT_SNAPSHOT);
    snapshot.pages = snapshot.pages.filter(page => page.pageId !== "page_platforms");
    snapshot.siteIntegrations = {googleAnalyticsMeasurementId:"G-ABC12345",googleAdsensePublisherId:"ca-pub-1234567890123456"};
    for (const page of snapshot.pages) {
      if (page.pageType === "platform" && page.platform !== "tiktok") {
        page.seo.indexable = page.seo.includeInSitemap = true;
        expect(canIndexPage(page)).toBe(false);
        expect(alternatesForPage(snapshot,page)).toEqual({});
      }
      expect(integrationsForPage(snapshot,page)).toEqual({googleAnalyticsMeasurementId:"G-ABC12345",googleAdsensePublisherId:null});
    }
    const entries = sitemapEntries(snapshot,"https://www.tikdd.cc");
    expect(entries).toHaveLength(18);
    expect(entries.every(e => /^https:\/\/www\.tikdd\.cc\/[^/]+(\/tiktok-downloader)?$/.test(e.url))).toBe(true);
  });

  it("emits canonical absolute URLs for every indexable localized platform page", () => {
    const entries = sitemapEntries(BUNDLED_PUBLIC_CONTENT_SNAPSHOT, "https://www.tikdd.cc/path-is-ignored");
    expect(entries).toHaveLength(27);
    expect(new Set(entries.map((entry) => entry.url)).size).toBe(entries.length);
    expect(entries.every((entry) => entry.url.startsWith("https://www.tikdd.cc/"))).toBe(true);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/es/instagram-downloader")).toBe(false);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/en/youtube-downloader")).toBe(false);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/ja/xhamster-downloader")).toBe(false);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/en/dailymotion-downloader")).toBe(false);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/en/tiktok-downloader")).toBe(true);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/ja/platforms")).toBe(true);
    expect(entries.some((entry) => /\/(faq|help|privacy|terms)$/.test(entry.url))).toBe(false);
    expect(entries.some((entry) => entry.url === "https://www.tikdd.cc/fr/vimeo-downloader")).toBe(false);
    const tiktok = entries.find((entry) => entry.url === "https://www.tikdd.cc/fr/tiktok-downloader");
    expect(tiktok?.alternates?.languages).toMatchObject({
      en: "https://www.tikdd.cc/en/tiktok-downloader",
      fr: "https://www.tikdd.cc/fr/tiktok-downloader",
      ja: "https://www.tikdd.cc/ja/tiktok-downloader",
      "x-default": "https://www.tikdd.cc/en/tiktok-downloader"
    });
    expect(tiktok).not.toHaveProperty("priority");
    expect(tiktok).not.toHaveProperty("changeFrequency");
  });
});
