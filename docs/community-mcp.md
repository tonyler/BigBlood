# Open community MCP — asset and world creation roadmap

Owner decision, 27 December 2026: BigBlood should eventually expose an **open, documented MCP interface so anyone in the community can use their own coding/creative agent to create new assets and bring them into the game**, while keeping the world's visual identity and performance intact.

This is a retained product goal, **not an implementation assignment for the current Sunvale demo**. The first release is already live; establish asset conventions and scene streaming before expanding contributor access. Do not publish private conversations or references.

## What contributors should be able to do

- Discover the project's art direction, asset formats, example original assets, naming rules, current catalog, scale and attachment conventions, and performance budgets through public documentation and MCP read tools.
- Create original props, vegetation, models, textures, decorations, furniture, vehicles/vehicle skins (visuals only at first), buildings and decorative pieces. Community creations can be playful, strange or meme-inspired while remaining consistent with the main Sunvale cartoon 3D world, subject to rights and moderation.
- Submit a valid asset with preview, authorship/license, model/texture data, appropriate LOD/collision metadata and intended use. Receive specific validation feedback and revise through the same interface.
- Place assets into a private preview scene or an authorized personal plot; inspect from the actual first-person camera and relevant mobile quality tier. Publish accepted assets into a community catalog and, with the appropriate placement permissions, into the game. Public/shared world placement needs review and an authorized release mechanism; a contributor must not have to become a core engine developer.
- Eventually use the same scene-authoring protocol for building rooms, villages, attractions and optional mini-game venues with approved asset/prefab types. Behavior and economic permissions are separate from asset authoring.

The desired end state is open participation, not unrestricted writes to the production server. Any person should be able to create and submit, and accepted contributions should be usable without bypassing the game's rules.

## Suggested interface boundary (design proposal)

A discoverable MCP server with public read/discovery resources and versioned, authenticated write tools. Keep schemas and sample clients open and document how to run local previews. The precise transport and hosting remain unchosen.

| Tool concept | Scope |
|---|---|
| `get_art_guide`, `list_asset_types`, `get_budget`, `search_catalog` | Read-only design, conventions and supported capabilities; no private data. |
| `validate_asset`, `preview_asset`, `submit_asset` | Validate sandboxed file format, bounds, texture/triangle limits, licensing metadata and preview; stage submission with no automatic global publication. |
| `inspect_scene`, `place_asset`, `transform_asset`, `remove_asset`, `undo` | Work only in a local scratch/preview scene or an authorized plot; validate IDs, transforms, occupancy and geometry budgets. |
| `request_publish`, `get_submission_status` | Explicit submission/review pipeline, versions, moderation, provenance, accepted publication and rollback; approved assets become reusable catalog entries. |

Illustrative names, not an already existing API. Reuse the same object and placement rules as the in-game Build Mode, rather than inventing a second world model. Blood owns authoritative world/layout and game rules. Asset/preview tools may use approved graphics tooling (Blender, Three.js, native asset authoring scripts); no active JS gameplay injection.

## Protect the game world and users

- Require original or appropriately licensed contributions and attribution; validate claims and moderate misleading, hateful, unsafe or unsuitable content. The public source repository is not by itself a license for every asset or for copying another game's IP.
- Approved file formats only, no executable code, embedded scripts, unreviewed dependencies, uncontrolled external URLs or arbitrary server paths. Parse uploads in sandboxed validation; reject malformed/oversized data and expensive shaders/materials. Constrain poly/texture/animation budgets by target quality and use measured browser tests. Prevent unbounded scene density and collision/interaction abuse.
- Distinguish appearance from mechanics: an asset cannot grant itself game privileges, item effects, network authority, currency, PvP rules or access to another person's plot. Maintain versioned data, consent, rate limits, permissions, quotas, rollback and moderation. Do not expose production credentials, private locations or server administration.
- Maintain main Sunvale's single cartoon 3D art identity from [graphics.md](../graphics.md); V2 concept art is not a target for community submissions. Enforce that identity across community contributions; supply concrete reference assets, validation and preview guidance rather than simply asking models to guess what "fits". Keep mobile budgets visible and measure actual rendering.
- Keep contribution access separate from any future on-chain economy, plot ownership or venue licensing system. Potential later Chihuahua-chain integration is a long-term discussion, not part of this MCP or the current demo.

## Staging and responsibilities

1. **Foundation:** stabilize existing renderer, world streaming, asset formats, original art catalog and budget/validation. Establish reusable scene IDs and transform/collision conventions.
2. **Internal authoring prototype:** World/Graphics agents use a local MCP to inspect, preview and place a small set of approved original assets; Testing checks resulting scenes at target quality tiers.
3. **Open contributor interface:** publish schema/examples and allow community submissions and local/private previews, secure sandbox pipeline, staged review, catalog acceptance and rollback. Demonstrate a contributor independently creates a new compatible asset with their own agent and brings it into an authorized playable scene.
4. **Broader creator tools:** permissioned personal plots and collaborative venue/landscape editing, then separate reviewed opportunities for larger community content; no unrestricted production global editing.

Director owns sequencing/review. Graphics and World/Art own asset standards and previews; Tools/Backend owns MCP, authenticated submission and storage; Gameplay owns placement/interaction rules in Blood; Testing/Security validates format, boundaries, moderation, performance and reproducibility. No role is automatically spawned or assigned by this proposal.

See [product vision](../VISION.md), [gameplay roadmap](../gameplay.md), [world](../world.md), [milestones](milestones.md) and [browser architecture](browser-architecture.md).
