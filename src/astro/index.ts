import Album from "./Album.astro";
import Embed from "./Embed.astro";
import Gallery from "./Gallery.astro";
import GalleryStyle from "./GalleryStyle.astro";

export { default as GalleryWall } from "./GalleryWall.astro";
export type { GalleryWallProps } from "../wall.js";

export const blockComponents = {
	gallery: Gallery,
	"gallery-wall-style": GalleryStyle,
	"gallery-wall-album": Album,
	"gallery-wall-embed": Embed,
};
