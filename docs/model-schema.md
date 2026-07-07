# Factorio GUI Model

The editor uses one structured model as the source for browser preview, style
inspection, and Lua export. Browser CSS and inspector text are projections of
this model; they must not become the source of truth for Factorio layout.

## Current Schema

Schema id: `factorio-gui-layout.v0`

The in-app Model Schema page includes an interactive Atom Implementation
Tracker generated from `src/factorioAtomRegistry.js`. Atom records are
class-backed definitions from `src/factorioAtomModel.js`, not freeform display
objects. Add new editor primitives there as they become available.

Each atom field should include:

```text
name: stable field name
type: expected value type, such as integer, size2i, vector2i, rectangle2i, boolean, style-name
state: captured, official, inferred, editorOwned, implemented, hardcoded, missing, notImplemented, planned, or notApplicable
example: representative capture value, if known
source: capture id, fixture id, or documentation source
note: what we know and what we do not know yet
nullable: whether unknown/null is allowed while the atom is incomplete
```

Captured Ctrl+F6 screenshots should be transcribed into atom `captures`, with
typed rows and child rows. The tracker is allowed to show example values, but
values are evidence, not necessarily general constants. A field only becomes a
trusted model rule after enough captures, official docs, or an explicit
hardcoded-fixture decision.

Atom completion is the average of five explicit progress dimensions:

```text
evidence: in-game/API evidence captured and transcribed
model: represented in the structured editor model
renderer: browser preview implemented
luaExport: Factorio Lua structure/style export implemented
behavior: runtime interaction behavior modeled
```

The progress bar is segmented by those dimensions. The headline percentage is
only the average; it should never be read as "captured fields" or "1:1
Factorio parity" by itself.

Atom progress should come from named progress checks whenever an atom has enough
known scope to write them. Each check is `done`, `partial`, `todo`, or
`blocked`; the dimension percentage is derived from those check states. Older
or rougher atoms may still use manual percentages until their own completion
checks are written.

Atom identity should name the reusable GUI component or reported class family,
not a style-specific role. Use names such as `Window`, `Horizontal Flow`,
`Vertical Flow`, `Label`, and `Filler`. Captured styles such as
`frame_header_flow`, `frame_title`, `draggable_space_header`,
`inside_deep_frame`, and `inset_frame_container_horizontal_flow` belong in the
atom `style`, `captures`, fields, and tracking notes. If two captures are the
same component class with different styles, keep them under one atom unless the
editor later proves they need separate component behavior.

The current seed model contains one top-level window:

```text
root agui::Window frame
|- agui::HorizontalFlow frame_header_flow
|  |- agui::Label frame_title
|  `- agui::Filler draggable_space_header
`- agui::HorizontalFlow inset_frame_container_horizontal_flow
```

Horizontal Flow is the reusable horizontal layout atom behind the titlebar and
horizontal body rows. It maps to the official Factorio `flow` primitive with
`direction: "horizontal"`; Vertical Flow remains a separate atom. Frame is the
visible container atom used for body split children. Role-specific styles such
as `frame_header_flow`, `inset_frame_container_horizontal_flow`,
`inside_deep_frame`, and the captured 72 x 36 header action group are variant
data on their real atoms, not separate atom identities.
Label maps to the official Factorio `label` primitive. The generated Window
titlebar uses `style: frame_title`; authored builder Labels use the base
`style: label` variant and own editable caption text.
Filler maps to the official Factorio `empty-widget` primitive. The generated
Window titlebar uses one Filler instance with `style: draggable_space_header`
and `role: header-filler`; generic spacer roles such as `pusher` or `spacer`
remain future authored layout variants, not separate atom identities.
Action Button maps to the official Factorio `button` primitive for the current
export slice. Authored Action Button specs use `style: frame_action_button` by
default, may use the `close_button` variant, and keep stable `icon`, `action`,
`enabled`, and `active` metadata. The browser uses local icon stand-ins; Wube
sprites and graphical sets are not vendored.

Current Horizontal Flow model nodes keep:

