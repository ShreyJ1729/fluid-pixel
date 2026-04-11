# Fluid Pixel

A Chrome extension that transforms any webpage into an interactive fluid simulation. It captures a pixel-perfect screenshot of the **entire scrollable page** and renders it as fluid you can push, swirl, and drag around — at any scroll position.

**Demo:** [https://youtu.be/wh0PPs1lGRc](https://youtu.be/poJvuBJSpiI)

## How It Works

1. Click the extension icon and hit **activate** (use **deactivate** in the popup to tear it down)
2. The extension performs a **scroll-and-stitch capture** of the full scrollable document, assembling viewport screenshots into a single full-page image
3. The full-page pixels become the dye in a GPU-driven fluid simulation that covers the entire document, not just the visible viewport
4. Drag anywhere on the page — at any scroll position — to push the pixels around like fluid
5. Release and watch momentum carry the pixels forward; scroll freely to interact with fluid beyond the initial viewport

The simulation uses a Jos Stam stable-fluids solver running entirely on the GPU via Three.js and custom GLSL shaders. The webpage pixels are advected (carried) by the velocity field — no artificial dye is injected, just the original page content moving as fluid.

## Controls

A floating control dock appears in the top-right corner (draggable). It includes:

| Control | Description |
|---------|-------------|
| **Pause / Resume** | Freeze or continue the simulation |
| **Reset** | Restore the original screenshot and zero all velocity |
| **Recapture** | Take a fresh screenshot of the page underneath |
| **Save** | Download the current frame as PNG |
| **Exit** | Remove the overlay and return to normal browsing |
| **Quality** (Low / Med / High) | Trade resolution for performance |
| **Brush Strength** | How much force your drag applies |
| **Brush Size** | Radius of the drag influence area |
| **Dye Persistence** | Currently a no-op — dye never fades (the screenshot pixels are preserved indefinitely) |

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `P` | Pause / Resume |
| `R` | Reset |
| `S` | Save frame |
| `C` | Recapture |
| `Esc` | Exit |

## Development

```bash
# Install dependencies
npm install

# Build (one-time)
npm run build

# Build with watch mode for development
npm run dev
```

### Loading the Extension

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `dist/` folder
4. Navigate to any webpage and click the extension icon

### Project Structure

```
src/
  background/     Service worker — handles tab capture and script injection
  content/        Content script — overlay, input handling, control dock
  popup/          Extension popup UI
  simulation/     Fluid simulation engine and GLSL shaders
public/           Static assets (manifest, popup HTML, icons)
dist/             Built extension (load this in Chrome)
```

## Technical Details

- **Rendering**: Three.js with custom fragment shaders on a fullscreen quad
- **Simulation**: Semi-Lagrangian advection, Jacobi pressure solver, vorticity confinement
- **Dye resolution**: Up to 2048px (High quality) for sharp pixel preservation
- **Sim resolution**: 128–512px velocity/pressure grids depending on quality preset
- **Frame budget**: dt clamped to 33ms to prevent instability on slow frames

## Permissions

- `activeTab` — capture the current tab's screenshot
- `scripting` — inject the content script with the simulation
- `storage` — persist user settings
