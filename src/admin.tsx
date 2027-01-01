/**
 * The Galleries screen in the EmDash admin.
 *
 * A gallery is a page with a Gallery block, so this screen saves through EmDash's own content and media
 * addresses. The signed-in user's permissions, revisions and edit locks all apply as usual.
 */
import { Button, Loader } from "@cloudflare/kumo";
import { MediaPickerModal } from "@emdash-cms/admin";
import type { PluginAdminExports } from "emdash";
import { apiFetch, getErrorMessage, parseApiResponse } from "emdash/plugin-utils";
import * as React from "react";

import { css } from "./admin.css.js";
import { imageFromMedia, inOrder, isOutdated, lookOf, moveItems, newKey, replaceGallery, setInAlbum, sortAlbum, sortImages, withKeys } from "./gallery-edit.js";
import type { Block, UploadedMedia } from "./gallery-edit.js";
import { choicesOf, coverOf, detailsIn, LOOK, PLUGIN_ID } from "./options.js";
import type { GalleryImage, LookKey } from "./options.js";

const API = "/_emdash/api/";
const LOOK_KEYS = Object.keys(LOOK) as LookKey[];
const UPLOADS_AT_ONCE = 3;

interface GalleryRow {
	_key: string;
	collection: string;
	id: string;
	field: string;
	/** Where the gallery is in the page, and its key when it has one. */
	at: number;
	blockKey?: string;
	title: string;
	status: string;
	count: number;
	cover?: GalleryImage;
	/** The page holds nothing but this gallery. */
	alone: boolean;
}
interface AlbumRow {
	collection: string;
	id: string;
	field: string;
	at: number;
	blockKey?: string;
	title: string;
	pages: string[];
}
interface Overview {
	home: { collection: string; field: string };
	galleries: GalleryRow[];
	albums: AlbumRow[];
}
interface Entry {
	id: string;
	status: string;
	data: Record<string, any>;
	liveRevisionId?: string | null;
	draftRevisionId?: string | null;
}

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
	const form = body instanceof FormData;
	const response = await apiFetch(API + path, {
		method,
		...(body === undefined ? {} : { body: form ? body : JSON.stringify(body) }),
		...(form || body === undefined ? {} : { headers: { "Content-Type": "application/json" } }),
	});
	if (!response.ok) {
		const message = await getErrorMessage(response.clone(), "Something went wrong. Try again.");
		const { error } = await response.json().catch(() => ({}));
		if (!isOutdated(error)) throw new Error(message);
		throw new Error(
			path.endsWith("/publish")
				? "Someone changed this page at the same time, so it wasn't published. Go back to Galleries and open it again to check the latest version."
				: "Someone changed this page after you opened it, so nothing was saved. Go back to Galleries and open it again to get the latest version.",
		);
	}
	return parseApiResponse<T>(response);
}
/** Where visitors find the page. Without it there's only no View link, so a failure isn't worth a message. */
const addressOf = (row: { collection: string; id: string }) =>
	call<{ path: string | null }>(`plugins/${PLUGIN_ID}/address`, "POST", { collection: row.collection, id: row.id }).then(
		({ path }) => path ?? undefined,
		() => undefined,
	);
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const entryPathOf = (row: { collection: string; id: string }) =>
	`content/${encodeURIComponent(row.collection)}/${encodeURIComponent(row.id)}`;
const refOf = (row: { collection: string; id: string }) => `${row.collection}:${row.id}`;

/** Change an album and publish it. False when the page has other unpublished changes, which then need publishing by hand. */
async function changeAlbum(album: AlbumRow, change: (content: Block[]) => Block[]): Promise<boolean> {
	const page = await call<{ item: Entry; _rev?: string }>(entryPathOf(album));
	const { status, draftRevisionId, liveRevisionId } = page.item;
	const unpublished = status !== "published" || (draftRevisionId && draftRevisionId !== liveRevisionId);
	const data = { [album.field]: change(page.item.data[album.field] ?? []) };
	const saved = await call<{ _rev?: string }>(entryPathOf(album), "PUT", { data, _rev: page._rev });
	// Someone's unfinished changes to the album page shouldn't go live from here
	if (unpublished) return false;
	// Only this version, so a change someone saves in between isn't published with it
	await call(`${entryPathOf(album)}/publish`, "POST", { _rev: saved._rev });
	return true;
}
const publishYourself = (titles: string[]) =>
	`Publish the album page yourself, because it has other unpublished changes: ${titles.join(", ")}.`;

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

