/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import Navbar from "./components/Navbar";
import PDFVisualEditor from "./components/PDFVisualEditor";
import PDFMergeSplit from "./components/PDFMergeSplit";
import ImageToPDF from "./components/ImageToPDF";
import PageOrganizer from "./components/PageOrganizer";
import WatermarkCompress from "./components/WatermarkCompress";
import AIPDFAssistant from "./components/AIPDFAssistant";
import PDFMetadataEditor from "./components/PDFMetadataEditor";
import { ActiveTab } from "./types";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("edit");

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans antialiased text-slate-800">
      {/* Dynamic Nav Header Menu */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      {/* Mapped Action screen area */}
      <main className="flex-1 overflow-hidden relative" id="app-main-view">
        {activeTab === "edit" && <PDFVisualEditor />}
        {activeTab === "merge" && <PDFMergeSplit />}
        {activeTab === "image-to-pdf" && <ImageToPDF />}
        {activeTab === "organize" && <PageOrganizer />}
        {activeTab === "watermark" && <WatermarkCompress />}
        {activeTab === "metadata" && <PDFMetadataEditor />}
        {activeTab === "ai-assistant" && <AIPDFAssistant />}
      </main>
    </div>
  );
}

