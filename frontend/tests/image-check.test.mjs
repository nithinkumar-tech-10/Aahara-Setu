import test from "node:test";
import assert from "node:assert/strict";
import {
  validateImageCheckResult,
  canSendDonationAlert,
} from "../lib/imageCheckValidation.js";

test("validateImageCheckResult accepts valid Gemini output and strips extra fields", () => {
  const res = validateImageCheckResult({
    is_food_tray: true,
    freshness: "CAUTION",
    visible_signs: ["slightly dry edges", "", "  mild discoloration  "],
    confidence: 0.81234,
    extra_field: "should be stripped",
  });

  assert.equal(res.ok, true);
  assert.deepEqual(res.data, {
    is_food_tray: true,
    freshness: "CAUTION",
    visible_signs: ["slightly dry edges", "mild discoloration"],
    confidence: 0.812,
  });
});

test("validateImageCheckResult rejects invalid enums, confidence out of bounds, and caps visible_signs at 6", () => {
  assert.equal(
    validateImageCheckResult({
      is_food_tray: true,
      freshness: "EDIBLE",
      visible_signs: [],
      confidence: 0.9,
    }).ok,
    false
  );

  assert.equal(
    validateImageCheckResult({
      is_food_tray: true,
      freshness: "SAFE",
      visible_signs: [],
      confidence: 1.5,
    }).ok,
    false
  );

  const capped = validateImageCheckResult({
    is_food_tray: true,
    freshness: "UNSAFE",
    visible_signs: ["s1", "s2", "s3", "s4", "s5", "s6", "s7"],
    confidence: 0.95,
  });
  assert.equal(capped.ok, true);
  assert.equal(capped.data.visible_signs.length, 6);
});

test("canSendDonationAlert enforces gating for SAFE, CAUTION, UNSAFE, UNCLEAR, current photo, and manual fallback", () => {
  const base = {
    hasCookedTime: true,
    expired: false,
    hasPhoto: true,
    cautionConfirmed: false,
    manualConfirmed: false,
  };

  assert.equal(canSendDonationAlert({ ...base, imageCheck: null }), false);

  assert.equal(
    canSendDonationAlert({
      ...base,
      hasPhoto: false,
      imageCheck: { freshness: "SAFE", method: "gemini" },
    }),
    false
  );

  assert.equal(
    canSendDonationAlert({
      ...base,
      imageCheck: { freshness: "SAFE", method: "gemini" },
    }),
    true
  );

  assert.equal(
    canSendDonationAlert({
      ...base,
      imageCheck: { freshness: "UNSAFE", method: "gemini" },
    }),
    false
  );

  assert.equal(
    canSendDonationAlert({
      ...base,
      cautionConfirmed: true,
      imageCheck: { freshness: "UNCLEAR", method: "gemini" },
    }),
    false
  );

  assert.equal(
    canSendDonationAlert({
      ...base,
      cautionConfirmed: false,
      imageCheck: { freshness: "CAUTION", method: "gemini" },
    }),
    false
  );
  assert.equal(
    canSendDonationAlert({
      ...base,
      cautionConfirmed: true,
      imageCheck: { freshness: "CAUTION", method: "gemini" },
    }),
    true
  );

  assert.equal(
    canSendDonationAlert({
      ...base,
      manualConfirmed: false,
      imageCheck: { freshness: "UNCLEAR", method: "manual" },
    }),
    false
  );
  assert.equal(
    canSendDonationAlert({
      ...base,
      manualConfirmed: true,
      imageCheck: { freshness: "UNCLEAR", method: "manual" },
    }),
    true
  );
});
