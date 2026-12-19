'use client';

import * as React from 'react';
import { useStore } from '../../../store/useStore';
import { Card, Button, Badge, Input } from '../../../components/ui/core';
import { 
  Play, 
  Pause, 
  XOctagon, 
  Cpu, 
  Terminal, 
  CheckCircle, 
  AlertCircle, 
  Loader2,
  ListTodo,
  TrendingDown
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { toast } from 'sonner';
import { useSocket } from '../../../providers/SocketProvider';

export default function TrainingCenter() {
  const { trainingJobs, startTraining, pauseTraining, cancelTraining, updateJobProgress } = useStore();
  const { socket } = useSocket();
  const [jobNameInput, setJobNameInput] = React.useState('');
  const [activeJobId, setActiveJobId] = React.useState<string | null>(null);

  const logsEndRef = React.useRef<HTMLDivElement>(null);

  const activeJob = trainingJobs.find((j) => j.id === activeJobId) || trainingJobs[0];

  // Scroll logs terminal to bottom on change
  React.useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeJob?.logs?.length]);

  React.useEffect(() => {
    if (!socket) return;

    const handleTrainingProgress = (data: { jobId: string; progress: number; log: string }) => {
      updateJobProgress(data.jobId, data.progress, data.log);
    };

    socket.on('training_progress', handleTrainingProgress);

    return () => {
      socket.off('training_progress', handleTrainingProgress);
    };
  }, [socket, updateJobProgress]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobNameInput.trim()) return;

    if (socket && socket.emit) {
      const jobId = startTraining(jobNameInput, true);
      toast.success(`Queued compute job: ${jobNameInput}`);
      setActiveJobId(jobId);
      socket.emit('request_training_logs', { jobId });
    } else {
      const jobId = startTraining(jobNameInput);
      toast.success(`Queued compute job: ${jobNameInput}`);
      setActiveJobId(jobId);
    }
    setJobNameInput('');
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success">Completed</Badge>;
      case 'running':
        return (
          <Badge variant="primary" className="flex items-center space-x-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Active</span>
          </Badge>
        );
      case 'paused':
        return <Badge variant="warning">Paused</Badge>;
      case 'failed':
        return <Badge variant="danger">Canceled</Badge>;
      default:
        return <Badge variant="neutral">Queued</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-main">Model Training Center</h1>
        <p className="text-xs text-text-muted mt-1">Fine-tune foundational LLMs on customized Q&A histories. View GPU pipeline progress and loss/accuracy weights.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Job Creator & Queue Table */}
        <div className="lg:col-span-2 space-y-6">
          {/* Creator Form */}
          <Card>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-text-muted uppercase">Fine-tune Job Name</label>
                <div className="flex gap-3">
                  <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-2.5 rounded-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all flex-1">
                    <Cpu className="w-4.5 h-4.5 text-text-muted mr-2.5 shrink-0" />
                    <input
                      type="text"
                      placeholder="e.g. Support chatbot v1.3 weights release"
                      value={jobNameInput}
                      onChange={(e) => setJobNameInput(e.target.value)}
                      className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
                    />
                  </div>
                  <Button type="submit" className="px-6 space-x-1.5">
                    <Play className="w-4 h-4 fill-white" />
                    <span>Train Weights</span>
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          {/* Queue List Table */}
          <Card className="overflow-hidden p-0">
            <div className="px-5 py-4 border-b border-border-light bg-bg-base/30 flex items-center justify-between">
              <h4 className="font-semibold text-xs text-text-main">Active Jobs Queue</h4>
              <span className="text-[10px] font-semibold text-text-muted uppercase">
                Active Workers: {trainingJobs.filter((j) => j.status === 'running').length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
                  <tr>
                    <th className="px-5 py-3">Job parameters</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Progress</th>
                    <th className="px-5 py-3">Acc / Loss</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light text-xs text-text-muted">
                  {trainingJobs.map((job) => {
                    const isSelected = activeJob?.id === job.id;
                    return (
                      <tr 
                        key={job.id} 
                        onClick={() => setActiveJobId(job.id)}
                        className={cn(
                          "hover:bg-bg-base/30 cursor-pointer transition-colors",
                          isSelected && "bg-primary/5 hover:bg-primary/10"
                        )}
                      >
                        {/* Job Details */}
                        <td className="px-5 py-4 font-semibold text-text-main">
                          <div>
                            <p className="truncate max-w-[200px]">{job.name}</p>
                            <span className="text-[9px] text-text-muted font-normal block mt-0.5">{job.createdAt}</span>
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          {getStatusBadge(job.status)}
                        </td>

                        {/* Progress */}
                        <td className="px-5 py-4 whitespace-nowrap min-w-28">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-[10px]">{job.progress}%</span>
                            <div className="w-16 h-1 bg-border-light rounded-full overflow-hidden shrink-0">
                              <div className="h-full bg-primary" style={{ width: `${job.progress}%` }} />
                            </div>
                          </div>
                        </td>

                        {/* Stats */}
                        <td className="px-5 py-4 whitespace-nowrap text-[10px] font-semibold">
                          {job.accuracy ? (
                            <div className="flex items-center space-x-1.5">
                              <span className="text-emerald-500">{job.accuracy}% acc</span>
                              <span className="text-text-muted">/</span>
                              <span className="text-orange-500">{job.loss} loss</span>
                            </div>
                          ) : '—'}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-right whitespace-nowrap space-x-1" onClick={(e) => e.stopPropagation()}>
                          {job.status === 'running' && (
                            <button
                              onClick={() => {
                                pauseTraining(job.id);
                                toast.warning('Compute worker paused.');
                              }}
                              className="p-1 hover:bg-bg-base rounded-xs text-text-muted hover:text-amber-500 cursor-pointer"
                              title="Pause job"
                            >
                              <Pause className="w-4 h-4" />
                            </button>
                          )}
                          {(job.status === 'running' || job.status === 'paused' || job.status === 'queued') && (
                            <button
                              onClick={() => {
                                cancelTraining(job.id);
                                toast.error('Compute job canceled.');
                              }}
                              className="p-1 hover:bg-red-500/10 rounded-xs text-text-muted hover:text-red-500 cursor-pointer"
                              title="Cancel job"
                            >
                              <XOctagon className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Logs Terminal Column */}
        <div className="space-y-6">
          <Card className="bg-slate-950 border-slate-900 text-slate-300 flex flex-col h-[400px] overflow-hidden p-0">
            {/* Terminal Header */}
            <div className="bg-slate-900 px-4 py-3 border-b border-slate-800 flex items-center space-x-2 shrink-0">
              <Terminal className="w-4.5 h-4.5 text-primary shrink-0" />
              <span className="font-semibold font-mono text-[10px] text-slate-400">
                Worker CLI Console: {activeJob ? activeJob.name : 'No active jobs'}
              </span>
            </div>

            {/* Terminal Logs Output */}
            <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] leading-relaxed space-y-2 select-text">
              {activeJob && activeJob.logs.length > 0 ? (
                activeJob.logs.map((log, idx) => (
                  <div key={idx} className="flex items-start">
                    <span className="text-slate-600 mr-2 select-none">[{idx + 1}]</span>
                    <span className={cn(
                      log.includes('completed') || log.includes('deployed') ? 'text-emerald-400 font-semibold' : 
                      log.includes('failed') || log.includes('canceled') ? 'text-rose-400 font-semibold' : 'text-slate-300'
                    )}>
                      {log}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-slate-500">Awaiting queued computation tasks...</p>
              )}
              {activeJob?.status === 'running' && (
                <div className="flex items-center space-x-2 text-primary font-semibold py-1 animate-pulse">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full animate-ping" />
                  <span>Computing weights...</span>
                </div>
              )}
              <div ref={logsEndRef} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
