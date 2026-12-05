# The web build

The web build runs the game in a web browser, as WebAssembly. It is the
same game and platform layer as the Linux build, with the OpenGL ES renderer
of the Android build drawing through WebGL 2. Play it at
<https://halocombatevolved.com/>: every build of `main` that passes on all
platforms is published there (and as `halo-web-release.zip` in the release,
for your own server). This fork's builds are published the same way at
<https://noahsurprenant.github.io/OpenCE/>.

The site serves no game data. The page copies the `maps/` folder out of your
own Xbox disc image of Halo: Combat Evolved into the browser's storage for
the site. Nothing is uploaded.

## What it needs

- A desktop browser: Chrome or Edge, or Firefox. Safari 17 or later may
  work. The page checks what it needs and says what is missing.
- A 64-bit browser that gives the page 2.1 GB of memory (the Xbox's memory
  window is at its top: "How it operates"). Desktop browsers do; a phone's
  may not (the page says so), and iPhones are untried.
- About 3 GB of the browser's storage: the maps (about 2 GB), and the
  game's copies of the maps it played (up to about 800 MB, as on the Xbox's
  hard disk), and the disc image (`.iso` or `.xiso`) on the computer. Skate 3
  mode's data, if you import it, takes about 200 MB more.
- The site over https (or `localhost`): the game's threads need
  `SharedArrayBuffer`, and so a cross-origin isolated page. GitHub Pages
  cannot send the headers for that; the site's service worker adds them, so
  the page loads once more on the first visit.

## Game data