const urlOf = (image: GalleryImage) =>
	image.asset?.url ?? image.asset?.src ?? `/_emdash/api/media/file/${encodeURIComponent(image.asset?._ref ?? "")}`;

/** A small version where the site can make one, and the original where it can't. */
function Thumb({ image }: { image: GalleryImage }) {
	const original = urlOf(image);
	const [failed, setFailed] = React.useState(false);
	const small = `/_image?href=${encodeURIComponent(new URL(original, location.origin).href)}&w=320&f=webp`;
	const local = original.startsWith("/") && !original.endsWith(".svg");
	return (
		<img
			className="gwa-thumb"
			src={local && !failed ? small : original}
			alt=""
			loading="lazy"
			decoding="async"
			draggable={false}
			onError={() => setFailed(true)}
		/>
	);
}

function Note({ bad, children }: { bad?: boolean; children: React.ReactNode }) {
	return (
		<div className="gwa-note" role={bad ? "alert" : "status"} data-bad={bad ? "" : undefined}>
			{children}
		</div>
	);
}

function GalleriesPage() {
	const [overview, setOverview] = React.useState<Overview>();
	const [error, setError] = React.useState("");
	const [search, setSearch] = React.useState("");
	const [open, setOpen] = React.useState<GalleryRow | "new">();

	const load = React.useCallback(async () => {
		try {
			setOverview(await call<Overview>(`plugins/${PLUGIN_ID}/overview`, "POST", {}));
			setError("");
		} catch (reason) {
			setError(messageOf(reason));
		}
	}, []);
	React.useEffect(() => void load(), [load]);

	const [problem, setProblem] = React.useState("");
	const [notice, setNotice] = React.useState("");
	const [applying, setApplying] = React.useState(false);
	// One save at a time, so the last order always wins
	const saving = React.useRef<Promise<unknown>>(Promise.resolve());
	const move = (keys: ReadonlySet<string>, index: number) => {
		if (!overview) return;
		const galleries = moveItems(overview.galleries, keys, index);
		const order = galleries.map((row) => row._key);
		if (order.join() === overview.galleries.map((row) => row._key).join()) return;
		setOverview({ ...overview, galleries });
		setNotice("");
		setProblem("");
		saving.current = saving.current
			.then(() => call(`plugins/${PLUGIN_ID}/order`, "POST", { order }))
			.catch((reason) => setProblem(`The new order wasn't saved. ${messageOf(reason)}`));
	};
	const { drop, handlers } = useReorder(overview?.galleries ?? [], move);

	const pages = overview?.galleries.map(refOf) ?? [];
	const outOfOrder = overview?.albums.filter((album) => inOrder(album.pages, pages, (page) => page).join() !== album.pages.join()) ?? [];
	const applyOrder = async () => {
		setApplying(true);
		setProblem("");
		try {
			await saving.current;
			const waiting: string[] = [];
			for (const album of outOfOrder) {
				const published = await changeAlbum(album, (content) => sortAlbum(content, album.blockKey, album.at, pages));
				if (!published) waiting.push(album.title);
			}
			setNotice(waiting.length ? publishYourself(waiting) : "The album order is updated.");
		} catch (reason) {
			setProblem(messageOf(reason));
		}
		await load();
		setApplying(false);
	};

	let body: React.ReactNode;
	if (error) body = <Note bad>{error}</Note>;
	else if (!overview) body = <Loader />;
	else if (open) {
		body = (
			<GalleryEditor
				row={open === "new" ? undefined : open}
				overview={overview}
				onClose={() => {
					setOpen(undefined);
					void load();
				}}
			/>
		);
	} else {
		const words = search.trim().toLowerCase();
		const shown = overview.galleries.filter((row) => row.title.toLowerCase().includes(words));
		body = (
			<>
				<div className="gwa-row">
					<h1>Galleries</h1>
					{overview.galleries.length > 1 && !words && <span className="gwa-quiet">Drag to reorder.</span>}
					<span className="gwa-push" />
					<Button variant="primary" onClick={() => setOpen("new")}>
						New gallery
					</Button>
				</div>
				{overview.galleries.length > 8 && (
					<input type="search" aria-label="Search galleries" placeholder="Search galleries" value={search} onChange={(event) => setSearch(event.target.value)} />
				)}
				{problem && <Note bad>{problem}</Note>}
				{notice && <Note>{notice}</Note>}
				{outOfOrder.length > 0 && (
					<div className="gwa-note gwa-row">
						<span>
							Visitors see a different order in {outOfOrder.map((album) => `“${album.title}”`).join(", ")}.
						</span>
						<Button size="sm" className="gwa-push" disabled={applying} onClick={() => void applyOrder()}>
							{applying ? "Updating…" : outOfOrder.length === 1 ? "Use this order in the album" : "Use this order in the albums"}
						</Button>
					</div>
				)}
				{overview.galleries.length === 0 && <Note>No galleries yet. Create one and drop your pictures in.</Note>}
				{overview.galleries.length > 0 && shown.length === 0 && <Note>No galleries match your search.</Note>}
				<ul className="gwa-cards" {...(words ? {} : handlers)}>
					{shown.map((row, index) => (
						<li key={row._key} className="gwa-slot" draggable={!words} data-key={row._key} data-drop={drop?.key === row._key ? drop.side : undefined}>
							<Press className="gwa-card" onPress={() => setOpen(row)}>
								{row.cover ? <Thumb image={row.cover} /> : <span className="gwa-thumb" />}
								<span>
									<strong>{row.title}</strong>
									<span className="gwa-quiet">
										{plural(row.count, "picture")}
										{row.status === "published" ? "" : ` · ${row.status}`}
									</span>
								</span>
							</Press>
							{!words && shown.length > 1 && (
								<span className="gwa-steps">
									<button type="button" aria-label={`Move ${row.title} earlier`} disabled={index === 0} onClick={() => move(new Set([row._key]), index - 1)}>
										←
									</button>
									<button
										type="button"
										aria-label={`Move ${row.title} later`}
										disabled={index === shown.length - 1}
										onClick={() => move(new Set([row._key]), index + 2)}
									>
										→
									</button>
								</span>
							)}
						</li>
					))}
				</ul>
			</>
		);
	}
	return (
		<div className="gwa">
			<style>{css}</style>
			{body}
		</div>
	);
}

