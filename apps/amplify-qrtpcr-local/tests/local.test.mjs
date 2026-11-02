import test from "node:test";
import assert from "node:assert/strict";
import { allowedRequest } from "../lib/local-access.mjs";
import { rectangularWells } from "../app/plate-selection.ts";

test("Local access rejects foreign origins, forged hosts and cross-site browser requests", () => {
  const request = (headers, url = "/api/records") => ({ headers, url });
  assert.equal(allowedRequest(request({host:"127.0.0.1:3210"}), 3210), true);
  assert.equal(allowedRequest(request({host:"localhost:3210",origin:"http://localhost:3210"}), 3210), true);
  assert.equal(allowedRequest(request({host:"evil.test:3210"}), 3210), false);
  assert.equal(allowedRequest(request({host:"127.0.0.1:3210",origin:"https://evil.test"}), 3210), false);
  assert.equal(allowedRequest(request({host:"127.0.0.1:3210","sec-fetch-site":"cross-site"}), 3210), false);
  assert.equal(allowedRequest(request({host:"127.0.0.1:3210"},"//evil.test"), 3210), false);
  const navigation = { method: "GET", url: "/", headers: { host: "127.0.0.1:3210", "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" } };
  assert.equal(allowedRequest(navigation, 3210), true);
  assert.equal(allowedRequest({ ...navigation, url: "/api/records" }, 3210), false);
});

test("Plate rectangles include both endpoints, support reverse ranges and numeric columns", () => {
  const nine = ['A1','A2','A3','B1','B2','B3','C1','C2','C3'];
  assert.deepEqual(rectangularWells("A1", "C3"), nine);
  assert.deepEqual(rectangularWells("C3", "A1"), nine);
  assert.deepEqual(rectangularWells("H9", "H12"), ["H9","H10","H11","H12"]);
  assert.equal(rectangularWells("H12", "A1").length, 96);
  assert.deepEqual(rectangularWells("C3", "C3"), ["C3"]);
});
