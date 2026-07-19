"use client";

import { motion } from "framer-motion";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Server, Play, Zap, Shield, Activity, Plus, ArrowRight, ExternalLink, Copy, Check, TestTube, Download, Clock, TrendingUp, Terminal } from "lucide-react";
import { listMCPServers, startRuntime } from "@/lib/mcpApi";
import { getAutomation, exportAutomation } from "@/lib/automationApi";
import ApiTester from "@/components/mcp/ApiTester";
import { io, Socket } from 'socket.io-client';

interface MCPServer {
  serverId: string;
  name: string;
  description: string;
  toolCount: number;
  resourceCount: number;
  agentCount: number;
  status: string;
  runtimeStatus: string;
  createdAt: string;
}

function MCPDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingRuntime, setStartingRuntime] = useState<string | null>(null);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [apiMetadata, setApiMetadata] = useState<any>(null);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [copiedFetch, setCopiedFetch] = useState(false);
  const [showApiTester, setShowApiTester] = useState(false);
  
  // Automation workflow state
  const [viewType, setViewType] = useState<'mcp' | 'automation'>('mcp');
  const [automationWorkflow, setAutomationWorkflow] = useState<any>(null);
  const [downloading, setDownloading] = useState(false);
  
  // Execution state
  const [isRunning, setIsRunning] = useState(false);
  const [executionLogs, setExecutionLogs] = useState<any[]>([]);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [executionId, setExecutionId] = useState<string | null>(null);

  useEffect(() => {
    const type = searchParams.get('type');
    const workflowId = searchParams.get('workflowId');
    const serverId = searchParams.get('serverId');

    if (type === 'automation' && workflowId) {
      // Load automation workflow
      setViewType('automation');
      loadAutomationWorkflow(workflowId);
    } else if (serverId) {
      // Load MCP server
      setViewType('mcp');
      setSelectedServerId(serverId);
      
      // Load API metadata from localStorage
      const metadata = localStorage.getItem(`mcp_api_${serverId}`);
      if (metadata) {
        setApiMetadata(JSON.parse(metadata));
      }
    }
    
    // Always fetch MCP servers for the list
    fetchServers();
  }, [searchParams]);

  // Socket.io connection for automation execution logs
  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';
    const newSocket = io(socketUrl);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('[Automation] Socket connected');
    });

    // Listen for automation execution events
    newSocket.on('automation:execution:start', (data: any) => {
      console.log('[Automation] Execution started:', data);
      setIsRunning(true);
      setExecutionId(data.executionId);
      setExecutionLogs([{
        type: 'info',
        message: `Starting workflow execution...`,
        timestamp: new Date(data.timestamp),
      }]);
    });

    newSocket.on('automation:execution:log', (data: any) => {
      console.log('[Automation] Execution log:', data);
      
      setExecutionLogs(prev => [...prev, {
        type: data.type,
        stepNumber: data.stepNumber,
        actionType: data.actionType,
        message: data.message,
        output: data.output,
        timestamp: new Date(data.timestamp),
      }]);

      if (data.stepNumber) {
        setCurrentStep(data.stepNumber);
      }
    });

    newSocket.on('automation:execution:complete', (data: any) => {
      console.log('[Automation] Execution complete:', data);
      setIsRunning(false);
      setCurrentStep(null);
      setExecutionLogs(prev => [...prev, {
        type: 'success',
        message: `✅ Workflow completed! ${data.stepsCompleted} steps in ${Math.round(data.duration / 1000)}s`,
        timestamp: new Date(data.timestamp),
      }]);
    });

    newSocket.on('automation:execution:error', (data: any) => {
      console.log('[Automation] Execution error:', data);
      setIsRunning(false);
      setCurrentStep(null);
      setExecutionLogs(prev => [...prev, {
        type: 'error',
        message: `❌ Execution failed: ${data.error}`,
        timestamp: new Date(data.timestamp),
      }]);
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const loadAutomationWorkflow = (workflowId: string) => {
    try {
      // Try to load from localStorage first
      const stored = localStorage.getItem(`automation_${workflowId}`);
      if (stored) {
        setAutomationWorkflow(JSON.parse(stored));
        setLoading(false);
      }
    } catch (error) {
      console.error('Failed to load automation workflow:', error);
      setLoading(false);
    }
  };

  const fetchServers = async () => {
    try {
      setLoading(true);
      const data = await listMCPServers();
      setServers(data.servers || []);
    } catch (error) {
      console.error("Failed to fetch servers:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartRuntime = async (serverId: string) => {
    try {
      setStartingRuntime(serverId);
      await startRuntime(serverId);
      await fetchServers(); // Refresh to get updated status
    } catch (error) {
      console.error("Failed to start runtime:", error);
    } finally {
      setStartingRuntime(null);
    }
  };

  const handleOpenDashboard = (serverId: string) => {
    router.push(`/mcp/workflow/${serverId}`);
  };

  const handleCopy = async (text: string, type: 'endpoint' | 'curl' | 'fetch') => {
    await navigator.clipboard.writeText(text);
    
    if (type === 'endpoint') {
      setCopiedEndpoint(true);
      setTimeout(() => setCopiedEndpoint(false), 2000);
    } else if (type === 'curl') {
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    } else {
      setCopiedFetch(true);
      setTimeout(() => setCopiedFetch(false), 2000);
    }
  };

  const handleViewApi = (serverId: string) => {
    setSelectedServerId(serverId);
    
    // Load API metadata
    const metadata = localStorage.getItem(`mcp_api_${serverId}`);
    if (metadata) {
      setApiMetadata(JSON.parse(metadata));
    } else {
      // Generate default metadata
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      setApiMetadata({
        apiEndpoint: `${apiUrl}/mcp/api/${serverId}`,
        exampleCurl: `curl -X POST ${apiUrl}/mcp/api/${serverId} \\\n  -H "Content-Type: application/json" \\\n  -d '{"key": "value"}'`,
        exampleFetch: `fetch("${apiUrl}/mcp/api/${serverId}", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ key: "value" })\n})\n  .then(res => res.json())\n  .then(data => console.log(data));`
      });
    }
  };

  const handleExportAutomation = async () => {
    if (!automationWorkflow) return;

    try {
      setDownloading(true);
      const response = await exportAutomation(automationWorkflow.id, 'accomplish');
      
      // Download as JSON file
      const blob = new Blob([JSON.stringify(response.workflow, null, 2)], { 
        type: 'application/json' 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = response.downloadFilename || 'automation.json';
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

  const handleRunAutomation = async () => {
    if (!automationWorkflow) return;

    try {
      setIsRunning(true);
      setExecutionLogs([]);
      setCurrentStep(null);
      
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const response = await fetch(`${apiUrl}/automation/workflows/${automationWorkflow.id}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerId: 'placeholder-owner',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to start automation execution');
      }

      const data = await response.json();
      console.log('Automation execution started:', data);
    } catch (error) {
      console.error('Failed to run automation:', error);
      setIsRunning(false);
      setExecutionLogs(prev => [...prev, {
        type: 'error',
        message: `Failed to start execution: ${(error as Error).message}`,
        timestamp: new Date(),
      }]);
    }
  };

  const getActionIcon = (actionType: string) => {
    const icons: Record<string, string> = {
      'browse': '🌐',
      'extract_content': '📄',
      'generate_document': '📝',
      'ai_analyze': '🤖',
      'save_file': '💾',
      'send_email': '📧',
      'fill_form': '📋',
      'user_input': '⌨️',
      'notification': '🔔',
      'llm_prompt': '🧠',
      'loop': '🔄',
      'conditional': '🔀',
    };
    return icons[actionType] || '⚡';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#111] to-[#0a0a0a]">
      {/* Background effects */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(16,185,129,0.08),transparent_60%)]" />
      
      <div className="relative z-10 max-w-7xl mx-auto px-6 py-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Server className="text-emerald-400" size={24} />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-white/95">
                {viewType === 'automation' ? 'Automation Workflow' : 'MCP Control Plane'}
              </h1>
              <p className="text-white/50 mt-1">
                {viewType === 'automation' 
                  ? 'Your desktop automation workflow powered by Accomplish' 
                  : 'Manage your Model Context Protocol servers'}
              </p>
            </div>
          </div>
          
          {/* Back button for automation */}
          {viewType === 'automation' && (
            <button
              onClick={() => router.push('/')}
              className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-2"
            >
              ← Create New Automation
            </button>
          )}
        </motion.div>

        {/* Automation Workflow View */}
        {viewType === 'automation' && automationWorkflow && (
          <>
            {/* Workflow Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8"
            >
              <div className="bg-[#0f0f0f]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl p-6">
                <div className="flex items-center gap-2 text-purple-400 mb-2">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm font-medium">Estimated Time</span>
                </div>
                <p className="text-2xl font-bold text-white">
                  {automationWorkflow.estimatedDuration ? `${Math.ceil(automationWorkflow.estimatedDuration / 60)}m` : 'N/A'}
                </p>
              </div>

              <div className="bg-[#0f0f0f]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl p-6">
                <div className="flex items-center gap-2 text-emerald-400 mb-2">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-sm font-medium">Impact</span>
                </div>
                <p className="text-sm font-medium text-white">
                  {automationWorkflow.estimatedImpact || 'Automated task execution'}
                </p>
              </div>

              <div className="bg-[#0f0f0f]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl p-6">
                <div className="flex items-center gap-2 text-blue-400 mb-2">
                  <Zap className="w-4 h-4" />
                  <span className="text-sm font-medium">Steps</span>
                </div>
                <p className="text-2xl font-bold text-white">{automationWorkflow.steps.length}</p>
              </div>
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
                {automationWorkflow.steps.map((step: any, index: number) => (
                  <motion.div
                    key={step.stepId}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 * index }}
                    className={`bg-[#0f0f0f]/90 backdrop-blur-xl border rounded-xl p-4 transition-all ${
                      currentStep === step.stepNumber
                        ? 'border-purple-500/50 bg-purple-500/5 ring-2 ring-purple-500/20'
                        : 'border-white/[0.08] hover:border-emerald-500/30'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl ${
                          currentStep === step.stepNumber
                            ? 'bg-purple-500/20 border-2 border-purple-500/50 animate-pulse'
                            : 'bg-emerald-500/10 border border-emerald-500/20'
                        }`}>
                          {getActionIcon(step.actionType)}
                        </div>
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono text-emerald-400">Step {step.stepNumber}</span>
                          <span className="text-xs px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded">
                            {step.actionType}
                          </span>
                          {step.requiresApproval && (
                            <span className="text-xs px-2 py-0.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 rounded">
                              Requires Approval
                            </span>
                          )}
                        </div>
                        
                        <p className="text-white font-medium mb-2">{step.description}</p>
                        
                        {Object.keys(step.parameters).length > 0 && (
                          <div className="text-sm text-gray-300 font-mono bg-black/30 p-2 rounded">
                            {Object.entries(step.parameters).slice(0, 3).map(([key, value]) => (
                              <div key={key} className="truncate">
                                <span className="text-emerald-400">{key}:</span> {JSON.stringify(value)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      <ArrowRight className="w-5 h-5 text-gray-600" />
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* Run & Export Section */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="space-y-6"
            >
              {/* Run Automation */}
              <div className="bg-[#0f0f0f]/90 backdrop-blur-xl border border-purple-500/20 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-2xl font-bold text-white mb-2">Run Automation</h2>
                    <p className="text-gray-300">
                      Execute this workflow with real-time progress monitoring
                    </p>
                  </div>
                  <button
                    onClick={handleRunAutomation}
                    disabled={isRunning}
                    className="flex items-center gap-2 px-6 py-3 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-xl hover:bg-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    <Play className="w-5 h-5" />
                    {isRunning ? 'Running...' : 'Run Now'}
                  </button>
                </div>

                {/* Execution Logs */}
                {executionLogs.length > 0 && (
                  <div className="mt-4 bg-black/40 border border-white/[0.08] rounded-lg p-4 max-h-96 overflow-y-auto">
                    <div className="flex items-center gap-2 mb-3">
                      <Terminal className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-sm font-medium text-white">Execution Logs</h3>
                    </div>
                    
                    <div className="space-y-2 font-mono text-xs">
                      {executionLogs.map((log, index) => (
                        <div 
                          key={index}
                          className={`p-2 rounded ${
                            log.type === 'error' ? 'bg-red-500/10 text-red-400' :
                            log.type === 'success' ? 'bg-green-500/10 text-green-400' :
                            log.type === 'step_start' ? 'bg-blue-500/10 text-blue-400' :
                            log.type === 'step_complete' ? 'bg-emerald-500/10 text-emerald-400' :
                            'bg-gray-500/10 text-gray-400'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <span className="text-white/40">
                              {log.timestamp && new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                            <span className="flex-1">{log.message}</span>
                            {log.stepNumber && (
                              <span className={`px-2 py-0.5 rounded ${
                                currentStep === log.stepNumber ? 'bg-purple-500/20 text-purple-400 animate-pulse' : 'bg-white/5 text-white/40'
                              }`}>
                                Step {log.stepNumber}
                              </span>
                            )}
                          </div>
                          {log.output && (
                            <div className="mt-1 ml-20 text-white/60">
                              {JSON.stringify(log.output, null, 2)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Export to Accomplish */}
              <div className="bg-[#0f0f0f]/90 backdrop-blur-xl border border-emerald-500/20 rounded-xl p-6">
                <h2 className="text-2xl font-bold text-white mb-4">Export to Accomplish</h2>
                <p className="text-gray-300 mb-6">
                  Download this workflow and run it with Accomplish, the open-source desktop automation tool.
                </p>

                <div className="flex gap-4 flex-wrap">
                  <button
                    onClick={handleExportAutomation}
                    disabled={downloading}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    <Download className="w-5 h-5" />
                    {downloading ? 'Downloading...' : 'Download for Accomplish'}
                  </button>

                  <a
                    href="https://github.com/accomplish/accomplish"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-6 py-3 bg-white/[0.03] border border-white/[0.08] text-white/70 rounded-xl hover:bg-white/[0.06] hover:border-white/[0.12] transition-all"
                  >
                    <ExternalLink className="w-5 h-5" />
                    Get Accomplish
                  </a>
                </div>
              </div>
            </motion.div>
          </>
        )}

        {/* MCP Server View */}
        {viewType === 'mcp' && (
          <>
            {/* Stats Overview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8"
            >
          {[
            { label: "Total Servers", value: servers.length, icon: Server, color: "blue" },
            { label: "Running", value: servers.filter(s => s.runtimeStatus === "running").length, icon: Activity, color: "emerald" },
            { label: "Total Tools", value: servers.reduce((sum, s) => sum + s.toolCount, 0), icon: Zap, color: "purple" },
            { label: "Total Agents", value: servers.reduce((sum, s) => sum + s.agentCount, 0), icon: Shield, color: "cyan" },
          ].map((stat, i) => (
            <motion.div
              key={i}
              whileHover={{ y: -2 }}
              className="relative group"
            >
              <div className="absolute -inset-px bg-gradient-to-r from-white/[0.08] to-white/[0.04] rounded-xl opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative bg-[#0f0f0f]/90 backdrop-blur-xl border border-white/[0.08] rounded-xl p-6">
                <div className="flex items-center justify-between mb-3">
                  <stat.icon className={`text-${stat.color}-400`} size={20} />
                  <div className={`text-3xl font-bold text-${stat.color}-400`}>{stat.value}</div>
                </div>
                <div className="text-sm text-white/60">{stat.label}</div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* API Panel - Show when server selected */}
        {selectedServerId && apiMetadata && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/20 to-blue-500/20 rounded-2xl blur-xl opacity-50" />
              <div className="relative bg-[#0f0f0f]/90 backdrop-blur-xl border border-emerald-500/20 rounded-2xl p-6">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500/20 to-blue-500/20 flex items-center justify-center">
                      <ExternalLink className="text-emerald-400" size={20} />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white/90">Your Live API</h3>
                      <p className="text-sm text-white/50">Ready to use from any frontend or curl</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedServerId(null)}
                    className="text-white/40 hover:text-white/70 transition-colors"
                  >
                    ✕
                  </button>
                </div>

                {/* API Endpoint */}
                <div className="mb-6">
                  <label className="text-xs font-medium text-white/60 mb-2 block">API Endpoint</label>
                  <div className="relative group/endpoint">
                    <div className="absolute -inset-px bg-gradient-to-r from-emerald-500/20 to-blue-500/20 rounded-lg opacity-0 group-hover/endpoint:opacity-100 transition-opacity blur-sm" />
                    <div className="relative bg-[#1a1a1a] border border-white/[0.08] rounded-lg p-3 flex items-center justify-between">
                      <code className="text-sm text-emerald-400 font-mono flex-1 truncate">{apiMetadata.apiEndpoint}</code>
                      <button
                        onClick={() => handleCopy(apiMetadata.apiEndpoint, 'endpoint')}
                        className="ml-3 p-2 hover:bg-white/[0.05] rounded-lg transition-colors"
                      >
                        {copiedEndpoint ? (
                          <Check className="text-emerald-400" size={16} />
                        ) : (
                          <Copy className="text-white/40" size={16} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Examples */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* cURL */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-white/60">cURL Example</label>
                      <button
                        onClick={() => handleCopy(apiMetadata.exampleCurl, 'curl')}
                        className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
                      >
                        {copiedCurl ? (
                          <>
                            <Check size={12} />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="bg-[#1a1a1a] border border-white/[0.08] rounded-lg p-4 overflow-x-auto">
                      <code className="text-xs text-white/70 font-mono">{apiMetadata.exampleCurl}</code>
                    </pre>
                  </div>

                  {/* Fetch */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-white/60">JavaScript Fetch</label>
                      <button
                        onClick={() => handleCopy(apiMetadata.exampleFetch, 'fetch')}
                        className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
                      >
                        {copiedFetch ? (
                          <>
                            <Check size={12} />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="bg-[#1a1a1a] border border-white/[0.08] rounded-lg p-4 overflow-x-auto">
                      <code className="text-xs text-white/70 font-mono">{apiMetadata.exampleFetch}</code>
                    </pre>
                  </div>
                </div>

                {/* Info */}
                <div className="mt-4 p-4 bg-blue-500/5 border border-blue-500/20 rounded-lg flex items-center justify-between">
                  <p className="text-xs text-blue-400/80">
                    💡 This API is live and ready to use. No manual deployment needed.
                  </p>
                  <button
                    onClick={() => setShowApiTester(true)}
                    className="px-4 py-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium hover:bg-blue-500/20 transition-all flex items-center gap-2"
                  >
                    <TestTube size={14} />
                    Test API
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Servers Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-12 h-12 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          </div>
        ) : servers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-20"
          >
            <div className="w-20 h-20 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center mx-auto mb-6">
              <Server className="text-white/40" size={32} />
            </div>
            <h3 className="text-xl font-semibold text-white/90 mb-2">No MCP Servers Yet</h3>
            <p className="text-white/50 mb-6">Create your first server to get started</p>
            <button
              onClick={() => router.push("/")}
              className="px-6 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium hover:bg-emerald-500/20 transition-all inline-flex items-center gap-2"
            >
              <Plus size={18} />
              Create Server
            </button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {servers.map((server, index) => (
              <motion.div
                key={server.serverId}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ y: -4 }}
                className="relative group"
              >
                {/* Glow effect */}
                <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/20 via-emerald-500/5 to-blue-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                
                {/* Card */}
                <div className="relative bg-[#0f0f0f]/90 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 hover:border-emerald-500/30 transition-all">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white/95 mb-1">{server.name}</h3>
                      <p className="text-sm text-white/50 line-clamp-2">{server.description}</p>
                    </div>
                    
                    {/* Status Badge */}
                    <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 ${
                      server.runtimeStatus === "running"
                        ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                        : "bg-white/[0.03] border border-white/[0.08] text-white/40"
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${
                        server.runtimeStatus === "running" ? "bg-emerald-400 animate-pulse" : "bg-white/40"
                      }`} />
                      {server.runtimeStatus}
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {[
                      { label: "Tools", value: server.toolCount, icon: Zap },
                      { label: "Agents", value: server.agentCount, icon: Shield },
                      { label: "Resources", value: server.resourceCount, icon: Activity },
                    ].map((stat, i) => (
                      <div key={i} className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <stat.icon className="text-white/40" size={14} />
                          <span className="text-xs text-white/40">{stat.label}</span>
                        </div>
                        <div className="text-lg font-semibold text-white/90">{stat.value}</div>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleOpenDashboard(server.serverId)}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500/10 to-blue-500/10 border border-emerald-500/20 text-emerald-400 font-medium hover:from-emerald-500/20 hover:to-blue-500/20 transition-all flex items-center justify-center gap-2"
                    >
                      <Play size={16} />
                      Open Dashboard
                    </button>
                    {server.runtimeStatus !== "running" && (
                      <button
                        onClick={() => handleStartRuntime(server.serverId)}
                        disabled={startingRuntime === server.serverId}
                        className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white/70 font-medium hover:bg-white/[0.06] hover:border-white/[0.12] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {startingRuntime === server.serverId ? (
                          <>
                            <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white/70 animate-spin" />
                            Starting...
                          </>
                        ) : (
                          <>
                            <Activity size={16} />
                            Start
                          </>
                        )}
                      </button>
                    )}
                    
                    <button
                      onClick={() => handleViewApi(server.serverId)}
                      className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white/70 hover:bg-white/[0.06] hover:border-white/[0.12] transition-all"
                      title="View API"
                    >
                      <ExternalLink size={16} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
        
        {/* End of MCP Server View */}
        </>
        )}
      </div>

      {/* API Tester Modal */}
      {showApiTester && apiMetadata && selectedServerId && (
        <ApiTester
          serverId={selectedServerId}
          apiEndpoint={apiMetadata.apiEndpoint}
          onClose={() => setShowApiTester(false)}
        />
      )}
    </div>
  );
}

export default function MCPDashboard() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#111] to-[#0a0a0a] flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
      </div>
    }>
      <MCPDashboardContent />
    </Suspense>
  );
}