function GalleryEditor({ row, overview, onClose }: { row?: GalleryRow; overview: Overview; onClose: () => void }) {
	const [entry, setEntry] = React.useState<{ item?: Entry; rev?: string; content: Block[]; at: number }>();
	const [title, setTitle] = React.useState("");
	const [description, setDescription] = React.useState("");
	const [cover, setCover] = React.useState<string>();
	const [images, setImages] = React.useState<GalleryImage[]>([]);
	const [columns, setColumns] = React.useState(3);
	const [look, setLook] = React.useState<Partial<Record<LookKey, string>>>({});
	const [inAlbums, setInAlbums] = React.useState<boolean[]>([]);
	const [albums, setAlbums] = React.useState(overview.albums);
	const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
	const [editing, setEditing] = React.useState<string>();
	const [picking, setPicking] = React.useState(false);
	const [dirty, setDirty] = React.useState(false);
	const [busy, setBusy] = React.useState("");
	const [error, setError] = React.useState("");
	const [notice, setNotice] = React.useState("");
	const [path, setPath] = React.useState<string>();

	const collection = row?.collection ?? overview.home.collection;
	const field = row?.field ?? overview.home.field;
	const lastChecked = React.useRef<string | undefined>(undefined);
	const fileInput = React.useRef<HTMLInputElement>(null);

	const change = <T,>(set: React.Dispatch<React.SetStateAction<T>>) => (value: React.SetStateAction<T>) => {
		set(value);
		setDirty(true);
		setNotice("");
	};
	const changeImages = change(setImages);

	React.useEffect(() => {
		if (!row) {
			setInAlbums(overview.albums.map(() => overview.albums.length === 1));
			setEntry({ content: [], at: -1 });
			return;
		}
		let current = true;
		void addressOf(row).then((path) => current && setPath(path));
		call<{ item: Entry; _rev?: string }>(entryPathOf(row))
			.then(({ item, _rev }) => {
				if (!current) return;
				const content: Block[] = Array.isArray(item.data[field]) ? item.data[field] : [];
				const keyed = row.blockKey ? content.findIndex((block) => block._key === row.blockKey) : row.at;
				const gallery = content[keyed];
				if (gallery?._type !== "gallery") throw new Error("This gallery is no longer on its page.");
				setTitle(String(item.data.title ?? ""));
				setImages(withKeys(Array.isArray(gallery.images) ? gallery.images : []));
				setColumns(gallery.columns ?? 3);
				setLook(lookOf(content, keyed));
				const details = detailsIn(content[keyed - 1]);
				setDescription(details.description ?? "");
				setCover(details.cover);
				setInAlbums(overview.albums.map((album) => album.pages.includes(`${row.collection}:${row.id}`)));
				setEntry({ item, rev: _rev, content, at: keyed });
			})
			.catch((reason) => current && setError(messageOf(reason)));
		return () => {
			current = false;
		};
	}, [row, field, overview.albums]);

	// Unsaved work: warn before leaving the page or following another link in the admin
	const unsaved = dirty || busy !== "";
	React.useEffect(() => {
		if (!unsaved) return;
		const leave = (event: BeforeUnloadEvent) => event.preventDefault();
		const follow = (event: MouseEvent) => {
			const link = (event.target as Element).closest?.("a[href]");
			if (!link || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey) return;
			if (confirm("Leave without saving this gallery?")) return;
			event.preventDefault();
			event.stopPropagation();
		};
		addEventListener("beforeunload", leave);
		document.addEventListener("click", follow, true);
		return () => {
			removeEventListener("beforeunload", leave);
			document.removeEventListener("click", follow, true);
		};
	}, [unsaved]);

	const upload = async (list: Iterable<File>) => {
		const files = [...list]
			.filter((file) => file.type.startsWith("image/") || /\.(avif|jxl|heic)$/i.test(file.name))
			.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
		if (!files.length) {
			setError("Those files aren't pictures.");
			return;
		}
		setError("");
		const added: Array<GalleryImage | undefined> = [];
		const failed: string[] = [];
		let done = 0;
		let next = 0;
		setBusy(`Uploading 0 of ${files.length}…`);
		const worker = async () => {
			while (next < files.length) {
				const index = next++;
				const file = files[index]!;
				try {
					const form = new FormData();
					form.append("file", file);
					form.append("deduplicate", "true");
					// The browser knows which way up a photo goes
					const size = await sizeOf(file);
					if (size) {
						form.append("width", String(size.width));
						form.append("height", String(size.height));
					}
					added[index] = imageFromMedia((await call<{ item: UploadedMedia }>("media", "POST", form)).item);
				} catch (reason) {
					failed.push(`${file.name}: ${messageOf(reason)}`);
				}
				setBusy(`Uploading ${++done} of ${files.length}…`);
			}
		};
		await Promise.all(Array.from({ length: UPLOADS_AT_ONCE }, worker));
		const good = added.filter((image) => image !== undefined);
		if (good.length) changeImages((images) => [...images, ...good]);
		if (failed.length) setError(`${plural(failed.length, "picture")} couldn't be uploaded:\n${failed.join("\n")}`);
		setBusy("");
	};

	const save = async (publish: boolean) => {
		if (!entry) return;
		if (!title.trim()) {
			setError("Give the gallery a title first.");
			return;
		}
		setBusy(publish ? "Publishing…" : "Saving…");
		setError("");
		setNotice("");
		try {
			const old = entry.content[entry.at];
			const gallery = { ...old, _type: "gallery", _key: old?._key ?? newKey(), images, columns };
			const content = replaceGallery(entry.content, entry.at, gallery, look, { description, cover });
			const data = { title: title.trim(), [field]: content };
			let saved = entry.item
				? await call<{ item: Entry; _rev?: string }>(entryPathOf({ collection, id: entry.item.id }), "PUT", { data, _rev: entry.rev })
				: await call<{ item: Entry; _rev?: string }>(`content/${encodeURIComponent(collection)}`, "POST", { data });
			const here = { collection, id: saved.item.id };
			// Remember the page now, so trying again after a later error can't make a second one
			const remember = () => setEntry({ item: saved.item, rev: saved._rev, content, at: content.indexOf(gallery) });
			remember();
			if (publish) {
				await call(`${entryPathOf(here)}/publish`, "POST", { _rev: saved._rev });
				saved = await call(entryPathOf(here));
				remember();
			}

			const waiting: string[] = [];
			const updated = [...albums];
			for (const [index, album] of albums.entries()) {
				const ref = `${collection}:${here.id}`;
				const shown = inAlbums[index] ?? false;
				if (album.pages.includes(ref) === shown) continue;
				const published = await changeAlbum(album, (content) => setInAlbum(content, album.blockKey, album.at, ref, shown));
				if (!published) waiting.push(album.title);
				updated[index] = { ...album, pages: shown ? [...album.pages, ref] : album.pages.filter((page) => page !== ref) };
				setAlbums([...updated]);
			}

			setDirty(false);
			const live = saved.item.status === "published";
			if (live) setPath(await addressOf(here));
			setNotice(
				(publish ? "Published." : live ? "Saved as a draft. Visitors still see the published version." : "Saved as a draft.") +
					(waiting.length ? ` ${publishYourself(waiting)}` : ""),
			);
		} catch (reason) {
			setError(messageOf(reason));
		} finally {
			setBusy("");
		}
	};

	const unpublish = async () => {
		if (!entry?.item) return;
		const what = row?.alone === false ? `Unpublish the whole page "${title}", with everything else on it?` : `Unpublish "${title}"?`;
		if (!confirm(`${what} Visitors won't see it on the site or in albums until you publish it again. Nothing is deleted.`)) return;
		setBusy("Unpublishing…");
		setError("");
		setNotice("");
		try {
			const here = entryPathOf({ collection, id: entry.item.id });
			await call(`${here}/unpublish`, "POST", { _rev: entry.rev });
			const { item, _rev } = await call<{ item: Entry; _rev?: string }>(here);
			setEntry({ ...entry, item, rev: _rev });
			setNotice("Unpublished. It's now a draft that only people who can sign in will see.");
		} catch (reason) {
			setError(messageOf(reason));
		} finally {
			setBusy("");
		}
	};

	const trash = async () => {
		if (!entry?.item || !confirm(`Move "${title}" to the trash? Its pictures stay in the media library.`)) return;
		setBusy("Moving to the trash…");
		try {
			await call(entryPathOf({ collection, id: entry.item.id }), "DELETE");
			onClose();
		} catch (reason) {
			setError(messageOf(reason));
			setBusy("");
		}
	};

	const check = React.useCallback(
		(key: string, range: boolean) => {
			const from = images.findIndex((image) => image._key === lastChecked.current);
			const to = images.findIndex((image) => image._key === key);
			setSelected((selected) => {
				const next = new Set(selected);
				const on = !selected.has(key);
				const keys = range && from >= 0 ? images.slice(Math.min(from, to), Math.max(from, to) + 1).map((image) => image._key!) : [key];
				for (const each of keys) on ? next.add(each) : next.delete(each);
				return next;
			});
			lastChecked.current = key;
		},
		[images],
	);

	const back = () => {
		if (!unsaved || confirm("Leave without saving this gallery?")) onClose();
	};
	if (!entry) return error ? <><Note bad>{error}</Note><div><Button onClick={onClose}>Back to galleries</Button></div></> : <Loader />;

	const working = busy !== "";
	const live = entry.item?.status === "published";
	const waiting = live && !!entry.item?.draftRevisionId && entry.item.draftRevisionId !== entry.item.liveRevisionId;
	const status = !entry.item ? "Not saved yet" : waiting ? "Published, with changes visitors can't see yet" : live ? "Published" : entry.item.status === "scheduled" ? "Scheduled" : "Draft";
	const coverKey = coverOf(images, cover)?._key;
	const editingIndex = images.findIndex((image) => image._key === editing);
	return (
		<>
			<div className="gwa-row">
				<Button variant="ghost" onClick={back}>
					← Galleries
				</Button>
				<span className="gwa-push gwa-quiet" role="status">
					{busy || (dirty ? `${status} · Unsaved changes` : status)}
				</span>
				{path && live && (
					<a className="gwa-link" href={path} target="_blank" rel="noopener">
						View
					</a>
				)}
				<Button disabled={working || !dirty} onClick={() => void save(false)}>
					Save draft
				</Button>
				{live && (
					<Button disabled={working} onClick={() => void unpublish()}>
						Unpublish
					</Button>
				)}
				<Button variant="primary" disabled={working || (live && !waiting && !dirty)} onClick={() => void save(true)}>
					Publish
				</Button>
			</div>
			{error && <Note bad>{error}</Note>}
			{notice && <Note>{notice}</Note>}

			<label className="gwa-field">
				<span>Title</span>
				<input value={title} maxLength={200} autoFocus={!row} onChange={(event) => change(setTitle)(event.target.value)} />
			</label>

			<label className="gwa-field">
				<span>Description (optional)</span>
				<textarea rows={3} value={description} onChange={(event) => change(setDescription)(event.target.value)} />
				<span className="gwa-quiet">Shown above the pictures, and under the cover in albums.</span>
			</label>

			<DropArea disabled={working} onFiles={(files) => void upload(files)}>
				<strong>Drop pictures here</strong>
				<div className="gwa-row">
					<Button variant="primary" disabled={working} onClick={() => fileInput.current?.click()}>
						Upload pictures
					</Button>
					<Button disabled={working} onClick={() => setPicking(true)}>
						Choose from media library
					</Button>
				</div>
				<input
					ref={fileInput}
					type="file"
					accept="image/*"
					multiple
					hidden
					onChange={(event) => {
						const files = [...(event.target.files ?? [])];
						event.target.value = "";
						if (files.length) void upload(files);
					}}
				/>
			</DropArea>

			{images.length > 0 && (
				<>
					<div className="gwa-row">
						<h2>{plural(images.length, "picture")}</h2>
						<span className="gwa-quiet">Drag to reorder. Click a picture to caption it or make it the cover.</span>
						<span className="gwa-push" />
						<Button size="sm" onClick={() => setSelected(new Set(images.map((image) => image._key!)))}>
							Select all
						</Button>
						<Button size="sm" onClick={() => changeImages(sortImages)}>
							Sort by caption
						</Button>
						<Button size="sm" onClick={() => changeImages((images) => [...images].reverse())}>
							Reverse order
						</Button>
					</div>
					<Tiles images={images} coverKey={coverKey} selected={selected} onCheck={check} onOpen={setEditing} onMove={(keys, index) => changeImages((images) => moveItems(images, keys, index))} />
				</>
			)}
			{selected.size > 0 && (
				<div className="gwa-bar gwa-row">
					<strong>{selected.size} selected</strong>
					{selected.size === 1 && (
						<Button size="sm" onClick={() => change(setCover)([...selected][0])}>
							Use as cover
						</Button>
					)}
					<Button size="sm" onClick={() => changeImages((images) => moveItems(images, selected, 0))}>
						Move to start
					</Button>
					<Button size="sm" onClick={() => changeImages((images) => moveItems(images, selected, images.length))}>
						Move to end
					</Button>
					<Button
						size="sm"
						variant="destructive"
						onClick={() => {
							changeImages((images) => images.filter((image) => !selected.has(image._key!)));
							setSelected(new Set());
						}}
					>
						Remove from gallery
					</Button>
					<Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
						Clear
					</Button>
				</div>
			)}

			<section className="gwa-panel">
				<h2>Look</h2>
				<div className="gwa-fields">
					<label className="gwa-field">
						<span>Columns</span>
						<select value={columns} onChange={(event) => change(setColumns)(Number(event.target.value))}>
							{[...new Set([1, 2, 3, 4, 5, 6, columns])].map((count) => (
								<option key={count}>{count}</option>
							))}
						</select>
					</label>
					{LOOK_KEYS.map((key) => (
						<label key={key} className="gwa-field">
							<span>{LOOK[key].label}</span>
							<select value={look[key] ?? "default"} onChange={(event) => change(setLook)({ ...look, [key]: event.target.value })}>
								<option value="default">Same as the rest of the site</option>
								{choicesOf(key).map((choice) => (
									<option key={choice.value} value={choice.value}>
										{choice.label}
									</option>
								))}
							</select>
						</label>
					))}
				</div>
			</section>

			{albums.length > 0 && (
				<section className="gwa-panel">
					<h2>Show in albums</h2>
					{albums.map((album, index) => (
						<label key={`${album.collection}:${album.id}:${album.at}`} className="gwa-row">
							<input
								type="checkbox"
								checked={inAlbums[index] ?? false}
								onChange={(event) => change(setInAlbums)(albums.map((_, each) => (each === index ? event.target.checked : (inAlbums[each] ?? false))))}
							/>
							{album.title}
						</label>
					))}
				</section>
			)}

			{entry.item && (
				<div className="gwa-row">
					<a className="gwa-link" href={`/_emdash/admin/content/${encodeURIComponent(collection)}/${encodeURIComponent(entry.item.id)}`}>
						Open in the page editor
					</a>
					<span className="gwa-push" />
					{(row?.alone ?? true) && (
						<Button variant="destructive" disabled={working} onClick={() => void trash()}>
							Move to trash
						</Button>
					)}
				</div>
			)}

			{editingIndex >= 0 && (
				<PictureDialog
					key={editing}
					image={images[editingIndex]!}
					index={editingIndex}
					total={images.length}
					isCover={editing === coverKey}
					onCover={() => change(setCover)(editing)}
					onChange={(patch) => changeImages((images) => images.map((image) => (image._key === editing ? { ...image, ...patch } : image)))}
					onPlace={(index) => changeImages((images) => moveItems(images, new Set([editing!]), index > editingIndex ? index + 1 : index))}
					onStep={(step) => setEditing(images[editingIndex + step]?._key)}
					onClose={() => setEditing(undefined)}
				/>
			)}
			<MediaPickerModal
				open={picking}
				onOpenChange={setPicking}
				multiple
				localOnly
				hideUrlInput
				mediaKind="image"
				mimeTypeFilter="image/"
				title="Add pictures"
				onSelect={(item) => changeImages((images) => [...images, imageFromMedia(item)])}
				onSelectMany={(items) => changeImages((images) => [...images, ...items.map(imageFromMedia)])}
			/>
		</>
	);
}

