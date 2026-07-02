#!/usr/bin/env node

import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";

import { createWindowModel } from "../src/factorioModel.js";
import {
  FACTORIO_PREVIEW_MOD_FOLDER,
  createFactorioModZipData,
  renderFactorioModFiles
} from "../src/factorioModExport.js";

const model = createWindowModel({
  title: "Runtime Dump",
  layoutChildren: []
});
const modFiles = renderFactorioModFiles(model);
const controlLua = modFiles["control.lua"];

assert.ok(controlLua.includes('local RUNTIME_DUMP_SCHEMA = "labtorio-gui-runtime-dump.v0"'));
assert.ok(controlLua.includes('local RUNTIME_DUMP_DIR = "labtorio-gui-runtime-dumps"'));
assert.ok(controlLua.includes("helpers.write_file("));
assert.ok(controlLua.includes("helpers.table_to_json(dump)"));
assert.ok(controlLua.includes('commands.add_command("labtorio-dump-gui"'));
assert.ok(controlLua.includes("dump_runtime_for_player(player, root)"));
assert.ok(controlLua.includes("root = dump_element(root)"));
assert.ok(controlLua.includes("ipairs(children)"));

for (const field of [
  "type",
  "name",
  "caption",
  "direction",
  "enabled",
  "visible",
  "ignored_by_interaction",
  "tags"
]) {
  assert.ok(
    controlLua.includes(`"${field}"`),
    `Runtime dump control.lua should read LuaGuiElement.${field}.`
  );
}

for (const field of [
  "name",
  "width",
  "height",
  "minimal_width",
  "minimal_height",
  "top_padding",
  "right_padding",
  "bottom_padding",
  "left_padding",
  "horizontal_spacing",
  "vertical_spacing",
  "horizontally_stretchable",
  "vertically_stretchable",
  "horizontally_squashable",
  "vertically_squashable",
  "use_header_filler"
]) {
  assert.ok(
    controlLua.includes(`"${field}"`),
    `Runtime dump control.lua should read LuaStyle.${field}.`
  );
}

const modZipEntries = unzipSync(createFactorioModZipData(model));
assert.equal(
  strFromU8(modZipEntries[`${FACTORIO_PREVIEW_MOD_FOLDER}/control.lua`]),
  controlLua
);

console.log("Runtime dump control checks passed.");
