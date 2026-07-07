#!/usr/bin/env node

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";

import {
  ACTION_BUTTON_ATOM_ID,
  CLOSE_ACTION_BUTTON_STYLE_VARIANT,
  BODY_LAYOUT_ROOT_ID,
  BUILDER_PALETTE_ATOMS,
  FILLER_ATOM_ID,
  FRAME_ACTION_BUTTON_STYLE_VARIANT,
  FRAME_ATOM_ID,
  GENERIC_FILLER_STYLE_VARIANT,
  GENERIC_LABEL_STYLE_VARIANT,
  INSIDE_DEEP_FRAME_STYLE_VARIANT,
  GENERIC_HORIZONTAL_FLOW_STYLE_VARIANT,
  HORIZONTAL_FLOW_ATOM_ID,
  LABEL_ATOM_ID,
  builderAtomMetadata,
  builderAtomPaletteAnchor,
  canLayoutAtomHaveChildren,
  canDropLayoutNode,
  canParentAcceptAtom,
  createActionButtonSpec,
  createFillerSpec,
  createFrameSpec,
  createHorizontalFlowSpec,
  createLabelSpec,
  duplicateLayoutSubtree,
  insertLayoutNode,
  moveLayoutNode,
  normalizeLayoutState,
  pasteLayoutSubtree,
  removeLayoutNode,
  resolveLayoutPasteTarget,
  updateLayoutNodeCaption,
  updateLayoutNodeSize
} from "../src/factorioLayoutTree.js";
import {
  createWindowModel,
  getWindowInspectorRows,
  labelStyleVariant,
  labelStyleVariants,
  normalizeLayoutSettings,
  VERTICAL_FLOW_DIRECTION
} from "../src/factorioModel.js";
import { renderWindowLua } from "../src/factorioExport.js";
import {
  collectWindowLuaVariableNodeIds,
  luaDefaultVariableName,
  normalizeLuaVariableNames,
  validateLuaVariableNameEdit
} from "../src/factorioLuaNames.js";
import {
  FACTORIO_PREVIEW_MOD_DESIGN_FILENAME,
  FACTORIO_PREVIEW_MOD_FOLDER,
  FACTORIO_PREVIEW_MOD_MANIFEST_FILENAME,
  FACTORIO_PREVIEW_MOD_NAME,
  FACTORIO_PREVIEW_MOD_VERSION,
  FACTORIO_PREVIEW_MOD_ZIP_FILENAME,
  createFactorioModZipData,
  renderFactorioModFiles
} from "../src/factorioModExport.js";
import { FACTORIO_DESIGN_FILE_SCHEMA } from "../src/factorioDesignFile.js";
import {
  FACTORIO_PACKAGE_HOOKS_SCHEMA,
  FACTORIO_PACKAGE_MANIFEST_SCHEMA,
  FACTORIO_PACKAGE_OWNER_GENERATED
} from "../src/factorioPackageManifest.js";
import { factorioAtomRegistry } from "../src/factorioAtomRegistry.js";

function atomRegistryEntry(id) {
  const entry = factorioAtomRegistry.find((atom) => atom.id === id);
  assert.ok(entry, `Missing atom registry entry: ${id}`);
  return entry;
}

function registryText(atom) {
  return JSON.stringify({
    availability: atom.availability,
    summary: atom.summary,
    fields: atom.fields.map((field) => ({
      name: field.name,
      note: field.note
    })),
    tracking: atom.tracking
  });
}

function ids(nodes) {
  return nodes.map((node) => node.id);
}

function firstChild(nodes) {
  assert.equal(nodes.length, 1);
  return nodes[0];
}

function propertyValue(row, label) {
  const property = (row.properties ?? []).find((entry) => entry.label === label);
  assert.ok(property, `Missing inspector property: ${label}`);
  return property.value;
}

const empty = normalizeLayoutState({});
assert.deepEqual(empty.layoutChildren, []);
assert.equal(empty.nextLayoutNodeNumber, 1);

const normalized = normalizeLayoutState({
  nextLayoutNodeNumber: 10,
  layoutChildren: [
    {
      id: "gui_frame_1",
      atom: "frame",
      styleVariant: "legacy",
      children: [
        {
          id: "gui_frame_2",
          atom: "frame",
          children: []
        },
        {
          id: "gui_horizontal_flow_3",
          atom: "horizontal-flow",
          children: [
            {
              id: "gui_filler_4",
              atom: "filler",
              children: [
                {
                  id: "gui_frame_99",
                  atom: "frame",
                  children: []
                }
              ]
            }
          ]
        },
        {
          id: "gui_filler_5",
          atom: "filler",
          children: [
            {
              id: "gui_horizontal_flow_8",
              atom: "horizontal-flow",
              children: []
            }
          ]
        },
        {
          id: "ignored_label",
          atom: "label",
          children: []
        }
      ]
    },
    {
      id: "gui_horizontal_flow_6",
      atom: "horizontal-flow",
      children: [
        {
          id: "gui_frame_7",
          atom: "frame",
          children: []
        },
        {
          id: "gui_filler_8",
          atom: "filler",
          children: []
        }
      ]
    },
    {
      id: "ignored_root_label",
      atom: "label",
      children: []
    }
  ]
});
assert.deepEqual(ids(normalized.layoutChildren), [
  "gui_frame_1",
  "gui_horizontal_flow_6",
  "gui_label_11"
]);
assert.equal(normalized.layoutChildren[0].atom, FRAME_ATOM_ID);
assert.equal(normalized.layoutChildren[0].styleVariant, INSIDE_DEEP_FRAME_STYLE_VARIANT);
assert.deepEqual(ids(normalized.layoutChildren[0].children), [
  "gui_frame_2",
  "gui_horizontal_flow_3",
  "gui_filler_5",
  "gui_label_10"
]);
assert.equal(normalized.layoutChildren[0].children[0].atom, FRAME_ATOM_ID);
assert.equal(normalized.layoutChildren[0].children[1].atom, HORIZONTAL_FLOW_ATOM_ID);
assert.equal(normalized.layoutChildren[0].children[1].children[0].atom, FILLER_ATOM_ID);
assert.deepEqual(normalized.layoutChildren[0].children[1].children[0].children, []);
assert.equal(normalized.layoutChildren[0].children[2].atom, FILLER_ATOM_ID);
assert.deepEqual(normalized.layoutChildren[0].children[2].children, []);
assert.equal(normalized.layoutChildren[0].children[3].atom, LABEL_ATOM_ID);
assert.equal(normalized.layoutChildren[0].children[3].caption, "Label");
assert.equal(normalized.layoutChildren[1].atom, HORIZONTAL_FLOW_ATOM_ID);
assert.deepEqual(ids(normalized.layoutChildren[1].children), ["gui_frame_7", "gui_filler_8"]);
assert.equal(normalized.layoutChildren[2].atom, LABEL_ATOM_ID);
assert.equal(normalized.nextLayoutNodeNumber, 12);
assert.equal(canLayoutAtomHaveChildren(FRAME_ATOM_ID), true);
assert.equal(canLayoutAtomHaveChildren(HORIZONTAL_FLOW_ATOM_ID), true);
assert.equal(canLayoutAtomHaveChildren(LABEL_ATOM_ID), false);
assert.equal(canLayoutAtomHaveChildren(FILLER_ATOM_ID), false);
assert.equal(canLayoutAtomHaveChildren(ACTION_BUTTON_ATOM_ID), false);

const builderPaletteAtomsFromRegistry = factorioAtomRegistry
  .filter((atom) => atom.builder.palette)
  .map((atom) => atom.id)
  .sort();
assert.deepEqual(builderPaletteAtomsFromRegistry, [...BUILDER_PALETTE_ATOMS].sort());

