/** The look of a gallery, and where each choice comes from. No EmDash imports, so it can be tested alone. */

export const PLUGIN_ID = "gallery-wall";

export const LOOK = {
	layout: {
		label: "Layout",
		fallback: "justified",
		choices: {
			justified: "Justified: full rows, nothing cropped",
			masonry: "Masonry: columns, nothing cropped",
			grid: "Grid: equal tiles, cropped to fit",
			fit: "Fit: equal tiles, whole picture shown",
		},
	},
	shape: {
		label: "Tile shape (Grid and Fit)",
		fallback: "square",
		choices: { square: "Square", "4-3": "4:3", "3-2": "3:2", "16-9": "16:9", "3-4": "3:4 portrait" },
	},
	gap: {
		label: "Space between pictures",
		fallback: "medium",
		choices: { none: "None", small: "Small", medium: "Medium", large: "Large" },
	},
	captions: {
		label: "Captions",
		fallback: "below",
		choices: { below: "Below each picture", overlay: "Over the picture", hidden: "Only in the viewer" },
	},
	viewer: {
		label: "When a picture is clicked",
		fallback: "on",
		choices: { on: "Open the full-size viewer", off: "Do nothing" },
	},
} as const;

export type LookKey = keyof typeof LOOK;
export type Look = Record<LookKey, string>;

const KEYS = Object.keys(LOOK) as LookKey[];

/** Keep only choices this version knows about. */
export function knownLook(values: unknown): Partial<Look> {
	const source = (typeof values === "object" && values !== null ? values : {}) as Record<string, unknown>;
	const look: Partial<Look> = {};
	for (const key of KEYS) {
		const value = source[key];
		if (typeof value === "string" && Object.hasOwn(LOOK[key].choices, value)) look[key] = value;
	}
	return look;
}

/** The site's look: saved settings, then the plugin's own defaults. */
export function siteLook(settings: unknown): Look {
	const fallback = Object.fromEntries(KEYS.map((key) => [key, LOOK[key].fallback])) as Look;
	return { ...fallback, ...knownLook(settings) };
}

export function choicesOf(key: LookKey): Array<{ value: string; label: string }> {
	return Object.entries(LOOK[key].choices).map(([value, label]) => ({ value, label }));
}

/** Columns on wide, medium and narrow screens. */
export function columnSteps(columns: unknown): { wide: number; medium: number; narrow: number } {
	const wide = typeof columns === "number" && Number.isInteger(columns) && columns > 0 ? Math.min(columns, 12) : 3;
	return { wide, medium: Math.min(wide, 3), narrow: Math.min(wide, 2) };
}

const DEFAULT_RATIO = 1.5;

/** Width divided by height, or undefined when the size isn't known. */
export function ratioOf(image: { width?: number; height?: number }): number | undefined {
	const { width, height } = image;
	return width && height && width > 0 && height > 0 ? Math.round((width / height) * 1000) / 1000 : undefined;
}

/** The middle ratio of a gallery. Justified rows are sized from it, so a row holds about `columns` pictures. */
export function middleRatio(ratios: Array<number | undefined>): number {
	const known = ratios.filter((ratio): ratio is number => ratio !== undefined).sort((a, b) => a - b);
	return known[Math.floor(known.length / 2)] ?? DEFAULT_RATIO;
}

export const DEFAULT_PER_PAGE = 60;

/** Which pictures a page of a gallery shows. `perPage` 0 shows them all. */
export function pageOf(total: number, perPage: unknown, page: unknown) {
	const size = typeof perPage === "number" && Number.isFinite(perPage) && perPage >= 0 ? Math.floor(perPage) : DEFAULT_PER_PAGE;
	const pages = size ? Math.max(1, Math.ceil(total / size)) : 1;
	const wanted = Number(page);
	const current = Number.isInteger(wanted) ? Math.min(Math.max(wanted, 1), pages) : 1;
	const start = size ? (current - 1) * size : 0;
	return { current, pages, start, end: size ? Math.min(start + size, total) : total };
}

export const DEFAULT_SECONDS = 5;

/** How long a slideshow shows each picture, or undefined when the site doesn't offer one. */
export function slideshowOf(settings: { slideshow?: unknown; slideshowSeconds?: unknown }): number | undefined {
	const { slideshow, slideshowSeconds: seconds } = settings;
	if (slideshow === false) return undefined;
	return typeof seconds === "number" && seconds >= 1 ? Math.min(seconds, 60) : DEFAULT_SECONDS;
}

/** Fill in a collection's URL pattern, such as `/{slug}` or `/{year}/{month}/{slug}`. */
export function entryPath(
	pattern: string | null | undefined,
	collection: string,
	entry: { id: string; slug: string; date?: Date | string | null },
): string | undefined {
	let path = (pattern ?? `/${encodeURIComponent(collection)}/{slug}`)
		.replaceAll("{slug}", encodeURIComponent(entry.slug))
		.replaceAll("{id}", encodeURIComponent(entry.id));
	const date = entry.date ? new Date(entry.date) : undefined;
	if (date && !Number.isNaN(date.getTime())) {
		path = path
			.replaceAll("{year}", String(date.getUTCFullYear()))
			.replaceAll("{month}", String(date.getUTCMonth() + 1).padStart(2, "0"))
			.replaceAll("{day}", String(date.getUTCDate()).padStart(2, "0"));
	}
	return path.includes("{") ? undefined : path;
}

type SiteLocale = string | { codes: readonly string[]; path: string };

