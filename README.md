# Gallery Wall

Photo galleries for [EmDash CMS](https://github.com/emdash-cms/emdash): one place to manage them, layouts that don't crop your pictures, a full-size viewer, and albums.

![A gallery page with a title, a description and rows of pictures in different shapes, none of them cropped](docs/gallery.webp)

Gallery Wall improves the Gallery block you already have. Existing galleries pick up the new look when you install it, and go back to EmDash's own look if you remove it. Your content isn't changed.

- **Galleries screen:** upload many pictures at once, drag to reorder, add captions, and publish
- **Four layouts:** justified rows, masonry, equal tiles, and equal tiles that show the whole picture
- **Full-size viewer:** arrow keys, swipe, captions, and a link to each picture. The Back button closes it.
- **Slideshow:** a play and pause button in the viewer. A ring on the button shows when the next picture is due. It never starts on its own, and the fade and ring are left out for visitors who prefer reduced motion.
- **Albums:** covers that link to your gallery pages, with a picture count
- **Galleries in posts:** show the same gallery in any page or post, without copying it
- **For themes:** a component that shows pictures from any field, such as a product's photos
- **Share images:** a shared link to a gallery shows its cover
- **Big galleries:** pictures load a page at a time
- **Light:** the layouts are plain CSS. Without JavaScript, pictures link to their files and big galleries use ordinary page links.

Tested with EmDash 1.8.0 on Astro 7 with the Node adapter.

## Screenshots

### Layouts

![The same pictures in the Justified, Masonry, Grid and Fit layouts](docs/layouts.webp)

### Full-size viewer

![One picture filling the window, with its caption, a counter, and buttons to play a slideshow, move between pictures and close](docs/viewer.webp)

### Albums

![An album page with four gallery covers, each with a title, a description and a picture count](docs/album.webp)

## Install

```sh
npm install emdash-gallery-wall
```

Add it to `astro.config.mjs`, then rebuild your site:

```js
import { galleryWall } from "emdash-gallery-wall";

emdash({
	plugins: [galleryWall()],
	// ...the rest of your EmDash settings
});
```

## Use

### Galleries screen

Open **Galleries** in the admin to see every gallery on your site.

![The Galleries screen in the EmDash admin, with a card for each gallery](docs/admin-galleries.webp)

- **New gallery** makes a page with the gallery on it. Give it a title, drop your pictures in, and publish.
- Drag galleries to reorder them. When an album page shows them differently, a button there gives it the same order.
- Drag pictures to reorder them, or click one to edit its caption, description and position.
- Tick several pictures to move or remove them together. Hold Shift to tick a range.
- **Show in albums** adds the gallery to an album page, or takes it out.
- **Description** appears above the pictures and under the cover in albums.
- **Use as cover**, in a picture's own window, picks the picture shown for the gallery. Otherwise it's the first one.
- **Unpublish** takes the gallery's page off the site and out of albums, and keeps it as a draft.

Removing a picture from a gallery leaves it in the media library.

![Editing a gallery: title, description, an upload area, and pictures that can be dragged into order](docs/admin-gallery.webp)

### Blocks in the page editor

**Gallery:** add EmDash's Gallery block to any page or post. Its column setting still applies. In the justified layout it sets roughly how many pictures share a row. Narrow screens show fewer columns.

**Gallery style:** put this block directly before a gallery to give that one gallery a different look.

**Album:** pick the pages that have galleries. Each one uses the page's title and the gallery's cover unless you choose others. Unpublished pages are left out.

**Existing gallery:** show a gallery from the Galleries screen inside any page or post. Choose all its pictures, a preview with a link to the rest, or only its cover. It isn't a copy, so later changes show up everywhere. Galleries that aren't published are left out.

![A blog post with a preview of nine pictures and a link to see all 18](docs/post.webp)

### In a theme

Use the `GalleryWall` component to show pictures from a field, such as the photos of a product or a property.

1. Add a Repeater field to your collection, with an Image field inside it. Add a text field called `caption` too if you want captions. In this example, the Repeater field is called `photos`.
2. Show it in the collection's page:

```astro
---
import { getEmDashEntry } from "emdash";
import { GalleryWall } from "emdash-gallery-wall/astro";

const { entry: product } = await getEmDashEntry("products", Astro.params.slug!);
if (!product) return Astro.rewrite("/404");
---

<h1>{product.data.title}</h1>
<GalleryWall images={product.data.photos} layout="grid" columns={4} />
```

Only `images` is required. It also takes a list of image fields, such as `[product.data.front, product.data.back]`. Rows without a picture are left out, and nothing is shown when there are no pictures.

| Option | Values | Default |
| --- | --- | --- |
| `images` | A Repeater field, or a list of images | |
| `id` | A short name. Set it when a page has more than one `GalleryWall`. | `wall` |
| `columns` | 1 to 12 | 3 |
| `layout` | `justified`, `masonry`, `grid`, `fit` | Your settings |
| `shape` (`grid` and `fit`) | `square`, `4-3`, `3-2`, `16-9`, `3-4` | Your settings |
| `gap` | `none`, `small`, `medium`, `large` | Your settings |
| `captions` | `below`, `overlay`, `hidden` | Your settings |
| `viewer` | `true`, `false` | Your settings |
| `perPage` | Pictures to show at a time. 0 shows them all. | Your settings |

"Your settings" are the ones under [Settings](#settings).

A theme that uses `GalleryWall` needs the plugin, so take the component out before you remove the plugin.

### Share images

When someone shares a gallery's page, its cover is the preview image. An image set in the page's SEO settings, or by your theme, is used instead.

## Settings

Open **Plugins**, then the gear next to `gallery-wall`. These apply to every gallery without its own Gallery style block.

| Setting | Choices | Default |
| --- | --- | --- |
| Layout | Justified, Masonry, Grid, Fit | Justified |
| Tile shape (Grid and Fit) | Square, 4:3, 3:2, 16:9, 3:4 | Square |
| Space between pictures | None, Small, Medium, Large | Medium |
| Captions | Below, over the picture, only in the viewer | Below |
| When a picture is clicked | Open the viewer, do nothing | Open the viewer |
| Show a slideshow button in the viewer | On, off | On |
| Seconds to show each picture in a slideshow | 1 to 60 | 5 |
| Pictures to show at a time | 0 to 1000 (0 shows them all) | 60 |
| Word after the number of pictures | Any text | `pictures` |

The Galleries screen and albums use your `pages` collection. To include others:

```js
galleryWall({ albumCollections: ["pages", "posts"] });
```

New galleries go in the first collection, which needs `title` and `content` fields.

### Styling

Set any of these CSS variables in your theme:

| Variable | Default |
| --- | --- |
| `--gallery-wall-margin` | `1.5rem` |
| `--gallery-wall-radius` | `0.375rem` |
| `--gallery-wall-caption-size` | `0.875em` |
| `--gallery-wall-tile` (behind Fit tiles and covers) | a light tint of the text color |
| `--gallery-wall-focus` | the text color |

## Good to know

- Masonry fills one column at a time, so pictures read down, then across. Use Justified when order matters.
- Pages built ahead of time (prerendered) always show the whole gallery.
- The viewer loads original files. Very large photos take longer to open, and a slideshow downloads each one it shows.
- The Galleries screen is in English. [Translations are welcome](CONTRIBUTING.md#translations). The blocks, settings and buttons on your site are in English only.

## Permissions

Gallery Wall is a native plugin, because only native plugins can change how blocks are shown. Native plugins run with the same access as the rest of your site. It asks for `content:read` to list your gallery pages. The Galleries screen saves with the signed-in person's own permissions. The plugin makes no outside requests and does no tracking.

## Upgrading

Update the package and rebuild. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Contributing

Bug reports, ideas and pull requests are welcome. Using AI tools is fine too, as long as you review and test the changes yourself. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

```sh
npm test
```

Needs Node 24 or later.

`npm run screenshots` builds a demo site and takes the pictures in this file again. [AGENTS.md](AGENTS.md) explains how it works.

## License

[MIT](LICENSE)
