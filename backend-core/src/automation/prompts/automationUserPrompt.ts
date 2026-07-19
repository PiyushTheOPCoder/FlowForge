/**
 * User prompt for automation workflow generation
 * Converts user request into structured prompt for AI
 */

/**
 * Generate user prompt for automation workflow
 */
export function automationUserPrompt(userRequest: string): string {
  return `
Generate an automation workflow for the following request:

"${userRequest}"

Think step-by-step:

1. What is the user trying to accomplish?
2. What are the manual steps they would normally take?
3. Which steps can be automated using the available action types?
4. What approval points should be included for safety?
5. What variables need to be captured and passed between steps?
6. How long will this workflow take to execute?
7. How much time will this save the user?

Now generate a complete automation workflow JSON that solves this request.

Remember:
- Use ONLY the allowed action types
- Include clear descriptions for each step
- Set requiresApproval: true for sensitive operations
- Use {{variableName}} syntax for variables
- Estimate realistic duration and impact
- Add relevant tags for categorization

Output ONLY the JSON object. No markdown, no explanations.
`.trim();
}

/**
 * Generate prompt with examples for complex requests
 */
export function automationUserPromptWithExamples(userRequest: string): string {
  return `
Generate an automation workflow for the following request:

"${userRequest}"

Examples of well-structured automation workflows:

EXAMPLE 1 - Simple File Organization:
{
  "name": "Organize Downloads",
  "description": "Automatically sort download folder by file type",
  "estimatedImpact": "Saves 10 minutes daily",
  "estimatedDuration": 30,
  "tags": ["files", "organization", "downloads"],
  "steps": [
    {
      "actionType": "summarize_folder",
      "description": "Scan downloads folder for all files",
      "parameters": {
        "folderPath": "~/Downloads",
        "recursive": false,
        "outputVariable": "files"
      }
    },
    {
      "actionType": "loop",
      "description": "Process each file",
      "parameters": {
        "itemsArray": "{{files}}",
        "outputVariable": "file"
      }
    },
    {
      "actionType": "move_file",
      "description": "Move to appropriate category folder",
      "parameters": {
        "sourcePath": "{{file.path}}",
        "destinationPath": "~/Downloads/{{file.type}}/",
        "outputVariable": "new_path"
      },
      "onError": "continue"
    },
    {
      "actionType": "notification",
      "description": "Show completion message",
      "parameters": {
        "message": "Organized {{files.length}} files in Downloads folder"
      }
    }
  ]
}

EXAMPLE 2 - Web Research Automation:
{
  "name": "Research Topic and Create Summary",
  "description": "Browse multiple sources, extract content, and generate summary document",
  "estimatedImpact": "Saves 1 hour on research tasks",
  "estimatedDuration": 180,
  "tags": ["research", "web", "summary"],
  "variables": {
    "topic": "AI automation tools",
    "sources": [
      "https://example.com/article1",
      "https://example.com/article2"
    ]
  },
  "steps": [
    {
      "actionType": "loop",
      "description": "Visit each source URL",
      "parameters": {
        "itemsArray": "{{sources}}",
        "outputVariable": "url"
      }
    },
    {
      "actionType": "browse",
      "description": "Navigate to source page",
      "parameters": {
        "url": "{{url}}",
        "waitForSelector": "article"
      }
    },
    {
      "actionType": "extract_content",
      "description": "Extract article content",
      "parameters": {
        "selector": "article",
        "extractType": "text",
        "outputVariable": "article_{{url}}"
      }
    },
    {
      "actionType": "ai_analyze",
      "description": "Synthesize all articles into summary",
      "parameters": {
        "prompt": "Create a comprehensive summary of research on {{topic}} based on these articles: {{article_*}}",
        "outputVariable": "research_summary"
      }
    },
    {
      "actionType": "generate_document",
      "description": "Create formatted research document",
      "parameters": {
        "aiPrompt": "Format this research summary into a professional document: {{research_summary}}",
        "outputFormat": "pdf",
        "outputVariable": "document_path"
      }
    },
    {
      "actionType": "notification",
      "description": "Notify research complete",
      "parameters": {
        "message": "Research summary created: {{document_path}}"
      }
    }
  ]
}

EXAMPLE 3 - Email Management:
{
  "name": "Filter and Archive Old Emails",
  "description": "Find emails older than 30 days, archive unimportant ones",
  "estimatedImpact": "Saves 15 minutes weekly",
  "estimatedDuration": 60,
  "tags": ["email", "cleanup", "archive"],
  "steps": [
    {
      "actionType": "read_email",
      "description": "Fetch emails older than 30 days",
      "parameters": {
        "mailbox": "inbox",
        "searchQuery": "older_than:30d",
        "outputVariable": "old_emails"
      }
    },
    {
      "actionType": "ai_analyze",
      "description": "Classify emails by importance",
      "parameters": {
        "prompt": "Classify each email as 'important', 'maybe', or 'archive' based on subject and sender: {{old_emails}}",
        "outputVariable": "classified_emails"
      }
    },
    {
      "actionType": "user_input",
      "description": "Review emails to archive",
      "parameters": {
        "message": "Found {{classified_emails.archive.length}} emails to archive. Proceed?",
        "inputType": "choice",
        "choices": ["Archive them", "Let me review"],
        "outputVariable": "approval"
      },
      "requiresApproval": true
    }
  ]
}

Now generate a workflow for: "${userRequest}"

Make sure to:
- Use appropriate action types for the task
- Include error handling (onError)
- Add approval points where needed (requiresApproval)
- Use variables to pass data between steps
- Provide realistic time estimates
- Add helpful tags

Output ONLY the JSON object.
`.trim();
}

/**
 * Generate prompt for workflow refinement
 */
export function automationRefinementPrompt(
  originalWorkflow: any,
  refinementRequest: string
): string {
  return `
You previously generated this automation workflow:

${JSON.stringify(originalWorkflow, null, 2)}

The user now requests the following modification:

"${refinementRequest}"

Generate an updated version of the workflow that incorporates this change.

Maintain the same structure and only modify what's necessary.

Output ONLY the complete updated JSON object.
`.trim();
}