/** The parts of a site's Astro settings that change the address of a page. */
export interface SiteRouting {
	base?: string;
	trailingSlash?: "always" | "never" | "ignore";
	i18n?: {
		defaultLocale: string;
		locales: readonly SiteLocale[];
		routing?: { prefixDefaultLocale?: boolean } | string;
	};
}

/**
 * Turn a path from `entryPath` into a link that works on this site: with its base, the language's prefix, and the
 * slash at the end that the site wants. Undefined when the site doesn't have the language. EmDash's own links
 * follow the same rules, but the function that makes them isn't public.
 */
export function sitePath(path: string, locale: string | null | undefined, site: SiteRouting): string | undefined {
	const { i18n, trailingSlash } = site;
	let prefix = "";
	if (i18n && locale && i18n.locales.length > 1) {
		const has = (each: SiteLocale, code: string) =>
			typeof each === "string" ? each === code : each.path === code || each.codes.includes(code);
		const found = i18n.locales.find((each) => has(each, locale));
		if (found === undefined) return undefined;
		const prefixDefault = typeof i18n.routing === "object" && i18n.routing.prefixDefaultLocale;
		if (prefixDefault || !has(found, i18n.defaultLocale)) prefix = `/${typeof found === "string" ? found : found.path}`;
	}
	let full = prefix + path;
	if (trailingSlash === "always" && !full.endsWith("/")) full += "/";
	if (trailingSlash === "never" && full !== "/") full = full.replace(/\/$/, "");
	return (site.base ?? "").replace(/\/$/, "") + full;
}

export interface GalleryImage {
	_type?: string;
	_key?: string;
	asset?: {
		_type?: string;
		_ref?: string;
		id?: string;
		url?: string;
		src?: string;
		provider?: string;
		alt?: string;
		width?: number;
		height?: number;
		meta?: { storageKey?: unknown };
	};
	alt?: string;
	caption?: string;
	width?: number;
	height?: number;
	focalX?: number;
	focalY?: number;
	blurhash?: string;
	dominantColor?: string;
}

const LOCAL_FILE = "/_emdash/api/media/file/";

/**
 * Fill in the address, size and alt text of a picture that keeps them with its media, as pictures from a seed file do.
 * Files are found by their storage key, not by their media ID.
 */
export function withMedia(image: GalleryImage): GalleryImage {
	const { asset } = image;
	if (!asset) return image;
	const key = asset.meta?.storageKey;
	const local = !asset.provider || asset.provider === "local";
	const url = asset.url || asset.src || (local && typeof key === "string" && key ? LOCAL_FILE + key.split("/").map(encodeURIComponent).join("/") : undefined);
	const alt = image.alt || asset.alt || image.alt;
	const width = image.width ?? asset.width;
	const height = image.height ?? asset.height;
	if (url === asset.url && alt === image.alt && width === image.width && height === image.height) return image;
	return {
		...image,
		asset: url ? { ...asset, url } : asset,
		...(alt ? { alt } : {}),
		...(width ? { width } : {}),
		...(height ? { height } : {}),
	};
}

/**
 * What a "Gallery style" block says about the gallery after it, besides its look. The cover is a picture's key.
 * It isn't marked on the picture itself, because EmDash's page editor removes picture fields it doesn't know.
 */
export function detailsIn(block: unknown): { description?: string; cover?: string } {
	const { _type, description, cover } = (block ?? {}) as Record<string, unknown>;
	if (_type !== "gallery-wall-style") return {};
	return {
		...(typeof description === "string" && description.trim() ? { description: description.trim() } : {}),
		...(typeof cover === "string" && cover ? { cover } : {}),
	};
}

/** The picture that stands for a gallery: the chosen one, or the first. */
export function coverOf(images: GalleryImage[], key?: string): GalleryImage | undefined {
	return images.find((image) => key && image._key === key) ?? images[0];
}

/** The cover and description of a page: from the first gallery that has its own, or else the first picture. */
export function pageDetails(content: unknown): { description?: string; cover?: GalleryImage } {
	if (!Array.isArray(content)) return {};
	const all = content.flatMap((block, at) =>
		block?._type === "gallery" ? [{ ...detailsIn(content[at - 1]), images: galleryImages([block]) }] : [],
	);
	const chosen = all.find((gallery) => gallery.cover && gallery.images.some((image) => image._key === gallery.cover));
	return {
		description: all.find((gallery) => gallery.description)?.description,
		cover: chosen ? coverOf(chosen.images, chosen.cover) : all.flatMap((gallery) => gallery.images)[0],
	};
}

/** The galleries in a page's content that have pictures, each with its look but not its description. */
export function galleriesIn(content: unknown) {
	if (!Array.isArray(content)) return [];
	return content.flatMap((block, at) => {
		const images = galleryImages([block]);
		const style = content[at - 1]?._type === "gallery-wall-style" ? knownLook(content[at - 1]) : {};
		return images.length ? [{ style, gallery: { ...block, images } as { _type: "gallery"; images: GalleryImage[] } }] : [];
	});
}

export const DEFAULT_PREVIEW = 6;
export function previewCount(count: unknown): number {
	return typeof count === "number" && count >= 1 ? Math.floor(count) : DEFAULT_PREVIEW;
}

/** Every gallery picture in a page's content, in order. */
export function galleryImages(content: unknown): GalleryImage[] {
	if (!Array.isArray(content)) return [];
	return content.flatMap((block) =>
		block?._type === "gallery" && Array.isArray(block.images)
			? block.images.filter((image: GalleryImage | null) => image?.asset).map(withMedia)
			: [],
	);
}
