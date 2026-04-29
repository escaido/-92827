import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, Scissors, Download, Trash2, AlertCircle } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageRanges, setPageRanges] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isReading, setIsReading] = useState<boolean>(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setTotalPages(0);
    setPageRanges('');
    setDownloadUrl(null);
    setError(null);
    setIsReading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (selectedFile: File) => {
    setError(null);
    setFile(selectedFile);
    setDownloadUrl(null);
    setIsReading(true);
    
    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      setTotalPages(pdfDoc.getPageCount());
    } catch (err) {
      console.error(err);
      setError("حدث خطأ أثناء قراءة الملف. قد يكون الملف محمي بكلمة مرور أو تالف.");
      setFile(null);
    } finally {
      setIsReading(false);
    }
  };

  const parseRanges = (rangesStr: string, maxPages: number): number[] => {
    const pages = new Set<number>();
    const parts = rangesStr.split(',').map(p => p.trim()).filter(p => p);
    
    for (const part of parts) {
      if (part.includes('-')) {
        const [startStr, endStr] = part.split('-');
        const start = parseInt(startStr, 10);
        const end = parseInt(endStr, 10);
        
        if (!isNaN(start) && !isNaN(end)) {
          const min = Math.max(1, Math.min(start, end));
          const max = Math.min(maxPages, Math.max(start, end));
          for (let i = min; i <= max; i++) {
            pages.add(i - 1); // 0-indexed for pdf-lib
          }
        }
      } else {
        const page = parseInt(part, 10);
        if (!isNaN(page) && page >= 1 && page <= maxPages) {
          pages.add(page - 1);
        }
      }
    }
    
    return Array.from(pages).sort((a, b) => a - b);
  };

  const handleProcess = async () => {
    if (!file) return;
    
    setError(null);
    setIsProcessing(true);
    
    try {
      const pagesToExtract = parseRanges(pageRanges, totalPages);
      if (pagesToExtract.length === 0) {
        setError("يرجى إدخال نطاق صفحات صحيح ضمن حدود الملف.");
        setIsProcessing(false);
        return;
      }
      
      const arrayBuffer = await file.arrayBuffer();
      const originalPdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const newPdf = await PDFDocument.create();
      
      const copiedPages = await newPdf.copyPages(originalPdf, pagesToExtract);
      copiedPages.forEach((page) => newPdf.addPage(page));
      
      const pdfBytes = await newPdf.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      
      setDownloadUrl(url);
    } catch (err) {
      console.error(err);
      setError("حدث خطأ أثناء معالجة الملف.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans p-6 flex flex-col items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-indigo-600 p-6 text-white text-center">
          <Scissors className="w-12 h-12 mx-auto mb-4 opacity-90" />
          <h1 className="text-2xl font-bold mb-2">أداة قص ملفات PDF</h1>
          <p className="text-indigo-100 text-sm">استخرج الصفحات التي تريدها بسهولة وسرعة</p>
        </div>

        <div className="p-8 space-y-6">
          {/* Upload Area */}
          {!file ? (
            <div 
              className="border-2 border-dashed border-slate-300 rounded-xl p-10 text-center hover:bg-slate-50 hover:border-indigo-400 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const droppedFile = e.dataTransfer.files[0];
                if (droppedFile?.type === 'application/pdf') {
                  handleFileChange(droppedFile);
                } else {
                  setError('يرجى اختيار ملف PDF صالح.');
                }
              }}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="application/pdf"
                onClick={(e) => {
                  (e.target as HTMLInputElement).value = '';
                }}
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0];
                  if (selectedFile) handleFileChange(selectedFile);
                }}
              />
              <UploadCloud className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-slate-600 font-medium">اسحب وأفلت ملف PDF هنا</p>
              <p className="text-slate-400 text-sm mt-1">أو انقر لاختيار ملف من جهازك</p>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center space-x-4 space-x-reverse">
                <div className="bg-indigo-100 p-3 rounded-lg text-indigo-600">
                  {isReading ? (
                    <svg className="animate-spin w-6 h-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : (
                    <FileText className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h3 className="font-medium text-slate-800 truncate max-w-[200px] sm:max-w-xs" title={file.name}>
                    {file.name}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {(file.size / 1024 / 1024).toFixed(2)} MB {totalPages > 0 ? `• ${totalPages} صفحة` : (isReading ? '• جاري القراءة...' : '')}
                  </p>
                </div>
              </div>
              <button 
                onClick={reset}
                className="text-slate-400 hover:text-red-500 transition-colors p-2"
                title="إزالة الملف"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg flex items-center text-sm">
              <AlertCircle className="w-4 h-4 ml-2 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Settings Area */}
          {file && !downloadUrl && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  الصفحات المراد استخراجها
                </label>
                <input 
                  type="text" 
                  value={pageRanges}
                  onChange={(e) => setPageRanges(e.target.value)}
                  placeholder="مثال: 1-3, 5, 7-10"
                  className="w-full border border-slate-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all text-left"
                  dir="ltr"
                />
                <p className="text-xs text-slate-500 mt-2">
                  أدخل أرقام الصفحات مفصولة بفواصل، أو استخدم الشرطة لتحديد نطاق (من-إلى).
                </p>
              </div>

              <button
                onClick={handleProcess}
                disabled={isProcessing || !pageRanges.trim()}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium py-3 rounded-lg transition-colors flex justify-center items-center"
              >
                {isProcessing ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    جاري المعالجة...
                  </span>
                ) : (
                  <span className="flex items-center">
                    <Scissors className="w-5 h-5 ml-2" />
                    قص واستخراج
                  </span>
                )}
              </button>
            </div>
          )}

          {/* Download Area */}
          {downloadUrl && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 text-center animate-in zoom-in-95 duration-300">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Download className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-medium text-emerald-800 mb-2">تم تجهيز الملف بنجاح!</h3>
              <p className="text-emerald-600 text-sm mb-6">الملف الجديد جاهز للتحميل الآن.</p>
              
              <div className="flex space-x-3 space-x-reverse justify-center">
                <a 
                  href={downloadUrl} 
                  download={`extracted_${file?.name}`}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors flex items-center"
                >
                  <Download className="w-4 h-4 ml-2" />
                  تحميل الملف
                </a>
                <button 
                  onClick={reset}
                  className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-6 py-2.5 rounded-lg font-medium transition-colors"
                >
                  قص ملف آخر
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
