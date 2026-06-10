import React, { useState, useEffect, useRef, ChangeEvent, FormEvent } from "react";
import { 
  Sparkles, 
  Upload, 
  Trash2, 
  FileText, 
  BookOpen, 
  MessageSquare, 
  Send, 
  BookCopy, 
  Globe2, 
  RefreshCw,
  Copy,
  Check,
  Eye
} from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js";
const PDFJS_WORKER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";

export default function AIPDFAssistant() {
  const [file, setFile] = useState<File | null>(null);
  const [pagesCount, setPagesCount] = useState<number>(0);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [extractedText, setExtractedText] = useState<string>("");
  const [extractionProgress, setExtractionProgress] = useState<string>("");
  const [isExtracting, setIsExtracting] = useState<boolean>(false);

  // Active side panel tab
  const [activeSegment, setActiveSegment] = useState<"summary" | "chat" | "ocr">("summary");

  // Summary state
  const [summary, setSummary] = useState<string>("");
  const [loadingSummary, setLoadingSummary] = useState<boolean>(false);

  // Chat state
  const [chatInput, setChatInput] = useState<string>("");
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [loadingChat, setLoadingChat] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // OCR state
  const [ocrPageNum, setOcrPageNum] = useState<number>(1);
  const [ocrResult, setOcrResult] = useState<string>("");
  const [loadingOcr, setLoadingOcr] = useState<boolean>(false);
  const hiddenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Translation states
  const [translationResult, setTranslationResult] = useState<string>("");
  const [targetLang, setTargetLang] = useState<string>("English");
  const [loadingTrans, setLoadingTrans] = useState<boolean>(false);

  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Load PDFJS library
  useEffect(() => {
    if (!(window as any).pdfjsLib) {
      const script = document.createElement("script");
      script.src = PDFJS_CDN;
      script.async = true;
      script.onload = () => {
        const pdfjs = (window as any).pdfjsLib;
        pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      };
      document.head.appendChild(script);
    }
  }, []);

  // Scroll chat messages to bottom
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // Handle PDF load & Background Text Extraction with PDFJS text items
  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const pFile = e.target.files[0];
      setFile(pFile);
      setIsExtracting(true);
      setExtractedText("");
      setSummary("");
      setChatMessages([]);
      setOcrResult("");
      setTranslationResult("");

      try {
        const pdfjs = (window as any).pdfjsLib;
        if (!pdfjs) {
          alert("Pustaka pembaca PDF masih dimuat. Coba sedetik lagi.");
          setIsExtracting(false);
          setFile(null);
          return;
        }

        const arrayBuffer = await pFile.arrayBuffer();
        const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
        const doc = await loadingTask.promise;
        setPdfDoc(doc);
        setPagesCount(doc.numPages);

        // Perform text layers extraction loop
        let compiledText = "";
        for (let idx = 1; idx <= doc.numPages; idx++) {
          setExtractionProgress(`Mengekstrak teks halaman ${idx} dari ${doc.numPages}...`);
          const page = await doc.getPage(idx);
          const textContext = await page.getTextContent();
          const pageStrings = textContext.items.map((item: any) => item.str).join(" ");
          
          compiledText += `\n--- HALAMAN ${idx} ---\n` + pageStrings;
        }

        setExtractedText(compiledText);
        setChatMessages([
          { role: "assistant", content: `Halo! Saya telah berhasil memindai dokumen **"${pFile.name}"** (${doc.numPages} halaman).\n\nSaya telah mengekstrak teksnya dan siap membantu Anda. Silakan tanyakan apa saja terkait isi dokumen ini!` }
        ]);
      } catch (err) {
        console.error("Extraction error:", err);
        alert("Gagal mengekstrak teks PDF.");
      } finally {
        setIsExtracting(false);
        setExtractionProgress("");
      }
    }
  };

  // 1. TRIGGER AI SUMMARY
  const fetchSummary = async () => {
    if (!extractedText) return;
    setLoadingSummary(true);
    setSummary("");

    try {
      const res = await fetch("/api/pdf/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          text: extractedText,
          pagesCount: pagesCount
        })
      });

      const data = await res.json();
      if (res.ok) {
        setSummary(data.summary || "Gagal memperoleh ringkasan AI.");
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      console.error(err);
      setSummary(`Error: ${err.message || "Gagal memproses ringkasan dengan AI."}`);
    } finally {
      setLoadingSummary(false);
    }
  };

  // 2. TRIGGER CHAT MESSAGE ANSWER
  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || loadingChat) return;

    const userMsg: Message = { role: "user", content: chatInput };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput("");
    setLoadingChat(true);

    try {
      const chatHistoryAndActive = [...chatMessages, userMsg];
      const res = await fetch("/api/pdf/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: chatHistoryAndActive,
          contextText: extractedText
        })
      });

      const data = await res.json();
      if (res.ok) {
        setChatMessages(prev => [...prev, { role: "assistant", content: data.answer }]);
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      console.error(err);
      setChatMessages(prev => [...prev, { role: "assistant", content: `Gagal menjawab karena kendala koneksi server: **${err.message || "Unknown"}**` }]);
    } finally {
      setLoadingChat(false);
    }
  };

  // 3. TRIGGER MULTIMODAL AI OCR OF HIGH RES CANVAS RENDER
  const executeOcrOnPage = async () => {
    if (!pdfDoc) return;
    setLoadingOcr(true);
    setOcrResult("");
    setTranslationResult("");

    try {
      const page = await pdfDoc.getPage(ocrPageNum);
      const canvas = hiddenCanvasRef.current;
      if (!canvas) {
        setLoadingOcr(false);
        return;
      }

      // Render high resolution snapshot for Gemini Vision (scale 2.0 to catch details)
      const viewport = page.getViewport({ scale: 2.0 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setLoadingOcr(false);
        return;
      }

      await page.render({ canvasContext: ctx, viewport }).promise;

      // Extract image URL base64 representation
      const base64 = canvas.toDataURL("image/jpeg", 0.9);

      // Trigger server OCR vision API
      const res = await fetch("/api/pdf/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64 })
      });

      const data = await res.json();
      if (res.ok) {
        setOcrResult(data.text || "Teks kosong atau tidak ditemukan.");
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      console.error(err);
      setOcrResult(`Error OCR: ${err.message || "Gagal memproses gambar."}`);
    } finally {
      setLoadingOcr(false);
    }
  };

  // Translate targeted text field
  const translateText = async () => {
    const textToTranslate = ocrResult || extractedText.substring(0, 3000);
    if (!textToTranslate) return;
    setLoadingTrans(true);
    setTranslationResult("");

    try {
      const res = await fetch("/api/pdf/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          text: textToTranslate,
          targetLang
        })
      });

      const data = await res.json();
      if (res.ok) {
        setTranslationResult(data.translatedText || "Gagal menerjemahkan.");
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      console.error(err);
      setTranslationResult(`Error Translation: ${err.message || "Gagal menerjemahkan teks."}`);
    } finally {
      setLoadingTrans(false);
    }
  };

  // Copy text helper
  const copyToClipboard = (text: string, refId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(refId);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Render basic clean markdown-like styled texts inside HTML (e.g. bolding, headers, lists)
  const formatStyledText = (txt: string) => {
    if (!txt) return "";
    return txt.split("\n").map((line, idx) => {
      let trimmed = line.trim();
      if (trimmed.startsWith("###")) {
        return <h5 key={idx} className="text-sm font-bold text-slate-900 mt-3 mb-1">{trimmed.replace("###", "")}</h5>;
      }
      if (trimmed.startsWith("##")) {
        return <h4 key={idx} className="text-md font-bold text-indigo-700 mt-4 mb-2">{trimmed.replace("##", "")}</h4>;
      }
      if (trimmed.startsWith("#")) {
        return <h3 key={idx} className="text-lg font-bold text-indigo-800 mt-4 mb-2">{trimmed.replace("#", "")}</h3>;
      }
      if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
        return (
          <li key={idx} className="ml-4 list-disc text-xs text-slate-700 my-1">
            {trimmed.substring(1).trim().replace(/\*\*(.*?)\*\*/g, "$1")}
          </li>
        );
      }
      
      // Inline bold format finder with standard react splits
      const boldParts = line.split(/\*\*(.*?)\*\*/g);
      if (boldParts.length > 1) {
        return (
          <p key={idx} className="text-xs text-slate-700 my-1.5 leading-relaxed">
            {boldParts.map((p, i) => i % 2 === 1 ? <strong key={i} className="text-slate-900 font-bold">{p}</strong> : p)}
          </p>
        );
      }

      return <p key={idx} className="text-xs text-slate-705 my-1.5 leading-relaxed">{line}</p>;
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-4 gap-6 items-start h-[calc(100vh-4rem)] overflow-hidden leading-relaxed">
      
      {/* COLUMN 1: File Status and OCR Hidden Canvas (takes 1 width) */}
      <div className="lg:col-span-1 bg-white rounded-2xl shadow-lg border border-slate-200 p-5 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto shrink-0">
        <div className="flex items-center space-x-3.5 border-b border-slate-150 pb-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Sparkles className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest">Asisten PDF AI</h3>
            <p className="text-[10px] text-slate-500 font-semibold">Bertenaga Gemini 3.5-Flash</p>
          </div>
        </div>

        {/* Upload options */}
        {!file ? (
          <div className="border-2 border-dashed border-slate-202 hover:border-indigo-400 p-6 rounded-xl text-center cursor-pointer transition flex flex-col items-center justify-center"
               onClick={() => document.getElementById("ai-pdf-loader")?.click()}>
            <Upload className="h-10 w-10 text-slate-300 mb-2 animate-bounce" />
            <span className="text-xs font-bold text-slate-700">Analisis PDF dengan AI</span>
            <span className="text-[9px] text-slate-400 mt-1">Ubah PDF ke teks, ringkas, & chat obrolan bebas.</span>
            <input 
              id="ai-pdf-loader"
              type="file" 
              accept="application/pdf" 
              className="hidden" 
              onChange={handleFileChange}
            />
          </div>
        ) : (
          <div className="space-y-3.5 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex items-center space-x-2.5 truncate">
                <FileText className="h-8 w-8 text-indigo-500 shrink-0" />
                <div className="truncate pr-2">
                  <h5 className="font-bold text-slate-800 truncate" title={file.name}>{file.name}</h5>
                  <p className="text-[9px] text-slate-400 font-mono mt-0.5">{pagesCount} Halaman • {(file.size / 1024).toFixed(0)} KB</p>
                </div>
              </div>
              <button 
                onClick={() => { setFile(null); setExtractedText(""); setSummary(""); setChatMessages([]); }}
                className="w-full text-center text-[10px] font-bold text-red-500 hover:text-red-700 mt-2 hover:underline"
              >
                Ganti Berkas PDF
              </button>
            </div>

            {/* Menu Segments */}
            <div className="flex flex-col space-y-1.5 border-t border-slate-200 pt-3">
              {[
                { id: "summary", label: "Ringkasan AI", desc: "Intisari & poin penting dokumen" },
                { id: "chat", label: "Tanya PDF AI", desc: "Asisten tanya jawab dokumen" },
                { id: "ocr", label: "Ekstraksi & OCR", desc: "Vision OCR & Penerjemah halaman" }
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => setActiveSegment(item.id as any)}
                  className={`w-full text-left p-2 rounded-xl border flex flex-col transition ${
                    activeSegment === item.id 
                      ? "bg-slate-900 border-slate-900 text-white shadow-sm" 
                      : "bg-white border-slate-150 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="font-bold text-xs">{item.label}</span>
                  <span className={`text-[9px] ${activeSegment === item.id ? "text-slate-300" : "text-slate-400"}`}>{item.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Background text extraction feedback info */}
        {isExtracting && (
          <div className="p-3 bg-slate-950 text-white rounded-xl text-[10px] font-mono leading-normal border border-slate-800">
            <span className="h-3 w-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin inline-block mr-1.5 align-middle"></span>
            <span>{extractionProgress}</span>
          </div>
        )}

        {/* Hidden Canvas used for OCR Page Vision snapshot rendering */}
        <canvas ref={hiddenCanvasRef} className="hidden" />
      </div>

      {/* COLUMN 2-4: Focused Details Screen Pane (takes remaining 3 blocks) */}
      <div className="lg:col-span-3 bg-white rounded-2xl shadow-lg border border-slate-200 h-full max-h-[calc(100vh-6rem)] flex flex-col overflow-hidden">
        
        {/* No document active cover */}
        {!file ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400 text-center">
            <Sparkles className="h-16 w-16 text-indigo-200 mb-3 animate-pulse" />
            <h4 className="text-md font-bold text-slate-700">Analisis Cepat & Terjemahan PDF</h4>
            <p className="text-xs text-slate-450 max-w-sm mt-1">
              Hubungkan berkas PDF Anda di sebelah kiri untuk menginstansiasi Gemini AI. Anda bisa meringkas ratusan halaman dokumen, mengobrol, serta menterjemahkan teks murni secara aman dan instan.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 relative">
            
            {/* TAB 1: RINGKASAN AI */}
            {activeSegment === "summary" && (
              <div className="flex-1 flex flex-col min-h-0 p-6 overflow-y-auto scrollbar-thin">
                <div className="flex justify-between items-center border-b pb-3 mb-4 shrink-0">
                  <div>
                    <h4 className="text-md font-bold text-slate-800">Ringkasan Dokumen Bertenaga AI</h4>
                    <p className="text-xs text-slate-500">Menganalisis dokumen secara utuh dan terperinci.</p>
                  </div>
                  <button
                    onClick={fetchSummary}
                    disabled={loadingSummary}
                    className="py-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition"
                  >
                    {loadingSummary ? (
                      <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    ) : (
                      <BookCopy className="h-3.5 w-3.5" />
                    )}
                    <span>{summary ? "Buat Ulang Ringkasan" : "Mulai Ringkas Dokumen"}</span>
                  </button>
                </div>

                {/* Ringkasan Output body */}
                <div className="flex-1 bg-slate-50 border rounded-2xl p-4.5 overflow-y-auto leading-relaxed relative min-h-[180px]">
                  {loadingSummary ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50/80 p-8 text-center text-slate-550 h-full">
                      <RefreshCw className="h-9 w-9 text-indigo-505 animate-spin mb-2" />
                      <p className="text-xs font-bold text-slate-705">Membaca dokumen Anda secara utuh...</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Gemini AI sedang menstruktur ringkasan bullet point yang informatif.</p>
                    </div>
                  ) : summary ? (
                    <div className="relative">
                      {/* Copy summary button */}
                      <button
                        onClick={() => copyToClipboard(summary, "sum")}
                        className="absolute top-0 right-0 p-1.5 bg-white border rounded shadow hover:text-indigo-600 flex items-center gap-1 cursor-pointer text-xs"
                        title="Copy Ringkasan"
                      >
                        {copiedText === "sum" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5 text-slate-550" />}
                        <span className="text-[10px] font-bold">{copiedText === "sum" ? "Disalin!" : "Salin"}</span>
                      </button>

                      <article className="prose prose-sm max-w-none pr-12">
                        {formatStyledText(summary)}
                      </article>
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center py-12 text-slate-400 text-center">
                      <FileText className="h-12 w-12 mb-2 text-slate-300" />
                      <p className="text-xs font-semibold">Teks PDF berhasil dimuat ({extractedText.length} karakter)</p>
                      <p className="text-[10px] text-slate-400 mt-1">Harap klik tombol miring "Mulai Ringkas Dokumen" di kanan atas untuk memulai analisis.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: CHAT TANYA PDF */}
            {activeSegment === "chat" && (
              <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
                {/* Visual Header */}
                <div className="bg-white border-b px-6 py-3.5 shrink-0 flex items-center space-x-3.5">
                  <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <MessageSquare className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                      <span>Tanya Jawab PDF Bersama AI</span>
                    </h4>
                    <p className="text-[10px] text-slate-400">Ajukan pertanyaan spesifik seperti "Apa kesimpulan dari bab 3?", "Sebutkan poin pembayarannya", dsb.</p>
                  </div>
                </div>

                {/* Messages Panel Container */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3.5 scrollbar-thin">
                  {chatMessages.map((msg, index) => {
                    const isAi = msg.role === "assistant";
                    return (
                      <div 
                        key={index}
                        className={`flex ${isAi ? "justify-start" : "justify-end"} animate-fadeIn`}
                      >
                        <div className={`max-w-[85%] rounded-2xl p-3.5 text-xs shadow-sm shadow-slate-100 ${
                          isAi 
                            ? "bg-white border text-slate-800 rounded-tl-none" 
                            : "bg-indigo-600 text-white rounded-tr-none font-medium"
                        }`}>
                          <div className="prose max-w-none">
                            {formatStyledText(msg.content)}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Typing placeholder loader */}
                  {loadingChat && (
                    <div className="flex justify-start animate-fadeIn">
                      <div className="bg-white border rounded-2xl rounded-tl-none p-3.5 text-xs flex items-center space-x-2 shadow-sm">
                        <span className="h-1.5 w-1.5 bg-indigo-600 rounded-full animate-bounce"></span>
                        <span className="h-1.5 w-1.5 bg-indigo-600 rounded-full animate-bounce delay-150"></span>
                        <span className="h-1.5 w-1.5 bg-indigo-600 rounded-full animate-bounce delay-300"></span>
                        <span className="text-[10px] text-slate-405 font-mono">AI sedang membaca dokumen...</span>
                      </div>
                    </div>
                  )}
                  <div ref={scrollRef} />
                </div>

                {/* Submit Field Input form */}
                <form 
                  onSubmit={sendMessage}
                  className="bg-white border-t px-4 py-3 shrink-0 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Tanyakan sesuatu terkait isi dokumen PDF ini..."
                    disabled={loadingChat}
                    className="flex-1 p-2.5 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || loadingChat}
                    className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-205 text-white rounded-xl transition cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: EXTRAKSI & AI VISION OCR */}
            {activeSegment === "ocr" && (
              <div className="flex-1 flex flex-col min-h-0 p-6 overflow-y-auto scrollbar-thin">
                
                {/* Header Title */}
                <div className="border-b pb-3.5 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
                  <div>
                    <h4 className="text-md font-bold text-slate-805">Ekstraksi Halaman & Vision OCR</h4>
                    <p className="text-xs text-slate-500 font-medium">Render halaman PDF menjadi gambar beresolusi tinggi, panggil AI Vision OCR demi hasil ekstraksi karakter presisi.</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 text-xs font-semibold">
                    <span>Halaman:</span>
                    <select
                      value={ocrPageNum}
                      onChange={(e) => setOcrPageNum(parseInt(e.target.value))}
                      className="p-1 border border-slate-300 rounded focus:outline-indigo-500 text-xs font-bold"
                    >
                      {Array.from({ length: pagesCount }).map((_, i) => (
                        <option key={i} value={i + 1}>Page {i + 1}</option>
                      ))}
                    </select>

                    <button
                      onClick={executeOcrOnPage}
                      disabled={loadingOcr}
                      className="py-1.5 px-3 bg-indigo-600 hover:bg-indigo-750 text-white rounded font-bold text-xs flex overflow-hidden shadow-sm"
                    >
                      {loadingOcr ? "Memindai..." : "Jalankan AI OCR"}
                    </button>
                  </div>
                </div>

                {/* Subcontent Layout split panes */}
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 min-h-0">
                  
                  {/* Left Pane: Scan Text result Box */}
                  <div className="bg-slate-50 border rounded-2xl p-4 flex flex-col">
                    <h5 className="text-xs font-bold text-slate-800 mb-2 uppercase tracking-wide flex items-center justify-between">
                      <span>Hasil Ekstraksi OCR Page {ocrPageNum}</span>
                      {ocrResult && (
                        <button 
                          onClick={() => copyToClipboard(ocrResult, "ocr")}
                          className="text-indigo-605 font-bold hover:underline flex items-center gap-0.5"
                        >
                          {copiedText === "ocr" ? "Disalin!" : "Salin Teks"}
                        </button>
                      )}
                    </h5>

                    <div className="flex-1 p-3 bg-white border rounded-xl overflow-y-auto leading-relaxed relative min-h-[150px]">
                      {loadingOcr ? (
                        <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center p-4 text-center">
                          <span className="h-6 w-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-2"></span>
                          <span className="text-xs font-bold text-slate-705">Gemini AI sedang membaca tata letak dokumen...</span>
                        </div>
                      ) : ocrResult ? (
                        <div className="text-xs text-slate-705 space-y-1">
                          {formatStyledText(ocrResult)}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 text-center mt-12">
                          Pilih nomor halaman dan klik tombol miring "Jalankan AI OCR" untuk memanggil kecerdasan visual murni membaca teks tersembunyi berformat gambar.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right Pane: Translation block */}
                  <div className="bg-slate-50 border rounded-2xl p-4 flex flex-col">
                    <div className="flex items-center justify-between border-b pb-2 mb-2 shrink-0">
                      <h5 className="text-xs font-bold text-slate-800 uppercase tracking-widest">Alat Penerjemah AI</h5>
                      
                      <div className="flex items-center gap-1">
                        <select
                          value={targetLang}
                          onChange={(e) => setTargetLang(e.target.value)}
                          className="p-1 border border-slate-300 rounded text-[10px] bg-white font-bold"
                        >
                          <option value="Bahasa Indonesia">Indonesian</option>
                          <option value="English">English</option>
                          <option value="Mandarin">Mandarin (Cina)</option>
                          <option value="Japanese">Japanese (Jepang)</option>
                          <option value="Arabic">Arabic (Arab)</option>
                        </select>
                        <button
                          disabled={loadingTrans || (!ocrResult && !extractedText)}
                          onClick={translateText}
                          className="py-1 px-2.5 bg-slate-900 border border-slate-900 hover:bg-slate-805 text-white rounded text-[10px] font-bold"
                        >
                          {loadingTrans ? "Terjemahkan..." : "Terjemah"}
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 p-3 bg-white border rounded-xl overflow-y-auto leading-relaxed relative min-h-[150px]">
                      {loadingTrans ? (
                        <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center p-4">
                          <Globe2 className="h-6 w-6 text-indigo-500 animate-spin mb-1.5" />
                          <span className="text-xs font-bold text-slate-700">Menerjemahkan teks dokumen...</span>
                        </div>
                      ) : translationResult ? (
                        <div className="text-xs text-slate-700 whitespace-pre-wrap relative pr-6">
                          <button 
                            onClick={() => copyToClipboard(translationResult, "trans")}
                            className="absolute top-0 right-0 p-1 bg-slate-100 hover:bg-slate-200 rounded"
                            title="Salin hasil terjemahan"
                          >
                            {copiedText === "trans" ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3 text-slate-400" />}
                          </button>
                          {translationResult}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 text-center mt-12">
                          Hasil terjemahan ke bahasa terpilih akan dimunculkan di sini secara komprehensif.
                        </p>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            )}

          </div>
        )}

      </div>

    </div>
  );
}
