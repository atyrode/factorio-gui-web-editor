export {
  createWindowModel,
  DEFAULT_WINDOW_SIZE,
  findModelNode,
  frameStyleReference,
  getWindowInspectorRows,
  HORIZONTAL_FLOW_DIRECTION,
  normalizeWindowBodyDirection,
  normalizeWindowSize,
  VERTICAL_FLOW_DIRECTION,
  WINDOW_SIZE_LIMITS
} from "./factorioModel.js";
import { ACTION_BUTTON_ATOM_ID } from "./factorioLayoutTree.js";
import { luaDefaultVariableName } from "./factorioLuaNames.js";

function luaString(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function nodeVariableName(node) {
  return node?.luaVariableName ?? luaDefaultVariableName(node?.id);
}

function luaValue(value) {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return luaString(value);
}

function luaTableKey(key) {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key) ? key : `[${luaString(key)}]`;
}

function luaInlineTable(fields) {
  const entries = Object.entries(fields)
    .filter(([, value]) => value != null)
    .map(([key, value]) => `${luaTableKey(key)} = ${luaValue(value)}`);

  return `{ ${entries.join(", ")} }`;
}

function addOptionLines(node, indent) {
  const addOptions = node?.addOptions ?? {};
  const lines = [];

  if (addOptions.ignoredByInteraction != null) {
    lines.push(`${indent}  ignored_by_interaction = ${luaValue(addOptions.ignoredByInteraction)},`);
  }

  if (node?.atom === ACTION_BUTTON_ATOM_ID) {
    lines.push(`${indent}  tags = ${luaInlineTable({
      labtorio_atom: ACTION_BUTTON_ATOM_ID,
      labtorio_action: node.action,
      labtorio_icon: node.icon,
      labtorio_active: Boolean(node.active)
    })},`);
  }

  return lines;
}

function postAddAssignmentLines(variableName, node) {
  if (node?.atom === ACTION_BUTTON_ATOM_ID && node.enabled === false) {
    return [`  ${variableName}.enabled = false`];
  }

  return [];
}

function styleAssignmentLines(variableName, node) {
  const styleReference = node?.styleReference ?? {};
  const lines = [];

  for (const [field, luaField] of [
    ["topPadding", "top_padding"],
    ["rightPadding", "right_padding"],
    ["leftPadding", "left_padding"],
    ["minimalWidth", "minimal_width"],
    ["minimalHeight", "minimal_height"]
  ]) {
    if (styleReference[field] != null) {
      lines.push(`  ${variableName}.style.${luaField} = ${styleReference[field]}`);
    }
  }

  if (styleReference.bottomPadding != null) {
    lines.push(
      `  ${variableName}.style.bottom_padding = ${styleReference.bottomPadding}`
    );
  }

  if (styleReference.horizontalSpacing != null) {
    lines.push(
      `  ${variableName}.style.horizontal_spacing = ${styleReference.horizontalSpacing}`
    );
  }

  if (styleReference.verticalSpacing != null) {
    lines.push(
      `  ${variableName}.style.vertical_spacing = ${styleReference.verticalSpacing}`
    );
  }

  if (styleReference.horizontallyStretchable != null) {
    lines.push(
      `  ${variableName}.style.horizontally_stretchable = ${styleReference.horizontallyStretchable}`
    );
  }

  if (styleReference.verticallyStretchable != null) {
    lines.push(
      `  ${variableName}.style.vertically_stretchable = ${styleReference.verticallyStretchable}`
    );
  }

  return lines;
}

function renderLayoutNodeLua(parentVariableName, node, depth = 1) {
  const indent = "  ".repeat(depth);
  const variableName = nodeVariableName(node);
  const styleLines = styleAssignmentLines(variableName, node)
    .concat(postAddAssignmentLines(variableName, node))
    .map((line) => `${indent}${line.trimStart()}`)
    .join("\n");
  const childLines = (node.children ?? [])
    .map((child) => renderLayoutNodeLua(variableName, child, depth))
    .join("\n");
  const directionLine = node.direction
    ? `${indent}  direction = ${luaString(node.direction)},\n`
    : "";
  const captionLine = node.atom === ACTION_BUTTON_ATOM_ID
    ? `${indent}  caption = "",\n`
    : node.caption != null
      ? `${indent}  caption = ${luaString(node.caption)},\n`
      : "";
  const addOptionsLines = addOptionLines(node, indent);
  const addOptionsBlock = addOptionsLines.length
    ? `${addOptionsLines.join("\n")}\n`
    : "";

  return `${indent}local ${variableName} = ${parentVariableName}.add{
${indent}  type = ${luaString(node.primitive)},
${indent}  name = ${luaString(node.id)},
${directionLine}${captionLine}${addOptionsBlock}${indent}  style = ${luaString(node.style)}
${indent}}
${styleLines}${childLines ? `\n${childLines}` : ""}`;
}