const builderPaletteAnchors = BUILDER_PALETTE_ATOMS.map((atom) => {
  const metadata = builderAtomMetadata(atom);
  const registryEntry = atomRegistryEntry(atom);

  assert.equal(
    registryEntry.builder.status,
    "implemented",
    `${atom} registry builder status must be implemented`
  );
  assert.equal(registryEntry.builder.palette, true, `${atom} must be palette exposed`);
  assert.ok(metadata, `${atom} needs builder metadata`);
  assert.equal(metadata.atom, atom, `${atom} builder metadata atom id must match`);
  assert.equal(typeof metadata.paletteLabel, "string", `${atom} needs a palette label`);
  assert.notEqual(metadata.paletteLabel.trim(), "", `${atom} palette label cannot be empty`);
  assert.equal(typeof metadata.paletteCode, "string", `${atom} needs a palette code`);
  assert.notEqual(metadata.paletteCode.trim(), "", `${atom} palette code cannot be empty`);
  assert.equal(
    builderAtomPaletteAnchor(atom),
    metadata.paletteAnchor,
    `${atom} palette anchor helper must return metadata anchor`
  );
  assert.match(
    metadata.paletteAnchor,
    /^[a-z0-9_]+_palette_item$/,
    `${atom} palette anchor must be a stable data-anchor`
  );

  return metadata.paletteAnchor;
});
assert.equal(
  new Set(builderPaletteAnchors).size,
  builderPaletteAnchors.length,
  "Builder palette anchors must be unique"
);

for (const atom of factorioAtomRegistry) {
  if (/builder palette/i.test(registryText(atom))) {
    assert.equal(
      atom.builder.palette,
      true,
      `${atom.id} mentions builder palette but is not marked builder.palette`
    );
  }
}
const genericButtonAtom = atomRegistryEntry("button");
assert.equal(genericButtonAtom.builder.status, "planned");
assert.equal(genericButtonAtom.builder.palette, false);

assert.deepEqual(builderAtomMetadata(LABEL_ATOM_ID).createSpec(41), {
  id: "gui_label_41",
  atom: LABEL_ATOM_ID,
  styleVariant: GENERIC_LABEL_STYLE_VARIANT,
  caption: "Label",
  children: []
});
assert.deepEqual(builderAtomMetadata(FILLER_ATOM_ID).createSpec(42), {
  id: "gui_filler_42",
  atom: FILLER_ATOM_ID,
  styleVariant: GENERIC_FILLER_STYLE_VARIANT,
  children: []
});
assert.deepEqual(builderAtomMetadata(ACTION_BUTTON_ATOM_ID).createSpec(43), {
  id: "gui_action_button_43",
  atom: ACTION_BUTTON_ATOM_ID,
  styleVariant: FRAME_ACTION_BUTTON_STYLE_VARIANT,
  icon: "search",
  action: "search",
  enabled: true,
  active: false,
  children: []
});
assert.deepEqual(createActionButtonSpec(44, {
  styleVariant: CLOSE_ACTION_BUTTON_STYLE_VARIANT,
  action: "Close Window",
  enabled: false,
  active: true
}), {
  id: "gui_action_button_44",
  atom: ACTION_BUTTON_ATOM_ID,
  styleVariant: CLOSE_ACTION_BUTTON_STYLE_VARIANT,
  icon: "close",
  action: "close-window",
  enabled: false,
  active: true,
  children: []
});
assert.equal(canParentAcceptAtom(normalized.layoutChildren, BODY_LAYOUT_ROOT_ID, FRAME_ATOM_ID), true);
assert.equal(
  canParentAcceptAtom(normalized.layoutChildren, BODY_LAYOUT_ROOT_ID, HORIZONTAL_FLOW_ATOM_ID),
  true
);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, BODY_LAYOUT_ROOT_ID, FILLER_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, BODY_LAYOUT_ROOT_ID, LABEL_ATOM_ID), true);
assert.equal(
  canParentAcceptAtom(normalized.layoutChildren, BODY_LAYOUT_ROOT_ID, ACTION_BUTTON_ATOM_ID),
  true
);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_frame_1", FRAME_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_frame_1", HORIZONTAL_FLOW_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_frame_1", LABEL_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_frame_1", FILLER_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_frame_1", ACTION_BUTTON_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_horizontal_flow_6", FRAME_ATOM_ID), true);
assert.equal(
  canParentAcceptAtom(normalized.layoutChildren, "gui_horizontal_flow_6", HORIZONTAL_FLOW_ATOM_ID),
  true
);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_horizontal_flow_6", LABEL_ATOM_ID), true);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_horizontal_flow_6", FILLER_ATOM_ID), true);
assert.equal(
  canParentAcceptAtom(normalized.layoutChildren, "gui_horizontal_flow_6", ACTION_BUTTON_ATOM_ID),
  true
);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_filler_5", FRAME_ATOM_ID), false);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_filler_5", LABEL_ATOM_ID), false);
assert.equal(canParentAcceptAtom(normalized.layoutChildren, "gui_filler_5", ACTION_BUTTON_ATOM_ID), false);

const normalizedActionButton = normalizeLayoutState({
  layoutChildren: [
    {
      id: "gui_action_button_1",
      atom: ACTION_BUTTON_ATOM_ID,
      styleVariant: CLOSE_ACTION_BUTTON_STYLE_VARIANT,
      icon: "invalid-icon",
      action: "Close Window",
      enabled: false,
      active: true,
      children: [
        {
          id: "gui_label_2",
          atom: LABEL_ATOM_ID,
          children: []
        }
      ]
    }
  ]
});
assert.equal(normalizedActionButton.layoutChildren[0].id, "gui_action_button_1");
assert.equal(normalizedActionButton.layoutChildren[0].styleVariant, CLOSE_ACTION_BUTTON_STYLE_VARIANT);
assert.equal(normalizedActionButton.layoutChildren[0].icon, "close");
assert.equal(normalizedActionButton.layoutChildren[0].action, "close-window");
assert.equal(normalizedActionButton.layoutChildren[0].enabled, false);
assert.equal(normalizedActionButton.layoutChildren[0].active, true);
assert.deepEqual(normalizedActionButton.layoutChildren[0].children, []);
assert.equal(normalizedActionButton.nextLayoutNodeNumber, 2);

const normalizedSized = normalizeLayoutState({
  layoutChildren: [
    {
      id: "gui_frame_1",
      atom: "frame",
      size: {
        minimalWidth: 900,
        minimalHeight: 10,
        ignored: 200
      },
      children: []
    }
  ]
});
assert.deepEqual(normalizedSized.layoutChildren[0].size, {
  minimalWidth: 800,
  minimalHeight: 48
});

const frame1 = createFrameSpec(1);
const flow2 = createHorizontalFlowSpec(2);
const frame3 = createFrameSpec(3);
const filler4 = createFillerSpec(4);
const label5 = createLabelSpec(5);
let tree = [];

let insertion = insertLayoutNode(tree, BODY_LAYOUT_ROOT_ID, 0, frame1);
assert.equal(insertion.changed, true);
tree = insertion.layoutChildren;
assert.deepEqual(ids(tree), ["gui_frame_1"]);

insertion = insertLayoutNode(tree, "gui_frame_1", 0, flow2);
assert.equal(insertion.changed, true);
tree = insertion.layoutChildren;
assert.deepEqual(ids(firstChild(tree).children), ["gui_horizontal_flow_2"]);

insertion = insertLayoutNode(tree, "gui_horizontal_flow_2", 0, frame3);
assert.equal(insertion.changed, true);
tree = insertion.layoutChildren;
assert.deepEqual(ids(tree[0].children[0].children), ["gui_frame_3"]);

insertion = insertLayoutNode(tree, "gui_frame_1", 1, filler4);
assert.equal(insertion.changed, true);
tree = insertion.layoutChildren;
assert.deepEqual(ids(firstChild(tree).children), ["gui_horizontal_flow_2", "gui_filler_4"]);

