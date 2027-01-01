/** Changes to galleries, without any screen or network code, so they can be tested alone. */
import { detailsIn, knownLook, withMedia } from "./options.js";
import type { GalleryImage, Look } from "./options.js";

export interface Block {
	_type: string;
	_key?: string;
	[name: string]: any;
}

export interface UploadedMedia {
	id: string;
	url?: string;
	provider?: string;
	alt?: string | null;
	caption?: string | null;
	width?: number | null;
	height?: number | null;
	blurhash?: string | null;
	dominantColor?: string | null;
}

/** Whether EmDash refused a change because the page isn't the version it was made for. Other conflicts share the code. */
export function isOutdated(error: unknown): boolean {
	const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
	return code === "CONFLICT" && !/unique/i.test(String(message));
}

export const newKey = () => Math.random().toString(36).slice(2, 14).padEnd(12, "0");

export function imageFromMedia(media: UploadedMedia): GalleryImage {
	return {
		_type: "image",
		_key: newKey(),
		asset: {
			_type: "reference",
			_ref: media.id,
			...(media.url ? { url: media.url } : {}),
			...(media.provider && media.provider !== "local" ? { provider: media.provider } : {}),
		},
		alt: media.alt ?? "",
		...(media.caption ? { caption: media.caption } : {}),
		...(media.width && media.height ? { width: media.width, height: media.height } : {}),
		...(media.blurhash ? { blurhash: media.blurhash } : {}),
		...(media.dominantColor ? { dominantColor: media.dominantColor } : {}),
	};
}

/** Move pictures or galleries, in the order they already have, so they sit before the one now at `index`. */
export function moveItems<T extends { _key?: string }>(items: T[], keys: ReadonlySet<string>, index: number): T[] {
	const moving = items.filter((item) => keys.has(item._key!));
	const rest = items.filter((item) => !keys.has(item._key!));
	const at = items.slice(0, index).filter((item) => !keys.has(item._key!)).length;
	return [...rest.slice(0, at), ...moving, ...rest.slice(at)];
}

export function sortImages(images: GalleryImage[]): GalleryImage[] {
	const name = (image: GalleryImage) => image.caption || image.alt || "";
	return [...images].sort((a, b) => name(a).localeCompare(name(b), undefined, { numeric: true, sensitivity: "base" }));
}

/** Every picture needs its own key and its address, and older or hand-made content may lack some. */
export function withKeys(images: GalleryImage[]): GalleryImage[] {
	const seen = new Set<string>();
	return images.map(withMedia).map((image) => {
		const next = image._key && !seen.has(image._key) ? image : { ...image, _key: newKey() };
		seen.add(next._key!);
		return next;
	});
}

const isStyle = (block?: Block) => block?._type === "gallery-wall-style";

export function lookOf(content: Block[], at: number): Partial<Look> {
	return isStyle(content[at - 1]) ? knownLook(content[at - 1]) : {};
}

/** Put a changed gallery, and the style block before it, back in the page. Everything else stays. */
export function replaceGallery(content: Block[], at: number, gallery: Block, look: Partial<Look>, details: { description?: string; cover?: string } = {}): Block[] {
	const cover = gallery.images?.some((image: GalleryImage) => image._key === details.cover) ? details.cover : undefined;
	const chosen = { ...knownLook(look), ...detailsIn({ _type: "gallery-wall-style", ...details, cover }) };
	const old = isStyle(content[at - 1]) ? content[at - 1] : undefined;
	const style = Object.keys(chosen).length
		? [{ _type: "gallery-wall-style", _key: old?._key ?? newKey(), ...chosen }]
		: [];
	const start = at < 0 ? content.length : old ? at - 1 : at;
	return [...content.slice(0, start), ...style, gallery, ...(at < 0 ? [] : content.slice(at + 1))];
}

/**
 * Sort by a saved order. Anything not in it goes last and keeps the order it came in.
 */
export function inOrder<T>(items: T[], order: string[], keyOf: (item: T) => string): T[] {
	const places = new Map(order.map((key, index) => [key, index]));
	const place = (item: T) => places.get(keyOf(item)) ?? order.length;
	return [...items].sort((a, b) => place(a) - place(b));
}

const albumAt = (content: Block[], blockKey: string | undefined, at: number) =>
	blockKey ? content.findIndex((block) => block._key === blockKey) : at;

/** Put an album's covers in the given order of pages. */
export function sortAlbum(content: Block[], blockKey: string | undefined, at: number, pages: string[]): Block[] {
	const place = albumAt(content, blockKey, at);
	return content.map((block, index) =>
		index === place && block._type === "gallery-wall-album" && Array.isArray(block.galleries)
			? { ...block, galleries: inOrder(block.galleries, pages, (item: { page?: string }) => item?.page ?? "") }
			: block,
	);
}

/** Add a gallery page to an album block, or take it out. */
export function setInAlbum(content: Block[], blockKey: string | undefined, at: number, page: string, shown: boolean): Block[] {
	const place = albumAt(content, blockKey, at);
	return content.map((block, index) => {
		if (index !== place || block._type !== "gallery-wall-album") return block;
		const galleries: Array<{ page?: string }> = Array.isArray(block.galleries) ? block.galleries : [];
		const present = galleries.some((item) => item?.page === page);
		if (present === shown) return block;
		return { ...block, galleries: shown ? [...galleries, { page }] : galleries.filter((item) => item?.page !== page) };
	});
}