export function renderWindowLua(model) {
  if (!model?.root) {
    return "-- Create a window to generate gui.lua.";
  }

  const root = model.root;
  const frame = nodeVariableName(root);
  const titlebar = nodeVariableName(root.children[0]);
  const titleNode = root.children[0].children[0];
  const title = nodeVariableName(titleNode);
  const dragNode = root.children[0].children[1];
  const bodyNode = root.children[1];
  const dragHandle = nodeVariableName(dragNode);
  const body = nodeVariableName(bodyNode);
  const style = root.styleReference;
  const titlebarStyleLines = styleAssignmentLines(titlebar, root.children[0]);
  const bodyStyleLines = styleAssignmentLines(body, bodyNode);
  const bodyChildLines = (bodyNode.children ?? [])
    .map((child) => renderLayoutNodeLua(body, child))
    .join("\n");
  const titleAddOptionsLines = addOptionLines(titleNode, "  ");
  const titleAddOptionsBlock = titleAddOptionsLines.length
    ? `${titleAddOptionsLines.join("\n")}\n`
    : "";

  const locationLua = root.location
    ? `  ${frame}.auto_center = false
  ${frame}.location = {x = ${root.location.x}, y = ${root.location.y}}`
    : `  ${frame}.auto_center = true`;

  return `-- Generated from ${model.schema}.
-- Structural skeleton only. Add behavior hooks by name after review.

local function build_gui(player)
  local screen = player.gui.screen

  if screen.${luaDefaultVariableName(root.id)} then
    screen.${luaDefaultVariableName(root.id)}.destroy()
  end

  local ${frame} = screen.add{
    type = "frame",
    name = ${luaString(root.id)},
    direction = ${luaString(root.direction)},
    style = ${luaString(root.style)}
  }
${locationLua}
  ${frame}.style.top_padding = ${style.topPadding}
  ${frame}.style.right_padding = ${style.rightPadding}
  ${frame}.style.bottom_padding = ${style.bottomPadding}
  ${frame}.style.left_padding = ${style.leftPadding}
  ${frame}.style.use_header_filler = ${style.useHeaderFiller}
  ${frame}.style.width = ${style.capturedSize.width}
  ${frame}.style.height = ${style.capturedSize.height}

  local ${titlebar} = ${frame}.add{
    type = "flow",
    name = ${luaString(root.children[0].id)},
    direction = ${luaString(root.children[0].direction)},
    style = ${luaString(root.children[0].style)}
  }
${titlebarStyleLines.join("\n")}
  ${titlebar}.drag_target = ${frame}

  local ${title} = ${titlebar}.add{
    type = "label",
    name = ${luaString(titleNode.id)},
    caption = ${luaString(titleNode.caption)},
${titleAddOptionsBlock}    style = ${luaString(titleNode.style)}
  }
  ${title}.style.top_margin = ${titleNode.styleReference.topMargin}
  ${title}.style.bottom_padding = ${titleNode.styleReference.bottomPadding}
  ${title}.style.vertically_stretchable = ${titleNode.styleReference.verticallyStretchable}
  ${title}.style.horizontally_squashable = ${titleNode.styleReference.horizontallySquashable}
  ${title}.drag_target = ${frame}

  local ${dragHandle} = ${titlebar}.add{
    type = "empty-widget",
    name = ${luaString(root.children[0].children[1].id)},
    style = ${luaString(dragNode.style)}
  }
  ${dragHandle}.style.left_margin = ${dragNode.styleReference.leftMargin}
  ${dragHandle}.style.right_margin = ${dragNode.styleReference.rightMargin}
  ${dragHandle}.style.height = ${dragNode.referenceSize.height}
  ${dragHandle}.style.horizontally_stretchable = ${dragNode.styleReference.horizontallyStretchable}
  ${dragHandle}.style.vertically_stretchable = ${dragNode.styleReference.verticallyStretchable}
  ${dragHandle}.drag_target = ${frame}

  local ${body} = ${frame}.add{
    type = "flow",
    name = ${luaString(bodyNode.id)},
    direction = ${luaString(bodyNode.direction)},
    style = ${luaString(bodyNode.style)}
  }
${bodyStyleLines.join("\n")}
${bodyChildLines ? `\n${bodyChildLines}` : ""}

  return ${frame}
end

return build_gui
`;
}