insertion = insertLayoutNode(tree, "gui_frame_1", 2, label5);
assert.equal(insertion.changed, true);
tree = insertion.layoutChildren;
assert.deepEqual(ids(firstChild(tree).children), [
  "gui_horizontal_flow_2",
  "gui_filler_4",
  "gui_label_5"
]);
assert.equal(tree[0].children[2].caption, "Label");

const actionButton6 = createActionButtonSpec(6, {
  styleVariant: CLOSE_ACTION_BUTTON_STYLE_VARIANT,
  action: "Close Window",
  enabled: false,
  active: true
});
insertion = insertLayoutNode(tree, "gui_frame_1", 3, actionButton6);
assert.equal(insertion.changed, true);
tree = insertion.layoutChildren;
assert.deepEqual(ids(firstChild(tree).children), [
  "gui_horizontal_flow_2",
  "gui_filler_4",
  "gui_label_5",
  "gui_action_button_6"
]);
assert.equal(tree[0].children[3].styleVariant, CLOSE_ACTION_BUTTON_STYLE_VARIANT);
assert.equal(tree[0].children[3].icon, "close");
assert.equal(tree[0].children[3].action, "close-window");
assert.equal(tree[0].children[3].enabled, false);
assert.equal(tree[0].children[3].active, true);

const captionUpdate = updateLayoutNodeCaption(tree, "gui_label_5", "Power grid");
assert.equal(captionUpdate.changed, true);
tree = captionUpdate.layoutChildren;
assert.equal(tree[0].children[2].caption, "Power grid");

insertion = insertLayoutNode(tree, "gui_filler_4", 0, createFrameSpec(6));
assert.equal(insertion.changed, false);
assert.deepEqual(ids(firstChild(tree).children), [
  "gui_horizontal_flow_2",
  "gui_filler_4",
  "gui_label_5",
  "gui_action_button_6"
]);

let sizeUpdate = updateLayoutNodeSize(tree, "gui_frame_3", {
  minimalWidth: 1000,
  minimalHeight: 12
});
assert.equal(sizeUpdate.changed, true);
tree = sizeUpdate.layoutChildren;
assert.deepEqual(tree[0].children[0].children[0].size, {
  minimalWidth: 800,
  minimalHeight: 48
});

assert.equal(canDropLayoutNode(tree, "gui_frame_1", "gui_frame_1"), false);
assert.equal(canDropLayoutNode(tree, "gui_frame_1", "gui_horizontal_flow_2"), false);
assert.equal(canDropLayoutNode(tree, "gui_frame_3", BODY_LAYOUT_ROOT_ID), true);
assert.equal(canDropLayoutNode(tree, "gui_horizontal_flow_2", BODY_LAYOUT_ROOT_ID), true);
assert.equal(canDropLayoutNode(tree, null, BODY_LAYOUT_ROOT_ID, FILLER_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, BODY_LAYOUT_ROOT_ID, LABEL_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, BODY_LAYOUT_ROOT_ID, ACTION_BUTTON_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_frame_1", FILLER_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_frame_1", LABEL_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_frame_1", ACTION_BUTTON_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_horizontal_flow_2", FILLER_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_horizontal_flow_2", LABEL_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_horizontal_flow_2", ACTION_BUTTON_ATOM_ID), true);
assert.equal(canDropLayoutNode(tree, null, "gui_filler_4", FRAME_ATOM_ID), false);
assert.equal(canDropLayoutNode(tree, null, "gui_label_5", FRAME_ATOM_ID), false);
assert.equal(canDropLayoutNode(tree, null, "gui_action_button_6", FRAME_ATOM_ID), false);

let movement = moveLayoutNode(tree, "gui_frame_3", BODY_LAYOUT_ROOT_ID, 1);
assert.equal(movement.changed, true);
tree = movement.layoutChildren;
assert.deepEqual(ids(tree), ["gui_frame_1", "gui_frame_3"]);
assert.deepEqual(tree[1].size, { minimalWidth: 800, minimalHeight: 48 });
assert.deepEqual(ids(tree[0].children), [
  "gui_horizontal_flow_2",
  "gui_filler_4",
  "gui_label_5",
  "gui_action_button_6"
]);

let noOpMovement = moveLayoutNode(tree, "gui_frame_3", BODY_LAYOUT_ROOT_ID, 1);
assert.equal(noOpMovement.changed, false);
assert.equal(noOpMovement.layoutChildren, tree);
noOpMovement = moveLayoutNode(tree, "gui_frame_3", BODY_LAYOUT_ROOT_ID, 2);
assert.equal(noOpMovement.changed, false);
assert.equal(noOpMovement.layoutChildren, tree);

movement = moveLayoutNode(tree, "gui_horizontal_flow_2", "gui_frame_3", 0);
assert.equal(movement.changed, true);
tree = movement.layoutChildren;
assert.deepEqual(ids(tree), ["gui_frame_1", "gui_frame_3"]);
assert.deepEqual(ids(tree[0].children), [
  "gui_filler_4",
  "gui_label_5",
  "gui_action_button_6"
]);
assert.deepEqual(ids(tree[1].children), ["gui_horizontal_flow_2"]);

const removal = removeLayoutNode(tree, "gui_frame_1");
assert.equal(removal.changed, true);
assert.deepEqual(ids(removal.layoutChildren), ["gui_frame_3"]);

const clipboardState = normalizeLayoutState({
  nextLayoutNodeNumber: 10,
  layoutChildren: [
    {
      id: "gui_frame_1",
      atom: "frame",
      size: {
        minimalWidth: 260,
        minimalHeight: 90
      },
      children: [
        {
          id: "gui_horizontal_flow_2",
          atom: "horizontal-flow",
          size: {
            minimalWidth: 310,
            minimalHeight: 88
          },
          children: [
            {
              id: "gui_frame_3",
              atom: "frame",
              size: {
                minimalWidth: 180,
                minimalHeight: 99
              },
              children: []
            },
            {
              id: "gui_filler_4",
              atom: "filler",
              children: [
                {
                  id: "gui_frame_99",
                  atom: "frame",
                  children: []
                }
              ]
            }
          ]
        }
      ]
    },
    {
      id: "gui_filler_5",
      atom: "filler",
      children: []
    }
  ]
});
const copiedFrame = clipboardState.layoutChildren[0];
const duplicatedFrame = duplicateLayoutSubtree(
  clipboardState.layoutChildren,
  copiedFrame,
  clipboardState.nextLayoutNodeNumber
);
assert.equal(duplicatedFrame.node.id, "gui_frame_10");
assert.equal(duplicatedFrame.node.styleVariant, INSIDE_DEEP_FRAME_STYLE_VARIANT);
assert.deepEqual(duplicatedFrame.node.size, { minimalWidth: 260, minimalHeight: 90 });
assert.equal(duplicatedFrame.node.children[0].id, "gui_horizontal_flow_11");
assert.equal(duplicatedFrame.node.children[0].styleVariant, GENERIC_HORIZONTAL_FLOW_STYLE_VARIANT);
assert.deepEqual(duplicatedFrame.node.children[0].size, {
  minimalWidth: 310,
  minimalHeight: 88
});
assert.deepEqual(ids(duplicatedFrame.node.children[0].children), [
  "gui_frame_12",
  "gui_filler_13"
]);
assert.deepEqual(duplicatedFrame.node.children[0].children[0].size, {
  minimalWidth: 180,
  minimalHeight: 99
});
assert.deepEqual(duplicatedFrame.node.children[0].children[1].children, []);
assert.equal(duplicatedFrame.nextLayoutNodeNumber, 14);
const duplicatedLabel = duplicateLayoutSubtree(
  clipboardState.layoutChildren,
  {
    atom: LABEL_ATOM_ID,
    caption: "Copied label",
    children: [
      {
        atom: FRAME_ATOM_ID,
        children: []
      }
    ]
  },
  20
);
assert.equal(duplicatedLabel.node.id, "gui_label_20");
assert.equal(duplicatedLabel.node.caption, "Copied label");
assert.deepEqual(duplicatedLabel.node.children, []);
assert.equal(duplicatedLabel.nextLayoutNodeNumber, 21);
const duplicatedActionButton = duplicateLayoutSubtree(
  clipboardState.layoutChildren,
  {
    atom: ACTION_BUTTON_ATOM_ID,
    styleVariant: CLOSE_ACTION_BUTTON_STYLE_VARIANT,
    icon: "close",
    action: "close-window",
    enabled: false,
    active: true,
    children: [
      {
        atom: FRAME_ATOM_ID,
        children: []
      }
    ]
  },
  30
);
assert.equal(duplicatedActionButton.node.id, "gui_action_button_30");
assert.equal(duplicatedActionButton.node.styleVariant, CLOSE_ACTION_BUTTON_STYLE_VARIANT);
assert.equal(duplicatedActionButton.node.icon, "close");
assert.equal(duplicatedActionButton.node.action, "close-window");
assert.equal(duplicatedActionButton.node.enabled, false);
assert.equal(duplicatedActionButton.node.active, true);
assert.deepEqual(duplicatedActionButton.node.children, []);
assert.equal(duplicatedActionButton.nextLayoutNodeNumber, 31);
assert.deepEqual(
  resolveLayoutPasteTarget(clipboardState.layoutChildren, "gui_frame_1", FRAME_ATOM_ID),
  {
    parentId: "gui_frame_1",
    index: 1
  }
);
assert.deepEqual(
  resolveLayoutPasteTarget(clipboardState.layoutChildren, "gui_filler_5", FRAME_ATOM_ID),
  {
    parentId: BODY_LAYOUT_ROOT_ID,
    index: 2
  }
);
assert.deepEqual(
  resolveLayoutPasteTarget(clipboardState.layoutChildren, "gui_window_title", FRAME_ATOM_ID),
  {
    parentId: BODY_LAYOUT_ROOT_ID,
    index: 2
  }
);
assert.deepEqual(
  resolveLayoutPasteTarget(clipboardState.layoutChildren, "gui_window_body", LABEL_ATOM_ID),
  {
    parentId: BODY_LAYOUT_ROOT_ID,
    index: 2
  }
);

