import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { triage } from "../lib/triage.ts";

// FR-03: Score = (2 x total symptom weight) + (1.5 x severity).
// Low: score < 15. Medium: 15 <= score < 25. High: score >= 25.
// Each group has 15 inputs. Expected answers are written out for easy review.

describe("Test Case 1: Calculate the score and category using severity only", () => {
  // No symptoms or complaint keywords are used, so the symptom weight is zero.
  // Five fractional values keep all 15 inputs distinct and within 1-10.
  // Severity alone reaches only Low or Medium (the maximum score is 15).
  // Columns: [severity, expected score rounded to one decimal, expected category].
  const inputs = [
    [1, 1.5, "Low"],
    [1.5, 2.3, "Low"],
    [2, 3, "Low"],
    [3, 4.5, "Low"],
    [3.5, 5.3, "Low"],
    [4, 6, "Low"],
    [5, 7.5, "Low"],
    [5.5, 8.3, "Low"],
    [6, 9, "Low"],
    [7, 10.5, "Low"],
    [7.5, 11.3, "Low"],
    [8, 12, "Low"],
    [9, 13.5, "Low"],
    [9.5, 14.3, "Low"],
    [10, 15, "Medium"],
  ];

  for (const [index, [severity, expectedScore, expectedCategory]] of inputs.entries()) {
    it(`Input ${index + 1}: Severity ${severity} with no selected symptoms gives a score of ${expectedScore} and falls in the ${expectedCategory} category.`, () => {
      const result = triage([], severity);

      assert.equal(result.score, expectedScore, "The calculated score should match the expected score.");
      assert.equal(result.urgency, expectedCategory, "The category should match the expected score range.");
    });
  }
});

describe("Test Case 2: Calculate the score and category using selected symptoms and severity", () => {
  const symptomNames = {
    chest_pain: "Chest Pain",
    shortness_of_breath: "Shortness of Breath",
    high_fever: "High Fever",
    headache: "Headache",
    sprain: "Sprain",
    mild_cold: "Mild Cold",
  };

  // Weights: Chest Pain 10, Shortness of Breath 8, High Fever 6,
  // Headache 3, Sprain 2, and Mild Cold 1. The chief complaint stays empty.
  // Columns: [selected symptoms, severity, expected score, expected category].
  const inputs = [
    [["chest_pain"], 3, 24.5, "Medium"],
    [["chest_pain"], 4, 26, "High"],
    [["shortness_of_breath"], 5, 23.5, "Medium"],
    [["shortness_of_breath"], 6, 25, "High"],
    [["high_fever"], 3, 16.5, "Medium"],
    [["high_fever"], 9, 25.5, "High"],
    [["headache"], 5, 13.5, "Low"],
    [["headache"], 6, 15, "Medium"],
    [["sprain"], 7, 14.5, "Low"],
    [["sprain"], 8, 16, "Medium"],
    [["mild_cold"], 8, 14, "Low"],
    [["mild_cold"], 9, 15.5, "Medium"],
    [["headache", "sprain"], 4, 16, "Medium"],
    [["high_fever", "mild_cold"], 6, 23, "Medium"],
    [["chest_pain", "shortness_of_breath", "high_fever", "headache", "sprain", "mild_cold"], 10, 75, "High"],
  ];

  for (const [index, [symptoms, severity, expectedScore, expectedCategory]] of inputs.entries()) {
    const selected = symptoms.map((symptom) => symptomNames[symptom]).join(" and ");

    it(`Input ${index + 1}: Selecting ${selected} with severity ${severity} gives a score of ${expectedScore} and falls in the ${expectedCategory} category.`, () => {
      const result = triage(symptoms, severity);

      assert.equal(result.score, expectedScore, "The calculated score should match the expected score.");
      assert.equal(result.urgency, expectedCategory, "The category should match the expected score range.");
    });
  }
});