```text
primitive: flow
direction: horizontal
className: agui::HorizontalFlow
style: captured Factorio style name when known
role: local slot role, such as window-titlebar or window-body
styleReference: spacing, inherited spacing, padding, stretch/search flags
children: ordered child nodes or captured future child slots
```

The editor exports supported horizontal flows immediately as Factorio `flow`
Lua with stable `name`, `style`, `direction`, and explicit spacing/stretch
assignments where the API supports them. Captured values such as
`size_before_stretching`, `maximum_horizontal_squash_size`, clip rectangles,
and one-window fixture dimensions remain inspector/evidence data until a
layout-solver or additional in-game captures justify formulas.

The no-code builder persists only constrained layout specs under the current
Window, not hydrated renderer nodes:

```text
windowBodyDirection:
  selected body flow direction used by the next create/recreate Window action;
  one of horizontal or vertical

currentWindow.bodyDirection:
  generated Window body flow direction for this Window; one of horizontal or
  vertical

currentWindow.layoutChildren:
  id: gui_frame_N
  atom: frame
  styleVariant: inside-deep-frame
  children: ordered nested Horizontal Flow specs

nested Horizontal Flow specs:
  id: gui_horizontal_flow_N
  atom: horizontal-flow
  styleVariant: generic-horizontal-flow
  children: ordered nested Frame specs

Action Button specs:
  id: gui_action_button_N
  atom: action-button
  styleVariant: frame-action-button or close-button
  icon: search, back, forward, or close
  action: stable lower-kebab action id
  enabled: boolean initial enabled state
  active: boolean active/toggled metadata
  children: always empty

layout spec size:
  optional per-node authored LuaStyle size override
  size.minimalWidth: exported `minimal_width` for editor-created Frames and
  Horizontal Flows, clamped to 48..800
  size.minimalHeight: exported `minimal_height` for editor-created Frames and
  Horizontal Flows, clamped to 48..600

currentWindow.nextLayoutNodeNumber:
  next positive integer used to allocate stable editor-created layout ids

currentWindow.luaVariableNames:
  optional map from exported node id to user-authored Lua local variable name;
  omitted entries use the generated default based on the stable node id
```

The editor also persists authored layout settings at the editor-state level.
These settings are project/editor assumptions, not captured Factorio defaults,
until official docs or in-game captures prove otherwise:

```text
layoutSettings.horizontalFlowSpacing:
  exported `horizontal_spacing` for editor-created Horizontal Flows

layoutSettings.horizontalFlowMinimumWidth:
  exported `minimal_width` for top-level editor-created Frames

layoutSettings.nestedHorizontalFlowMinimumWidth:
  exported `minimal_width` for nested editor-created Frames

layoutSettings.horizontalFlowMinimumHeight:
  exported `minimal_height` for editor-created Frames and Horizontal Flows

layoutSettings.horizontalFlowPadding:
  exported top/right/bottom/left padding for editor-created Horizontal Flows
```

The Settings panel lets those values be edited and reset to authored defaults.
Renderer CSS reads the hydrated model style facts through custom properties; it
does not store separate layout truth. Lua export writes the same supported
`LuaStyle` assignments so the current constrained layout builder slice remains
structurally compatible with the generated Lua skeleton.
Lua variable names are export-facing aliases only: they change generated local
identifiers in `gui.lua`, while stable node ids, DOM anchors, Inspector targets,
and Factorio element `name` fields stay unchanged.
Copy/cut/paste is a session-local editor operation over the same constrained
`layoutChildren` specs and does not add a persisted clipboard schema. Pasted
subtrees receive fresh stable ids; copied Lua variable-name overrides are not
duplicated, so pasted nodes fall back to generated default local names until the
user edits them. Cutting removes the original specs and their overrides after
placing the normalized subtree snapshot in the in-app clipboard.
Undo/redo is also session-local editor history and does not add persisted
schema. The stored `localStorage` value remains only the current editor state.
History snapshots cover authored model/export state plus restorable Inspector
selection metadata, while transient hover, drag preview, visibility toggles,
sidebar width, and Inspector navigation remain outside the schema.

