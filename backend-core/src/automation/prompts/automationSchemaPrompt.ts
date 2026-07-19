/**
 * Schema prompt for automation workflow generation
 * Provides JSON schema examples and validation rules
 */

export const automationSchemaPrompt = `
=====================================================
JSON SCHEMA VALIDATION
=====================================================

Your output MUST be valid JSON that matches this TypeScript interface:

interface AutomationWorkflow {
  name: string;                    // Clear, descriptive name
  description: string;              // What the workflow does
  estimatedImpact?: string;        // Time saved or benefit
  estimatedDuration?: number;       // Estimated seconds to complete
  tags?: string[];                 // Categorization tags
  variables?: Record<string, any>;  // Initial variables
  steps: AutomationStep[];         // Array of steps (required)
}

interface AutomationStep {
  actionType: string;              // Must be from allowed action types
  description: string;             // Clear description (required)
  parameters: Record<string, any>; // Action-specific parameters
  requiresApproval?: boolean;      // Pause for user confirmation
  onError?: 'stop' | 'continue' | 'retry'; // Error handling
}

=====================================================
VALIDATION RULES
=====================================================

1. Workflow MUST have:
   - name (non-empty string)
   - description (non-empty string)
   - steps (non-empty array)

2. Each step MUST have:
   - actionType (from allowed list)
   - description (non-empty string)
   - parameters (object, can be empty)

3. Action types are CASE-SENSITIVE. Use exactly:
   browse, extract_content, generate_document, save_file, etc.

4. Variable references use {{variableName}} syntax

5. estimatedDuration is in SECONDS (integer)

=====================================================
COMMON MISTAKES TO AVOID
=====================================================

❌ WRONG: Using undefined action types
{
  "actionType": "scrape_website"  // Not in allowed list
}

✓ CORRECT: Use defined action types
{
  "actionType": "extract_content"  // From allowed list
}

❌ WRONG: Missing required fields
{
  "actionType": "browse"  // Missing description
}

✓ CORRECT: Include all required fields
{
  "actionType": "browse",
  "description": "Navigate to job listing",
  "parameters": { "url": "https://example.com" }
}

❌ WRONG: Invalid variable syntax
{
  "parameters": {
    "prompt": "Analyze $job_desc"  // Wrong syntax
  }
}

✓ CORRECT: Use {{variableName}} syntax
{
  "parameters": {
    "prompt": "Analyze {{job_desc}}"
  }
}

❌ WRONG: Empty steps array
{
  "steps": []  // Workflow must have steps
}

✓ CORRECT: At least one step
{
  "steps": [
    {
      "actionType": "notification",
      "description": "Show message",
      "parameters": { "message": "Hello" }
    }
  ]
}

=====================================================
PARAMETER VALIDATION BY ACTION TYPE
=====================================================

browse:
- REQUIRED: url
- Optional: waitForSelector, outputVariable

extract_content:
- REQUIRED: selector, extractType
- Optional: attributeName, outputVariable

generate_document:
- REQUIRED: aiPrompt, outputFormat
- Optional: template, outputVariable

fill_form:
- REQUIRED: formFields (object)
- Optional: submitButton

save_file:
- REQUIRED: filePath OR destinationPath
- Optional: fileName, fileContent

ai_analyze / llm_prompt:
- REQUIRED: prompt
- Optional: model, temperature, maxTokens, outputVariable

send_email:
- REQUIRED: to, subject, body
- Optional: cc, attachments

loop:
- REQUIRED: itemsArray
- Optional: outputVariable

user_input:
- REQUIRED: message, inputType
- Optional: choices (required if inputType is 'choice'), outputVariable

=====================================================
STEP SEQUENCING
=====================================================

Steps execute in array order (0, 1, 2, ...).

Later steps can reference variables from earlier steps:

Step 1 creates {{result}}
Step 2 uses {{result}}

Example:
[
  {
    "actionType": "read_email",
    "description": "Get emails",
    "parameters": {
      "mailbox": "inbox",
      "outputVariable": "emails"
    }
  },
  {
    "actionType": "ai_analyze",
    "description": "Summarize",
    "parameters": {
      "prompt": "Summarize: {{emails}}",  // Uses output from step 1
      "outputVariable": "summary"
    }
  }
]

=====================================================
MINIMAL VALID EXAMPLE
=====================================================

{
  "name": "Simple Notification",
  "description": "Shows a hello world notification",
  "steps": [
    {
      "actionType": "notification",
      "description": "Display greeting",
      "parameters": {
        "message": "Hello, World!"
      }
    }
  ]
}

=====================================================
COMPREHENSIVE EXAMPLE
=====================================================

{
  "name": "Automated Invoice Processing",
  "description": "Extract invoice data, validate amounts, and save to database",
  "estimatedImpact": "Saves 2 hours per week on invoice processing",
  "estimatedDuration": 120,
  "tags": ["finance", "invoices", "automation"],
  "variables": {
    "invoiceFolder": "./invoices/pending"
  },
  "steps": [
    {
      "actionType": "summarize_folder",
      "description": "Scan pending invoices folder",
      "parameters": {
        "folderPath": "{{invoiceFolder}}",
        "outputVariable": "invoice_files"
      },
      "onError": "stop"
    },
    {
      "actionType": "loop",
      "description": "Process each invoice",
      "parameters": {
        "itemsArray": "{{invoice_files}}",
        "outputVariable": "current_invoice"
      }
    },
    {
      "actionType": "extract_pdf",
      "description": "Extract text from invoice PDF",
      "parameters": {
        "filePath": "{{current_invoice}}",
        "outputVariable": "invoice_text"
      },
      "onError": "continue"
    },
    {
      "actionType": "ai_analyze",
      "description": "Extract invoice data using AI",
      "parameters": {
        "prompt": "Extract invoice number, date, amount, and vendor from: {{invoice_text}}. Return as JSON.",
        "outputVariable": "invoice_data"
      },
      "onError": "stop"
    },
    {
      "actionType": "user_input",
      "description": "Confirm extracted data",
      "parameters": {
        "message": "Review invoice data: {{invoice_data}}. Is this correct?",
        "inputType": "choice",
        "choices": ["Approve", "Reject"],
        "outputVariable": "user_decision"
      },
      "requiresApproval": true
    },
    {
      "actionType": "conditional",
      "description": "Check if approved",
      "parameters": {
        "condition": "{{user_decision}} == 'Approve'"
      }
    },
    {
      "actionType": "save_file",
      "description": "Save invoice data to processed folder",
      "parameters": {
        "filePath": "./invoices/processed/{{invoice_data.number}}.json",
        "fileContent": "{{invoice_data}}"
      }
    },
    {
      "actionType": "notification",
      "description": "Notify completion",
      "parameters": {
        "message": "Invoice processing complete. Processed {{invoice_files.length}} invoices."
      }
    }
  ]
}
`;
