/** Styles for the Galleries screen. They take their colors from the admin, so they follow its light and dark themes. */
export const css = `
.gwa { --gwa-line: color-mix(in srgb, currentColor 18%, transparent); --gwa-soft: color-mix(in srgb, currentColor 6%, transparent); display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; }
.gwa h1 { font-size: 1.875rem; font-weight: 700; line-height: 1.2; }
.gwa h2 { font-size: 1.125rem; font-weight: 600; }
.gwa-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.gwa-push { margin-inline-start: auto; }
.gwa-quiet { opacity: 0.7; font-size: 0.875rem; }
.gwa a.gwa-link { text-decoration: underline; }
.gwa-note { padding: 0.75rem 1rem; border: 1px solid var(--gwa-line); border-radius: 0.5rem; background: var(--gwa-soft); white-space: pre-line; }
.gwa-note[data-bad] { border-color: #dc2626; }
.gwa :is(input:not([type=checkbox]), select, textarea) { width: 100%; padding: 0.5rem 0.75rem; border: 1px solid var(--gwa-line); border-radius: 0.5rem; background: transparent; color: inherit; font: inherit; }
.gwa select option { color: #111; background: #fff; }
.gwa :is(input, select, textarea, button, [role=button]):focus-visible { outline: 2px solid #3b82f6; outline-offset: 1px; }
.gwa-field { display: grid; gap: 0.35rem; align-content: start; }
.gwa-field > span { font-size: 0.875rem; font-weight: 500; }
.gwa-panel { display: grid; gap: 1rem; padding: 1rem; border: 1px solid var(--gwa-line); border-radius: 0.75rem; }
.gwa-fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: 1rem; }
.gwa-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 1.25rem; padding: 0; margin: 0; list-style: none; }
.gwa-card { display: block; width: 100%; padding: 0; overflow: hidden; border: 1px solid var(--gwa-line); border-radius: 0.75rem; text-align: start; cursor: pointer; }
.gwa-card:hover { border-color: currentColor; }
.gwa-card > span { display: block; padding: 0.75rem 1rem; }
.gwa-card strong { display: block; font-weight: 600; }
.gwa-slot { position: relative; cursor: grab; }
.gwa-slot::before { position: absolute; inset-block: 0; inset-inline: -0.75rem auto; width: 4px; border-radius: 2px; background: #3b82f6; content: ""; opacity: 0; }
.gwa-slot[data-drop=after]::before { inset-inline: auto -0.75rem; }
.gwa-slot[data-drop]::before { opacity: 1; }
.gwa-steps { position: absolute; inset-block-start: 0.5rem; inset-inline-end: 0.5rem; display: flex; gap: 0.25rem; }
.gwa-steps button { width: 2rem; height: 2rem; border: 1px solid #8886; border-radius: 0.5rem; background: Canvas; color: CanvasText; cursor: pointer; }
.gwa-steps button:disabled { opacity: 0.4; cursor: default; }
.gwa-steps:dir(rtl) button { transform: scaleX(-1); }
@media (hover: hover) { .gwa-slot:not(:hover, :focus-within) .gwa-steps { opacity: 0; } }
.gwa-thumb { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: var(--gwa-soft); }
.gwa-drop { display: grid; justify-items: center; gap: 0.75rem; padding: 1.5rem; border: 2px dashed var(--gwa-line); border-radius: 0.75rem; text-align: center; }
.gwa-drop[data-over] { border-color: #3b82f6; background: color-mix(in srgb, #3b82f6 12%, transparent); }
.gwa-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 0.75rem; padding: 0; margin: 0; list-style: none; }
.gwa-tile { position: relative; overflow: hidden; border: 1px solid var(--gwa-line); border-radius: 0.5rem; content-visibility: auto; contain-intrinsic-size: auto 9.5rem; cursor: grab; }
.gwa-tile[data-on] { border-color: #3b82f6; box-shadow: 0 0 0 1px #3b82f6; }
.gwa-tile[data-drop=before] { box-shadow: inset 4px 0 0 #3b82f6; }
.gwa-tile[data-drop=after] { box-shadow: inset -4px 0 0 #3b82f6; }
.gwa-tile [role=button] { display: block; width: 100%; padding: 0; text-align: start; cursor: pointer; }
.gwa-tile [role=button] > span { display: block; padding: 0.4rem 0.6rem; overflow: hidden; font-size: 0.8125rem; text-overflow: ellipsis; white-space: nowrap; }
.gwa-tile label { position: absolute; inset-block-start: 0; inset-inline-start: 0; padding: 0.5rem; cursor: pointer; }
.gwa-tile input { display: block; width: 1.125rem; height: 1.125rem; }
.gwa-badge { position: absolute; inset-block-start: 0.4rem; inset-inline-end: 0.4rem; padding: 0.1rem 0.5rem; border-radius: 1rem; background: #1d4ed8; color: #fff; font-size: 0.75rem; font-weight: 600; pointer-events: none; }
.gwa-bar { position: sticky; inset-block-end: 0; z-index: 2; padding: 0.75rem 1rem; border: 1px solid var(--gwa-line); border-radius: 0.75rem; background: Canvas; color: CanvasText; }
.gwa-dialog { width: min(48rem, 92vw); max-height: 92vh; margin: auto; padding: 1.25rem; border: 1px solid #8884; border-radius: 0.75rem; background: Canvas; color: CanvasText; }
.gwa-dialog[open] { display: grid; gap: 1rem; }
.gwa-dialog::backdrop { background: rgb(0 0 0 / 0.5); }
.gwa-dialog img { max-width: 100%; max-height: 45vh; margin: auto; }
`;
