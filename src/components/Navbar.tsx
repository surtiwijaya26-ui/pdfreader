import { 
  FileEdit, 
  Layers, 
  Image as ImageIcon, 
  FolderSync, 
  Bookmark, 
  Sparkles, 
  Menu,
  Tag
} from "lucide-react";
import { ActiveTab } from "../types";

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
}

export default function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const menuItems = [
    { id: "edit", label: "Edit PDF", icon: FileEdit, desc: "Teks, Gambar, Tanda Tangan" },
    { id: "merge", label: "Gabung & Pisah", icon: Layers, desc: "Merge / Split PDF" },
    { id: "image-to-pdf", label: "Gambar ke PDF", icon: ImageIcon, desc: "Konversi JPG/PNG" },
    { id: "organize", label: "Kelola Halaman", icon: FolderSync, desc: "Rotasi & Hapus Halaman" },
    { id: "watermark", label: "Watermark", icon: Bookmark, desc: "Tambah Hak Cipta / Logo" },
    { id: "metadata", label: "Metadata Properti", icon: Tag, desc: "Judul, Penulis, & Kata Kunci" },
    { id: "ai-assistant", label: "Asisten AI", icon: Sparkles, desc: "AI Ringkasan, OCR, & Chat" },
  ] as const;

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Branding */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab("edit")}>
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="font-bold text-lg text-white">PDF</span>
            </div>
            <div>
              <h1 className="text-xl font-bold font-sans tracking-tight text-white flex items-center gap-1.5">
                PDF Master <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-medium border border-indigo-500/30">Gratis & Lengkap</span>
              </h1>
              <p className="text-xxs text-slate-450 font-mono tracking-wide">SOFTWARE VERSI PRO INDONESIA</p>
            </div>
          </div>

          {/* Nav Items - Desktop */}
          <nav className="hidden lg:flex space-x-1" id="desktop-menu">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-btn-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center px-4 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/10 scale-105"
                      : "text-slate-300 hover:bg-slate-805 hover:text-white"
                  }`}
                >
                  <Icon className={`h-4.5 w-4.5 mb-1 ${isActive ? "text-white" : "text-indigo-400"}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Mobile Nav Subbar */}
      <div className="lg:hidden bg-slate-850 p-2 overflow-x-auto border-t border-slate-800 shadow-inner scrollbar-none">
        <div className="flex space-x-2 min-w-max">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-btn-mob-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
