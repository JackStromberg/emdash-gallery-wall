/**
 * Builds a demo site and takes the README's screenshots. See AGENTS.md.
 *
 *   npm run screenshots              everything, then stops the site
 *   npm run screenshots -- setup     build the demo site, fill it, and leave it running
 *   npm run screenshots -- shoot     take the screenshots of a running demo site
 *   npm run screenshots -- plan      list the screenshots, to take them with another browser
 *   npm run screenshots -- finish    crop the screenshots and save them in docs/
 *   npm run screenshots -- stop      stop the demo site
 *
 * Options: --dir <folder> (default: a folder in the system's temporary folder), --port <number> (default 14331),
 * --browser <chrome|msedge|chromium> (default: the first one that works), --fresh (install the site again).
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { addContent, SETS } from "./content.mjs";
import { drawPictures } from "./pictures.mjs";
import { finishShots, SHOTS, urlOf, WINDOW } from "./shots.mjs";

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		dir: { type: "string", default: path.join(os.tmpdir(), "gallery-wall-demo") },
		port: { type: "string", default: "14331" },
		browser: { type: "string" },
		fresh: { type: "boolean", default: false },
	},
});
const plugin = fileURLToPath(new URL("..", import.meta.url));
const dir = path.resolve(options.dir);
const port = Number(options.port);
const site = path.join(dir, "site");
const raw = path.join(dir, "raw");
const pictures = path.join(dir, "pictures");
const pidFile = path.join(dir, "server.pid");
const log = path.join(dir, "server.log");
const marker = path.join(dir, "gallery-wall-demo.txt");
const windows = process.platform === "win32";

const say = (text) => console.log(text);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const fromSite = (name) => createRequire(path.join(site, "package.json"))(name);

function run(command, cwd) {
	const { status, stdout, stderr } = spawnSync(command, { cwd, shell: true, encoding: "utf8" });
	if (status !== 0) throw new Error(`This failed: ${command}\n${(stdout + stderr).slice(-3000)}`);
	return stdout.trim();
}

const answers = async (timeout = 2000) => {
	try {
		return (await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(timeout) })).status < 500;
	} catch {
		return false;
	}
};

async function stop() {
	if (!fs.existsSync(pidFile)) return;
	const pid = fs.readFileSync(pidFile, "utf8").trim();
	fs.rmSync(pidFile);
	// After a restart, that number can belong to another program
	if (!(await answers())) return;
	try {
		if (windows) execFileSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
		else process.kill(-Number(pid));
	} catch {}
	await wait(1000);
}

const portIsFree = () =>
	new Promise((done) => {
		const server = net.createServer();
		server.once("error", () => done(false));
		server.listen(port, "127.0.0.1", () => server.close(() => done(true)));
	});

async function setup() {
	// Never clear a folder this script didn't make
	if (fs.existsSync(dir) && fs.readdirSync(dir).length && !fs.existsSync(marker)) throw new Error(`${dir} has other files in it. Choose another --dir.`);
	await stop();
	if (!(await portIsFree())) throw new Error(`Port ${port} is in use. Choose another --port.`);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(marker, "Made by gallery-wall/demo/run.mjs. Safe to delete.\n");

	const installed = path.join(dir, "installed.txt");
	if (options.fresh || !fs.existsSync(installed)) {
		say("Installing an EmDash blog (about a minute)...");
		for (const old of [site, installed]) fs.rmSync(old, { recursive: true, force: true });
		run("npx -y create-emdash@latest site --template node:blog --pm npm --yes --install", dir);
		run("npm install --no-audit --no-fund playwright-core", site);
		const config = path.join(site, "astro.config.mjs");
		const before = fs.readFileSync(config, "utf8");
		const after = before
			.replace(/^import emdash.*$/m, '$&\nimport { galleryWall } from "emdash-gallery-wall";')
			.replace(/\bemdash\(\{/, "$&\n\t\t\tplugins: [galleryWall()],");
		if (after.split("galleryWall").length !== 3 || (before.match(/\bplugins:/g) ?? []).length) {
			throw new Error(`The blog template has changed. Update the config edit in ${fileURLToPath(import.meta.url)}.`);
		}
		fs.writeFileSync(config, after);
		fs.writeFileSync(installed, "");
	}

	say("Installing this version of the plugin...");
	const packed = run(`npm pack --silent --pack-destination "${dir}"`, plugin).split("\n").at(-1).trim();
	for (const old of ["package-lock.json", "node_modules/emdash-gallery-wall", "node_modules/.vite", "uploads", ".emdash"]) {
		fs.rmSync(path.join(site, old), { recursive: true, force: true });
	}
	for (const name of fs.readdirSync(site)) if (name.startsWith("data.db")) fs.rmSync(path.join(site, name));
	run(`npm install --no-audit --no-fund "${path.join(dir, packed)}"`, site);

	say("Drawing the pictures...");
	const counts = Object.fromEntries(Object.entries(SETS).map(([kind, set]) => [kind, set.captions.length]));
	await drawPictures(fromSite("sharp"), pictures, counts);

	say("Starting the site and adding galleries...");
	const out = fs.openSync(log, "w");
	const server = spawn(process.execPath, ["node_modules/astro/bin/astro.mjs", "dev", "--port", String(port), "--host", "127.0.0.1"], {
		cwd: site,
		detached: true,
		windowsHide: true,
		stdio: ["ignore", out, out],
	});
	server.unref();
	fs.writeFileSync(pidFile, String(server.pid));
	const limit = Date.now() + 60_000;
	while (!(await answers(20_000))) {
		if (Date.now() > limit || server.exitCode !== null) throw new Error(`The site didn't start. See ${log}`);
		await wait(500);
	}

	// EmDash's development server signs in without a passkey
	const base = `http://127.0.0.1:${port}`;
	const signIn = await fetch(`${base}/_emdash/api/setup/dev-bypass?content=0&redirect=/`, { redirect: "manual" });
	const cookie = signIn.headers.getSetCookie().map((line) => line.split(";")[0]).join("; ");
	await addContent(async (address, method, body) => {
		const form = body instanceof FormData;
		const response = await fetch(`${base}/_emdash/api/${address}`, {
			method,
			headers: { cookie, "X-EmDash-Request": "1", ...(form ? {} : { "Content-Type": "application/json" }) },
			body: form ? body : JSON.stringify(body),
		});
		const text = await response.text();
		if (!response.ok) throw new Error(`${method} ${address}: ${response.status} ${text.slice(0, 300)}`);
		return JSON.parse(text).data;
	}, pictures);
	say(`The demo site is ready: ${base}/pages/galleries`);
}

/** A browser that can really open the site. Some company computers have one that starts but never loads it. */
async function openBrowser() {
	const { chromium } = fromSite("playwright-core");
	const tried = [];
	for (const name of options.browser ? [options.browser] : ["chrome", "msedge", "chromium"]) {
		let browser;
		try {
			browser = await chromium.launch(name === "chromium" ? {} : { channel: name });
			const page = await browser.newPage();
			await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "commit", timeout: 10_000 });
			await page.close();
			say(`Using ${name}.`);
			return browser;
		} catch (error) {
			tried.push(`${name}: ${error.message.split("\n")[0]}`);
			await Promise.race([browser?.close().catch(() => {}), wait(3000)]);
		}
	}
	throw new Error(
		`No browser could open the demo site.\n  ${tried.join("\n  ")}\nThe site is still running. Take the screenshots with another browser instead: see "If no browser works" in AGENTS.md.`,
	);
}

