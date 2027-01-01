/** The demo site's galleries, album page and posts. */
import fs from "node:fs";
import path from "node:path";

import { fileOf, sizeOf } from "./pictures.mjs";

/** The keys are the kinds of picture that pictures.mjs can draw. `cover` counts from 1. */
export const SETS = {
	fjord: { title: "Norway by boat", text: "Ten days along the fjords in a small sailing boat, from the first village to the last night crossing.", cover: 9, columns: 4, captions: ["Fishing village at dusk", "Moon over the peaks", "First sail of the day", "Clear morning", "Harbour lights", "Sailing by moonlight", "Snow on the far ridge", "The narrow part", "Heading home", "Blue hour", "Still water", "Under the big wall", "The village from the ferry", "Stars over the ridge", "Light wind", "Low sun", "Last evening", "Night crossing"] },
	desert: { title: "Desert road trip", text: "Two weeks, one car and not much shade.", cover: 3, columns: 3, captions: ["Road into the dusk", "Cactus country", "Heading west", "Golden hour", "Mile 212", "Midday heat", "The long climb", "Dust in the air", "After sunset", "Red hills", "No one for miles", "Camp for the night"] },
	city: { title: "City lights", text: "The waterfront after dark, from three different piers.", cover: 1, columns: 3, captions: ["Last of the sunset", "From the north pier", "Moonrise", "Across the bay", "Two in the morning", "Offices still open", "Red sky", "Full moon", "The old quarter", "Evening ferry", "Clear night", "Before the rain"] },
	forest: { title: "Autumn in the hills", text: "Every weekend in October, from the first colour to bare branches.", cover: 4, columns: 3, captions: ["First colour", "Morning fog", "Up on the ridge", "Low sun", "Rain coming", "Halfway round", "Late afternoon", "Down in the valley", "Pines and birches", "Peak week", "Quiet trail", "Last walk"] },
};

export const LAYOUTS = ["justified", "masonry", "grid", "fit"];

const paragraph = (key, text) => ({
	_type: "block",
	_key: key,
	style: "normal",
	markDefs: [],
	children: [{ _type: "span", _key: "s", text, marks: [] }],
});

/** `api(path, method, body)` calls EmDash as a signed-in admin. */
export async function addContent(api, pictures) {
	const publish = async (collection, title, content) => {
		const { item } = await api(`content/${collection}`, "POST", { data: { title, content } });
		await api(`content/${collection}/${item.id}/publish`, "POST", {});
		return item.id;
	};

	const images = {};
	for (const [kind, set] of Object.entries(SETS)) {
		images[kind] = await Promise.all(
			set.captions.map(async (caption, i) => {
				const [width, height] = sizeOf(kind, i + 1);
				const name = fileOf(kind, i + 1);
				const form = new FormData();
				form.append("file", new File([fs.readFileSync(path.join(pictures, name))], name, { type: "image/jpeg" }));
				form.append("width", String(width));
				form.append("height", String(height));
				const { item } = await api("media", "POST", form);
				return {
					_type: "image",
					_key: `${kind}${i + 1}`,
					asset: { _type: "reference", _ref: item.id, url: item.url },
					alt: caption,
					caption,
					width,
					height,
				};
			}),
		);
	}

	const pages = {};
	for (const [kind, set] of Object.entries(SETS)) {
		pages[kind] = `pages:${await publish("pages", set.title, [
			{ _type: "gallery-wall-style", _key: "style", description: set.text, cover: `${kind}${set.cover}` },
			{ _type: "gallery", _key: kind, columns: set.columns, images: images[kind] },
		])}`;
	}
	await publish("pages", "Galleries", [
		{ _type: "gallery-wall-album", _key: "album", columns: 4, galleries: Object.values(pages).map((page) => ({ page })) },
	]);
	await publish("posts", "Ten days on the fjords", [
		paragraph(
			"before",
			"We picked up the boat on a grey Monday and gave ourselves ten days to reach the last village on the map. The plan was simple: sail in the mornings, tie up early, and walk as high as our legs would let us.",
		),
		{ _type: "gallery-wall-embed", _key: "trip", gallery: pages.fjord, show: "preview", count: 9 },
		paragraph("after", "The wind had other ideas, so we did most of the good miles at night."),
	]);
	for (const layout of LAYOUTS) {
		await publish("posts", `Layout ${layout}`, [
			{ _type: "gallery-wall-style", _key: "style", layout, captions: "hidden" },
			{ _type: "gallery", _key: layout, columns: 4, images: [...images.fjord, ...images.desert] },
		]);
	}
}
