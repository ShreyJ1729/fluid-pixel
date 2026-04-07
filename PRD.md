 Product Requirements Document: Fluid Pixel Chrome Extension

## Product Overview

**Working name:** Fluid Pixel

Fluid Pixel is a Chrome extension that transforms any web page into an interactive fluid-rendered experience. A user provides or opens a website, captures its current visual state as a screenshot, and then re-renders that image as a GPU-driven simulation where every pixel behaves like fluid dye. The user can click or drag across the page to inject velocity, create vortices, and pull colored streams across the screenshot-derived scene.

The product is primarily a creative and experimental visual layer rather than a utility browser tool. Its core value is turning static website screenshots into a tactile, immersive, and performance-smooth simulation that feels alive while preserving recognizable structure from the original page.

## Problem

Screenshots and web pages are visually rich but static. Designers, developers, artists, and technically curious users have no lightweight way inside Chrome to transform a live page into an interactive fluid simulation without leaving the browser, exporting imagery, or using a dedicated graphics application.

Existing tools either:
- Capture a page but do not make it interactive.
- Provide shader demos that are detached from real web content.
- Offer page effects that feel gimmicky, low-performance, or non-editable.

The gap is a browser-native experience that combines page capture, visual fidelity, real-time interaction, and fluid simulation in one extension.

## Vision

Make the web feel physically reactive. Any page should be convertible into a playable fluid canvas in under three seconds, with enough fidelity to recognize the original site and enough responsiveness to feel like paint, smoke, or liquid ink under the cursor.

## Goals

- Let a user activate the extension on any supported page and generate a fluid version of the visible page state.
- Preserve the source image’s structure and color identity while replacing the rendered output with a simulation.
- Support direct manipulation through mouse or trackpad dragging, with clear, low-latency visual response.
- Maintain acceptable performance on common consumer laptops.
- Package the experience as a Chrome extension with minimal setup.

## Non-Goals

- Full-page semantic understanding of the underlying DOM.
- Editing or persisting page content.
- Perfectly reconstructing the original page in simulation form at native device-pixel resolution on all hardware.
- A cross-browser release in v1.
- Mobile browser support.

## Target Users

### Primary users
- Creative coders who enjoy shader-based browser experiments.
- Designers who want a novel way to explore page compositions and color fields.
- Developers who want an impressive visual demo or portfolio interaction.
- Social-content creators who want to record visually striking browser interactions.

### Secondary users
- Students learning WebGL, GPU simulation, or browser extensions.
- Casual users exploring interactive web effects.

## User Stories

- As a user, I want to click the extension on a page and instantly see that page transformed into a fluid simulation.
- As a user, I want dragging my cursor to create colored streams so the interaction feels tactile and expressive.
- As a user, I want the output to still resemble the original screenshot so the effect is recognizable and interesting.
- As a user, I want to adjust quality and brush strength so the extension works on my machine.
- As a user, I want to pause, reset, and recapture the page without reloading the site.
- As a user, I want to save a screenshot or short recording-ready state for sharing.

## Core Experience

1. The user opens a target website.
2. The user clicks the extension action or a keyboard shortcut.
3. The extension captures the visible tab.
4. A full-page overlay opens over the current site.
5. The screenshot is downsampled into a simulation input texture.
6. Three.js and custom shaders initialize a fluid simulation pipeline.
7. The overlay displays the screenshot as fluid dye advected over time.
8. The user drags to inject momentum and produce streams, swirls, and distortions.
9. The user can reset, recapture, tune settings, or exit.

## Features

### 1. Page capture
- Capture the **entire scrollable document** by scrolling and stitching successive viewport screenshots taken via the Chrome tabs capture API.
- The resulting image spans the full `scrollWidth` x `scrollHeight` of the document, not just the visible viewport.
- Preserve and restore the user's original scroll position after capture.
- Offer a "Recapture" control to refresh the full-page source image after page changes.

### 2. Simulation overlay
- Inject a full-document overlay via content script that covers the entire scrollable page (not just the viewport), so the simulation remains visible and interactive at any scroll position.
- Dim or hide the live DOM behind a GPU canvas sized to the full document.
- Keep the extension self-contained so the original page is not permanently modified.

### 3. Screenshot-to-fluid conversion
- Convert screenshot pixels into a color/density field.
- Initialize dye textures from the screenshot.
- Optionally derive edges or luminance contrast to help preserve structure.
- Support quality presets that downscale the source texture before simulation.

### 4. Interactive fluid dynamics
- Use pointer movement to inject force into the velocity field.
- Use pointer color sampling so dragged streams originate from local screenshot color.
- Support click/tap impulses, drag streaks, and idle diffusion.
- Include configurable parameters such as dissipation, pressure iterations, curl, splat radius, and bloom.

