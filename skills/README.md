# ⟁ SKILLS // TEXMEX-MD

Installed creative-production skills for this repository. A skill here is a
**documented operating procedure** (not a chatbot persona hack): it fixes how a
class of deliverable is researched, specified, generated and quality-gated.

| Skill | Version | Status | Runtime entry |
| --- | --- | --- | --- |
| [TEXMEXLITE NEXUS REALITY ENGINE](./texmexlite-nexus/SKILL.md) | 1.0.0 | ✅ installed | `plugins/nexus.js` → `.nexus` |

## Activation

The activation ritual is:

```
cd }TEXMEXLITE // INITIALIZE NEXUS
```

In chat, the equivalent triggers are `.nexus`, `.texmexlite` or `.kifuko`
(any configured prefix). The plugin reports engine status, the installed
deliverable order, and the current project index.

## What the engine does

Transforms imaginative human-centred worlds into four concrete artefacts:

1. **World bible** — era, humanity, technology, environment, materials, visual grammar, continuity rules.
2. **Character + architecture design** — readable silhouettes, plausible bio/mechanical interfaces, real scale.
3. **AI image-prompt packs** — master prompt, continuity anchors, negatives, camera direction, variations, production reference set.
4. **Blender production blueprint** — collections, units, asset breakdown, topology, PBR materials, lighting, render, handoff.

A fabrication (3D print) stage exists but is **never** entered unless a physical
object is requested, and nothing is ever marked *printable* without slicer evidence.

## Installed projects

| Project | Premise | Files |
| --- | --- | --- |
| **KIFUKO / THE PUMZI CYCLE** | The last humans become the lungs of a 60 km breathing machine, sealing its seams with their own tattooed skin. | [`projects/pumzi-cycle/`](../projects/pumzi-cycle/README.md) |

## Adding a skill

```
skills/<skill-id>/
  SKILL.md        # the operating procedure (source of truth)
  manifest.json   # id, version, activation, hard rules, deliverable order
```

Then expose it in a plugin (`plugins/<name>.js`) with a command object
(`{ name, aliases, category, desc, usage, execute }`) that reads the manifest —
never copy prose into the plugin, so the document stays the single source of truth.

**TEXMEXLITE · NEXUS REALITY ENGINE**
*IMAGINATION → CINEMATIC REALITY → PHYSICAL FORM*
