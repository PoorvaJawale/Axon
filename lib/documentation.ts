import { integrationExample, VALIDATION_URL } from "@/lib/integration-example";

// Illustrative request/response data, not captured customer records.
export const exampleRequest = {
  agent_id: "support-agent",
  action_type: "email_send",
  content: { to: "tester@example.com", message: "Your order is ready." },
  mode: "validate_only",
};
// A realistic synthetic digest keeps the example shape valid without rendering as repeated characters.
const requestId = "validation:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
export const examplePass = { status: "PASS", validated: true, request_id: requestId, delivery: "not_requested", execution_confirmed: false };
export const exampleBlock = { status: "BLOCK", validated: true, reason: "Illustrative rejection reason", request_id: requestId, delivery: "not_attempted" };
export const exampleProcessing = { status: "PROCESSING", validated: false, async: true, request_id: requestId, message: "Validation queued. Do not execute yet." };
export const documentationJavaScript = `// Server-side only. These are synthetic example values.
const actionId = "example-action-0001"; // Keep stable for retries of this action.
const agentOutput = ${JSON.stringify(exampleRequest.content, null, 2)};

${integrationExample}`;
export const documentationPython = `import os
import requests

# Server-side only; keep this ID stable when retrying the same action.
action_id = "example-action-0001"
payload = ${JSON.stringify(exampleRequest, null, 2)}
response = requests.post(
    "${VALIDATION_URL}",
    headers={
        "Authorization": "Bearer " + os.environ["AXON_API_KEY"],
        "Idempotency-Key": action_id,
    },
    json=payload,
    timeout=25,
)
result = response.json()
if response.ok and result.get("validated") is True and result.get("status") == "PASS":
    # Your application must execute the action once using durable idempotency.
    print("Validated. Hand off to your application's idempotent executor.")
else:
    print("Hold for review; do not execute.")`;
export const documentationN8n = `HTTP Request node
Method: POST
URL: ${VALIDATION_URL}
Authentication: stored Header Auth credential (Authorization: Bearer YOUR_KEY)
Headers: Content-Type: application/json
         Idempotency-Key: a stable 16–80 character action ID
Body (JSON):
${JSON.stringify(exampleRequest, null, 2)}

Enable the full response, including status code, for your n8n version.
Route to execution only when the HTTP response is successful,
body.validated is true and body.status is PASS.
This example uses validate_only: your workflow executes once.
Never place the key in exported workflow JSON.`;
export { VALIDATION_URL };
