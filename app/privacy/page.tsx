import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "OpenCodex Talent privacy policy and data practices.",
};

const SECTIONS = [
  {
    title: "1. Data We Collect",
    content:
      "We collect information you provide when creating your profile: name, username, bio, skills, project links, and social media URLs. We also collect standard server logs (IP addresses, browser type, pages visited) for security and performance purposes. With your consent, we collect website usage data through Google Analytics 4 (pages visited, approximate location, browser and device information, and cookie-based identifiers).",
  },
  {
    title: "2. How We Use Your Data",
    content:
      "Your profile data is used to display your public developer profile. We do not sell your personal information to third parties. Server logs are used solely for security monitoring and are deleted after 30 days.",
  },
  {
    title: "3. Public Profiles",
    content:
      "By creating a profile, you agree that the information you add (name, bio, skills, projects, social links, availability status) is publicly visible and indexed by search engines. You can make your profile private or delete it at any time from your dashboard.",
  },
  {
    title: "4. Cookies",
    content:
      "We store your dark/light theme preference in your browser's local storage. Analytics cookies are disabled by default. If you accept analytics cookies, Google Analytics 4 sets first-party cookies (_ga and _ga_X33ZHKR5M8) to distinguish users and sessions and measure how the site is used. You can change or withdraw your choice at any time with Cookie settings in the footer. We do not use advertising cookies.",
  },
  {
    title: "5. Data Retention",
    content:
      "Your profile data is retained as long as your account is active. You can request deletion of your account and all associated data by contacting us at privacy@opencodex.dev.",
  },
  {
    title: "6. Third-Party Services",
    content:
      "We use Vercel for hosting (subject to Vercel's privacy policy) and Google Analytics 4 (Google LLC) to measure site traffic and usage only after you accept analytics cookies. Google Analytics processes usage data and cookie identifiers under Google's Privacy Policy (https://policies.google.com/privacy). You can also opt out of Google Analytics with the Google Analytics opt-out browser add-on (https://tools.google.com/dlpage/gaoptout). We do not integrate any advertising or other third-party tracking services.",
  },
  {
    title: "7. GitHub Account Linking",
    content:
      "You can optionally link your GitHub account from your dashboard. When you do, we store your immutable GitHub numeric account ID, your GitHub username, and your GitHub OAuth access and refresh tokens encrypted at rest with AES-256-GCM. We use this data only to connect your account and let you sign in with GitHub; the link does not request access to your private repositories or grant any other GitHub scopes. GitHub tokens are never shown in your profile or included in API responses or logs. You can unlink GitHub at any time from Dashboard → Connected accounts by selecting Unlink GitHub and confirming; this removes the GitHub link and deletes the stored encrypted tokens, while your email and password login keeps working. You can also revoke the app's access from your GitHub account settings under Applications.",
  },
  {
    title: "8. Your Rights",
    content:
      "Depending on your jurisdiction, you may have rights to access, correct, or delete your personal data. Contact us at privacy@opencodex.dev to exercise these rights.",
  },
  {
    title: "9. Changes to This Policy",
    content:
      "We may update this policy from time to time. Significant changes will be communicated via your registered email address. Continued use of the platform after changes constitutes acceptance.",
  },
];

export default function PrivacyPage() {
  return (
    <div style={{ padding: "60px 24px 80px" }}>
      <div className="container-section" style={{ maxWidth: 720 }}>
        <div style={{ marginBottom: 48 }}>
          <h1
            style={{
              fontSize: "2rem",
              fontWeight: 900,
              letterSpacing: "-0.5px",
              marginBottom: 12,
            }}
          >
            Privacy Policy
          </h1>
          <p style={{ fontSize: 14, color: "var(--text-muted)" }}>
            Last updated: December 30, 2026
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>
                {section.title}
              </h2>
              <p
                style={{
                  fontSize: 14,
                  color: "var(--text-secondary)",
                  lineHeight: 1.75,
                }}
              >
                {section.content}
              </p>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 48,
            padding: 20,
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-base)",
            borderRadius: "var(--radius-md)",
            fontSize: 14,
            color: "var(--text-secondary)",
          }}
        >
          Questions about this policy? Email us at{" "}
          <a
            href="mailto:contact@opencodex.app"
            style={{ color: "var(--brand-primary)" }}
          >
            contact@opencodex.app
          </a>
        </div>
      </div>
    </div>
  );
}