const pastedFrame = pasteLayoutSubtree(
  clipboardState.layoutChildren,
  copiedFrame,
  "gui_filler_5",
  clipboardState.nextLayoutNodeNumber
);
assert.equal(pastedFrame.changed, true);
assert.equal(pastedFrame.pastedNode.id, "gui_frame_10");
assert.deepEqual(ids(pastedFrame.layoutChildren), [
  "gui_frame_1",
  "gui_filler_5",
  "gui_frame_10"
]);
assert.equal(pastedFrame.layoutChildren[2].children[0].id, "gui_horizontal_flow_11");
assert.equal(pastedFrame.nextLayoutNodeNumber, 14);
const pastedLabel = pasteLayoutSubtree(
  clipboardState.layoutChildren,
  { atom: LABEL_ATOM_ID },
  "gui_window_body",
  10
);
assert.equal(pastedLabel.changed, true);
assert.equal(pastedLabel.pastedNode.id, "gui_label_10");
assert.equal(pastedLabel.pastedNode.caption, "Label");
assert.equal(pastedLabel.nextLayoutNodeNumber, 11);

const variableNodeIds = collectWindowLuaVariableNodeIds({
  layoutChildren: [
    {
      id: "gui_frame_1",
      children: [
        {
          id: "gui_horizontal_flow_2",
          children: [
            {
              id: "gui_filler_4",
              children: []
            }
          ]
        }
      ]
    }
  ]
});
assert.ok(variableNodeIds.includes("gui_window"));
assert.ok(variableNodeIds.includes("gui_window_body"));
assert.ok(variableNodeIds.includes("gui_frame_1"));
assert.ok(variableNodeIds.includes("gui_filler_4"));
assert.equal(luaDefaultVariableName("1 invalid-name"), "_1_invalid_name");
assert.deepEqual(
  normalizeLuaVariableNames(
    {
      gui_window: "main_window",
      gui_window_body: "end",
      gui_frame_1: "main_window",
      gui_horizontal_flow_2: "main_controls",
      stale_node: "unused_name"
    },
    variableNodeIds
  ),
  {
    gui_window: "main_window",
    gui_horizontal_flow_2: "main_controls"
  }
);
assert.equal(
  validateLuaVariableNameEdit("gui_window_body", {
    nodeId: "gui_frame_1",
    nodeIds: variableNodeIds,
    luaVariableNames: {}
  }).ok,
  false
);
assert.equal(
  validateLuaVariableNameEdit("repeat", {
    nodeId: "gui_frame_1",
    nodeIds: variableNodeIds,
    luaVariableNames: {}
  }).ok,
  false
);
assert.deepEqual(
  validateLuaVariableNameEdit("", {
    nodeId: "gui_frame_1",
    nodeIds: variableNodeIds,
    luaVariableNames: { gui_frame_1: "main_frame" }
  }).luaVariableNames,
  {}
);

const model = createWindowModel({
  title: "Builder test",
  layoutSettings: {
    horizontalFlowSpacing: 10,
    horizontalFlowMinimumWidth: 220,
    nestedHorizontalFlowMinimumWidth: 120,
    horizontalFlowMinimumHeight: 80,
    horizontalFlowPadding: 12
  },
  layoutChildren: [
    {
      id: "gui_frame_1",
      atom: "frame",
      styleVariant: INSIDE_DEEP_FRAME_STYLE_VARIANT,
      size: {
        minimalWidth: 260,
        minimalHeight: 90
      },
      children: [
        {
          id: "gui_horizontal_flow_2",
          atom: "horizontal-flow",
          styleVariant: GENERIC_HORIZONTAL_FLOW_STYLE_VARIANT,
          size: {
            minimalWidth: 310,
            minimalHeight: 88
          },
          children: [
            {
              id: "gui_frame_3",
              atom: "frame",
              styleVariant: INSIDE_DEEP_FRAME_STYLE_VARIANT,
              size: {
                minimalWidth: 180,
                minimalHeight: 99
              },
              children: []
            },
            {
              id: "gui_filler_4",
              atom: "filler",
              styleVariant: GENERIC_FILLER_STYLE_VARIANT,
              children: [
                {
                  id: "gui_frame_99",
                  atom: "frame",
                  styleVariant: INSIDE_DEEP_FRAME_STYLE_VARIANT,
                  children: []
                }
              ]
            }
          ]
        }
      ]
    },
    {
      id: "gui_filler_5",
      atom: "filler",
      styleVariant: GENERIC_FILLER_STYLE_VARIANT,
      children: []
    }
  ],
  luaVariableNames: {
    gui_window: "main_window",
    gui_window_titlebar: "window_header",
    gui_window_title: "window_heading",
    gui_window_drag_handle: "window_drag_space",
    gui_window_body: "content_body",
    gui_frame_1: "main_frame",
    gui_horizontal_flow_2: "main_controls",
    gui_frame_3: "nested_frame",
    gui_filler_4: "nested_spacer",
    gui_filler_5: "body_spacer"
  }
});
const titlebar = model.root.children[0];
const titleLabel = titlebar.children[0];
const dragHandle = titlebar.children[1];
const body = model.root.children[1];
const labelVariantStyles = new Set(
  Object.values(labelStyleVariants).map((variant) => variant.style)
);
for (const styleName of [
  "label",
  "frame_title",
  "caption_label",
  "heading_2_label",
  "subheader_caption_label",
  "clickable_label"
]) {
  assert.ok(labelVariantStyles.has(styleName), `Missing Label style variant: ${styleName}`);
}
assert.equal(labelStyleVariant("frame_title").font, "heading-1");
assert.equal(labelStyleVariant("clickable_label").font, "default");
assert.equal(labelStyleVariant("clickable_label").hoveredFontColor, "{1, 0.74, 0.4}");
assert.equal(labelStyleVariant("caption_label").ignoredBySearch, true);
assert.equal(labelStyleVariant("subheader_caption_label").leftPadding, 8);
const authoredLabelModel = createWindowModel({
  title: "Authored label model",
  layoutChildren: [
    {
      id: "gui_label_1",
      atom: LABEL_ATOM_ID,
      caption: "Power grid",
      children: [
        {
          id: "gui_frame_99",
          atom: FRAME_ATOM_ID,
          children: []
        }
      ]
    }
  ]
});
const authoredLabel = authoredLabelModel.root.children[1].children[0];
assert.equal(authoredLabel.id, "gui_label_1");
assert.equal(authoredLabel.atom, LABEL_ATOM_ID);
assert.equal(authoredLabel.primitive, "label");
assert.equal(authoredLabel.className, "agui::Label");
assert.equal(authoredLabel.caption, "Power grid");
assert.equal(authoredLabel.style, "label");
assert.equal(authoredLabel.styleReference.variantId, "label");
assert.equal(authoredLabel.styleReference.font, "default");
assert.equal(authoredLabel.styleReference.fontColor, "{1, 1, 1}");
assert.deepEqual(authoredLabel.children, []);
const authoredLabelInspectorRow = getWindowInspectorRows(authoredLabelModel)
  .find((row) => row.id === "gui_label_1");
