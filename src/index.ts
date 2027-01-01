/**
 * Gallery Wall for EmDash CMS.
 *
 * Adds a Galleries screen to the admin, changes how EmDash's own Gallery block looks on the site, and adds three blocks:
 * "Gallery style" (the look of the gallery right after it), "Album" (covers that link to gallery pages) and
 * "Existing gallery" (a gallery page's pictures, inside any page or post).
 */
import { definePlugin, definePluginRoute } from "emdash";
import type { ContentAccess, ContentItem, PluginDescriptor } from "emdash";
import { z } from "astro/zod";

import { version } from "../package.json";
import { inOrder } from "./gallery-edit.js";
import { originalUrl } from "./astro/media.js";
import {
	choicesOf,
	coverOf,
	DEFAULT_PER_PAGE,
	DEFAULT_PREVIEW,
	DEFAULT_SECONDS,
	detailsIn,
	galleryImages,
	LOOK,
	pageDetails,
	PLUGIN_ID,
} from "./options.js";
import type { LookKey } from "./options.js";

export interface GalleryWallOptions {
	/**
	 * Collections whose galleries can be managed and put in an album. New galleries go in the first one,
	 * which needs `title` and `content` fields. Default: `["pages"]`.
	 */
	albumCollections?: string[];
}

const ORDER_KEY = "state:gallery-order";
const orderInput = z.object({ order: z.array(z.string().max(299)).max(10_000) });
const PAGES = [{ path: "/", label: "Galleries", icon: "image" }];
const addressInput = z.object({ collection: z.string().min(1), id: z.string().min(1) });
/** Without a limit, EmDash accepts up to 100 MB. The longest order that's allowed fits in 4 MB. */
const ORDER_BYTES = 4 * 1024 * 1024;
const ADDRESS_BYTES = 16 * 1024;

/** EmDash needs this in two places: one bundles the screen, the other says the plugin has its own. */
const ADMIN_ENTRY = "emdash-gallery-wall/admin";

export function galleryWall(options: GalleryWallOptions = {}): PluginDescriptor<GalleryWallOptions> {
	return {
		id: PLUGIN_ID,
		version,
		format: "native",
		entrypoint: "emdash-gallery-wall",
		componentsEntry: "emdash-gallery-wall/astro",
		adminEntry: ADMIN_ENTRY,
		adminPages: PAGES,
		options,
		capabilities: ["content:read"],
	};
}

const titleOf = (entry: Pick<ContentItem, "id" | "slug" | "data">) => String(entry.data.title ?? entry.slug ?? entry.id);

/** Every rich text field in the collections. */
async function* fieldsOf(ctx: { content?: ContentAccess }, collections: string[]) {
	for (const collection of collections) {
		let cursor: string | undefined;
		do {
			const page = await ctx.content!.list(collection, { limit: 100, cursor });
			for (const entry of page.items) {
				for (const [field, content] of Object.entries(entry.data)) {
					if (Array.isArray(content)) yield { collection, entry, field, content };
				}
			}
			cursor = page.hasMore ? page.cursor : undefined;
		} while (cursor);
	}
}

const keys = Object.keys(LOOK) as LookKey[];

