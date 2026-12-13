# Project: Apex — Joint Air Dominance

Web game for https://project-apex.kro.kr. Accounts and rewards use the deployed Supabase API.

GitHub Actions verifies and restores the game payload, then publishes only the public game files to Pages. Enable Settings → Pages → GitHub Actions, set the custom domain to project-apex.kro.kr, and set its DNS CNAME to dasol1819.github.io.

The .deployment/web-*.b64 files are the ordered parts of a SHA-256 verified ZIP. Run python3 .deployment/restore.py to inspect or develop the exported web files locally. Existing desktop/Android app downloads and their signed update channel remain on the original service.

The original administrator account is not migrated. Assign the owner a new-service administrator role after identifying their new account.

## Su-35S combat aircraft and exterior studio

Open `/su35.html`, or choose Russia → Su-35S → 3D exterior studio in the aircraft tree. This metre-scale exterior study adapts the UV-mapped FGUK / FlightGear Su-27 Flanker base to a Su-35S game reconstruction. The original geometry and textures are credited to Lee Elliott, StuartC and VooDoo and are distributed under GPL-2.0. The adaptation includes a starboard IRST, wingtip equipment, recessed inlet ducts, modern cockpit displays, opening canopy, landing gear and articulated exhaust nozzles. An independent Su-35 flight test is available at `/su35-flight.html`, using a new JavaScript FDM and the same exterior. Su-35S now has native simulation ID 13 in the main combat game, including AI fleet selection, its own airframe/radar data, R-73 and R-77-1, gun, KAB-250LG-E loadout, damage, reload and respawn. Open `/?screen=tree&aircraft=13` to select it. The studio and independent flight test remain available.

Readable additions and modified web modules live in `web/`. After editing, run `python3 scripts/update-web-manifest.py`. The restore script verifies the original payload, then verifies and copies these overrides using `web/manifest.json`; the encoded payload and its original checksum stay unchanged. Running the saved environment install script refreshes the local preview too.

After restoring, run `node tests/su35-geometry.mjs /path/to/restored/public` (Node 24). The checks cover actual inlet ray intersections, visible dimensions, moving mechanisms and the existing 13 aircraft. Browser checks are in `tests/su35-browser.py` (Playwright and Chromium), with `APEX_TEST_URL` selecting the preview server.

The pinned original AC3D model, textures, license and editable Blender adaptation are in `assets/su35-source/`. Rebuild with Blender 4.3: `blender -b --factory-startup --threads 4 --python scripts/su35/build_asset.py -- --bake`. The Python converter preserves UVs and smooth normals, removes the old intake caps and fixed exhaust exits, refines the skin and bakes a shared ambient occlusion atlas. The browser loads the compressed mesh, original albedo and baked occlusion; source material remains traceable to the pinned upstream revision. A corresponding-source archive is linked in the studio footer. This is a visual reconstruction rather than manufacturer CAD.

The flight test uses ISA air density, public wing area and engine thrust, estimated aerodynamic derivatives and inertia, a load/angle-of-attack controller, finite-rate landing gear, engine spool, fuel burn and thrust-vector reaction moments. It integrates rigid-body translation and attitude at 120 Hz. Run `node tests/su35-flight-physics.mjs public` after restoring. The prototype is explicitly separate from the existing combat WASM simulation.


The native combat extension is reproducible: `npm ci && npm run build:combat`. It verifies and extracts the untouched original WASM from the original payload, relocates its definition tables, then appends the Su-35S definitions and narrowly scoped native behavior. It does not replace the simulation with a JavaScript aircraft alias. Details, public references and game estimates are in `assets/su35-combat/README.md`.

After restoring, run `node tests/su35-combat-native.mjs public`, `node tests/su35-combat-systems.mjs public` and `node tests/su35-combat-model.mjs public`. These compare the existing 13 native aircraft with the original module and exercise missile acquisition/launch/hits, gun ammunition and reload, laser pod, bomb release, countermeasures, runway takeoff, collision geometry, stations and wreckage. `tests/su35-combat-browser.py` exercises the actual desktop/mobile tree, all four loadouts and a Su-35S AI fleet in the main game.

MiG-29 9.12 is implemented as native aircraft 14. Its separate model, flight, N019/STT and R-73/R-27R integration are documented in [assets/mig29-combat](assets/mig29-combat/README.md); editable GPL geometry and source attribution are in [assets/mig29-source](assets/mig29-source/README.md). The model viewer is `mig29.html`, with main combat selection at `?screen=tree&aircraft=14`.

The in-game **3D 자세히 보기** inspector opens from the aircraft tree, hangar, and flight pause menu. It uses the same aircraft models, with eight close-up/full-airframe views, unrestricted lower-side orbit, pan, zoom, available mechanism previews and PNG export. It closes back to the original screen; inspection does not advance the paused sortie or change aircraft selection. `tests/aircraft-inspector-browser.py` checks desktop/mobile interaction and flight-state preservation.

MiG-15bis is available in Russia → Light Fighters, BR 8.5, as native aircraft 15. Its original metal exterior, VK-1 dry engine, recessed nose inlet, 23/37 mm cannon fit, mechanisms, references and validation are documented in [assets/mig15bis](assets/mig15bis/README.md). Final browser gameplay QA remains pending because the review environment could not create WebGL; detailed offscreen game-model and photo-overlay evidence is retained in [docs/reviews/mig15bis](docs/reviews/mig15bis/REVIEW.md).

[Flight school and cockpit controls](docs/flight-school.md) covers solo practice, input options and the WebGL-free instrument view.
