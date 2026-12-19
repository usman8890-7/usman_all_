'use client';

import * as React from 'react';
import { useStore } from '../../../store/useStore';
import { Card, Button, Badge, Input } from '../../../components/ui/core';
import { 
  UploadCloud, 
  Search, 
  Trash2, 
  FileText, 
  FileSpreadsheet, 
  FileCode, 
  File, 
  AlertCircle,
  CheckCircle,
  Loader2,
  Filter
} from 'lucide-react';
import { formatBytes, cn } from '../../../lib/utils';
import { toast } from 'sonner';

export default function DocumentsHub() {
  const { documents, uploadDocument, deleteDocument } = useStore();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedType, setSelectedType] = React.useState('All');
  const [dragActive, setDragActive] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      handleFileIngest(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileIngest(e.target.files[0]);
    }
  };

  const handleFileIngest = (file: File) => {
    // Validate sizes or formats
    const allowedExtensions = ['.pdf', '.docx', '.csv', '.xlsx', '.xls', '.txt', '.md'];
    const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!allowedExtensions.includes(extension)) {
      toast.error(`Format ${extension} not supported! Please upload PDF, CSV, DOCX, TXT, or Excel.`);
      return;
    }

    uploadDocument(file.name, file.size, file.type);
    toast.success(`Started uploading: ${file.name}`);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to remove this document from the AI knowledge model index?')) {
      deleteDocument(id);
      toast.success('Document index entry deleted.');
    }
  };

  const getFileIcon = (type: string, name: string) => {
    const ext = name.substring(name.lastIndexOf('.')).toLowerCase();
    if (ext === '.pdf') return <File className="w-6 h-6 text-red-500" />;
    if (ext === '.csv' || ext === '.xlsx' || ext === '.xls') return <FileSpreadsheet className="w-6 h-6 text-emerald-500" />;
    if (ext === '.md' || ext === '.txt') return <FileCode className="w-6 h-6 text-blue-500" />;
    return <FileText className="w-6 h-6 text-purple-500" />;
  };

  const getStatusComponent = (doc: any) => {
    switch (doc.status) {
      case 'uploaded':
        return (
          <div className="flex items-center space-x-1.5 text-blue-500 text-[10px] font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Uploading ({doc.progress}%)</span>
          </div>
        );
      case 'processing':
        return (
          <div className="flex items-center space-x-1.5 text-amber-500 text-[10px] font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Embedding chunks</span>
          </div>
        );
      case 'indexed':
        return (
          <div className="flex items-center space-x-1.5 text-emerald-500 text-[10px] font-semibold">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Indexed</span>
          </div>
        );
      default:
        return (
          <div className="flex items-center space-x-1.5 text-red-500 text-[10px] font-semibold">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Failed</span>
          </div>
        );
    }
  };

  const filteredDocs = documents.filter((d) => {
    const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase());
    const ext = d.name.substring(d.name.lastIndexOf('.')).toLowerCase();
    
    let matchesType = true;
    if (selectedType === 'PDF') matchesType = ext === '.pdf';
    else if (selectedType === 'CSV/Excel') matchesType = ['.csv', '.xlsx', '.xls'].includes(ext);
    else if (selectedType === 'Text/Markdown') matchesType = ['.txt', '.md'].includes(ext);
    else if (selectedType === 'Word') matchesType = ext === '.docx';

    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-main">Documents Hub</h1>
        <p className="text-xs text-text-muted mt-1">Upload knowledge manuals. Our parser splits text, creates vector representations, and synchronizes RAG parameters.</p>
      </div>

      {/* Drag & Drop Card */}
      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "border-2 border-dashed rounded-md p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 bg-bg-surface/50",
          dragActive 
            ? "border-primary bg-primary/5 scale-99 shadow-lg" 
            : "border-border-light hover:border-primary/45 hover:bg-bg-surface"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          accept=".pdf,.docx,.csv,.xlsx,.xls,.txt,.md"
        />
        <div className="p-4 bg-primary/10 rounded-full text-primary mb-4 animate-bounce-slow">
          <UploadCloud className="w-8 h-8" />
        </div>
        <h3 className="font-semibold text-sm text-text-main">Drag and drop files here</h3>
        <p className="text-xs text-text-muted mt-1 max-w-sm leading-relaxed">
          Support formats: PDF, DOCX, CSV, Excel, TXT, and Markdown. Max size 20MB per document.
        </p>
        <Button size="sm" className="mt-4 pointer-events-none">Select files from disk</Button>
      </div>

      {/* List section */}
      <Card className="space-y-4">
        {/* Filters bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border-light">
          <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-1.5 rounded-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all max-w-xs w-full">
            <Search className="w-4 h-4 text-text-muted mr-2" />
            <input
              type="text"
              placeholder="Search uploaded files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
            />
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-[10px] font-semibold text-text-muted uppercase mr-1 flex items-center">
              <Filter className="w-3.5 h-3.5 mr-1" /> Type:
            </span>
            {['All', 'PDF', 'CSV/Excel', 'Word', 'Text/Markdown'].map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className={cn(
                  "px-2.5 py-1 text-xs font-semibold rounded-xs border transition-all cursor-pointer",
                  selectedType === type
                    ? "bg-primary text-white border-primary"
                    : "bg-bg-surface hover:bg-bg-base border-border-light text-text-muted"
                )}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Uploads list */}
        <div className="divide-y divide-border-light">
          {filteredDocs.length > 0 ? (
            filteredDocs.map((doc) => (
              <div key={doc.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 first:pt-0 last:pb-0">
                <div className="flex items-center space-x-3.5">
                  <div className="p-2 bg-bg-base rounded-sm border border-border-light shrink-0">
                    {getFileIcon(doc.type, doc.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-text-main truncate max-w-xs md:max-w-md">{doc.name}</p>
                    <div className="flex items-center space-x-2.5 text-[10px] text-text-muted mt-1">
                      <span>{formatBytes(doc.size)}</span>
                      <span>•</span>
                      <span>Last sync: {doc.updatedAt}</span>
                    </div>
                  </div>
                </div>

                {/* Progress bar and status indicators */}
                <div className="flex items-center space-x-6 sm:space-x-8 justify-between sm:justify-end">
                  <div className="flex flex-col items-end min-w-32">
                    {getStatusComponent(doc)}
                    {doc.status === 'uploaded' && (
                      <div className="w-full h-1 bg-border-light rounded-full overflow-hidden mt-1.5">
                        <div 
                          className="h-full bg-primary transition-all duration-300"
                          style={{ width: `${doc.progress}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="p-1.5 hover:bg-red-500/10 rounded-xs text-text-muted hover:text-red-500 transition-colors cursor-pointer shrink-0"
                    title="Remove index"
                  >
                    <Trash2 className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-10 flex flex-col items-center justify-center space-y-2">
              <File className="w-8 h-8 text-text-muted" />
              <p className="font-semibold text-xs text-text-main">No Documents found</p>
              <p className="text-[10px] text-text-muted">Drag a PDF manual or table CSV to feed the index base.</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