export function createPlugin(options: GalleryWallOptions = {}) {
	const collections = options.albumCollections ?? ["pages"];

	return definePlugin({
		id: PLUGIN_ID,
		version,
		capabilities: ["content:read"],
		hooks: {
			// Sharing a gallery's page shows its cover, unless the page has its own share image
			"page:metadata": async ({ page }, ctx) => {
				const { content, image, seo } = page;
				if (!content || image || seo?.ogImage || !collections.includes(content.collection)) return null;
				const entry = await ctx.content!.get(content.collection, content.id);
				const cover = Object.values(entry?.data ?? {}).map((value) => pageDetails(value).cover).find(Boolean);
				const file = cover && originalUrl(cover);
				// Social sites don't show SVG
				if (!file || /\.svg$/i.test(file)) return null;
				// Social sites need the whole address
				const url = new URL(file, ctx.site.url || page.siteUrl || page.canonical || page.url).href;
				return [
					{ kind: "property", property: "og:image", content: url },
					{ kind: "meta", name: "twitter:image", content: url },
					{ kind: "meta", name: "twitter:card", content: "summary_large_image" },
				];
			},
		},
		routes: {
			// Fills the list of galleries in the Album and Existing gallery blocks
			galleries: {
				methods: ["POST"],
				permission: "plugins:read",
				handler: async (ctx) => {
					const pages = new Map<string, string>();
					for await (const { collection, entry, content } of fieldsOf(ctx, collections)) {
						if (galleryImages(content).length) {
							pages.set(`${collection}:${entry.id}`, titleOf(entry) + (entry.status === "published" ? "" : " (not published)"));
						}
					}
					const items = [...pages].map(([id, name]) => ({ id, name }));
					return { items: items.sort((a, b) => a.name.localeCompare(b.name)) };
				},
			},
			// Everything the Galleries screen lists
			overview: {
				methods: ["POST"],
				permission: "plugins:read",
				handler: async (ctx) => {
					const galleries = [];
					const albums = [];
					for await (const { collection, entry, field, content } of fieldsOf(ctx, collections)) {
						const several = content.filter((block) => block?._type === "gallery").length > 1;
						let number = 0;
						for (const [at, block] of content.entries()) {
							const place = { collection, id: entry.id, field, at, blockKey: block?._key as string | undefined };
							if (block?._type === "gallery") {
								const images = galleryImages([block]);
								number++;
								galleries.push({
									...place,
									_key: `${collection}:${entry.id}:${field}:${place.blockKey ?? at}`,
									title: titleOf(entry) + (several ? ` (${number})` : ""),
									status: entry.status,
									count: images.length,
									cover: coverOf(images, detailsIn(content[at - 1]).cover),
									updatedAt: entry.updatedAt,
									alone: content.every((other) => other === block || other?._type === "gallery-wall-style"),
								});
							} else if (block?._type === "gallery-wall-album") {
								const list: Array<{ page?: string }> = Array.isArray(block.galleries) ? block.galleries : [];
								albums.push({ ...place, title: titleOf(entry), pages: list.flatMap((item) => item?.page ?? []) });
							}
						}
					}
					// The order set on the Galleries screen, or the first album's until there is one. New galleries follow.
					galleries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
					const order = await ctx.kv.get<string[]>(ORDER_KEY);
					const sorted = order
						? inOrder(galleries, order, (row) => row._key)
						: inOrder(galleries, albums[0]?.pages ?? [], (row) => `${row.collection}:${row.id}`);
					return { home: { collection: collections[0], field: "content" }, galleries: sorted, albums };
				},
			},
			// Where visitors find a gallery's page. Null when it isn't published.
			address: definePluginRoute({
				methods: ["POST"],
				permission: "plugins:read",
				request: { body: "json", maxBytes: ADDRESS_BYTES },
				input: addressInput,
				handler: async (ctx) => {
					const { collection, id } = ctx.input as z.infer<typeof addressInput>;
					const url = await ctx.content!.getPublicUrl!(collection, id);
					// Only the path, so the link stays on the site the admin is open on
					return { path: url && new URL(url).pathname };
				},
			}),
			// Saves the order of the Galleries screen
			order: definePluginRoute({
				methods: ["POST"],
				permission: "content:edit_any",
				request: { body: "json", maxBytes: ORDER_BYTES },
				input: orderInput,
				handler: async (ctx) => {
					const { order } = ctx.input as z.infer<typeof orderInput>;
					await ctx.kv.set(ORDER_KEY, order);
					return { saved: order.length };
				},
			}),
		},
		admin: {
			entry: ADMIN_ENTRY,
			pages: PAGES,
			settingsSchema: {
				...Object.fromEntries(
					keys.map((key) => [
						key,
						{ type: "select" as const, label: LOOK[key].label, options: choicesOf(key), default: LOOK[key].fallback },
					]),
				),
				slideshow: {
					type: "boolean" as const,
					label: "Show a slideshow button in the viewer",
					default: true,
				},
				slideshowSeconds: {
					type: "number" as const,
					label: "Seconds to show each picture in a slideshow",
					min: 1,
					max: 60,
					default: DEFAULT_SECONDS,
				},
				perPage: {
					type: "number" as const,
					label: "Pictures to show at a time (0 shows all of them)",
					min: 0,
					max: 1000,
					default: DEFAULT_PER_PAGE,
				},
				countLabel: {
					type: "string" as const,
					label: "Word after the number of pictures in an album",
					default: "pictures",
				},
			},
			// The editor only has icons for "video", "code", "link", "link-external" and "form". Others show as a plain cube.
			portableTextBlocks: [
				{
					type: "gallery-wall-style",
					label: "Gallery style",
					icon: "form",
					category: "Media",
					description: "Describe the gallery right after this, or change its look",
					fields: [
						{ type: "text_input" as const, action_id: "description", label: "Description (optional)", multiline: true },
						...keys.map((key) => ({
						type: "select" as const,
						action_id: key,
						label: LOOK[key].label,
						options: [{ value: "default", label: "Same as the rest of the site" }, ...choicesOf(key)],
						initial_value: "default",
						})),
					],
				},
				{
					type: "gallery-wall-album",
					label: "Album",
					icon: "link",
					category: "Media",
					description: "Show covers that link to your gallery pages",
					fields: [
						{
							type: "repeater",
							action_id: "galleries",
							label: "Galleries",
							item_label: "Gallery",
							fields: [
								{ type: "select", action_id: "page", label: "Gallery page", options: [], optionsRoute: "galleries" },
								{ type: "text_input", action_id: "title", label: "Title (optional, uses the page title)" },
								{ type: "media_picker", action_id: "cover", label: "Cover (optional, uses the gallery's cover)" },
							],
						},
						{ type: "number_input", action_id: "columns", label: "Columns", min: 1, max: 6, initial_value: 3 },
					],
				},
				{
					type: "gallery-wall-embed",
					label: "Existing gallery",
					icon: "link",
					category: "Media",
					description: "Show a gallery from the Galleries screen here",
					fields: [
						{ type: "select", action_id: "gallery", label: "Gallery", options: [], optionsRoute: "galleries" },
						{
							type: "select",
							action_id: "show",
							label: "Show",
							options: [
								{ value: "all", label: "All pictures" },
								{ value: "preview", label: "A preview, with a link to the rest" },
								{ value: "cover", label: "Only the cover, linked to the gallery" },
							],
							initial_value: "all",
						},
						{ type: "number_input", action_id: "count", label: "Pictures in a preview", min: 1, max: 60, initial_value: DEFAULT_PREVIEW },
					],
				},
			],
		},
	});
}

export default createPlugin;
