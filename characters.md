# Characters — Big Blood

## Owner decision (27 Dec 2026)

Playable avatars are **original upright, bipedal anthropomorphic Chihuahua dogs**. They are not four-legged dogs or ordinary human characters. Design them as small expressive cartoon travelers, with recognizable Chihuahua ears, compact proportions, expressive faces and tails. Their standing height is approximately half that of an adult human; this is a gameplay constraint in human-scale vehicles and props, not a cosmetic-only design choice. Their bodies permit human-like hand gestures, dancing, holding objects and future outfit customization. Do not copy any existing game character or licensed/cartoon mascot.

## Art guideline

Use original expressive cartoon 3D designs and painterly-compatible materials, with compact readable silhouettes, soft broad color areas, rounded forms and expressive proportions. Do not prescribe a low-poly visual treatment. Optimize mesh and rig complexity for browser use without forcing visible faceting. Avoid hyper-realistic fur, expensive hair shaders or ornate detail. Make their scale and proportions feel natural in our painterly landscape. Exact designs, palette, facial expression treatment and outfits remain to be chosen from original concepts.

## Current demo and next avatar work

Sunvale main already has first-person paws, with round puffy cream toes, smooth arms and no claws. They are hidden during empty-handed ordinary walking, show one paw when holding an item and both when sprinting or crouching, respect reduced motion and stay clear of mobile buttons. The pose and shapes live in `walk/paw.blood`, drawn with `site/paw.vert` and `site/paw.frag`. V2's item cards were concept art only, not a character implementation target. Preserve the approved paw treatment when changing visuals.

A full-body multiplayer avatar and idle/walk/run/turn and action animations remain planned, not shipped. Begin with one original design; later actions (emotes, props, dances, apparel and additional breeds) may be added after shared presence works. Do not add a customization system or outfit catalog without an assigned task.

## Camera — owner decision

First-person perspective is approved for walking, contextual item use and vehicle interaction. Other players see the original full-body avatars; main already uses contextual first-person paws and interaction feedback. Keep controls comfortable on desktop and touch. Do not maintain a second third-person camera system by default. See [gameplay.md](gameplay.md) for the shared vehicle control design.

Lead: Models / character-art agent for original mesh and anatomy; Graphics/Engine integrates rendering/animation; Interface handles controls; Testing validates performance. Director coordinates assignments and approval. See [VISION.md](VISION.md), [graphics.md](graphics.md) for environment art direction and [AGENTS.md](AGENTS.md) for scope.
