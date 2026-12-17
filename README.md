# <img src="public/tree.svg" alt="" width="28"> Tree Party

[Open Tree Party](https://azgoalie.github.io/xmas-tree-party/) to decorate a 3D Christmas tree with friends. Paint an ornament, pick a branch, and watch everyone’s decorations appear in real time. The tree stays in the room, so friends can add ornaments even if you’re never online together.

## Decorate a tree

1. **Start a room.** Give your tree a name and select **Create room**. If someone invited you, open their link or paste the link or code into **Join a room**.
2. **Invite friends.** Select **Invite** to copy a link or room code. Anyone with either can join and decorate.
3. **Make an ornament.** Choose a shape and base color, then paint freehand, add stamps, or wrap a spiral around a bauble with the stripe tool. Rotate the preview to check the back.
4. **Hang it on the tree.** Drag your ornament into place or select it and tap a branch. Save the room link to come back later.

No account is required. Tree Party stores a separate key for each room in your browser. Use the same browser profile to move, edit, or delete your ornaments. Clearing site data removes that access. Older ornaments without an owner can be moved by anyone.

| Action                  | Mouse         | Touch                |
| ----------------------- | ------------- | -------------------- |
| Rotate or tilt the tree | Drag the tree | Drag with one finger |
| Zoom                    | Scroll        | Pinch                |
| Pan while zoomed in     | Shift + drag  | Slide two fingers    |
| Inspect an ornament     | Double-click  | Double-tap           |

## Run locally

Use Node.js 24 and npm. From the repository root, run `npm ci`, then start both processes in separate terminals.

| Command              | What it starts                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run dev:server` | The local PartyServer Worker at `http://localhost:8787`                                                 |
| `npm run dev`        | The Vite frontend, usually at [localhost:5173/xmas-tree-party/](http://localhost:5173/xmas-tree-party/) |

Open the URL Vite prints. To try multiplayer locally, create a room and open its invite link in a private window. The second window will join as a different decorator.

## Checks

```sh
npm run lint
node --test scripts/*.test.mjs
npm run build
```

The two-client integration test is skipped by default. With `npm run dev:server` running, set `TEST_PARTYSERVER=1` to include it. The test creates a fresh room on the local server.

```sh
# macOS or Linux
TEST_PARTYSERVER=1 node --test scripts/*.test.mjs
```

```powershell
# PowerShell
$env:TEST_PARTYSERVER = "1"
node --test scripts/*.test.mjs
```

## Hosting and room data

The React and TypeScript frontend renders the tree with Three.js and React Three Fiber. The [GitHub Pages workflow](.github/workflows/deploy.yml) builds and publishes `dist/` on pushes to `master`. The site path is set in [vite.config.ts](vite.config.ts).

The [PartyServer backend](src/server.ts) runs on Cloudflare Workers. Each room uses a Durable Object to store its name and ornaments and send updates over WebSockets. Deploy the Worker separately with `npx wrangler deploy` using [wrangler.jsonc](wrangler.jsonc).

**`npm run preview` connects to the production Worker.** Use the two development servers above for local test rooms. If you host your own copy, update the production URL in [src/constants.ts](src/constants.ts) before building.

Existing PartyServer rooms migrate automatically when first opened. The migration fits older ornaments to the new tree and preserves their original artwork mapping. To preview the changes for a JSON export without writing to a room, run `node scripts/migrate-data.js "room-export.json"`.

## Music

The optional Christmas music is by [Kevin MacLeod](https://incompetech.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [track credits](public/music/license.txt).
