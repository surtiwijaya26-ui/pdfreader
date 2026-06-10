/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TextOverlay {
  id: string;
  type: "text";
  text: string;
  x: number; // percentage coordinate 0-100 on canvas
  y: number; // percentage coordinate 0-100 on canvas
  fontSize: number; // in pixels visually
  color: string; // hex
  bgColor: string; // hex or "transparent"
  isBold: boolean;
  isItalic: boolean;
  opacity: number; // 0-1
}

export interface ImageOverlay {
  id: string;
  type: "image";
  src: string; // base64 payload or public URL
  x: number; // percentage coordinate
  y: number; // percentage coordinate
  width: number; // percentage width
  height: number; // percentage height
  opacity: number; // 0-1
}

export interface ShapeOverlay {
  id: string;
  type: "shape";
  shapeType: "rectangle" | "circle";
  x: number;
  y: number;
  width: number;
  height: number;
  color: string; // fill hex
  borderColor: string; // border hex
  borderWidth: number; // in pixels
  opacity: number; // opacity 0-1 (can be 0.4 for highlighter markers!)
}

export type CanvasOverlay = TextOverlay | ImageOverlay | ShapeOverlay;

export interface PageModification {
  pageIndex: number; // 0-indexed
  rotation: number; // 0, 90, 180, 270 degrees
  isDeleted: boolean;
  // Overrides or add-ons specific to this page
  overlays: CanvasOverlay[];
  drawingBase64: string | null; //transparent PNG overlay representing scribbles
}

// Menu Tabs
export type ActiveTab = 
  | "edit" 
  | "merge" 
  | "split" 
  | "image-to-pdf" 
  | "organize" 
  | "watermark" 
  | "ai-assistant"
  | "metadata";