async function sizeOf(file: File): Promise<{ width: number; height: number } | undefined> {
	const url = URL.createObjectURL(file);
	try {
		const image = new Image();
		image.src = url;
		await image.decode();
		return image.naturalWidth && image.naturalHeight ? { width: image.naturalWidth, height: image.naturalHeight } : undefined;
	} catch {
		return undefined;
	} finally {
		URL.revokeObjectURL(url);
	}
}

const hasFiles = (event: React.DragEvent) => event.dataTransfer.types.includes("Files");

function DropArea({ disabled, onFiles, children }: { disabled: boolean; onFiles: (files: File[]) => void; children: React.ReactNode }) {
	const [over, setOver] = React.useState(false);
	const accept = (event: React.DragEvent) => {
		if (!hasFiles(event)) return;
		event.preventDefault();
		if (!disabled) setOver(true);
	};
	return (
		<div
			className="gwa-drop"
			data-over={over ? "" : undefined}
			onDragEnter={accept}
			onDragOver={accept}
			onDragLeave={() => setOver(false)}
			onDrop={(event) => {
				if (!hasFiles(event)) return;
				event.preventDefault();
				setOver(false);
				if (!disabled) onFiles([...event.dataTransfer.files]);
			}}
		>
			{children}
		</div>
	);
}

