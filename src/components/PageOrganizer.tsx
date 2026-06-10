import { useState, ChangeEvent } from "react";
import { 
  FolderSync, 
  RotateCw, 
  RotateCcw, 
  Trash2, 
  PlusCircle, 
  Bookmark, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  FileText,
  RefreshCw,
  EyeOff
} from "lucide-react";
import { PDFDocument, degrees } from "pdf-lib";

interface GridPageItem {
  originalIndex: number; // 0-indexed original position
  rotation: number; // 0, 90, 180, 270
  isDeleted: boolean;
  isBlank: boolean;
}

export default function PageOrganizer() {
  const [organizeFile, setOrganizeFile] = useState<File | null>(null);
  const [pages, setPages] = useState<GridPageItem[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Load PDF and populate page grid structure
  const handleFileAdded = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setOrganizeFile(file);
      setIsProcessing(true);

      try {
        const bytes = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(bytes);
        const count = pdfDoc.getPageCount();

        const gridItems: GridPageItem[] = Array.from({ length: count }).map((_, idx) => ({
          originalIndex: idx,
          rotation: 0,
          isDeleted: false,
          isBlank: false
        }));

        setPages(gridItems);
      } catch (err) {
        console.error(err);
        alert("Gagal memuat dokumen PDF. Pastikan file valid.");
      } finally {
        setIsProcessing(false);
      }
    }
  };

  // Rotate single page item right/left
  const rotatePage = (index: number, dir: "right" | "left") => {
    setPages(prev => prev.map((p, idx) => {
      if (idx !== index) return p;
      let newRot = p.rotation;
      if (dir === "right") {
        newRot = (p.rotation + 90) % 360;
      } else {
        newRot = (p.rotation - 90 + 360) % 360;
      }
      return { ...p, rotation: newRot };
    }));
  };

  // Toggle deleted/excluded status
  const toggleDeletePage = (index: number) => {
    setPages(prev => prev.map((p, idx) => {
      if (idx !== index) return p;
      return { ...p, isDeleted: !p.isDeleted };
    }));
  };

  // Insert blank page on designated position index
  const insertBlankPageAfter = (index: number) => {
    setPages(prev => {
      const copy = [...prev];
      const newBlankItem: GridPageItem = {
        originalIndex: -1, // Indicates brand new blank page
        rotation: 0,
        isDeleted: false,
        isBlank: true
      };
      
      copy.splice(index + 1, 0, newBlankItem);
      return copy;
    });
  };

  // Clear PDF structures
  const resetAll = () => {
    setOrganizeFile(null);
    setPages([]);
  };

  // Compile final ordered and rotated pages PDF Doc
  const compileOrganizedPDF = async () => {
    if (!organizeFile) return;
    setIsProcessing(true);

    try {
      const originalBytes = await organizeFile.arrayBuffer();
      const sourcePdf = await PDFDocument.load(originalBytes);
      const outputPdf = await PDFDocument.create();

      // Filter out deleted selections
      const activePages = pages.filter(p => !p.isDeleted);

      if (activePages.length === 0) {
        alert("Harap pertahankan minimal 1 halaman aktif.");
        setIsProcessing(false);
        return;
      }

      for (const item of activePages) {
        if (item.isBlank) {
          // Insert a new blank A4 page
          outputPdf.addPage([595.27, 841.89]);
        } else {
          // Copy existing page
          const [copiedPage] = await outputPdf.copyPages(sourcePdf, [item.originalIndex]);
          outputPdf.addPage(copiedPage);

          // Rotate the copied page in output Doc
          const pageCount = outputPdf.getPageCount();
          const lastPage = outputPdf.getPages()[pageCount - 1];
          
          if (item.rotation > 0) {
            // Fetch initial rotation and combine
            const currentRot = lastPage.getRotation().angle;
            lastPage.setRotation(degrees((currentRot + item.rotation) % 360));
          }
        }
      }

      // Save bytes and download
      const finalBytes = await outputPdf.save();
      const blob = new Blob([finalBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Organized]_${organizeFile.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsProcessing(false);
    } catch (err) {
      console.error(err);
      alert("Gagal merangkai kembali halaman PDF karena pembatasan DRM berkas.");
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col h-[calc(100vh-4rem)] overflow-hidden leading-relaxed">
      
      {/* Upper Status Bar and Upload Option */}
      <div className="bg-white rounded-2xl shadow-md border border-slate-200 p-5 mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shrink-0">
        <div className="flex items-center space-x-3.5">
          <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <FolderSync className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-md font-bold text-slate-800">Organisir & Sinkronisasi Halaman</h3>
            <p className="text-xs text-slate-500">Putar arah halaman ke kanan/kiri, hapus halaman tidak terpakai, atau sisipkan kertas kosong.</p>
          </div>
        </div>

        <div>
          {!organizeFile ? (
            <label className="flex items-center gap-1.5 py-2.5 px-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-sm">
              <PlusCircle className="h-4 w-4" />
              <span>Pilih File PDF Induk</span>
              <input 
                type="file" 
                accept="application/pdf" 
                onChange={handleFileAdded}
                className="hidden" 
              />
            </label>
          ) : (
            <div className="flex items-center space-x-3 text-xs">
              <span className="font-semibold text-slate-600 truncate max-w-[150px] sm:max-w-xs block">
                File: <span className="text-slate-900 font-bold">{organizeFile.name}</span>
              </span>
              <button 
                onClick={resetAll}
                className="text-red-500 font-bold hover:underline"
              >
                Ganti File
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Core Work Grid Container */}
      {!organizeFile ? (
        <div className="flex-1 bg-white border border-slate-205 rounded-2xl flex flex-col items-center justify-center p-12 text-center text-slate-400">
          <FolderSync className="h-16 w-16 mb-3 text-slate-300" />
          <p className="text-sm font-bold text-slate-705">Belum ada file PDF induk terpilih</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Unggah file PDF terlebih dahulu untuk memunculkan panel rotasi arah, hapus halaman visual, dan sisipkan formulir kosong.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 bg-white border border-slate-205 rounded-2xl p-6 shadow-inner">
          
          <div className="flex justify-between items-center mb-4 shrink-0">
            <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              Susunan Halaman Baru ({pages.filter(p=>!p.isDeleted).length} aktif / {pages.length} total)
            </h4>
            <button
              onClick={compileOrganizedPDF}
              disabled={isProcessing}
              className="py-1.5 px-4.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shadow"
            >
              {isProcessing ? (
                <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Terapkan Perubahan & Unduh PDF</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pb-6">
              {pages.map((item, index) => (
                <div 
                  key={index}
                  className={`border rounded-xl p-2.5 bg-slate-50 transition relative flex flex-col justify-between ${
                    item.isDeleted 
                      ? "opacity-45 border-red-300 bg-red-50/20" 
                      : item.isBlank 
                        ? "border-dashed border-sky-300 bg-sky-50/10" 
                        : "border-slate-200 hover:shadow shadow-sm bg-white"
                  }`}
                >
                  
                  {/* Visual Page Preview Slot */}
                  <div className="aspect-[3/4] bg-slate-950/5 rounded border flex flex-col items-center justify-center relative overflow-hidden shrink-0">
                    <span className="absolute top-1 left-1.5 font-mono text-[10px] bg-slate-900 text-white font-bold px-1.5 py-0.2 rounded">
                      #{index + 1}
                    </span>
                    
                    {/* rotation feedback vector */}
                    <div 
                      className="transition-transform duration-200"
                      style={{ transform: `rotate(${item.rotation}deg)` }}
                    >
                      <FileText className={`h-10 w-10 ${item.isBlank ? "text-sky-305" : "text-indigo-400"}`} />
                    </div>

                    {item.isDeleted && (
                      <div className="absolute inset-0 bg-red-900/10 flex items-center justify-center select-none">
                        <span className="text-xxs font-bold text-red-600 bg-red-100 border border-red-300 rounded px-2 py-0.5">Dihapus</span>
                      </div>
                    )}

                    {item.isBlank && (
                      <span className="absolute bottom-1 right-1 text-[8px] font-bold text-sky-600 bg-sky-100 px-1 py-0.2 rounded border border-sky-200">KOSONG</span>
                    )}

                    {!item.isBlank && !item.isDeleted && item.rotation > 0 && (
                      <span className="absolute bottom-1 right-1 text-[8px] font-mono text-slate-500 bg-slate-100 p-0.5 rounded font-bold">
                        Rotasi: {item.rotation}°
                      </span>
                    )}
                  </div>

                  {/* Actions buttons under item */}
                  <div className="mt-3.5 space-y-1">
                    {/* Rotate Controls (if not blank and not deleted) */}
                    {!item.isBlank && !item.isDeleted ? (
                      <div className="flex items-center justify-between gap-1">
                        <button
                          onClick={() => rotatePage(index, "left")}
                          className="w-1/2 p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-center flex items-center justify-center border hover:text-indigo-600"
                          title="Putar ke Kiri"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => rotatePage(index, "right")}
                          className="w-1/2 p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-center flex items-center justify-center border hover:text-indigo-600"
                          title="Putar ke Kanan"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="h-6" /> // Placeholder spacing
                    )}

                    {/* Exclude / Insert Blank Page actions */}
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <button
                        onClick={() => toggleDeletePage(index)}
                        className={`w-1/2 p-1.5 font-bold rounded text-center border transition ${
                          item.isDeleted 
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100" 
                            : "bg-red-50 text-red-656 border-red-200 hover:bg-red-100"
                        }`}
                        title={item.isDeleted ? "Pulihkan halaman ini" : "Hapus halaman dari output"}
                      >
                        {item.isDeleted ? "Pulihkan" : "Hapus"}
                      </button>
                      <button
                        onClick={() => insertBlankPageAfter(index)}
                        className="w-1/2 p-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 border rounded font-bold"
                        title="Sisipkan kertas kosong di setelah halaman ini"
                      >
                        + Kertas
                      </button>
                    </div>
                  </div>

                  {/* Absolute visual border overlay */}
                  {item.isDeleted && <div className="absolute inset-0 bg-slate-200/20 pointer-events-none rounded-xl" />}

                </div>
              ))}
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
