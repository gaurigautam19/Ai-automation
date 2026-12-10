const fs = require("fs");

const file = "src/lib/run-eight-agents.ts";

let source = fs.readFileSync(file, "utf8");

if (source.includes("[LOCAL DEPARTMENT PLAN]")) {
    console.log("Optimization already installed.");
    process.exit(0);
}

const anchor =
    "for (const department of EIGHT_DEPARTMENTS) {";

if (!source.includes(anchor)) {
    throw new Error("Department loop not found");
}

const block = `

    if (
      verifiedProduct &&
      scenario.includes("Selection mode:") &&
      (
        department === "Publishing & Social" ||
        department === "Reviews & Reputation" ||
        department === "Leads & Conversations"
      )
    ) {

      console.log(
        "[LOCAL DEPARTMENT PLAN]",
        department
      );

      const plans = {

        "Publishing & Social": {
          title: "Instagram Publishing Plan",
          hook: "Prepare content for owner approval.",
          content: [
            "Product: " + verifiedProduct.title,
            "Channel: Instagram",
            "Review caption and generated media.",
            "Verify product claims and packaging.",
            "Follow the owner-approved schedule.",
            "Do not publish automatically."
          ].join("\\n")
        },

        "Reviews & Reputation": {
          title: "Brand Reputation Review Plan",
          hook: "Protect customer trust.",
          content: [
            "Product: " + verifiedProduct.title,
            "Verify product details and marketing claims.",
            "Never invent customer testimonials.",
            "Never invent ratings or reviews.",
            "Respond professionally to genuine feedback.",
            "Escalate complaints to the owner."
          ].join("\\n")
        },

        "Leads & Conversations": {
          title: "Customer Engagement Plan",
          hook: "Support genuine customer conversations.",
          content: [
            "Product: " + verifiedProduct.title,
            "Product URL: " + verifiedProduct.productUrl,
            "Direct customers to the original product page.",
            "Use only verified product information.",
            "Escalate medical questions.",
            "Never invent discounts or availability.",
            "Do not send unsolicited automated messages."
          ].join("\\n")
        }
      };

      const plan = plans[department];

      results.push({
        department,
        title: plan.title,
        hook: plan.hook,
        content: plan.content,
        riskNotes:
          "Local rule-based operational plan. Owner review required.",
        model: "local-rule-based",
        seoScore: 0,
        complianceFlags: [],
        requiresOwnerApproval: true
      });

      continue;
    }

`;

source = source.replace(anchor, anchor + block);

fs.writeFileSync(file, source, "utf8");

console.log("OPTIMIZATION INSTALLED SUCCESSFULLY");
console.log("Four AI departments and four local departments.");
console.log("Automatic publishing remains disabled.");