assert.equal(authoredLabelInspectorRow.title, "class agui::Label");
assert.equal(propertyValue(authoredLabelInspectorRow, "caption"), "Power grid");
assert.deepEqual(
  authoredLabelInspectorRow.properties.find((property) => property.label === "caption").editable,
  { field: "layoutCaption", nodeId: "gui_label_1" }
);
const authoredLabelLua = renderWindowLua(authoredLabelModel);
assert.match(
  authoredLabelLua,
  /local gui_label_1 = gui_window_body\.add\{\n    type = "label",\n    name = "gui_label_1",\n    caption = "Power grid",\n    style = "label"\n  \}/
);
assert.equal(authoredLabelLua.includes("gui_label_1.style.font"), false);

const authoredActionButtonModel = createWindowModel({
  title: "Authored action model",
  layoutChildren: [
    {
      id: "gui_action_button_1",
      atom: ACTION_BUTTON_ATOM_ID,
      styleVariant: CLOSE_ACTION_BUTTON_STYLE_VARIANT,
      action: "close-window",
      enabled: false,
      active: true,
      children: [
        {
          id: "gui_frame_99",
          atom: FRAME_ATOM_ID,
          children: []
        }
      ]
    }
  ]
});
const authoredActionButton = authoredActionButtonModel.root.children[1].children[0];
assert.equal(authoredActionButton.id, "gui_action_button_1");
assert.equal(authoredActionButton.atom, ACTION_BUTTON_ATOM_ID);
assert.equal(authoredActionButton.primitive, "button");
assert.equal(authoredActionButton.className, "agui::ActionButton");
assert.equal(authoredActionButton.icon, "close");
assert.equal(authoredActionButton.action, "close-window");
assert.equal(authoredActionButton.enabled, false);
assert.equal(authoredActionButton.active, true);
assert.equal(authoredActionButton.style, "close_button");
assert.equal(authoredActionButton.derivedFrom, "frame_action_button");
assert.equal(authoredActionButton.styleReference.variantId, CLOSE_ACTION_BUTTON_STYLE_VARIANT);
assert.equal(authoredActionButton.styleReference.parent, "frame_action_button");
assert.equal(authoredActionButton.styleReference.width, 36);
assert.equal(authoredActionButton.styleReference.contentSize.width, 24);
assert.deepEqual(authoredActionButton.children, []);
const authoredActionButtonInspectorRow = getWindowInspectorRows(authoredActionButtonModel)
  .find((row) => row.id === "gui_action_button_1");
assert.equal(authoredActionButtonInspectorRow.title, "class agui::ActionButton");
assert.equal(authoredActionButtonInspectorRow.style, "Close button_style from generated Factorio style catalog");
assert.equal(propertyValue(authoredActionButtonInspectorRow, "action"), "close-window");
assert.equal(propertyValue(authoredActionButtonInspectorRow, "icon"), "close");
assert.equal(propertyValue(authoredActionButtonInspectorRow, "enabled"), false);
assert.equal(propertyValue(authoredActionButtonInspectorRow, "active"), true);
assert.equal(propertyValue(authoredActionButtonInspectorRow, "width"), 36);
assert.equal(propertyValue(authoredActionButtonInspectorRow, "height"), 36);
assert.equal(propertyValue(authoredActionButtonInspectorRow, "content_size"), "{24, 24}");
const authoredActionButtonLua = renderWindowLua(authoredActionButtonModel);
assert.ok(authoredActionButtonLua.includes('local gui_action_button_1 = gui_window_body.add{'));
assert.ok(authoredActionButtonLua.includes('type = "button"'));
assert.ok(authoredActionButtonLua.includes('name = "gui_action_button_1"'));
assert.ok(authoredActionButtonLua.includes('caption = ""'));
assert.ok(authoredActionButtonLua.includes('style = "close_button"'));
assert.ok(authoredActionButtonLua.includes('labtorio_atom = "action-button"'));
assert.ok(authoredActionButtonLua.includes('labtorio_action = "close-window"'));
assert.ok(authoredActionButtonLua.includes('labtorio_icon = "close"'));
assert.ok(authoredActionButtonLua.includes('labtorio_active = true'));
assert.ok(authoredActionButtonLua.includes("gui_action_button_1.enabled = false"));
assert.equal(model.root.luaVariableName, "main_window");
assert.equal(titlebar.luaVariableName, "window_header");
assert.equal(titleLabel.luaVariableName, "window_heading");
assert.equal(titleLabel.primitive, "label");
assert.equal(titleLabel.style, "frame_title");
assert.equal(
  titleLabel.styleDescription,
  "Frame title label_style from generated Factorio style catalog"
);
assert.deepEqual(titleLabel.addOptions, {
  ignoredByInteraction: true
});
assert.equal(titleLabel.styleReference.variantId, "frame-title");
assert.equal(titleLabel.styleReference.source, "factorio-style-catalog");
assert.equal(titleLabel.styleReference.topMargin, -4);
assert.equal(titleLabel.styleReference.bottomPadding, 4);
assert.equal(titleLabel.styleReference.font, "heading-1");
assert.equal(titleLabel.styleReference.fontColor, "{1, 0.901961, 0.752941}");
assert.equal(titleLabel.styleReference.browserColor, "#ffe6c0");
assert.equal(titleLabel.styleReference.singleLine, true);
assert.equal(dragHandle.luaVariableName, "window_drag_space");
assert.equal(dragHandle.atom, "filler");
assert.equal(dragHandle.primitive, "empty-widget");
assert.equal(dragHandle.className, "agui::Filler");
assert.equal(dragHandle.style, "draggable_space_header");
assert.equal(dragHandle.styleDescription, "Part of frame definition");
assert.equal(dragHandle.derivedFrom, "draggable_space_header");
assert.deepEqual(dragHandle.referenceSize, {
  width: 486,
  height: 36,
  naturalHeight: 36
});
assert.equal(dragHandle.role, "header-filler");
assert.equal(dragHandle.styleReference.variantId, "draggable-space-header");
assert.equal(dragHandle.styleReference.baseStyle, "draggable_space");
assert.equal(dragHandle.styleReference.primitiveStyle, "empty_widget");
assert.equal(dragHandle.styleReference.graphicalSet, "redefined");
assert.equal(dragHandle.styleReference.leftMargin, 6);
assert.equal(dragHandle.styleReference.rightMargin, 6);
assert.equal(dragHandle.styleReference.horizontallyStretchable, true);
assert.equal(dragHandle.styleReference.verticallyStretchable, true);
assert.equal(dragHandle.styleReference.ignoredBySearch, true);
assert.equal(body.luaVariableName, "content_body");
assert.equal(body.children[0].id, "gui_frame_1");
assert.equal(body.children[0].luaVariableName, "main_frame");
assert.equal(body.children[0].primitive, "frame");
assert.equal(body.children[0].style, "inside_deep_frame");
assert.equal(body.children[0].role, "body-frame");
assert.equal(body.children[0].children[0].id, "gui_horizontal_flow_2");
assert.equal(body.children[0].children[0].luaVariableName, "main_controls");
assert.equal(body.children[0].children[0].children[0].id, "gui_frame_3");
assert.equal(body.children[0].children[0].children[0].luaVariableName, "nested_frame");
assert.equal(body.children[0].children[0].children[1].id, "gui_filler_4");
assert.equal(body.children[0].children[0].children[1].luaVariableName, "nested_spacer");
assert.equal(body.children[0].children[0].children[1].atom, "filler");
assert.equal(body.children[0].children[0].children[1].primitive, "empty-widget");
assert.equal(body.children[0].children[0].children[1].className, "agui::Filler");
assert.equal(body.children[0].children[0].children[1].style, "draggable_space");
assert.equal(body.children[0].children[0].children[1].styleDescription, "Editor-created Filler");
assert.equal(body.children[0].children[0].children[1].derivedFrom, "draggable_space");
assert.equal(body.children[0].children[0].children[1].role, "spacer");
assert.equal(body.children[0].children[0].children[1].styleReference.variantId, "draggable-space");
assert.equal(body.children[0].children[0].children[1].styleReference.baseStyle, "empty_widget");
assert.equal(
  body.children[0].children[0].children[1].styleReference.horizontallyStretchable,
  true
);
assert.equal(
  body.children[0].children[0].children[1].styleReference.verticallyStretchable,
  true
);
assert.equal(body.children[0].children[0].children[1].styleReference.ignoredByInteraction, true);
assert.deepEqual(body.children[0].children[0].children[1].children, []);
assert.equal(body.children[1].id, "gui_filler_5");
assert.equal(body.children[1].luaVariableName, "body_spacer");
assert.equal(body.children[1].primitive, "empty-widget");
assert.equal(body.styleReference.childMinimalWidth, 220);
assert.equal(body.styleReference.childMinimalHeight, 80);
assert.equal(body.styleReference.childHorizontalSpacing, 10);
assert.equal(body.styleReference.childLeftPadding, 12);
assert.equal(body.children[0].styleReference.minimalWidth, 260);
assert.equal(body.children[0].styleReference.minimalHeight, 90);
assert.equal(body.children[0].styleReference.leftPadding, 0);
assert.equal(body.children[0].children[0].styleReference.horizontalSpacing, 10);
assert.equal(body.children[0].children[0].styleReference.minimalWidth, 310);
assert.equal(body.children[0].children[0].styleReference.minimalHeight, 88);
assert.equal(body.children[0].children[0].styleReference.leftPadding, 12);
assert.equal(body.children[0].children[0].children[0].styleReference.minimalWidth, 180);
assert.equal(body.children[0].children[0].children[0].styleReference.minimalHeight, 99);

