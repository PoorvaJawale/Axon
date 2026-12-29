const DEMO_AGENT_ID = "axon-demo-receiver";
const DEMO_ACTION_TYPE = "api_call";
const DEMO_CONTENT = Object.freeze({
  demo: true,
  purpose: "axon-callback-delivery-check",
});

function isDemoReceiverPath(pathname) {
  return /^\/webhook\/demo-receiver\/[a-f0-9]{32}$/.test(pathname);
}

function canonicalDemoReceiverUrl(pathname, env = process.env) {
  if (!isDemoReceiverPath(pathname)) throw Error("INVALID_DEMO_RECEIVER_PATH");
  const base = new URL(env.AXON_PUBLIC_SITE_URL || "https://guardwithaxon.com");
  if (
    base.protocol !== "https:" ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/"
  )
    throw Error("INVALID_CANONICAL_ORIGIN");
  return new URL(pathname, base.origin).href;
}

function isDemoReceiverUrl(raw, env = process.env) {
  try {
    const url = new URL(raw);
    return (
      url.href === canonicalDemoReceiverUrl(url.pathname, env) &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function demoChallengeReply(value) {
  if (
    value &&
    !Array.isArray(value) &&
    typeof value === "object" &&
    value.type === "axon.destination_verification" &&
    typeof value.challenge === "string" &&
    /^[a-f0-9]{64}$/.test(value.challenge)
  )
    return { challenge: value.challenge };
  return null;
}

function demoActionBody() {
  return {
    agent_id: DEMO_AGENT_ID,
    action_type: DEMO_ACTION_TYPE,
    content: { ...DEMO_CONTENT },
  };
}

function isDemoActionEvent(event) {
  if (!event || Array.isArray(event) || typeof event !== "object") return false;
  const eventKeys = Object.keys(event).sort().join(",");
  const expectedKeys = [
    "action_type",
    "agent_id",
    "content",
    "event_id",
    "timestamp",
    "type",
  ].sort().join(",");
  if (eventKeys !== expectedKeys) return false;
  if (
    event.type !== "action.approved" ||
    event.agent_id !== DEMO_AGENT_ID ||
    event.action_type !== DEMO_ACTION_TYPE ||
    !event.content ||
    Array.isArray(event.content) ||
    typeof event.content !== "object"
  )
    return false;
  return (
    Object.keys(event.content).sort().join(",") === "demo,purpose" &&
    event.content.demo === true &&
    event.content.purpose === DEMO_CONTENT.purpose
  );
}

module.exports = {
  canonicalDemoReceiverUrl,
  demoActionBody,
  demoChallengeReply,
  isDemoActionEvent,
  isDemoReceiverPath,
  isDemoReceiverUrl,
};