1. Open the site. The **This browser** panel lists the checks.
2. Under **Game data**, choose **Choose a disc image…** and select the disc
   image. The page reads it in place and copies `maps/` into the browser's
   storage (about a minute for 2 GB). **Choose a maps folder…** takes a
   `maps/` folder that an earlier extraction made (a desktop build's).
3. Choose **Play**.

A private server of your own copy can provide the maps itself, so that
nobody imports anything: "Serving the game data privately" below.

Every map is checked as the game checks it before it is copied (its `head`
and `foot` signatures, the Xbox cache version and the build of a retail disc,
`01.10.12.2276`, or of the decompilation, `01.01.14.2342`). A disc image is
untrusted input: the reader checks every offset and size in it.

The page asks the browser to keep the site's data. A browser that is short
of space may delete it otherwise; **Settings and data** says which. The
storage belongs to the site's address: `halocombatevolved.com` and
`noahsurprenant.github.io` do not share it. (A `github.io` address is shared by
all of its owner's project sites, so the browser keeps one storage for all
of them.)

## Skate 3 mode

This fork's web build has Skate 3 mode, as its Linux and Windows builds do
([port/skate/README.md](../skate/README.md)): **J**, or both sticks clicked
in, drops Master Chief onto a skateboard driven by Skate 3's own physics. It
needs the `skate-data` folder converted from your own copy of Skate 3
("Skate 3 mode" in the [README](../../README.md#skate-3-mode)); the site
serves none of it.

1. Under **Skate 3 data (optional)**, choose **Choose a skate-data
   folder…** and select the `skate-data` folder (the one with `assets` in
   it, and `sounds` if you extracted Skate 3's own sounds). The page copies
   `assets/` and `sounds/` into the browser's storage for the site, beside the
   maps, at `skate-data/` (about 200 MB, 20 seconds or so), and says how many
   files, how large, and ready. Nothing is uploaded; anything else in the
   folder (the converter's log) stays where it is.
2. Play, load a level and press **J**. The skater loads in the background
   as the game starts, slower than on the desktop (about 20 seconds in a
   software renderer; less on a computer with graphics acceleration): a J
   before it is ready gets on the board when it is.

The data is optional: without it the game plays as usual, and J says in the
console that there is no Skate 3 data, as on the desktop. **Delete the skate
data** (there once it is imported) removes it; choosing a folder again
replaces it. The game finds it through `HALO_SKATE_ASSETS`, which
`port/web/src/web_main.c` sets to `/data/skate-data/assets` (the storage is
mounted at `/data`), and the sounds beside it, as the desktop builds do.

The controls are the desktop builds' (port/skate/README.md, "Controls"): the
keyboard through the page, and a controller through the browser's Gamepad
API, whose standard mapping SDL's Emscripten port gives the stick clicks of
(buttons 10 and 11). The tuning commands work at the console. The skater's
sounds play with the game's (the page's AudioWorklet).

## Playing

The controls are the desktop builds' (refer to "Controls" in
[port/linux/README.md](../linux/README.md)), with these differences:

- Crouch is **C** only: a page cannot keep Ctrl+W (close the tab), Ctrl+S
  or Ctrl+D from the browser.
- A click on the game takes the mouse for aiming; **Escape** gives it back
  (the browser's rule). In the menus the mouse moves the menus' pointer.
- **Tab** stays with the game (the scoreboard, switching weapons).
- The **Fullscreen** button (top right) takes the page fullscreen. F11 is
  the browser's own.
- A controller works once one of its buttons is pressed: browsers show a
  page a controller only then.
- The sound starts at the first click or key press (browsers allow sound only
  then).
- On a touchscreen, the Android app's on-screen controls (a stick, the
  controller's buttons named by the profile's mapping, a swipe to turn) show
  in a game while no controller is connected (`input.touch_controls`:
  `auto`, `on`, `off`); the menus take taps. The phone vibrates with the
  controller's rumble where the browser lets it. There is no layout editor
  nor gyroscope aiming yet.

The game keeps `config.toml`, the saved games and profiles (`save/`) and
`debug.txt` in the browser's storage beside `maps/`. **Settings and data**
exports the saved games, the profiles and `config.toml` as a zip (not the
game's copies of the maps), downloads the log, and deletes the game
data. The game's own Settings screens have the settings that apply in a
browser.

### Playing together

**Over the internet**, as the Linux, Windows and Android builds play, and
with them: Multiplayer, Create Game > Internet hosts a game (PUBLIC lists it
in everyone's server browser), and Join Game > Server Browser lists the
public games, the native builds' and the browsers' alike. A game hosted here
shows its invite link at the top of the page, with a button that copies it:
the site's address with `?join=<code>`, which opens the site and joins the
game, and which a native build takes too (pasted, or on its command line);
the native builds' own `halo://join/` links work pasted into the address
after `?join=`. Network Setup's INTERNET PLAY turns it off.

**A site's own server**: where a `server-invite.txt` is beside the page
(a dedicated server's invite link, which the server writes to
`network.invite_file`, served by the site's own server; the
`charts/opence-server` chart's `invite` sidecar serves it), **Join the
server** appears beside Play and plays with that link as `?join=`. The page
asks for the file again on the click, so a server that restarted (a new
invite) is still joined. Without the file (a 404, as on the public site) the
button stays hidden.

The page asks for `server-invite.txt` again every 30 seconds while its
launcher is shown, when it is shown again, and while a game started with
**Join the server** runs (shown or not; such a game keeps `?server` in the
address, and the invite is read again before each start, so a restarted
server's new invite is used). So a site can run its server only while
someone uses it: an autoscaler that starts the server on a request for the
file and stops it a while after the last one (the chart's `deploymentLabels`
take, for example, Sablier's labels, with its Traefik middleware on the
site's `/server-invite.txt`). Give it a session of several minutes (15 is
comfortable): browsers slow the timers of hidden tabs to one a minute or less,
and a request can wait while the server starts. The button shows once a
server that was starting is up (the page follows a same-origin redirect on
that request, which Sablier's Traefik plugin answers with after a start). A hidden launcher, or a game elsewhere (a
room, the campaign), stops asking, so the server can stop.

The browser reaches each other machine of the game directly, over WebRTC
(its router permitting, as for the native builds: "Internet play" in
[port/linux/README.md](../linux/README.md)); a native build takes the
browser's WebRTC on its tunnel's port (port/linux/src/p2p_webrtc.c). They
find each other through the same public MQTT brokers, here over secure
WebSockets (EMQX's, HiveMQ's and Mosquitto's: the native builds' first broker
has none), with everything sealed as between native builds.

**In a room**: under **Play together**, **Create a room** makes a room and
its link (`https://halocombatevolved.com/?room=<secret>`): send it to your
friends.
Everyone who opens it is in the room, and the browsers of a room are as the
machines of one local network to the game: host a game under Multiplayer and
the others find it there, as system link games are found (up to 16
browsers). The link's secret is the room: anyone with it can come in.

The browsers connect to each other directly (WebRTC, through each one's
router with the help of the STUN servers internet play uses). To find each
other they post to a topic of the room on public MQTT brokers (EMQX's,
HiveMQ's and Mosquitto's, over secure WebSockets): the topic is named by a
hash of the secret and every message is sealed with a key derived from it,
so the brokers see nothing of the room. A network that lets no WebRTC
through (some company and school networks) keeps a browser out of rooms.

### Address parameters

For testing, the page's address takes:

| Parameter | Effect |
| --- | --- |
| `?room=<secret>` | Joins that room (32 hex digits); `?brokers=ws://host:port[,...]` uses other MQTT brokers (WebSocket listeners), for rooms and internet play, as the tests do. |
| `?join=<code>` | Joins that internet game once the game starts (an invite's 64 hex digits, as a `halo://join/` link ends). |
| `?set=NAME=value` | Sets a setting's environment variable (the settings table in [port/linux/README.md](../linux/README.md)); repeat it for more. `?set=HALO_GL_DEBUG=1` reports WebGL errors in the log. |
| `?spectate` | Joins games as a spectator (`network.spectate`): with `?join=<code>`, watches that internet game with no player. |
| `?menu=<screen>` | Opens a menu screen (`debug.menu_open`). |
| `?map=<level>` | Starts a level: `a10`, or `levels\test\bloodgulch\bloodgulch`. The page writes `init.txt` for it, and removes it at the next visit without `?map=`. |
| `?play` | Starts the game at once (when the game data is there). |

## Updates

`version.json` names each build (a hash of the site's files, the build
number, the commit and the network version). The service worker keeps the
files of one build together, so that the site starts without the network.
When a new build is out, the page says so; **Update** downloads it whole and
reloads.

## Limits

- No system link with the native builds on a local network (a browser has
  no UDP): they play over the internet, as invites and the server browser
  find them ("Playing together"). Split screen works.
- Internet play has no relay, as on the native builds: two machines whose
  networks let no direct connection through (some company and school
  networks block WebRTC) cannot play together.
- No Custom Edition maps (their tag data's address is in the C heap there),
  so a browser neither downloads nor sends one (map sharing,
  `port/linux/NETCODE.md`).
- No Bink videos (as on the other ports).
- The browser's WebGL 2 is OpenGL ES 3.0 without its 3.1 and 3.2 additions:
  the visibility tests (lens flares) report whether anything was drawn, a
  frame late; supersampling and SMAA are not offered (FXAA and MSAA are).
- Performance depends on the browser's graphics: Chrome and Edge are the
  fastest. A software renderer (no graphics acceleration) is very slow.

## Building

Install Emscripten 6.0.10 with [emsdk](https://emscripten.org/docs/getting_started/downloads.html):

```sh
git clone https://github.com/emscripten-core/emsdk.git ~/emsdk
~/emsdk/emsdk install 6.0.10
~/emsdk/emsdk activate 6.0.10
source ~/emsdk/emsdk_env.sh
```

Then, in the repository:

```sh
python configure.py            # finds emcc on the PATH, else ~/emsdk's (--web-emcc PATH)
ninja web                      # build/web/site/
python tools/web_serve.py      # http://localhost:8000/
```

The first build fetches SDL 3.4.16's source and builds it as an Emscripten
port (`port/web/halo_sdl3.py`, its hash checked), once. `configure.py
--release` makes the release build (no assertions checked); the debug build
stops at the first failed assertion, which the page shows with the log.

`tools/web_serve.py` serves the site with the isolation headers, byte ranges
and no caching; `--as-github-pages` leaves the headers out, so that the
service worker isolates the page as on GitHub Pages; a folder argument
serves another site (a `halo-web-*.zip` from a release, say).
`python tools/ci_build.py web release` makes the site in
`dist/halo-web-release/`, as CI does (with Skate 3 mode, below).

### Skate 3 mode

`configure.py --skate` builds Skate 3 mode into the web build too, as into
the native ones: `ninja web` runs cargo for the skate engine
(`port/skate`) for Emscripten's target, `wasm32-unknown-emscripten`, links
`libhalo_skate.a` into `halo.wasm` and compiles the game with `HALO_SKATE`
(the board's shaders as OpenGL ES 3.0 for WebGL 2: `d3d8_gl.c`). This fork's
CI builds it so (`tools/ci_build.py`), so its site and its
`halo-web-*.zip` have it; they hold no Skate 3 data, which each player
imports.

The game's threads share one WebAssembly memory, so the engine and Rust's
standard library must be compiled with atomics. Stable Rust's standard
library for the target has none (a program linked with `-pthread` refuses
it), and does not build there with panics unwinding; so a **pinned nightly**
builds the standard library from its source (`-Zbuild-std=std,panic_abort`),
with `-C panic=abort -C target-feature=+atomics,+bulk-memory`
(`port/skate/.cargo/config.toml`), and the engine's bits of C (zstd, blake3)
with emcc and `-pthread`. No debug information (`profile.release.debug=0`):
with it the library is 190 MB. Install the nightly that `tools/web_build.py`
names (`SKATE_WEB_TOOLCHAIN`, `nightly-2026-10-01`) with its source:

```sh
rustup toolchain install nightly-2026-10-01 --profile minimal --component rust-src
python configure.py --skate    # --web-rust-toolchain NAME for another
ninja web
```

The engine builds into `build/web/skate/` (a few minutes the first time),
apart from the native builds' `port/skate/target/`. Move the pin forward
only to a nightly that builds it and passes the browser test below; CI
installs whichever is pinned.

Skate 3 mode adds about 5 MB to `halo.wasm` (19.9 MB instead of 14.8 MB in a
release build; 13.1 MB instead of 10.5 MB compressed, as a first visit
downloads it): the engine (3.2 MB of code), the built-in sounds (1.2 MB) and
tables. It is always in this fork's site rather than a second one: a
player without the data pays the 2.6 MB once (the service worker keeps it),
and nothing while playing. The game's memory stays the same 2.1 GB (the
engine's allocations come out of its C heap); the browser test measured its
processes using 1.1 to 1.7 GB in all (proportional set size, headless
Chromium), skating at most about 200 MB more than the same minute of play
without the data, within its run-to-run spread. The engine's own thread
(and, while a level loads, one that prepares its collision) fits the 16
workers Emscripten keeps ready (`PTHREAD_POOL_SIZE`; a debug build says when it runs
out, and the test checks). Each game tick waits up to 250 ms for the
engine's pose (`halo_skate_step`); with `PROXY_TO_PTHREAD` that wait is on
the game's worker, never the page's thread.

### Tests

```sh
node --test "port/web/tests/*.test.js"   # the disc image reader, the service worker
python -m pytest -q tools/test_web_build.py  # the build's graph, version.json, the sockets, the menus
node port/web/tests/smoke.mjs dist/halo-web-release  # the site in a headless Chromium (Playwright)
node port/web/tests/rooms.mjs dist/halo-web-release  # two browsers in a room (and mosquitto)
node port/web/tests/server-data.mjs dist/halo-web-release  # the game data from the site's own server (placeholders)
node port/web/tests/server-data.mjs --url https://<your server>/ [--shot shot.png]  # a private server with the real data
node port/web/tests/webrtc_native.mjs chromium firefox  # the native builds' WebRTC with browsers
node port/web/tests/internet.mjs build/web/site <maps folder>  # internet play with the Linux build
node port/web/tests/dedicated.mjs build/web/site <maps folder>  # a browser joining a dedicated server
node port/web/tests/skate.mjs build/web/site <maps folder> <skate-data folder> [shot.png]  # Skate 3 mode
node port/web/tests/skate.mjs build/web/site <maps folder> none  # J without skate data
```

The CI `web` job runs all but the last four and the server data test's
`--url` form, which need the maps (and the Skate 3 data). The
`web-dedicated` job runs the dedicated server test on the owner's runner,
which has the maps (port/linux/README.md, "Dedicated server"), and the `web-skate` job the Skate 3 tests, there too.

The Skate 3 test (a site built with `--skate`) imports `ui.map`,
`bloodgulch.map` and the converted Skate 3 data through the page's two
importers into a throwaway browser profile, hosts a game on Blood Gulch
alone, presses J and checks the game's log: the skater preloaded from
`/data/skate-data/assets`, the level sent to the engine and its rails, then
each second (`debug.skate_status`) the player on the board, posed, the pose
finite and the board drawn, and sounds loaded from the imported
`sounds/`. It pushes, carves and steps off (Y), and gets off with both
sticks clicked in on a stand-in controller (a Gamepad API one, the
standard mapping). With a path it saves screenshots on the board, rolling,
carving and stepped off. With `none` it imports no skate data: J must say
there is none, and the game play on. It prints the frames shown a second
and the browser's memory (its processes' proportional set size) before and
after J. Its game is offline (`network.online` off).

The smoke test serves the site as GitHub Pages does, checks that the page
isolates itself and passes its checks, and starts the game with an empty
maps folder, which gets as far as looking for the menus' map. The rooms test
starts a local broker and two browsers that join one room and connect. A
game between two browsers needs the maps: two pages of the same build with
the multiplayer maps imported, one opened with
`?room=<secret>&set=HALO_NETWORK_TEST=host:bloodgulch` and the other with
`?room=<secret>&set=HALO_NETWORK_TEST=join` (`debug.network_test`,
port/linux/NETCODE.md), play one and log every player's state each second.

The WebRTC test builds `port/linux/src/p2p_webrtc.c` (with `posix_dtls.c`
and Mbed TLS) for this computer around one connection, which a browser's
data channel opens as signalling would have it; the browser sends it
messages of every size, which come back, then again with a tenth of the
datagrams lost each way. The internet play test needs the maps (`ui.map`
and the multiplayer maps, which each browser imports) and the Linux build
(`build/linux/halo`), and plays three games through a local broker: two
browsers by invite, the native build hosting with a browser joining from the
server browser, and the reverse (`debug.network_test` `browse`,
`debug.network_test_public`). The dedicated server test needs `ui.map` and
`bloodgulch.map` and the Linux build too: a browser joins a dedicated server
by its invite, through the UDP forward the server names as its
`network.public_address` ("Dedicated server" in
[port/linux/README.md](../linux/README.md)).

Playwright's screenshots of the page in headless Firefox show the game's
canvas black (it is drawn by a worker); the game draws. Check Firefox headed,
on a virtual display.

## How it operates

The game is compiled for `wasm32`, an ILP32 target as the Xbox was (32-bit
`int`, `long` and pointers), with the ABI the other builds reproduce
(16-bit `wchar_t`, MSVC's extensions, common symbols, no fused
multiply-adds). `tools/web_build.py` writes the graph.

- **Code paths.** `HALO_WEB` and `HALO_GLES`: the OpenGL ES renderer, and
  what a browser does differently. Not `HALO_ANDROID`, which is the Android
  app (its touch overlay, its window, its files): in a browser, the menus,
  the mouse and the keyboard are the desktop's.
- **Memory.** The game expects the Xbox's memory window at `0x80000000`
  (`port/linux/src/platform.h`), 128 MB as on Android. The WebAssembly
  memory is made `0x88000000` bytes, so that the window is its top 128 MB;
  `port/web/src/web_main.c` keeps the C heap below it. `xbox_memory.c`
  clears a block where it would map fresh pages, and only remembers
  protection.
- **Threads.** Emscripten's pthreads, with `PROXY_TO_PTHREAD`: the game's
  `main` runs on a Web Worker, where it may block; the page's own thread only
  passes events. The game's canvas is moved to that worker
  (`OFFSCREENCANVASES_TO_PTHREAD`). Skate 3 mode's engine runs on a thread
  of its own, which the game waits on for each tick's pose (at most 250 ms),
  on its worker ("Skate 3 mode" under "Building").
- **Frames.** A worker's canvas shows what was drawn when the worker returns
  to its event loop, so `main.c` runs one iteration of the game's loop for
  each of the browser's frames (`emscripten_set_main_loop`) instead of its
  own `while`. A halt stops the game (`abort`); the page shows the log.
- **Entry.** `web_main.c` is the program's `main`: it turns the page's
  `--NAME=value` arguments into environment variables, mounts the site's
  Origin Private File System at `/data` (WasmFS), and starts the game
  (`shell_xbox.c`'s `main`, renamed `halo_game_main`).
- **Calls.** WebAssembly calls a function only as its own type, where x86
  shrugged. The link fails on a direct call that does not match
  (`-Wl,--fatal-warnings`); the declarations were corrected. There is no
  link-time optimisation: LLVM's would turn calls whose parameter types
  differ only in width, which WebAssembly passes alike, into traps.
- **WebGL 2.** What the Android renderer needed of ES 3.0 the browser has;
  the rest:
  - No texture swizzle: textures are put in RGBA order as they are
    converted (`xbox_textures.c`).
  - S3TC only for 2D textures whose sides are multiples of 4: the others
    are decoded.
  - A vertex stride of at most 255 bytes: an immediate-mode draw uploads
    only the registers written since `Begin` (as every build does), and one
    that writes all sixteen (256 bytes a vertex) is drawn from an array for
    each attribute (`d3d8_gl.c`).
  - No feedback loops: a draw that samples the target it draws into samples
    a copy of it.
  - No blend of a constant color factor with a constant alpha one (the
    meters, as the ammo counters on the weapons): the source's factor is
    applied by the pixel shader instead (`nv2a_pixel_shader_key`'s
    `source_blend`).
  - No `glCopyImageSubData`, `glDrawElementsBaseVertex` or
    `glMemoryBarrier`: the ES renderer's blits and rebased indices. An
    index array drawn twice the same is kept rebased in a buffer of its own
    and drawn from there, not uploaded at each draw (`d3d8_gl.c`'s index
    cache).
  - Each call into WebGL costs a crossing from WebAssembly into the
    browser, so draws whose streams all come from the mirror bind a vertex
    array made for those places once (`d3d8_gl.c`'s vertex array cache),
    rather than pointing each attribute again. The renderer draws only from
    buffers, so Emscripten's emulation of client-side arrays (`FULL_ES3`),
    which wrapped every draw, is not linked.
  - Buffer writes are copies the browser orders with the draws, but WebGL
    on Metal (ANGLE, in Chrome and Safari on a Mac) first waits for the GPU
    to finish what was queued before when a queued draw reads the buffer.
    So each draw's vertices and indices go into a buffer that no queued
    draw reads: one of a pool for each frame of the ring, in sizes of 4 KB
    to 32 MB, written again only when that frame comes round again
    (`web_chunk_get` in `d3d8_gl.c`). Written after each draw into one
    buffer, as before, the frames waited for the GPU some 2000 times each.
- **Memory watch.** WebAssembly cannot protect pages, so the textures'
  memory is watched by hashing it once a frame, as the Android host does
  under the x86 emulator (`port/web/src/web_memory_watch.c`,
  `port/android/host/host_watch_hash.c`). A page that has stayed the same
  for 30 checks is hashed every 60 frames, until the game locks it or a
  file is read into it (no other write into such a page was seen in a
  match).
- **Sockets.** `port/web/src/web_net.c` gives `posix.h`'s sockets inside
  the page: one machine with a loopback address and an address of its own
  network (`10.0.0.1`, or the room's); datagrams to either, or broadcast,
  reach the sockets bound to their port, and streams connect to the socket
  listening on theirs. Split screen (a network game over loopback) and the
  game's own start-up use them.
- **Internet play.** The native builds' (port/linux/src/p2p*.c), all of it:
  the invites, the signalling and its sealing, the server browser, the
  tunnel's sealed packets and KCP streams, the stand-ins the game's sockets
  reach peers through. Two things differ. A broker is a WebSocket URL, which
  `posix_resolve_ipv4` gives a stand-in address (198.19.0.x) and a stream
  socket connected to it is the page's WebSocket (`web_library.js`), the
  same MQTT bytes. And the tunnel to each peer is a WebRTC data channel
  (`port/web/src/web_p2p.c`, `site/p2p.js`): the page keeps a connection
  ready, whose ICE credentials, addresses (IPv4, and its own as mDNS names)
  and certificate's hash a request or an answer carries, and makes up the
  other end's description from what signalling told: a native build's is an
  ICE-lite agent and a DTLS server, whose credentials come from the
  session's secret; of two browsers, the host is the DTLS server. What the
  channel receives goes to the tunnel's socket from the connection's stand-in
  address (198.18.x.y).
- **Rooms.** The other browsers of a room have addresses of their own in
  `10.0.0.0/8`, which `net.js` chooses (and the game is started with:
  `HALO_WEB_ADDRESS`). What the game sends to one, or broadcasts, is a frame
  `net.js` carries over WebRTC: a datagram on a data channel that may lose it
  (unordered, not resent), a stream's opening, bytes and end on one that
  does not. What arrives, `web_net_receive` checks and hands to the sockets.
  System link and the netcode run unchanged on top, so the network version
  needs no change for it.
- **Left out.** The self-updater (the site updates itself), the disc image
  reader (the page's `xiso-worker.js` is), STUN, UPnP and Discord (a page
  reaches none: its WebRTC finds its own addresses), and the page-fault
  memory watch.
- **The page and the game.** The memory is shared, so the page reads and
  writes a few words of it itself (`port/web/src/web_shared.h`): the frames
  shown, whose count standing still while a map loads makes the page say
  so, and the touch controls' state, which `web_touch.c` hands the game as
  the Android host does (`touch_input.c`).
- **SDL.** SDL 3.4.16, the release the other builds use, built as an
  Emscripten port: windows, input, controllers and audio (an AudioWorklet).
  Its buffer is SDL's own size, not the desktop's 512 frames, which
  underran in browsers.

### Game source changes

Each is marked `port:` and guarded by `HALO_WEB` but where it corrects a
declaration:

- `main/main.c`: one iteration of the main loop per browser frame; a halt
  stops the game.
- `cache/cache_files_windows.c`: the cache thread starts at a function of
  `CreateThread`'s type.
- `cseries/errors.c`: `debug.txt`'s lines go to the page's log too.
- `rasterizer/xbox/rasterizer_xbox_text.c`, `rasterizer_xbox_motion_sensor.c`,
  `rasterizer_xbox_plasma_energy.c`, `networking/network_game_manager.c`,
  `objects/object_types.c`: declarations given their definitions' types.

## Hosting

`.github/workflows/build.yml` builds the site in the `web` job, puts both
builds in the release (`halo-web-release.zip`, `halo-web-debug.zip`), and
the `pages` job deploys the release build to GitHub Pages: only from `main`,
only once every platform built and the release is out, and never cancelled
halfway. The Discord post has a Web field and the site's address.

Once, an owner of the organization sets it up:

1. Organization settings → Pages → **Add a verified domain**:
   `halocombatevolved.com`. Add the TXT record GitHub shows
   (`_github-pages-challenge-OpenCommunityEdition.halocombatevolved.com`)
   at the DNS host (Cloudflare) and verify. This also frees the domain from
   another account's site that still claims it.
2. Repository settings → Pages → Build and deployment → Source: **GitHub
   Actions**.
3. Repository settings → Pages → Custom domain: `halocombatevolved.com`.
   The DNS records are there already (the four apex `A` records of GitHub
   Pages, `www` a `CNAME` to the apex), **DNS only** at Cloudflare, so that
   GitHub can issue its certificate; then tick **Enforce HTTPS**.
4. Nothing else: the deployment needs no secret, and the `github-pages`
   environment appears with the first one (give it no required reviewer).

This fork (NoahSurprenant/OpenCE) deploys its own builds the same way, to
its project site at <https://noahsurprenant.github.io/OpenCE/>: Pages source
**GitHub Actions**, no custom domain. The `pages` job runs for upstream and
this fork, and for no other repository.

**A sub-path.** A project site without a domain of its own is served under
the repository's name (`/OpenCE/`), not at the root. The site works at
either, because every address it uses is relative: the page's files,
`halo.js` and `halo.wasm` (Emscripten finds them beside `halo.js`), the
workers, `version.json`, the manifest (`start_url` and `scope` `./`), and
the service worker, registered as `sw.js`, whose scope is then the folder it
is in (`/OpenCE/`) and whose cache is that folder's files. Room and invite
links keep the page's path. To try a sub-path on your computer:
`python tools/web_serve.py --as-github-pages --base /OpenCE/`, which serves
the site at <http://localhost:8000/OpenCE/> (and redirects `/OpenCE` there,
as GitHub Pages does); CI runs the smoke test there too
(`node port/web/tests/smoke.mjs <site> --base /OpenCE/`), which also checks
the service worker's scope. Keep new addresses relative: one starting with
`/` would work at a domain's root but not here.

Later, Cloudflare can serve upstream's site (proxied, SSL *Full (strict)*) with a
response header rule adding `Cross-Origin-Opener-Policy: same-origin`,
`Cross-Origin-Embedder-Policy: require-corp` and
`Cross-Origin-Resource-Policy: same-origin`: the first visit then needs no
reload, and Cloudflare's cache takes GitHub Pages' bandwidth (100 GB a month;
a first visit downloads about 10 MB, compressed).

## Serving the game data privately

> **Only on a private network, and only your own copy.** The maps and
> Skate 3's data are copyrighted: serving them to the public is not
> allowed. This mode is for a server on your own LAN (behind an IP allowlist,
> a VPN, or both) that you and your household play from, so that each
> browser need not import anything. The public site and the release zips
> never use it.

A server of the site can provide the game data itself. It is opt-in, by a
file beside `index.html` that only such a server has: `server-data.json`.

- **Without it** (GitHub Pages, the release zips: `tools/web_build.py`
  never copies a `server-data.json` or a `game-data/` folder into the
  site, and `.gitignore` keeps them out of the repository), the page asks
  for it, gets a 404, and nothing changes.
- **With it**, the page fetches the manifest it names, downloads the files
  the manifest lists into the browser's storage where the importers put them
  (`maps/`, and `skate-data/assets` and `skate-data/sounds`), checks each
  one's size and SHA-256, and hides the import buttons; progress shows under
  **Game data**, and **Play** waits until the copy in the browser is checked
  against the server's (the page's `data-server-data` attribute says where
  that stands: `checking`, `done`, `failed`, or `refused` for a config
  that cannot be followed). A later visit downloads only the files whose hash changed
  (and removes those the manifest no longer lists): the hashes of what it
  downloaded are kept beside them (`.server-files`). A server-data.json
  that cannot be followed is reported there, and the imports stay.

The page follows only addresses of its own origin: a config or manifest that
names another (or a redirect to one) is refused. A manifest's paths are
checked as the importers check a folder: plain names, `.map` files and
`loading.tga` in the maps folder, skate data under `assets/` and
`sounds/`.

`tools/web_server_data_manifest.py` writes both files:

```sh
python tools/web_server_data_manifest.py --maps /srv/game-data/maps \
    --skate-data /srv/game-data/skate-data --output /srv/site/game-data/manifest.json \
    --config /srv/site/server-data.json --manifest-url game-data/manifest.json
```

`server-data.json` (format version 1):

```json
{"format": "opence-server-data", "version": 1, "manifest": "game-data/manifest.json"}
```

The manifest:

```json
{"format": "opence-server-data-manifest", "version": 1,
 "maps": {"base": "maps/", "files": [{"path": "ui.map", "size": 23810048, "sha256": "…"}]},
 "skate": {"base": "skate-data/", "files": [{"path": "assets/board.json", "size": 1234, "sha256": "…"}]}}
```

The manifest's address is relative to the page, each `base` to the
manifest and each `path` to its base; `skate` is optional (and ignored by
a build without Skate 3 mode). Hashing 2 GB of maps takes about a minute;
run the script again whenever the data changes.

What the server must send:

- **HTTPS** (or `localhost`): the page needs a secure context. On a LAN
  name, a certificate from a DNS challenge works without exposing anything.
- `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Embedder-Policy: require-corp` and
  `Cross-Origin-Resource-Policy: same-origin` on every response (the game's
  threads; without them the service worker adds them, after a reload).
- `application/wasm` for `halo.wasm`; `Cache-Control: no-cache` (or
  revalidation) for the site's files, and `no-store` for
  `server-data.json` and the manifest.
- Only the data folders and the manifest: no directory listings, and
  nothing else of the disk they live on.

`docker/web` (the `ghcr.io/noahsurprenant/opence-web` image: nginx and
the site, code only) sends all of that, and `charts/opence-web` deploys it
on Kubernetes with an optional read-only game-data volume, from which an
init container writes the manifest and `server-data.json` (see its
README). To try it on your computer, put a `server-data.json` and a
`game-data/` folder in a copy of the site and serve it with
`tools/web_serve.py`.

## Files

| File | What it is |
| --- | --- |
| `tools/web_build.py` | The `ninja web` graph |
| `port/web/halo_sdl3.py` | SDL 3.4.16 as an Emscripten port |
| `port/web/src/web_main.c` | The entry point: the page's arguments, the storage, the heap's limit |
| `port/web/src/web_net.c` | The sockets inside the page, the room's other browsers, and the brokers' WebSockets |
| `port/web/src/web_p2p.c` | Internet play's WebRTC connections |
| `port/web/src/web_memory_watch.c` | The memory watch by hashing |
| `port/web/src/web_gl_host.c` | The renderer's services for WebGL 2 |
| `port/web/src/web_stubs.c` | UPnP and an MSVC intrinsic |
| `port/web/src/web_shared.h`, `web_touch.c` | The words of memory the page reads and writes: frames shown, the touch controls' state |
| `port/web/src/web_library.js`, `web_pre.js` | The JavaScript halves: messages to the page, the brokers' WebSockets, the workers' errors |
| `port/web/site/` | The page (`index.html`, `app.js`, `style.css`), the touch controls (`touch.js`), rooms (`net.js`), internet play's WebRTC (`p2p.js`), its service worker (`sw.js`), the importer of the maps and of Skate 3 mode's data (`xiso-worker.js`), the web app's manifest and icons |
| `port/web/stamp_version.py`, `licenses.py` | `version.json` and `licenses.txt` |
| `port/web/tests/` | The tests above |
| `tools/web_serve.py` | A local server for the site |
| `port/web/site/server-data.js`, `tools/web_server_data_manifest.py` | The game data from the site's own server (opt-in): its config and manifest, and the script that writes them |