const normalizedSettings = normalizeLayoutSettings({
  horizontalFlowSpacing: -1,
  horizontalFlowMinimumWidth: 1000,
  nestedHorizontalFlowMinimumWidth: 24,
  horizontalFlowMinimumHeight: "not a number",
  horizontalFlowPadding: 100
});
assert.equal(normalizedSettings.horizontalFlowSpacing, 0);
assert.equal(normalizedSettings.horizontalFlowMinimumWidth, 800);
assert.equal(normalizedSettings.nestedHorizontalFlowMinimumWidth, 48);
assert.equal(normalizedSettings.horizontalFlowMinimumHeight, 72);
assert.equal(normalizedSettings.horizontalFlowPadding, 64);

const inspectorRows = getWindowInspectorRows(model);
assert.ok(inspectorRows.some((row) => row.id === "gui_frame_1"));
assert.ok(inspectorRows.some((row) => row.id === "gui_horizontal_flow_2"));
assert.ok(inspectorRows.some((row) => row.id === "gui_frame_3"));
assert.ok(inspectorRows.some((row) => row.id === "gui_filler_4"));
assert.ok(inspectorRows.some((row) => row.id === "gui_filler_5"));
const dragHandleInspectorRow = inspectorRows.find((row) => row.id === "gui_window_drag_handle");
assert.equal(dragHandleInspectorRow.title, "class agui::Filler");
assert.equal(dragHandleInspectorRow.style, "Part of frame definition");
assert.equal(dragHandleInspectorRow.derivedFrom, "draggable_space_header");
assert.equal(dragHandleInspectorRow.relative, "[152, 0]");
assert.equal(dragHandleInspectorRow.size, "{486, 36}");
assert.equal(dragHandleInspectorRow.contentSize, "{486, 36}");
assert.equal(dragHandleInspectorRow.clipSize, "{{0, 0}, {486, 36}}");
assert.equal(dragHandleInspectorRow.sizeBeforeStretching, "{0, 36}");
assert.equal(dragHandleInspectorRow.maximumHorizontalSquashSize, 486);
assert.equal(dragHandleInspectorRow.maximumVerticalSquashSize, 0);
assert.equal(propertyValue(dragHandleInspectorRow, "right_margin"), 6);
assert.equal(propertyValue(dragHandleInspectorRow, "height"), 36);
assert.equal(propertyValue(dragHandleInspectorRow, "natural_height"), 36);
assert.equal(propertyValue(dragHandleInspectorRow, "horizontally_stretchable"), "on");
assert.equal(propertyValue(dragHandleInspectorRow, "vertically_stretchable"), "on");
assert.equal(propertyValue(dragHandleInspectorRow, "left_margin"), 6);
assert.equal(propertyValue(dragHandleInspectorRow, "graphical_set"), "redefined");
assert.equal(propertyValue(dragHandleInspectorRow, "ignored_by_search"), true);
const bodyInspectorRow = inspectorRows.find((row) => row.id === "gui_window_body");
const rootFrameChildRow = bodyInspectorRow.childRows.find(
  (row) => row.targetId === "gui_frame_1"
);
assert.equal(rootFrameChildRow.value, "frame");
const rootFrameInspectorRow = inspectorRows.find((row) => row.id === "gui_frame_1");
assert.ok(
  rootFrameInspectorRow.properties.some(
    (property) => property.label === "minimal_width" && property.value === 260
  )
);
assert.equal(
  inspectorRows.some((row) =>
    (row.properties ?? []).some((property) => property.label === "lua_variable_name")
  ),
  false,
  "Lua variable names are edited in the component tree, not the Ctrl+F6-style inspector"
);
const nestedFlowChildRow = rootFrameInspectorRow.childRows.find(
  (row) => row.targetId === "gui_horizontal_flow_2"
);
assert.equal(nestedFlowChildRow.value, "flow.horizontal");
const nestedFlowInspectorRow = inspectorRows.find((row) => row.id === "gui_horizontal_flow_2");
const authoredFillerChildRow = nestedFlowInspectorRow.childRows.find(
  (row) => row.targetId === "gui_filler_4"
);
assert.equal(authoredFillerChildRow.value, "empty-widget");
const authoredFillerInspectorRow = inspectorRows.find((row) => row.id === "gui_filler_4");
assert.equal(authoredFillerInspectorRow.title, "class agui::Filler");
assert.equal(authoredFillerInspectorRow.style, "Editor-created Filler");
assert.equal(authoredFillerInspectorRow.derivedFrom, "draggable_space");
assert.equal(propertyValue(authoredFillerInspectorRow, "horizontally_stretchable"), "on");
assert.equal(propertyValue(authoredFillerInspectorRow, "vertically_stretchable"), "on");
assert.equal(propertyValue(authoredFillerInspectorRow, "ignored_by_interaction"), true);

