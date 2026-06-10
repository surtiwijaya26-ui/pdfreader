import { useState, ChangeEvent } from "react";
import { 
  FileText, 
  Upload, 
  Download, 
  Info, 
  Tag, 
  User, 
  PenTool, 
  Calendar, 
  Check, 
  AlertCircle, 
  RefreshCw,
  FolderOpen
} from "lucide-react";
import { PDFDocument } from "pdf-lib";

export default function PDFMetadataEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);

  // Core metadata fields we allow editing
  const [title, setTitle] = useState<string>("");
  const [author, setAuthor] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [keywords, setKeywords] = useState<string>("");

  // Advanced fields
  const [creator, setCreator] = useState<string>("");
  const [producer, setProducer] = useState<string>("");

  // Original read-only props for stats
  const [totalPages, setTotalPages] = useState<number>(0);
  const [originalCreationDate, setOriginalCreationDate] = useState<string>("");
  const [originalModDate, setOriginalModDate] = useState<string>("");

  // Handle file select & parse existing metadata
  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setIsProcessing(true);
      setIsSaved(false);

      try {
        const arrayBuffer = await selectedFile.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);

        // Fetch getters
        setTitle(pdfDoc.getTitle() || "");
        setAuthor(pdfDoc.getAuthor() || "");
        setSubject(pdfDoc.getSubject() || "");
        setKeywords(pdfDoc.getKeywords() || "");
        setCreator(pdfDoc.getCreator() || "");
        setProducer(pdfDoc.getProducer() || "");
        setTotalPages(pdfDoc.getPageCount());

        // Format dates beautifully
        const creation = pdfDoc.getCreationDate();
        const mod = pdfDoc.getModificationDate();

        setOriginalCreationDate(creation ? creation.toLocaleString("id-ID") : "Tidak ditentukan");
        setOriginalModDate(mod ? mod.toLocaleString("id-ID") : "Tidak ditentukan");

      } catch (err) {
        console.error(err);
        alert("Gagal memuat metadata PDF. Berkas mungkin dilindungi kata sandi.");
        setFile(null);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  // Quick Preset Handlers
  const applyPreset = (type: "clear" | "anonymous" | "branding") => {
    if (type === "clear") {
      setTitle("");
      setAuthor("");
      setSubject("");
      setKeywords("");
      setCreator("");
      setProducer("");
    } else if (type === "anonymous") {
      setTitle(file ? file.name.replace(/\.pdf$/i, "") : "Dokumen Rahasia");
      setAuthor("Anonim");
      setSubject("Umum");
      setKeywords("aman, privat, publik");
      setCreator("Anonimizer");
      setProducer("Secure Engine");
    } else if (type === "branding") {
      setTitle(title || (file ? file.name.replace(/\.pdf$/i, "") : "Dokumen Resmi"));
      setAuthor(author || "Institusi / Organisasi Resmi");
      setSubject(subject || "Dokumen Publik Terverifikasi");
      setKeywords(keywords ? keywords + ", terverifikasi, asli" : "terverifikasi, asli, arsip");
      setCreator("PDF Master Pro");
      setProducer("PDF-Lib Core");
    }
  };

  // Compile and Save PDF with revised metadata
  const saveMetadata = async () => {
    if (!file) return;
    setIsProcessing(true);
    setIsSaved(false);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);

      // Apply standard metadata
      pdfDoc.setTitle(title.trim());
      pdfDoc.setAuthor(author.trim());
      pdfDoc.setSubject(subject.trim());
      
      // Keywords expected format is an array of string items
      const kwList = keywords
        .split(/[,;]+/)
        .map(k => k.trim())
        .filter(Boolean);
      pdfDoc.setKeywords(kwList);

      // Advanced metadata
      pdfDoc.setCreator(creator.trim());
      pdfDoc.setProducer(producer.trim());

      // Update modification date to the local time
      pdfDoc.setModificationDate(new Date());

      // Serialize PDF document to bytes
      const finalBytes = await pdfDoc.save();
      const blob = new Blob([finalBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      // Setup downloads
      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Meta-Edited]_${file.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 5000);
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan saat menyimpan modifikasi metadata.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start h-[calc(100vh-4rem)] overflow-y-auto leading-relaxed">
      
      {/* COLUMN 1: PDF Upload or Document Status Overview */}
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-5">
          <div className="flex items-center space-x-3.5 border-b border-slate-100 pb-4">
            <div className="h-10 w-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-md font-bold text-slate-800">Metadata Berkas</h3>
              <p className="text-xxs text-slate-500">Lihat & perbarui properti internal dokumen PDF Anda.</p>
            </div>
          </div>

          {!file ? (
            <div 
              className="border-2 border-dashed border-slate-202 hover:border-indigo-400 p-8 rounded-xl text-center cursor-pointer transition flex flex-col items-center justify-center bg-slate-50"
              onClick={() => document.getElementById("meta-pdf-loader")?.click()}
            >
              <Upload className="h-12 w-12 text-slate-300 mb-2 animate-pulse" />
              <span className="text-xs font-bold text-slate-700">Pilih Berkas PDF Sasaran</span>
              <span className="text-[10px] text-slate-450 mt-1 block">Silakan letakkan atau klik untuk memilih file PDF murni.</span>
              <input 
                id="meta-pdf-loader"
                type="file" 
                accept="application/pdf" 
                className="hidden" 
                onChange={handleFileSelect}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* File Info Card */}
              <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-3">
                <div className="flex items-center space-x-3 truncate">
                  <div className="h-10 w-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 font-mono">
                    PDF
                  </div>
                  <div className="truncate pr-2">
                    <h5 className="font-bold text-slate-800 truncate text-xs" title={file.name}>
                      {file.name}
                    </h5>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {(file.size / 1024).toFixed(1)} KB • {totalPages} Halaman
                    </p>
                  </div>
                </div>

                <div className="border-t border-indigo-100/50 pt-2 space-y-1 text-[11px] text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-slate-450">Tanggal Dibuat:</span>
                    <span className="font-bold text-slate-700">{originalCreationDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-450">Tanggal Dimodifikasi:</span>
                    <span className="font-bold text-slate-705">{originalModDate}</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <button
                  onClick={() => {
                    setFile(null);
                    applyPreset("clear");
                  }}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
                >
                  Ganti File PDF
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Quick presets helper */}
        {file && (
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-3.5">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest flex items-center gap-1">
              <Info className="h-3.5 w-3.5 text-indigo-500" />
              <span>Templat Pengisian Cepat</span>
            </h4>
            <p className="text-xxs text-slate-450">Lakukan pembersihan total atau bubuhkan metadata profesional secara instan.</p>
            
            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => applyPreset("clear")}
                className="p-2.5 bg-slate-50 hover:bg-red-50 hover:text-red-700 text-slate-650 border border-slate-200 hover:border-red-200 rounded-xl text-left text-xs font-bold transition flex items-center gap-2"
              >
                <div className="h-2 w-2 rounded-full bg-red-400" />
                <span>Bersihkan Semua Tag</span>
              </button>
              
              <button
                onClick={() => applyPreset("anonymous")}
                className="p-2.5 bg-slate-50 hover:bg-slate-900 hover:text-white text-slate-655 border border-slate-200 rounded-xl text-left text-xs font-bold transition flex items-center gap-2"
              >
                <div className="h-2 w-2 rounded-full bg-slate-800" />
                <span>Anonimkan File (Privat)</span>
              </button>

              <button
                onClick={() => applyPreset("branding")}
                className="p-2.5 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 text-slate-655 border border-slate-200 hover:border-indigo-150 rounded-xl text-left text-xs font-bold transition flex items-center gap-2"
              >
                <div className="h-2 w-2 rounded-full bg-indigo-500" />
                <span>Format Resmi Institusi</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* COLUMN 2-3: Metadata Editing Panel Form */}
      <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg border border-slate-200 p-6 flex flex-col h-full min-h-[480px]">
        
        {!file ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400 text-center">
            <FolderOpen className="h-16 w-16 mb-3 text-slate-300 animate-bounce" />
            <h4 className="text-md font-bold text-slate-700">Panel Properti Menunggu Berkas</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Silakan unggah dokumen PDF di sebelah kiri untuk menampilkan formulir lengkap penginstalan metadata file.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between space-y-6">
            
            {/* Form Fields container */}
            <div className="space-y-5">
              <div className="flex justify-between items-center border-b border-indigo-50 pb-3">
                <h4 className="text-sm font-bold tracking-wider text-slate-700 uppercase flex items-center gap-1.5">
                  <span>Isi Properti Metadata PDF</span>
                </h4>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-150 px-2.5 py-1 rounded-full font-bold">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Siap Ditulisi</span>
                </div>
              </div>

              {/* Grid 1: Title & Author */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 text-xs">
                  <label className="flex items-center gap-1 font-bold text-slate-600">
                    <PenTool className="h-3.5 w-3.5 text-slate-400" />
                    <span>Judul Dokumen (Title)</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Laporan Keuangan Kuartal 1"
                    className="w-full p-2.5 border border-slate-300 rounded-xl focus:outline-indigo-500 text-slate-800 font-semibold"
                  />
                  <p className="text-[10px] text-slate-400">Judul utama yang biasanya dirender di bar atas penjelajah PDF.</p>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="flex items-center gap-1 font-bold text-slate-600">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>Penulis / Pemilik (Author)</span>
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Contoh: Ir. Budi Santoso"
                    className="w-full p-2.5 border border-slate-300 rounded-xl focus:outline-indigo-500 text-slate-800 font-semibold"
                  />
                  <p className="text-[10px] text-slate-400">Nama perseorangan atau korporasi yang menyusun dokumen.</p>
                </div>
              </div>

              {/* Grid 2: Subject & Keywords */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 text-xs">
                  <label className="flex items-center gap-1 font-bold text-slate-600">
                    <Info className="h-3.5 w-3.5 text-slate-400" />
                    <span>Subjek / Deskripsi (Subject)</span>
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Contoh: Dokumen Kerja Sama Konstruksi"
                    className="w-full p-2.5 border border-slate-300 rounded-xl focus:outline-indigo-500 text-slate-800 font-semibold"
                  />
                  <p className="text-[10px] text-slate-400">Rangkuman abstrak singkat mengenai maksud dokumen ini.</p>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="flex items-center gap-1 font-bold text-slate-600">
                    <Tag className="h-3.5 w-3.5 text-slate-400" />
                    <span>Kata Kunci (Keywords)</span>
                  </label>
                  <input
                    type="text"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="Pisahkan dengan koma (laporan, keuangan, pajak)"
                    className="w-full p-2.5 border border-slate-300 rounded-xl focus:outline-indigo-500 text-slate-800 font-semibold placeholder:text-slate-400 text-xs"
                  />
                  <p className="text-[10px] text-slate-400">Penting untuk keabsahan index penjelajah & ramah pencarian.</p>
                </div>
              </div>

              {/* Advanced Metadata Section (Creator & Producer) */}
              <div className="border-t border-slate-100 pt-4 mt-2 space-y-4">
                <h5 className="text-[11px] font-bold tracking-wider text-slate-450 uppercase">Properti Lanjutan (Optional)</h5>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1 text-xs">
                    <label className="block font-bold text-slate-600">Aplikasi Pembuat (Creator)</label>
                    <input
                      type="text"
                      value={creator}
                      onChange={(e) => setCreator(e.target.value)}
                      placeholder="Contoh: Microsoft Word"
                      className="w-full p-2.5 border border-slate-250 rounded-xl focus:outline-indigo-500 text-slate-700 font-medium"
                    />
                    <p className="text-[9px] text-slate-400 font-mono">Asal piranti lunak penyusun berkas mentah.</p>
                  </div>

                  <div className="space-y-1 text-xs">
                    <label className="block font-bold text-slate-600">Mesin Konversi (Producer)</label>
                    <input
                      type="text"
                      value={producer}
                      onChange={(e) => setProducer(e.target.value)}
                      placeholder="Contoh: PDF-Lib Engine"
                      className="w-full p-2.5 border border-slate-255 rounded-xl focus:outline-indigo-500 text-slate-700 font-medium"
                    />
                    <p className="text-[9px] text-slate-400 font-mono">Mesin/API konverter penghasil file ekstensi PDF.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions panel */}
            <div className="border-t border-slate-100 pt-5 space-y-3 shrink-0">
              <button
                onClick={saveMetadata}
                disabled={isProcessing}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
              >
                {isProcessing ? (
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>Simpan & Unduh PDF Ber-Metadata</span>
              </button>

              {isSaved && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2.5 font-bold animate-fadeIn justify-center">
                  <Check className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                  <span>Metadata berhasil ditulis ulang! File unduhan baru sedang dikompresi ke browser Anda.</span>
                </div>
              )}

              <p className="text-[10px] text-slate-400 text-center flex items-center justify-center gap-1 font-mono">
                <AlertCircle className="h-3 w-3 text-indigo-400" />
                <span>Semua pemrosesan properti PDF dikelola secara tertutup di browser dan 100% aman.</span>
              </p>
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
