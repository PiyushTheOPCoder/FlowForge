/**
 * Automation Routes
 * REST API for automation workflow generation and management
 */

import { Router, Request, Response, NextFunction } from 'express';
import { generateAutomationWorkflow } from './automation.generator';
import {
  AutomationWorkflow,
  AutomationStep,
  toAccomplishFormat,
  validateAutomationWorkflow,
  automationTemplates,
} from './automation.schema';
import { logger } from '../utils/logger';
import { SocketServer } from '../socket';

// MongoDB model for persisting automation workflows
import mongoose from 'mongoose';

const AutomationWorkflowSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: { type: String, required: true },
  author: String,
  version: String,
  tags: [String],
  steps: [{
    stepId: String,
    stepNumber: Number,
    actionType: String,
    description: String,
    parameters: Object,
    requiresApproval: Boolean,
    onError: String,
    retryCount: Number,
    timeout: Number,
    dependencies: [String],
    enabled: Boolean,
  }],
  variables: Object,
  schedule: Object,
  estimatedDuration: Number,
  estimatedImpact: String,
  createdAt: Date,
  updatedAt: Date,
  ownerId: String,
});

const AutomationWorkflowModel = mongoose.model('AutomationWorkflow', AutomationWorkflowSchema);

export function initAutomationRoutes(socketServer: SocketServer) {
  const router = Router();

  /**
   * POST /automation/generate
   * Generate automation workflow from user prompt
   */
  router.post('/generate', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prompt, ownerId, save = true } = req.body;

      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required' });
        return;
      }

      logger.info('[automation] Generating workflow', {
        prompt: prompt.slice(0, 100),
        ownerId,
      });

      // Emit generation start event
      socketServer.io.emit('automation:generation:start', {
        prompt,
        timestamp: new Date(),
      });

      // Generate workflow
      const workflow = await generateAutomationWorkflow(
        prompt,
        ownerId,
        `automation-${Date.now()}`
      );

      // Validate workflow
      const validation = validateAutomationWorkflow(workflow);
      if (!validation.valid) {
        logger.error('[automation] Invalid workflow generated', {
          errors: validation.errors,
        });
        res.status(500).json({
          error: 'Generated workflow failed validation',
          details: validation.errors,
        });
        return;
      }

      // Save to database if requested
      if (save) {
        const savedWorkflow = new AutomationWorkflowModel(workflow);
        await savedWorkflow.save();
        logger.info('[automation] Workflow saved to database', {
          workflowId: workflow.id,
        });
      }

      // Emit generation complete event
      socketServer.io.emit('automation:generation:complete', {
        workflowId: workflow.id,
        name: workflow.name,
        stepCount: workflow.steps.length,
        timestamp: new Date(),
      });

      logger.info('[automation] Workflow generated successfully', {
        workflowId: workflow.id,
        stepCount: workflow.steps.length,
      });

      res.status(200).json({
        workflow,
        preview: {
          id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          stepCount: workflow.steps.length,
          estimatedDuration: workflow.estimatedDuration,
          estimatedImpact: workflow.estimatedImpact,
          tags: workflow.tags,
        },
      });
    } catch (error) {
      logger.error('[automation] Generation failed', {
        error: (error as Error).message,
        stack: (error as Error).stack,
      });

      // Emit generation error event
      socketServer.io.emit('automation:generation:error', {
        error: (error as Error).message,
        timestamp: new Date(),
      });

      next(error);
    }
  });

  /**
   * GET /automation/workflows
   * List all automation workflows for user
   */
  router.get('/workflows', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { ownerId, tag, limit = 50 } = req.query;

      const query: any = {};
      if (ownerId) query.ownerId = ownerId;
      if (tag) query.tags = tag;

      const workflows = await AutomationWorkflowModel
        .find(query)
        .sort({ createdAt: -1 })
        .limit(Number(limit));

      logger.info('[automation] Workflows listed', {
        count: workflows.length,
        ownerId,
        tag,
      });

      res.status(200).json({
        workflows: workflows.map(w => ({
          id: w.id,
          name: w.name,
          description: w.description,
          stepCount: w.steps.length,
          estimatedDuration: w.estimatedDuration,
          estimatedImpact: w.estimatedImpact,
          tags: w.tags,
          createdAt: w.createdAt,
        })),
      });
    } catch (error) {
      logger.error('[automation] Error listing workflows', {
        error: (error as Error).message,
      });
      next(error);
    }
  });

  /**
   * GET /automation/workflows/:workflowId
   * Get automation workflow details
   */
  router.get('/workflows/:workflowId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId } = req.params;
      const { ownerId } = req.query;

      const query: any = { id: workflowId };
      if (ownerId) query.ownerId = ownerId;

      const workflow = await AutomationWorkflowModel.findOne(query);

      if (!workflow) {
        res.status(404).json({ error: 'Workflow not found' });
        return;
      }

      logger.info('[automation] Workflow retrieved', {
        workflowId,
        ownerId,
      });

      res.status(200).json({ workflow });
    } catch (error) {
      logger.error('[automation] Error retrieving workflow', {
        error: (error as Error).message,
      });
      next(error);
    }
  });

  /**
   * POST /automation/workflows/:workflowId/export
   * Export workflow in Accomplish format
   */
  router.post('/workflows/:workflowId/export', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId } = req.params;
      const { ownerId, format = 'accomplish' } = req.body;

      const query: any = { id: workflowId };
      if (ownerId) query.ownerId = ownerId;

      const workflow = await AutomationWorkflowModel.findOne(query);

      if (!workflow) {
        res.status(404).json({ error: 'Workflow not found' });
        return;
      }

      let exportData: any;

      if (format === 'accomplish') {
        exportData = toAccomplishFormat(workflow.toObject() as any);
      } else {
        exportData = workflow.toObject();
      }

      logger.info('[automation] Workflow exported', {
        workflowId,
        format,
        ownerId,
      });

      // Emit export event
      socketServer.io.emit('automation:export', {
        workflowId,
        format,
        timestamp: new Date(),
      });

      res.status(200).json({
        format,
        workflow: exportData,
        downloadFilename: `${workflow.name.replace(/\s+/g, '_')}_automation.json`,
      });
    } catch (error) {
      logger.error('[automation] Error exporting workflow', {
        error: (error as Error).message,
      });
      next(error);
    }
  });

  /**
   * DELETE /automation/workflows/:workflowId
   * Delete automation workflow
   */
  router.delete('/workflows/:workflowId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId } = req.params;
      const { ownerId } = req.query;

      const query: any = { id: workflowId };
      if (ownerId) query.ownerId = ownerId;

      const result = await AutomationWorkflowModel.deleteOne(query);

      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Workflow not found' });
        return;
      }

      logger.info('[automation] Workflow deleted', {
        workflowId,
        ownerId,
      });

      res.status(200).json({ message: 'Workflow deleted successfully' });
    } catch (error) {
      logger.error('[automation] Error deleting workflow', {
        error: (error as Error).message,
      });
      next(error);
    }
  });

  /**
   * GET /automation/templates
   * Get pre-built automation templates
   */
  router.get('/templates', (req: Request, res: Response) => {
    try {
      logger.info('[automation] Templates requested');

      res.status(200).json({
        templates: Object.entries(automationTemplates).map(([key, template]) => ({
          id: key,
          name: template.name,
          description: template.description,
          stepCount: template.steps.length,
        })),
      });
    } catch (error) {
      logger.error('[automation] Error fetching templates', {
        error: (error as Error).message,
      });
      res.status(500).json({ error: 'Failed to fetch templates' });
    }
  });

  /**
   * GET /automation/templates/:templateId
   * Get specific template
   */
  router.get('/templates/:templateId', (req: Request, res: Response) => {
    try {
      const { templateId } = req.params;
      const template = (automationTemplates as any)[templateId];

      if (!template) {
        res.status(404).json({ error: 'Template not found' });
        return;
      }

      logger.info('[automation] Template retrieved', { templateId });

      res.status(200).json({ template });
    } catch (error) {
      logger.error('[automation] Error fetching template', {
        error: (error as Error).message,
      });
      res.status(500).json({ error: 'Failed to fetch template' });
    }
  });

  /**
   * PUT /automation/workflows/:workflowId
   * Update automation workflow
   */
  router.put('/workflows/:workflowId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId } = req.params;
      const { ownerId, workflow: updatedWorkflow } = req.body;

      const query: any = { id: workflowId };
      if (ownerId) query.ownerId = ownerId;

      // Validate updated workflow
      const validation = validateAutomationWorkflow(updatedWorkflow);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Invalid workflow',
          details: validation.errors,
        });
        return;
      }

      updatedWorkflow.updatedAt = new Date();

      const result = await AutomationWorkflowModel.updateOne(
        query,
        { $set: updatedWorkflow }
      );

      if (result.matchedCount === 0) {
        res.status(404).json({ error: 'Workflow not found' });
        return;
      }

      logger.info('[automation] Workflow updated', {
        workflowId,
        ownerId,
      });

      res.status(200).json({ message: 'Workflow updated successfully' });
    } catch (error) {
      logger.error('[automation] Error updating workflow', {
        error: (error as Error).message,
      });
      next(error);
    }
  });

  /**
   * POST /automation/workflows/:workflowId/run
   * Execute automation workflow with real-time logging
   */
  router.post('/workflows/:workflowId/run', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId } = req.params;
      const { ownerId } = req.body;

      const query: any = { id: workflowId };
      if (ownerId) query.ownerId = ownerId;

      const workflow = await AutomationWorkflowModel.findOne(query);

      if (!workflow) {
        res.status(404).json({ error: 'Workflow not found' });
        return;
      }

      const executionId = `exec_${Date.now()}`;

      logger.info('[automation] Starting workflow execution', {
        workflowId,
        executionId,
        stepCount: workflow.steps.length,
      });

      // Emit execution start
      socketServer.io.emit('automation:execution:start', {
        workflowId,
        executionId,
        timestamp: new Date(),
      });

      // Respond immediately with execution ID
      res.status(200).json({
        executionId,
        status: 'started',
        message: 'Workflow execution started',
      });

      // Execute workflow asynchronously
      executeWorkflowAsync(workflow.toObject() as any, executionId, socketServer);

    } catch (error) {
      logger.error('[automation] Error starting workflow execution', {
        error: (error as Error).message,
      });
      next(error);
    }
  });

  return router;
}

