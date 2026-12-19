'use client';

import * as React from 'react';
import { useStore } from '../../../store/useStore';
import { Card, Button, Badge, Input, Textarea, Modal } from '../../../components/ui/core';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  ChevronDown, 
  AlertTriangle,
  HelpCircle,
  CheckSquare,
  Square
} from 'lucide-react';
import { toast } from 'sonner';

export default function FAQManager() {
  const { faqs, addFAQ, updateFAQ, deleteFAQ, bulkDeleteFAQs } = useStore();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState('All');
  const [selectedStatus, setSelectedStatus] = React.useState('All');
  
  // Selection states for bulk actions
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);

  // Modals
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [selectedFAQId, setSelectedFAQId] = React.useState<string | null>(null);

  // Form parameters
  const [question, setQuestion] = React.useState('');
  const [answer, setAnswer] = React.useState('');
  const [category, setCategory] = React.useState('General');
  const [status, setStatus] = React.useState<'active' | 'inactive'>('active');

  const filteredFAQs = faqs.filter((f) => {
    const matchesSearch = f.question.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          f.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || f.category === selectedCategory;
    const matchesStatus = selectedStatus === 'All' || f.status === selectedStatus.toLowerCase();
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const handleSelectAll = () => {
    if (selectedIds.length === filteredFAQs.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredFAQs.map((f) => f.id));
    }
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds((prev) => 
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenAdd = () => {
    setQuestion('');
    setAnswer('');
    setCategory('General');
    setStatus('active');
    setIsAddOpen(true);
  };

  const handleCreate = () => {
    if (!question.trim() || !answer.trim()) {
      toast.error('Question and Answer text fields are required!');
      return;
    }
    addFAQ({ question, answer, category, status });
    setIsAddOpen(false);
    toast.success('New FAQ prompt registered.');
  };

  const handleOpenEdit = (id: string) => {
    const target = faqs.find((f) => f.id === id);
    if (!target) return;
    setSelectedFAQId(id);
    setQuestion(target.question);
    setAnswer(target.answer);
    setCategory(target.category);
    setStatus(target.status);
    setIsEditOpen(true);
  };

  const handleSaveEdit = () => {
    if (!selectedFAQId) return;
    if (!question.trim() || !answer.trim()) {
      toast.error('Question and Answer text fields cannot be empty!');
      return;
    }
    updateFAQ({
      id: selectedFAQId,
      question,
      answer,
      category,
      status,
      updatedAt: ''
    });
    setIsEditOpen(false);
    toast.success('FAQ prompt details saved.');
  };

  const handleDelete = (id: string) => {
    if (confirm('Delete this FAQ item?')) {
      deleteFAQ(id);
      setSelectedIds((prev) => prev.filter((i) => i !== id));
      toast.success('FAQ item purged.');
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedIds.length} selected FAQ items?`)) {
      bulkDeleteFAQs(selectedIds);
      setSelectedIds([]);
      toast.success('Selected FAQ items purged successfully.');
    }
  };

  const categories = ['Security', 'Integrations', 'Billing', 'General', 'Model Parameters'];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-main">Frequently Asked Questions (FAQs)</h1>
          <p className="text-xs text-text-muted mt-1">Configure simple question-and-answer pairs used for prompt suggestions and matching templates.</p>
        </div>
        <Button size="sm" onClick={handleOpenAdd} className="space-x-1.5 shrink-0">
          <Plus className="w-4 h-4" />
          <span>Add FAQ</span>
        </Button>
      </div>

      {/* Filters & Bulk Action header */}
      <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-4.5">
        <div className="flex items-center space-x-3 w-full max-w-xs">
          <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-1.5 rounded-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all w-full">
            <Search className="w-4 h-4 text-text-muted mr-2" />
            <input
              type="text"
              placeholder="Search FAQs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
            />
          </div>
        </div>

        {/* Dropdown Filters & Bulk actions */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Select */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 bg-bg-surface border border-border-light rounded-sm text-xs text-text-muted focus:outline-none focus:border-primary"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Status Select */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-2.5 py-1.5 bg-bg-surface border border-border-light rounded-sm text-xs text-text-muted focus:outline-none focus:border-primary"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          {/* Bulk Delete */}
          {selectedIds.length > 0 && (
            <Button
              variant="danger"
              size="sm"
              onClick={handleBulkDelete}
              className="space-x-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete ({selectedIds.length})</span>
            </Button>
          )}
        </div>
      </Card>

      {/* Grid List / Table layout */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
              <tr>
                <th className="px-4 py-4 w-10">
                  <button 
                    onClick={handleSelectAll}
                    className="p-1 hover:bg-border-light rounded-xs text-text-muted hover:text-text-main cursor-pointer"
                  >
                    {selectedIds.length === filteredFAQs.length && filteredFAQs.length > 0 ? (
                      <CheckSquare className="w-4.5 h-4.5 text-primary" />
                    ) : (
                      <Square className="w-4.5 h-4.5" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-4">Question & Answer Preview</th>
                <th className="px-6 py-4 w-40">Category</th>
                <th className="px-6 py-4 w-32">Status</th>
                <th className="px-6 py-4 text-right w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light text-xs text-text-muted">
              {filteredFAQs.length > 0 ? (
                filteredFAQs.map((faq) => {
                  const isChecked = selectedIds.includes(faq.id);
                  return (
                    <tr key={faq.id} className="hover:bg-bg-base/30 transition-colors">
                      {/* Checkbox column */}
                      <td className="px-4 py-4.5">
                        <button 
                          onClick={() => handleSelectOne(faq.id)}
                          className="p-1 hover:bg-border-light rounded-xs text-text-muted hover:text-text-main cursor-pointer"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4.5 h-4.5 text-primary" />
                          ) : (
                            <Square className="w-4.5 h-4.5" />
                          )}
                        </button>
                      </td>

                      {/* Question Content */}
                      <td className="px-6 py-4.5">
                        <div className="space-y-1.5">
                          <p className="font-semibold text-text-main text-xs">{faq.question}</p>
                          <p className="text-[10px] text-text-muted leading-relaxed max-w-xl">{faq.answer}</p>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4.5 whitespace-nowrap">
                        <Badge variant="neutral">{faq.category}</Badge>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4.5 whitespace-nowrap">
                        {faq.status === 'active' ? (
                          <Badge variant="success" className="py-0">Active</Badge>
                        ) : (
                          <Badge variant="danger" className="py-0">Inactive</Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4.5 text-right whitespace-nowrap space-x-1.5">
                        <button
                          onClick={() => handleOpenEdit(faq.id)}
                          className="p-1.5 hover:bg-bg-base rounded-xs text-text-muted hover:text-primary transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(faq.id)}
                          className="p-1.5 hover:bg-red-500/10 rounded-xs text-text-muted hover:text-red-500 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="text-center py-12">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <HelpCircle className="w-8 h-8 text-text-muted" />
                      <p className="font-semibold text-xs text-text-main">No FAQ pairs found</p>
                      <p className="text-[10px] text-text-muted">Adjust filters or register a new template query.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Create FAQ Prompt Pair">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Question Query</label>
            <Input
              type="text"
              placeholder="e.g. How do I configure my webhook links?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Answer Body</label>
            <Textarea
              placeholder="Provide the exact matching reply template..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="h-28"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-xs text-text-main focus:outline-none focus:border-primary"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Active Status</label>
            <div className="flex space-x-4 text-xs font-semibold">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="faqStatus"
                  checked={status === 'active'}
                  onChange={() => setStatus('active')}
                />
                <span>Active (Matching allowed)</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="faqStatus"
                  checked={status === 'inactive'}
                  onChange={() => setStatus('inactive')}
                />
                <span>Inactive (Draft/Muted)</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCreate}>Add FAQ</Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit FAQ Configuration">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Question Query</label>
            <Input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Answer Body</label>
            <Textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="h-28"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-xs text-text-main focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold text-text-muted uppercase">Active Status</label>
            <div className="flex space-x-4 text-xs font-semibold">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="editFaqStatus"
                  checked={status === 'active'}
                  onChange={() => setStatus('active')}
                />
                <span>Active</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="editFaqStatus"
                  checked={status === 'inactive'}
                  onChange={() => setStatus('inactive')}
                />
                <span>Inactive</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setIsEditOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSaveEdit}>Save Changes</Button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
