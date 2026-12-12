import { describe, expect, test } from "bun:test";
import { maybeRedirectToHttps, shouldForceHttps } from "../src/http/https-redirect";

describe("HTTP to HTTPS redirect", () => {
  test("shouldForceHttps defaults to NODE_ENV=production and respects FORCE_HTTPS override", () => {
    expect(shouldForceHttps({ NODE_ENV: "development" })).toBe(false);
    expect(shouldForceHttps({ NODE_ENV: "production" })).toBe(true);
    expect(shouldForceHttps({ NODE_ENV: "production", FORCE_HTTPS: "false" })).toBe(false);
    expect(shouldForceHttps({ NODE_ENV: "development", FORCE_HTTPS: "true" })).toBe(true);
  });

  test("redirects HTTP requests behind reverse proxy (X-Forwarded-Proto) with 301 for GET and 308 for POST", () => {
    const getReq = new Request("http://gemoji.example.com/room/K4M8?ref=wa", {
      method: "GET",
      headers: {
        host: "gemoji.example.com",
        "x-forwarded-proto": "http",
      },
    });
    const getRes = maybeRedirectToHttps(getReq, { enabled: true });
    expect(getRes?.status).toBe(301);
    expect(getRes?.headers.get("location")).toBe("https://gemoji.example.com/room/K4M8?ref=wa");

    const postReq = new Request("http://gemoji.example.com/api/rooms", {
      method: "POST",
      headers: {
        host: "gemoji.example.com",
        "x-forwarded-proto": "http",
      },
    });
    const postRes = maybeRedirectToHttps(postReq, { enabled: true });
    expect(postRes?.status).toBe(308);
    expect(postRes?.headers.get("location")).toBe("https://gemoji.example.com/api/rooms");
  });

  test("redirects Cloudflare HTTP requests via cf-visitor header", () => {
    const req = new Request("http://gemoji.example.com/", {
      headers: {
        host: "gemoji.example.com",
        "cf-visitor": JSON.stringify({ scheme: "http" }),
      },
    });
    const res = maybeRedirectToHttps(req, { enabled: true });
    expect(res?.status).toBe(301);
    expect(res?.headers.get("location")).toBe("https://gemoji.example.com/");
  });

  test("does not redirect HTTPS, disabled mode, localhost, or ACME challenge", () => {
    const httpsReq = new Request("http://gemoji.example.com/", {
      headers: { host: "gemoji.example.com", "x-forwarded-proto": "https" },
    });
    expect(maybeRedirectToHttps(httpsReq, { enabled: true })).toBeUndefined();

    const disabledReq = new Request("http://gemoji.example.com/", {
      headers: { host: "gemoji.example.com", "x-forwarded-proto": "http" },
    });
    expect(maybeRedirectToHttps(disabledReq, { enabled: false })).toBeUndefined();

    const localReq = new Request("http://localhost:3001/", {
      headers: { host: "localhost:3001", "x-forwarded-proto": "http" },
    });
    expect(maybeRedirectToHttps(localReq, { enabled: true })).toBeUndefined();

    const acmeReq = new Request("http://gemoji.example.com/.well-known/acme-challenge/token123", {
      headers: { host: "gemoji.example.com", "x-forwarded-proto": "http" },
    });
    expect(maybeRedirectToHttps(acmeReq, { enabled: true })).toBeUndefined();
  });
});
