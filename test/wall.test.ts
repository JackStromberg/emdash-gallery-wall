import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// The source uses the .js names its bundler expects
registerHooks({
	resolve: (name, context, next) => next(name.startsWith("./") ? name.replace(/\.js$/, ".ts") : name, context),
});
const { galleryFrom, pictureFrom } = await import("../src/wall.ts");
const { galleryImages } = await import("../src/options.ts");

const photo = { id: "01A", provider: "local", alt: "A barn", width: 1200, height: 800, focalX: 0.2, meta: { storageKey: "01A.jpg" } };
const shown = (images: unknown) => galleryImages([galleryFrom({ images: images as object[] }).node]);

test("image values and repeater rows show the same picture", () => {
	const [plain] = shown([photo]);
	const [row] = shown([{ title: "Front", photo }]);
	assert.deepEqual(plain, row);
	assert.equal(plain!.asset!.url, "/_emdash/api/media/file/01A.jpg");
	assert.deepEqual([plain!.alt, plain!.width, plain!.height, plain!.focalX], ["A barn", 1200, 800, 0.2]);
});

test("captions and alt text", () => {
	assert.equal(pictureFrom({ photo: { ...photo, caption: "From the library" }, caption: "From the row" })!.caption, "From the row");
	assert.equal(pictureFrom({ photo: { ...photo, caption: "From the library" }, caption: "" })!.caption, "From the library");
	assert.equal(pictureFrom(photo)!.caption, undefined);
	assert.equal(pictureFrom({ photo: { ...photo, alt: "" }, alt: "From the row" })!.alt, "From the row");
});

test("a row shows its first image, even when the row has an id", () => {
	assert.equal(pictureFrom({ id: "lot-7", before: null, photo, after: { ...photo, id: "01B" } })!.asset!.id, "01A");
});

test("a dark variant isn't mistaken for a row's picture", () => {
	assert.equal(pictureFrom({ ...photo, darkVariant: { id: "01DARK" } })!.asset!.id, "01A");
});

test("pictures from a Gallery block work too", () => {
	const image = { _type: "image", _key: "k", asset: { _ref: "01A" }, caption: "Kept" };
	assert.deepEqual(pictureFrom(image), image);
});

test("anything without a picture is left out", () => {
	for (const images of [undefined, null, [], "text", {}]) assert.deepEqual(shown(images), []);
	assert.equal(shown([null, undefined, {}, [], "x", { photo: null, caption: "No picture" }, { id: "" }, photo]).length, 1);
});

test("two galleries on a page don't share links to their pictures", () => {
	const keys = (id?: string) => galleryFrom({ images: [photo, photo], id }).node.images.map((image) => image._key);
	assert.deepEqual(keys("front"), ["front-1", "front-2"]);
	assert.deepEqual(keys("floor plans!"), ["floorplans-1", "floorplans-2"]);
	assert.deepEqual(keys(), ["wall-1", "wall-2"]);
});

test("only what the theme sets replaces the site's settings", () => {
	assert.deepEqual(galleryFrom({ images: [photo] }).look, {});
	assert.deepEqual(galleryFrom({ images: [photo], layout: "grid", shape: "4-3", gap: "none", captions: "hidden", viewer: false }).look, {
		layout: "grid",
		shape: "4-3",
		gap: "none",
		captions: "hidden",
		viewer: "off",
	});
	assert.deepEqual(galleryFrom({ images: [photo], viewer: true }).look, { viewer: "on" });
	assert.deepEqual(galleryFrom({ images: [photo], layout: "carousel" as "grid" }).look, {});
	const { node, perPage } = galleryFrom({ images: [photo], columns: 4, perPage: 0 });
	assert.deepEqual([node.columns, perPage], [4, 0]);
});