interface TilesProps {
	images: GalleryImage[];
	coverKey?: string;
	selected: ReadonlySet<string>;
	onCheck: (key: string, range: boolean) => void;
	onOpen: (key: string) => void;
	onMove: (keys: ReadonlySet<string>, index: number) => void;
}

/** A button that can sit inside something draggable. Firefox doesn't start a drag from a real one. */
function Press({ onPress, ...rest }: { onPress: () => void } & React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			{...rest}
			role="button"
			tabIndex={0}
			onClick={onPress}
			onKeyDown={(event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				onPress();
			}}
		/>
	);
}

/** Drag and drop for any list whose elements carry their item's key in `data-key`. */
function useReorder(items: Array<{ _key?: string }>, onMove: TilesProps["onMove"], selected?: ReadonlySet<string>) {
	const dragging = React.useRef<string | undefined>(undefined);
	const [drop, setDrop] = React.useState<{ key: string; side: "before" | "after" }>();
	const itemOf = (event: React.DragEvent) => (event.target as Element).closest<HTMLElement>("[data-key]");
	const track = (event: React.DragEvent) => {
		if (!dragging.current) return;
		// The gaps accept a drop too, and use the last place marked
		event.preventDefault();
		event.dataTransfer.dropEffect = "move";
		const item = itemOf(event);
		if (!item) return;
		const box = item.getBoundingClientRect();
		const firstHalf = event.clientX < box.left + box.width / 2;
		const side = firstHalf === (getComputedStyle(item).direction !== "rtl") ? "before" : "after";
		if (drop?.key !== item.dataset.key || drop?.side !== side) setDrop({ key: item.dataset.key!, side });
	};
	const handlers = {
		// A quick drop can come right after entering, with no dragover between
		onDragEnter: track,
		onDragOver: track,
		onDragStart(event: React.DragEvent) {
			dragging.current = itemOf(event)?.dataset.key;
			event.dataTransfer.effectAllowed = "move";
			event.dataTransfer.setData("text/plain", "");
		},
		onDrop(event: React.DragEvent) {
			const key = dragging.current;
			if (!key || !drop) return;
			event.preventDefault();
			const index = items.findIndex((item) => item._key === drop.key) + (drop.side === "after" ? 1 : 0);
			// Dragging one of the selected pictures takes the others along
			onMove(selected?.has(key) ? selected : new Set([key]), index);
		},
		onDragEnd() {
			dragging.current = undefined;
			setDrop(undefined);
		},
	};
	return { drop, handlers };
}