The durable round-trip format for tool-authored layouts is
`labtorio-gui-design.v0`, downloaded as `*.labtorio-gui.json`. The file stores
source metadata plus the normalized authored design fields: title, Window size,
Window body direction, current Window layout specs, Lua variable-name aliases,
layout settings, and `labtorio-gui-hooks.v0` behavior hook metadata. Import
validates the schema, normalizes the payload through the same constrained model
rules, clears transient editor state, and then hydrates browser preview,
Inspector data, Lua output, and preview-mod export from the restored model. The
same import path can read a zip package when it contains
`labtorio-gui-package.json` pointing at `design.labtorio-gui.json`. Design-only
zips from older exports can still be imported with a warning, but
manifest-backed packages are the supported reversible boundary. The package
manifest records file ownership, generated-file source metadata, style-catalog
metadata, and a copy of normalized hook/action metadata. Hook actions store a
stable snake_case `id`, a target `elementId`, a supported Factorio GUI `event`,
an owner, and optional operator-facing text. Manifest events are derived route
metadata. Unsupported hook schemas are rejected, and manifest hook references
must point at GUI element ids that exist in the restored design. The manifest
design schema must match the embedded design-file schema. Missing manifest
entries, altered ownership declarations, and generated Lua that no longer
matches the model projection are reported as package warnings; import still
restores the canonical design payload and ignores generated Lua. This format is
intentionally not a decompiler for arbitrary Factorio Lua. Existing mods that
want round-trip editing should store or provide this tool-authored design
payload instead of expecting the editor to recover intent from imperative Lua
code.

Legacy cached windows normalize to an empty `layoutChildren` array with
`nextLayoutNodeNumber: 1`. Existing Frame and Horizontal Flow specs keep their
atom identity if their parent capability accepts them. Unknown atoms are
pruned, not rewritten as a different implemented atom. `gui_window_body` is
still generated as the non-deletable Window body flow in the hydrated model and
Lua export; it is not stored in `layoutChildren` because the Window shell owns
that Factorio element. The Builder tree shows that fixed body flow root so the
component list matches the Inspector and generated Lua structure.
Editor-created root Frame specs hydrate to `primitive: frame`,
`style: inside_deep_frame`, and stretch flags that make sibling Frames
fill/split available space. Editor-created `generic-horizontal-flow` specs
hydrate to `primitive: flow`, `direction: horizontal`, `style:
horizontal_flow`, the current `layoutSettings` spacing and padding values, and
ordered implemented children. Editor-created Label specs hydrate to
`primitive: label`, `style: label`, and editable `caption`. Editor-created
Filler specs hydrate to
`primitive: empty-widget`, `style: draggable_space`, `role: spacer`, stretch
flags, and `ignored_by_interaction = true`.
Editor-created Action Button specs hydrate to `primitive: button`, `style:
frame_action_button` or `close_button`, `className: agui::ActionButton`, a
captured `36 x 36` reference size, `24 x 24` icon content size, and model-owned
`icon`, `action`, `enabled`, and `active` fields. Lua export writes an empty
caption, the selected style, stable `tags` with `labtorio_atom`,
`labtorio_action`, `labtorio_icon`, and `labtorio_active`, and an explicit
`.enabled = false` assignment when needed. Runtime click behavior remains a
behavior-hook concern rather than generated imperative code.

Legal parents are declared by builder atom capability metadata. The Window body
accepts implemented authored atoms. Frame and Horizontal Flow accept Frame,
Horizontal Flow, Label, Filler, and Action Button children. Label, Filler, and
Action Button are leaves and accept no children.
The old Frame -> Horizontal Flow -> Frame alternation was a temporary
implementation slice, not a Factorio rule. The generated Window title label
uses the Factorio `label` primitive with `style: frame_title` and
`ignored_by_interaction = true` so the titlebar remains draggable. The Window
root, titlebar, title label, generated header Filler, a moved node itself, and
descendants of the moved node are not legal drop parents. Headless Tree supplies
component-tree drag/drop targets and accessibility state, but it does not change
the persisted schema; accepted drops still commit only ordered mutations to
`layoutChildren`.

