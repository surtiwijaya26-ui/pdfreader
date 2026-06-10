import { useState, ChangeEvent } from "react";
import { 
  FileImage, 
  PlusCircle, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  Image as ImageIcon,
  Check
} from "lucide-react";
import { PDFDocument, PageSizes } from "pdf-lib";

interface ImageListItem {
  file: File;
  previewUrl: string;
}

export default function ImageToPDF() {
  const [images, setImages] = useState<ImageListItem[]>([]);
  const [pageSize, setPageSize] = useState<"A4" | "LETTER" | "FIT">("A4");
  const [orientation, setOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("PORTRAIT");
  const [margin, setMargin] = useState<"NONE" | "SMALL" | "LARGE">("NONE");
  const [isCompiling, setIsCompiling] = useState<boolean>(false);

  // Handle image files loading
  const handleImagesAdded = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const addedFiles = Array.from(e.target.files) as File[];
      const listItems: ImageListItem[] = addedFiles.map((file: File) => ({
        file,
        previewUrl: URL.createObjectURL(file)
      }));
      setImages(prev => [...prev, ...listItems]);
    }
  };

  // Reordering lists
  const moveOrder = (index: number, direction: "up" | "down") => {
    setImages(prev => {
      const result = [...prev];
      if (direction === "up" && index > 0) {
        const temp = result[index];
        result[index] = result[index - 1];
        result[index - 1] = temp;
      } else if (direction === "down" && index < result.length - 1) {
        const temp = result[index];
        result[index] = result[index + 1];
        result[index + 1] = temp;
      }
      return result;
    });
  };

  // Remove single image
  const removeImage = (index: number) => {
    const target = images[index];
    if (target) URL.revokeObjectURL(target.previewUrl);
    setImages(prev => prev.filter((_, idx) => idx !== index));
  };

  // Clean elements on unmount or replace
  const clearAll = () => {
    images.forEach(img => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
  };

  // Compile PDF locally
  const exportImageToPDF = async () => {
    if (images.length === 0) {
      alert("Harap tambahkan minimal 1 gambar terlebih dahulu.");
      return;
    }
    setIsCompiling(true);

    try {
      const pdfDoc = await PDFDocument.create();

      for (const item of images) {
        const imgArrayBuffer = await item.file.arrayBuffer();
        
        // Dynamic embedding depending on image type
        const isPng = item.file.type === "image/png" || item.file.name.toLowerCase().endsWith(".png");
        let embeddedImage;
        try {
          if (isPng) {
            embeddedImage = await pdfDoc.embedPng(imgArrayBuffer);
          } else {
            embeddedImage = await pdfDoc.embedJpg(imgArrayBuffer);
          }
        } catch (embedErr) {
          // Fallback parsing as standard JPG if embedding failed
          try {
            embeddedImage = await pdfDoc.embedJpg(imgArrayBuffer);
          } catch (embedFallbackErr) {
            console.error("Gagal menaruh gambar:", embedErr, embedFallbackErr);
            continue;
          }
        }

        const { width: imgW, height: imgH } = embeddedImage;

        // Determine Page Grid dimensions
        let pageW = 595.27; // A4 standard point width
        let pageH = 841.89; // A4 standard point height

        if (pageSize === "LETTER") {
          pageW = 612;
          pageH = 792;
        } else if (pageSize === "FIT") {
          pageW = imgW;
          pageH = imgH;
        }

        // Apply Landscape Swap if toggling
        if (pageSize !== "FIT" && orientation === "LANDSCAPE") {
          const temp = pageW;
          pageW = pageH;
          pageH = temp;
        }

        // Determine Margins size
        let marginPoints = 0;
        if (pageSize !== "FIT") {
          if (margin === "SMALL") marginPoints = 20;
          if (margin === "LARGE") marginPoints = 40;
        }

        // Add page to target PDF Doc
        const page = pdfDoc.addPage([pageW, pageH]);

        // Draw mapped calculations
        const printableW = pageW - marginPoints * 2;
        const printableH = pageH - marginPoints * 2;

        // Keep aspect ratio constraint of the image inside printable boundaries
        const scaleFactor = Math.min(printableW / imgW, printableH / imgH);
        const drawW = imgW * scaleFactor;
        const drawH = imgH * scaleFactor;

        // Centered inside printable printable box
        const drawX = marginPoints + (printableW - drawW) / 2;
        const drawY = marginPoints + (printableH - drawH) / 2;

        page.drawImage(embeddedImage, {
          x: drawX,
          y: drawY,
          width: drawW,
          height: drawH
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Images]_${Date.now()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsCompiling(false);
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan saat mengonversi gambar ke PDF.");
      setIsCompiling(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start h-[calc(100vh-4rem)] overflow-y-auto leading-relaxed">
      
      {/* Configuration Sidebar: Column Left */}
      <div className="lg:col-span-1 bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-5">
        <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-md font-bold text-slate-800">Pengaturan Konversi</h3>
            <p className="text-xxs text-slate-500">Sesuaikan tata letak halaman PDF tujuan Anda.</p>
          </div>
        </div>

        {/* Page Size Config */}
        <div className="space-y-2 text-xs">
          <label className="block font-bold text-slate-600">Ukuran Halaman PDF</label>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: "A4", label: "A4" },
              { id: "LETTER", label: "Letter" },
              { id: "FIT", label: "Fit Gambar" }
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setPageSize(item.id as any)}
                className={`p-2 rounded-xl text-xs font-bold transition border ${
                  pageSize === item.id 
                    ? "bg-slate-900 border-slate-900 text-white shadow-sm" 
                    : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Orientation Config (Disabled if FIT image page) */}
        {pageSize !== "FIT" && (
          <div className="space-y-2 text-xs animate-fadeIn">
            <label className="block font-bold text-slate-600">Orientasi Halaman</label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "PORTRAIT", label: "Tegak (Portrait)" },
                { id: "LANDSCAPE", label: "Lebar (Landscape)" }
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => setOrientation(item.id as any)}
                  className={`p-2 rounded-xl text-xs font-bold transition border ${
                    orientation === item.id 
                      ? "bg-slate-900 border-slate-900 text-white shadow-sm" 
                      : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Margin Configurations (Disabled if FIT page) */}
        {pageSize !== "FIT" && (
          <div className="space-y-2 text-xs">
            <label className="block font-bold text-slate-600">Batas Tepi (Margin)</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: "NONE", label: "Tanpa Batas" },
                { id: "SMALL", label: "Kecil" },
                { id: "LARGE", label: "Lebar" }
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => setMargin(item.id as any)}
                  className={`p-2 rounded-xl text-xs font-bold transition border ${
                    margin === item.id 
                      ? "bg-slate-900 border-slate-900 text-white shadow-sm" 
                      : "bg-slate-50 border-slate-200 text-slate-650 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="pt-4 border-t border-slate-100">
          <button
            onClick={exportImageToPDF}
            disabled={images.length === 0 || isCompiling}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
          >
            {isCompiling ? (
              <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Buat & Unduh PDF</span>
          </button>
          {images.length > 0 && (
            <button 
              onClick={clearAll}
              className="w-full py-1 text-center text-xs font-semibold text-red-500 hover:text-red-700 mt-2 hover:underline bg-transparent border-none outline-none"
            >
              Bersihkan semua gambar
            </button>
          )}
        </div>
      </div>

      {/* Upload & Re-order Grid Pane: Column Right Grid */}
      <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg border border-slate-200 p-6 h-full flex flex-col min-h-[420px] max-h-[600px] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4 shrink-0">
          <div>
            <h4 className="text-md font-bold text-slate-800">Daftar Urutan Gambar ({images.length})</h4>
            <p className="text-xs text-slate-500">Susun ulang gambar dengan tombol naik/turun sebelum dikonversi.</p>
          </div>
          <label className="flex items-center gap-1.5 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold cursor-pointer transition">
            <PlusCircle className="h-4 w-4" />
            <span>Tambah</span>
            <input 
              type="file" 
              multiple 
              accept="image/png, image/jpeg, image/jpg, image/webp" 
              onChange={handleImagesAdded}
              className="hidden" 
            />
          </label>
        </div>

        {/* Dynamic Items Content Grid list */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
          {images.length === 0 ? (
            <div className="h-full border-2 border-dashed border-slate-250 rounded-2xl flex flex-col items-center justify-center p-12 text-center text-slate-400">
              <FileImage className="h-16 w-16 mb-3 text-slate-300 animate-pulse" />
              <p className="text-sm font-bold text-slate-700">Belum ada gambar ditambahkan</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Silakan pilih atau tambahkan gambar JPG, PNG, atau WebP untuk digabungkan menjadi sebuah halaman PDF.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pb-4">
              {images.map((item, index) => (
                <div 
                  key={index} 
                  className="bg-slate-50 rounded-xl p-3 border border-slate-205 flex items-center space-x-3 group relative hover:shadow transition duration-150"
                >
                  {/* Thumbnail */}
                  <div className="h-14 w-14 rounded-lg bg-slate-200 border border-slate-300 overflow-hidden flex items-center justify-center shrink-0 shadow-sm relative">
                    <img 
                      src={item.previewUrl} 
                      alt="Thumbnail rendering" 
                      className="h-full w-full object-cover" 
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute top-0.5 left-0.5 bg-slate-900/80 text-white font-mono font-bold text-[8px] px-1 py-0.2 rounded">
                      #{index + 1}
                    </span>
                  </div>

                  {/* Metadata & Shift buttons */}
                  <div className="flex-1 min-w-0 pr-4">
                    <p className="text-xs font-bold text-slate-750 truncate" title={item.file.name}>{item.file.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-mono">{(item.file.size / 1024).toFixed(1)} KB</p>
                    
                    <div className="flex items-center space-x-1.5 mt-1">
                      <button
                        onClick={() => moveOrder(index, "up")}
                        disabled={index === 0}
                        className="p-0.5 bg-white border border-slate-250 rounded hover:text-indigo-600 disabled:opacity-30"
                        title="Geser Awal"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => moveOrder(index, "down")}
                        disabled={index === images.length - 1}
                        className="p-0.5 bg-white border border-slate-250 rounded hover:text-indigo-600 disabled:opacity-30"
                        title="Geser Akhir"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Delete overlay */}
                  <button
                    onClick={() => removeImage(index)}
                    className="absolute right-3.5 top-3.5 p-1 text-slate-400 hover:text-red-500 hover:scale-105 transition"
                    title="Hapus gambar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
