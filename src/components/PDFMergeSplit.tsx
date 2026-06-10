import { useState, ChangeEvent } from "react";
import { 
  PlusCircle, 
  Layers, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  Scissors, 
  Check, 
  FileType,
  Files
} from "lucide-react";
import { PDFDocument } from "pdf-lib";

export default function PDFMergeSplit() {
  // MERGE STATES
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [isMerging, setIsMerging] = useState<boolean>(false);

  // SPLIT STATES
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [pagesCount, setPagesCount] = useState<number>(0);
  const [splitRange, setSplitRange] = useState<string>("1-2");
  const [isSplitting, setIsSplitting] = useState<boolean>(false);

  // Handle adding merge files
  const handleMergeFilesAdded = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const added = Array.from(e.target.files) as File[];
      setMergeFiles(prev => [...prev, ...added]);
    }
  };

  // Reorder merge list
  const moveFileOrder = (index: number, direction: "up" | "down") => {
    setMergeFiles(prev => {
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

  // Remove single file for merger
  const removeMergeFile = (index: number) => {
    setMergeFiles(prev => prev.filter((_, idx) => idx !== index));
  };

  // EXECUTE MERGE
  const executeMergePDF = async () => {
    if (mergeFiles.length < 2) {
      alert("Harap pilih minimal 2 file PDF untuk digabungkan.");
      return;
    }
    setIsMerging(true);
    
    try {
      // Create empty target document
      const mergedPdfDoc = await PDFDocument.create();

      // Loop over and merge page selections
      for (const file of mergeFiles) {
        const arrayBuffer = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        const pagesToCopy = pdfDoc.getPageIndices();
        const copiedPages = await mergedPdfDoc.copyPages(pdfDoc, pagesToCopy);
        
        copiedPages.forEach(p => mergedPdfDoc.addPage(p));
      }

      // Save and trigger client-side download
      const mergedBytes = await mergedPdfDoc.save();
      const blob = new Blob([mergedBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Merged]_${Date.now()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsMerging(false);
    } catch (err) {
      console.error("Merge error:", err);
      alert("Gagal menggabungkan berkas PDF. Pastikan file PDF Anda tidak dalam keadaan terkunci password.");
      setIsMerging(false);
    }
  };

  // Handle single PDF select for split
  const handleSplitFileAdded = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSplitFile(file);
      setIsSplitting(true);

      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        setPagesCount(pdfDoc.getPageCount());
        setSplitRange(`1-${Math.min(2, pdfDoc.getPageCount())}`);
      } catch (err) {
        console.error(err);
        alert("Gagal membaca jumlah halaman PDF.");
      } finally {
        setIsSplitting(false);
      }
    }
  };

  // Parsing ranges "1, 3-5, 7" into standard 0-indexed page number arrays
  const parsePageRanges = (rangeStr: string, maxLen: number): number[] => {
    const pagesSelected = new Set<number>();
    const tokens = rangeStr.split(",");

    for (const token of tokens) {
      const cleanToken = token.trim();
      if (!cleanToken) continue;

      if (cleanToken.includes("-")) {
        const parts = cleanToken.split("-");
        const start = parseInt(parts[0], 10);
        const end = parseInt(parts[1], 10);

        if (!isNaN(start) && !isNaN(end)) {
          // Clamp boundaries
          const actualStart = Math.max(1, Math.min(maxLen, start));
          const actualEnd = Math.max(1, Math.min(maxLen, end));
          
          for (let p = Math.min(actualStart, actualEnd); p <= Math.max(actualStart, actualEnd); p++) {
            pagesSelected.add(p - 1); // 0-indexed adjustment
          }
        }
      } else {
        const val = parseInt(cleanToken, 10);
        if (!isNaN(val) && val >= 1 && val <= maxLen) {
          pagesSelected.add(val - 1);
        }
      }
    }
    
    return Array.from(pagesSelected).sort((a, b) => a - b);
  };

  // EXECUTE SPLIT
  const executeSplitPDF = async () => {
    if (!splitFile) return;
    setIsSplitting(true);

    try {
      const arrayBuffer = await splitFile.arrayBuffer();
      const sourcePdf = await PDFDocument.load(arrayBuffer);
      const totalPages = sourcePdf.getPageCount();

      // Convert layout selection
      const pageIndicesToExtract = parsePageRanges(splitRange, totalPages);
      
      if (pageIndicesToExtract.length === 0) {
        alert("Format halaman tidak sah. Gunakan format seperti '1, 3-5, 7'.");
        setIsSplitting(false);
        return;
      }

      const extractedPdf = await PDFDocument.create();
      const copiedPages = await extractedPdf.copyPages(sourcePdf, pageIndicesToExtract);
      copiedPages.forEach(p => extractedPdf.addPage(p));

      // Download
      const splitBytes = await extractedPdf.save();
      const blob = new Blob([splitBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Split]_${splitFile.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsSplitting(false);
    } catch (err) {
      console.error(err);
      alert("Gagal mengekstrak halaman PDF.");
      setIsSplitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start h-[calc(100vh-4rem)] overflow-y-auto leading-relaxed">
      
      {/* SECTION 1: GABUNG PDF (MERGE) */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 flex flex-col h-full min-h-[420px] max-h-[600px] overflow-hidden">
        <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 mb-4 shrink-0">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Gabung Berkas PDF</h3>
            <p className="text-xs text-slate-500">Gabungkan beberapa halaman PDF menjadi satu dokumen tunggal.</p>
          </div>
        </div>

        {/* Input Add Trigger */}
        <div className="mb-4 shrink-0">
          <label className="flex items-center justify-center gap-2 py-3 px-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-dashed border-indigo-300 rounded-xl text-sm font-semibold cursor-pointer transition">
            <PlusCircle className="h-4 w-4" />
            <span>+ Pilih Beberapa File PDF</span>
            <input 
              type="file" 
              multiple 
              accept="application/pdf" 
              onChange={handleMergeFilesAdded}
              className="hidden" 
            />
          </label>
        </div>

        {/* Dynamic Drag/Arrangement List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
          {mergeFiles.length === 0 ? (
            <div className="h-full border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <Files className="h-12 w-12 mb-2 text-slate-300" />
              <p className="text-xs font-semibold">Belum ada file yang dipilih</p>
              <p className="text-[10px] text-slate-400 mt-1">Unggah minimal dua file PDF untuk memulai penggabungan.</p>
            </div>
          ) : (
            mergeFiles.map((file, index) => (
              <div 
                key={index} 
                className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition duration-150"
              >
                <div className="flex items-center space-x-3 truncate">
                  <span className="text-xs font-mono font-bold bg-slate-200 text-slate-600 h-6 w-6 rounded-full flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <div className="truncate">
                    <p className="text-xs font-bold text-slate-750 truncate max-w-[200px] sm:max-w-xs">{file.name}</p>
                    <p className="text-[10px] text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  <button
                    disabled={index === 0}
                    onClick={() => moveFileOrder(index, "up")}
                    className="p-1 px-1.5 bg-white text-slate-500 hover:text-indigo-600 border rounded disabled:opacity-30"
                    title="Naikkan posisi"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    disabled={index === mergeFiles.length - 1}
                    onClick={() => moveFileOrder(index, "down")}
                    className="p-1 px-1.5 bg-white text-slate-500 hover:text-indigo-600 border rounded disabled:opacity-30"
                    title="Turunkan posisi"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => removeMergeFile(index)}
                    className="p-1 px-1.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded"
                    title="Hapus dari daftar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Action Button */}
        {mergeFiles.length > 0 && (
          <div className="pt-4 border-t border-slate-100 mt-4 shrink-0">
            <button
              onClick={executeMergePDF}
              disabled={isMerging}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition"
            >
              {isMerging ? (
                <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>Gabungkan & Unduh PDF ({mergeFiles.length} File)</span>
            </button>
          </div>
        )}
      </div>

      {/* SECTION 2: PISAH PDF (SPLIT) */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 flex flex-col h-full min-h-[420px] max-h-[600px] overflow-hidden">
        <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 mb-4 shrink-0">
          <div className="h-10 w-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
            <Scissors className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800">Ekstrak / Pisah PDF</h3>
            <p className="text-xs text-slate-500">Mengekstrak susunan halaman tertentu dari PDF yang Anda pilih.</p>
          </div>
        </div>

        {/* Upload Frame (if no split file loaded) */}
        {!splitFile ? (
          <div className="flex-1 border-2 border-dashed border-slate-200 hover:border-rose-400 rounded-xl flex flex-col items-center justify-center p-8 text-center cursor-pointer transition"
               onClick={() => document.getElementById("single-split-file")?.click()}>
            <FileType className="h-12 w-12 text-slate-300 mb-2" />
            <p className="text-xs font-bold text-slate-700">Pilih Berkas PDF Induk</p>
            <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto">Klik untuk memilih file PDF murni yang ingin Anda pisah halamannya.</p>
            <input 
              id="single-split-file"
              type="file" 
              accept="application/pdf"
              onChange={handleSplitFileAdded}
              className="hidden"
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between">
            {/* Split Info Panel */}
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <h5 className="text-xs font-bold text-slate-800 truncate max-w-[200px] sm:max-w-xs">{splitFile.name}</h5>
                  <p className="text-xxs text-slate-400 font-mono mt-0.5">Total: {pagesCount} Halaman</p>
                </div>
                <button 
                  onClick={() => { setSplitFile(null); setPagesCount(0); }}
                  className="p-1 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Range Selector Form */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-750">
                  Tentukan Halaman yang Ingin Diekstrak:
                </label>
                <input
                  type="text"
                  value={splitRange}
                  onChange={(e) => setSplitRange(e.target.value)}
                  placeholder="Contoh: 1, 3-5, 8"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:ring-1 focus:ring-rose-500 focus:outline-none"
                />
                
                <div className="bg-amber-50 rounded-lg p-3 border border-amber-100 text-[11px] text-amber-800 leading-relaxed">
                  <span className="font-bold">Panduan Rentang:</span>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 font-medium">
                    <li>Gunakan koma <code className="bg-amber-100/50 px-1 rounded font-bold">,</code> untuk memisahkan halaman individul. (e.g. <code className="font-mono font-bold text-[10px]">1,3,7</code>)</li>
                    <li>Gunakan tanda hubung <code className="bg-amber-100/50 px-1 rounded font-bold">-</code> untuk mendefinisikan rentang. (e.g. <code className="font-mono font-bold text-[10px]">2-5</code>)</li>
                    <li>Gabungkan keduanya jika diperlukan: <code className="font-mono font-bold text-[10px] bg-amber-100 px-1 py-0.5 rounded">1, 3-5, 8</code></li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Execute Button */}
            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={executeSplitPDF}
                disabled={isSplitting}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-400 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition"
              >
                {isSplitting ? (
                  <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <Scissors className="h-4 w-4" />
                )}
                <span>Ekstrak & Unduh PDF Baru</span>
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
