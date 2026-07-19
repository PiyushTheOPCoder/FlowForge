"use client";

import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Zap, 
  Download, 
  Play, 
  Clock, 
  TrendingUp, 
  Tag, 
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  Sparkles 
} from "lucide-react";

interface AutomationStep {
  stepId: string;
  stepNumber: number;
  actionType: string;
  description: string;
  parameters: Record<string, any>;
  requiresApproval?: boolean;
  onError?: string;
  timeout?: number;
}

interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  author?: string;
  version?: string;
  tags?: string[];
  steps: AutomationStep[];
  variables?: Record<string, any>;
  estimatedDuration?: number;
  estimatedImpact?: string;
  createdAt: string;
}

export default function AutomationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [workflow, setWorkflow] = useState<AutomationWorkflow | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportFormat, setExportFormat] = useState<'accomplish' | 'json'>('accomplish');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    // Load workflow from localStorage (passed from ChatShell)
    const workflowId = searchParams.get('workflowId');
    if (workflowId && typeof window !== 'undefined') {
      const stored = localStorage.getItem(`automation_${workflowId}`);
      if (stored) {
        setWorkflow(JSON.parse(stored));
      }
    }
    setLoading(false);
  }, [searchParams]);

  const handleExport = async () => {
    if (!workflow) return;

    try {
      setDownloading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/automation/workflows/${workflow.id}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: 'user-123',
          format: exportFormat,
        }),
      });

      if (!response.ok) throw new Error('Export failed');

      const data = await response.json();
      
      // Download as JSON file
      const blob = new Blob([JSON.stringify(data.workflow, null, 2)], { 
        type: 'application/json' 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.downloadFilename || 'automation.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyJSON = async () => {
    if (!workflow) return;
    
    await navigator.clipboard.writeText(JSON.stringify(workflow, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getActionIcon = (actionType: string) => {
    switch (actionType) {
      case 'browse': return '🌐';
      case 'extract_content': return '📄';
      case 'generate_document': return '📝';
      case 'ai_analyze': return '🤖';
      case 'save_file': return '💾';
      case 'send_email': return '📧';
      case 'fill_form': return '📋';
      case 'user_input': return '⌨️';
      case 'notification': return '🔔';
      default: return '⚡';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading automation...</div>
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-white text-2xl mb-4">No automation workflow found</h1>
          <button
            onClick={() => router.push('/')}
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
          >
            Create New Automation
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-2 text-purple-400 mb-4">
            <Sparkles className="w-5 h-5" />
            <span className="text-sm font-medium">Automation Created</span>
          </div>
          
          <h1 className="text-4xl font-bold text-white mb-2">{workflow.name}</h1>
          <p className="text-gray-300 text-lg mb-6">{workflow.description}</p>

          {/* Metadata Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white/10 backdrop-blur-lg rounded-lg p-4 border border-white/20">
              <div className="flex items-center gap-2 text-purple-400 mb-2">
                <Clock className="w-4 h-4" />
                <span className="text-sm font-medium">Estimated Time</span>
              </div>
              <p className="text-2xl font-bold text-white">
                {workflow.estimatedDuration ? `${Math.ceil(workflow.estimatedDuration / 60)}m` : 'N/A'}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-lg rounded-lg p-4 border border-white/20">
              <div className="flex items-center gap-2 text-green-400 mb-2">
                <TrendingUp className="w-4 h-4" />
                <span className="text-sm font-medium">Impact</span>
              </div>
              <p className="text-sm font-medium text-white">
                {workflow.estimatedImpact || 'Automated task execution'}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-lg rounded-lg p-4 border border-white/20">
              <div className="flex items-center gap-2 text-blue-400 mb-2">
                <Zap className="w-4 h-4" />
                <span className="text-sm font-medium">Steps</span>
              </div>
              <p className="text-2xl font-bold text-white">{workflow.steps.length}</p>
            </div>
          </div>

          {/* Tags */}
          {workflow.tags && workflow.tags.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Tag className="w-4 h-4 text-gray-400" />
              {workflow.tags.map((tag, index) => (
                <span
                  key={index}
                  className="px-3 py-1 bg-purple-600/30 text-purple-300 rounded-full text-sm"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </motion.div>

        {/* Workflow Steps */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          <h2 className="text-2xl font-bold text-white mb-4">Automation Steps</h2>
          
          <div className="space-y-3">
            {workflow.steps.map((step, index) => (
              <motion.div
                key={step.stepId}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 * index }}
                className="bg-white/10 backdrop-blur-lg rounded-lg p-4 border border-white/20 hover:border-purple-400/50 transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 rounded-full bg-purple-600 flex items-center justify-center text-xl">
                      {getActionIcon(step.actionType)}
                    </div>
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-purple-400">Step {step.stepNumber}</span>
                      <span className="text-xs px-2 py-0.5 bg-purple-600/30 text-purple-300 rounded">
                        {step.actionType}
                      </span>
                      {step.requiresApproval && (
                        <span className="text-xs px-2 py-0.5 bg-yellow-600/30 text-yellow-300 rounded">
                          Requires Approval
                        </span>
                      )}
                    </div>
                    
                    <p className="text-white font-medium mb-2">{step.description}</p>
                    
                    {Object.keys(step.parameters).length > 0 && (
                      <div className="text-sm text-gray-300 font-mono bg-black/30 p-2 rounded">
                        {Object.entries(step.parameters).slice(0, 3).map(([key, value]) => (
                          <div key={key} className="truncate">
                            <span className="text-purple-400">{key}:</span> {JSON.stringify(value)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Export Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="bg-white/10 backdrop-blur-lg rounded-lg p-6 border border-white/20"
        >
          <h2 className="text-2xl font-bold text-white mb-4">Export to Accomplish</h2>
          <p className="text-gray-300 mb-6">
            Download this workflow and run it with Accomplish, the open-source desktop automation tool.
          </p>

          <div className="flex gap-4 flex-wrap">
            <button
              onClick={handleExport}
              disabled={downloading}
              className="flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Download className="w-5 h-5" />
              {downloading ? 'Downloading...' : 'Download for Accomplish'}
            </button>

            <button
              onClick={handleCopyJSON}
              className="flex items-center gap-2 px-6 py-3 bg-white/10 text-white rounded-lg hover:bg-white/20 transition-all border border-white/20"
            >
              {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              {copied ? 'Copied!' : 'Copy JSON'}
            </button>

            <a
              href="https://github.com/accomplish/accomplish"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-6 py-3 bg-white/10 text-white rounded-lg hover:bg-white/20 transition-all border border-white/20"
            >
              <ExternalLink className="w-5 h-5" />
              Get Accomplish
            </a>
          </div>
        </motion.div>

        {/* Back Button */}
        <div className="mt-8 text-center">
          <button
            onClick={() => router.push('/')}
            className="text-purple-400 hover:text-purple-300 transition-colors"
          >
            ← Create Another Automation
          </button>
        </div>
      </div>
    </div>
  );
}
