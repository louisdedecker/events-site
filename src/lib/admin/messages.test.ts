import { describe, expect, it, vi } from "vitest";
import { adminDeleteMessage, adminSetStatus } from "./messages";

const deps = (admin: boolean) => ({
  isAdmin: vi.fn(async () => admin),
  setStatus: vi.fn(async () => {}),
  deleteMessage: vi.fn(async () => {}),
});

describe("adminSetStatus (M17)", () => {
  it("admin + valid arguments → the status is set", async () => {
    const d = deps(true);
    expect(await adminSetStatus(12, "read", d)).toBe("ok");
    expect(d.setStatus).toHaveBeenCalledWith(12, "read");
  });

  it("no valid admin cookie → nothing changes", async () => {
    const d = deps(false);
    expect(await adminSetStatus(12, "read", d)).toBe("notAdmin");
    expect(d.setStatus).not.toHaveBeenCalled();
  });

  it("the cookie is checked before the arguments: a stranger learns nothing", async () => {
    const d = deps(false);
    expect(await adminSetStatus("x", "spam", d)).toBe("notAdmin");
  });

  it("wrong arguments → nothing changes", async () => {
    for (const [id, status] of [
      [12, "archived"],
      [12, ""],
      ["12", "read"],
      [-1, "read"],
      [1.5, "read"],
      [null, "done"],
    ]) {
      const d = deps(true);
      expect(await adminSetStatus(id, status, d)).toBe("invalid");
      expect(d.setStatus).not.toHaveBeenCalled();
    }
  });
});

describe("adminDeleteMessage (M18)", () => {
  it("admin → deleted", async () => {
    const d = deps(true);
    expect(await adminDeleteMessage(7, d)).toBe("ok");
    expect(d.deleteMessage).toHaveBeenCalledWith(7);
  });

  it("no valid admin cookie → nothing deleted", async () => {
    const d = deps(false);
    expect(await adminDeleteMessage(7, d)).toBe("notAdmin");
    expect(d.deleteMessage).not.toHaveBeenCalled();
  });

  it("wrong id → nothing deleted", async () => {
    const d = deps(true);
    expect(await adminDeleteMessage("7; drop table", d)).toBe("invalid");
    expect(d.deleteMessage).not.toHaveBeenCalled();
  });
});
