import {
  getExcelWorkbookBuffer,
  getPowerPointPresentationBuffer,
  getWordDocumentBuffer,
} from "./office";

export type CreationCategoryId = "notes" | "office" | "developer";

export type CreationActionId =
  | "markdown"
  | "image"
  | "clipboardMarkdown"
  | "word"
  | "excel"
  | "powerpoint"
  | "text"
  | "json"
  | "csv"
  | "html";

export type ImageFormat = "png" | "jpg";

export interface CreationCategory {
  id: CreationCategoryId;
  title: string;
}

export interface CreationActionSpec {
  id: CreationActionId;
  title: string;
  extension: string;
  defaultName: string;
  description: string;
  category: CreationCategoryId;
  keywords: string[];
  isTextBased: boolean;
}

export const CREATION_CATEGORIES: readonly CreationCategory[] = [
  { id: "notes", title: "Notes & Clipboard" },
  { id: "office", title: "Microsoft Office" },
  { id: "developer", title: "Text & Code" },
];

/**
 * Exact New Here action order: Markdown first, Image from Clipboard second.
 */
export const CREATION_ACTIONS: readonly CreationActionSpec[] = [
  {
    id: "markdown",
    title: "Markdown",
    extension: "md",
    defaultName: "Untitled",
    description: "A blank .md file, ready for your notes.",
    category: "notes",
    keywords: ["md", "note", "notes", "readme", "obsidian", "markdown"],
    isTextBased: true,
  },
  {
    id: "image",
    title: "Image from Clipboard",
    extension: "png",
    defaultName: "Clipboard Image",
    description: "Save the copied image as PNG or JPEG.",
    category: "notes",
    keywords: [
      "picture",
      "photo",
      "screenshot",
      "png",
      "jpeg",
      "jpg",
      "paste",
      "clipboard",
    ],
    isTextBased: false,
  },
  {
    id: "clipboardMarkdown",
    title: "Markdown from Clipboard",
    extension: "md",
    defaultName: "Clipboard Note",
    description: "Save copied text directly to a .md file.",
    category: "notes",
    keywords: ["paste", "clipboard", "text", "note", "md", "markdown"],
    isTextBased: true,
  },
  {
    id: "word",
    title: "Word Document",
    extension: "docx",
    defaultName: "Untitled Document",
    description: "A blank document, ready to write.",
    category: "office",
    keywords: [
      "docx",
      "doc",
      "microsoft",
      "office",
      "writing",
      "document",
      "word",
    ],
    isTextBased: false,
  },
  {
    id: "excel",
    title: "Excel Workbook",
    extension: "xlsx",
    defaultName: "Untitled Workbook",
    description: "A fresh workbook with one empty sheet.",
    category: "office",
    keywords: [
      "xlsx",
      "xls",
      "microsoft",
      "office",
      "spreadsheet",
      "cells",
      "table",
      "sheet",
      "excel",
    ],
    isTextBased: false,
  },
  {
    id: "powerpoint",
    title: "PowerPoint Presentation",
    extension: "pptx",
    defaultName: "Untitled Presentation",
    description: "A widescreen presentation with one blank slide.",
    category: "office",
    keywords: [
      "pptx",
      "ppt",
      "microsoft",
      "office",
      "slides",
      "deck",
      "presentation",
      "powerpoint",
    ],
    isTextBased: false,
  },
  {
    id: "text",
    title: "Plain Text",
    extension: "txt",
    defaultName: "Untitled",
    description: "An empty .txt document.",
    category: "developer",
    keywords: ["txt", "text", "plain", "note"],
    isTextBased: true,
  },
  {
    id: "json",
    title: "JSON",
    extension: "json",
    defaultName: "Untitled",
    description: "A valid JSON object to build on.",
    category: "developer",
    keywords: ["json", "data", "config", "object"],
    isTextBased: true,
  },
  {
    id: "csv",
    title: "CSV",
    extension: "csv",
    defaultName: "Untitled",
    description: "A blank comma-separated values file.",
    category: "developer",
    keywords: ["csv", "table", "comma", "spreadsheet", "data"],
    isTextBased: true,
  },
  {
    id: "html",
    title: "HTML",
    extension: "html",
    defaultName: "Untitled",
    description: "A minimal HTML page with a title and body.",
    category: "developer",
    keywords: ["html", "htm", "web", "page", "markup"],
    isTextBased: true,
  },
];

export function getActionSpec(id: CreationActionId): CreationActionSpec {
  const found = CREATION_ACTIONS.find((action) => action.id === id);
  if (!found) {
    throw new Error(`Unknown creation action: ${id}`);
  }
  return found;
}

export function getEffectiveExtension(
  action: CreationActionSpec,
  imageFormat: ImageFormat,
): string {
  return action.id === "image" ? imageFormat : action.extension;
}

export function matchesActionQuery(
  action: CreationActionSpec,
  query: string,
): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;
  const categoryTitle =
    CREATION_CATEGORIES.find((c) => c.id === action.category)?.title ?? "";
  const haystack =
    `${action.title} .${action.extension} ${action.description} ${categoryTitle} ${action.keywords.join(" ")}`.toLowerCase();
  return trimmed
    .toLowerCase()
    .split(/\s+/)
    .every((token) => haystack.includes(token));
}

export function getStaticActionContents(
  actionId: CreationActionId,
  clipboardText?: string,
): Buffer {
  switch (actionId) {
    case "image":
      throw new Error(
        "There is no image on the clipboard. Copy an image or take a screenshot to the clipboard, then try again.",
      );
    case "word":
      return getWordDocumentBuffer();
    case "excel":
      return getExcelWorkbookBuffer();
    case "powerpoint":
      return getPowerPointPresentationBuffer();
    case "clipboardMarkdown":
      if (!clipboardText || clipboardText.length === 0) {
        throw new Error(
          "There is no text on the clipboard. Copy some text, then try again.",
        );
      }
      return Buffer.from(clipboardText, "utf8");
    case "json":
      return Buffer.from("{}\n", "utf8");
    case "html":
      return Buffer.from(
        `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Untitled</title>\n</head>\n<body>\n\n</body>\n</html>\n`,
        "utf8",
      );
    case "markdown":
    case "text":
    case "csv":
      return Buffer.alloc(0);
  }
}
