/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  Download, 
  FileText, 
  FileCode, 
  Printer, 
  RefreshCw, 
  Search, 
  Pencil, 
  Palette, 
  Grid, 
  Compass,
  CheckCircle2,
  Loader2,
  User,
  Layers,
  Globe,
  Sparkles,
  AlertCircle,
  Type as TypeIcon,
  Type,
  Maximize,
  Layout
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { generateWorksheetData, generateColoringImage, type WorksheetData } from './services/geminiService';
import { cn } from './lib/utils';

// --- Components ---

const PageWrapper = ({ children, id, title, teacherName, paperStyle }: { children: React.ReactNode; id: string; title: string; teacherName: string; paperStyle: string; key?: any }) => (
  <div 
    id={id} 
    className={cn(
      "bg-white w-[210mm] h-[297mm] p-12 shadow-2xl mx-auto mb-12 border border-gray-100 flex flex-col print:shadow-none print:m-0 print:border-none overflow-hidden relative",
      paperStyle === 'lined' && "bg-[linear-gradient(#e5e7eb_1px,transparent_1px)] bg-[length:100%_2rem]",
      paperStyle === 'grid' && "bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] bg-[length:1rem_1rem]"
    )}
    style={{ pageBreakAfter: 'always' }}
  >
    {/* Header Fields */}
    <div className="grid grid-cols-3 gap-4 mb-6 text-[10px] font-mono uppercase tracking-widest border-b border-stone-200 pb-4 relative z-10">
      <div className="flex flex-col gap-1">
        <span className="opacity-50">Teacher:</span>
        <span className="border-b border-stone-300 h-4">{teacherName}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="opacity-50">Date:</span>
        <span className="border-b border-stone-300 h-4">{new Date().toLocaleDateString()}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="opacity-50">Parents Signature:</span>
        <span className="border-b border-stone-300 h-4"></span>
      </div>
    </div>

    <div className="flex justify-between items-center border-b-2 border-black pb-4 mb-8 relative z-10">
      <h2 className="text-2xl font-bold uppercase tracking-widest font-mono">{title}</h2>
      <div className="text-sm font-mono opacity-50">DPSS KIDS TEST • PAGE {id.split('-')[1]}</div>
    </div>
    <div className="flex-grow relative z-10 flex flex-col min-h-0">
      {children}
    </div>
    <div className="mt-8 pt-4 border-t border-gray-200 flex justify-between text-xs font-mono text-gray-400 relative z-10">
      <span>Student Name: __________________________</span>
      <span>Score: ________ / ________</span>
    </div>
  </div>
);

