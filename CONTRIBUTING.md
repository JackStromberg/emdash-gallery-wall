# Contributing to Gallery Wall

Contributions are welcome, including bug reports, ideas, documentation fixes and code.

## Bugs and ideas

[Open an issue](https://github.com/jackstromberg/emdash-gallery-wall/issues). For a bug, include what you did, what you expected, what happened instead, and your EmDash and Astro versions.

For a bigger change, open an issue before you write the code so we can agree on the approach.

## Using AI

Using AI tools is welcome. Before you send a pull request:

- review the changes yourself
- try them on a real gallery
- make sure you can explain them

You're responsible for what you submit, however it was written.

If you use a coding agent, point it to [AGENTS.md](AGENTS.md).

## Pull requests

- Keep each pull request to one change.
- Run `npm test`. It needs Node 24 or later.
- Add a screenshot if the change affects how something looks.

If the pictures in the README are now out of date, `npm run screenshots` takes them again. [AGENTS.md](AGENTS.md) explains how it works.

## Translations

The Galleries screen follows the language chosen in the EmDash admin. Its English text is in [src/locales/en.ts](src/locales/en.ts).

To add a language, make a file next to it with your translations under the same names, and add it to `translations` in [src/locales/index.ts](src/locales/index.ts). Anything you leave out stays in English. Keep the parts in square brackets, such as `["title"]`, because they're replaced by values. A plural can have any of the forms your language uses: `zero`, `one`, `two`, `few`, `many` and `other`.

Please only send translations that someone who speaks the language has checked.

## License

Contributions are released under the project's [MIT license](LICENSE).
