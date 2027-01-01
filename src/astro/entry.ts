import { base, i18n, trailingSlash } from "astro:config/server";
import { getCollectionInfo, getEmDashEntry } from "emdash";

import { entryPath, sitePath } from "../options.js";

/** A page chosen in a block, saved as `collection:id`. Undefined when it was deleted or isn't published. */
export async function chosenPage(page: string | undefined) {
	const [collection, id] = (page ?? "").split(":");
	if (!collection || !id) return;
	const [{ entry }, info] = await Promise.all([getEmDashEntry(collection, id), getCollectionInfo(collection)]);
	if (!entry) return;
	const data = entry.data as Record<string, any>;
	const path = entryPath(info?.urlPattern, collection, {
		id: data.id ?? id,
		slug: data.slug ?? entry.id,
		date: data.publishedAt,
	});
	const href = path && sitePath(path, data.locale, { base, i18n, trailingSlash });
	return { data, href, contents: Object.values(data).filter(Array.isArray) as unknown[][] };
}
