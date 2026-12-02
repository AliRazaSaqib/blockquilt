import { describe, expect, it } from "vitest";
import { isSafeUrl, sanitizeUrl } from "../src/security/url";

describe("isSafeUrl", () => {
  it.each([
    "https://example.com",
    "http://example.com/path?q=1#x",
    "mailto:hello@example.com",
    "https://例え.jp/",
  ])("allows %s", (url) => {
    expect(isSafeUrl(url)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    " javascript:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    "javascript&colon;alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "ftp://example.com",
    "//evil.example",
    "/relative/path",
    "example.com",
    "https://bank.example@evil.example",
    "https://user:pass@example.com",
    "https://exa mple.com",
    "",
    `https://example.com/${"a".repeat(3000)}`,
  ])("rejects %j", (url) => {
    expect(isSafeUrl(url)).toBe(false);
  });

  it("rejects non-strings", () => {
    expect(isSafeUrl(undefined)).toBe(false);
    expect(isSafeUrl({ toString: () => "https://x.com" })).toBe(false);
  });

  it("sanitizeUrl returns undefined for unsafe input", () => {
    expect(sanitizeUrl("https://ok.example")).toBe("https://ok.example");
    expect(sanitizeUrl("javascript:alert(1)")).toBeUndefined();
  });
});

describe("isSafeUrl strict forms", () => {
  it.each(["https:evil.com", "https:/evil.com", "https:\\\\evil.com", "HTTPS:evil.com", "mailto:"])(
    "rejects %s",
    (url) => {
      expect(isSafeUrl(url)).toBe(false);
      expect(sanitizeUrl(url)).toBeUndefined();
    },
  );

  it("still accepts upper-case schemes written in full", () => {
    expect(isSafeUrl("HTTPS://example.com")).toBe(true);
  });
});
