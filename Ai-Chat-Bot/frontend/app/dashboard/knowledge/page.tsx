'use client';

import * as React from 'react';
import { useStore } from '../../../store/useStore';
import { Card, Button, Badge, Input, Textarea, Modal } from '../../../components/ui/core';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Eye, 
  Filter, 
  ChevronLeft, 
  ChevronRight,
  Sparkles,
  BookOpen
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../../../lib/utils';

export default function KnowledgeBase() {
  const { articles, addArticle, updateArticle, deleteArticle } = useStore();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState('All');
  const [selectedStatus, setSelectedStatus] = React.useState('All');
  const [currentPage, setCurrentPage] = React.useState(1);
  const itemsPerPage = 5;

  // Modals state
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = React.useState(false);
  const [selectedArticleId, setSelectedArticleId] = React.useState<string | null>(null);

  // Form states
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('Developer API');
  const [content, setContent] = React.useState('');
  const [status, setStatus] = React.useState<'published' | 'draft'>('published');
  const [tagsInput, setTagsInput] = React.useState('');

  const activeArticle = articles.find((a) => a.id === selectedArticleId);

  // Filter handlers
  const filteredArticles = articles.filter((a) => {
    const matchesSearch = a.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          a.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || a.category === selectedCategory;
    const matchesStatus = selectedStatus === 'All' || a.status === selectedStatus.toLowerCase();
    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Pagination bounds
  const totalPages = Math.ceil(filteredArticles.length / itemsPerPage);
  const paginatedArticles = filteredArticles.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleOpenAdd = () => {
    setTitle('');
    setCategory('Developer API');
    setContent('');
    setStatus('published');
    setTagsInput('');
    setIsAddOpen(true);
  };

  const handleCreate = () => {
    if (!title.trim() || !content.trim()) {
      toast.error('Please enter article title and body content!');
      return;
    }
    addArticle({
      title,
      category,
      content,
      status,
      tags: tagsInput.split(',').map((t) => t.trim()).filter((t) => t.length > 0)
    });
    setIsAddOpen(false);
    toast.success('Knowledge article deployed successfully!');
  };

  const handleOpenEdit = (id: string) => {
    const target = articles.find((a) => a.id === id);
    if (!target) return;
    setSelectedArticleId(id);
    setTitle(target.title);
    setCategory(target.category);
    setContent(target.content);
    setStatus(target.status);
    setTagsInput(target.tags.join(', '));
    setIsEditOpen(true);
  };

  const handleSaveEdit = () => {
    if (!selectedArticleId) return;
    if (!title.trim() || !content.trim()) {
      toast.error('Article title and body content cannot be empty!');
      return;
    }
    updateArticle({
      id: selectedArticleId,
      title,
      category,
      content,
      status,
      tags: tagsInput.split(',').map((t) => t.trim()).filter((t) => t.length > 0),
      updatedAt: '' // populated by action
    });
    setIsEditOpen(false);
    toast.success('Article parameters updated.');
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this knowledge base article?')) {
      deleteArticle(id);
      toast.success('Article purged from index database.');
    }
  };

  const categoriesList = ['All', 'Developer API', 'Model Training', 'Billing & Settings', 'General Support'];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-main">Knowledge Base</h1>
          <p className="text-xs text-text-muted mt-1">Configure and manage documentation articles referenced by the RAG semantic lookup.</p>
        </div>
        <Button size="sm" onClick={handleOpenAdd} className="space-x-1.5 shrink-0">
          <Plus className="w-4 h-4" />
          <span>Add Article</span>
        </Button>
      </div>

      {/* Filters Toolbar */}
      <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-4.5">
        {/* Search */}
        <div className="relative flex items-center max-w-xs w-full bg-bg-base border border-border-light px-3 py-1.5 rounded-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
          <Search className="w-4 h-4 text-text-muted mr-2" />
          <input
            type="text"
            placeholder="Search articles..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
          />
        </div>

        {/* Category switcher */}
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[10px] font-semibold text-text-muted uppercase mr-2 flex items-center">
            <Filter className="w-3.5 h-3.5 mr-1" /> Category:
          </span>
          {categoriesList.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setSelectedCategory(cat);
                setCurrentPage(1);
              }}
              className={cn(
                "px-3 py-1 text-xs font-medium rounded-full border transition-all cursor-pointer",
                selectedCategory === cat
                  ? "bg-primary text-white border-primary shadow-xs"
                  : "bg-bg-surface hover:bg-bg-base border-border-light text-text-muted hover:text-text-main"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </Card>

      {/* Table view */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
              <tr>
                <th className="px-6 py-4">Title & Details</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Tags</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Last Sync</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light text-xs text-text-muted">
              {paginatedArticles.length > 0 ? (
                paginatedArticles.map((art) => (
                  <tr key={art.id} className="hover:bg-bg-base/30 transition-colors">
                    {/* Title */}
                    <td className="px-6 py-4.5 font-semibold text-text-main">
                      <div className="max-w-xs md:max-w-md truncate">
                        <p>{art.title}</p>
                        <p className="text-[10px] text-text-muted font-normal mt-0.5 truncate">{art.content}</p>
                      </div>
                    </td>
                    
                    {/* Category */}
                    <td className="px-6 py-4.5 whitespace-nowrap">
                      <Badge variant="neutral">{art.category}</Badge>
                    </td>
                    
                    {/* Tags */}
                    <td className="px-6 py-4.5">
                      <div className="flex flex-wrap gap-1">
                        {art.tags.map((tag) => (
                          <span key={tag} className="px-1.5 py-0.5 bg-bg-base border border-border-light text-[9px] font-semibold rounded-xs">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4.5 whitespace-nowrap">
                      {art.status === 'published' ? (
                        <Badge variant="success" className="py-0">Active</Badge>
                      ) : (
                        <Badge variant="warning" className="py-0">Draft</Badge>
                      )}
                    </td>

                    {/* Updated At */}
                    <td className="px-6 py-4.5 whitespace-nowrap text-[10px]">
                      {art.updatedAt}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4.5 text-right whitespace-nowrap space-x-1.5">
                      <button 
                        onClick={() => {
                          setSelectedArticleId(art.id);
                          setIsPreviewOpen(true);
                        }}
                        className="p-1 hover:bg-bg-base rounded-xs text-text-muted hover:text-text-main transition-colors cursor-pointer"
                        title="Preview"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleOpenEdit(art.id)}
                        className="p-1 hover:bg-bg-base rounded-xs text-text-muted hover:text-primary transition-colors cursor-pointer"
                        title="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDelete(art.id)}
                        className="p-1 hover:bg-red-500/10 rounded-xs text-text-muted hover:text-red-500 transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-10">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <BookOpen className="w-8 h-8 text-text-muted" />
                      <p className="font-semibold text-xs text-text-main">No Knowledge Articles found</p>
                      <p className="text-[10px] text-text-muted">Try clearing searches or create your first guide manual.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-6 py-4 bg-bg-base/40 border-t border-border-light flex items-center justify-between">
            <span className="text-[10px] font-semibold text-text-muted">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredArticles.length)} of {filteredArticles.length} entries
            </span>
            <div className="flex items-center space-x-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-xs font-semibold text-text-main px-3">
                {currentPage} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Add Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Create Knowledge Base Article">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Article Title</label>
            <Input
              type="text"
              placeholder="e.g. Getting started with fine-tuning vectors"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
            >
              {categoriesList.slice(1).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Tags (Comma Separated)</label>
            <Input
              type="text"
              placeholder="api, documentation, models"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Status</label>
            <div className="flex space-x-4 text-xs font-semibold">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  checked={status === 'published'}
                  onChange={() => setStatus('published')}
                  className="text-primary"
                />
                <span>Active (published)</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  checked={status === 'draft'}
                  onChange={() => setStatus('draft')}
                  className="text-primary"
                />
                <span>Draft (hidden)</span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Article Content (Markdown Support)</label>
            <Textarea
              placeholder="Provide clean instructions..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="h-32"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCreate}>Create Article</Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit Article Configurations">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Article Title</label>
            <Input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {categoriesList.slice(1).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Tags</label>
            <Input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Status</label>
            <div className="flex space-x-4 text-xs font-semibold">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="editStatus"
                  checked={status === 'published'}
                  onChange={() => setStatus('published')}
                />
                <span>Active</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="editStatus"
                  checked={status === 'draft'}
                  onChange={() => setStatus('draft')}
                />
                <span>Draft</span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Article Content</label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="h-32"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setIsEditOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSaveEdit}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      {/* Preview Modal */}
      <Modal isOpen={isPreviewOpen} onClose={() => setIsPreviewOpen(false)} title="Article Previewer">
        {activeArticle ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-text-main">{activeArticle.title}</h2>
              <div className="flex items-center space-x-2.5 mt-2 flex-wrap gap-y-1.5">
                <Badge variant="primary">{activeArticle.category}</Badge>
                {activeArticle.status === 'published' ? (
                  <Badge variant="success">Active</Badge>
                ) : (
                  <Badge variant="warning">Draft</Badge>
                )}
                <span className="text-[10px] text-text-muted font-medium">Last Sync: {activeArticle.updatedAt}</span>
              </div>
            </div>

            <div className="p-4 bg-bg-base/40 border border-border-light rounded-sm text-xs text-text-main leading-relaxed whitespace-pre-line max-h-60 overflow-y-auto">
              {activeArticle.content}
            </div>

            <div className="flex flex-wrap gap-1 pt-2">
              {activeArticle.tags.map((tag) => (
                <span key={tag} className="px-2 py-0.5 bg-primary/10 border border-primary/20 text-primary text-[9px] font-bold rounded-xs">
                  #{tag}
                </span>
              ))}
            </div>

            <div className="flex justify-end pt-3">
              <Button size="sm" onClick={() => setIsPreviewOpen(false)}>Close Preview</Button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-text-muted">No article loaded.</p>
        )}
      </Modal>

    </div>
  );
}
