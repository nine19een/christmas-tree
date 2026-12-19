# Release checklist

[Production](https://christmas-tree.nine19een.com/) follows `main` on the existing Vercel project `christmas-tree`. The public build is a static site. v2.1.0 uses the A+B renderer from `802064a` with Emerald Gold as the initial palette. The previous stable tag is `v2.0.0` (`c417869`).

## Before pushing

1. Fetch branches and tags. Check the worktree, incoming changes, release list and proposed tag. Keep the previous production deployment ID for rollback.
2. Review the package and lockfile versions, page metadata, both READMEs, [changelog](../CHANGELOG.md), [attribution](../CREDITS.md) and licence files. Check the staged diff for credentials, local paths, private recordings and unrelated files.
3. Use the [development guide](DEVELOPMENT.md) to prepare the test environment. Run the following commands sequentially.

```sh
npm test
npm run test:browser
npm run test:real
npm run compare -- --build-only
npm run build
npm run preview
```

4. Check the preview on a fresh origin. Confirm the opening, all five shapes, colour editor, mobile palette tray, music and camera release. Test denied permission and WebGL fallback. The URL `?dev=1&orn=a` must leave the production build unchanged.
5. Keep automatic checks, simulated touch devices and synthetic hand input separate from manual evidence. For hardware sign-off, try real hands with front cameras in Android Chrome and iPhone Safari. Repeat rotation, orientation changes, audio unlock and permission recovery in the intended social app's browser.

## Production and release

1. Recheck the remote tip. Integrate the reviewed commit without overwriting incoming work. Push `main` normally. Follow its Git-triggered production deployment and verify the exact source SHA.
2. [vercel.json](../vercel.json) sets `npm run build` and `dist`. Keep the existing security and cache headers. Only publish the contents of `dist/`. Keep local builds, art tools, test sites, screenshots and archives off the server.
3. Inspect the custom domain over HTTPS. Check the response body against the local build, asset hashes, icons, share metadata, WASM MIME type, audio ranges and cache headers. Test the actual page in a fresh browser and again after reloading. Check the console and failed requests.
4. Check both rendered READMEs, gallery links and the live link on GitHub. After production acceptance, create an annotated tag on the verified SHA, push that tag and publish a stable GitHub Release with English notes and a Chinese summary. Verify the latest release, peeled tag, remote branch and production deployment agree.
5. For a static download, zip only the audited site files at the archive root. Check every entry against `dist/` and retain all third-party notices. Review [music rights](../CREDITS.md) before redistribution.

## Rollback

For a serious regression, restore the last known-good deployment in the **existing** Vercel project. Verify the domain and response hashes immediately. Then prepare and review a normal revert or fix on `main`. Verify the next production build before resuming the release. Keep existing tags and history intact. Use a new patch version for a correction to a published release.
