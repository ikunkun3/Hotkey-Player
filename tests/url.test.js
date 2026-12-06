import test from "node:test";
import assert from "node:assert/strict";
import { isHttpUrl } from "../src/main/url.js";

test("只允许 HTTP(S) 地址", () => {
  assert.equal(isHttpUrl("https://www.bilibili.com/video/BV1xx411c7XX"), true);
  assert.equal(isHttpUrl("http://localhost:5173"), true);
  assert.equal(isHttpUrl("file:///C:/Windows/System32/calc.exe"), false);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
});

test("不能用 http 开头字符串绕过 URL 校验", () => {
  assert.equal(isHttpUrl("httpbad://example.com"), false);
  assert.equal(isHttpUrl("https://example.com@evil.test"), true);
  assert.equal(new URL("https://example.com@evil.test").hostname, "evil.test");
  assert.equal(isHttpUrl("not a url"), false);
});
