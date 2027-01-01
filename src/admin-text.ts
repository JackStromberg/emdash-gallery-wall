/** The Galleries screen's text, through the Lingui instance it shares with the admin. */
import { i18n } from "@lingui/core";
import type { Messages } from "@lingui/core";

import { catalogFor } from "./locales/index.js";
import type { MessageId } from "./locales/en.js";

// The admin replaces its messages when the language changes, so they're added again each time
function addMessages() {
	if (!i18n.locale || "gallery-wall.galleries" in i18n.messages) return;
	i18n.load(i18n.locale, catalogFor(i18n.locale) as Messages);
}
addMessages();
i18n.on("change", addMessages);

export const t = (id: MessageId, values?: Record<string, string | number>) => i18n._(`gallery-wall.${id}`, values);
