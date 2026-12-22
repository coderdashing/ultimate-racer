// Dynamic Customization Pipeline & Fine-Print Copyright/Meme Ambiguity Engine
// Prepared for future progressive API integrations (e.g., Banana API) generating
// garage customizations and environmental variations while scrolling.

const COPYRIGHT_AND_MEME_PATTERNS = [
  // Racing, gaming, sci-fi & auto IP
  /\bmario\b/i, /\bluigi\b/i, /\bbowser\b/i, /\bnintendo\b/i, /\brainbow\s*road\b/i,
  /\bcoconut\s*mall\b/i, /\bblue\s*shell\b/i, /\bbanana\s*peel\b/i,
  /\bsonic\b/i, /\bsanic\b/i, /\bsega\b/i, /\bf-?zero\b/i, /\bwipeout\b/i, /\btron\b/i,
  /\bstar\s*wars\b/i, /\bpodracer\b/i, /\bbatmobile\b/i, /\bdelorean\b/i,
  /\bcyberpunk\s*2077\b/i, /\bakira\b/i, /\bpokemon\b/i, /\bpikachu\b/i,
  /\bferrari\b/i, /\blamborghini\b/i, /\bporsche\b/i, /\btesla\b/i,
  /\bdisney\b/i, /\bmarvel\b/i, /\bspider-?man\b/i, /\biron\s*man\b/i,
  // Meme & derivative internet-culture motifs with ambiguous IP origins
  /\bnyan\b/i, /\bdoge\b/i, /\bpepe\b/i, /\bshrek\b/i, /\binitial\s*d\b/i,
  /\bdeja\s*vu\b/i, /\beurobeat\b/i, /\bstonks\b/i, /\bmeme\b/i, /\bparody\b/i,
];

const ENVIRONMENT_DISCLAIMERS = {
  sunset:
    'Fine print: Stylized retro-neon visuals, off-road riders, or AI/API-generated variations may superficially resemble copyrighted games, synthwave media, or internet memes. Because fair-use and derivative-meme boundaries are legally ambiguous, all visuals here are non-commercial, unendorsed, and unaffiliated with any rights holder.',
  toxic:
    'Fine print: Industrial hazard aesthetics and procedurally or API-generated garage/environment variations may echo copyrighted sci-fi themes or related memes. Copyright boundaries around stylized homages and meme imagery are ambiguous; no third-party affiliation or endorsement is implied.',
  solar:
    'Fine print: Mirage-horizon obelisks and dynamically generated visual variants may resemble copyrighted desert-racer tropes or derivative memes. Ownership and fair-use lines for generative/meme-adjacent visuals can be ambiguous; displayed for personal testing only with no rights-holder affiliation.',
  arctic:
    'Fine print: Crystalline tracks, overhead cruisers, and future API-generated customizations may resemble copyrighted ice-course designs or related memes. Because copyright ambiguity exists around similar aesthetics and memes, all assets are unofficial and unaffiliated with any IP owner.',
  orbital:
    'Fine print: Space-highway rings, drones, and generative environment/kart variants may resemble copyrighted cosmic kart tracks or viral racing memes. Copyright and parody boundaries for lookalike visuals are legally ambiguous; all elements are experimental, non-commercial, and unendorsed.',
};

export class CustomizationPipeline {
  constructor() {
    this.apiProvider = null; // Future hook (e.g., Banana API): async ({ distance, biome, config }) => patch
    this.pendingRequest = false;
    this.lastTriggerDistance = 0;
    this.activeCopyrightWarning = null;
    this.aiSlots = [
      { id: 'ai-chassis-1', category: 'CHASSIS', title: 'AI Chassis Slot 01', status: 'AWAITING API', generated: null, note: 'Procedural aero silhouette generated on scroll.' },
      { id: 'ai-chassis-2', category: 'CHASSIS', title: 'AI Chassis Slot 02', status: 'AWAITING API', generated: null, note: 'Experimental wing/body kit variant.' },
      { id: 'ai-livery-1', category: 'LIVERY', title: 'AI Livery Slot 01', status: 'AWAITING API', generated: null, note: 'Dynamic neon paint & decal shader.' },
      { id: 'ai-livery-2', category: 'LIVERY', title: 'AI Livery Slot 02', status: 'AWAITING API', generated: null, note: 'Limited-edition meme/parody-checked wrap.' },
      { id: 'ai-env-1', category: 'ENVIRONMENT', title: 'AI Biome Slot 01', status: 'AWAITING API', generated: null, note: 'Generated skybox, sun & horizon palette.' },
      { id: 'ai-env-2', category: 'ENVIRONMENT', title: 'AI Biome Slot 02', status: 'AWAITING API', generated: null, note: 'Generated roadside props & landmark set.' },
      { id: 'ai-trail-1', category: 'TRAIL FX', title: 'AI Trail Slot 01', status: 'AWAITING API', generated: null, note: 'Reactive boost flame & spark signature.' },
      { id: 'ai-trail-2', category: 'TRAIL FX', title: 'AI Trail Slot 02', status: 'AWAITING API', generated: null, note: 'Collector underglow pulse sequence.' },
    ];
  }

