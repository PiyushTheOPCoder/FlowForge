/**
 * Automation Workflow Generator
 * Converts user prompts into Accomplish-compatible automation workflows
 */

import { v4 as uuidv4 } from 'uuid';
import {
  AutomationWorkflow,
  AutomationStep,
  AutomationActionType,
  validateAutomationWorkflow,
} from './automation.schema';
import { getAIProvider } from '../ai/providers';
import { extractJson } from '../utils/extractJson';
import { repairJson } from '../utils/repairJson';
import { logger } from '../utils/logger';
import { automationSystemPrompt } from './prompts/automationSystemPrompt';
import { automationSchemaPrompt } from './prompts/automationSchemaPrompt';
import { automationUserPrompt } from './prompts/automationUserPrompt';

/**
 * AI response format for automation workflow
 */
interface AutomationWorkflowAIResponse {
  name: string;
  description: string;
  estimatedImpact?: string;
  estimatedDuration?: number;
  steps: {
    actionType: string;
    description: string;
    parameters: Record<string, any>;
    requiresApproval?: boolean;
    onError?: 'stop' | 'continue' | 'retry';
  }[];
  variables?: Record<string, any>;
  tags?: string[];
}

/**
 * Generate automation workflow from user prompt
 */
export async function generateAutomationWorkflow(
  prompt: string,
  ownerId?: string,
  correlationId?: string
): Promise<AutomationWorkflow> {
  const finalCorrelationId = correlationId || `automation-gen-${Date.now()}`;

  logger.info('[generateAutomationWorkflow] Starting automation workflow generation', {
    correlationId: finalCorrelationId,
    prompt: prompt.slice(0, 100),
  });

  // Get AI provider
  const ai = getAIProvider(process.env.AI_PROVIDER || 'groq');
  
  // Construct prompts
  const systemMessage = `
${automationSystemPrompt}

${automationSchemaPrompt}
`.trim();

  const userMessage = automationUserPrompt(prompt);

  logger.info('[generateAutomationWorkflow] Calling AI provider', {
    correlationId: finalCorrelationId,
    provider: process.env.AI_PROVIDER || 'groq',
  });

  // Generate workflow using AI
  const raw = await ai.generateWorkflow(userMessage, systemMessage);
  const cleaned = extractJson(raw);
  const repaired = repairJson(cleaned);

  let aiResponse: AutomationWorkflowAIResponse;
  try {
    aiResponse = JSON.parse(repaired);
  } catch (parseError) {
    logger.error('[generateAutomationWorkflow] JSON parse failed', {
      correlationId: finalCorrelationId,
      error: (parseError as Error).message,
      rawLength: raw.length,
      cleanedLength: cleaned.length,
      repairedPreview: repaired.slice(0, 500),
    });
    throw new Error(`Failed to parse AI response: ${(parseError as Error).message}`);
  }

  logger.info('[generateAutomationWorkflow] AI response parsed', {
    correlationId: finalCorrelationId,
    stepCount: aiResponse.steps?.length || 0,
    workflowName: aiResponse.name,
  });

  // Convert AI response to AutomationWorkflow
  const workflowId = `automation_${Date.now()}_${uuidv4().slice(0, 8)}`;
  
  const steps: AutomationStep[] = aiResponse.steps.map((step, index) => ({
    stepId: `step_${index + 1}`,
    stepNumber: index + 1,
    actionType: step.actionType as AutomationActionType,
    description: step.description,
    parameters: step.parameters || {},
    requiresApproval: step.requiresApproval || false,
    onError: step.onError || 'stop',
    timeout: 30000, // Default 30s timeout
    enabled: true,
  }));

  const workflow: AutomationWorkflow = {
    id: workflowId,
    name: aiResponse.name,
    description: aiResponse.description,
    author: 'FlowForge',
    version: '1.0.0',
    tags: aiResponse.tags || [],
    steps,
    variables: aiResponse.variables || {},
    estimatedDuration: aiResponse.estimatedDuration || estimateDuration(steps),
    estimatedImpact: aiResponse.estimatedImpact || 'Automated task execution',
    createdAt: new Date(),
    ownerId,
  };

  // Validate workflow
  const validation = validateAutomationWorkflow(workflow);
  if (!validation.valid) {
    logger.error('[generateAutomationWorkflow] Workflow validation failed', {
      correlationId: finalCorrelationId,
      errors: validation.errors,
    });
    throw new Error(`Workflow validation failed: ${validation.errors.join(', ')}`);
  }

  logger.info('[generateAutomationWorkflow] Automation workflow generated successfully', {
    correlationId: finalCorrelationId,
    workflowId,
    stepCount: steps.length,
    estimatedDuration: workflow.estimatedDuration,
  });

  return workflow;
}

/**
 * Estimate workflow duration based on steps
 */
function estimateDuration(steps: AutomationStep[]): number {
  let totalSeconds = 0;

  for (const step of steps) {
    // Estimate duration by action type
    switch (step.actionType) {
      case 'browse':
        totalSeconds += 5; // Page load
        break;
      case 'extract_content':
        totalSeconds += 3;
        break;
      case 'generate_document':
        totalSeconds += 10; // AI generation
        break;
      case 'ai_analyze':
      case 'llm_prompt':
        totalSeconds += 8; // AI processing
        break;
      case 'save_file':
      case 'move_file':
      case 'create_folder':
        totalSeconds += 2;
        break;
      case 'fill_form':
        totalSeconds += 5;
        break;
      case 'send_email':
        totalSeconds += 3;
        break;
      case 'read_email':
        totalSeconds += 4;
        break;
      case 'summarize_folder':
        totalSeconds += 6;
        break;
      case 'screenshot':
        totalSeconds += 2;
        break;
      case 'download_file':
        totalSeconds += 10; // Network dependent
        break;
      case 'wait':
        totalSeconds += step.parameters.duration || 5;
        break;
      case 'user_input':
        totalSeconds += 15; // User interaction time
        break;
      default:
        totalSeconds += 3; // Default estimate
    }
  }

  return Math.ceil(totalSeconds);
}

/**
 * Generate automation workflow name from prompt
 */
export function extractAutomationName(prompt: string): string {
  // Simple heuristic: take first few words, capitalize
  const words = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .slice(0, 5);
  
  const name = words
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  
  return name || 'Automation Workflow';
}

/**
 * Suggest automation workflows based on common use cases
 */
export function suggestAutomations(keywords: string[]): string[] {
  const suggestions: string[] = [];
  
  const keywordLower = keywords.map(k => k.toLowerCase());
  
  if (keywordLower.some(k => k.includes('job') || k.includes('application'))) {
    suggestions.push('Automate job application with tailored resume');
  }
  
  if (keywordLower.some(k => k.includes('email') || k.includes('inbox'))) {
    suggestions.push('Daily email digest and summary');
    suggestions.push('Auto-respond to specific emails');
  }
  
  if (keywordLower.some(k => k.includes('file') || k.includes('download'))) {
    suggestions.push('Organize downloads by file type');
    suggestions.push('Rename files based on content');
  }
  
  if (keywordLower.some(k => k.includes('report') || k.includes('document'))) {
    suggestions.push('Generate weekly report from data');
  }
  
  if (keywordLower.some(k => k.includes('social') || k.includes('post'))) {
    suggestions.push('Schedule social media posts');
  }
  
  if (keywordLower.some(k => k.includes('backup') || k.includes('sync'))) {
    suggestions.push('Automated backup of important folders');
  }
  
  return suggestions;
}
