/**
 * The Galleries screen's text. Messages with values or plurals are written in Lingui's compiled format, because this
 * package has no build step and Lingui can't compile messages on a live site.
 */
import { LOOK } from "../options.js";

type Token = string | [name: string] | [name: string, format: "plural", choices: Record<string, string | Token[]>];
export type Message = string | Token[];

const pictures: Token = ["count", "plural", { one: ["#", " picture"], other: ["#", " pictures"] }];

const text = {
	"error": "Something went wrong. Try again.",
	"error.outdated": "Someone changed this page after you opened it, so nothing was saved. Go back to Galleries and open it again to get the latest version.",
	"error.outdated-publish": "Someone changed this page at the same time, so it wasn't published. Go back to Galleries and open it again to check the latest version.",
	"error.gallery-gone": "This gallery is no longer on its page.",
	"error.not-pictures": "Those files aren't pictures.",
	"error.no-title": "Give the gallery a title first.",
	"error.order": ["The new order wasn't saved. ", ["reason"]],
	"error.uploads": [["count", "plural", { one: ["#", " picture couldn't be uploaded:"], other: ["#", " pictures couldn't be uploaded:"] }]],

	"galleries": "Galleries",
	"galleries.new": "New gallery",
	"galleries.drag": "Drag to reorder.",
	"galleries.search": "Search galleries",
	"galleries.none": "No galleries yet. Create one and drop your pictures in.",
	"galleries.no-match": "No galleries match your search.",
	"galleries.earlier": ["Move ", ["title"], " earlier"],
	"galleries.later": ["Move ", ["title"], " later"],
	"galleries.back": "Back to galleries",
	"pictures": [pictures],

	"albums.different": ["Visitors see a different order in ", ["albums"], "."],
	"albums.use-order": [["count", "plural", { one: "Use this order in the album", other: "Use this order in the albums" }]],
	"albums.updating": "Updating…",
	"albums.updated": "The album order is updated.",
	"albums.publish-yourself": ["Publish the album page yourself, because it has other unpublished changes: ", ["albums"], "."],
	"albums.show-in": "Show in albums",

	"status.new": "Not saved yet",
	"status.published": "Published",
	"status.changed": "Published, with changes visitors can't see yet",
	"status.scheduled": "Scheduled",
	"status.draft": "Draft",
	"status.unsaved": [["status"], " · Unsaved changes"],

	"action.view": "View",
	"action.save": "Save draft",
	"action.publish": "Publish",
	"action.unpublish": "Unpublish",
	"action.trash": "Move to trash",
	"action.page-editor": "Open in the page editor",
	"busy.saving": "Saving…",
	"busy.publishing": "Publishing…",
	"busy.unpublishing": "Unpublishing…",
	"busy.trash": "Moving to the trash…",
	"busy.uploading": ["Uploading ", ["done"], " of ", ["total"], "…"],
	"done.published": "Published.",
	"done.saved": "Saved as a draft.",
	"done.saved-live": "Saved as a draft. Visitors still see the published version.",
	"done.unpublished": "Unpublished. It's now a draft that only people who can sign in will see.",
	"confirm.leave": "Leave without saving this gallery?",
	"confirm.unpublish": ['Unpublish "', ["title"], "\"? Visitors won't see it on the site or in albums until you publish it again. Nothing is deleted."],
	"confirm.unpublish-page": ['Unpublish the whole page "', ["title"], "\", with everything else on it? Visitors won't see it on the site or in albums until you publish it again. Nothing is deleted."],
	"confirm.trash": ['Move "', ["title"], '" to the trash? Its pictures stay in the media library.'],

	"gallery.title": "Title",
	"gallery.description": "Description (optional)",
	"gallery.description-help": "Shown above the pictures, and under the cover in albums.",
	"gallery.drop": "Drop pictures here",
	"gallery.upload": "Upload pictures",
	"gallery.choose": "Choose from media library",
	"gallery.add": "Add pictures",
	"gallery.help": "Drag to reorder. Click a picture to caption it or make it the cover.",
	"gallery.select-all": "Select all",
	"gallery.sort": "Sort by caption",
	"gallery.reverse": "Reverse order",
	"gallery.selected": [["count"], " selected"],
	"gallery.to-start": "Move to start",
	"gallery.to-end": "Move to end",
	"gallery.remove": "Remove from gallery",
	"gallery.clear": "Clear",

	"picture.edit": ["Edit picture ", ["number"], ": ", ["name"]],
	"picture.edit-cover": ["Edit picture ", ["number"], ", the cover: ", ["name"]],
	"picture.select": ["Select picture ", ["number"]],
	"picture.no-caption": "No caption",
	"picture.cover": "Cover",
	"picture.use-as-cover": "Use as cover",
	"picture.is-cover": "This is the cover",
	"picture.dialog": ["Picture ", ["number"], " of ", ["total"]],
	"picture.caption": "Caption",
	"picture.alt": "Description for people who can't see the picture",
	"picture.position": "Position",
	"picture.of-total": ["of ", ["total"]],
	"picture.previous": "Previous",
	"picture.next": "Next",
	"picture.done": "Done",

	"look": "Look",
	"look.columns": "Columns",
	"look.default": "Same as the rest of the site",
} satisfies Record<string, Message>;

/** A label in `LOOK`, such as `look.layout`, or one of its choices, such as `look.layout.grid`. */
type LookId = `look.${string}`;
export type MessageId = keyof typeof text | LookId;

const look: Record<LookId, Message> = Object.fromEntries(
	Object.entries(LOOK).flatMap(([key, { label, choices }]) => [
		[`look.${key}`, label],
		...Object.entries(choices).map(([choice, name]) => [`look.${key}.${choice}`, name]),
	]),
);

export const en: Record<string, Message> = { ...look, ...text };