/** Open a shot's page and get it ready. */
async function prepare(page, shot) {
	for (let tries = 1; ; tries++) {
		try {
			await page.goto(urlOf(shot, port), { waitUntil: "domcontentloaded", timeout: 60_000 });
			// Signing in shows a page of its own first
			if (shot.admin) await page.waitForURL((url) => url.pathname === "/_emdash/admin/plugins/gallery-wall/", { waitUntil: "domcontentloaded", timeout: 60_000 });
			return await page.evaluate(shot.prepare);
		} catch (error) {
			// The development server reloads the admin while it's preparing it for the first time
			if (tries === 5 || !/context was destroyed|interrupted by another navigation|ERR_ABORTED/.test(error.message)) throw error;
			await wait(2000);
		}
	}
}

async function shoot() {
	if (!(await answers(20_000))) throw new Error("The demo site isn't running. Run setup first.");
	const browser = await openBrowser();
	try {
		fs.rmSync(raw, { recursive: true, force: true });
		fs.mkdirSync(raw, { recursive: true });
		const context = await browser.newContext({ viewport: WINDOW, deviceScaleFactor: 1.5, colorScheme: "light" });
		// One at a time, because the development server resizes every picture when it's asked for
		for (const shot of SHOTS) {
			const page = await context.newPage();
			await prepare(page, shot);
			await page.screenshot({ path: path.join(raw, `${shot.name}.png`) });
			await page.close();
			say(`  ${shot.name}`);
		}
	} finally {
		await browser.close();
	}
}

function plan() {
	fs.rmSync(raw, { recursive: true, force: true });
	fs.mkdirSync(raw, { recursive: true });
	// The site serves each shot's preparation, so another browser only has to run one short line
	const served = path.join(site, "public", "shots");
	fs.mkdirSync(served, { recursive: true });
	const shots = SHOTS.map((shot) => {
		fs.writeFileSync(path.join(served, `${shot.name}.js`), `await ${shot.prepare};\n`);
		return { name: shot.name, url: urlOf(shot, port), run: `await import("/shots/${shot.name}.js").then(() => "ready")` };
	});
	say(JSON.stringify({ window: WINDOW, colorScheme: "light", saveTo: raw, shots }, null, 2));
}

async function finish() {
	const find = (name) => {
		const file = ["png", "jpg", "jpeg", "webp"].map((type) => path.join(raw, `${name}.${type}`)).find((each) => fs.existsSync(each));
		if (!file) throw new Error(`Missing screenshot: ${path.join(raw, name)}.png (or .jpg)`);
		return file;
	};
	for (const { name } of SHOTS) find(name);
	const docs = path.join(plugin, "docs");
	fs.mkdirSync(docs, { recursive: true });
	const sheet = path.join(dir, "check.jpg");
	const names = await finishShots(fromSite("sharp"), find, docs, sheet);
	say(`Saved in ${docs}: ${names.join(", ")}\nLook them over in one picture: ${sheet}`);
}

const steps = { setup, shoot, plan, finish, stop };
const step = positionals[0] ?? "all";
try {
	if (step === "all") for (const each of [setup, shoot, finish, stop]) await each();
	else if (Object.hasOwn(steps, step)) await steps[step]();
	else throw new Error(`Unknown step: ${step}. Use setup, shoot, plan, finish or stop.`);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