/**
 * Execute automation workflow asynchronously with real-time logging
 */
async function executeWorkflowAsync(
  workflow: AutomationWorkflow,
  executionId: string,
  socketServer: any
) {
  const startTime = Date.now();

  try {
    logger.info('[automation] Executing workflow', {
      workflowId: workflow.id,
      executionId,
      stepCount: workflow.steps.length,
    });

    // Execute each step
    for (const step of workflow.steps) {
      const stepStartTime = Date.now();

      // Emit step start
      socketServer.io.emit('automation:execution:log', {
        executionId,
        workflowId: workflow.id,
        type: 'step_start',
        stepId: step.stepId,
        stepNumber: step.stepNumber,
        actionType: step.actionType,
        message: `Starting: ${step.description}`,
        timestamp: new Date(),
      });

      // Simulate step execution (in real implementation, this would call Accomplish or other tools)
      await simulateStepExecution(step, executionId, workflow.id, socketServer);

      const stepDuration = Date.now() - stepStartTime;

      // Emit step complete
      socketServer.io.emit('automation:execution:log', {
        executionId,
        workflowId: workflow.id,
        type: 'step_complete',
        stepId: step.stepId,
        stepNumber: step.stepNumber,
        actionType: step.actionType,
        message: `Completed: ${step.description}`,
        duration: stepDuration,
        timestamp: new Date(),
      });

      // Small delay between steps
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    const totalDuration = Date.now() - startTime;

    // Emit execution complete
    socketServer.io.emit('automation:execution:complete', {
      executionId,
      workflowId: workflow.id,
      status: 'completed',
      duration: totalDuration,
      stepsCompleted: workflow.steps.length,
      timestamp: new Date(),
    });

    logger.info('[automation] Workflow execution completed', {
      workflowId: workflow.id,
      executionId,
      duration: totalDuration,
    });

  } catch (error) {
    logger.error('[automation] Workflow execution failed', {
      workflowId: workflow.id,
      executionId,
      error: (error as Error).message,
    });

    // Emit execution error
    socketServer.io.emit('automation:execution:error', {
      executionId,
      workflowId: workflow.id,
      error: (error as Error).message,
      timestamp: new Date(),
    });
  }
}

/**
 * Simulate step execution (placeholder for real Accomplish integration)
 */
async function simulateStepExecution(
  step: AutomationStep,
  executionId: string,
  workflowId: string,
  socketServer: any
) {
  // Simulate different execution times based on action type
  const executionTime = getStepExecutionTime(step.actionType);

  // Emit progress logs
  socketServer.io.emit('automation:execution:log', {
    executionId,
    workflowId,
    type: 'step_progress',
    stepId: step.stepId,
    message: `Executing ${step.actionType} action...`,
    parameters: step.parameters,
    timestamp: new Date(),
  });

  // Simulate execution delay
  await new Promise(resolve => setTimeout(resolve, executionTime));

  // Emit step output (simulated)
  const output = generateStepOutput(step);
  socketServer.io.emit('automation:execution:log', {
    executionId,
    workflowId,
    type: 'step_output',
    stepId: step.stepId,
    message: `Output: ${JSON.stringify(output)}`,
    output,
    timestamp: new Date(),
  });
}

/**
 * Get simulated execution time for action type
 */
function getStepExecutionTime(actionType: string): number {
  const times: Record<string, number> = {
    'browse': 2000,
    'extract_content': 1500,
    'generate_document': 3000,
    'ai_analyze': 2500,
    'llm_prompt': 2500,
    'save_file': 500,
    'send_email': 1000,
    'fill_form': 1500,
    'user_input': 2000,
    'notification': 300,
  };
  return times[actionType] || 1000;
}

/**
 * Generate simulated output for step
 */
function generateStepOutput(step: AutomationStep): any {
  switch (step.actionType) {
    case 'browse':
      return { status: 'success', url: step.parameters.url, loaded: true };
    case 'extract_content':
      return { status: 'success', content: 'Extracted content...', selector: step.parameters.selector };
    case 'generate_document':
      return { status: 'success', filePath: '/generated/document.pdf', format: step.parameters.outputFormat };
    case 'ai_analyze':
      return { status: 'success', analysis: 'AI analysis completed', confidence: 0.92 };
    case 'save_file':
      return { status: 'success', filePath: step.parameters.filePath || '/saved/file.txt' };
    case 'send_email':
      return { status: 'success', to: step.parameters.to, sent: true };
    default:
      return { status: 'success', message: 'Step completed successfully' };
  }
}

export default initAutomationRoutes;
