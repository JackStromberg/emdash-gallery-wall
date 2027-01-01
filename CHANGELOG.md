# Changelog

## 0.5.0

**After updating:** if you arranged your galleries on the Galleries screen, arrange them once more. The order is now saved under a different name, so the old one isn't used. Albums on your site keep their order.

- New slideshow in the full-size viewer, with a play and pause button and a ring that shows the time left. It never starts on its own. Two new settings hide the button or change the time for each picture, which is 5 seconds.
- New `GalleryWall` component for themes: show pictures from any field, such as a product's photos. The README explains how.
- The Galleries screen uses the same fields, messages and windows as the rest of the EmDash admin.
- Closing a picture on the Galleries screen goes back to that picture, for people who use a keyboard.
- The blocks have icons that the editor can show, instead of a plain cube.
- The plugin's own addresses refuse requests that are larger than they need.

## 0.4.1

- Links to galleries work on sites with more than one language. Album covers, "See all" links and the View button now include the language, along with the site's base path and trailing slash setting.
- The plugin's own addresses only accept POST requests.
- A gallery order that isn't valid gets a clear error instead of a server error.
- Publishing a gallery no longer puts live a draft that someone else saved at the same moment. The screen says what happened instead.
- Pictures that EmDash stored with a storage key, such as those from a seed file, are no longer broken.
- The Galleries screen can be translated, and follows the language chosen in the admin. English is the only language so far.
- The plugin now asks for the exact Kumo version that EmDash 1.8.0's admin uses, 2.19.0. Update EmDash to 1.8.0 along with the plugin.

## 0.4.0

- New Existing gallery block: show a gallery inside any page or post, as all its pictures, a preview, or only its cover.
- Sharing a gallery's page on social media or in chat shows its cover, unless the page has its own share image.
- Lists of galleries show which ones aren't published.

## 0.3.0

- Drag galleries on the Galleries screen to reorder them, then use the same order in your albums with one click.
- Galleries can have a description, shown above the pictures and under the cover in albums.
- Any picture can be the cover shown in the galleries list and in albums.
- The gallery screen shows whether a gallery is published, and can unpublish it.
- Quick drags, and drops in the gap between two pictures, are no longer lost.

## 0.2.0

- New Galleries screen in the admin: create galleries, upload many pictures at once, reorder, caption, and choose albums.
- Big galleries show 60 pictures at a time, with a button for more. You can change the number in the settings.
- Clicking quickly through the viewer no longer highlights the picture.

## 0.1.0

First version: four layouts, the full-size viewer, the Gallery style block and the Album block.
