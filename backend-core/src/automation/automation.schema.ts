/**
 * Automation Workflow Schemas for Accomplish Integration
 * Defines the data structures for desktop automation workflows
 */

/**
 * Action types supported by Accomplish automation
 */
export type AutomationActionType =
  | 'browse'              // Navigate to URL in browser
  | 'extract_content'     // Extract data from webpage/document
  | 'generate_document'   // Generate document using AI
  | 'save_file'          // Save file to disk
  | 'rename_files'       // Batch rename files
  | 'fill_form'          // Fill web form fields
  | 'summarize_folder'   // Summarize folder contents
  | 'click_element'      // Click webpage element
  | 'type_text'          // Type text into input field
  | 'wait'               // Wait for condition or duration
  | 'screenshot'         // Take screenshot
  | 'download_file'      // Download file from URL
  | 'open_app'           // Open desktop application
  | 'send_email'         // Send email
  | 'read_email'         // Read emails
  | 'create_folder'      // Create directory
  | 'move_file'          // Move files between folders
  | 'delete_file'        // Delete files
  | 'extract_pdf'        // Extract text from PDF
  | 'convert_file'       // Convert file format
  | 'run_script'         // Execute custom script
  | 'ai_analyze'         // AI analysis of content
  | 'conditional'        // Conditional branching
  | 'loop'               // Loop over items
  | 'user_input'         // Request user input
  | 'notification'       // Show notification to user
  | 'llm_prompt';        // Execute LLM prompt

/**
 * Parameters for automation actions
 * Each action type has its own parameter structure
 */
export interface AutomationActionParameters {
  // Browse action
  url?: string;
  waitForSelector?: string;
  
  // Extract content
  selector?: string;
  extractType?: 'text' | 'html' | 'attribute' | 'table' | 'links';
  attributeName?: string;
  
  // Generate document
  template?: string;
  outputFormat?: 'docx' | 'pdf' | 'txt' | 'md' | 'html';
  aiPrompt?: string;
  
  // File operations
  filePath?: string;
  sourcePath?: string;
  destinationPath?: string;
  fileName?: string;
  fileContent?: string;
  pattern?: string;
  newPattern?: string;
  
  // Form filling
  formFields?: Record<string, string>;
  submitButton?: string;
  
  // Folder operations
  folderPath?: string;
  recursive?: boolean;
  
  // Click/Type
  text?: string;
  elementSelector?: string;
  
  // Wait
  duration?: number;
  condition?: string;
  
  // Email
  to?: string | string[];
  cc?: string | string[];
  subject?: string;
  body?: string;
  attachments?: string[];
  mailbox?: string;
  searchQuery?: string;
  
  // App control
  appName?: string;
  appPath?: string;
  
  // AI/LLM
  prompt?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  
  // Control flow
  condition_expression?: string;
  iterator?: string;
  itemsArray?: any[];
  
  // User interaction
  message?: string;
  inputType?: 'text' | 'password' | 'number' | 'choice';
  choices?: string[];
  
  // Variable storage
  outputVariable?: string;
  
  // Generic parameters
  [key: string]: any;
}

/**
 * Single automation step
 */
export interface AutomationStep {
  stepId: string;
  stepNumber: number;
  actionType: AutomationActionType;
  description: string;
  parameters: AutomationActionParameters;
  requiresApproval?: boolean;
  onError?: 'stop' | 'continue' | 'retry';
  retryCount?: number;
  timeout?: number; // in milliseconds
  dependencies?: string[]; // stepIds this step depends on
  enabled?: boolean;
}

/**
 * Automation workflow definition
 */
export interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  author?: string;
  version?: string;
  tags?: string[];
  steps: AutomationStep[];
  variables?: Record<string, any>;
  schedule?: AutomationSchedule;
  estimatedDuration?: number; // in seconds
  estimatedImpact?: string; // e.g., "Saves 2 hours per week"
  createdAt: Date;
  updatedAt?: Date;
  ownerId?: string;
}

/**
 * Schedule configuration for automated execution
 */
export interface AutomationSchedule {
  enabled: boolean;
  type: 'once' | 'daily' | 'weekly' | 'monthly' | 'cron';
  time?: string; // HH:mm format
  daysOfWeek?: number[]; // 0-6 (Sunday-Saturday)
  dayOfMonth?: number;
  cronExpression?: string;
}

/**
 * Execution result for an automation workflow
 */
export interface AutomationExecutionResult {
  executionId: string;
  workflowId: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  startedAt: Date;
  completedAt?: Date;
  stepResults: AutomationStepResult[];
  error?: string;
  logs: string[];
}

/**
 * Result of a single automation step execution
 */
export interface AutomationStepResult {
  stepId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  startedAt?: Date;
  completedAt?: Date;
  output?: any;
  error?: string;
  retryAttempt?: number;
}

/**
 * Accomplish-compatible workflow export format
 * This is the JSON structure that Accomplish can import and execute
 */
export interface AccomplishWorkflowExport {
  schema_version: string;
  workflow: {
    name: string;
    description: string;
    author: string;
    version: string;
    created_at: string;
    tags: string[];
  };
  variables: Record<string, any>;
  steps: {
    id: string;
    step: number;
    action: string;
    description: string;
    params: Record<string, any>;
    requires_approval: boolean;
    on_error: string;
    timeout_ms: number;
  }[];
  metadata: {
    estimated_duration_seconds: number;
    estimated_impact: string;
    generated_by: string;
    generated_at: string;
  };
}

