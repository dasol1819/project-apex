# Flight school and cockpit controls

- Use **비행 연습** from home or **시작 → 비행 연습**, or load `/?screen=practice&aircraft=16`. The aircraft number is optional. The last practice choices are local to this browser.
- Four activities share the native 120 Hz flight integrator. Try free flight, runway departure, a final approach, or an eight-ring course. The two heavy aircraft retain their air starts. Neither rewards nor AI opponents are enabled in practice. The preflight fleet sizes and selected regular map remain independent.
- In assisted mode a fresh free flight or ring run holds the initial altitude. Press **0** for level flight at the current heading and height. Steering cancels the request. The optional approach aid releases at 55 m above the field or on steering input. It does not manage thrust, complete a landing or stop the aircraft.
- The pause menu shows duration, distance, maximum true speed, maximum height above terrain, ring count or touchdown data, and allows a course change or half-speed practice. Any use of slow motion excludes that run from local best times. Times are measured on the physics clock. Personal bests and split comparisons are scoped to aircraft, region, wind and difficulty. Reloading resets a running attempt.
- Press **R** once in practice or from pause. During a live match or mission, press the assigned restart key twice within 1.8 seconds. The pause-menu button is always a single action.
- Analog input in assisted flight requests a sustained turn. Direct mode retains raw axes. The keyboard defaults to direct roll, with a coordinated turn option under **설정 → 조작**. Wheel brake can be held with other commands. Explicit Shift bindings take precedence.
- Mouse capture can be replaced by left-drag control. Right drag in chase temporarily orbits. Wheel or +/- changes pilot field of view. The touch stick can move to the other side and be resized. Direction inversion, volume, mute, humidity, sensitivity, trigger rate and gamepad enablement persist on this device.
- Without WebGL 2 the game offers an instrument-only practice renderer. Use `/?screen=practice&lite=1` to request it explicitly. It projects an artificial horizon, terrain grid, field and course with the pilot camera. It omits 3D assets, buildings, combat and missions. A WebGL-capable browser is needed for the full game.

## Repeating a manoeuvre

- Press **F3** to toggle fine steering. Its default strength is 35%. Adjust it between 20% and 70% in **설정 → 조작**. This leaves throttle and brake response unchanged. In the same panel, expand **스틱 반응 테스트** and drag the circle or move the connected gamepad. Orange shows the input, mint shows the filtered response. Presets change the dead zone, centre curve and response.
- Select a starting height (800, 2,100 or 4,500 m above the field) and true airspeed preset in free flight. Wind applies to the very first instrument sample. The course and landing previews show ground speed (GS). In landing practice the optional assist compensates for sideways drift while approaching the field.
- **링 타임어택** offers classic, altitude changes and successive turns. Each has eight rings and two difficulty levels. Bests are also separate for each course. Legacy classic splits still work. With the ghost enabled, a new personal best of up to ten minutes supplies a local, time-matched position marker for the next attempt. If storage is low, the game tries saving the split times alone.
- **,** goes back about ten simulation seconds, **.** saves one point and **Numpad 0** returns there. These actions are rebindable. Pause also provides buttons. Returning from the pause, review or crash screen lets you inspect the restored state before you resume. Rewinding excludes that attempt from records. A new start clears both the saved point and rewind history.
- Automatic checkpoints cover up to 45 seconds at one-second intervals with a 24 MiB budget for shared simulator memory blocks. Only the current practice instance can use these buffers. Restoring an earlier point discards the later branch. The manual point keeps its own route and survives a jump to the start.

## Saving and sharing a practice setup

- In **비행 연습**, select **☆ 즐겨찾기** to keep up to 24 combinations in this browser. Select the filled star to unpin. Open **기록실** to filter by aircraft, inspect personal bests and ring splits, or select a row to reload its conditions. Starting the flight is always a separate action.
- **링크 복사** includes the aircraft, map, weather and applicable course options. For example, `/?screen=practice&aircraft=16&map=stalingrad&course=slalom&track=waves&difficulty=normal&weather=0` opens the altitude course. The link keeps the current host and access requirements. It excludes personal history, other URL parameters and device settings. Where clipboard access is unavailable, a selectable link appears.
- **기록실 → 백업 저장** creates a local JSON file with favourites, best times, splits and available best paths. Select **백업 가져오기** to merge the file on another device or site. Existing favourites are kept and faster times win. Invalid items are skipped. The file excludes account details, live checkpoints, control preferences and unrelated browser storage. The file limit is 16 MiB.

## Review and performance

- Select **비행 기록** from pause or the crash screen to examine up to three minutes of flight. Drag the plot or use the keyboard slider. Seven readouts follow the cursor. After passing a ring, expand **링별 통과 기록** for each segment, cumulative time and difference from the previous personal best. Landing completion uses ground speed, so stopping in a crosswind counts. The simulation samples four times a second and retains the final impact. Changing aircraft, restarting or leaving clears the history.
- Toggle **입체 보기** for an oblique view of the recorded path. Drag on the path or chart, skip five seconds, or play at 0.5×, 1×, 2× or 4×. The restore button displays the exact available practice checkpoint at or before the cursor.
- **CSV 저장** exports simulation time in seconds, altitude in metres, true airspeed and vertical speed in metres per second, load in g, bank in degrees, throttle input in percent and height above terrain in metres. The graph uses your display units. The history stays in memory until you export it.
- **설정 → 그래픽·환경 → 자동 해상도 조절** is optional. Select 30, 45 or 60 FPS. After two slow samples it lowers 3D rendering scale in 10 percentage point steps to a 60% floor. After five fast samples it restores scale in 5 point steps. This leaves the HUD, quality preset and simulation rate intact. The FPS display is available separately.

## Validation

Use a clean checkout with Node 24. Run the following commands to match the deployment build.

```sh
npm ci
python3 .deployment/restore.py
npm run build:combat
cp web/flight.wasm public/flight.wasm
git restore web/flight.wasm
```

Run `node tests/pilot-practice.mjs`, `node tests/maneuver-stick.mjs`, `node tests/pilot-response.mjs` and `node tests/pilot-instructor.mjs`. The practice suite covers both maps, all 17 aircraft, 132 start combinations, 30 takeoffs, two complete ring runs, stops in crosswinds and gusts, level and approach checks in calm air, record isolation, swept gate crossings, landing boundaries, key aliases and controller disconnects. Level tests measure final drift after 40 simulation seconds. These deterministic cases do not measure hardware frame rate. The desktop and mobile browser suite is included in `tests/pilot-instructor-browser.py`.


Run `node tests/practice-replay.mjs` for rewind and replay coverage. Add `--extended` for all 17 aircraft on both maps, both wind settings on approach, all six course variations per map, and nine free-flight starts per aircraft. The course tests use a scripted pilot in calm weather and compare the recorded path against the last gate. Use `--all-weather` to include crosswinds and gusts for 612 course configurations and 459 free starts across the three wind settings. This checks reachability. The pilot may retry a missed gate in wind using up to three slower profiles. The report counts those configurations separately. Approach measurements end when the aid releases at 55 m above the field.

Run `node tests/practice-book.mjs` for link round trips, pin limits, invalid imports, record comparison and storage failure handling.