function Tiles({ images, coverKey, selected, onCheck, onOpen, onMove }: TilesProps) {
	const { drop, handlers } = useReorder(images, onMove, selected);
	return (
		<ul className="gwa-tiles" {...handlers}>
			{images.map((image, index) => (
				<Tile
					key={image._key}
					image={image}
					index={index}
					cover={image._key === coverKey}
					on={selected.has(image._key!)}
					drop={drop?.key === image._key ? drop?.side : undefined}
					onCheck={onCheck}
					onOpen={onOpen}
				/>
			))}
		</ul>
	);
}

interface TileProps {
	image: GalleryImage;
	index: number;
	cover: boolean;
	on: boolean;
	drop?: string;
	onCheck: TilesProps["onCheck"];
	onOpen: TilesProps["onOpen"];
}

const Tile = React.memo(function Tile({ image, index, cover, on, drop, onCheck, onOpen }: TileProps) {
	const name = image.caption || image.alt || "No caption";
	return (
		<li className="gwa-tile" draggable data-key={image._key} data-on={on ? "" : undefined} data-drop={drop}>
			<Press aria-label={`Edit picture ${index + 1}${cover ? ", the cover" : ""}: ${name}`} onPress={() => onOpen(image._key!)}>
				<Thumb image={image} />
				<span className={image.caption || image.alt ? undefined : "gwa-quiet"}>{name}</span>
			</Press>
			{cover && <span className="gwa-badge" aria-hidden="true">Cover</span>}
			<label>
				<input
					type="checkbox"
					aria-label={`Select picture ${index + 1}`}
					checked={on}
					onChange={(event) => onCheck(image._key!, (event.nativeEvent as MouseEvent).shiftKey)}
				/>
			</label>
		</li>
	);
});

