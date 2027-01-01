/**
 * Draws the demo pictures: layered landscapes, the same every time. They are made here, so they need no photo credits.
 */
import fs from "node:fs";
import path from "node:path";

const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
function ridge(r, W, base, height, rough) {
	let p = [0, 1].map(() => r());
	for (let s = 1; p.length < 260; s *= rough) { const n = []; for (let i = 0; i < p.length - 1; i++) n.push(p[i], (p[i] + p[i + 1]) / 2 + (r() - 0.5) * s); n.push(p.at(-1)); p = n; }
	const lo = Math.min(...p), hi = Math.max(...p);
	return p.map((v, i) => [(i / (p.length - 1)) * W, base - ((v - lo) / (hi - lo)) * height]);
}
const poly = (pts, W, floor, fill, extra = "") => `<path d="M0 ${floor}L${pts.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}L${W} ${floor}Z" fill="${fill}" ${extra}/>`;
const at = (pts, x, W) => pts[Math.min(pts.length - 1, Math.max(0, Math.round((x / W) * (pts.length - 1))))][1];

const SKIES = {
	fjord: [["#8fb8d8", "#e9eef0"], ["#3f5f8a", "#f3c9a5"], ["#1c2b4a", "#7f8fb5"], ["#6fa3c7", "#f6e7cf"]],
	desert: [["#f0a35e", "#fbe3b5"], ["#3d2b56", "#ef7f5a"], ["#6db1d6", "#f8e6c4"], ["#c2553f", "#fccf8b"]],
	city: [["#0c1230", "#5a3a72"], ["#101a3c", "#d9705a"], ["#070b1e", "#2b3f78"]],
	forest: [["#c9d6c8", "#f4ead2"], ["#e8b36a", "#fbecc7"], ["#8fa9b0", "#e6e4d6"]],
};
const LAND = { fjord: ["#1d3a4c", "#0f2430"], desert: ["#a9482f", "#4e1f24"], city: ["#1a2145", "#080b1c"], forest: ["#b5562a", "#3a2417"] };

