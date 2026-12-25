import { describe, expect, it } from "vitest";
import { listGames } from "@/engine/registry";
import "./index";

describe("released games", () => {
  it("offers exactly these games; Detective waits for Joshua's go", () => {
    expect(listGames().map((g) => g.id).sort()).toEqual(["machine", "mr-white", "murder", "nerve", "quiz"]);
  });
});
