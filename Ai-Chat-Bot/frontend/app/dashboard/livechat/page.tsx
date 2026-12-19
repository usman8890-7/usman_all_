'use client';

import * as React from 'react';
import { 
  Headphones, 
  Send, 
  UserCheck, 
  Sparkles, 
  Mic, 
  Volume2, 
  Play, 
  Upload, 
  FileAudio,
  User, 
  Calendar, 
  ShieldAlert, 
  Bot, 
  CheckCircle2, 
  RefreshCw,
  Search,
  MessageSquare,
  ChevronRight
} from 'lucide-react';
import { 
  Card, 
  Button, 
  Badge, 
  Input, 
  Textarea, 
  Tabs, 
  Modal, 
  EmptyState, 
  LoadingSpinner 
} from '../../../components/ui/core';
import { 
  omnichannelService, 
  Conversation, 
  Message, 
  Contact 
} from '../../../services/omnichannel.service';
import { toast } from 'sonner';

export default function LiveChatPage() {
  const [activeSubTab, setActiveSubTab] = React.useState('tickets');
  
  // Conversations State
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [loadingConversations, setLoadingConversations] = React.useState(true);
  const [selectedConv, setSelectedConv] = React.useState<Conversation | null>(null);
  
  // Active Messages State
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = React.useState(false);
  const [newMessageText, setNewMessageText] = React.useState('');

  // Contacts State
  const [contacts, setContacts] = React.useState<Contact[]>([]);
  const [loadingContacts, setLoadingContacts] = React.useState(true);

  // Voice State
  const [audioFile, setAudioFile] = React.useState<File | null>(null);
  const [transcribing, setTranscribing] = React.useState(false);
  const [transcribedText, setTranscribedText] = React.useState('');
  
  const [ttsText, setTtsText] = React.useState('');
  const [synthesizing, setSynthesizing] = React.useState(false);
  const [synthesizedAudioPath, setSynthesizedAudioPath] = React.useState('');

  // Agents (for ticket assignment)
  // Hardcoded mockup agent for assignment selection demo
  const mockAgentId = '4e8b23c2-d3ba-4bf4-bb60-1e50f592ba2d'; 

  // Load Data
  const loadConversations = async () => {
    try {
      setLoadingConversations(true);
      const data = await omnichannelService.getConversations();
      setConversations(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load active tickets.');
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadContacts = async () => {
    try {
      setLoadingContacts(true);
      const data = await omnichannelService.getContacts();
      setContacts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingContacts(false);
    }
  };

  React.useEffect(() => {
    loadConversations();
    loadContacts();
  }, []);

  React.useEffect(() => {
    if (selectedConv) {
      const loadMessages = async () => {
        try {
          setLoadingMessages(true);
          const data = await omnichannelService.getConversationMessages(selectedConv.id);
          setMessages(data);
        } catch (err) {
          console.error(err);
        } finally {
          setLoadingMessages(false);
        }
      };
      loadMessages();
    }
  }, [selectedConv]);

  // Actions
  const handleEscalate = async (convId: string) => {
    try {
      const updated = await omnichannelService.escalateConversation(convId);
      toast.success('Conversation escalated to human agent.');
      setConversations(conversations.map(c => c.id === convId ? updated : c));
      if (selectedConv?.id === convId) setSelectedConv(updated);
    } catch (err) {
      toast.error('Escalation failed.');
    }
  };

  const handleRestoreAI = async (convId: string) => {
    try {
      const updated = await omnichannelService.restoreAITakeover(convId);
      toast.success('AI Auto-reply mode restored.');
      setConversations(conversations.map(c => c.id === convId ? updated : c));
      if (selectedConv?.id === convId) setSelectedConv(updated);
    } catch (err) {
      toast.error('AI restoration failed.');
    }
  };

  const handleAssignAgent = async (convId: string) => {
    try {
      const updated = await omnichannelService.assignAgent(convId, mockAgentId);
      toast.success('Agent assigned successfully.');
      setConversations(conversations.map(c => c.id === convId ? updated : c));
      if (selectedConv?.id === convId) setSelectedConv(updated);
    } catch (err) {
      toast.error('Agent assignment failed.');
    }
  };

  // Voice Operations
  const handleTranscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioFile) {
      toast.error('Please select an audio file to upload.');
      return;
    }
    setTranscribing(true);
    setTranscribedText('');
    try {
      const res = await omnichannelService.transcribeVoice(audioFile);
      if (res.success) {
        setTranscribedText(res.text);
        toast.success('Voice audio transcription complete!');
      } else {
        toast.error('Transcription failed.');
      }
    } catch (err) {
      toast.error('Transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleSynthesize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttsText.trim()) {
      toast.error('Please enter text to synthesize.');
      return;
    }
    setSynthesizing(true);
    setSynthesizedAudioPath('');
    try {
      const res = await omnichannelService.synthesizeVoice(ttsText);
      if (res.success) {
        setSynthesizedAudioPath(res.audio_path);
        toast.success('Speech synthesis complete!');
      } else {
        toast.error('Speech synthesis failed.');
      }
    } catch (err) {
      toast.error('Speech synthesis failed.');
    } finally {
      setSynthesizing(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Headphones className="text-primary w-6 h-6 animate-pulse" /> Live Chat & Voice AI
        </h1>
        <p className="text-sm text-slate-400">
          Manage human escalation tickets, monitor AI chatbot conversations, and interact using Speech-to-Text and TTS voices.
        </p>
      </div>

      {/* Sub Tabs */}
      <Tabs
        activeTab={activeSubTab}
        onChange={setActiveSubTab}
        tabs={[
          { id: 'tickets', label: 'Escalation Tickets' },
          { id: 'contacts', label: 'Contact Directory' },
          { id: 'voice', label: 'Voice AI Services' }
        ]}
      />

      {/* Escalation Tickets View */}
      {activeSubTab === 'tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[600px]">
          {/* Active Chats Sidebar */}
          <div className="lg:col-span-1 border border-slate-800 rounded-sm bg-slate-900/40 overflow-y-auto flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-semibold text-white text-sm">Escalated Inbox</span>
              <Button variant="neutral" size="sm" onClick={loadConversations} className="p-1">
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
            
            {loadingConversations ? (
              <div className="py-20 flex justify-center"><LoadingSpinner /></div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-sm">No active conversation tickets.</div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {conversations.map(conv => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConv(conv)}
                    className={`w-full p-4 text-left transition-colors hover:bg-slate-800/40 flex items-center justify-between ${
                      selectedConv?.id === conv.id ? 'bg-slate-800/60' : ''
                    }`}
                  >
                    <div className="space-y-1 max-w-[80%]">
                      <div className="font-semibold text-slate-200 text-sm truncate">{conv.title}</div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={conv.mode === 'human' ? 'danger' : 'neutral'} className="text-[10px] py-0 px-1">
                          {conv.mode}
                        </Badge>
                        <span className="text-[10px] text-slate-500">{new Date(conv.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Active Conversation details / Message Stream */}
          <div className="lg:col-span-2 border border-slate-800 rounded-sm bg-slate-900/20 flex flex-col overflow-hidden relative">
            {selectedConv ? (
              <>
                {/* Chat Header */}
                <div className="p-4 border-b border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{selectedConv.title}</h3>
                    <p className="text-xs text-slate-400">ID: {selectedConv.id}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {selectedConv.mode === 'ai' ? (
                      <Button size="sm" onClick={() => handleEscalate(selectedConv.id)} className="flex items-center gap-1 bg-amber-600 hover:bg-amber-700">
                        <ShieldAlert className="w-3.5 h-3.5" /> Escalate to Human
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => handleRestoreAI(selectedConv.id)} className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700">
                        <Bot className="w-3.5 h-3.5" /> Restore AI Replier
                      </Button>
                    )}
                    
                    {!selectedConv.assigned_to && (
                      <Button size="sm" variant="neutral" onClick={() => handleAssignAgent(selectedConv.id)} className="flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5" /> Assign Me
                      </Button>
                    )}
                  </div>
                </div>

                {/* Messages Body */}
                <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-950/20">
                  {loadingMessages ? (
                    <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-20 text-slate-500 text-sm">No messages in this chat history.</div>
                  ) : (
                    messages.map(msg => (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[70%] space-y-1 ${
                          msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                        }`}
                      >
                        <span className="text-[10px] text-slate-500 capitalize">{msg.role}</span>
                        <div
                          className={`p-3 rounded-sm text-sm whitespace-pre-wrap ${
                            msg.role === 'user'
                              ? 'bg-primary text-white'
                              : msg.role === 'assistant'
                              ? 'bg-slate-800 text-slate-200'
                              : 'bg-indigo-900/50 border border-indigo-500/30 text-indigo-200'
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Chat Input panel */}
                <div className="p-4 border-t border-slate-800 bg-slate-900/60 flex items-center gap-3">
                  <Input
                    placeholder={selectedConv.mode === 'ai' ? "Chat is in auto-reply AI mode..." : "Type agent reply message..."}
                    value={newMessageText}
                    onChange={e => setNewMessageText(e.target.value)}
                    disabled={selectedConv.mode === 'ai'}
                    className="flex-1"
                  />
                  <Button disabled={selectedConv.mode === 'ai' || !newMessageText.trim()} className="flex items-center gap-1.5">
                    <Send className="w-4 h-4" /> Send
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500">
                <MessageSquare className="w-12 h-12 mb-3 text-slate-600" />
                <span className="text-sm">Select a ticket from the inbox to manage human intervention.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Contacts View */}
      {activeSubTab === 'contacts' && (
        <div className="space-y-4">
          {loadingContacts ? (
            <div className="py-20 flex justify-center"><LoadingSpinner size="lg" /></div>
          ) : contacts.length === 0 ? (
            <Card className="p-10 text-center text-slate-500 border-slate-800">
              No contacts registered in the system yet.
            </Card>
          ) : (
            <Card className="border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-xs font-semibold text-slate-400">
                      <th className="p-3">Display Name</th>
                      <th className="p-3">Channel Source</th>
                      <th className="p-3">External User ID</th>
                      <th className="p-3">Email / Phone</th>
                      <th className="p-3">Language</th>
                      <th className="p-3 text-right">Last Interaction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs text-slate-300">
                    {contacts.map(c => (
                      <tr key={c.id} className="hover:bg-slate-900/20">
                        <td className="p-3 font-semibold text-white flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                          {c.display_name || 'Guest Inquirer'}
                        </td>
                        <td className="p-3 capitalize">{c.channel}</td>
                        <td className="p-3 font-mono text-[10px] text-slate-400">{c.external_id}</td>
                        <td className="p-3">{c.email || c.phone || 'N/A'}</td>
                        <td className="p-3 text-slate-400 uppercase">{c.language}</td>
                        <td className="p-3 text-right text-slate-400">{new Date(c.last_seen).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Voice AI Section */}
      {activeSubTab === 'voice' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Audio Upload / Speech Transcription */}
          <Card className="p-6 border-slate-800 bg-slate-900/40 space-y-4">
            <h3 className="font-semibold text-white flex items-center gap-1.5">
              <Mic className="w-5 h-5 text-indigo-400" /> Audio-to-Text Transcription
            </h3>
            <p className="text-xs text-slate-400">
              Upload vocal logs, recordings, or voicemail commands. Supported by Whisper models.
            </p>
            
            <form onSubmit={handleTranscribe} className="space-y-4 pt-2">
              <div className="border border-dashed border-slate-800 rounded-sm p-6 text-center hover:border-primary/50 transition-colors">
                <input
                  type="file"
                  id="audio-upload"
                  accept="audio/*"
                  onChange={e => setAudioFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <label htmlFor="audio-upload" className="cursor-pointer space-y-2 block">
                  <Upload className="w-8 h-8 mx-auto text-slate-500" />
                  <span className="block text-sm text-slate-300">
                    {audioFile ? audioFile.name : 'Click to select audio file'}
                  </span>
                </label>
              </div>

              <Button type="submit" disabled={transcribing} className="w-full flex items-center justify-center gap-1.5">
                {transcribing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Transcribe Audio
              </Button>
            </form>

            {transcribedText && (
              <div className="space-y-1.5 pt-2">
                <span className="text-xs font-semibold text-slate-400">Whisper Transcript Outcome:</span>
                <div className="p-3 bg-slate-950 rounded-sm font-mono text-xs text-indigo-200">
                  {transcribedText}
                </div>
              </div>
            )}
          </Card>

          {/* Speech Synthesis (TTS) */}
          <Card className="p-6 border-slate-800 bg-slate-900/40 space-y-4">
            <h3 className="font-semibold text-white flex items-center gap-1.5">
              <Volume2 className="w-5 h-5 text-emerald-400" /> Text-to-Speech Vocalizer
            </h3>
            <p className="text-xs text-slate-400">
              Generate natural vocal sound bytes from textual scripts for automated alert notifications or IVR.
            </p>

            <form onSubmit={handleSynthesize} className="space-y-4 pt-2">
              <Textarea
                placeholder="Enter alert notification script text..."
                value={ttsText}
                onChange={e => setTtsText(e.target.value)}
                required
              />

              <Button type="submit" disabled={synthesizing} className="w-full flex items-center justify-center gap-1.5">
                {synthesizing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                Generate Vocal Output
              </Button>
            </form>

            {synthesizedAudioPath && (
              <div className="space-y-2 pt-2">
                <span className="text-xs font-semibold text-slate-400">Audio playback:</span>
                <div className="bg-slate-950 p-3 rounded-sm flex items-center gap-3">
                  <FileAudio className="w-8 h-8 text-emerald-400 shrink-0" />
                  <div className="text-xs text-slate-300 truncate flex-1 font-mono">
                    {synthesizedAudioPath}
                  </div>
                  {/* Native HTML5 Audio play preview */}
                  <audio controls src={`/api/v1/voice/audio?path=${encodeURIComponent(synthesizedAudioPath)}`} className="h-8 max-w-[200px]" />
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
