# Daymark photo mode

Put the photos you want Photo mode to use in this folder, then list each filename in `manifest.json`:

```json
{
  "intervalSeconds": 60,
  "photos": [
    "moments/morning.jpg",
    "nature/weekend.webp"
  ]
}
```

Supported formats are JPG/JPEG, PNG, WebP, and AVIF. The app’s upload control saves into the `moments/`, `nature/`, `places/`, `people/`, and `other/` subfolders and updates the manifest. You can also add files manually and use one of those folder names in each manifest path. The interval is in seconds and is limited to 10 seconds through 1 hour. Photo mode fades between the listed images. With reduced motion enabled, automatic rotation pauses.

Daymark is a static site, so it cannot discover files in a folder by itself; keep this manifest in sync when you add or remove photos. The empty manifest included here is intentional. Direct uploads require Chrome or Edge on `localhost` or HTTPS. The browser asks you to select the repository root and grants access for that session. On the hosted site, choose your local repository clone; the hosted page cannot write to GitHub. Commit and push the created images and updated manifest to publish them.

Uploads are limited to image files up to 25 MB each.

If the files are saved but the rotation manifest cannot be updated, Daymark keeps their paths in the current tab and offers a retry button. Retry checks that each file still exists and merges them into the latest manifest. If you close or reload the tab first, add the saved paths manually to `manifest.json`.

When the installable app is used online, its service worker may cache previously viewed repository photos for offline use. It keeps at most 12 images, with a 12 MB per-image limit and a 48 MB total photo-cache limit. Larger images still display while online but are not saved for offline use. Clearing this browser's site data clears the offline photo cache; it does not remove repository files.

**Privacy:** if this repository is public, any photo committed here can be viewed and downloaded by anyone. Only add photos you are comfortable publishing. Use a private repository or a separate private image service if you need the files to stay private (GitHub Pages site access itself is public).
