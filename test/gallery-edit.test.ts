import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// The source uses the .js names its bundler expects
registerHooks({
	resolve: (name, context, next) => next(name.startsWith("./") ? name.replace(/\.js$/, ".ts") : name, context),
});
const { imageFromMedia, inOrder, isOutdated, lookOf, moveItems, replaceGallery, setInAlbum, sortAlbum, sortImages, withKeys } = await import("../src/gallery-edit.ts");

const list = (...keys: string[]) => keys.map((_key) => ({ _key }));
const keys = (images: Array<{ _key?: string }>) => images.map((image) => image._key).join("");

test("moving pictures", () => {
	const images = list("a", "b", "c", "d", "e");
	assert.equal(keys(moveItems(images, new Set(["a"]), 3)), "bcade");
	assert.equal(keys(moveItems(images, new Set(["e"]), 0)), "eabcd");
	assert.equal(keys(moveItems(images, new Set(["b", "d"]), 5)), "acebd");
	assert.equal(keys(moveItems(images, new Set(["b", "d"]), 0)), "bdace");
	assert.equal(keys(moveItems(images, new Set(["b", "c"]), 2)), "abcde");
});

test("sorting is by caption, with numbers in order", () => {
	const sorted = sortImages([{ caption: "10. x" }, { alt: "2. x" }, { caption: "1. x" }]);
	assert.deepEqual(sorted.map((image) => image.caption ?? image.alt), ["1. x", "2. x", "10. x"]);
});

test("only a newer version of the page counts as outdated", () => {
	assert.equal(isOutdated({ code: "CONFLICT", message: "Content has been modified since last read (version conflict)" }), true);
	assert.equal(isOutdated({ code: "CONFLICT", message: "Revision precondition did not match" }), true);
	assert.equal(isOutdated({ code: "CONFLICT", message: "Unique constraint violation" }), false);
	assert.equal(isOutdated({ code: "ENTRY_LOCKED", message: "Locked" }), false);
	assert.equal(isOutdated(undefined), false);
});

test("missing and repeated keys are replaced", () => {
	const fixed = withKeys([{ _key: "a" }, { _key: "a" }, {}]);
	assert.equal(fixed[0]!._key, "a");
	assert.equal(new Set(fixed.map((image) => image._key)).size, 3);
});

test("a gallery keeps the rest of its page", () => {
	const page = [{ _type: "block", _key: "1" }, { _type: "gallery-wall-style", _key: "s", layout: "grid" }, { _type: "gallery", _key: "g" }, { _type: "block", _key: "2" }];
	const gallery = { _type: "gallery", _key: "g", columns: 4 };
	assert.deepEqual(lookOf(page, 2), { layout: "grid" });
	assert.deepEqual(replaceGallery(page, 2, gallery, { layout: "fit" }), [page[0], { _type: "gallery-wall-style", _key: "s", layout: "fit" }, gallery, page[3]]);
	assert.deepEqual(replaceGallery(page, 2, gallery, { layout: "default" }), [page[0], gallery, page[3]]);
	assert.equal(replaceGallery([page[0]!, page[3]!], -1, gallery, { gap: "none" }).length, 4);
});

test("albums", () => {
	const page = [{ _type: "block", _key: "x" }, { _type: "gallery-wall-album", _key: "a", galleries: [{ page: "pages:1", title: "Kept" }] }];
	const added = setInAlbum(page, "a", 1, "pages:2", true);
	assert.deepEqual(added[1]!.galleries, [{ page: "pages:1", title: "Kept" }, { page: "pages:2" }]);
	assert.equal(setInAlbum(added, "a", 1, "pages:2", true)[1], added[1]);
	assert.deepEqual(setInAlbum(added, undefined, 1, "pages:1", false)[1]!.galleries, [{ page: "pages:2" }]);
});

