import assert from "node:assert/strict";
import test from "node:test";

import { columnSteps, entryPath, galleryImages, knownLook, middleRatio, pageOf, ratioOf, siteLook, sitePath, slideshowOf, withMedia } from "../src/options.ts";

test("unknown and default choices are dropped", () => {
	assert.deepEqual(knownLook({ layout: "masonry", gap: "default", captions: 4, shape: "toString", other: "x" }), { layout: "masonry" });
	assert.deepEqual(knownLook(null), {});
});

test("saved settings win over the plugin's defaults", () => {
	assert.deepEqual(siteLook({ gap: "large", layout: "gone" }), {
		layout: "justified", shape: "square", gap: "large", captions: "below", viewer: "on",
	});
});

test("columns", () => {
	assert.deepEqual(columnSteps(5), { wide: 5, medium: 3, narrow: 2 });
	assert.deepEqual(columnSteps(1), { wide: 1, medium: 1, narrow: 1 });
	for (const odd of [undefined, 0, -2, 2.5, "4", NaN]) assert.equal(columnSteps(odd).wide, 3);
	assert.equal(columnSteps(500).wide, 12);
});

test("ratios", () => {
	assert.equal(ratioOf({ width: 640, height: 480 }), 1.333);
	assert.equal(ratioOf({ width: 640 }), undefined);
	assert.equal(middleRatio([undefined, 2, 1, 1.5]), 1.5);
	assert.equal(middleRatio([undefined]), 1.5);
});

test("page addresses", () => {
	const entry = { id: "01X", slug: "windows 95", date: "2026-02-03T00:00:00Z" };
	assert.equal(entryPath("/{slug}", "pages", entry), "/windows%2095");
	assert.equal(entryPath(null, "pages", entry), "/pages/windows%2095");
	assert.equal(entryPath("/{year}/{month}/{day}/{id}", "posts", entry), "/2026/02/03/01X");
	assert.equal(entryPath("/{year}/{slug}", "posts", { ...entry, date: null }), undefined);
});

test("links have the language's prefix", () => {
	const locales = ["en", "fr", { codes: ["pt-BR", "pt"], path: "br" }];
	const i18n = { defaultLocale: "en", locales };
	assert.equal(sitePath("/trip", "fr", {}), "/trip");
	assert.equal(sitePath("/trip", undefined, { i18n }), "/trip");
	assert.equal(sitePath("/trip", "en", { i18n }), "/trip");
	assert.equal(sitePath("/trip", "fr", { i18n }), "/fr/trip");
	assert.equal(sitePath("/trip", "pt-BR", { i18n }), "/br/trip");
	assert.equal(sitePath("/trip", "br", { i18n }), "/br/trip");
	assert.equal(sitePath("/trip", "de", { i18n }), undefined);
	assert.equal(sitePath("/trip", "en", { i18n: { ...i18n, routing: { prefixDefaultLocale: true } } }), "/en/trip");
	assert.equal(sitePath("/trip", "pt", { i18n: { defaultLocale: "pt-BR", locales } }), "/trip");
});

test("links follow the site's base and trailing slash settings", () => {
	assert.equal(sitePath("/trip", "en", { base: "/" }), "/trip");
	assert.equal(sitePath("/trip", "en", { base: "/blog" }), "/blog/trip");
	assert.equal(sitePath("/trip", "en", { base: "/blog/", trailingSlash: "always" }), "/blog/trip/");
	assert.equal(sitePath("/trip/", "en", { trailingSlash: "always" }), "/trip/");
	assert.equal(sitePath("/trip/", "en", { trailingSlash: "never" }), "/trip");
	assert.equal(sitePath("/trip/", "en", { trailingSlash: "ignore" }), "/trip/");
	assert.equal(sitePath("/", "en", { trailingSlash: "never" }), "/");
});

test("gallery pictures are found, and damaged ones skipped", () => {
	const image = { asset: { _ref: "a" } };
	assert.deepEqual(galleryImages([{ _type: "block" }, { _type: "gallery", images: [image, null, {}] }, null]), [image]);
	assert.deepEqual(galleryImages("text"), []);
});

test("pictures that keep their details with their media", () => {
	const asset = { provider: "local", id: "01M", alt: "A hill", width: 4, height: 3, meta: { storageKey: "a b.jpg" } };
	assert.deepEqual(withMedia({ _key: "k", asset }), {
		_key: "k", asset: { ...asset, url: "/_emdash/api/media/file/a%20b.jpg" }, alt: "A hill", width: 4, height: 3,
	});
	// What's set on the picture itself wins
	const own = withMedia({ asset: { ...asset, url: "/b.jpg" }, alt: "Mine", width: 8, height: 6 });
	assert.deepEqual([own.asset?.url, own.alt, own.width, own.height], ["/b.jpg", "Mine", 8, 6]);
	// Another provider's key isn't a file on this site
	assert.equal(withMedia({ asset: { ...asset, provider: "cloudflare-images" } }).asset?.url, undefined);
});

test("gallery pages", () => {
	assert.deepEqual(pageOf(193, 60, null), { current: 1, pages: 4, start: 0, end: 60 });
	assert.deepEqual(pageOf(193, 60, "4"), { current: 4, pages: 4, start: 180, end: 193 });
	assert.deepEqual(pageOf(193, 0, "3"), { current: 1, pages: 1, start: 0, end: 193 });
	assert.equal(pageOf(193, undefined, "99").current, 4);
	assert.equal(pageOf(193, "x", "-1").end, 60);
	assert.equal(pageOf(60, 60, "2").pages, 1);
	assert.deepEqual(pageOf(0, 60, "abc"), { current: 1, pages: 1, start: 0, end: 0 });
});

test("slideshow settings", () => {
	assert.equal(slideshowOf({}), 5);
	assert.equal(slideshowOf({ slideshow: true, slideshowSeconds: 8 }), 8);
	assert.equal(slideshowOf({ slideshow: false, slideshowSeconds: 8 }), undefined);
	for (const wrong of [0, -1, NaN, "8", null]) assert.equal(slideshowOf({ slideshowSeconds: wrong }), 5);
	assert.equal(slideshowOf({ slideshowSeconds: 500 }), 60);
});
