/** The full-size viewer. One dialog is shared by every gallery on the page. */

interface Picture {
	id: string;
	link: HTMLAnchorElement;
	thumb: HTMLImageElement;
	caption: string;
}

const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

let dialog: HTMLDialogElement | undefined;
let pictures: Picture[] = [];
let shownGallery: HTMLElement;
let position = 0;
let active = false;
let addedHistory = false;
/** Goes up with each picture shown, so a slow download can't replace a newer one. */
let turn = 0;
let playing = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Fills the ring on the pause button while the timer runs. */
let countdown: Animation | undefined;
let awake: WakeLockSentinel | undefined;
/** The last picture, on its way out. */
let fading: HTMLImageElement | undefined;

const part = <T extends Element>(name: string) => dialog!.querySelector<T>(`.gallery-wall-viewer__${name}`)!;

const viewerOn = (gallery: HTMLElement) => {
	const style = gallery.previousElementSibling;
	const own = style?.classList.contains("gallery-wall-style") ? (style as HTMLElement).dataset.viewer : undefined;
	return (own ?? gallery.dataset.viewer) !== "off";
};

function picturesOf(gallery: HTMLElement): Picture[] {
	return [...gallery.querySelectorAll<HTMLElement>(".gallery-wall__item")].flatMap((item) => {
		const link = item.querySelector<HTMLAnchorElement>(".gallery-wall__link");
		// EmDash can put a light and a dark picture in the same place
		const thumb = [...item.querySelectorAll("img")].find((img) => img.offsetParent) ?? item.querySelector("img");
		if (!link || !thumb) return [];
		return [{ id: item.id, link, thumb, caption: item.querySelector(".gallery-wall__caption")?.textContent?.trim() ?? "" }];
	});
}

/** How many pictures come before the first one on this page, and how many the whole gallery has. */
const before = (gallery: HTMLElement) => Number(gallery.dataset.start) || 0;
const total = (gallery: HTMLElement) => Number(gallery.dataset.total) || 0;
const nextPage = (gallery: HTMLElement) => gallery.querySelector<HTMLAnchorElement>("[data-more]");

const loads = new WeakMap<HTMLElement, Promise<boolean>>();

/** Add the gallery's next page of pictures below the ones already shown. False when that didn't work. */
function loadMore(gallery: HTMLElement): Promise<boolean> {
	const running = loads.get(gallery);
	if (running) return running;
	const link = nextPage(gallery);
	if (!link) return Promise.resolve(false);
	const load = (async () => {
		link.setAttribute("aria-busy", "true");
		try {
			const response = await fetch(link.href);
			if (!response.ok) return false;
			const page = new DOMParser().parseFromString(await response.text(), "text/html");
			const more = page.querySelector<HTMLElement>(`.gallery-wall[data-gallery="${CSS.escape(gallery.dataset.gallery ?? "")}"]`);
			const from = more?.querySelector(".gallery-wall__items");
			const lists = gallery.querySelectorAll<HTMLElement>(".gallery-wall__items");
			const list = lists[lists.length - 1];
			if (!more || !from?.children.length || !list) return false;
			// Masonry gets a new set of columns, so the pictures already there don't move
			if (getComputedStyle(list).columnCount !== "auto") list.after(document.importNode(from, true));
			else list.append(...[...from.children].map((item) => document.importNode(item, true)));

			const following = nextPage(more);
			if (following) link.href = following.getAttribute("href")!;
			else link.remove();
			const shown = gallery.querySelector(".gallery-wall__shown");
			const last = before(gallery) + gallery.querySelectorAll(".gallery-wall__item").length;
			if (shown) shown.textContent = `${before(gallery) + 1}–${last} of ${total(gallery)}`;
			prepare(gallery);
			return true;
		} catch {
			return false;
		} finally {
			link.removeAttribute("aria-busy");
			loads.delete(gallery);
		}
	})();
	loads.set(gallery, load);
	return load;
}

const fullUrl = (picture: Picture) => picture.link.href || picture.thumb.currentSrc || picture.thumb.src;