/**
 * Convert AutomationWorkflow to Accomplish export format
 */
export function toAccomplishFormat(workflow: AutomationWorkflow): AccomplishWorkflowExport {
  return {
    schema_version: '1.0',
    workflow: {
      name: workflow.name,
      description: workflow.description,
      author: workflow.author || 'FlowForge',
      version: workflow.version || '1.0.0',
      created_at: workflow.createdAt.toISOString(),
      tags: workflow.tags || [],
    },
    variables: workflow.variables || {},
    steps: workflow.steps.map(step => ({
      id: step.stepId,
      step: step.stepNumber,
      action: step.actionType,
      description: step.description,
      params: step.parameters,
      requires_approval: step.requiresApproval || false,
      on_error: step.onError || 'stop',
      timeout_ms: step.timeout || 30000,
    })),
    metadata: {
      estimated_duration_seconds: workflow.estimatedDuration || 0,
      estimated_impact: workflow.estimatedImpact || 'Automated task execution',
      generated_by: 'FlowForge Automation Designer',
      generated_at: new Date().toISOString(),
    },
  };
}

/**
 * Validation helper
 */
export function validateAutomationWorkflow(workflow: AutomationWorkflow): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!workflow.id) errors.push('Workflow ID is required');
  if (!workflow.name) errors.push('Workflow name is required');
  if (!workflow.steps || workflow.steps.length === 0) {
    errors.push('Workflow must have at least one step');
  }

  // Validate each step
  workflow.steps.forEach((step, index) => {
    if (!step.stepId) {
      errors.push(`Step ${index + 1}: stepId is required`);
    }
    if (!step.actionType) {
      errors.push(`Step ${index + 1}: actionType is required`);
    }
    if (!step.description) {
      errors.push(`Step ${index + 1}: description is required`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Example automation workflow templates
 */
export const automationTemplates = {
  jobApplication: {
    name: 'Automated Job Application',
    description: 'Automate the job application process with tailored resume and cover letter',
    steps: [
      {
        actionType: 'browse' as AutomationActionType,
        description: 'Open job listing URL',
        parameters: { url: '{{job_url}}', waitForSelector: '.job-description' },
      },
      {
        actionType: 'extract_content' as AutomationActionType,
        description: 'Extract job description',
        parameters: { selector: '.job-description', extractType: 'text', outputVariable: 'job_desc' },
      },
      {
        actionType: 'ai_analyze' as AutomationActionType,
        description: 'Analyze required skills',
        parameters: { 
          prompt: 'Extract key skills and requirements from: {{job_desc}}',
          outputVariable: 'required_skills',
        },
      },
      {
        actionType: 'generate_document' as AutomationActionType,
        description: 'Generate tailored resume',
        parameters: {
          aiPrompt: 'Generate resume highlighting {{required_skills}}',
          outputFormat: 'pdf',
          outputVariable: 'resume_path',
        },
      },
      {
        actionType: 'generate_document' as AutomationActionType,
        description: 'Generate cover letter',
        parameters: {
          aiPrompt: 'Generate cover letter for job requiring {{required_skills}}',
          outputFormat: 'pdf',
          outputVariable: 'cover_letter_path',
        },
      },
      {
        actionType: 'save_file' as AutomationActionType,
        description: 'Save documents in applications folder',
        parameters: {
          destinationPath: './job_applications/{{company_name}}/',
        },
      },
    ],
  },
  
  emailDigest: {
    name: 'Daily Email Digest',
    description: 'Summarize unread emails and create daily digest',
    steps: [
      {
        actionType: 'read_email' as AutomationActionType,
        description: 'Fetch unread emails',
        parameters: { mailbox: 'inbox', searchQuery: 'is:unread', outputVariable: 'emails' },
      },
      {
        actionType: 'ai_analyze' as AutomationActionType,
        description: 'Summarize email contents',
        parameters: {
          prompt: 'Create concise summary of these emails: {{emails}}',
          outputVariable: 'summary',
        },
      },
      {
        actionType: 'generate_document' as AutomationActionType,
        description: 'Generate digest document',
        parameters: {
          template: 'daily_digest',
          outputFormat: 'md',
          outputVariable: 'digest_path',
        },
      },
      {
        actionType: 'notification' as AutomationActionType,
        description: 'Notify user',
        parameters: { message: 'Daily email digest created: {{digest_path}}' },
      },
    ],
  },
  
  fileOrganizer: {
    name: 'Download Folder Organizer',
    description: 'Automatically organize downloads by file type',
    steps: [
      {
        actionType: 'summarize_folder' as AutomationActionType,
        description: 'Scan downloads folder',
        parameters: { folderPath: '~/Downloads', outputVariable: 'files' },
      },
      {
        actionType: 'loop' as AutomationActionType,
        description: 'Process each file',
        parameters: { itemsArray: '{{files}}', outputVariable: 'file' },
      },
      {
        actionType: 'move_file' as AutomationActionType,
        description: 'Move to category folder',
        parameters: {
          sourcePath: '{{file.path}}',
          destinationPath: '~/Downloads/{{file.category}}/',
        },
      },
    ],
  },
};
