import { convertToExcalidrawElements } from "@excalidraw/element";
import type { RenderEnvironment } from "@excalidraw/element";

/** heuristically checks whether the text may be a mermaid diagram definition */
export const isMaybeMermaidDefinition = (text: string) => {
  const chartTypes = [
    "flowchart",
    "graph",
    "sequenceDiagram",
    "classDiagram",
    "stateDiagram",
    "stateDiagram-v2",
    "erDiagram",
    "journey",
    "gantt",
    "pie",
    "quadrantChart",
    "requirementDiagram",
    "gitGraph",
    "C4Context",
    "mindmap",
    "timeline",
    "zenuml",
    "sankey",
    "xychart",
    "block",
  ];

  const re = new RegExp(
    `^(?:%%{.*?}%%[\\s\\n]*)?\\b(?:${chartTypes
      .map((x) => `\\s*${x}(-beta)?`)
      .join("|")})\\b`,
  );

  return re.test(text.trim());
};


/** The original clipboard Mermaid conversion, shared across framework hosts. */
export async function parseMermaidClipboard(text: string, renderEnvironment?: RenderEnvironment) {
  if (!isMaybeMermaidDefinition(text)) return null;
  try {
    const api = await import("@excalidraw/mermaid-to-excalidraw");
    const { elements: skeletonElements, files = {} } = await api.parseMermaidToExcalidraw(text);
    return {
      elements: convertToExcalidrawElements(skeletonElements, { regenerateIds: true, renderEnvironment }),
      files,
    };
  } catch (err: any) {
    console.warn(`parsing pasted text as mermaid definition failed: ${err.message}`);
    return null;
  }
}