function show(index: number, fade = false) {
	position = index;
	const picture = pictures[position]!;
	const image = part<HTMLImageElement>("stage").querySelector("img")!;
	const stage = part<HTMLElement>("stage");
	const mine = ++turn;
	stopTimer();
	fading?.remove();
	if (fade && !lessMotion()) fadeOut(image);

	// Show the small picture at once, then swap in the original when it has arrived
	const { thumb } = picture;
	const width = Number(thumb.getAttribute("width")) || thumb.naturalWidth;
	const height = Number(thumb.getAttribute("height")) || thumb.naturalHeight;
	if (width && height) {
		image.width = width;
		image.height = height;
	}
	image.alt = thumb.alt;
	image.src = thumb.currentSrc || thumb.src;
	stage.dataset.loading = "";
	const full = new Image();
	full.src = fullUrl(picture);
	full
		.decode()
		.then(() => {
			if (mine !== turn) return;
			image.width = full.naturalWidth || width;
			image.height = full.naturalHeight || height;
			image.src = full.src;
		})
		// The small picture stays when the original can't be loaded
		.catch(() => {})
		.finally(() => {
			if (mine !== turn) return;
			delete stage.dataset.loading;
			wait();
		});

	part("caption").textContent = picture.caption;
	part("count").textContent = `${before(shownGallery) + position + 1} / ${total(shownGallery) || pictures.length}`;
	part<HTMLAnchorElement>("original").href = fullUrl(picture);
	for (const button of dialog!.querySelectorAll<HTMLElement>("[data-step]")) button.hidden = pictures.length < 2;
	// Fetch the next page of a big gallery before it's needed
	if (position > pictures.length - 5 && nextPage(shownGallery)) void loadMore(shownGallery).then(refresh);

	// Have the pictures on both sides ready
	for (const step of [1, -1]) {
		const next = pictures[position + step];
		if (next && next !== picture) new Image().src = fullUrl(next);
	}
}

/** Pick up pictures that were added while the viewer is open. */
function refresh() {
	if (active) pictures = picturesOf(shownGallery);
}

/** Leave a copy of the picture on top of the next one, and fade it out. */
function fadeOut(image: HTMLImageElement) {
	const copy = image.cloneNode() as HTMLImageElement;
	fading = copy;
	copy.alt = "";
	image.after(copy);
	copy.animate({ opacity: [1, 0] }, { duration: 600, fill: "forwards" });
	setTimeout(() => copy.remove(), 600);
}

const seconds = () => Number(shownGallery.dataset.slideshow) || 0;
const lessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function stopTimer() {
	clearTimeout(timer);
	countdown?.cancel();
}

/** Move on once the picture has been shown for long enough. */
function wait() {
	stopTimer();
	if (!playing) return;
	if (!lessMotion()) countdown = part<SVGElement>("ring").animate({ strokeDashoffset: [1, 0] }, seconds() * 1000);
	timer = setTimeout(async () => {
		const mine = turn;
		await move(1, true);
		// The last picture, when the gallery was opened partway through
		if (playing && mine === turn) play(false);
	}, seconds() * 1000);
}

function play(on: boolean) {
	if (on === playing) return;
	playing = on;
	const button = part<HTMLElement>("play");
	button.innerHTML = on ? icon(PAUSE) + RING : icon(PLAY);
	button.title = on ? "Pause slideshow" : "Play slideshow";
	button.setAttribute("aria-label", button.title);
	// Reading out every picture would drown out everything else
	part("count").setAttribute("aria-live", on ? "off" : "polite");
	// The picture that's loading starts the wait when it arrives
	if (!on || part<HTMLElement>("stage").dataset.loading === undefined) wait();
	void keepAwake();
}

/** Phones would otherwise turn off the screen in the middle of a slideshow. */
async function keepAwake() {
	const old = awake;
	awake = undefined;
	void old?.release().catch(() => {});
	if (!playing) return;
	// Not every browser has this, and it can say no
	const lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
	if (playing && !awake) awake = lock;
	else void lock?.release().catch(() => {});
}

async function move(step: number, auto = false) {
	if (pictures.length < 2) return;
	const mine = turn;
	const wholeGallery = !before(shownGallery) && !nextPage(shownGallery);
	let index = position + step;
	if (index >= pictures.length && nextPage(shownGallery)) {
		await loadMore(shownGallery);
		// Closed, or already on another picture
		if (!active || mine !== turn || (auto && !playing)) return;
		refresh();
		if (index >= pictures.length) return;
	}
	if (index < 0 || index >= pictures.length) {
		if (!wholeGallery) return;
		index = (index + pictures.length) % pictures.length;
	}
	show(index, auto);
	name();
}