const lua = renderWindowLua(model);
assert.ok(lua.includes('name = "gui_frame_1"'));
assert.ok(lua.includes('name = "gui_horizontal_flow_2"'));
assert.ok(lua.includes('name = "gui_filler_4"'));
assert.ok(lua.includes('name = "gui_filler_5"'));
assert.ok(lua.includes('type = "frame"'));
assert.ok(lua.includes('style = "inside_deep_frame"'));
assert.ok(lua.includes("if screen.gui_window then"));
assert.ok(lua.includes("local main_window = screen.add{"));
assert.match(
  lua,
  /local window_heading = window_header\.add\{\n    type = "label",\n    name = "gui_window_title",\n    caption = "Builder test",\n    ignored_by_interaction = true,\n    style = "frame_title"\n  \}/
);
assert.ok(lua.includes("local window_drag_space = window_header.add{"));
assert.ok(lua.includes('type = "empty-widget"'));
assert.ok(lua.includes('style = "draggable_space_header"'));
assert.ok(lua.includes("window_drag_space.style.left_margin = 6"));
assert.ok(lua.includes("window_drag_space.style.right_margin = 6"));
assert.ok(lua.includes("window_drag_space.style.height = 36"));
assert.ok(lua.includes("window_drag_space.style.horizontally_stretchable = true"));
assert.ok(lua.includes("window_drag_space.style.vertically_stretchable = true"));
assert.ok(lua.includes("window_drag_space.drag_target = main_window"));
assert.ok(lua.includes("local main_frame = content_body.add{"));
assert.ok(lua.includes("local main_controls = main_frame.add{"));
assert.ok(lua.includes("main_frame.style.minimal_width = 260"));
assert.ok(lua.includes("main_frame.style.minimal_height = 90"));
assert.ok(lua.includes("main_frame.style.horizontally_stretchable = true"));
assert.ok(lua.includes("main_controls.style.minimal_width = 310"));
assert.ok(lua.includes("main_controls.style.minimal_height = 88"));
assert.ok(lua.includes("main_controls.style.horizontal_spacing = 10"));
assert.ok(lua.includes("main_controls.style.left_padding = 12"));
assert.ok(lua.includes("nested_frame.style.minimal_width = 180"));
assert.ok(lua.includes("nested_frame.style.minimal_height = 99"));
assert.ok(lua.includes("local nested_spacer = main_controls.add{"));
assert.ok(lua.includes("local body_spacer = content_body.add{"));
assert.ok(lua.includes('type = "empty-widget"'));
assert.ok(lua.includes("ignored_by_interaction = true"));
assert.ok(lua.includes('style = "draggable_space"'));
assert.ok(lua.includes("nested_spacer.style.horizontally_stretchable = true"));
assert.ok(lua.includes("nested_spacer.style.vertically_stretchable = true"));
assert.ok(lua.includes("body_spacer.style.horizontally_stretchable = true"));
assert.ok(
  lua.indexOf('name = "gui_frame_1"') <
    lua.indexOf('name = "gui_horizontal_flow_2"')
);

const labelAtom = factorioAtomRegistry.find((atom) => atom.id === "label");
assert.equal(labelAtom.primitive, "label");
assert.equal(labelAtom.style, "frame_title");
assert.ok(
  labelAtom.fields.some(
    (field) =>
      field.name === "style variants" &&
      field.note.includes("caption_label") &&
      field.note.includes("clickable_label")
  )
);
assert.ok(
  labelAtom.fields.some(
    (field) =>
      field.name === "ignoredByInteraction" &&
      field.state === "implemented" &&
      field.note.includes("ignored_by_interaction=true")
  )
);
assert.ok(
  labelAtom.fields.some(
    (field) =>
      field.name === "builder availability" &&
      field.state === "implemented" &&
      field.note.includes("builder palette")
  )
);
assert.ok(
  labelAtom.progressChecks.some(
    (check) =>
      check.dimension === "evidence" &&
      check.state === "partial" &&
      check.label === "In-game Label visual captures"
  )
);
assert.ok(
  labelAtom.progressChecks.some(
    (check) =>
      check.dimension === "model" &&
      check.state === "done" &&
      check.label === "Generic authored Label model"
  )
);

const fillerAtom = factorioAtomRegistry.find((atom) => atom.id === "filler");
assert.equal(fillerAtom.primitive, "empty-widget");
assert.equal(fillerAtom.style, "empty_widget");
assert.equal(fillerAtom.derivedFrom, "empty_widget");
assert.ok(
  fillerAtom.fields.some(
    (field) =>
      field.name === "style variants" &&
      field.note.includes("draggable_space_header") &&
      field.note.includes("draggable_space")
  )
);
assert.ok(
  fillerAtom.captures.some(
    (capture) => capture.id === "blueprint-library-header-filler"
  )
);
assert.ok(
  fillerAtom.captures.some(
    (capture) => capture.id === "tips-and-tricks-header-filler"
  )
);
assert.ok(
  fillerAtom.tracking.implemented.some((entry) =>
    entry.includes("Authored Filler palette support")
  )
);

const actionButtonAtom = factorioAtomRegistry.find((atom) => atom.id === "action-button");
assert.equal(actionButtonAtom.primitive, "button");
assert.equal(actionButtonAtom.style, "frame_action_button");
assert.ok(
  actionButtonAtom.fields.some(
    (field) =>
      field.name === "style" &&
      field.state === "implemented" &&
      field.note.includes("generated style catalog")
  )
);
assert.ok(
  actionButtonAtom.fields.some(
    (field) =>
      field.name === "Lua export" &&
      field.state === "implemented" &&
      field.note.includes("labtorio_*")
  )
);
assert.ok(
  actionButtonAtom.tracking.implemented.some((entry) =>
    entry.includes("builder palette")
  )
);

const modelSchemaDoc = readFileSync(
  new URL("../docs/model-schema.md", import.meta.url),
  "utf8"
);
assert.ok(
  modelSchemaDoc.includes("Filler maps to the official Factorio `empty-widget` primitive")
);
assert.ok(modelSchemaDoc.includes("Action Button maps to the official Factorio `button` primitive"));
assert.ok(modelSchemaDoc.includes("Action Button specs:"));
assert.ok(modelSchemaDoc.includes("labtorio_action"));
assert.ok(modelSchemaDoc.includes("role: header-filler"));
assert.ok(modelSchemaDoc.includes("generic stretch"));
assert.ok(modelSchemaDoc.includes("pusher/spacer"));
const styleSourcesDoc = readFileSync(
  new URL("../docs/factorio-style-sources.md", import.meta.url),
  "utf8"
);
assert.ok(styleSourcesDoc.includes("RedMew has separate helper paths"));
assert.ok(styleSourcesDoc.includes("`draggable_space` is a generic spacer"));
assert.ok(styleSourcesDoc.includes("github.com/wube/factorio-data"));
assert.ok(styleSourcesDoc.includes("`subheader_caption_label`"));
assert.ok(styleSourcesDoc.includes("`frame_action_button`"));
assert.ok(styleSourcesDoc.includes("`close_button`"));
assert.ok(styleSourcesDoc.includes("Remaining Label evidence needed"));
assert.ok(styleSourcesDoc.includes("`Ctrl+F6` rows for plain `label`"));
assert.ok(styleSourcesDoc.includes("`labtorio-gui-runtime-dump.v0`"));
assert.ok(styleSourcesDoc.includes("script-output/labtorio-gui-runtime-dumps"));
const atomSpecsDoc = readFileSync(
  new URL("../docs/atom-specs.md", import.meta.url),
  "utf8"
);
assert.ok(atomSpecsDoc.includes("| Builder availability |"));
assert.ok(atomSpecsDoc.includes("Decide builder availability explicitly"));

