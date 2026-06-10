import { useState, ChangeEvent } from "react";
import { 
  Bookmark, 
  PlusCircle, 
  Trash2, 
  Download, 
  Sliders, 
  Eye, 
  BookOpen, 
  Sparkles,
  Type,
  Image as ImageIcon
} from "lucide-react";
import { PDFDocument, rgb, degrees, StandardFonts } from "pdf-lib";

export default function WatermarkCompress() {
  const [targetFile, setTargetFile] = useState<File | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  
  // TEXT WATERMARK STATE
  const [wmText, setWmText] = useState<string>("DOKUMEN RAHASIA");
  const [wmSize, setWmSize] = useState<number>(42);
  const [wmColor, setWmColor] = useState<string>("#94A3B8"); // Slate default
  const [wmOpacity, setWmOpacity] = useState<number>(0.2);
  const [wmAngle, setWmAngle] = useState<number>(-45);

  // IMAGE WATERMARK STATE
  const [useImage, setUseImage] = useState<boolean>(false);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);
  const [logoSizePercent, setLogoSizePercent] = useState<number>(30); // scale 10% - 90% of page width
  const [logoOpacity, setLogoOpacity] = useState<number>(0.15);

  // Handle PDF file select
  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setTargetFile(e.target.files[0]);
    }
  };

  // Convert logo image file to Base64
  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target && event.target.result) {
          setLogoBase64(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Helper colors parser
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

  // EXECUTE APPLY WATERMARK
  const applyWatermark = async () => {
    if (!targetFile) return;
    setLoading(true);

    try {
      const arrayBuffer = await targetFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const helvetica = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pages = pdfDoc.getPages();

      // Check if image logo embedding is selected
      let embeddedLogo: any = null;
      let logoWidth = 0;
      let logoHeight = 0;

      if (useImage && logoBase64) {
        const logoBytes = await fetch(logoBase64).then(r => r.arrayBuffer());
        const isPng = logoBase64.includes("image/png");
        embeddedLogo = isPng 
          ? await pdfDoc.embedPng(logoBytes)
          : await pdfDoc.embedJpg(logoBytes);
        logoWidth = embeddedLogo.width;
        logoHeight = embeddedLogo.height;
      }

      // Stamp every page
      for (const page of pages) {
        const { width, height } = page.getSize();

        if (useImage && embeddedLogo) {
          // Centered image branding watermark
          const targetW = (logoSizePercent / 100) * width;
          const ratio = targetW / logoWidth;
          const targetH = logoHeight * ratio;

          page.drawImage(embeddedLogo, {
            x: (width - targetW) / 2,
            y: (height - targetH) / 2,
            width: targetW,
            height: targetH,
            opacity: logoOpacity
          });
        } else if (wmText.trim()) {
          // Centered diagonal text branding watermark
          // Use standard math values to center diagonal texts
          const textW = wmText.length * (wmSize * 0.55); // approximate bounding width string
          const textH = wmSize;

          const centerX = width / 2;
          const centerY = height / 2;

          // Drawing text centered
          page.drawText(wmText, {
            x: centerX - textW / 2 + Math.abs(wmAngle * 1.5), // offset adjustment rotation
            y: centerY - textH / 2,
            size: wmSize,
            font: helvetica,
            color: hexToPdfColor(wmColor),
            opacity: wmOpacity,
            rotate: degrees(wmAngle)
          });
        }
      }

      // Compiles
      const finalBytes = await pdfDoc.save();
      const blob = new Blob([finalBytes], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `[Watermarked]_${targetFile.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setLoading(false);
    } catch (err) {
      console.error(err);
      alert("Gagal menambahkan watermark pada file PDF Anda. Hubungi kami jika kendala berlanjut.");
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start h-[calc(100vh-4rem)] overflow-y-auto leading-relaxed">
      
      {/* Col Left: Configuration Form */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-5 lg:col-span-1">
        <div className="flex items-center space-x-3.5 border-b border-slate-100 pb-4 shrink-0">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Bookmark className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-md font-bold text-slate-800">Metode Watermark</h3>
            <p className="text-xxs text-slate-500">Sesuaikan tulisan cap atau logo kepemilikan Anda.</p>
          </div>
        </div>

        {/* Toggle Option */}
        <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold shrink-0">
          <button
            onClick={() => setUseImage(false)}
            className={`w-1/2 py-2 rounded-lg transition ${!useImage ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-805"}`}
          >
            Cap Teks (Default)
          </button>
          <button
            onClick={() => setUseImage(true)}
            className={`w-1/2 py-2 rounded-lg transition ${useImage ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-805"}`}
          >
            Cap Gambar Logo
          </button>
        </div>

        {/* Dynamic Controls based on selection */}
        {!useImage ? (
          <div className="space-y-4 text-xs animate-fadeIn">
            {/* Watermark text */}
            <div>
              <label className="block text-slate-600 font-bold mb-1">Tulisan Hak Cipta</label>
              <input
                type="text"
                value={wmText}
                onChange={(e) => setWmText(e.target.value)}
                placeholder="CONTOH: CONFIDENTIAL"
                className="w-full p-2.5 border border-slate-300 rounded-xl font-bold uppercase text-slate-800 focus:outline-indigo-500 text-xs"
              />
            </div>

            {/* Custom Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-bold mb-1">Ukuran Huruf ({wmSize}pt)</label>
                <input
                  type="number"
                  value={wmSize}
                  min="12"
                  max="100"
                  onChange={(e) => setWmSize(parseInt(e.target.value) || 24)}
                  className="w-full p-2 border border-slate-300 rounded-xl focus:outline-indigo-500 text-xs text-center font-semibold"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">Kemiringan / Sudut</label>
                <select
                  value={wmAngle}
                  onChange={(e) => setWmAngle(parseInt(e.target.value))}
                  className="w-full p-2 border border-slate-300 rounded-xl bg-white focus:outline-indigo-500"
                >
                  <option value="0">Datar (0°)</option>
                  <option value="-45">Diagonal (-45°)</option>
                  <option value="45">Diagonal (45°)</option>
                  <option value="90">Tegak (90°)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold mb-1">Warna Ink Tinta</label>
              <div className="flex items-center space-x-2">
                <input
                  type="color"
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value)}
                  className="w-10 h-8 p-0 border border-slate-300 rounded cursor-pointer shrink-0"
                />
                <span className="font-mono text-xxs font-bold text-slate-500 bg-slate-50 border p-1 rounded-md">{wmColor.toUpperCase()}</span>
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold mb-1.5">Transparansi Cap ({Math.round(wmOpacity * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.8"
                step="0.05"
                value={wmOpacity}
                onChange={(e) => setWmOpacity(parseFloat(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <p className="text-[10px] text-slate-400">Saran: gunakan nilai rendah (10%-25%) agar teks file utama tetap terbaca jelas.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs animate-fadeIn">
            {/* Logo image upload */}
            <div>
              <label className="block text-slate-600 font-bold mb-1">Gambar Logo Perusahaan</label>
              {!logoBase64 ? (
                <label className="w-full h-24 border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-xl flex flex-col items-center justify-center p-4 text-slate-400 cursor-pointer transition">
                  <ImageIcon className="h-7 w-7 text-slate-300 mb-1" />
                  <span className="text-[11px] font-semibold text-slate-600">Klik Unggah Berkas Gambar</span>
                  <span className="text-[9px] text-slate-400 mt-0.5">Mendukung PNG transparan, JPG</span>
                  <input
                    type="file"
                    accept="image/png, image/jpeg"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center space-x-2.5">
                    <img 
                      src={logoBase64} 
                      alt="Watermark stamp seal logo" 
                      className="h-10 w-10 object-contain rounded border pointer-events-none" 
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-bold text-slate-805 text-[11px]">Logo Dimuat</span>
                  </div>
                  <button 
                    onClick={() => setLogoBase64(null)}
                    className="text-red-500 font-bold hover:underline bg-transparent border-none outline-none"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-slate-600 font-bold mb-1">Skala Logo di Halaman ({logoSizePercent}%)</label>
              <input
                type="range"
                min="10"
                max="80"
                value={logoSizePercent}
                onChange={(e) => setLogoSizePercent(parseInt(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-bold mb-1.5">Transparansi Logo ({Math.round(logoOpacity * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.8"
                step="0.05"
                value={logoOpacity}
                onChange={(e) => setLogoOpacity(parseFloat(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>
        )}

        {/* Compile trigger */}
        <div className="pt-4 border-t border-slate-100 shrink-0">
          <button
            onClick={applyWatermark}
            disabled={!targetFile || (useImage && !logoBase64) || loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition cursor-pointer font-sans"
          >
            {loading ? (
              <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <Sliders className="h-4 w-4" />
            )}
            <span>Bubuhkan Watermark & Unduh</span>
          </button>
        </div>
      </div>

      {/* Col Right: PDF Selection File status dashboard */}
      <div className="lg:col-span-2 bg-white rounded-2xl shadow-lg border border-slate-200 p-6 flex flex-col h-full min-h-[420px] max-h-[500px]">
        <h4 className="text-md font-bold text-slate-800 border-b border-slate-100 pb-4 mb-4 shrink-0">
          Status Dokumen Utama
        </h4>

        {!targetFile ? (
          <div className="flex-1 border-2 border-dashed border-slate-205 hover:border-indigo-400 rounded-2xl flex flex-col items-center justify-center p-12 text-center text-slate-400 cursor-pointer transition shrink-0"
               onClick={() => document.getElementById("wm-pdffile")?.click()}>
            <BookOpen className="h-16 w-16 mb-3 text-slate-300 animate-pulse" />
            <p className="text-sm font-bold text-slate-700">Pilih Berkas PDF Sasaran</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              Silakan letakkan atau klik untuk memilih file PDF murni yang ingin dibubuhi cap hak cipta watermark.
            </p>
            <input
              id="wm-pdffile"
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-202 rounded-2xl flex items-center justify-between">
                <div className="flex items-center space-x-3.5 truncate">
                  <div className="h-10 w-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500 font-mono font-bold text-xs">
                    PDF
                  </div>
                  <div className="truncate pr-4">
                    <h5 className="text-xs font-bold text-slate-800 truncate max-w-[200px] sm:max-w-xs">{targetFile.name}</h5>
                    <p className="text-xxs text-slate-450 font-mono mt-0.5">Selesai diunggah • {(targetFile.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                </div>
                <button 
                  onClick={() => setTargetFile(null)}
                  className="text-xs text-red-500 hover:text-red-700 font-bold"
                >
                  Ubah File
                </button>
              </div>

              {/* Realtime Watermark Layout Preview Simulator mock */}
              <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 flex flex-col items-center justify-center min-h-[160px] max-h-[220px] relative overflow-hidden select-none">
                <span className="absolute top-2.5 left-3 text-[10px] font-bold text-indigo-400 font-mono tracking-wider flex items-center gap-1.5 uppercase">
                  <Sparkles className="h-3 w-3 animate-spin duration-3000" />
                  <span>Pratinjau Tata Letak</span>
                </span>
                
                {/* Background representation */}
                <span className="text-xxs text-slate-400 font-mono mb-4">Halaman Simulator PDF</span>

                {/* Simulated Watermark overlay container */}
                {useImage && logoBase64 ? (
                  <img 
                    src={logoBase64} 
                    alt="Simulated logo watermark stamp" 
                    className="object-contain max-h-[100px] select-none pointer-events-none transition duration-150 border-none rounded"
                    style={{
                      width: `${logoSizePercent * 1.5}px`,
                      opacity: logoOpacity
                    }}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  !useImage && wmText ? (
                    <div 
                      className="font-bold text-center tracking-widest break-words select-none pointer-events-none p-2 rounded transition-transform duration-100"
                      style={{
                        fontSize: `${Math.min(32, wmSize * 0.7)}px`,
                        color: wmColor,
                        opacity: wmOpacity,
                        transform: `rotate(${wmAngle}deg)`
                      }}
                    >
                      {wmText}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">Ketik tulisan cap di sebelah kiri untuk melihat simulasi.</span>
                  )
                )}
              </div>
            </div>

            <p className="text-[10px] text-slate-400 font-mono text-center">
              *Proses watermark dikerjakan 100% lokal di browser Anda secara instan dan aman tanpa kebocoran privasi dokumen ke server.*
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