test("a picture from the media library", () => {
	const image = imageFromMedia({ id: "m", url: "/m.png", width: 4, height: 3, alt: null, caption: "C" });
	assert.deepEqual({ ...image, _key: "" }, {
		_type: "image", _key: "", asset: { _type: "reference", _ref: "m", url: "/m.png" }, alt: "", caption: "C", width: 4, height: 3,
	});
});

test("a saved order, with new galleries last", () => {
	const by = (key: string) => key;
	assert.deepEqual(inOrder(["n1", "a", "n2", "b"], ["b", "gone", "a"], by), ["b", "a", "n1", "n2"]);
	assert.deepEqual(inOrder(["x", "y"], [], by), ["x", "y"]);
});

test("sorting an album keeps its titles, covers and unknown pages", () => {
	const page = [{ _type: "block", _key: "x" }, { _type: "gallery-wall-album", _key: "a", columns: 3, galleries: [{ page: "p:1", title: "One" }, { page: "p:lost" }, { page: "p:2", cover: "/c.png" }] }];
	const sorted = sortAlbum(page, "a", 1, ["p:2", "p:9", "p:1"]);
	assert.equal(sorted[0], page[0]);
	assert.deepEqual(sorted[1], { ...page[1], galleries: [{ page: "p:2", cover: "/c.png" }, { page: "p:1", title: "One" }, { page: "p:lost" }] });
});

test("a description and cover are kept with their gallery", async () => {
	const { coverOf, detailsIn, pageDetails } = await import("../src/options.ts");
	const images = ["a", "b", "c"].map((_key) => ({ _key, asset: { url: _key } }));
	const text = { _type: "block", _key: "1" };
	const gallery = { _type: "gallery", _key: "g", images };
	const added = replaceGallery([text, gallery], 1, gallery, {}, { description: "  Two\nlines ", cover: "b" });
	assert.equal(added.length, 3);
	assert.deepEqual(detailsIn(added[1]), { description: "Two\nlines", cover: "b" });
	assert.deepEqual(detailsIn(added[2]), {});
	assert.deepEqual(pageDetails(added), { description: "Two\nlines", cover: images[1] });

	// Another gallery first: its picture isn't used when a later gallery has a chosen cover
	assert.equal(pageDetails([{ ...gallery, images: [images[2]] }, ...added]).cover, images[1]);
	assert.equal(pageDetails([gallery]).cover, images[0]);
	assert.deepEqual(pageDetails("text"), {});

	// Nothing left to say removes the block, and a removed picture can't stay the cover
	assert.deepEqual(replaceGallery(added, 2, gallery, {}, { description: " " }), [text, gallery]);
	assert.deepEqual(replaceGallery(added, 2, { ...gallery, images: [images[0]] }, {}, { cover: "b" }).length, 2);
	assert.equal(replaceGallery(added, 2, gallery, { layout: "fit" }, {})[1]!._key, added[1]!._key);
	assert.equal(coverOf(images, "gone"), images[0]);
	assert.equal(coverOf([]), undefined);
});

test("a gallery shown elsewhere keeps its look, without its description", async () => {
	const { galleriesIn, previewCount } = await import("../src/options.ts");
	const image = { _key: "a", asset: { url: "/a" } };
	const styled = { _type: "gallery", _key: "g", columns: 4, images: [image, null] };
	const found = galleriesIn([
		{ _type: "gallery-wall-style", layout: "fit", description: "Text", cover: "a" },
		styled,
		{ _type: "gallery", images: [] },
		{ _type: "gallery-wall-embed", gallery: "pages:1" },
		{ _type: "gallery", _key: "h", images: [image] },
	]);
	assert.deepEqual(found, [
		{ style: { layout: "fit" }, gallery: { ...styled, images: [image] } },
		{ style: {}, gallery: { _type: "gallery", _key: "h", images: [image] } },
	]);
	assert.deepEqual(galleriesIn(null), []);
	assert.deepEqual([undefined, 0, 2.7, "3"].map(previewCount), [6, 6, 2, 6]);
});