### 5. Controls UI
- Overlay controls for:
  - Start / Activate
  - Pause / Resume
  - Reset simulation
  - Recapture page
  - Quality preset: Low / Medium / High
  - Brush strength
  - Brush size
  - Dye persistence
  - Exit overlay
- Minimize controls to avoid covering the artwork.

### 6. Output and sharing
- Save the current overlay frame as an image.
- Optional v1.1 feature: lightweight recording guidance, not built-in video export.

## Functional Requirements

### Extension architecture
- Use Manifest V3.
- Include a service worker for extension lifecycle and permissions handling.
- Use a content script to mount the overlay in the active tab.
- Use a popup or command shortcut to trigger capture and injection.

### Capture flow
- On activation, request permission for the active tab if needed.
- Capture the visible tab as a raster image.
- Pass the captured image to the content script or overlay runtime.
- Fail gracefully on restricted pages like Chrome Web Store or internal browser pages.

### Rendering flow
- Create a fixed-position overlay root with very high z-index.
- Initialize a Three.js WebGL renderer bound to a full-window canvas.
- Convert the screenshot to one or more textures.
- Run a fluid simulation loop using ping-pong framebuffers.
- Composite the advected dye field to the screen every frame.

### Input handling
- Track pointer down, move, and up events.
- Convert pointer deltas into force vectors.
- Clamp extreme force values to avoid instability.
- Support mouse and trackpad; touch is stretch scope for tablet-class Chrome devices.

### State management
- Maintain overlay-local runtime state only in v1.
- Reset state on exit.
- Keep settings in chrome.storage.sync only for user preferences, not for simulation frame data.

## Technical Design

### High-level architecture

#### Extension layer
- **Popup or action trigger:** starts capture and launches the experience.
- **Background/service worker:** coordinates permissions and `chrome.tabs.captureVisibleTab`.
- **Content script:** injects and manages the overlay root.
- **Settings storage:** stores preferences such as quality preset and default brush size.

#### Rendering layer
- **Three.js scene setup:** manages renderer, orthographic camera, fullscreen quad, and shader materials.
- **Fluid simulation engine:** custom GLSL shaders for advection, divergence, pressure solve, gradient subtraction, and splat injection.
- **Post-processing layer:** optional bloom, sharpening, and edge-preserving blend.

### Suggested simulation pipeline
1. Load screenshot texture.
2. Downsample to simulation resolution.
3. Seed dye texture from screenshot colors.
4. Maintain velocity, pressure, divergence, and dye render targets.
5. On each frame:
   - Advect velocity.
   - Inject pointer splats.
   - Compute divergence.
   - Solve pressure iteratively.
   - Subtract pressure gradient.
   - Advect dye.
   - Composite final output.
6. Render final full-screen quad to canvas.

### Pixel interpretation model
Three implementation options should be evaluated:

| Option | Description | Pros | Cons | Recommendation |
|---|---|---|---|---|
| Color-as-dye | Screenshot becomes dye texture carried by fluid | Best visual resemblance, efficient | Can blur structure over time | Yes, v1 default |
| Per-pixel particles | Each source pixel maps to particle behavior | Striking conceptually | Too expensive for real-time at scale | No for v1 |
| Hybrid dye + edge constraints | Dye field with edge-preservation weighting | Better recognizability | More engineering complexity | v1.1 candidate |

**Recommendation:** Use color-as-dye for v1, with optional luminance- or edge-guided stabilization if performance allows.

### Three.js role
Three.js should provide renderer setup, texture management, render targets, and scene orchestration. The actual fluid math should live mostly in fragment shaders rather than CPU-side JavaScript.

### Performance strategy
- Run simulation at reduced internal resolution independent of display resolution.
- Offer quality presets that change framebuffer size and iteration count.
- Use half-float textures where available.
- Disable expensive post-effects on low-end devices.
- Throttle recapture and avoid unnecessary texture uploads.
- Target 60 FPS on modern laptops at medium settings, with acceptable degradation to 30 FPS on weaker hardware.

## UX Requirements

### Activation UX
- One click from toolbar should be enough to launch the effect.
- Initial loading state should show “Capturing page” then “Initializing fluid”.
- Time to first interactive frame should ideally be under 2.5 seconds.

### Controls UX
- Controls should float in a compact dock in one corner.
- The dock must be draggable or collapsible.
- Keyboard shortcuts:
  - `R`: reset
  - `P`: pause
  - `C`: recapture
  - `Esc`: exit

### Visual UX
- The starting frame should closely resemble the screenshot before major disturbance.
- Passive animation should be subtle when the user is not interacting.
- Dragging should feel smooth and have low visual latency.

## Edge Cases

