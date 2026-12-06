# Components (Sergey's 21st.dev set, adapted for video)

Originals: `components/src/*.tsx` (sanitized). Adapted copies: `engine/src/ui/`
(timing APIs rewritten to the virtual clock). Status:
**ok** = renders correctly in video, verified; **prep** = adapted, not yet checked —
render a still before relying on it; **raw** = not adapted yet (run `prep.py`);
**broken** = renders blank so far.

| File | Export | Looks like | Story role | Status / quirks |
|---|---|---|---|---|
| stream-search | StreamSearch | spectrum streams flowing into a glass prompt pill, light beam out the right | the ask / input / start | ok. Pass `value` typed over time; call `form.requestSubmit()` in `onStep` to send. Pill is small: scale plane ~1.5. Demo credit text top/bottom → masked by clip radial mask |
| neon-pulse | NeonPulse | neon outline word (e.g. THINK) pulsing | thinking, a keyword | ok. `text`, `background="#000"` |
| siri-wave | SiriWave | glowing voice blob/wave (`variant="wave"|"dots"`) | voice, listening, replies | ok |
| burn-confirm | BurnConfirm | dark card, hold-to-burn button, card burns away to reveal `after` | kill the old way, destroy, before→after | ok. Demo: waits 2.7 s, holds 1.6 s, burns `burnMs`, then restores after 0.9 s → set `restoreMs={600000}` and `warm` so the burn lands on cue. Needs document.hidden patch (in clock.ts) |
| glass-peaks | GlassPeaks | glass mountain peaks in blue/violet with a headline | finale, payoff line | ok. `headline=[...]`, `minHeight="100%"` |
| warp-carousel | WarpCarousel | ring of stat cards rotating | numbers, scale, features | ok. `cards` with title/value/unit/footer, `autoplay interval` |
| mascot-cards | MascotCards | stack of character cards cycling | team, agents, characters | ok. White page bg by default: pass `background` |
| chroma-entity | ShaderBackground | chromatic shader entity | AI being, energy | ok |
| fluid-type | FluidType | giant outlined words revealed by a liquid cursor trail | reveal of a phrase | ok outlines; liquid reveal needs a scripted `pointer` path in `Clocked` |
| melt-mark | MeltMark | melting logo mark | logo sting | broken (blank) |
| halftone | (halftone shader) | halftone image background | texture | broken (thin strip only) |
| arc-gallery | ArcGallery | endless WebGL carousel of picture panels swelling on move | gallery of work/results | prep |
| aperture-scroll-hero | ApertureScroll | aperture opening on scroll | reveal | prep (drive scroll progress by time) |
| card-deal | CardDeal | cards dealt into a grid on the wind | many items arriving | prep |
| fractal-glass | FractalGlass | fluted/fractal glass distortion over content | transition through glass | prep |
| frosted-folder-lookbook | FrostedFolderLookbook | frosted folder opening to a lookbook | unpack / reveal | prep |
| helix-ribbon-hero | HelixRibbonHero | name lands on flat colour field with helix ribbon | title card on solid colour | prep |
| iris-scroll | IrisScroll | text line with a circle that opens into an image | zoom-into-detail handoff | prep |
| liquid-glass-tab-bar | LiquidGlassTabBar | liquid glass tab bar | UI moment | prep |
| reading-morph-card | ReadingMorphCard | book card with two faces morphing | before/after, flip | prep |
| rubber-band-text | KineticStretchText | stretchy kinetic type | punchy word | prep |
| satin | Satin | photo printed on satin, pinchable | photo moment | prep (needs pointer down) |
| y2k-dreamy-text | DreamyBloom | dreamy bloom text with light sweep | soft headline | prep |
| ai-thiking-orb-and-input | MorphOrb | thinking orb + input, answer card | AI answer | raw |
| message-scroller | MessageScroller | chat messages scrolling | conversation | raw (needs shadcn button) |
| stacked-panels-… | StackedPanels | cursor-interactive stacked panels | layers, depth | raw |
| scroll-gallery | ScrollGallery | scroll-driven gallery | gallery | raw |
| gallery | Gallery | gallery | gallery | raw |
| projec-t-workflow-tree | ProjectWorkflowTree | workflow tree | process, pipeline | raw |

Driving web components in video:
- Hover/drag → `Clocked pointer={[[t,x,y],...]}` (0..1 of the clip frame).
- Scroll-driven → set the scroll position or progress prop from `useCurrentFrame()`.
- Clicks/submits → `onStep={(t) => …}` once at the right virtual time.
- Demo/idle modes → `warm` pre-roll to put the key moment on cue; check a frame
  strip of the clip.