function jump(index: number) {
	show(index);
	name();
}

/** Put the picture's name in the address, so it can be shared. */
function name() {
	history.replaceState(history.state, "", `#${pictures[position]!.id}`);
}

function open(gallery: HTMLElement, index: number, fromAddress = false) {
	dialog ??= build();
	if (!dialog.isConnected) document.body.append(dialog);
	shownGallery = gallery;
	pictures = picturesOf(gallery);
	if (!pictures.length) return;
	show(index);
	if (!dialog.open) dialog.showModal();
	const button = part<HTMLElement>("play");
	button.hidden = !seconds() || Math.max(pictures.length, total(gallery)) < 2;
	// So the space bar starts the slideshow
	if (!button.hidden) button.focus();
	active = true;
	document.documentElement.style.overflow = "hidden";
	addedHistory = !fromAddress;
	// The address names the picture, so it can be shared, and Back closes the viewer
	if (!fromAddress) history.pushState(history.state, "", `#${pictures[position]!.id}`);
}

/** Runs at once for our own buttons and Back. The browser's close event, which covers Esc, can come later. */
function close() {
	if (!active) return;
	active = false;
	play(false);
	fading?.remove();
	dialog!.close();
	turn++;
	document.documentElement.style.overflow = "";
	const picture = pictures[position];
	if (location.hash === `#${picture?.id}`) {
		if (addedHistory) history.back();
		else history.replaceState(history.state, "", location.pathname + location.search);
	}
	addedHistory = false;
	picture?.link.focus({ preventScroll: true });
	picture?.link.scrollIntoView({ block: "nearest" });
}

const PLAY = "M8 5l11 7-11 7z";
const PAUSE = "M9 5v14M15 5v14";
const RING = `<svg class="gallery-wall-viewer__ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18.5" pathLength="1"/></svg>`;

function build(): HTMLDialogElement {
	const element = document.createElement("dialog");
	element.className = "gallery-wall-viewer";
	element.setAttribute("aria-label", "Picture viewer");
	element.innerHTML = `
		<div class="gallery-wall-viewer__bar">
			<span class="gallery-wall-viewer__count" aria-live="polite"></span>
			<button type="button" class="gallery-wall-viewer__play" aria-label="Play slideshow" title="Play slideshow">${icon(PLAY)}</button>
			<a class="gallery-wall-viewer__original" target="_blank" rel="noopener" aria-label="Open the original file" title="Open the original file">${icon("M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5")}</a>
			<button type="button" data-close autofocus aria-label="Close" title="Close">${icon("M6 6l12 12M18 6L6 18")}</button>
		</div>
		<div class="gallery-wall-viewer__stage">
			<button type="button" class="gallery-wall-viewer__step" data-step="-1" aria-label="Previous picture">${icon("M15 5l-7 7 7 7")}</button>
			<img alt="">
			<button type="button" class="gallery-wall-viewer__step" data-step="1" aria-label="Next picture">${icon("M9 5l7 7-7 7")}</button>
		</div>
		<div class="gallery-wall-viewer__caption"></div>`;

	element.addEventListener("click", (event) => {
		const target = event.target as Element;
		if (target.closest(".gallery-wall-viewer__play")) return play(!playing);
		// Anything else means the visitor has taken over
		play(false);
		const step = target.closest<HTMLElement>("[data-step]")?.dataset.step;
		if (step) void move(Number(step));
		else if (target.closest("[data-close]") || target.matches(".gallery-wall-viewer__stage")) close();
	});
	element.addEventListener("keydown", (event) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const onControl = (event.target as Element).closest("button, a");
		if (event.key === " " && !onControl && !part<HTMLElement>("play").hidden) {
			event.preventDefault();
			if (!event.repeat) play(!playing);
			return;
		}
		if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) play(false);
		const forward = element.matches(":dir(rtl)") ? "ArrowLeft" : "ArrowRight";
		if (event.key === "ArrowLeft" || event.key === "ArrowRight") void move(event.key === forward ? 1 : -1);
		else if (event.key === "Home") jump(0);
		else if (event.key === "End") jump(pictures.length - 1);
		else return;
		event.preventDefault();
	});
	element.addEventListener("close", () => {
		if (!element.open) close();
	});
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) play(false);
	});

	// Swipe. Pinching and a zoomed-in screen are left to the browser.
	const stage = element.querySelector<HTMLElement>(".gallery-wall-viewer__stage")!;
	let start: { x: number; y: number } | undefined;
	stage.addEventListener("touchstart", (event) => {
		const touch = event.touches[0]!;
		const zoomed = (visualViewport?.scale ?? 1) > 1.05;
		start = event.touches.length === 1 && !zoomed ? { x: touch.clientX, y: touch.clientY } : undefined;
	}, { passive: true });
	stage.addEventListener("touchend", (event) => {
		const touch = event.changedTouches[0];
		if (!start || !touch) return;
		const x = touch.clientX - start.x;
		const y = touch.clientY - start.y;
		start = undefined;
		if (Math.abs(x) < 50 || Math.abs(x) < Math.abs(y) * 1.5) return;
		play(false);
		void move((x < 0 ? 1 : -1) * (element.matches(":dir(rtl)") ? -1 : 1));
	});
	return element;
}

