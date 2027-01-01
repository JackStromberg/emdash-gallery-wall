import { getCollectionInfo, getEmDashEntry } from "emdash";

import { entryPath } from "../options.js";

/** A page chosen in a block, saved as `collection:id`. Undefined when it was deleted or isn't published. */
export async function chosenPage(page: string | undefined) {
	const [collection, id] = (page ?? "").split(":");
	if (!collection || !id) return;
	const [{ entry }, info] = await Promise.all([getEmDashEntry(collection, id), getCollectionInfo(collection)]);
	if (!entry) return;
	const data = entry.data as Record<string, any>;
	const href = entryPath(info?.urlPattern, collection, {
		id: data.id ?? id,
		slug: data.slug ?? entry.id,
		date: data.publishedAt,
	});
	return { data, href, contents: Object.values(data).filter(Array.isArray) as unknown[][] };
}
