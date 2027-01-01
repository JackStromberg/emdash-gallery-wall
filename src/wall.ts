/** What the GalleryWall component does with its props. No EmDash imports, so it can be tested alone. */
import { knownLook, LOOK } from "./options.js";
import type { GalleryImage, Look } from "./options.js";

type Choice<Key extends keyof typeof LOOK> = keyof (typeof LOOK)[Key]["choices"];

/** Themes depend on these names and values, so removing or renaming one is a breaking change. */
export interface GalleryWallProps {
	/**
	 * Pictures from a field: image values, or the rows of a repeater field. A row shows its first image, with the
	 * row's `caption` if it has one. Anything without a picture is left out.
	 */
	images: ReadonlyArray<object | null | undefined> | null | undefined;
	/** Names this gallery in links to its pictures. Needed when a page has more than one. */
	id?: string;
	/** About how many pictures share a row on wide screens, from 1 to 12. Default: 3. */
	columns?: number;
	/** How many pictures to show at a time. 0 shows them all. Default: the site's setting, like everything below. */
	perPage?: number;
	layout?: Choice<"layout">;
	/** Tile shape in the grid and fit layouts. */
	shape?: Choice<"shape">;
	gap?: Choice<"gap">;
	captions?: Choice<"captions">;
	/** Whether clicking a picture opens the full-size viewer. */
	viewer?: boolean;
}

type Values = Record<string, unknown>;
const isObject = (value: unknown): value is Values => typeof value === "object" && value !== null && !Array.isArray(value);
const filled = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isPicture = (value: unknown): value is Values => isObject(value) && (filled(value.id) || filled(value.src));
/** Objects inside an image value that aren't a row's picture. */
const OWN = new Set(["asset", "darkVariant", "meta"]);

/** A picture from a field, in the shape the Gallery block uses. */
export function pictureFrom(value: unknown): GalleryImage | undefined {
	if (!isObject(value)) return undefined;
	if (isObject(value.asset)) return value as GalleryImage;
	const inRow = Object.entries(value).find(([name, each]) => !OWN.has(name) && isPicture(each))?.[1] as Values | undefined;
	const picture = inRow ?? (isPicture(value) ? value : undefined);
	if (!picture) return undefined;
	const { id, provider, src, meta, alt, caption, width, height, focalX, focalY, blurhash, dominantColor } = picture;
	return {
		asset: { id, provider, src, meta } as GalleryImage["asset"],
		alt: [alt, value.alt].find(filled),
		caption: [value.caption, caption].find(filled),
		width,
		height,
		focalX,
		focalY,
		blurhash,
		dominantColor,
	} as GalleryImage;
}

/** The Gallery component's props for a GalleryWall. */
export function galleryFrom({ images, id, columns, perPage, viewer, ...look }: GalleryWallProps) {
	const name = (id ?? "").replace(/[^\w-]/g, "") || "wall";
	const pictures = (Array.isArray(images) ? images : []).flatMap((value) => pictureFrom(value) ?? []);
	return {
		node: {
			_type: "gallery" as const,
			_key: name,
			// Rows have no keys of their own, and two galleries can show the same picture
			images: pictures.map((picture, at) => ({ ...picture, _key: `${name}-${at + 1}` })),
			columns,
		},
		look: knownLook({ ...look, viewer: viewer === undefined ? undefined : viewer ? "on" : "off" }) as Partial<Look>,
		perPage,
	};
}