interface PictureDialogProps {
	image: GalleryImage;
	index: number;
	total: number;
	isCover: boolean;
	onCover: () => void;
	onChange: (patch: Partial<GalleryImage>) => void;
	onPlace: (index: number) => void;
	onStep: (step: number) => void;
	onClose: () => void;
}

function PictureDialog({ image, index, total, isCover, onCover, onChange, onPlace, onStep, onClose }: PictureDialogProps) {
	const dialog = React.useRef<HTMLDialogElement>(null);
	const [place, setPlace] = React.useState(String(index + 1));
	React.useEffect(() => dialog.current?.showModal(), []);
	React.useEffect(() => setPlace(String(index + 1)), [index]);
	const applyPlace = () => {
		const wanted = Math.round(Number(place));
		if (wanted >= 1 && wanted !== index + 1) onPlace(Math.min(wanted, total) - 1);
		else setPlace(String(index + 1));
	};
	return (
		<dialog ref={dialog} className="gwa-dialog" aria-label={`Picture ${index + 1} of ${total}`} onClose={onClose}>
			<img src={urlOf(image)} alt="" />
			<label className="gwa-field">
				<span>Caption</span>
				<textarea rows={2} autoFocus value={image.caption ?? ""} onChange={(event) => onChange({ caption: event.target.value || undefined })} />
			</label>
			<label className="gwa-field">
				<span>Description for people who can't see the picture</span>
				<input value={image.alt ?? ""} onChange={(event) => onChange({ alt: event.target.value })} />
			</label>
			<div className="gwa-row">
				<label className="gwa-row">
					Position
					<input
						type="number"
						min={1}
						max={total}
						value={place}
						style={{ width: "6rem" }}
						onChange={(event) => setPlace(event.target.value)}
						onBlur={applyPlace}
						onKeyDown={(event) => event.key === "Enter" && applyPlace()}
					/>
					of {total}
				</label>
				<Button disabled={isCover} onClick={onCover}>
					{isCover ? "This is the cover" : "Use as cover"}
				</Button>
				<span className="gwa-push" />
				<Button disabled={index === 0} onClick={() => onStep(-1)}>
					Previous
				</Button>
				<Button disabled={index === total - 1} onClick={() => onStep(1)}>
					Next
				</Button>
				<Button variant="primary" onClick={onClose}>
					Done
				</Button>
			</div>
		</dialog>
	);
}

export const pages: PluginAdminExports["pages"] = { "/": GalleriesPage };