const modFiles = renderFactorioModFiles(model);
assert.deepEqual(Object.keys(modFiles), ["info.json", "control.lua", "gui.lua"]);
assert.equal(modFiles["gui.lua"], lua);
const modInfo = JSON.parse(modFiles["info.json"]);
assert.equal(modInfo.name, FACTORIO_PREVIEW_MOD_NAME);
assert.equal(modInfo.version, FACTORIO_PREVIEW_MOD_VERSION);
assert.equal(modInfo.factorio_version, "2.0");
assert.deepEqual(modInfo.dependencies, ["base"]);
assert.ok(modFiles["control.lua"].includes('local build_gui = require("gui")'));
assert.ok(modFiles["control.lua"].includes("script.on_init(rebuild_all_players)"));
assert.ok(
  modFiles["control.lua"].includes("script.on_configuration_changed(rebuild_all_players)")
);
assert.ok(modFiles["control.lua"].includes("defines.events.on_player_created"));
assert.ok(modFiles["control.lua"].includes("defines.events.on_player_joined_game"));
assert.ok(modFiles["control.lua"].includes('local RUNTIME_DUMP_SCHEMA = "labtorio-gui-runtime-dump.v0"'));
assert.ok(modFiles["control.lua"].includes('local RUNTIME_DUMP_DIR = "labtorio-gui-runtime-dumps"'));
assert.ok(modFiles["control.lua"].includes("helpers.write_file("));
assert.ok(modFiles["control.lua"].includes("helpers.table_to_json(dump)"));
assert.ok(modFiles["control.lua"].includes('commands.add_command("labtorio-dump-gui"'));
assert.ok(modFiles["control.lua"].includes('"type"'));
assert.ok(modFiles["control.lua"].includes('"caption"'));
assert.ok(modFiles["control.lua"].includes('"tags"'));
assert.ok(modFiles["control.lua"].includes('"minimal_width"'));
assert.ok(modFiles["control.lua"].includes('"horizontally_stretchable"'));

const modZip = createFactorioModZipData(model);
assert.deepEqual(modZip, createFactorioModZipData(model));
assert.equal(FACTORIO_PREVIEW_MOD_ZIP_FILENAME, `${FACTORIO_PREVIEW_MOD_FOLDER}.zip`);
const modZipEntries = unzipSync(modZip);
assert.deepEqual(Object.keys(modZipEntries).sort(), [
  `${FACTORIO_PREVIEW_MOD_FOLDER}/control.lua`,
  `${FACTORIO_PREVIEW_MOD_FOLDER}/gui.lua`,
  `${FACTORIO_PREVIEW_MOD_FOLDER}/info.json`
]);
assert.equal(strFromU8(modZipEntries[`${FACTORIO_PREVIEW_MOD_FOLDER}/gui.lua`]), lua);
assert.equal(
  strFromU8(modZipEntries[`${FACTORIO_PREVIEW_MOD_FOLDER}/control.lua`]),
  modFiles["control.lua"]
);
assert.equal(
  strFromU8(modZipEntries[`${FACTORIO_PREVIEW_MOD_FOLDER}/info.json`]),
  modFiles["info.json"]
);

const modZipWithDesign = createFactorioModZipData(model, {
  editorState: {
    title: "Builder Window",
    windowSize: { width: 760, height: 420 },
    windowBodyDirection: "horizontal",
    currentWindow: {
      title: "Builder Window",
      location: null,
      size: { width: 760, height: 420 },
      bodyDirection: "horizontal",
      layoutChildren: [
        {
          id: "gui_frame_1",
          atom: "frame",
          styleVariant: INSIDE_DEEP_FRAME_STYLE_VARIANT,
          children: [
            {
              id: "gui_horizontal_flow_2",
              atom: "horizontal-flow",
              styleVariant: GENERIC_HORIZONTAL_FLOW_STYLE_VARIANT,
              children: []
            }
          ]
        }
      ],
      nextLayoutNodeNumber: 3,
      luaVariableNames: {
        gui_frame_1: "main_frame"
      }
    },
    layoutSettings: {
      horizontalFlowSpacing: 10,
      horizontalFlowMinimumWidth: 220,
      nestedHorizontalFlowMinimumWidth: 120,
      horizontalFlowMinimumHeight: 80,
      horizontalFlowPadding: 12
    }
  }
});
const modZipWithDesignEntries = unzipSync(modZipWithDesign);
const embeddedDesignFile = JSON.parse(
  strFromU8(
    modZipWithDesignEntries[
      `${FACTORIO_PREVIEW_MOD_FOLDER}/${FACTORIO_PREVIEW_MOD_DESIGN_FILENAME}`
    ]
  )
);
const packageManifest = JSON.parse(
  strFromU8(
    modZipWithDesignEntries[
      `${FACTORIO_PREVIEW_MOD_FOLDER}/${FACTORIO_PREVIEW_MOD_MANIFEST_FILENAME}`
    ]
  )
);
assert.equal(embeddedDesignFile.schema, FACTORIO_DESIGN_FILE_SCHEMA);
assert.equal(embeddedDesignFile.design.title, "Builder Window");
assert.equal(
  embeddedDesignFile.design.currentWindow.layoutChildren[0].children[0].id,
  "gui_horizontal_flow_2"
);
assert.equal(packageManifest.schema, FACTORIO_PACKAGE_MANIFEST_SCHEMA);
assert.equal(packageManifest.entries.design, FACTORIO_PREVIEW_MOD_DESIGN_FILENAME);
assert.equal(packageManifest.hooks.schema, FACTORIO_PACKAGE_HOOKS_SCHEMA);
assert.deepEqual(packageManifest.hooks.actions, []);
assert.deepEqual(packageManifest.hooks.events, []);
assert.equal(packageManifest.hooks.reserved, undefined);
assert.ok(
  packageManifest.ownership.some(
    (entry) => entry.path === "gui.lua" && entry.owner === FACTORIO_PACKAGE_OWNER_GENERATED
  )
);

const movedVariableNames = normalizeLuaVariableNames(
  {
    gui_frame_1: "main_frame",
    gui_horizontal_flow_2: "main_controls",
    gui_frame_3: "nested_frame"
  },
  collectWindowLuaVariableNodeIds({ layoutChildren: movement.layoutChildren })
);
assert.equal(movedVariableNames.gui_horizontal_flow_2, "main_controls");
const prunedVariableNames = normalizeLuaVariableNames(
  movedVariableNames,
  collectWindowLuaVariableNodeIds({ layoutChildren: removal.layoutChildren })
);
assert.deepEqual(prunedVariableNames, {
  gui_horizontal_flow_2: "main_controls",
  gui_frame_3: "nested_frame"
});

const verticalBodyModel = createWindowModel({
  title: "Vertical body",
  bodyDirection: VERTICAL_FLOW_DIRECTION,
  layoutChildren: [
    {
      id: "gui_frame_1",
      atom: "frame",
      styleVariant: INSIDE_DEEP_FRAME_STYLE_VARIANT,
      children: []
    }
  ]
});
const verticalBody = verticalBodyModel.root.children[1];
assert.equal(verticalBody.id, BODY_LAYOUT_ROOT_ID);
assert.equal(verticalBody.className, "agui::VerticalFlow");
assert.equal(verticalBody.direction, VERTICAL_FLOW_DIRECTION);
assert.equal(verticalBody.style, "inside_deep_frame");
assert.equal(verticalBody.styleReference.verticalSpacing, 18);
assert.equal(verticalBody.children[0].id, "gui_frame_1");
const verticalLua = renderWindowLua(verticalBodyModel);
assert.ok(verticalLua.includes('name = "gui_window_body"'));
assert.ok(verticalLua.includes('direction = "vertical"'));
assert.ok(verticalLua.includes('style = "inside_deep_frame"'));
assert.ok(verticalLua.includes("gui_window_body.style.vertical_spacing = 18"));
assert.ok(verticalLua.includes('name = "gui_frame_1"'));

console.log("Layout tree checks passed.");
