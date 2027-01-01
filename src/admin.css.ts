/** Styles for the Galleries screen. They take their colors from the admin, so they follow its light and dark themes. */
export const css = `
.gwa { --gwa-line: color-mix(in srgb, currentColor 18%, transparent); --gwa-soft: color-mix(in srgb, currentColor 6%, transparent); display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; }
.gwa h1 { font-size: 1.875rem; font-weight: 700; line-height: 1.2; }
.gwa h2 { font-size: 1.125rem; font-weight: 600; }
.gwa-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.gwa-push { margin-inline-start: auto; }
.gwa-quiet { opacity: 0.7; font-size: 0.875rem; }
.gwa a.gwa-link { text-decoration: underline; }
.gwa-note { white-space: pre-line; }
.gwa :is([role=button], .gwa-tile input):focus-visible { outline: 2px solid var(--color-kumo-brand); outline-offset: 1px; }
.gwa-panel { display: grid; gap: 1rem; padding: 1rem; border: 1px solid var(--gwa-line); border-radius: 0.75rem; }
.gwa-fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: 1rem; }
.gwa-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 1.25rem; padding: 0; margin: 0; list-style: none; }
.gwa-card { display: block; width: 100%; padding: 0; overflow: hidden; border: 1px solid var(--gwa-line); border-radius: 0.75rem; text-align: start; cursor: pointer; }
.gwa-card:hover { border-color: currentColor; }
.gwa-card > span { display: block; padding: 0.75rem 1rem; }
.gwa-card strong { display: block; font-weight: 600; }
.gwa-slot { position: relative; cursor: grab; }
.gwa-slot::before { position: absolute; inset-block: 0; inset-inline: -0.75rem auto; width: 4px; border-radius: 2px; background: var(--color-kumo-brand); content: ""; opacity: 0; }
.gwa-slot[data-drop=after]::before { inset-inline: auto -0.75rem; }
.gwa-slot[data-drop]::before { opacity: 1; }
.gwa-steps { position: absolute; inset-block-start: 0.5rem; inset-inline-end: 0.5rem; display: flex; gap: 0.25rem; }
.gwa-steps:dir(rtl) button { transform: scaleX(-1); }
@media (hover: hover) { .gwa-slot:not(:hover, :focus-within) .gwa-steps { opacity: 0; } }
.gwa-thumb { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: var(--gwa-soft); }
.gwa-drop { display: grid; justify-items: center; gap: 0.75rem; padding: 1.5rem; border: 2px dashed var(--gwa-line); border-radius: 0.75rem; text-align: center; }
.gwa-drop[data-over] { border-color: var(--color-kumo-brand); background: color-mix(in srgb, var(--color-kumo-brand) 12%, transparent); }
.gwa-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 0.75rem; padding: 0; margin: 0; list-style: none; }
.gwa-tile { position: relative; overflow: hidden; border: 1px solid var(--gwa-line); border-radius: 0.5rem; content-visibility: auto; contain-intrinsic-size: auto 9.5rem; cursor: grab; }
.gwa-tile[data-on] { border-color: var(--color-kumo-brand); box-shadow: 0 0 0 1px var(--color-kumo-brand); }
.gwa-tile[data-drop=before] { box-shadow: inset 4px 0 0 var(--color-kumo-brand); }
.gwa-tile[data-drop=after] { box-shadow: inset -4px 0 0 var(--color-kumo-brand); }
.gwa-tile [role=button] { display: block; width: 100%; padding: 0; text-align: start; cursor: pointer; }
.gwa-tile [role=button] > span { display: block; padding: 0.4rem 0.6rem; overflow: hidden; font-size: 0.8125rem; text-overflow: ellipsis; white-space: nowrap; }
.gwa-tile label { position: absolute; inset-block-start: 0; inset-inline-start: 0; padding: 0.5rem; cursor: pointer; }
.gwa-tile input { display: block; width: 1.125rem; height: 1.125rem; accent-color: var(--color-kumo-brand); }
.gwa-cover { position: absolute; inset-block-start: 0.4rem; inset-inline-end: 0.4rem; pointer-events: none; }
.gwa-bar { position: sticky; inset-block-end: 0; z-index: 2; padding: 0.75rem 1rem; border: 1px solid var(--gwa-line); border-radius: 0.75rem; background: var(--color-kumo-base); }
.gwa-dialog { display: grid; gap: 1rem; padding: 1.25rem; }
.gwa-dialog-title { font-size: 1.125rem; font-weight: 600; }
.gwa-dialog img { max-width: 100%; max-height: 45vh; margin: auto; }
`;
