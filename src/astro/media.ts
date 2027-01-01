import type { GalleryImage } from "../options.js";

const LOCAL_FILE = "/_emdash/api/media/file/";

/** The shape EmDash's public Image component takes. */
export function mediaValue(image: GalleryImage) {
	const { asset = {}, alt, width, height, focalX, focalY, blurhash, dominantColor } = image;
	const src = asset.url ?? asset.src;
	return {
		provider: asset.provider ?? "local",
		id: asset._ref ?? asset.id ?? "",
		...(src ? { src } : {}),
		// Some outside providers need this to find the picture
		...(asset.meta ? { meta: asset.meta } : {}),
		alt: alt ?? "",
		width,
		height,
		focalX,
		focalY,
		blurhash,
		dominantColor,
	};
}

/** The original file. Undefined for media from outside providers, where the viewer uses the picture on the page. */
export function originalUrl(image: GalleryImage): string | undefined {
	const { asset = {} } = image;
	const url = asset.url ?? asset.src;
	if (url) return /^(https?:\/\/|\/(?!\/))/i.test(url) ? url : undefined;
	const id = asset._ref ?? asset.id;
	return id && (!asset.provider || asset.provider === "local") ? LOCAL_FILE + encodeURIComponent(id) : undefined;
}