async function openFromAddress() {
	const id = location.hash.slice(1);
	if (!id.startsWith("gw-")) return;
	// A shared picture can be on a later page of the gallery
	for (const gallery of document.querySelectorAll<HTMLElement>(".gallery-wall")) {
		while (!document.getElementById(id) && nextPage(gallery) && (await loadMore(gallery)));
	}
	if (active || location.hash.slice(1) !== id) return;
	const gallery = document.getElementById(id)?.closest<HTMLElement>(".gallery-wall");
	if (!gallery || !viewerOn(gallery)) return;
	const index = picturesOf(gallery).findIndex((picture) => picture.id === id);
	if (index >= 0) open(gallery, index, true);
}

let listening = false;

/** Set up pictures that have just been added to the page. */
function prepare(gallery: HTMLElement) {
	if (!viewerOn(gallery)) {
		for (const link of gallery.querySelectorAll(".gallery-wall__link")) link.removeAttribute("href");
	}
	// Pictures saved without a size get their shape once they load
	for (const item of gallery.querySelectorAll<HTMLElement>("[data-size-unknown]")) {
		item.removeAttribute("data-size-unknown");
		const image = item.querySelector("img");
		const measure = () => {
			if (image?.naturalHeight) item.style.setProperty("--gw-ratio", String(image.naturalWidth / image.naturalHeight));
		};
		if (image?.complete) measure();
		else image?.addEventListener("load", measure, { once: true });
	}
}

export function startGalleries() {
	for (const gallery of document.querySelectorAll<HTMLElement>(".gallery-wall")) prepare(gallery);
	if (!listening) {
		listening = true;
		document.addEventListener("click", (event) => {
			if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			const more = (event.target as Element).closest?.<HTMLAnchorElement>("[data-more]");
			if (more) {
				event.preventDefault();
				const wall = more.closest<HTMLElement>(".gallery-wall")!;
				const seen = wall.querySelectorAll(".gallery-wall__link").length;
				void loadMore(wall).then((worked) => {
					// Follow the link the normal way when the pictures can't be added here
					if (!worked) location.href = more.href;
					// Keyboard users carry on from the first new picture once the button has gone
					else if (!more.isConnected) wall.querySelectorAll<HTMLElement>(".gallery-wall__link")[seen]?.focus({ preventScroll: true });
				});
				return;
			}
			const link = (event.target as Element).closest?.<HTMLAnchorElement>(".gallery-wall__link");
			const gallery = link?.closest<HTMLElement>(".gallery-wall");
			if (!link || !gallery || !viewerOn(gallery)) return;
			event.preventDefault();
			open(gallery, picturesOf(gallery).findIndex((picture) => picture.link === link));
		});
		addEventListener("popstate", () => {
			if (!active) void openFromAddress();
			else if (location.hash !== `#${pictures[position]?.id}`) close();
		});
	}
	if (!active) void openFromAddress();
}