function scene(kind, seed, W, H) {
	const r = rng(seed * 7919 + kind.length * 104729);
	const pick = (l) => l[Math.floor(r() * l.length)];
	const [top, low] = SKIES[kind][seed % SKIES[kind].length];
	const [far, near] = LAND[kind];
	const horizon = H * (0.58 + r() * 0.12);
	let s = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient><linearGradient id="sea" x2="0" y2="1"><stop stop-color="${mix(low, far, 0.25)}"/><stop offset="1" stop-color="${mix(top, near, 0.65)}"/></linearGradient><radialGradient id="glow"><stop stop-color="#fff6dc" stop-opacity=".85"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient><filter id="soft"><feGaussianBlur stdDeviation="${W / 90}"/></filter></defs><rect width="${W}" height="${H}" fill="url(#sky)"/>`;
	const sx = W * (0.2 + r() * 0.6), sy = horizon - H * (0.08 + r() * 0.35), sr = Math.min(W, H) * (0.03 + r() * 0.03);
	const dark = parseInt(top.slice(1, 3), 16) < 0x45;
	if (dark) for (let i = 0; i < 150; i++) s += `<circle cx="${r() * W}" cy="${r() * horizon * 0.8}" r="${0.6 + r() * 1.5}" fill="#fff" opacity="${0.2 + r() * 0.7}"/>`;
	s += `<circle cx="${sx}" cy="${sy}" r="${sr * 7}" fill="url(#glow)" opacity="${dark ? 0.4 : 0.8}"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="#fffaf0"/>`;
	for (let i = 0; i < 5; i++) s += `<ellipse cx="${r() * W}" cy="${r() * horizon * 0.6}" rx="${W * (0.1 + r() * 0.2)}" ry="${H * (0.006 + r() * 0.014)}" fill="#fff" opacity="${dark ? 0.06 : 0.35}" filter="url(#soft)"/>`;
	const layer = (t) => mix(mix(low, far, 0.35 + t * 0.65), near, t * t);

	if (kind === "city") {
		for (let l = 0; l < 3; l++) {
			const t = l / 2; let x = -20;
			while (x < W) {
				const w = W * (0.03 + r() * 0.05), h = H * (0.12 + r() * (0.42 - l * 0.1)), y = horizon - h;
				s += `<rect x="${x}" y="${y}" width="${w}" height="${h + 2}" fill="${layer(0.35 + t * 0.6)}"/>`;
				if (r() < 0.2) s += `<rect x="${x + w / 2 - 1.5}" y="${y - H * 0.05}" width="3" height="${H * 0.05}" fill="${layer(0.35 + t * 0.6)}"/>`;
				if (l) for (let wy = y + 12; wy < horizon - 14; wy += 17) for (let wx = x + 7; wx < x + w - 9; wx += 13) if (r() < 0.36) s += `<rect x="${wx}" y="${wy}" width="6" height="9" fill="${pick(["#ffd98a", "#ffe9b8", "#ffb765", "#bfe0ff"])}" opacity="${0.35 + r() * 0.6}"/>`;
				x += w + r() * W * 0.008;
			}
		}
	} else {
		const n = kind === "forest" ? 4 : 3, snow = kind === "fjord";
		for (let l = 0; l < n; l++) {
			const t = l / (n - 1), tall = H * ({ fjord: 0.42, desert: 0.26, forest: 0.24 }[kind] * (1 - t * 0.55));
			const pts = ridge(r, W, horizon + (kind === "fjord" ? 0 : l * H * 0.05), tall, kind === "desert" ? 0.42 : 0.55);
			s += poly(pts, W, H, layer(t));
			if (snow && l < 2) { const cut = Math.min(...pts.map((p) => p[1])) + tall * (0.32 + r() * 0.1); let d = ""; for (let i = 0; i < pts.length - 1; i++) { const [x, y] = pts[i], [x2, y2] = pts[i + 1]; if (y < cut && y2 < cut) d += `M${x} ${y}L${x2} ${y2}L${x2} ${y2 + (cut - y2) * (0.45 + 0.4 * r())}L${x} ${y + (cut - y) * (0.45 + 0.4 * r())}Z`; } s += `<path d="${d}" fill="#f4f8fb" opacity="${0.9 - l * 0.2}"/>`; }
			s += `<rect y="${horizon - H * 0.05}" width="${W}" height="${H * 0.09}" fill="${low}" opacity="${0.22 * (1 - t)}" filter="url(#soft)"/>`;
			if (kind === "forest" && l) for (let i = 0; i < 46 + l * 14; i++) {
				const x = r() * W, y = at(pts, x, W) + r() * H * 0.12, h = H * (0.05 + l * 0.035 + r() * 0.05), c = mix(pick(["#d9822b", "#c2452d", "#e3b23c", "#7d8a3a", "#a63a24"]), layer(t), 0.25 + r() * 0.3);
				s += r() < 0.4 ? `<path d="M${x} ${y - h}L${x + h * 0.22} ${y}L${x - h * 0.22} ${y}Z" fill="${mix(c, "#24372a", 0.75)}"/>` : `<rect x="${x - h * 0.02}" y="${y - h * 0.4}" width="${h * 0.04}" height="${h * 0.45}" fill="#33211a"/><ellipse cx="${x}" cy="${y - h * 0.62}" rx="${h * 0.25}" ry="${h * 0.36}" fill="${c}"/>`;
			}
		}
	}
	if (kind === "fjord" || kind === "city") {
		s += `<rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#sea)"/>`;
		for (let i = 0; i < 130; i++) { const y = horizon + r() ** 1.5 * (H - horizon), d = (y - horizon) / (H - horizon), near1 = r() < 0.5; const x = near1 ? sx + (r() - 0.5) * W * (0.05 + d * 0.2) : r() * W; s += `<rect x="${x}" y="${y}" width="${W * (0.01 + r() * 0.05) * (0.5 + d)}" height="${1 + d * 3}" rx="1" fill="${kind === "city" ? pick(["#ffd98a", "#ff9d6b", "#9fc4ff"]) : "#fff"}" opacity="${near1 ? 0.45 : 0.14}"/>`; }
		if (kind === "fjord" && seed % 3 === 0) { const x = W * (0.25 + r() * 0.5), y = horizon + (H - horizon) * 0.35, u = W * 0.022; s += `<path d="M${x - u * 1.6} ${y}h${u * 3.2}l${-u * 0.6} ${u * 0.6}h${-u * 2}z" fill="#7c2d23"/><path d="M${x} ${y - u * 3}v${u * 2.8}h${u * 1.3}zM${x - u * 0.15} ${y - u * 2.4}v${u * 2.2}h${-u}z" fill="#fbf7ee"/>`; }
		if (kind === "fjord" && seed % 4 === 1) for (let i = 0; i < 5; i++) { const u = W * 0.022, x = W * (0.08 + i * 0.055), y = horizon + H * 0.012 - (i % 2) * H * 0.01; s += `<rect x="${x}" y="${y - u}" width="${u * 1.3}" height="${u}" fill="${["#b23a2e", "#d9a441", "#efe9dc"][i % 3]}"/><path d="M${x - u * 0.15} ${y - u}l${u * 0.8} ${-u * 0.6}l${u * 0.8} ${u * 0.6}z" fill="#2b2f36"/>`; }
	}
	if (kind === "desert") {
		if (seed % 2) { const c = W * (0.35 + r() * 0.3); s += `<path d="M${c - W * 0.006} ${horizon + H * 0.04}L${c + W * 0.006} ${horizon + H * 0.04}L${c + W * 0.3} ${H}L${c - W * 0.2} ${H}Z" fill="#3a2a30" opacity=".92"/>`; for (let i = 0; i < 6; i++) { const a = (i / 6) ** 1.8, b = a + 0.03 + a * 0.06, y = (v) => horizon + H * 0.05 + v * (H * 0.95 - horizon), x = (v) => c + W * 0.05 * v; s += `<path d="M${x(a) - a * 7} ${y(a)}h${a * 14}L${x(b) + b * 7} ${y(b)}h${-b * 14}Z" fill="#f6d98f"/>`; } }
		for (let i = 0; i < 7; i++) { const x = r() * W, d = r(), y = horizon + H * 0.1 + d * H * 0.25, h = H * (0.05 + d * 0.13), w = h * 0.13; s += `<g fill="none" stroke="${mix("#33472f", "#1d1a1c", 0.4)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M${x} ${y}v${-h}M${x} ${y - h * 0.35}h${-h * 0.25}v${-h * 0.28}M${x} ${y - h * 0.5}h${h * 0.24}v${-h * 0.25}"/></g>`; }
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}</svg>`;
}

/** Width and height of a kind's picture number `n`, counted from 1. */
const SIZES = [[1600, 1067], [1067, 1600], [1600, 900], [1600, 1067], [1300, 1300], [1600, 1200]];
export const sizeOf = (kind, n) => SIZES[(n + kind.length) % SIZES.length];
export const fileOf = (kind, n) => `${kind}-${String(n).padStart(2, "0")}.jpg`;

/** `counts` is how many pictures to draw of each kind, such as `{ fjord: 18 }`. */
export async function drawPictures(sharp, dir, counts) {
	fs.mkdirSync(dir, { recursive: true });
	const jobs = Object.entries(counts).flatMap(([kind, count]) => Array.from({ length: count }, (_, i) => [kind, i + 1]));
	await Promise.all(
		Array.from({ length: 4 }, async () => {
			for (let job; (job = jobs.shift()); ) {
				const [kind, n] = job;
				const [width, height] = sizeOf(kind, n);
				await sharp(Buffer.from(scene(kind, n, width, height)))
					.jpeg({ quality: 88 })
					.toFile(path.join(dir, fileOf(kind, n)));
			}
		}),
	);
}
