export type ComplianceCheckResult = {
  passed: boolean;
  requiresOwnerOk: boolean;
  flags: string[];
  riskNotes: string;
};

export function checkComplianceAndFacts(
  content: string,
  title: string,
  hook: string
): ComplianceCheckResult {
  const flags: string[] = [];
  let requiresOwnerOk = false;

  const fullText = `${title}\n${hook}\n${content}`.toLowerCase();

  // 1. Price & Guarantee Promises
  if (/(\$\d+|\bprice\b|\bdiscount\b|\bguarantee\b|\bmoney back\b|\bfree\b)/i.test(fullText)) {
    flags.push("Contains price, discount, or financial promise");
    requiresOwnerOk = true;
  }

  // 2. Availability Promises
  if (/(\bspots left\b|\bopenings left\b|\blimited time\b|\bbook now\b)/i.test(fullText)) {
    flags.push("Contains availability or urgency claim");
    requiresOwnerOk = true;
  }

  // 3. Unverified Claims / Results Promises
  if (/(\bcure\b|\btreat\b|\bguaranteed results\b|\b100% effective\b|\b340% surge\b)/i.test(fullText)) {
    flags.push("Contains unverified claim or explicit performance result promise");
    requiresOwnerOk = true;
  }

  // 4. Hype Language Check (Excessive exclamation marks or ALL CAPS words)
  if (/!{2,}/.test(title + hook + content) || /[A-Z]{4,}/.test(title + hook)) {
    flags.push("Contains hype language or excessive capitalization");
  }

  const passed = flags.length === 0;
  const riskNotes = flags.length > 0 
    ? `Compliance Flags: ${flags.join("; ")}`
    : "Passed automated compliance and fact-checking inspection.";

  return {
    passed,
    requiresOwnerOk,
    flags,
    riskNotes,
  };
}