Resize mode is a generic editor operation over explicit resize capabilities. It
does not add arbitrary CSS sizing to the schema. `gui_window` resizes through
`currentWindow.size` and exports root `.style.width` / `.style.height`.
Editor-created Frames and Horizontal Flows resize through their optional
`size.minimalWidth` / `size.minimalHeight` fields. Generated shell children such
as the title label and header filler are not resize targets; the generated
Filler preserves captured height, margins, stretch flags, and drag behavior from
its atom contract rather than accepting authored resize fields.

Window references are named records, not one anonymous hardcoded box. The
editor-created default is authored for the web preview at `680 x 480`, so a new
Window fits the canvas instead of copying one arbitrary in-game GUI instance.
New Window controls let the user adjust authored width and height from that
sensible default and choose the generated body flow direction before creating
or recreating the Window.
The model also carries in-game capture fixtures: the Blueprint Library capture
has outer size `1476 x 870`, content size `1440 x 840`, and clip size
`{{0, -4}, {1476, 874}}`; Factoriopedia and filter-selection references cover
full-height roots and horizontal/vertical body flow variants. The current
captures record their UI scale as Manual (pixels) `150%`; that context is
evidence, not a scale formula. The model derives titlebar and body geometry
from the selected reference plus the captured frame edge and padding values.
This is not yet a general layout solver for every top-level window width,
height, UI scale, or side-frame variant.

The capture fixtures are internal reconstruction evidence. The editor should
not expose vanilla GUI presets such as Blueprint Library or Factoriopedia in the
New Window flow for the current build-from-scratch product direction.

The frame edge in that derivation is a 6 px graphical band. It represents the
decorative Factorio chrome that surrounds framed or slotted content; it is
preserved by the browser renderer, but it is not a serialized child node or a
Lua style assignment.

The same Blueprint Library capture also shows optional header controls and body
children that are tracked but not yet implemented as editable/exportable child
atoms:

```text
root agui::Window inset_frame_container_frame
|- agui::HorizontalFlow frame_header_flow
|  |- agui::Label frame_title
|  |- agui::Filler draggable_space_header
|  |- SearchBar frame_action_button
|  |- agui::HorizontalFlow browse-arrow group
|  `- CloseButton close_button
`- agui::HorizontalFlow inset_frame_container_horizontal_flow
   |- agui::Frame
   |- FrameWithSubheader
   `- agui::VerticalFlow
