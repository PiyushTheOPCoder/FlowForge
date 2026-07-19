/**
 * Automation API Client
 * Functions for interacting with automation backend
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
const OWNER_ID = process.env.NEXT_PUBLIC_OWNER_ID || 'user_default';

export interface AutomationStep {
  stepId: string;
  stepNumber: number;
  actionType: string;
  description: string;
  parameters: Record<string, any>;
  requiresApproval?: boolean;
  onError?: string;
  timeout?: number;
}

export interface AutomationWorkflow {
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

export interface GenerateAutomationResponse {
  workflow: AutomationWorkflow;
  preview: {
    id: string;
    name: string;
    description: string;
    stepCount: number;
    estimatedDuration?: number;
    estimatedImpact?: string;
    tags?: string[];
  };
}

/**
 * Generate automation workflow from prompt
 */
export async function generateAutomation(prompt: string): Promise<GenerateAutomationResponse> {
  const response = await fetch(`${API_URL}/automation/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      prompt, 
      ownerId: OWNER_ID,
      save: true,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || 'Failed to generate automation');
  }

  return await response.json();
}

/**
 * List all automation workflows
 */
export async function listAutomations(tag?: string) {
  const url = new URL(`${API_URL}/automation/workflows`);
  url.searchParams.set('ownerId', OWNER_ID);
  if (tag) url.searchParams.set('tag', tag);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`Failed to list automations: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Get automation workflow details
 */
export async function getAutomation(workflowId: string) {
  const response = await fetch(
    `${API_URL}/automation/workflows/${workflowId}?ownerId=${OWNER_ID}`
  );

  if (!response.ok) {
    throw new Error(`Failed to get automation: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Export automation workflow in Accomplish format
 */
export async function exportAutomation(workflowId: string, format: 'accomplish' | 'json' = 'accomplish') {
  const response = await fetch(`${API_URL}/automation/workflows/${workflowId}/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ownerId: OWNER_ID,
      format,
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to export automation: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Delete automation workflow
 */
export async function deleteAutomation(workflowId: string) {
  const response = await fetch(
    `${API_URL}/automation/workflows/${workflowId}?ownerId=${OWNER_ID}`,
    { method: 'DELETE' }
  );

  if (!response.ok) {
    throw new Error(`Failed to delete automation: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Update automation workflow
 */
export async function updateAutomation(workflowId: string, workflow: AutomationWorkflow) {
  const response = await fetch(`${API_URL}/automation/workflows/${workflowId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ownerId: OWNER_ID,
      workflow,
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to update automation: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Get automation templates
 */
export async function getAutomationTemplates() {
  const response = await fetch(`${API_URL}/automation/templates`);

  if (!response.ok) {
    throw new Error(`Failed to get templates: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Get specific template
 */
export async function getAutomationTemplate(templateId: string) {
  const response = await fetch(`${API_URL}/automation/templates/${templateId}`);

  if (!response.ok) {
    throw new Error(`Failed to get template: ${response.statusText}`);
  }

  return await response.json();
}
