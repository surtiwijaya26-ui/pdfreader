import React, { useState, useEffect, useRef } from "react";
import { 
  Upload, 
  Trash2, 
  FileText, 
  RotateCw, 
  ChevronLeft, 
  ChevronRight, 
  Type as FontIcon, 
  Check,
  Download, 
  Image as ImageIcon, 
  Square, 
  Brush, 
  MousePointer, 
  Plus, 
  PlusCircle, 
  FileDown, 
  ZoomIn, 
  ZoomOut,
  PenTool,
  RotateCcw
} from "lucide-react";
import { PDFDocument, rgb, degrees, StandardFonts } from "pdf-lib";
import { CanvasOverlay, PageModification } from "../types";

// CDN URLs for PDFJS
const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js";
const PDFJS_WORKER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";

export default function PDFVisualEditor() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pagesCount, setPagesCount] = useState<number>(0);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.2);
  const [activeTool, setActiveTool] = useState<"pointer" | "text" | "shape" | "brush" | "signature">("pointer");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  // Visual modifications database indexed by pageIndex
  const [pageMods, setPageMods] = useState<Record<number, PageModification>>({});
  
  // Selected Overlay for editing
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  
  // Brush configuration
  const [brushColor, setBrushColor] = useState<string>("#EF4444"); // Red Default
  const [brushSize, setBrushSize] = useState<number>(4);
  const [brushMode, setBrushMode] = useState<"draw" | "erase">("draw");

  // Signature drawing pad modal state
  const [showSigModal, setShowSigModal] = useState<boolean>(false);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingSig, setIsDrawingSig] = useState<boolean>(false);

  // References
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Load PDFJS dynamically
  useEffect(() => {
    const script = document.createElement("script");
    script.src = PDFJS_CDN;
    script.async = true;
    script.onload = () => {
      const pdfjs = (window as any).pdfjsLib;
      pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      console.log("PDFJS Loaded successfully");
    };
    document.head.appendChild(script);
  }, []);

  // Set up Drawing Brush Canvas when switching page or tool
  useEffect(() => {
    initBrushCanvas();
  }, [currentPageIndex, activeTool, zoom]);

  const initBrushCanvas = () => {
    const drawCanvas = drawCanvasRef.current;
    if (!drawCanvas) return;
    const ctx = drawCanvas.getContext("2d");
    if (!ctx) return;

    // Clear and restore drawing if page changes
    ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    
    const existingMod = pageMods[currentPageIndex];
    if (existingMod && existingMod.drawingBase64) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, drawCanvas.width, drawCanvas.height);
      };
      img.src = existingMod.drawingBase64;
    }
  };

  // Convert Hex to PDF-Lib color format {r, g, b} normalized to 0-1
  const hexToPdfColor = (hex: string) => {
    let clean = hex.replace("#", "");
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    return rgb(r, g, b);
  };

  // Trigger loading PDF
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      loadPDF(e.target.files[0]);
    }
  };

  const loadPDF = async (file: File) => {
    setIsLoading(true);
    setPdfFile(file);
    setSelectedOverlayId(null);
    setPageMods({});
    
    try {
      const pdfjs = (window as any).pdfjsLib;
      if (!pdfjs) {
        alert("Pustaka PDFJS masih dimuat. Silakan tunggu sebentar dan coba lagi.");
        setIsLoading(false);
        return;
      }

      const fileArrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: fileArrayBuffer });
      const doc = await loadingTask.promise;
      
      setPdfDoc(doc);
      setPagesCount(doc.numPages);
      setCurrentPageIndex(0);
      setIsLoading(false);
    } catch (error) {
      console.error("Error loading PDF:", error);
      alert("Gagal membaca file PDF ini. Pastikan file tidak rusak.");
      setIsLoading(false);
    }
  };

  // Render current PDF page back onto background Canvas
  useEffect(() => {
    if (!pdfDoc) return;
    renderPage(currentPageIndex);
  }, [pdfDoc, currentPageIndex, zoom]);

  const renderPage = async (pageIdx: number) => {
    try {
      const page = await pdfDoc.getPage(pageIdx + 1);
      const canvas = canvasRef.current;
      if (!canvas) return;

      const viewport = page.getViewport({ scale: zoom });
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const renderContext = {
        canvasContext: ctx,
        viewport: viewport
      };

      await page.render(renderContext).promise;

      // Adjust annotation drawing canvas size to match PDF rendering canvas size exactly
      const drawCanvas = drawCanvasRef.current;
      if (drawCanvas) {
        drawCanvas.width = viewport.width;
        drawCanvas.height = viewport.height;
        // Restore drawing immediately after size change
        initBrushCanvas();
      }
    } catch (error) {
      console.error("Error rendering page:", error);
    }
  };

  // Add standard overlay elements (Text, Shape, Images, Stamp)
  const addTextOverlay = () => {
    const id = "text_" + Math.random().toString(36).substring(2, 9);
    const newText: CanvasOverlay = {
      id,
      type: "text",
      text: "Ketik teks di sini...",
      x: 35, // centered relative percent
      y: 45,
      fontSize: 18,
      color: "#000000",
      bgColor: "transparent",
      isBold: false,
      isItalic: false,
      opacity: 1
    };

    updateModsWithOverlay(newText);
    setSelectedOverlayId(id);
    setActiveTool("pointer");
  };

  const addShapeOverlay = (shape: "rectangle" | "circle") => {
    const id = "shape_" + Math.random().toString(36).substring(2, 9);
    const newShape: CanvasOverlay = {
      id,
      type: "shape",
      shapeType: shape,
      x: 40,
      y: 40,
      width: 25,
      height: 12,
      color: shape === "rectangle" ? "#FFFF00" : "#EF4444", // Yellow highlighting rect or red circle
      borderColor: "#B45309",
      borderWidth: 0,
      opacity: shape === "rectangle" ? 0.35 : 1 // Translucent highlighter by default for rectangle
    };

    updateModsWithOverlay(newShape);
    setSelectedOverlayId(id);
    setActiveTool("pointer");
  };

  const updateModsWithOverlay = (overlay: CanvasOverlay) => {
    setPageMods(prev => {
      const currentMod = prev[currentPageIndex] || {
        pageIndex: currentPageIndex,
        rotation: 0,
        isDeleted: false,
        overlays: [],
        drawingBase64: null
      };
      
      return {
        ...prev,
        [currentPageIndex]: {
          ...currentMod,
          overlays: [...currentMod.overlays, overlay]
        }
      };
    });
  };

  // Update specific values of selected overlay
  const updateSelectedOverlay = (updates: Partial<CanvasOverlay>) => {
    if (!selectedOverlayId) return;
    setPageMods(prev => {
      const currentMod = prev[currentPageIndex];
      if (!currentMod) return prev;

      const updatedOverlays = currentMod.overlays.map(item => {
        if (item.id === selectedOverlayId) {
          return { ...item, ...updates } as CanvasOverlay;
        }
        return item;
      });

      return {
        ...prev,
        [currentPageIndex]: {
          ...currentMod,
          overlays: updatedOverlays
        }
      };
    });
  };

  // Delete overlay
  const deleteOverlay = (id: string) => {
    setPageMods(prev => {
      const currentMod = prev[currentPageIndex];
      if (!currentMod) return prev;
      
      const filtered = currentMod.overlays.filter(item => item.id !== id);
      return {
        ...prev,
        [currentPageIndex]: {
          ...currentMod,
          overlays: filtered
        }
      };
    });
    if (selectedOverlayId === id) {
      setSelectedOverlayId(null);
    }
  };

  // Drag and Drop Logic inside Canvas
  const [dragState, setDragState] = useState<{
    id: string;
    startX: number;
    startY: number;
    startElemX: number;
    startElemY: number;
    isResizing?: boolean;
    startWidth?: number;
    startHeight?: number;
  } | null>(null);

  const startDrag = (e: React.MouseEvent, overlay: CanvasOverlay, isResizing = false) => {
    e.stopPropagation();
    e.preventDefault();

    const container = containerRef.current;
    if (!container) return;

    setSelectedOverlayId(overlay.id);

    const rect = container.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    setDragState({
      id: overlay.id,
      startX: currentX,
      startY: currentY,
      startElemX: overlay.x,
      startElemY: overlay.y,
      isResizing,
      startWidth: (overlay as any).width || 0,
      startHeight: (overlay as any).height || 0
    });
  };

  const onDragMove = (e: React.MouseEvent) => {
    if (!dragState) return;
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    const deltaX = currentX - dragState.startX;
    const deltaY = currentY - dragState.startY;

    // Convert pixel delta back to relative percentages based on target width/height
    const percentDeltaX = (deltaX / rect.width) * 100;
    const percentDeltaY = (deltaY / rect.height) * 100;

    setPageMods(prev => {
      const currentMod = prev[currentPageIndex];
      if (!currentMod) return prev;

      const updatedOverlays = currentMod.overlays.map(item => {
        if (item.id === dragState.id) {
          if (dragState.isResizing) {
            // Adjust dimensions
            const newW = Math.max(5, (dragState.startWidth || 0) + percentDeltaX);
            const newH = Math.max(3, (dragState.startHeight || 0) + percentDeltaY);
            return {
              ...item,
              width: newW,
              height: newH
            } as any;
          } else {
            // Adjust position
            const newX = Math.min(95, Math.max(0, dragState.startElemX + percentDeltaX));
            const newY = Math.min(95, Math.max(0, dragState.startElemY + percentDeltaY));
            return {
              ...item,
              x: newX,
              y: newY
            } as any;
          }
        }
        return item;
      });

      return {
        ...prev,
        [currentPageIndex]: {
          ...currentMod,
          overlays: updatedOverlays
        }
      };
    });
  };

  const endDrag = () => {
    setDragState(null);
  };

  // Drawing Brush Engine overlay
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [lastDrawCoords, setLastDrawCoords] = useState<{ x: number; y: number } | null>(null);

  const startDraw = (e: React.MouseEvent) => {
    if (activeTool !== "brush") return;
    const drawCanvas = drawCanvasRef.current;
    if (!drawCanvas) return;

    const rect = drawCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    setLastDrawCoords({ x, y });
  };

  const handleDrawMove = (e: React.MouseEvent) => {
    if (!isDrawing || !lastDrawCoords || activeTool !== "brush") return;
    const drawCanvas = drawCanvasRef.current;
    if (!drawCanvas) return;
    const ctx = drawCanvas.getContext("2d");
    if (!ctx) return;

    const rect = drawCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(lastDrawCoords.x, lastDrawCoords.y);
    ctx.lineTo(x, y);

    if (brushMode === "draw") {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    } else {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = brushSize * 2;
    }
    
    ctx.stroke();
    setLastDrawCoords({ x, y });
  };

  const endDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    setLastDrawCoords(null);

    // Save annotation to page modifications state immediately
    const drawCanvas = drawCanvasRef.current;
    if (!drawCanvas) return;

    const base64 = drawCanvas.toDataURL("image/png");

    setPageMods(prev => {
      const currentMod = prev[currentPageIndex] || {
        pageIndex: currentPageIndex,
        rotation: 0,
        isDeleted: false,
        overlays: [],
        drawingBase64: null
      };

      return {
        ...prev,
        [currentPageIndex]: {
          ...currentMod,
          drawingBase64: base64
        }
      };
    });
  };

  // Clear Brush drawings on the current page
  const clearCurrentDrawing = () => {
    const drawCanvas = drawCanvasRef.current;
    if (!drawCanvas) return;
    const ctx = drawCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);

    setPageMods(prev => {
      const currentMod = prev[currentPageIndex];
      if (!currentMod) return prev;
      return {
        ...prev,
        [currentPageIndex]: {
          ...currentMod,
          drawingBase64: null
        }
      };
    });
  };

  // Drag-and-drop file upload handlers
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === "application/pdf") {
        loadPDF(file);
      } else {
        alert("File harus berformat PDF.");
      }
    }
  };

  // Interactive Digital Signature Drawer actions
  const startSigDraw = (e: React.MouseEvent) => {
    const sigCanvas = sigCanvasRef.current;
    if (!sigCanvas) return;
    const rect = sigCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawingSig(true);
    const ctx = sigCanvas.getContext("2d");
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const moveSigDraw = (e: React.MouseEvent) => {
    if (!isDrawingSig) return;
    const sigCanvas = sigCanvasRef.current;
    if (!sigCanvas) return;
    const ctx = sigCanvas.getContext("2d");
    if (!ctx) return;

    const rect = sigCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.strokeStyle = "#1E293B"; // Dark ink color
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const endSigDraw = () => {
    setIsDrawingSig(false);
  };

  const clearSignature = () => {
    const sigCanvas = sigCanvasRef.current;
    if (!sigCanvas) return;
    const ctx = sigCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
  };

  const insertSignatureOverlay = () => {
    const sigCanvas = sigCanvasRef.current;
    if (!sigCanvas) return;

    // Check if empty canvas by pixel scan (simple transparent detection)
    const base64 = sigCanvas.toDataURL("image/png");
    
    const id = "sig_" + Math.random().toString(36).substring(2, 9);
    const newSignature: CanvasOverlay = {
      id,
      type: "image",
      src: base64,
      x: 35,
      y: 50,
      width: 30,
      height: 15,
      opacity: 1
    };

    updateModsWithOverlay(newSignature);
    setSelectedOverlayId(id);
    setShowSigModal(false);
    setActiveTool("pointer");
  };

  // Signature image file upload
  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target && event.target.result) {
          const base64 = event.target.result as string;
          const id = "sig_" + Math.random().toString(36).substring(2, 9);
          const newSignature: CanvasOverlay = {
            id,
            type: "image",
            src: base64,
            x: 35,
            y: 50,
            width: 30,
            height: 15,
            opacity: 1
          };
          updateModsWithOverlay(newSignature);
          setSelectedOverlayId(id);
          setActiveTool("pointer");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // NATIVE BUILD & RECOMPILATION BACK TO NATIVE PDF USING PDF-LIB
  const exportFinalPDF = async () => {
    if (!pdfFile) return;
    setIsLoading(true);

    try {
      // 1. Read existing PDF bytes
      const arrayBuffer = await pdfFile.arrayBuffer();
      const existingPdfDoc = await PDFDocument.load(arrayBuffer);
      
      // 2. Create target final PDF Doc
      const finalPdfDoc = await PDFDocument.create();
      const helveticaFont = await finalPdfDoc.embedFont(StandardFonts.Helvetica);
      const helveticaBold = await finalPdfDoc.embedFont(StandardFonts.HelveticaBold);

      // 3. Process each page sequentially
      const totalPagesExisted = existingPdfDoc.getPageCount();
      
      for (let i = 0; i < totalPagesExisted; i++) {
        const mod = pageMods[i] || {
          pageIndex: i,
          rotation: 0,
          isDeleted: false,
          overlays: [],
          drawingBase64: null
        };

        // Skip if page deleted
        if (mod.isDeleted) continue;

        // Copy source page
        const [copiedPage] = await finalPdfDoc.copyPages(existingPdfDoc, [i]);
        finalPdfDoc.addPage(copiedPage);

        const lastAddedIdx = finalPdfDoc.getPageCount() - 1;
        const page = finalPdfDoc.getPages()[lastAddedIdx];
        const { width, height } = page.getSize();

        // Rotate page if specified
        if (mod.rotation) {
          page.setRotation(degrees(mod.rotation));
        }

        // Draw brush drawings (freehand translucent canvas overlay layer)
        if (mod.drawingBase64) {
          const embeddedPng = await finalPdfDoc.embedPng(mod.drawingBase64);
          page.drawImage(embeddedPng, {
            x: 0,
            y: 0,
            width: width,
            height: height
          });
        }

        // Draw individual overlay elements (Text, Shape Highlights, custom Signatures)
        for (const overlay of mod.overlays) {
          if (overlay.type === "text") {
            const pdfFontSize = (overlay.fontSize / 550) * height; // normalize to dynamic baseline standard
            const pdfX = (overlay.x / 100) * width;
            // PDF-Lib uses bottom-up Y grid. Map screen top-left relative Y
            const pdfY = height - ((overlay.y / 100) * height) - pdfFontSize;

            // Optional text background color
            if (overlay.bgColor !== "transparent") {
              const bgW = (overlay.text.length * overlay.fontSize * 0.6) / 550 * width; // approximate string length bound
              page.drawRectangle({
                x: pdfX - 4,
                y: pdfY - 4,
                width: bgW + 8,
                height: pdfFontSize + 8,
                color: hexToPdfColor(overlay.bgColor),
                opacity: overlay.opacity
              });
            }

            page.drawText(overlay.text, {
              x: pdfX,
              y: pdfY,
              size: pdfFontSize,
              font: overlay.isBold ? helveticaBold : helveticaFont,
              color: hexToPdfColor(overlay.color),
              opacity: overlay.opacity
            });
          } else if (overlay.type === "image") {
            // Embedded Custom Stamp / Signature Uploads
            try {
              const resBytes = await fetch(overlay.src).then(res => res.arrayBuffer());
              const embeddedImg = overlay.src.includes("image/png")
                ? await finalPdfDoc.embedPng(resBytes)
                : await finalPdfDoc.embedJpg(resBytes);

              const pdfX = (overlay.x / 100) * width;
              const pdfW = (overlay.width / 100) * width;
              const pdfH = (overlay.height / 100) * height;
              const pdfY = height - ((overlay.y / 100) * height) - pdfH;

              page.drawImage(embeddedImg, {
                x: pdfX,
                y: pdfY,
                width: pdfW,
                height: pdfH,
                opacity: overlay.opacity
              });
            } catch (imageErr) {
              console.error("Gagal menggambar gambar tanda tangan di halaman PDF:", imageErr);
            }
          } else if (overlay.type === "shape") {
            // Highlights & Censor Blocks
            const pdfX = (overlay.x / 100) * width;
            const pdfW = (overlay.width / 100) * width;
            const pdfH = (overlay.height / 100) * height;
            const pdfY = height - ((overlay.y / 100) * height) - pdfH;

            if (overlay.shapeType === "rectangle") {
              page.drawRectangle({
                x: pdfX,
                y: pdfY,
                width: pdfW,
                height: pdfH,
                color: hexToPdfColor(overlay.color),
                borderWidth: overlay.borderWidth,
                borderColor: overlay.borderColor ? hexToPdfColor(overlay.borderColor) : undefined,
                opacity: overlay.opacity
              });
            } else {
              // Circle
              page.drawCircle({
                x: pdfX + pdfW / 2,
                y: pdfY + pdfH / 2,
                size: pdfW / 2,
                color: hexToPdfColor(overlay.color),
                borderWidth: overlay.borderWidth,
                borderColor: overlay.borderColor ? hexToPdfColor(overlay.borderColor) : undefined,
                opacity: overlay.opacity
              });
            }
          }
        }
      }

      // Save PDF bytes
      const finalPdfBytes = await finalPdfDoc.save();
      const blob = new Blob([finalPdfBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);
      
      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Edited]_${pdfFile.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsLoading(false);
    } catch (saveError) {
      console.error("Error creating output PDF with PDF-Lib:", saveError);
      alert("Gagal menyimpan perubahan PDF. Silakan periksa kembali berkas asli Anda.");
      setIsLoading(false);
    }
  };

  const selectedOverlay = pageMods[currentPageIndex]?.overlays.find(item => item.id === selectedOverlayId);

  return (
    <div className="flex flex-col flex-1 h-[calc(100vh-4rem)] bg-slate-100 overflow-hidden leading-snug">
      
      {/* 1. Drag and Drop Upload Area (If no PDF loaded) */}
      {!pdfFile && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-lg mx-auto w-full">
          <div 
            onDragOver={onDragOver}
            onDrop={onDrop}
            className="w-full bg-white rounded-2xl border-4 border-dashed border-slate-300 p-12 text-center hover:border-indigo-500 transition-colors duration-200 shadow-xl flex flex-col items-center cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="h-16 w-16 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mb-6 shadow-sm">
              <Upload className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Unggah PDF Anda</h3>
            <p className="text-sm text-slate-500 mb-6 max-w-xs">
              Seret dan lepas file PDF Anda di sini, atau klik untuk menelusuri komputer Anda.
            </p>
            <button className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 shadow-md">
              Pilih Berkas PDF
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange}
              accept="application/pdf"
              className="hidden" 
            />
          </div>
        </div>
      )}

      {/* 2. Main Workspace Layout (If PDF loaded) */}
      {pdfFile && (
        <div className="flex-1 flex overflow-hidden">
          
          {/* A. Left Thumbnails Sidebar & Page Nav */}
          <div className="w-48 bg-slate-900 border-r border-slate-800 overflow-y-auto hidden md:flex flex-col p-3 space-y-3.5 scrollbar-thin">
            <h4 className="text-xs uppercase font-mono tracking-wider text-slate-400 font-bold px-1.5 flex items-center justify-between">
              <span>Halaman ({pagesCount})</span>
              <FileDown className="h-3.5 w-3.5 animate-pulse" />
            </h4>
            
            <div className="space-y-2.5">
              {Array.from({ length: pagesCount }).map((_, idx) => {
                const isSelected = currentPageIndex === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      setCurrentPageIndex(idx);
                      setSelectedOverlayId(null);
                    }}
                    className={`w-full text-left p-1 rounded-lg transition-all duration-150 relative ${
                      isSelected 
                        ? "ring-2 ring-indigo-500 bg-indigo-900/40" 
                        : "bg-slate-800 hover:bg-slate-750"
                    }`}
                  >
                    <div className="aspect-[3/4] bg-slate-950 flex flex-col items-center justify-center rounded border border-slate-700 shadow-md overflow-hidden relative">
                      <span className="text-xxs font-mono text-slate-400 absolute top-1 left-1.5 font-bold">#{idx + 1}</span>
                      <FileText className="h-8 w-8 text-slate-500" />
                    </div>
                    <div className="text-center text-slate-300 text-xxs mt-1.5 font-bold">
                      Halaman {idx + 1}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* B. Central Interactive Workspace */}
          <div className="flex-1 flex flex-col items-center overflow-hidden">
            
            {/* Top Editor Control Toolbar */}
            <div className="w-full bg-white border-b border-slate-350 px-4 py-2 flex.wrap justify-between items-center flex gap-2 shadow-sm shrink-0">
              
              {/* Tool Selector Buttons Group */}
              <div className="flex items-center space-x-1.5">
                <button
                  id="tool-pointer"
                  onClick={() => { setActiveTool("pointer"); setSelectedOverlayId(null); }}
                  className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all outline-none ${
                    activeTool === "pointer" 
                      ? "bg-indigo-600 text-white shadow-sm" 
                      : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                  }`}
                  title="Pilih & Seret Elemen"
                >
                  <MousePointer className="h-4 w-4" />
                  <span className="hidden sm:inline">Pilih</span>
                </button>

                <button
                  id="tool-text"
                  onClick={addTextOverlay}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
                  title="Tambahkan Teks Baru"
                >
                  <FontIcon className="h-4 w-4 text-indigo-500" />
                  <span className="hidden sm:inline">+ Teks</span>
                </button>

                <button
                  id="tool-rect"
                  onClick={() => addShapeOverlay("rectangle")}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
                  title="Blok Highlight Transparan"
                >
                  <Square className="h-4 w-4 text-yellow-500 fill-yellow-500/20" />
                  <span className="hidden sm:inline">+ Stabilo</span>
                </button>

                <button
                  id="tool-brush"
                  onClick={() => { setActiveTool("brush"); setSelectedOverlayId(null); }}
                  className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all outline-none ${
                    activeTool === "brush" 
                      ? "bg-indigo-600 text-white shadow-sm" 
                      : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                  }`}
                  title="Coret / Garis Bebas"
                >
                  <Brush className="h-4 w-4 text-red-500" />
                  <span className="hidden sm:inline">Coret</span>
                </button>

                <button
                  id="tool-sig"
                  onClick={() => setShowSigModal(true)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
                  title="Gambar & Buat Tanda Tangan"
                >
                  <PenTool className="h-4 w-4 text-emerald-500" />
                  <span className="hidden sm:inline">+ Ttd</span>
                </button>
              </div>

              {/* View Control Group */}
              <div className="flex items-center space-x-1.5">
                <button 
                  onClick={() => setZoom(Math.max(0.6, zoom - 0.2))}
                  className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-300"
                  title="Perkecil"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono font-bold text-slate-600 min-w-10 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button 
                  onClick={() => setZoom(Math.min(2.5, zoom + 0.2))}
                  className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-300"
                  title="Perbesar"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>

              {/* Action Button */}
              <button 
                onClick={exportFinalPDF}
                disabled={isLoading}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white rounded-lg text-xs font-bold flex items-center gap-2 shadow transition-all duration-150 shrink-0 cursor-pointer"
              >
                {isLoading ? (
                  <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>Unduh Hasil Edit (PDF)</span>
              </button>
            </div>

            {/* Brush Settings Sub-bar (shows only when brush active) */}
            {activeTool === "brush" && (
              <div className="w-full bg-slate-50 border-b border-slate-300 px-4 py-2 flex items-center justify-between gap-4 animate-fadeIn shrink-0">
                <div className="flex items-center space-x-3 text-xs">
                  <span className="font-bold text-slate-600">Mode Kuas:</span>
                  <div className="flex border border-slate-300 rounded overflow-hidden">
                    <button 
                      onClick={() => setBrushMode("draw")}
                      className={`px-3 py-1 ${brushMode === "draw" ? "bg-slate-700 text-white" : "bg-white text-slate-600"}`}
                    >
                      Menggambar
                    </button>
                    <button 
                      onClick={() => setBrushMode("erase")}
                      className={`px-3 py-1 ${brushMode === "erase" ? "bg-slate-705 text-white" : "bg-white text-slate-600"}`}
                    >
                      Peghapus coretan
                    </button>
                  </div>
                </div>

                {brushMode === "draw" && (
                  <div className="flex items-center space-x-3 text-xs">
                    <span className="font-bold text-slate-600">Pilih Warna:</span>
                    <div className="flex items-center space-x-1.5">
                      {["#000000", "#EF4444", "#3B82F6", "#10B981", "#EAB308"].map((colorHex) => (
                        <button
                          key={colorHex}
                          onClick={() => setBrushColor(colorHex)}
                          style={{ backgroundColor: colorHex }}
                          className={`w-5 h-5 rounded-full border-2 transition-all ${
                            brushColor === colorHex ? "border-slate-800 scale-125" : "border-transparent"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center space-x-2 text-xs">
                  <span className="font-bold text-slate-600">Ketebalan: {brushSize}px</span>
                  <input 
                    type="range" 
                    min="1" 
                    max="18" 
                    value={brushSize} 
                    onChange={(e) => setBrushSize(parseInt(e.target.value))}
                    className="w-24 accent-indigo-600" 
                  />
                  <button 
                    onClick={clearCurrentDrawing}
                    className="p-1 px-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xxs font-bold flex items-center gap-1 ml-4 border border-red-200"
                  >
                    Hapus Semua Coretan Page Ini
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Page Navigator Header (shows on smaller screens) */}
            <div className="md:hidden w-full bg-slate-900 text-white px-4 py-2 flex items-center justify-between border-b border-slate-800 shrink-0">
              <button 
                onClick={() => setCurrentPageIndex(p => Math.max(0, p - 1))}
                disabled={currentPageIndex === 0}
                className="p-1.5 bg-slate-800 rounded disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold font-mono">
                Halaman {currentPageIndex + 1} dari {pagesCount}
              </span>
              <button 
                onClick={() => setCurrentPageIndex(p => Math.min(pagesCount - 1, p + 1))}
                disabled={currentPageIndex === pagesCount - 1}
                className="p-1.5 bg-slate-800 rounded disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Core Interactive Frame Canvas CanvasContainer */}
            <div className="flex-1 w-full bg-slate-100 overflow-auto flex items-center justify-center p-6 relative">
              
              {/* Box frame constraint mimicking PDF */}
              <div 
                ref={containerRef}
                className="relative bg-white shadow-2xl rounded-sm select-none"
                style={{
                  width: canvasRef.current ? `${canvasRef.current.width}px` : "auto",
                  style: { contentVisibility: "auto" }
                }}
                onMouseMove={onDragMove}
                onMouseUp={endDrag}
                onMouseLeave={endDrag}
              >
                
                {/* 1. PDF.js Rendered Background image canvas */}
                <canvas 
                  ref={canvasRef} 
                  className="block rounded-sm pointer-events-none" 
                />

                {/* 2. Layer brush sketch drawing and highlighting canvas */}
                <canvas
                  ref={drawCanvasRef}
                  onMouseDown={startDraw}
                  onMouseMove={handleDrawMove}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  className={`absolute inset-0 z-10 w-full h-full ${
                    activeTool === "brush" ? "cursor-pencil" : "pointer-events-none"
                  }`}
                />

                {/* 3. Drag and drop floating layered element overlays */}
                {pageMods[currentPageIndex]?.overlays.map((overlay) => {
                  const isSelected = selectedOverlayId === overlay.id;
                  
                  return (
                    <div
                      key={overlay.id}
                      className={`absolute z-20 group transition-all ${
                        isSelected 
                          ? "ring-2 ring-indigo-500 ring-offset-1 bg-indigo-50/10" 
                          : "hover:ring-1 hover:ring-slate-400 cursor-move"
                      }`}
                      style={{
                        left: `${overlay.x}%`,
                        top: `${overlay.y}%`,
                        width: (overlay as any).width ? `${(overlay as any).width}%` : "auto",
                        height: (overlay as any).height ? `${(overlay as any).height}%` : "auto",
                        opacity: overlay.opacity
                      }}
                      onMouseDown={(e) => startDrag(e, overlay, false)}
                    >
                      {/* Delete X Overlay button */}
                      {isSelected && (
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteOverlay(overlay.id); }}
                          className="absolute -top-3.5 -right-3.5 bg-red-656 text-white text-xs h-5 w-5 rounded-full flex items-center justify-center hover:scale-110 shadow-lg border border-white z-30"
                          title="Hapus elemen ini"
                        >
                          ✕
                        </button>
                      )}

                      {/* Content Renderers */}
                      {overlay.type === "text" && (
                        <div 
                          className="px-2 py-1 outline-none break-words leading-none"
                          style={{
                            fontSize: `${(overlay.fontSize * (zoom / 1.2))}px`,
                            color: overlay.color,
                            backgroundColor: overlay.bgColor,
                            fontWeight: overlay.isBold ? "bold" : "normal",
                            fontStyle: overlay.isItalic ? "italic" : "normal",
                            whiteSpace: "nowrap"
                          }}
                        >
                          {overlay.text}
                        </div>
                      )}

                      {overlay.type === "image" && (
                        <img 
                          src={overlay.src} 
                          alt="Signature Seal stamp"
                          className="w-full h-full object-contain pointer-events-none decoration-transparent"
                          referrerPolicy="no-referrer"
                        />
                      )}

                      {overlay.type === "shape" && (
                        <div
                          className="w-full h-full"
                          style={{
                            borderWidth: `${overlay.borderWidth}px`,
                            borderColor: overlay.borderColor,
                            backgroundColor: overlay.color,
                            borderRadius: overlay.shapeType === "circle" ? "50%" : "3px"
                          }}
                        />
                      )}

                      {/* Corner Resizer handle for Shapes and Images */}
                      {isSelected && (overlay.type === "image" || overlay.type === "shape") && (
                        <div
                          onMouseDown={(e) => startDrag(e, overlay, true)}
                          className="absolute bottom-[-4px] right-[-4px] w-3 h-3 bg-indigo-600 border border-white rounded-full cursor-se-resize shadow z-25 hover:scale-125 transition-transform"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* C. Right Inspector / Editor Settings Sidebar */}
          <div className="w-64 bg-white border-l border-slate-350 p-4 overflow-y-auto hidden md:flex flex-col space-y-4 shrink-0">
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest border-b border-slate-200 pb-2 mb-3">
                Inspektur Objek
              </h4>
              
              {selectedOverlay ? (
                <div className="space-y-4 text-xs">
                  {/* Selected Item Info Banner */}
                  <div className="bg-indigo-50 p-2.5 rounded-lg border border-indigo-150 text-indigo-800">
                    <p className="font-bold flex items-center gap-1.5 capitalize text-xs">
                      <span>✓ Elemen terpilih: {selectedOverlay.type === "text" ? "Teks" : selectedOverlay.type === "image" ? "Gambar" : "Bentuk"}</span>
                    </p>
                  </div>

                  {/* Text Edit Block */}
                  {selectedOverlay.type === "text" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Isi Teks</label>
                        <textarea
                          rows={2}
                          value={selectedOverlay.text}
                          onChange={(e) => updateSelectedOverlay({ text: e.target.value })}
                          className="w-full p-2 border border-slate-300 rounded font-sans focus:outline-indigo-500 font-medium"
                        />
                      </div>

                      <div className="flex gap-2">
                        <div className="w-1/2">
                          <label className="block text-slate-600 font-bold mb-1">Ukuran (px)</label>
                          <input
                            type="number"
                            value={selectedOverlay.fontSize}
                            min="10"
                            max="72"
                            onChange={(e) => updateSelectedOverlay({ fontSize: parseInt(e.target.value) || 12 })}
                            className="w-full p-1.5 border border-slate-300 rounded focus:outline-indigo-500"
                          />
                        </div>

                        <div className="w-1/2">
                          <label className="block text-slate-600 font-bold mb-1">Warna Teks</label>
                          <input
                            type="color"
                            value={selectedOverlay.color}
                            onChange={(e) => updateSelectedOverlay({ color: e.target.value })}
                            className="w-full h-8 p-0 border border-slate-300 rounded cursor-pointer"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Latar Belakang</label>
                        <select
                          value={selectedOverlay.bgColor}
                          onChange={(e) => updateSelectedOverlay({ bgColor: e.target.value })}
                          className="w-full p-1.5 border border-slate-300 rounded"
                        >
                          <option value="transparent">Transparan (Saran)</option>
                          <option value="#FFFFFF">Putih Solid</option>
                          <option value="#FFFF00">Kuning Stabilo</option>
                          <option value="#CEE3F6">Biru Lembut</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2 pt-1 font-bold">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedOverlay.isBold}
                            onChange={(e) => updateSelectedOverlay({ isBold: e.target.checked })}
                            className="rounded text-indigo-600"
                          />
                          <span>Bold</span>
                        </label>

                        <label className="flex items-center gap-1.5 cursor-pointer ml-4">
                          <input
                            type="checkbox"
                            checked={selectedOverlay.isItalic}
                            onChange={(e) => updateSelectedOverlay({ isItalic: e.target.checked })}
                            className="rounded text-indigo-600"
                          />
                          <span>Italic</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Image/Signature Block */}
                  {selectedOverlay.type === "image" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Persentase Ukuran</label>
                        <div className="space-y-1.5">
                          <div>
                            <span className="text-xxs text-slate-500">Lebar: {Math.round(selectedOverlay.width)}%</span>
                            <input
                              type="range"
                              min="5"
                              max="100"
                              value={selectedOverlay.width}
                              onChange={(e) => updateSelectedOverlay({ width: parseInt(e.target.value) })}
                              className="w-full accent-indigo-600"
                            />
                          </div>
                          <div>
                            <span className="text-xxs text-slate-500">Tinggi: {Math.round(selectedOverlay.height)}%</span>
                            <input
                              type="range"
                              min="3"
                              max="100"
                              value={selectedOverlay.height}
                              onChange={(e) => updateSelectedOverlay({ height: parseInt(e.target.value) })}
                              className="w-full accent-indigo-600"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Shape Fill Block */}
                  {selectedOverlay.type === "shape" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Jenis Bentuk</label>
                        <p className="font-semibold text-slate-800 capitalize bg-slate-100 p-1 rounded-md text-center">
                          {selectedOverlay.shapeType === "rectangle" ? "Kotak (Stabilo)" : "Lingkaran"}
                        </p>
                      </div>

                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Warna Isi</label>
                        <input
                          type="color"
                          value={selectedOverlay.color}
                          onChange={(e) => updateSelectedOverlay({ color: e.target.value })}
                          className="w-full h-8 p-0 border border-slate-300 rounded cursor-pointer"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Transparansi (Opacity)</label>
                        <input
                          type="range"
                          min="0.1"
                          max="1.0"
                          step="0.05"
                          value={selectedOverlay.opacity}
                          onChange={(e) => updateSelectedOverlay({ opacity: parseFloat(e.target.value) })}
                          className="w-full accent-indigo-600"
                        />
                        <span className="text-[10px] text-slate-500 block text-right">Nilai: {Math.round(selectedOverlay.opacity * 100)}%</span>
                      </div>
                    </div>
                  )}

                  {/* General Opacity sliders */}
                  {selectedOverlay.type !== "shape" && (
                    <div>
                      <label className="block text-slate-600 font-bold mb-1">Transparansi Elemen</label>
                      <input
                        type="range"
                        min="0.1"
                        max="1.0"
                        step="0.1"
                        value={selectedOverlay.opacity}
                        onChange={(e) => updateSelectedOverlay({ opacity: parseFloat(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                      <span className="text-xxs text-slate-500 block text-right">{Math.round(selectedOverlay.opacity * 100)}%</span>
                    </div>
                  )}

                  {/* Common Actions */}
                  <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
                    <button
                      onClick={() => deleteOverlay(selectedOverlay.id)}
                      className="w-full py-2 bg-red-656 hover:bg-red-700 text-white rounded font-bold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="h-4 w-4" />
                      Hapus Elemen
                    </button>
                    <button
                      onClick={() => setSelectedOverlayId(null)}
                      className="w-full py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded font-bold flex items-center justify-center"
                    >
                      Selesai Mengedit
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center text-slate-400 py-12 flex flex-col items-center">
                  <FontIcon className="h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-xs">
                    Klik teks, gambar, atau stempel di berkas PDF Anda untuk menampilkan pengaturan penyesuaian di sini.
                  </p>
                </div>
              )}
            </div>

            {/* Quick Signature preset box on Sidebar */}
            <div className="border-t border-slate-200 pt-4">
              <h5 className="text-xs font-bold text-slate-800 mb-2 uppercase tracking-wide">Tanda Tangan Gambar</h5>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-xxs text-slate-500 mb-2 leading-relaxed">
                  Unggah gambar tanda tangan Anda dengan latar belakang bersih/transparan (PNG) untuk dicap langsung.
                </p>
                <label className="w-full py-2 px-3 bg-white hover:bg-slate-100 text-indigo-600 border border-slate-300 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Unggah PNG Ttd</span>
                  <input
                    type="file"
                    accept="image/png, image/jpeg"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* 3. DRAW SIGNATURE MODAL DIALOG POPUP */}
      {showSigModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl relative border border-slate-300">
            <h3 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2">
              <PenTool className="text-indigo-600" />
              <span>Gambar Tanda Tangan Digital Baru</span>
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Gunakan mouse atau layar sentuh untuk menggambar tanda tangan di bawah ini secara bebas.
            </p>

            {/* Canvas Sign Box */}
            <div className="bg-slate-50 rounded-xl border-2 border-slate-300 border-dashed overflow-hidden relative">
              <canvas
                ref={sigCanvasRef}
                onMouseDown={startSigDraw}
                onMouseMove={moveSigDraw}
                onMouseUp={endSigDraw}
                onMouseLeave={endSigDraw}
                width={400}
                height={200}
                className="w-full h-[200px] cursor-crosshair block"
              />
              <button
                onClick={clearSignature}
                className="absolute top-2 right-2 p-1.5 bg-white text-slate-600 hover:text-red-500 rounded-full shadow-md border hover:scale-105 transition"
                title="Bersihkan coretan"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[10px] text-slate-400 mt-2 text-center font-mono">
              Tinta hitam anti-pecah resolusi tinggi
            </p>

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowSigModal(false)}
                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-bold"
              >
                Batal
              </button>
              <button
                onClick={insertSignatureOverlay}
                className="w-1/2 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow flex items-center justify-center gap-1"
              >
                <Check className="h-4 w-4" />
                Masukan ke PDF
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
