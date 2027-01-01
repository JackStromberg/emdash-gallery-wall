import { en } from "./en.js";
import type { Message, MessageId } from "./en.js";

/**
 * The screen in other languages, by the code the admin uses, such as `de` or `pt-BR`. Anything left out stays in
 * English. `Galleries` is the name in the admin's menu.
 */
export const translations: Record<string, Partial<Record<MessageId | "Galleries", Message>>> = {};

/** Messages for a language, ready for Lingui. The prefix keeps them apart from EmDash's own. */
export function catalogFor(locale: string): Record<string, Message> {
	const { Galleries, ...own } = translations[locale] ?? {};
	const messages = Object.entries({ ...en, ...own }).map(([id, message]) => [
		`gallery-wall.${id}`,
		// Lingui takes a bare string for a message that still needs compiling
		typeof message === "string" ? [message] : message,
	]);
	return { ...Object.fromEntries(messages), ...(Galleries ? { Galleries } : {}) };
}