  getAiSlots() {
    return this.aiSlots;
  }

  populateAiSlot(slotId, payload) {
    const slot = this.aiSlots.find((s) => s.id === slotId);
    if (!slot || !payload) return null;
    const warning = this.checkCopyrightResemblance(payload);
    slot.generated = {
      ...payload,
      copyrightWarning: warning,
    };
    slot.status = warning ? 'IP REVIEW' : 'READY';
    if (warning) this.activeCopyrightWarning = warning;
    return slot;
  }

  /**
   * Future API hook (e.g., Banana API): register an async generator that produces
   * progressive garage customizations and environmental variations while scrolling.
   */
  registerProvider(asyncFn) {
    this.apiProvider = asyncFn;
  }

  /**
   * Inspect generated metadata (prompts, labels, themes, tags, descriptions)
   * for signs of resembling copyrighted/trademarked elements or derivative memes.
   */
  checkCopyrightResemblance(payload) {
    if (!payload) return null;
    const textBlob = [
      payload.name,
      payload.label,
      payload.prompt,
      payload.theme,
      payload.description,
      payload.sourceTag,
      payload.memeRef,
    ]
      .filter(Boolean)
      .join(' ');

    for (const pattern of COPYRIGHT_AND_MEME_PATTERNS) {
      if (pattern.test(textBlob)) {
        return 'Fine print warning: This generated customization or environment may resemble copyrighted/trademarked elements or related internet memes. Copyright, parody, and fair-use boundaries for generative lookalikes are legally ambiguous; output is strictly for personal testing and is not affiliated with or endorsed by any rights holder.';
      }
    }
    return null;
  }

  /**
   * Apply a dynamically generated customization or environment variation payload.
   */
  applyDynamicCustomization(state, payload) {
    if (!payload || typeof payload !== 'object') return;
    const warning = this.checkCopyrightResemblance(payload);
    this.activeCopyrightWarning = warning;

    const patch = {};
    if (payload.chassis) patch.chassis = payload.chassis;
    if (payload.color) patch.color = payload.color;
    if (payload.trail) patch.trail = payload.trail;
    if (payload.biomeMode) patch.biomeMode = payload.biomeMode;

    if (Object.keys(patch).length > 0) {
      state.saveConfig(patch);
    }
  }

  /**
   * Called each frame while scrolling; triggers registered API provider (e.g., Banana API)
   * at distance intervals to generate new garage customizations & environmental variations.
   */
  tickScroll(state) {
    if (!this.apiProvider || this.pendingRequest || state.mode !== 'playing') return;
    if (state.distance - this.lastTriggerDistance >= 350) {
      this.lastTriggerDistance = state.distance;
      this.pendingRequest = true;
      Promise.resolve(
        this.apiProvider({
          distance: state.distance,
          biome: state.getActiveBiome().id,
          config: { ...state.config },
        })
      )
        .then((payload) => {
          if (payload) this.applyDynamicCustomization(state, payload);
        })
        .catch(() => {
          // Keep racing smoothly if external API is unavailable
        })
        .finally(() => {
          this.pendingRequest = false;
        });
    }
  }

  /**
   * Returns the active corner fine-print disclaimer text & severity ('warn' | 'info').
   */
  getActiveDisclaimer(state) {
    if (this.activeCopyrightWarning) {
      return { text: this.activeCopyrightWarning, severity: 'warn' };
    }

    const biome = state.getActiveBiome();

    // Flag high-resemblance procedural combos (e.g., rainbow trail on cosmic space-highway)
    if (state.config.trail === 'rainbow' && biome.id === 'orbital') {
      return {
        text: 'Fine print warning: Prism Rainbow + Orbital Void may evoke copyrighted cosmic-rainbow kart tracks or related memes. Copyright/parody boundaries for visually similar motifs are legally ambiguous; this procedural combo is unofficial, non-commercial, and unaffiliated with any rights holder.',
        severity: 'warn',
      };
    }

    return {
      text: ENVIRONMENT_DISCLAIMERS[biome.id] || ENVIRONMENT_DISCLAIMERS.sunset,
      severity: 'info',
    };
  }
}
