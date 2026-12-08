import * as matchers from "@testing-library/jest-dom/matchers";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";

// Registered explicitly: the "@testing-library/jest-dom/vitest" side-effect entry did not
// reliably extend expect under Vitest 5 (staff-dashboard tests failed with "Invalid Chai property").
expect.extend(matchers);

afterEach(() => {
  cleanup();
});
