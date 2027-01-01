/** What each screenshot shows. Positions are in CSS pixels, in a window 1280 pixels wide. */
import path from "node:path";

import { LAYOUTS } from "./content.mjs";

export const WINDOW = { width: 1280, height: 900 };

/** Runs in the page before a screenshot: loads every picture and hides what isn't part of the plugin. */
const ready = (css = "", then = "") => `(async () => {
	const wait = (ms) => new Promise((done) => setTimeout(done, ms));
	const style = document.createElement("style");
	style.textContent = "* { scrollbar-width: none !important } " + ${JSON.stringify(css)};
	document.head.append(style);
	const load = async () => {
		for (const image of document.images) image.loading = "eager";
		await wait(300);
		const all = Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
		await Promise.race([all, wait(15000)]);
		await wait(300);
	};
	const find = async (selector, test = () => true) => {
		for (let i = 0; i < 100; i++) {
			const found = [...document.querySelectorAll(selector)].find(test);
			if (found) return found;
			await wait(200);
		}
		throw new Error("Not on the page: " + selector);
	};
	${then}
	await load();
	return true;
})()`;

// The demo theme puts the title beside the content. Above it, the pictures get the whole width.
const WIDE =
	".page__layout { display: block !important } .page__header { margin-bottom: 1rem } .page__body, .prose { max-width: none !important }";
const ALONE =
	".gallery-wall { position: fixed !important; inset: 0; z-index: 99999; width: 1280px; max-width: none !important; margin: 0 !important; overflow: hidden; background: #fff }";
const WELCOME = `await find(".gwa-card");
	await wait(1000);
	[...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Get Started")?.click();
	await wait(700);`;

/** `crop` is the top and bottom of the part to keep. */
export const SHOTS = [
	{ name: "gallery", path: "/pages/norway-by-boat", crop: [124, 900], prepare: ready(WIDE) },
	{
		name: "viewer",
		path: "/pages/norway-by-boat",
		prepare: ready(
			"",
			`await find(".gallery-wall[data-ready], .gallery-wall");
	await wait(1000);
	document.querySelectorAll(".gallery-wall__link")[8].click();
	await find(".gallery-wall-viewer[open]");
	// Visitors who use a mouse don't see the keyboard's focus ring
	document.activeElement.blur();
	await wait(1000);`,
		),
	},
	{ name: "album", path: "/pages/galleries", crop: [124, 600], prepare: ready(WIDE) },
	{
		name: "post",
		path: "/posts/ten-days-on-the-fjords",
		crop: [164, 900],
		prepare: ready(".post-widgets > * { visibility: hidden }"),
	},
	...LAYOUTS.map((layout) => ({
		name: `layout-${layout}`,
		path: `/posts/layout-${layout}`,
		prepare: ready(
			ALONE,
			`document.body.append(await find(".gallery-wall-style"), await find(".gallery-wall"));`,
		),
	})),
	{ name: "admin-galleries", admin: true, crop: [0, 450], prepare: ready("", WELCOME) },
	{
		name: "admin-gallery",
		admin: true,
		prepare: ready(
			"",
			`${WELCOME}
	(await find(".gwa-card", (card) => card.textContent.includes("Norway by boat"))).click();
	await find(".gwa-tile");`,
		),
	},
];

/** Visitors use 127.0.0.1 and the admin uses localhost, so signing in to one doesn't change the other. */
export const urlOf = (shot, port) =>
	shot.admin
		? `http://localhost:${port}/_emdash/api/setup/dev-bypass?content=0&redirect=/_emdash/admin/plugins/gallery-wall/`
		: `http://127.0.0.1:${port}${shot.path}`;

/** Crop the screenshots in `raw`, put the layouts side by side, and save them all in `docs`. */
export async function finishShots(sharp, find, docs, sheet) {
	const save = (image, name) => image.webp({ quality: 86 }).toFile(path.join(docs, `${name}.webp`));
	const names = [];
	for (const { name, crop = [0, WINDOW.height] } of SHOTS.filter((shot) => !shot.name.startsWith("layout-"))) {
		const { width, height } = await sharp(find(name)).metadata();
		const scale = width / WINDOW.width;
		const top = Math.round(crop[0] * scale);
		const bottom = Math.min(height, Math.round(crop[1] * scale));
		const cut = sharp(find(name)).extract({ left: 0, top, width, height: bottom - top });
		await save(cut.resize({ width: 1600, withoutEnlargement: true }), name);
		names.push(name);
	}

	const [width, height, gap, head] = [600, 420, 28, 46];
	const parts = await Promise.all(
		LAYOUTS.map(async (layout, i) => {
			const left = gap + (i % 2) * (width + gap);
			const top = Math.floor(i / 2) * (height + head);
			const label = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="${head}"><text y="33" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-weight="600" font-size="20" fill="#222">${layout[0].toUpperCase()}${layout.slice(1)}</text></svg>`;
			return [
				{ input: await sharp(find(`layout-${layout}`)).resize(width, height, { position: "top" }).toBuffer(), left, top: top + head },
				{ input: Buffer.from(label), left, top },
			];
		}),
	);
	const board = { width: width * 2 + gap * 3, height: (height + head) * 2 + gap, channels: 3, background: "#fff" };
	await save(sharp({ create: board }).composite(parts.flat()), "layouts");
	names.push("layouts");

	// All of them in one picture, to look over quickly
	const tiles = await Promise.all(
		names.map(async (name, i) => ({
			input: await sharp(path.join(docs, `${name}.webp`)).resize(590, 440, { fit: "inside" }).toBuffer(),
			left: (i % 3) * 600,
			top: Math.floor(i / 3) * 450,
		})),
	);
	await sharp({ create: { width: 1800, height: Math.ceil(names.length / 3) * 450, channels: 3, background: "#888" } })
		.composite(tiles)
		.jpeg()
		.toFile(sheet);
	return names;
}