- Restricted tabs where capture is blocked.
- Websites with heavy GPU usage already running in-page.
- Very large monitors causing excessive texture allocation.
- Cross-origin video or rapidly changing content during capture.
- Pages with transparent or animated overlays that may capture unexpectedly.
- Device context loss in WebGL.

## Privacy and Security

- Screenshot capture must happen only after explicit user activation.
- Captured image data should be processed locally in the browser and never sent to a server in v1.
- The extension should request the narrowest practical permissions.
- The product must clearly communicate when a page is being captured.

## Permissions

Likely permissions:
- `activeTab`
- `tabs`
- `storage`
- `scripting`

Host permissions should be minimized and preferably requested only when needed.

## Success Metrics

### Primary metrics
- Activation-to-interaction success rate.
- Median time to first interactive frame.
- Median session duration.
- Percentage of sessions with at least one drag interaction.

### Secondary metrics
- Reset and recapture usage rate.
- Quality preset distribution.
- Crash-free session rate.
- Average FPS by device class.

## MVP Scope

### In scope for v1
- Full-page scroll-and-stitch screenshot capture.
- Full-document overlay injected on top of current page (covers entire scrollable area).
- Screenshot-seeded fluid dye simulation.
- Drag-to-create streams and swirls.
- Basic controls for reset, recapture, pause, quality, and exit.
- Local-only processing.

### Out of scope for v1
- Built-in video export.
- Multi-touch gesture tooling.
- Semantic object-aware fluid segmentation.
- Firefox/Safari support.
- Collaborative or cloud features.

## Milestones

### Milestone 1: Technical prototype
- Capture visible tab.
- Display captured screenshot in overlay.
- Hook up Three.js full-screen render loop.
- Demonstrate pointer splats on a basic fluid field.

### Milestone 2: Visual fidelity prototype
- Seed dye from screenshot.
- Tune shaders so the original page remains visually legible at rest.
- Add reset and recapture.

### Milestone 3: Extension hardening
- MV3 packaging.
- Permissions flow.
- Error handling for unsupported pages.
- Settings persistence.

### Milestone 4: Polish and launch prep
- Performance presets.
- UI cleanup.
- Keyboard shortcuts.
- Documentation and store assets.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| WebGL performance is inconsistent across devices | Poor UX, dropped frames | Use dynamic quality scaling and low-resolution simulation buffers |
| Screenshot fidelity does not preserve recognizability | Weak “wow” factor | Add edge-aware stabilization and tuned dissipation defaults |
| MV3/content-script integration is brittle | Launch delays | Separate capture, injection, and rendering concerns early |
| Existing page styles interfere with overlay controls | Broken UI | Use shadow DOM or tightly namespaced styles |
| Capture restrictions on some pages confuse users | Support burden | Show clear unsupported-page messaging |

## Open Questions

- Should the extension support full-page stitched capture after v1?
- Should the default visual style feel like liquid ink, smoke, heat distortion, or configurable modes?
- How much edge preservation is needed before users stop recognizing the source page?
- Should there be an optional “freeze and paint” mode where advection slows but interaction remains strong?
- Is recording/export important enough to justify first-party implementation?

## Recommended Stack

- **Extension:** Manifest V3, Chrome Extensions API
- **Rendering:** Three.js
- **Shaders:** Custom GLSL fragment shaders
- **Build tooling:** Vite or esbuild for developer ergonomics
- **Type safety:** TypeScript
- **UI:** Lightweight vanilla UI or React only if settings complexity grows

## Acceptance Criteria

A v1 build is acceptable when:
- The extension can be activated on a normal website in Chrome.
- The visible page is captured and transformed into a fluid-rendered overlay.
- Dragging the pointer creates visible streams derived from local screenshot colors.
- Reset, recapture, pause, and exit all work reliably.
- The experience remains performant enough to feel interactive on a typical laptop.
- No captured data leaves the device.

## Appendix: Implementation Notes for Engineering

- Start from a known GPU fluid reference architecture such as a Jos Stam-inspired stable fluids pipeline adapted for screen-space shaders.
- Use an orthographic full-screen quad rather than a complex 3D scene.
- Keep the simulation resolution decoupled from canvas resolution.
- Treat pointer splats as both velocity injection and dye reinforcement sampled from the underlying screenshot texture.
- Consider an initial blend mode that slowly relaxes the fluid back toward the source image to maintain recognizability.

## Appendix: Future Roadmap

### v1.1
- Edge-aware or saliency-aware stabilization.
- Additional fluid presets such as smoke, lava lamp, watercolor, or neon ink.
- Higher-quality image export.

### v1.2
- Full-page capture stitching.
- Recording/export pipeline.
- Touch interactions.

### v2
- Semantic region masks derived from DOM or vision models.
- Selective interaction by element type.
- Multi-user synchronized fluid canvases.