```

The generic editor Window intentionally keeps optional header actions and body
children out of the rendered/exported baseline until those children have
explicit model and export rules. Window still owns the stable captured slots
for those children so later child atoms can be inserted without changing the
Window shell contract. The no-code interface now exposes `Frame`, `Horizontal
Flow`, `Label`, and `Filler` atoms because each has constrained model,
renderer, and export rules. Other body child atoms should be exposed only after
their own model and export rules exist.

For the Blueprint Library reference, the header slot math is captured:

```text
title label: [0, -4], 191 x 46
filler: [209, 0], 1045 x 36
SearchBar: [1272, 0], 36 x 36
browse-arrow group: inferred [1320, 0], 72 x 36
CloseButton: [1404, 0], 36 x 36
```

The filler position follows `191 title width + 12 header spacing + 6 left
margin`. The SearchBar and CloseButton positions then follow the filler width,
filler right margin, header spacing, and the browse-arrow group width.

The Tips and tricks reference provides a second header filler sample without
optional right-side header controls:

```text
title label: [0, -4], inferred 170 x 46 from filler offset
filler: [188, 0], 2206 x 36
```

That sample reports the same `agui::Filler` style chain and constraints as the
Blueprint Library capture: `draggable_space_header -> draggable_space ->
empty_widget`, `size_before_stretching {0, 36}`, `maximum_vertical_squash_size
0`, `height 36`, `natural_height 36`, `left_margin 6`, `right_margin 6`,
horizontal and vertical stretch enabled, `graphical_set redefined`, and
`ignored_by_search true`. Its wider final width is evidence of header filler
stretching, not a separate authored size.

Public Factorio mod sources also use `empty-widget` as a generic stretch
pusher/spacer, commonly with `draggable_space` or `draggable_space_header`.
The model therefore treats `Filler` as the reusable atom and keeps
`header-filler`, `pusher`, and `spacer` as roles. Persisted no-code layout specs
now include authored Filler nodes when the builder inserts them. The generated
titlebar Filler keeps `role: header-filler` and `draggable_space_header`; the
authored builder default uses `role: spacer`, `draggable_space`, stretch flags,
and `ignored_by_interaction = true`.

Each node should keep stable fields:

```text
id: stable anchor used by DOM, inspector, tree, and export
primitive: Factorio GUI primitive such as frame, flow, label, empty-widget
className: captured graphical inspector class when known
style: Factorio style name or local style reference
derivedFrom: captured derived style name when known
direction: Factorio layout direction when applicable
caption: user-visible text when applicable
location: explicit screen location only after dragging
referenceSize: captured or computed size facts for inspection
styleReference: captured Factorio style facts used by renderer/export
children: ordered child nodes
role: local semantic role only when the primitive needs extra meaning
```

The model also exposes `constraints`, which are named rules that must remain
true for the structure. Current constraints keep the frame top-level, avoid
freeform absolute positioning inside Factorio layout, require a draggable
titlebar, stretch the header filler, and keep the body as a Window content flow
whose direction/style comes from the selected reference.

`relative` fields are captured layout coordinates. For children they are local
to the parent layout: the Blueprint Library title label's `[0, -4]` matches its
`top_margin=-4`, and the filler `[209, 0]` follows title width plus spacing and
left margin. Root `relative` can vary by GUI/root container and is not used as
the exported screen `location`.

## Inspector Projection

The `Ctrl+F6`-style inspector reads model rows generated from structured node
facts. A row can carry metadata in addition to display text:

```text
label: displayed key
value: displayed value
indent: visual indentation level
tone: optional value color category
targetId: model node to preview on hover and open on click
preview: optional smart preview such as geometry measurement
editable: optional mutation target for values the editor owns
```

Missing known fields should still render as `not implemented` instead of being
omitted. This keeps gaps visible while the model is incomplete. Child rows are
not missing when they reference an implemented atom: they should keep `targetId`
navigation and show the child atom identity, such as `flow.horizontal`, instead
of a missing-value placeholder.

Inspector navigation uses `targetId` references. Hovering a child reference
temporarily highlights the target node in the preview; clicking it locks the
inspector to that node and pushes the previous node onto the back stack.
Back/forward stacks are transient UI state, not serialized model data. Only
inspector row traversal may build that history. Direct canvas clicks and
component-tree clicks are direct selection actions and must not push entries.

Geometry rows such as `size`, `content_size`, `clip_size`, and
`size_before_stretching` use `preview` metadata to draw a measured overlay on
the browser preview. The overlay is inspector chrome only and must not appear in
the model or Lua export.

Rows such as `maximal_height` may be captured runtime/layout metrics rather than
author-owned style assignments. They should be displayed when captured, but not
exported until the model has a rule for when Factorio expects them to be set.

Editable rows must be opt-in. They should mutate only values the editor model
actually owns. Captured Factorio style facts remain read-only until the model
defines how changing them maps to valid Factorio Lua/style behavior. Current
editable caption fields are the generated title label and authored Label nodes.
Authored Label captions can also be edited from the component-tree edit action
or by double-clicking the Label in Select mode. Lua variable names are
intentionally edited in the component tree instead of this Ctrl+F6-style
projection. The root Window atom still does not own a visible caption field.

## Renderer And Export Boundary

The DOM renderer should render nodes by stable `id`/`data-anchor` and Factorio
primitive semantics. Renderer-only chrome, such as the painted frame edge or
measurement overlays, must not be added as model children.

Lua export should consume the model structure, style facts, and effective
`luaVariableName` values. Generated Lua local variables use the effective Lua
variable names, but every created Factorio element still uses the stable model
id as its `name`. Generated Lua is a structural skeleton until behavior hooks
and event wiring are explicitly modeled.