const TracingLine = ({ word, count, fontSize, fontFamily }: { word: string; count: number; fontSize: number; fontFamily: string; key?: any }) => {
  const repeatedWord = Array(count).fill(word.toUpperCase()).join('   ');
  return (
    <div className="mb-6">
      <div 
        className="text-gray-200 border-b border-dashed border-gray-300 pb-2 mb-2 select-none whitespace-nowrap overflow-hidden" 
        style={{ 
          fontFamily: fontFamily,
          fontSize: `${fontSize}px`,
          lineHeight: '1.2',
          letterSpacing: '0.1em'
        }}
      >
        {repeatedWord}
      </div>
      <div className="h-12 border-b-2 border-gray-100"></div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [data, setData] = useState<WorksheetData | null>(null);
  const [coloringImage, setColoringImage] = useState<string | null>(null);
  const [busySceneImage, setBusySceneImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState('Animals');
  const [teacherName, setTeacherName] = useState('');
  const [level, setLevel] = useState(1);
  const [customWords, setCustomWords] = useState('');
  const [tracingWords, setTracingWords] = useState('cat:5, C:10');
  const [foundObjects, setFoundObjects] = useState<Record<string, number>>({});
  const [tracingFontSize, setTracingFontSize] = useState(64);
  const [tracingFontFamily, setTracingFontFamily] = useState('"Courier New", Courier, monospace');
  const [paperStyle, setPaperStyle] = useState('plain');
  const [isExporting, setIsExporting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setData(null);
    setColoringImage(null);
    setFoundObjects({});
    try {
      const words = customWords.split(',').map(w => w.trim()).filter(w => w.length > 0);
      
      const tracing = tracingWords.split(',').map(item => {
        const [text, count] = item.split(':').map(s => s.trim());
        return {
          text: text || '',
          count: parseInt(count) || 1
        };
      }).filter(t => t.text.length > 0);

      const result = await generateWorksheetData(theme, words, level, tracing);
      setData(result);

      // Generate images
      await Promise.all([
        fetchImage(result.coloringObject.imagePrompt, setColoringImage),
        fetchImage(result.busyScene.imagePrompt, setBusySceneImage)
      ]);
    } catch (err: any) {
      console.error("Generation failed:", err);
      setError(err.message || "Failed to generate worksheet. Please check your API key.");
    } finally {
      setLoading(false);
    }
  };

  const fetchImage = async (prompt: string, setter: (url: string | null) => void) => {
    try {
      const imageUrl = await generateColoringImage(prompt);
      setter(imageUrl);
    } catch (imgErr) {
      console.error("Image generation failed:", imgErr);
    }
  };

  const exportToPDF = async () => {
    if (!containerRef.current) return;
    setIsExporting(true);
    
    try {
      // Save current scroll position
      const scrollY = window.scrollY;
      window.scrollTo(0, 0);

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pages = containerRef.current.querySelectorAll('[id^="page-"]');
      
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i] as HTMLElement;
        
        // Force A4 dimensions for capture
        const originalStyle = page.style.cssText;
        page.style.width = '210mm';
        page.style.height = '297mm';
        page.style.margin = '0';
        page.style.boxShadow = 'none';

        const canvas = await html2canvas(page, { 
          scale: 2,
          useCORS: true,
          logging: false,
          width: 794, // 210mm at 96dpi * 2 (scale) is roughly this, but html2canvas handles it
          height: 1123,
          backgroundColor: '#ffffff'
        });

        // Restore style
        page.style.cssText = originalStyle;

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
      }
      
      pdf.save(`DPSS-Kids-Test-${theme}.pdf`);
      
      // Restore scroll position
      window.scrollTo(0, scrollY);
    } catch (err) {
      console.error("PDF export failed:", err);
      alert("Failed to export PDF. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const exportToHTML = () => {
    if (!containerRef.current) return;
    setIsExporting(true);
    try {
      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>DPSS Kids Test - ${theme}</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
              @media print { .no-print { display: none; } }
              body { background: #f3f4f6; }
            </style>
          </head>
          <body>
            <div class="p-8">
              ${containerRef.current.innerHTML}
            </div>
          </body>
        </html>
      `;
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DPSS-Kids-Test-${theme}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("HTML export failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const exportToWord = () => {
    if (!containerRef.current) return;
    setIsExporting(true);
    try {
      const content = containerRef.current.innerHTML;
      const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export HTML to Word</title><style>body { font-family: sans-serif; }</style></head><body>";
      const footer = "</body></html>";
      const sourceHTML = header + content + footer;
      
      const blob = new Blob(['\ufeff', sourceHTML], {
        type: 'application/msword'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DPSS-Kids-Test-${theme}.doc`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Word export failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 font-sans selection:bg-stone-900 selection:text-stone-100">
      {/* Header / Controls */}
      <header className="sticky top-0 z-50 bg-stone-100/80 backdrop-blur-md border-b border-stone-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-stone-900 rounded-full flex items-center justify-center text-stone-100">
            <Pencil size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold uppercase tracking-tighter">DPSS Kids Test</h1>
            <p className="text-[10px] uppercase tracking-widest opacity-50">Worksheet Generator</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center gap-1 px-3">
              <Palette size={14} className="text-stone-400" />
              <input 
                type="text" 
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder="Theme"
                className="py-2 bg-transparent outline-none text-sm w-24"
              />
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <User size={14} className="text-stone-400" />
              <input 
                type="text" 
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="Teacher"
                className="py-2 bg-transparent outline-none text-sm w-24"
              />
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <Layers size={14} className="text-stone-400" />
              <select 
                value={level}
                onChange={(e) => setLevel(Number(e.target.value))}
                className="py-2 bg-transparent outline-none text-sm w-20 appearance-none cursor-pointer"
              >
                {[...Array(10)].map((_, i) => (
                  <option key={i+1} value={i+1}>Lvl {i+1}</option>
                ))}
              </select>
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <Layout size={14} className="text-stone-400" />
              <select 
                value={paperStyle}
                onChange={(e) => setPaperStyle(e.target.value)}
                className="py-2 bg-transparent outline-none text-sm w-24 appearance-none cursor-pointer"
              >
                <option value="plain">Plain</option>
                <option value="lined">Lined</option>
                <option value="grid">Grid</option>
              </select>
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <Search size={14} className="text-stone-400" />
              <input 
                type="text" 
                value={customWords}
                onChange={(e) => setCustomWords(e.target.value)}
                placeholder="Word Search Words..."
                className="py-2 bg-transparent outline-none text-sm w-32"
              />
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <Pencil size={14} className="text-stone-400" />
              <input 
                type="text" 
                value={tracingWords}
                onChange={(e) => setTracingWords(e.target.value)}
                placeholder="Tracing (e.g. cat:5, C:10)..."
                className="py-2 bg-transparent outline-none text-sm w-48"
              />
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <Maximize size={14} className="text-stone-400" />
              <input 
                type="number" 
                value={tracingFontSize}
                onChange={(e) => setTracingFontSize(Number(e.target.value))}
                className="py-2 bg-transparent outline-none text-sm w-12"
                title="Tracing Font Size"
              />
            </div>
            <div className="w-px h-6 bg-stone-200"></div>
            <div className="flex items-center gap-1 px-3">
              <TypeIcon size={14} className="text-stone-400" />
              <select 
                value={tracingFontFamily}
                onChange={(e) => setTracingFontFamily(e.target.value)}
                className="py-2 bg-transparent outline-none text-sm w-32 appearance-none cursor-pointer"
              >
                <option value='"Courier New", Courier, monospace'>Courier</option>
                <option value='Arial, sans-serif'>Arial</option>
                <option value='"Times New Roman", Times, serif'>Times</option>
                <option value='Georgia, serif'>Georgia</option>
              </select>
            </div>
            <button 
              onClick={handleGenerate}
              disabled={loading}
              className="bg-stone-900 text-stone-100 px-6 py-2 rounded-full text-sm font-bold uppercase tracking-wider hover:bg-stone-800 transition-colors disabled:opacity-50 flex items-center gap-2 ml-auto"
            >
              {loading ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
              Generate
            </button>
          </div>
          {error && (
            <p className="text-[10px] text-rose-500 font-mono uppercase tracking-widest text-center animate-pulse">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={exportToPDF} 
            disabled={!data || isExporting} 
            className="p-2 hover:bg-stone-200 rounded-lg transition-colors disabled:opacity-30 relative" 
            title="Export PDF"
          >
            {isExporting ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
          </button>
          <button 
            onClick={exportToWord} 
            disabled={!data || isExporting} 
            className="p-2 hover:bg-stone-200 rounded-lg transition-colors disabled:opacity-30" 
            title="Export Word"
          >
            <FileText size={20} />
          </button>
          <button 
            onClick={exportToHTML} 
            disabled={!data || isExporting} 
            className="p-2 hover:bg-stone-200 rounded-lg transition-colors disabled:opacity-30" 
            title="Export HTML"
          >
            <FileCode size={20} />
          </button>
          <button 
            onClick={() => window.print()} 
            disabled={!data || isExporting} 
            className="p-2 hover:bg-stone-200 rounded-lg transition-colors disabled:opacity-30" 
            title="Print"
          >
            <Printer size={20} />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto py-12 px-6">
        <AnimatePresence mode="wait">
          {!data && !loading && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="text-center py-32"
            >
              <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-stone-200 mb-6 text-stone-400">
                <Compass size={48} />
              </div>
              <h2 className="text-3xl font-light italic serif mb-4">Start your creative journey</h2>
              <p className="text-stone-500 max-w-md mx-auto">Enter a theme above and click generate to create a custom 4-page worksheet for kids.</p>
            </motion.div>
          )}

          {loading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-32 gap-4"
            >
              <Loader2 className="animate-spin text-stone-900" size={48} />
              <p className="text-stone-500 font-mono text-sm animate-pulse uppercase tracking-widest">Generating educational magic...</p>
            </motion.div>
          )}

          {data && !loading && (
            <motion.div 
              ref={containerRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-12"
            >
              {/* Page 1: Coloring & Tracing */}
              <PageWrapper id="page-1" title="Coloring & Tracing" teacherName={teacherName} paperStyle={paperStyle}>
                <div className="flex flex-col h-full gap-8">
                  {/* Top Half: Coloring (50%) */}
                  <div className="flex-1 min-h-0 border-4 border-stone-900 rounded-3xl p-6 flex flex-col items-center justify-center relative overflow-hidden bg-white">
                    <div className="absolute top-4 left-4 text-[10px] font-bold uppercase tracking-widest opacity-20">Color Me!</div>
                    <div className="flex-grow w-full flex items-center justify-center relative">
                      {coloringImage ? (
                        <img 
                          src={coloringImage} 
                          alt={data.coloringObject.name} 
                          className="max-w-full max-h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-48 h-48 border-2 border-dashed border-stone-300 rounded-full flex items-center justify-center">
                            <Palette size={80} className="text-stone-200" />
                          </div>
                          <button 
                            onClick={() => fetchImage(data.coloringObject.imagePrompt, setColoringImage)}
                            className="text-xs font-bold text-emerald-600 hover:underline flex items-center gap-1"
                          >
                            <RefreshCw size={12} /> Retry Image
                          </button>
                        </div>
                      )}
                    </div>
                    <h3 className="mt-4 text-3xl font-black uppercase tracking-tighter">{data.coloringObject.name}</h3>
                  </div>
                  
                  {/* Bottom Half: Tracing (50%) */}
                  <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                    <div className="mb-4 text-[10px] font-bold uppercase tracking-widest opacity-20">Trace the letters and words:</div>
                    <div className="flex-grow space-y-2 overflow-y-auto pr-2">
                      {data.tracingWords.map((item, i) => (
                        <TracingLine key={i} word={item.text} count={item.count} fontSize={tracingFontSize} fontFamily={tracingFontFamily} />
                      ))}
                    </div>
                  </div>
                </div>
              </PageWrapper>

              {/* Page 2: Hidden Object */}
              <PageWrapper id="page-2" title="Hidden Objects" teacherName={teacherName} paperStyle={paperStyle}>
                <div className="mb-6 p-4 bg-stone-50 rounded-2xl border border-stone-200">
                  <h3 className="text-sm font-bold mb-3 uppercase tracking-tight">Find these items:</h3>
                  <div className="grid grid-cols-5 gap-3">
                    {data.hiddenObjects.map((obj, i) => {
                      const foundCount = foundObjects[obj.name] || 0;
                      const isCompleted = foundCount >= obj.count;
                      return (
                        <div key={i} className={cn(
                          "flex flex-col items-center p-2 border rounded-xl transition-all",
                          isCompleted ? "bg-emerald-50 border-emerald-200 opacity-50" : "bg-white border-stone-200"
                        )}>
                          <div className="text-xl mb-1 grayscale">
                            {obj.icon}
                          </div>
                          <span className="text-[8px] font-bold uppercase text-center leading-tight">{obj.name}</span>
                          <span className="text-[10px] font-mono mt-1">
                            {foundCount} / {obj.count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex-grow border-4 border-stone-900 rounded-3xl relative min-h-[500px] overflow-hidden bg-white">
                  {/* Background Scene (Busy Scene) */}
                  <div className="absolute inset-0 pointer-events-none">
                    {busySceneImage ? (
                      <img 
                        src={busySceneImage} 
                        alt="Busy Scene" 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-stone-100 uppercase font-black text-8xl rotate-12 opacity-10">
                        {theme}
                      </div>
                    )}
                  </div>

                  <div className="absolute inset-0 p-8">
                    {data.hiddenObjects.map((obj, i) => (
                      Array.from({ length: obj.count }).map((_, j) => {
                        const objId = `${obj.name}-${j}`;
                        const isFound = (foundObjects[obj.name] || 0) > j;
                        
                        // Deterministic random positions based on index
                        const top = ((i * 19 + j * 31) % 70) + 15;
                        const left = ((i * 29 + j * 17) % 70) + 15;
                        const rotation = (i * 60 + j * 45) % 360;

                        return (
                          <button
                            key={objId}
                            onClick={() => {
                              if (!isFound) {
                                setFoundObjects(prev => ({
                                  ...prev,
                                  [obj.name]: (prev[obj.name] || 0) + 1
                                }));
                              }
                            }}
                            className={cn(
                              "absolute transform transition-all duration-300 hover:scale-125 cursor-pointer p-2 rounded-full z-20",
                              isFound ? "opacity-100 scale-150 text-emerald-500 pointer-events-none" : "opacity-60 grayscale hover:opacity-100"
                            )}
                            style={{ 
                              top: `${top}%`, 
                              left: `${left}%`,
                              rotate: `${rotation}deg`
                            }}
                          >
                            <div className="text-3xl">
                              {isFound ? <CheckCircle2 /> : obj.icon}
                            </div>
                          </button>
                        );
                      })
                    ))}
                  </div>
                  <div className="absolute bottom-4 left-0 right-0 text-center z-30">
                    <p className="text-stone-400 font-bold italic serif text-sm bg-white/90 backdrop-blur-sm inline-block px-4 py-1 rounded-full shadow-md border border-stone-100">
                      Click on the items to find them!
                    </p>
                  </div>
                </div>
              </PageWrapper>

              {/* Page 3: Word Search */}
              <PageWrapper id="page-3" title="Word Search" teacherName={teacherName} paperStyle={paperStyle}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-12 h-full">
                  <div className="md:col-span-2 flex items-center justify-center">
                    <div 
                      className="grid gap-1 border-4 border-stone-900 p-4 bg-white shadow-xl rounded-2xl"
                      style={{ gridTemplateColumns: `repeat(${data.wordSearch.grid[0].length}, minmax(0, 1fr))` }}
                    >
                      {data.wordSearch.grid.map((row, ri) => (
                        row.map((char, ci) => (
                          <div 
                            key={`${ri}-${ci}`} 
                            className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center font-bold text-lg border border-stone-100 hover:bg-stone-900 hover:text-stone-100 transition-colors cursor-default select-none rounded-md"
                          >
                            {char.toUpperCase()}
                          </div>
                        ))
                      ))}
                    </div>
                  </div>
                  
                  <div className="flex flex-col justify-center space-y-4">
                    <h3 className="text-xl font-bold uppercase tracking-widest border-b-2 border-stone-900 pb-2 mb-4">Word List</h3>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                      {data.wordSearch.words.map((word, i) => (
                        <div key={i} className="flex items-center gap-3 group cursor-pointer">
                          <div className="w-4 h-4 border-2 border-stone-200 rounded-full flex items-center justify-center group-hover:border-stone-900 transition-colors">
                            <div className="w-1.5 h-1.5 bg-stone-900 rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <span className="text-sm font-mono uppercase tracking-tighter group-hover:line-through transition-all">{word}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </PageWrapper>

              {/* Page 4: Maze Challenge */}
              <PageWrapper id="page-4" title="Maze Challenge" teacherName={teacherName} paperStyle={paperStyle}>
                <div className="flex flex-col items-center justify-center h-full gap-8">
                  <div className="text-center max-w-md">
                    <h3 className="text-2xl font-bold uppercase mb-2">Can you escape?</h3>
                    <p className="text-stone-500 text-sm">Find your way from the START (S) to the END (E). Be careful of the walls!</p>
                  </div>

                  <div 
                    className="grid gap-0 border-8 border-stone-900 p-2 bg-stone-900 rounded-xl shadow-2xl"
                    style={{ gridTemplateColumns: `repeat(${data.maze.grid[0].length}, minmax(0, 1fr))` }}
                  >
                    {data.maze.grid.map((row, ri) => (
                      row.map((cell, ci) => (
                        <div 
                          key={`${ri}-${ci}`} 
                          className={cn(
                            "w-6 h-6 md:w-8 md:h-8 flex items-center justify-center font-black text-xs transition-all",
                            cell === 1 ? "bg-stone-900" : "bg-white",
                            cell === 2 && "bg-emerald-500 text-white animate-pulse",
                            cell === 3 && "bg-rose-500 text-white animate-bounce"
                          )}
                        >
                          {cell === 2 ? 'S' : cell === 3 ? 'E' : ''}
                        </div>
                      ))
                    ))}
                  </div>

                  <div className="flex gap-8 mt-4">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-emerald-500 rounded" />
                      <span className="text-xs font-bold uppercase tracking-widest">Start</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-rose-500 rounded" />
                      <span className="text-xs font-bold uppercase tracking-widest">End</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-stone-900 rounded" />
                      <span className="text-xs font-bold uppercase tracking-widest">Wall</span>
                    </div>
                  </div>
                </div>
              </PageWrapper>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="py-12 border-t border-stone-200 text-center text-stone-400 text-xs uppercase tracking-[0.3em]">
        DPSS Kids Test • Education through Creativity
      </footer>
    </div>
  );
}
